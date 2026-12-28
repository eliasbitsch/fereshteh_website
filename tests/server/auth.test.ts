// @vitest-environment node
import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Sandbox } from "../helpers";
import { createSandbox } from "../helpers";

const ADMINS = "src/content/data/admins.json";
const SESSIONS = "src/content/data/sessions.json";
const EMAIL = "admin@example.test";
const PASSWORD = "a long test password";

const load = () => import("~/server/auth");
const sha256 = (value: string) =>
  createHash("sha256").update(value).digest("hex");

describe("accounts and sessions", () => {
  let box: Sandbox;
  beforeEach(() => {
    box = createSandbox();
  });
  afterEach(() => {
    vi.useRealTimers();
    box.cleanup();
  });

  async function createAccount() {
    const auth = await load();
    const token = auth.createPasswordToken(EMAIL, { create: true })!;
    expect(await auth.setPasswordWithToken(token, PASSWORD)).toBe(EMAIL);
    return { auth, token };
  }

  it("signs in with the right password only", async () => {
    const { auth } = await createAccount();
    expect(await auth.verifyLogin(EMAIL.toUpperCase(), PASSWORD)).toBe(EMAIL);
    expect(await auth.verifyLogin(EMAIL, "wrong")).toBeNull();
    expect(await auth.verifyLogin("nobody@example.test", PASSWORD)).toBeNull();
  });

  it("never accepts the old published hashes", async () => {
    const admin = { email: EMAIL, passwordHash: sha256(PASSWORD) };
    box.write(ADMINS, { admins: [admin] });
    const { verifyLogin } = await load();
    expect(await verifyLogin(EMAIL, PASSWORD)).toBeNull();
    expect(box.json(ADMINS).admins[0]).toEqual(admin);
  });

  it("keeps the password of a wrapped old account and renews its hash", async () => {
    const old = sha256("Kurz 1ä");
    const passwordHash = await Bun.password.hash(old, "argon2id");
    const admin = { email: EMAIL, passwordHash };
    box.write(ADMINS, {
      admins: [{ ...admin, passwordScheme: "sha256-argon2id" }],
    });
    const { verifyLogin } = await load();
    const stored = () => box.json(ADMINS).admins[0];
    for (const wrong of ["kurz 1ä", "Kurz 1ä ", old, passwordHash, ""]) {
      expect(await verifyLogin(EMAIL, wrong)).toBeNull();
    }
    expect(stored().passwordHash).toBe(passwordHash);

    expect(await verifyLogin(EMAIL, "Kurz 1ä")).toBe(EMAIL);
    expect(stored().passwordHash).not.toBe(passwordHash);
    expect(stored().passwordScheme).toBeUndefined();
    expect(await verifyLogin(EMAIL, "Kurz 1ä")).toBe(EMAIL);
    expect(await verifyLogin(EMAIL, old)).toBeNull();
  });

  it("does not store tokens or passwords in plain text", async () => {
    const { auth, token } = await createAccount();
    const session = auth.createSession(EMAIL);
    const next = auth.createPasswordToken(EMAIL)!;
    const files = box.read(ADMINS) + box.read(SESSIONS);
    for (const secret of [PASSWORD, token, session, next]) {
      expect(files).not.toContain(secret);
    }
  });

  it("ends sessions on sign-out and after their time", async () => {
    const { validateSession, createSession, destroySession, SESSION_SECONDS } =
      (await createAccount()).auth;
    const first = createSession(EMAIL);
    const second = createSession(EMAIL);
    expect(validateSession(first)?.email).toBe(EMAIL);
    destroySession(first);
    expect(validateSession(first)).toBeNull();
    expect(validateSession(second)?.email).toBe(EMAIL);
    vi.useFakeTimers({ now: Date.now() + SESSION_SECONDS * 1000 + 1 });
    expect(validateSession(second)).toBeNull();
  });

  it("ends the session when the account is removed", async () => {
    const { auth } = await createAccount();
    const session = auth.createSession(EMAIL);
    expect(auth.validateSession(session)?.email).toBe(EMAIL);
    box.write(ADMINS, { admins: [] });
    expect(auth.validateSession(session)).toBeNull();
  });

  it("ignores sessions of the previous version", async () => {
    const expiresAt = Date.now() + 1_000_000;
    box.write(SESSIONS, { abc: { token: "abc", email: EMAIL, expiresAt } });
    const { validateSession } = await load();
    expect(validateSession("abc")).toBeNull();
    expect(validateSession(undefined)).toBeNull();
    expect(validateSession("")).toBeNull();
  });

  it("uses a password link once and signs out other devices", async () => {
    const { auth, token } = await createAccount();
    const session = auth.createSession(EMAIL);
    expect(await auth.setPasswordWithToken(token, "another one")).toBeNull();
    const next = auth.createPasswordToken(EMAIL)!;
    await auth.setPasswordWithToken(next, "another one");
    expect(auth.validateSession(session)).toBeNull();
    expect(await auth.verifyLogin(EMAIL, PASSWORD)).toBeNull();
  });

  it("changes the password with the current one only", async () => {
    const { auth } = await createAccount();
    const [here, other] = [
      auth.createSession(EMAIL),
      auth.createSession(EMAIL),
    ];
    const link = auth.createPasswordToken(EMAIL)!;
    const next = "a different sentence";
    expect(await auth.changePassword(here, "wrong", next)).toBe(false);
    expect(await auth.changePassword(undefined, PASSWORD, next)).toBe(false);
    expect(await auth.changePassword("made up", PASSWORD, next)).toBe(false);
    expect(auth.validateSession(other)?.email).toBe(EMAIL);

    expect(await auth.changePassword(here, PASSWORD, next)).toBe(true);
    expect(auth.validateSession(here)?.email).toBe(EMAIL);
    expect(auth.validateSession(other)).toBeNull();
    expect(auth.isPasswordTokenValid(link)).toBe(false);
    expect(await auth.verifyLogin(EMAIL, PASSWORD)).toBeNull();
    expect(await auth.verifyLogin(EMAIL, next)).toBe(EMAIL);
  });

  it("lets password links expire", async () => {
    const { createPasswordToken, isPasswordTokenValid } = await load();
    const token = createPasswordToken(EMAIL, { create: true })!;
    expect(isPasswordTokenValid(token)).toBe(true);
    vi.useFakeTimers({ now: Date.now() + 49 * 60 * 60 * 1000 });
    expect(isPasswordTokenValid(token)).toBe(false);
  });

  it("creates no link for unknown accounts", async () => {
    const { createPasswordToken } = await load();
    expect(createPasswordToken("nobody@example.test")).toBeNull();
  });
});
