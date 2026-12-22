import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

function getApiErrorDetails(error: unknown): { status: number; message: string } {
  const err = error as { status?: number; message?: string; code?: number };
  const status = Number(err?.status || err?.code || 500);
  const raw = err?.message || "Upstream AI request failed.";
  if (status === 400 || status === 403) {
    return {
      status,
      message:
        "Gemini API access failed. Please verify the API key configured in Settings > Secrets.",
    };
  }
  if (status === 429) {
    return {
      status: 429,
      message:
        "Rate limit reached on the Gemini API. Please wait a moment and try again.",
    };
  }
  return { status: status >= 400 && status < 600 ? status : 500, message: raw };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  app.post("/api/ai/match-batch", async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          "GEMINI_API_KEY is not configured on the server. Add your key in Settings > Secrets to enable AI batch matching.",
      });
      return;
    }

    const { query, hostelName, batches } = req.body ?? {};
    if (typeof query !== "string" || !query.trim()) {
      res.status(400).json({ error: "Please enter what you are craving or your budget." });
      return;
    }
    if (!Array.isArray(batches) || batches.length === 0) {
      res.status(400).json({ error: "No open batches are available to match right now." });
      return;
    }

    const compactBatches = batches.slice(0, 12).map((b) => ({
      batchId: String(b.batchId ?? ""),
      restaurantName: String(b.restaurantName ?? ""),
      cuisine: String(b.cuisine ?? ""),
      hostelName: String(b.hostelName ?? ""),
      sameHostel: Boolean(b.sameHostel),
      orderCount: Number(b.orderCount ?? 0),
      currentFee: Number(b.currentFee ?? 45),
      nextFeeIfJoined: Number(b.nextFeeIfJoined ?? 25),
      secondsLeft: Number(b.secondsLeft ?? 0),
      etaMinutes: Number(b.etaMinutes ?? 30),
      sampleItems: Array.isArray(b.sampleItems) ? b.sampleItems.slice(0, 5) : [],
    }));

    try {
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        store: false,
        system_instruction:
          "You are Swiggy CampusBatch's smart food batch matcher. Recommend the top 2–3 open campus delivery batches that best fit the student's craving, budget, dietary preference, hostel proximity, and delivery fee savings. Keep reasons crisp, specific, and practical (under 24 words each). Only return batchIds from the provided list.",
        input: JSON.stringify({
          studentHostel: String(hostelName || "Campus"),
          studentRequest: query.trim().slice(0, 280),
          openBatches: compactBatches,
        }),
        generation_config: {
          thinking_level: "low",
        },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              summary: {
                type: "string",
                description: "One short sentence summarizing the smartest batch strategy.",
              },
              recommendations: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    batchId: { type: "string" },
                    reason: {
                      type: "string",
                      description: "Concise explanation covering food fit, fee saving, and timing.",
                    },
                    tradeoff: {
                      type: "string",
                      description: "Short note such as 'Walk 2 mins to adjacent gate' or 'Exact hostel drop'.",
                    },
                    suggestedDish: {
                      type: "string",
                      description: "Best matching dish name from sampleItems.",
                    },
                  },
                  required: ["batchId", "reason", "tradeoff", "suggestedDish"],
                },
              },
            },
            required: ["summary", "recommendations"],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: "Gemini returned an empty response. Please try again." });
        return;
      }

      const parsed = JSON.parse(rawText);
      const validIds = new Set(compactBatches.map((b) => b.batchId));
      const filteredRecs = Array.isArray(parsed.recommendations)
        ? parsed.recommendations
            .filter((r: { batchId?: string }) => r && validIds.has(String(r.batchId)))
            .slice(0, 3)
        : [];

      res.json({
        summary: String(parsed.summary || "Matched open campus batches to maximize your savings."),
        recommendations: filteredRecs,
      });
    } catch (error) {
      const details = getApiErrorDetails(error);
      res.status(details.status).json({ error: details.message });
    }
  });

  app.post("/api/ai/optimize-ops", async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          "GEMINI_API_KEY is not configured on the server. Add your key in Settings > Secrets to enable AI merge suggestions.",
      });
      return;
    }

    const { batches, soloOrders, hostels } = req.body ?? {};
    if (!Array.isArray(soloOrders) || soloOrders.length === 0) {
      res.status(400).json({ error: "No unbatched solo orders currently need consolidation." });
      return;
    }

    const compactBatches = Array.isArray(batches)
      ? batches.slice(0, 12).map((b) => ({
          batchId: String(b.batchId ?? ""),
          restaurantId: String(b.restaurantId ?? ""),
          restaurantName: String(b.restaurantName ?? ""),
          hostelId: String(b.hostelId ?? ""),
          hostelName: String(b.hostelName ?? ""),
          clusterZone: String(b.clusterZone ?? ""),
          orderCount: Number(b.orderCount ?? 0),
          secondsLeft: Number(b.secondsLeft ?? 0),
        }))
      : [];

    const compactSolos = soloOrders.slice(0, 12).map((s) => ({
      soloId: String(s.soloId ?? ""),
      studentName: String(s.studentName ?? ""),
      restaurantId: String(s.restaurantId ?? ""),
      restaurantName: String(s.restaurantName ?? ""),
      hostelId: String(s.hostelId ?? ""),
      hostelName: String(s.hostelName ?? ""),
      clusterZone: String(s.clusterZone ?? ""),
      subtotal: Number(s.subtotal ?? 0),
    }));

    try {
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        store: false,
        system_instruction:
          "You are Swiggy CampusBatch's operations consolidation advisor. Propose up to 3 practical merges that absorb unbatched soloOrders into open collecting batches—preferring same restaurant first, then adjacent hostels in the same clusterZone. Only use exact soloId and targetBatchId values from the input.",
        input: JSON.stringify({
          hostels: Array.isArray(hostels) ? hostels.slice(0, 8) : [],
          openBatches: compactBatches,
          unbatchedSoloOrders: compactSolos,
        }),
        generation_config: {
          thinking_level: "low",
        },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              headline: {
                type: "string",
                description: "Concise operations summary of potential trip savings.",
              },
              suggestions: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    soloId: { type: "string" },
                    targetBatchId: { type: "string" },
                    rationale: {
                      type: "string",
                      description: "Short reason explaining route/restaurant alignment and impact.",
                    },
                    estimatedDistanceSavedKm: {
                      type: "number",
                    },
                  },
                  required: [
                    "soloId",
                    "targetBatchId",
                    "rationale",
                    "estimatedDistanceSavedKm",
                  ],
                },
              },
            },
            required: ["headline", "suggestions"],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: "Gemini returned an empty optimization response." });
        return;
      }

      const parsed = JSON.parse(rawText);
      const validSoloIds = new Set(compactSolos.map((s) => s.soloId));
      const validBatchIds = new Set(compactBatches.map((b) => b.batchId));
      const suggestions = Array.isArray(parsed.suggestions)
        ? parsed.suggestions
            .filter(
              (s: { soloId?: string; targetBatchId?: string }) =>
                s && validSoloIds.has(String(s.soloId)) && validBatchIds.has(String(s.targetBatchId))
            )
            .slice(0, 3)
        : [];

      res.json({
        headline: String(parsed.headline || "Consolidation opportunities identified."),
        suggestions,
      });
    } catch (error) {
      const details = getApiErrorDetails(error);
      res.status(details.status).json({ error: details.message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Swiggy CampusBatch server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
