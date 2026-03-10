## SmartLearn AI

SmartLearn AI is a learner-centered diagnostic survey app built with Next.js App Router.
It collects structured survey responses, runs AI analysis through Vertex, and automatically
falls back to local deterministic analysis when cloud AI is unavailable.

## Tech Stack

- Next.js (App Router) + TypeScript
- Tailwind CSS
- Recharts + Lucide icons
- Vertex AI (Gemini) with Google Auth
- Vitest for reliability tests

## Run Locally

```bash
npm install
npm run dev
```

Then open `http://localhost:3000`.

## Environment Variables

Set the following variables before using cloud AI:

- `VERTEX_PROJECT_ID` (required for Vertex calls)
- `VERTEX_LOCATION` (optional, default: `global`)
- `VERTEX_MODEL` (optional, default: `gemini-3-flash-preview`)
- `VERTEX_TIMEOUT_MS` (optional, default: `12000`)
- `VERTEX_MAX_RETRIES` (optional, default: `1`)
- `GCP_KEY_JSON` (service account JSON or base64 JSON)
- or `GOOGLE_APPLICATION_CREDENTIALS` (path to key file)

If Vertex settings are missing or Vertex fails at runtime, the API returns
local fallback analysis so the learner flow continues.

## Reliability Design

- Input validation blocks missing or invalid option IDs before analysis.
- Vertex output is runtime-validated against the expected analysis schema.
- Timeout and retry are applied to Vertex requests.
- Local fallback preserves user experience during cloud failures.
- Unit tests cover missing input, fallback behavior, and schema validation.

## Scripts

```bash
npm run dev
npm run build
npm run start
npm run lint
npm run test
```
