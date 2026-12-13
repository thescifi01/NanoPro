# NanoPro

A minimal AI image studio powered by Google's official `@google/genai` JavaScript SDK.

## Models

- **Create image:** Nano Banana Pro — `gemini-3-pro-image-preview`
- **Edit image:** Nano Banana 2.1 — `gemini-nano-banana-2.1`

## Requirements

- Node.js 22+
- A Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey)
- API access and billing/availability for the selected models

## Run locally

```bash
npm install
```

Set your API key as an environment variable (never put it in frontend code):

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

Deploy as a Node.js web service. Set:

- Build command: `npm install`
- Start command: `npm start`
- Environment variable: `GEMINI_API_KEY` = your secret API key

Do not commit your API key or expose it in browser JavaScript.

## Notes

- Image editing accepts up to 6 reference images, max 15 MB each.
- Generated images are returned to the browser for download and are not saved to a database.
- Model access, pricing, and quotas depend on your Google AI account and API availability.
