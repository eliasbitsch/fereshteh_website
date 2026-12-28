/**
 * Creates a one-time link to set the password of an admin account.
 *
 *   docker exec fereshteh-website bun scripts/admin-link.ts            list accounts
 *   docker exec fereshteh-website bun scripts/admin-link.ts <e-mail>   create a link
 *   ... <e-mail> --new                                                 add an account
 *
 * The link works once and for 48 hours. Send it over a private channel.
 */
import { createPasswordToken, listAccounts } from "../src/server/auth";

const [email, flag] = process.argv.slice(2);
const site = process.env.SITE_URL ?? "https://fereshteh-hosseini.com";

if (email) {
  const token = createPasswordToken(email, { create: flag === "--new" });
  if (!token) {
    console.error("No account with this address. Add --new to create it.");
    process.exit(1);
  }
  console.info(`${site}/admin/password#${token}`);
} else {
  for (const account of listAccounts()) {
    const state = account.hasPassword ? "password set" : "needs a new password";
    console.info(`${account.email}  ${state}`);
  }
}
