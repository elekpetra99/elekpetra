#!/usr/bin/env node
// Generate the value for ADMIN_PASSWORD_HASH.
//
//   node scripts/hash-password.mjs
//
// It asks for the password twice on stdin (nothing is echoed to a log, nothing
// is written to disk) and prints `scrypt:<salt>:<hash>`. Paste that into the
// site's environment variables — never into the repo, never into a chat.
//
// Colon-separated, not `$`-separated: env-file parsers expand `$`, and a hash
// value would silently truncate at the first one.

import { scryptSync, randomBytes } from "node:crypto";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

const rl = createInterface({ input: stdin, output: stdout });

const first = await rl.question("Password: ");
const second = await rl.question("Repeat: ");
rl.close();

if (first !== second) {
  console.error("The two passwords differ. Nothing generated.");
  process.exit(1);
}
if (first.length < 12) {
  console.error("Use at least 12 characters. Nothing generated.");
  process.exit(1);
}

const salt = randomBytes(16);
const hash = scryptSync(first.normalize("NFKC"), salt, 64);

console.log("\nADMIN_PASSWORD_HASH=" + `scrypt:${salt.toString("base64")}:${hash.toString("base64")}`);
console.log("\nAlso set ADMIN_SESSION_SECRET to a long random string (e.g. `openssl rand -base64 48`).");
