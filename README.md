# NanoPro — Minimal AI Image Studio

A clean, responsive image generation and editing app built with Express and Google's official `@google/genai` SDK.

## Modes

- **Create:** Nano Banana Pro — `gemini-3-pro-image`
- **Edit:** Nano Banana 2.1 — `gemini-nano-banana-2.1`

## Features

- Minimal, responsive interface
- Text-to-image generation and image editing
- Up to 14 reference images for editing (15 MB each)
- Aspect ratio controls
- 1K, 2K and 4K output-size controls
- Preview and download generated images
- API key kept on the server

## Requirements

- Node.js 22+
- Gemini API key and access to the selected models

## Run locally

```bash
npm install
```

Set the API key in your terminal:

**macOS/Linux**
```bash
export GEMINI_API_KEY="YOUR_API_KEY"
npm start
```

**Windows PowerShell**
```powershell
$env:GEMINI_API_KEY="YOUR_API_KEY"
npm start
```

Open http://localhost:3000.

## Deploy

Deploy as a Node.js web service:

- Build command: `npm install`
- Start command: `npm start`
- Environment variable: `GEMINI_API_KEY` = your Gemini API key

Never commit your API key or put it in browser-side JavaScript.

## Model availability

The app uses these model IDs:
- `gemini-3-pro-image`
- `gemini-nano-banana-2.1`

Model access, supported API surface, billing and quotas depend on your Google account and project configuration. The model IDs are documented on Google's Gemini platform documentation.


## Gallery

NanoPro automatically saves each successful generated or edited image to the browser's local IndexedDB database.

- Open **Gallery** in the top navigation to view saved images.
- Preview an image by selecting its thumbnail.
- Download or delete individual images.
- Clear the entire gallery from the Gallery page.
- Gallery data is local to the current browser and device. It is not synced between devices, users, or browsers and may be cleared if browser site data is removed.
- No gallery database or image hosting service is required.
