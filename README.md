# AI Flow Fullstack App

## Backend
1. cd backend
2. npm install
3. cp .env.example .env and set `OPENROUTER_API_KEY`, `MONGODB_URI`, optionally `PORT`
4. npm run dev

## Frontend
1. cd frontend
2. npm install
3. npm run dev
4. Open http://localhost:5173

## Behavior
- Enter prompt in the input node.
- Click Run Flow to call backend `/api/ask-ai`.
- AI answer appears in result node.
- Click Save to persist prompt+answer in MongoDB.
- History appears on the right.
