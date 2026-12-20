/**
 * Prints values for Vercel → Settings → Environment Variables.
 *   npm run hash-password -- "your-strong-password"
 */
import { randomBytes } from "node:crypto";
import { hashPassword } from "../src/lib/auth/password";

async function main() {
  const password = process.argv[2];
  if (!password || password.length < 10) {
    console.error('Usage: npm run hash-password -- "a-strong-password"   (at least 10 characters)');
    process.exit(1);
  }
  console.log(`APP_PASSWORD_HASH=${await hashPassword(password)}`);
  console.log(`AUTH_SECRET=${randomBytes(48).toString("base64url")}   (new random secret, if you need one)`);
}

main();
