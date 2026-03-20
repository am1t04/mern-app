# AI Flow Backend

1. Copy `.env.example` to `.env` and set `OPENROUTER_API_KEY`, `MONGODB_URI`, `PORT`.
2. npm install
3. npm run dev

Endpoints:
- POST /api/ask-ai { prompt }
- POST /api/save { prompt, answer }
- GET /api/history
