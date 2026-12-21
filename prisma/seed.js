import bcrypt from "bcryptjs";
import { config, isFakeKey } from "../src/config.js";
import { prisma } from "../src/db.js";

const SEED_USERS = [
  { name: "Alice Johnson", email: "alice@example.com" },
  { name: "Bob Patel", email: "bob@example.com" },
  { name: "Carol Lee", email: "carol@example.com" },
];

async function main() {
  if (isFakeKey(config.databaseUrl)) {
    throw new Error("DATABASE_URL is missing or still uses a placeholder value in .env.");
  }

  const rawPassword = process.env.SEED_USER_PASSWORD;
  if (!rawPassword) {
    throw new Error(
      "SEED_USER_PASSWORD is required to seed users."
    );
  }

  if (rawPassword.length < 6) {
    throw new Error("SEED_USER_PASSWORD must be at least 6 characters.");
  }

  const passwordHash = await bcrypt.hash(rawPassword, 10);

  for (const userData of SEED_USERS) {
    const email = userData.email.trim().toLowerCase();
    const user = await prisma.user.upsert({
      where: { email },
      update: {},
      create: {
        name: userData.name.trim(),
        email,
        passwordHash,
      },
      select: { id: true, name: true, email: true },
    });
    console.log(`Seeded user: ${user.email} (${user.name})`);
  }

  console.log(`Done. Ensured ${SEED_USERS.length} user(s).`);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
