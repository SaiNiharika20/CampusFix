import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import express from "express";
import { getApp, getApps, initializeApp as initAdminApp } from "firebase-admin/app";
import { getAuth as getAdminAuth } from "firebase-admin/auth";
import { z } from "zod";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Read public Firebase project config to verify ID tokens (verifyIdToken requires no IAM).
const firebaseConfigPath = path.resolve(__dirname, "firebase-applet-config.json");
let firebaseProjectId = "";
try {
  if (fs.existsSync(firebaseConfigPath)) {
    const raw = JSON.parse(fs.readFileSync(firebaseConfigPath, "utf8")) as { projectId?: string };
    if (raw.projectId && raw.projectId !== "remixed-project-id") {
      firebaseProjectId = raw.projectId;
    }
  }
} catch (err) {
  console.error("Failed to read firebase-applet-config.json:", err);
}

const adminApp = firebaseProjectId
  ? getApps().length
    ? getApp()
    : initAdminApp({ projectId: firebaseProjectId })
  : null;

const adminAuth = adminApp ? getAdminAuth(adminApp) : null;

const BOOTSTRAP_ADMIN_EMAIL = "psainiharika2005@gmail.com";

const COMPLAINT_CATEGORIES = [
  "Electricity",
  "Water Supply",
  "Classroom",
  "Laboratory",
  "Washroom",
  "Hostel",
  "Wi-Fi / Internet",
  "Cleanliness",
  "Library",
  "Infrastructure",
  "Other",
] as const;

const PRIORITIES = ["Low", "Medium", "High"] as const;

const geminiClient = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    })
  : null;

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "64kb" }));

// Basic security headers appropriate for iframe preview and Cloud Run.
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});

interface AuthenticatedRequest extends express.Request {
  user?: {
    uid: string;
    email: string;
    emailVerified: boolean;
    isBootstrapAdmin: boolean;
  };
}

// Middleware to verify Firebase ID Token via Firebase Admin Auth (no IAM required).
async function requireAuth(
  req: AuthenticatedRequest,
  res: express.Response,
  next: express.NextFunction
): Promise<void> {
  if (!adminAuth) {
    res.status(503).json({ error: "Firebase authentication verification is not configured on the server." });
    return;
  }

  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    res.status(401).json({ error: "Authentication required. Missing Bearer token." });
    return;
  }

  const token = header.slice("Bearer ".length).trim();
  if (!token || token.length > 8192) {
    res.status(401).json({ error: "Invalid authentication token." });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const email = (decoded.email ?? "").toLowerCase();
    const emailVerified = Boolean(decoded.email_verified);
    req.user = {
      uid: decoded.uid,
      email,
      emailVerified,
      isBootstrapAdmin: emailVerified && email === BOOTSTRAP_ADMIN_EMAIL.toLowerCase(),
    };
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired authentication token." });
  }
}

// Health check for Cloud Run and readiness probes.
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// Verify caller identity and server-side bootstrap admin flag.
app.post("/api/auth/verify", requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  res.json({
    uid: user.uid,
    email: user.email,
    emailVerified: user.emailVerified,
    isBootstrapAdmin: user.isBootstrapAdmin,
  });
});

// Server-side complaint validation & unique reference code generator.
const validateComplaintSchema = z.object({
  title: z.string().trim().min(5, "Title must be at least 5 characters.").max(140),
  description: z.string().trim().min(15, "Description must be at least 15 characters.").max(2000),
  category: z.enum(COMPLAINT_CATEGORIES),
  location: z.string().trim().min(3, "Location must be at least 3 characters.").max(180),
  priority: z.enum(PRIORITIES),
});

app.post("/api/complaints/validate", requireAuth, (req: AuthenticatedRequest, res) => {
  if (!req.user?.emailVerified) {
    res.status(403).json({ error: "Please verify your email address before submitting complaints." });
    return;
  }

  const parsed = validateComplaintSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "Validation failed.",
      details: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    });
    return;
  }

  const year = new Date().getFullYear();
  const suffix = crypto.randomInt(100000, 999999);
  const referenceCode = `CF-${year}-${suffix}`;
  const complaintId = `cmp_${crypto.randomBytes(8).toString("hex")}`;

  res.json({
    valid: true,
    complaintId,
    referenceCode,
    sanitized: parsed.data,
  });
});

