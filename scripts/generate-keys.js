#!/usr/bin/env node

/**
 * Helper script to generate RSA key pairs for JWT signing
 * Usage: node scripts/generate-keys.js
 */

const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const keysDir = path.join(process.cwd(), "keys");

if (!fs.existsSync(keysDir)) {
  fs.mkdirSync(keysDir, { recursive: true });
}

function generateKeyPair(name) {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", {
    modulusLength: 2048,
    publicKeyEncoding: {
      type: "spki",
      format: "pem",
    },
    privateKeyEncoding: {
      type: "pkcs8",
      format: "pem",
    },
  });

  const privatePath = path.join(keysDir, `${name}-private.pem`);
  const publicPath = path.join(keysDir, `${name}-public.pem`);

  fs.writeFileSync(privatePath, privateKey, { mode: 0o600 });
  fs.writeFileSync(publicPath, publicKey, { mode: 0o644 });

  console.log(`✓ Generated ${name} key pair:`);
  console.log(`  Private: ${privatePath}`);
  console.log(`  Public:  ${publicPath}`);
}

console.log("Generating RSA key pairs for JWT signing...\n");

generateKeyPair("access");
generateKeyPair("refresh");

console.log("\n✓ All keys generated successfully!");
console.log("\nUpdate your .env file with the key paths:");
console.log("  JWT_ACCESS_PRIVATE_KEY_PATH=./keys/access-private.pem");
console.log("  JWT_ACCESS_PUBLIC_KEY_PATH=./keys/access-public.pem");
console.log("  JWT_REFRESH_PRIVATE_KEY_PATH=./keys/refresh-private.pem");
console.log("  JWT_REFRESH_PUBLIC_KEY_PATH=./keys/refresh-public.pem");

