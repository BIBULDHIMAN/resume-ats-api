import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { config, getPlaceholderWarnings } from "./config.js";
import authRoutes from "./routes/auth.js";
import resumeRoutes from "./routes/resumes.js";
import jobRoutes from "./routes/jobs.js";
import scanRoutes from "./routes/scans.js";
import { errorHandler, notFoundHandler } from "./middleware/error.js";

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: config.frontendUrl,
    credentials: true,
  })
);
app.use(express.json({ limit: "2mb" }));
app.use(cookieParser());

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    env: config.nodeEnv,
    placeholderWarnings: getPlaceholderWarnings(),
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/resumes", resumeRoutes);
app.use("/api/jobs", jobRoutes);
app.use("/api/scans", scanRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
