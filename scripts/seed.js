import bcrypt from "bcryptjs";
import "../src/config.js";
import { DB_FILE, upsertUser } from "../src/store.js";

const SEED_USERS = [
  { name: "Alice Johnson", email: "alice@example.com" },
  { name: "Bob Patel", email: "bob@example.com" },
  { name: "Carol Lee", email: "carol@example.com" },
];

async function main() {
  const rawPassword = process.env.SEED_USER_PASSWORD;
  if (!rawPassword) {
    throw new Error("SEED_USER_PASSWORD is required to seed users.");
  }

  if (rawPassword.length < 6) {
    throw new Error("SEED_USER_PASSWORD must be at least 6 characters.");
  }

  const passwordHash = await bcrypt.hash(rawPassword, 10);

  for (const userData of SEED_USERS) {
    const email = userData.email.trim().toLowerCase();
    const user = await upsertUser({
      name: userData.name.trim(),
      email,
      passwordHash,
    });
    console.log(`Seeded user: ${user.email} (${user.name})`);
  }

  console.log(`Done. Ensured ${SEED_USERS.length} user(s) in ${DB_FILE}.`);
}

main().catch((err) => {
  console.error("Seed failed:", err.message);
  process.exitCode = 1;
});
