import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config, isFakeKey } from "../src/config.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const prismaBin = path.join(rootDir, "node_modules", "prisma", "build", "index.js");
const seedScript = path.join(rootDir, "prisma", "seed.js");

const shouldSeed = process.argv.includes("--seed");

function runNode(scriptPath, args = []) {
  execFileSync(process.execPath, [scriptPath, ...args], {
    cwd: rootDir,
    stdio: "inherit",
    env: process.env,
  });
}

if (isFakeKey(config.databaseUrl)) {
  console.error(
    "Error: DATABASE_URL is missing or still uses a placeholder value in .env."
  );
  process.exit(1);
}

try {
  console.log("Applying database migrations...");
  runNode(prismaBin, ["migrate", "deploy"]);

  console.log("Generating Prisma client...");
  runNode(prismaBin, ["generate"]);

  if (shouldSeed) {
    console.log("Seeding users...");
    runNode(seedScript);
  }

  console.log("Migration complete.");
} catch (err) {
  console.error("Migration failed:", err.message);
  process.exit(1);
}