// Optional Gemini AI classification & admin summary endpoint (server-side only).
const classifySchema = z.object({
  title: z.string().trim().max(140).optional().default(""),
  description: z.string().trim().min(10, "Please enter at least 10 characters to analyze.").max(2000),
  location: z.string().trim().max(180).optional().default(""),
});

const aiResponseSchema = {
  type: "object",
  properties: {
    suggestedCategory: {
      type: "string",
      enum: [...COMPLAINT_CATEGORIES],
      description: "The single best matching campus complaint category.",
    },
    suggestedPriority: {
      type: "string",
      enum: [...PRIORITIES],
      description: "Recommended urgency: High for safety/outages/major leaks, Medium for disrupted classes/hostels, Low for minor wear.",
    },
    summary: {
      type: "string",
      description: "A concise 1-2 sentence objective summary for campus administrators (max 240 chars).",
    },
    recommendedDepartment: {
      type: "string",
      description: "Suggested campus department name to route this issue to.",
    },
    rationale: {
      type: "string",
      description: "Brief 1-sentence reason for the suggested priority.",
    },
  },
  required: ["suggestedCategory", "suggestedPriority", "summary", "recommendedDepartment", "rationale"],
};

app.post("/api/ai/classify", requireAuth, async (req: AuthenticatedRequest, res) => {
  if (!geminiClient) {
    res.status(503).json({
      error: "AI classification is currently unavailable because the server API key is not configured.",
    });
    return;
  }

  const parsed = classifySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message ?? "Invalid input for AI analysis.",
    });
    return;
  }

  const { title, description, location } = parsed.data;
  const prompt = [
    "Analyze this campus facility/maintenance complaint and provide a classification suggestion.",
    "Remember: this is only an advisory suggestion for administrators.",
    title ? `Title: ${title}` : null,
    location ? `Location: ${location}` : null,
    `Description: ${description}`,
    `Allowed categories: ${COMPLAINT_CATEGORIES.join(", ")}`,
    `Allowed priorities: Low, Medium, High`,
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const interaction = await geminiClient.interactions.create({
      model: "gemini-helium",
      system_instruction:
        "You are a concise university facilities triage assistant. Classify student campus complaints objectively into one of the exact allowed categories, suggest an appropriate priority (Low, Medium, or High), name the best campus maintenance department, and write a brief factual summary for administrators. Never invent facts not in the complaint.",
      input: prompt,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: aiResponseSchema,
      },
      generation_config: {
        thinking_level: "low",
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: "AI service returned an empty response. Please try again." });
      return;
    }

    const result = JSON.parse(rawText) as {
      suggestedCategory: string;
      suggestedPriority: string;
      summary: string;
      recommendedDepartment: string;
      rationale: string;
    };

    const safeCategory = COMPLAINT_CATEGORIES.includes(
      result.suggestedCategory as (typeof COMPLAINT_CATEGORIES)[number]
    )
      ? result.suggestedCategory
      : "Other";

    const safePriority = PRIORITIES.includes(result.suggestedPriority as (typeof PRIORITIES)[number])
      ? result.suggestedPriority
      : "Medium";

    res.json({
      suggestedCategory: safeCategory,
      suggestedPriority: safePriority,
      summary: String(result.summary ?? "").slice(0, 500),
      recommendedDepartment: String(result.recommendedDepartment ?? "").slice(0, 120),
      rationale: String(result.rationale ?? "").slice(0, 280),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to analyze complaint.";
    console.error("AI classify error:", message);
    if (message.includes("403") || message.includes("API_KEY_INVALID")) {
      res.status(502).json({ error: "AI API key error. Please check the key in Settings > Secrets." });
      return;
    }
    if (message.includes("429") || message.includes("RESOURCE_EXHAUSTED")) {
      res.status(429).json({ error: "AI rate limit reached. Please try again shortly." });
      return;
    }
    res.status(502).json({ error: "Unable to complete AI analysis right now. You can select the category and priority manually." });
  }
});

// Mount Vite in dev or serve built static files in production.
async function startServer() {
  const isProd = process.env.NODE_ENV === "production";
  const port = Number(process.env.PORT) || 3000;

  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(port, "0.0.0.0", () => {
    console.log(`Campus Fix server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error("Fatal server startup error:", err);
  process.exit(1);
});
