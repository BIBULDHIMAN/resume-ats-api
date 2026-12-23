import app from "./app.js";
import { config, getPlaceholderWarnings } from "./config.js";
import { DB_FILE } from "./store.js";

const server = app.listen(config.port, () => {
  console.log(`Resume ATS API running at http://localhost:${config.port}`);
  console.log(`Local file store: ${DB_FILE}`);

  const warnings = getPlaceholderWarnings();
  if (warnings.length > 0) {
    console.warn("\n[Setup Reminder] Placeholder keys detected in .env:");
    for (const w of warnings) {
      console.warn(`  - ${w}`);
    }
    console.warn("");
  }
});

function shutdown() {
  console.log("Shutting down server...");
  server.close(() => process.exit(0));
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
