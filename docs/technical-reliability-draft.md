# SmartLearn AI Reliability Technical Draft

## 1) Reliability Goals
- The analysis flow must behave predictably even when survey data is missing or malformed.
- The system must preserve continuity through local fallback even if external AI (Vertex) fails.
- Result narratives must keep an empathetic tone that supports student motivation.

## 2) Architecture Overview
- Frontend: Next.js App Router + Tailwind CSS + Recharts.
- Analysis API: `app/api/analyze/route.ts`.
- Analysis core: `lib/analysis-engine.ts` (validation, scoring, roadmap generation).
- External AI adapter: `lib/vertex.ts` (Vertex request handling).

## 3) Error Handling Strategy
- Input validation: `findMissingAnswers()` checks required items and returns `400` on failure.
- Vertex fallback: `analyzeWithFallback()` switches automatically to local analysis on exceptions.
- User visibility: the UI displays clear natural-language error messages.

## 4) Test Coverage
- Missing-response detection.
- Error handling for incomplete survey payloads.
- Fallback continuity when cloud AI analysis fails.

## 5) Performance and Maintainability Notes
- The analysis core is designed around pure functions for testability and safe refactoring.
- Survey data, analysis logic, and UI are separated to reduce change impact.
- JSON response contracts are structured for future model swaps (Vertex to other LLMs).

## 6) Reliability Summary
- The system uses a three-layer reliability model: Validation + Fallback + Tests.
- Core user flow (diagnosis -> analysis -> roadmap) remains available under dependency failures.
- Output emphasizes practical action guidance rather than shallow labeling.
