require('dotenv').config();
const express = require('express');
const cors = require('cors');
const axios = require('axios');
const { MongoClient } = require('mongodb');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 4000;
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
const MONGODB_URI = process.env.MONGODB_URI;

if (!OPENROUTER_API_KEY) {
  console.error('Missing OPENROUTER_API_KEY in .env');
  process.exit(1);
}
if (!MONGODB_URI) {
  console.error('Missing MONGODB_URI in .env');
  process.exit(1);
}

const client = new MongoClient(MONGODB_URI, { useNewUrlParser: true, useUnifiedTopology: true });
let db;

async function connectMongo() {
  await client.connect();
  db = client.db();
  console.log('Connected to MongoDB', db.databaseName);
}

connectMongo().catch((error) => {
  console.error('Could not connect to MongoDB', error);
  process.exit(1);
});

function unwrapOpenRouterResponse(data) {
  // OpenRouter may return top-level result in choices[0].message.content[0].text or a string.
  const choice = data?.choices?.[0];
  if (!choice) return null;

  const message = choice.message || {};
  if (message.content) {
    if (Array.isArray(message.content)) {
      const first = message.content[0];
      if (typeof first === 'string') return first;
      if (first?.text) return first.text;
    }
    if (typeof message.content === 'string') return message.content;
  }

  if (choice?.text) return choice.text;
  return null;
}

app.post('/api/ask-ai', async (req, res) => {
  const prompt = req.body.prompt;
  if (!prompt || typeof prompt !== 'string') {
    return res.status(400).json({ error: 'Missing prompt string in body' });
  }

  try {
    const response = await axios.post(
      'https://api.openrouter.ai/v1/chat/completions',
      {
        model: 'google/gemini-2.0-flash-lite-preview-02-05:free',
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 512,
        temperature: 0.5
      },
      {
        headers: {
          Authorization: `Bearer ${OPENROUTER_API_KEY}`,
          'Content-Type': 'application/json'
        }
      }
    );

    const answer = unwrapOpenRouterResponse(response.data);
    if (!answer) {
      return res.status(500).json({ error: 'Unexpected OpenRouter response format', details: response.data });
    }

    return res.json({ answer });
  } catch (error) {
    console.error('OpenRouter request failed', error?.response?.data || error.message);
    return res.status(500).json({ error: 'AI request failed', details: error?.response?.data || error.message });
  }
});

app.post('/api/save', async (req, res) => {
  const { prompt, answer } = req.body;
  if (!prompt || !answer) {
    return res.status(400).json({ error: 'prompt and answer are required' });
  }

  try {
    const collection = db.collection('ai_history');
    const doc = { prompt, answer, createdAt: new Date() };
    const result = await collection.insertOne(doc);
    return res.json({ success: true, id: result.insertedId });
  } catch (error) {
    console.error('MongoDB save failed', error);
    return res.status(500).json({ error: 'Failed to save to DB', details: error.message });
  }
});

app.get('/api/history', async (req, res) => {
  try {
    const collection = db.collection('ai_history');
    const list = await collection.find({}, { projection: { prompt: 1, answer: 1, createdAt: 1 } }).sort({ createdAt: -1 }).limit(20).toArray();
    return res.json({ history: list });
  } catch (error) {
    console.error('MongoDB history failed', error);
    return res.status(500).json({ error: 'Failed to retrieve history', details: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`AI Flow backend running on http://localhost:${PORT}`);
});
