import dotenv from "dotenv";

dotenv.config();

export const config = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || "development",
  frontendUrl: (process.env.FRONTEND_URL || "http://localhost:5173").replace(/\/+$/, ""),
  jwtSecret: process.env.JWT_SECRET || "",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  geminiApiKey: process.env.GEMINI_API_KEY || "",
  geminiModel: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
};

export function isFakeKey(value) {
  return !value || value.includes("FAKE") || value.includes("REPLACE_ME");
}

export function getPlaceholderWarnings() {
  const warnings = [];
  if (isFakeKey(config.jwtSecret)) {
    warnings.push("JWT_SECRET still uses a fake placeholder value.");
  }
  if (isFakeKey(config.geminiApiKey)) {
    warnings.push("GEMINI_API_KEY still uses a fake placeholder key.");
  }
  return warnings;
}
