import express from "express";
import multer from "multer";
import { GoogleGenAI } from "@google/genai";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const app = express();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024, files: 14 },
  fileFilter: (_req, file, done) => {
    const allowed = ["image/png", "image/jpeg", "image/webp", "image/heic", "image/heif"];
    done(allowed.includes(file.mimetype) ? null : new Error("Unsupported image format."), allowed.includes(file.mimetype));
  }
});
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, "public")));
app.get("/api/health", (_req, res) => res.json({ ok: true, configured: Boolean(process.env.GEMINI_API_KEY) }));

app.post("/api/generate", upload.array("images", 14), async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({ error: "GEMINI_API_KEY is missing. Add it to your server environment variables." });
    }

    const prompt = String(req.body.prompt || "").trim();
    const mode = req.body.mode === "edit" ? "edit" : "generate";
    const aspectRatio = String(req.body.aspectRatio || "1:1");
    const imageSize = String(req.body.imageSize || "1K").toUpperCase();
    const ratios = ["1:1", "2:3", "3:2", "3:4", "4:3", "4:5", "5:4", "9:16", "16:9", "21:9"];
    if (!prompt) return res.status(400).json({ error: "Write a prompt before generating." });
    if (prompt.length > 3000) return res.status(400).json({ error: "Prompt must be 3,000 characters or fewer." });
    if (mode === "edit" && (!req.files || req.files.length === 0)) {
      return res.status(400).json({ error: "Upload at least one image to edit." });
    }
    if (!ratios.includes(aspectRatio)) return res.status(400).json({ error: "Unsupported aspect ratio." });
    if (!["1K", "2K", "4K"].includes(imageSize)) return res.status(400).json({ error: "Unsupported image size." });

    // Nano Banana Pro for creation; Nano Banana 2.1 for image editing.
    const model = mode === "edit" ? "gemini-nano-banana-2.1" : "gemini-3-pro-image";
    const contents = [];
    for (const file of req.files || []) {
      contents.push({ inlineData: { data: file.buffer.toString("base64"), mimeType: file.mimetype } });
    }
    contents.push(prompt);

    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const response = await ai.models.generateContent({
      model,
      contents,
      config: {
        responseModalities: ["IMAGE", "TEXT"],
        imageConfig: { aspectRatio, imageSize }
      }
    });

    const parts = response.candidates?.[0]?.content?.parts || [];
    const images = parts.filter(part => part.inlineData?.data).map(part => ({
      data: part.inlineData.data,
      mimeType: part.inlineData.mimeType || "image/png"
    }));
    const message = parts.filter(part => part.text).map(part => part.text).join("\n");
    if (!images.length) return res.status(502).json({ error: message || "The model did not return an image. Try a different prompt." });
    res.json({ images, message, model, aspectRatio, imageSize });
  } catch (error) {
    console.error("Image generation error:", error);
    const status = error?.status && Number.isInteger(error.status) ? error.status : 500;
    res.status(status).json({ error: error?.message || "Image generation failed. Please try again." });
  }
});

app.use((error, _req, res, _next) => {
  if (error instanceof multer.MulterError) return res.status(400).json({ error: error.message });
  res.status(400).json({ error: error?.message || "Invalid upload." });
});

export default app;

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  app.listen(PORT, () => console.log(`NanoPro is running on port ${PORT}`));
}
