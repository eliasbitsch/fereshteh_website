import { createHash, randomBytes } from "node:crypto";
import { readJson, writeJson } from "./json-store";
import { dataFile } from "./paths";

export const SESSION_COOKIE = "admin_session";
export const SESSION_SECONDS = 7 * 24 * 60 * 60;
export const MIN_PASSWORD_LENGTH = 12;
const LINK_HOURS = 48;
/** Only the server's own user may read accounts and sessions. */
const PRIVATE = 0o600;

interface Admin {
  createdAt: string;
  email: string;
  passwordHash: string;
  /**
   * Set when passwordHash is argon2id over the SHA-256 value of the previous
   * version. Disappears with the first sign-in, see checkPassword.
   */
  passwordScheme?: "sha256-argon2id";
  /** SHA-256 of the one-time link token, never the token itself. */
  resetToken: string | null;
  resetTokenExpiry: string | null;
}

interface Session {
  email: string;
  expiresAt: number;
}

const adminsFile = () => dataFile("admins.json");
const sessionsFile = () => dataFile("sessions.json");

const digest = (value: string) =>
  createHash("sha256").update(value).digest("hex");
const newToken = () => randomBytes(32).toString("hex");
const sameEmail = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

const readAdmins = () =>
  readJson<{ admins: Admin[] }>(adminsFile(), { admins: [] }).admins;
const saveAdmins = (admins: Admin[]) =>
  writeJson(adminsFile(), { admins }, PRIVATE);

/** Expired entries and entries of the old format (token in plain text) drop out. */
function readSessions(): Record<string, Session> {
  const now = Date.now();
  const all = readJson<Record<string, Session & { token?: string }>>(
    sessionsFile(),
    {}
  );
  return Object.fromEntries(
    Object.entries(all).filter(([, s]) => !s.token && s.expiresAt > now)
  );
}

// -- Passwords ----------------------------------------------------------------

/**
 * Plain SHA-256 values of the previous version are never accepted: they were
 * public in the repository. Such an account needs a one-time link
 * (scripts/admin-link.ts), or its value wrapped in argon2id (passwordScheme).
 */
const isUsableHash = (hash: string | undefined): hash is string =>
  Boolean(hash?.startsWith("$argon2id$"));

let decoy: Promise<string> | undefined;
let lastCheck: Promise<unknown> = Promise.resolve();

/**
 * One check at a time: each takes 64 MB, and many at once would starve the
 * website.
 */
export function verifyLogin(
  email: string,
  password: string
): Promise<string | null> {
  const check = lastCheck.then(() => checkPassword(email, password));
  lastCheck = check.catch(() => undefined);
  return check;
}

/** Returns the account's e-mail address, or null. Unknown accounts take as long. */
async function checkPassword(
  email: string,
  password: string
): Promise<string | null> {
  const admin = readAdmins().find((a) => sameEmail(a.email, email));
  if (admin && isUsableHash(admin.passwordHash)) {
    const isWrapped = admin.passwordScheme === "sha256-argon2id";
    const input = isWrapped ? digest(password) : password;
    if (!(await Bun.password.verify(input, admin.passwordHash))) {
      return null;
    }
    if (isWrapped) {
      await unwrap(admin, password);
    }
    return admin.email;
  }
  decoy ??= Bun.password.hash(newToken(), "argon2id");
  await Bun.password.verify(password, await decoy);
  return null;
}

/** Same password, stored the current way from now on. */
async function unwrap(checked: Admin, password: string): Promise<void> {
  const passwordHash = await Bun.password.hash(password, "argon2id");
  const admins = readAdmins(); // read again: hashing takes a moment
  const admin = admins.find((a) => a.passwordHash === checked.passwordHash);
  if (admin) {
    admin.passwordHash = passwordHash;
    admin.passwordScheme = undefined;
    saveAdmins(admins);
  }
}

// -- Sessions -----------------------------------------------------------------

