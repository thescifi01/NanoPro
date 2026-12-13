import express from "express";
import multer from "multer";
import { GoogleGenAI } from "@google/genai";
import path from "node:path";
import { fileURLToPath } from "node:url";

const app = express();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 15 * 1024 * 1024, files: 6 } });
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, "public")));
app.get("/api/health", (_req, res) => res.json({ ok: true, configured: Boolean(process.env.GEMINI_API_KEY) }));

app.post("/api/generate", upload.array("images", 6), async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) return res.status(503).json({ error: "Server par GEMINI_API_KEY set nahi hai. Environment variable add karo." });
    const prompt = String(req.body.prompt || "").trim();
    const mode = req.body.mode === "edit" ? "edit" : "generate";
    if (!prompt) return res.status(400).json({ error: "Prompt likho." });
    if (mode === "edit" && (!req.files || req.files.length === 0)) return res.status(400).json({ error: "Editing ke liye kam se kam ek image upload karo." });

    // Generation: Nano Banana Pro. Editing: Nano Banana 2.1.
    const model = mode === "edit" ? "gemini-nano-banana-2.1" : "gemini-3-pro-image-preview";
    const contents = [];
    for (const file of req.files || []) {
      contents.push({ inlineData: { data: file.buffer.toString("base64"), mimeType: file.mimetype } });
    }
    contents.push(prompt);

    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const response = await ai.models.generateContent({
      model,
      contents,
      config: { responseModalities: ["IMAGE", "TEXT"] }
    });

    const parts = response.candidates?.[0]?.content?.parts || [];
    const images = parts.filter(p => p.inlineData?.data).map(p => ({
      data: p.inlineData.data,
      mimeType: p.inlineData.mimeType || "image/png"
    }));
    const message = parts.filter(p => p.text).map(p => p.text).join("\n");
    if (!images.length) return res.status(502).json({ error: message || "Model ne image return nahi ki. Prompt badal kar try karo." });
    res.json({ images, message, model });
  } catch (error) {
    console.error("Generation error:", error);
    res.status(500).json({ error: error?.message || "Image generate nahi ho payi." });
  }
});

app.listen(PORT, () => console.log(`NanoPro running on http://localhost:${PORT}`));
