#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

// Safe template files (variable names only, no real secrets)
const SAFE_ENV_FILES = new Set([".env.example", ".env.sample", ".env.template"]);

const SECRET_FILE_RE =
  /(^|[/\s'"=<>])(\.env(?:\.[a-zA-Z0-9_.*-]+)?|credentials\.json|secrets?\.(?:json|ya?ml|toml)|\.aws\/credentials|\.npmrc|\.netrc|id_(?:rsa|ed25519|ecdsa)|[^/\s'"=<>]+\.(?:pem|key|p12|pfx))(?=$|[/\s'"|;&)<>?*])/gi;

const ENV_DUMP_RE =
  /(?:^|[;&|]\s*|\b(?:sh|bash|zsh)\s+-[a-z]*c\s+['"]\s*)(?:\/(?:usr\/)?bin\/)?(?:printenv(?:\s|$|[;&|'"])|env(?:\s+-[^\s]*)*\s*(?:$|[;&|>|'"])|export(?:\s+-p)?\s*(?:$|[;&|>|'"]))/i;

function getBasename(value) {
  return path.posix.basename(value.replace(/\\/g, "/")).toLowerCase();
}

function isSecretPath(filePath) {
  const base = getBasename(filePath);
  if (SAFE_ENV_FILES.has(base)) return false;

  SECRET_FILE_RE.lastIndex = 0;
  let match;
  while ((match = SECRET_FILE_RE.exec(filePath)) !== null) {
    const token = getBasename(match[2]);
    if (!SAFE_ENV_FILES.has(token)) return true;
  }
  return false;
}

function isSecretCommand(command) {
  if (ENV_DUMP_RE.test(command)) return true;

  SECRET_FILE_RE.lastIndex = 0;
  let match;
  while ((match = SECRET_FILE_RE.exec(command)) !== null) {
    const token = getBasename(match[2]);
    if (!SAFE_ENV_FILES.has(token)) return true;
  }
  return false;
}

function respond(obj) {
  process.stdout.write(`${JSON.stringify(obj)}\n`);
}

function main() {
  let payload;
  try {
    const raw = fs.readFileSync(0, "utf8");
    payload = JSON.parse(raw);
  } catch (err) {
    process.stderr.write(`block_secrets: failed to parse stdin JSON: ${err.message}\n`);
    respond({ decision: "allow" });
    return;
  }

  const toolCall = payload?.toolCall ?? {};
  const name = toolCall.name ?? "";
  const args = toolCall.args ?? {};

  if (
    name === "read_file" ||
    name === "write_file" ||
    name === "edit_file" ||
    name === "view_file"
  ) {
    const filePath = args.Path ?? args.AbsolutePath ?? args.path ?? "";
    if (filePath && isSecretPath(String(filePath))) {
      respond({
        decision: "deny",
        reason: `Blocked by project guardrail: access to '${filePath}' is prohibited. Use .env.example for variable names.`,
      });
      return;
    }
  } else if (name === "run_command") {
    const cmd = args.CommandLine ?? args.command ?? "";
    if (cmd && isSecretCommand(String(cmd))) {
      respond({
        decision: "deny",
        reason:
          "Blocked by project guardrail: command accesses secret files or dumps environment variables.",
      });
      return;
    }
  }

  respond({ decision: "allow" });
}

main();