export function createSession(email: string): string {
  const token = newToken();
  const sessions = readSessions();
  sessions[digest(token)] = {
    email,
    expiresAt: Date.now() + SESSION_SECONDS * 1000,
  };
  writeJson(sessionsFile(), sessions, PRIVATE);
  return token;
}

export function validateSession(token: string | undefined): Session | null {
  const session = token ? readSessions()[digest(token)] : undefined;
  // A removed account loses access at once, not when its session ends.
  const isKnown = (s: Session) =>
    readAdmins().some((a) => sameEmail(a.email, s.email));
  return session && isKnown(session) ? session : null;
}

export function destroySession(token: string | undefined): void {
  if (!token) {
    return;
  }
  const { [digest(token)]: _gone, ...rest } = readSessions();
  writeJson(sessionsFile(), rest, PRIVATE);
}

// -- One-time links -----------------------------------------------------------

/** Creates a link token for an account; `create` adds the account if missing. */
export function createPasswordToken(
  email: string,
  { create = false } = {}
): string | null {
  const admins = readAdmins();
  let admin = admins.find((a) => sameEmail(a.email, email));
  if (!admin) {
    if (!create) {
      return null;
    }
    admin = {
      email: email.trim().toLowerCase(),
      passwordHash: "",
      resetToken: null,
      resetTokenExpiry: null,
      createdAt: new Date().toISOString(),
    };
    admins.push(admin);
  }
  const token = newToken();
  admin.resetToken = digest(token);
  admin.resetTokenExpiry = new Date(
    Date.now() + LINK_HOURS * 60 * 60 * 1000
  ).toISOString();
  saveAdmins(admins);
  return token;
}

function findByToken(admins: Admin[], token: string): Admin | undefined {
  const hash = digest(token);
  return admins.find(
    (a) =>
      a.resetToken === hash &&
      a.resetTokenExpiry &&
      new Date(a.resetTokenExpiry).getTime() > Date.now()
  );
}

export const isPasswordTokenValid = (token: string): boolean =>
  Boolean(findByToken(readAdmins(), token));

/** Sets the password, uses up the link and signs out every other device. */
export async function setPasswordWithToken(
  token: string,
  password: string
): Promise<string | null> {
  if (!isPasswordTokenValid(token)) {
    return null;
  }
  const passwordHash = await Bun.password.hash(password, "argon2id");
  const admins = readAdmins(); // read again: hashing takes a moment
  const admin = findByToken(admins, token);
  if (!admin) {
    return null;
  }
  storePassword(admins, admin, passwordHash);
  return admin.email;
}

/** For signed-in people. Their own session stays, other devices sign out. */
export async function changePassword(
  sessionToken: string | undefined,
  current: string,
  next: string
): Promise<boolean> {
  const email = validateSession(sessionToken)?.email;
  if (!(email && sessionToken && (await verifyLogin(email, current)))) {
    return false;
  }
  const passwordHash = await Bun.password.hash(next, "argon2id");
  const admins = readAdmins(); // read again: hashing takes a moment
  const admin = admins.find((a) => sameEmail(a.email, email));
  if (!admin) {
    return false;
  }
  storePassword(admins, admin, passwordHash, digest(sessionToken));
  return true;
}

function storePassword(
  admins: Admin[],
  admin: Admin,
  passwordHash: string,
  keepSession?: string
): void {
  admin.passwordHash = passwordHash;
  admin.passwordScheme = undefined;
  admin.resetToken = null;
  admin.resetTokenExpiry = null;
  saveAdmins(admins);
  const remaining = Object.entries(readSessions()).filter(
    ([key, s]) => key === keepSession || !sameEmail(s.email, admin.email)
  );
  writeJson(sessionsFile(), Object.fromEntries(remaining), PRIVATE);
}

/** For scripts/admin-link.ts: which accounts still need a new password. */
export const listAccounts = () =>
  readAdmins().map((a) => ({
    email: a.email,
    hasPassword: isUsableHash(a.passwordHash),
  }));
