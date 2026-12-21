import { GoogleGenAI } from "@google/genai";
import { config, isFakeKey } from "../config.js";

function clampScore(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(100, Math.round(num)));
}

function toStringArray(value) {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === "string" ? item.trim() : JSON.stringify(item)))
    .filter(Boolean);
}

function parseJsonResponse(rawText) {
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/, "");
  return JSON.parse(cleaned);
}

export async function analyzeResumeWithGemini({
  resumeText,
  jobDescriptionText,
  jobTitle,
  company,
  basicFormattingIssues = [],
}) {
  if (isFakeKey(config.geminiApiKey)) {
    const err = new Error(
      "Gemini AI is not configured yet. Replace GEMINI_API_KEY in .env with your real Google AI Studio key."
    );
    err.status = 503;
    throw err;
  }

  const ai = new GoogleGenAI({ apiKey: config.geminiApiKey });

  const prompt = `
You are an experienced Applicant Tracking System (ATS) and senior technical recruiter.
Evaluate the candidate's resume strictly against the job description below.
Do NOT invent or assume skills or experience that are not in the resume.

Job Title: ${jobTitle || "Not specified"}
Company: ${company || "Not specified"}

Pre-detected basic formatting checks:
${basicFormattingIssues.length ? basicFormattingIssues.map((i) => `- ${i}`).join("\n") : "- None"}

Return ONLY valid JSON matching this exact shape:
{
  "overallScore": number (0-100),
  "categoryScores": {
    "skillsMatch": number (0-100),
    "experienceRelevance": number (0-100),
    "keywordMatch": number (0-100),
    "formattingReadability": number (0-100)
  },
  "matchedSkills": string[],
  "missingSkills": string[],
  "formattingIssues": string[],
  "suggestions": string[],
  "summary": string
}

Guidelines:
- Keep "matchedSkills" and "missingSkills" concise (skills, tools, frameworks, key qualifications).
- Include 4 to 7 concrete, actionable "suggestions" tailored to this exact resume and JD (including bullet-point rewrite ideas where helpful).
- Merge relevant pre-detected formatting checks into "formattingIssues".
- Write a clear 2-3 sentence "summary".

=== JOB DESCRIPTION ===
${jobDescriptionText}

=== RESUME ===
${resumeText}
`.trim();

  const response = await ai.models.generateContent({
    model: config.geminiModel,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
    },
  });

  const rawText = response?.text;
  if (!rawText) {
    throw new Error("Gemini returned an empty response. Please try again.");
  }

  let parsed;
  try {
    parsed = parseJsonResponse(rawText);
  } catch {
    throw new Error("Gemini returned invalid JSON. Please try running the scan again.");
  }

  return {
    overallScore: clampScore(parsed.overallScore),
    categoryScores: {
      skillsMatch: clampScore(parsed.categoryScores?.skillsMatch),
      experienceRelevance: clampScore(parsed.categoryScores?.experienceRelevance),
      keywordMatch: clampScore(parsed.categoryScores?.keywordMatch),
      formattingReadability: clampScore(parsed.categoryScores?.formattingReadability),
    },
    matchedSkills: toStringArray(parsed.matchedSkills),
    missingSkills: toStringArray(parsed.missingSkills),
    formattingIssues: toStringArray(parsed.formattingIssues),
    suggestions: toStringArray(parsed.suggestions),
    summary:
      typeof parsed.summary === "string" && parsed.summary.trim()
        ? parsed.summary.trim()
        : "Analysis completed.",
  };
}
