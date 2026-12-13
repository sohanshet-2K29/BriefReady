import "dotenv/config";
import express from 'express';
import { fileURLToPath } from 'node:url';
import { analyze, limited } from './analyze.js';
import { aiConfig } from './aiConfig.js';
import replyHandler from '../api/reply.js';

try {
  process.loadEnvFile();
} catch {
  console.warn('.env file could not be loaded.');
}

console.log('AI key loaded:', Boolean(aiConfig().key));

const app = express();

app.use(express.json({ limit: '64kb' }));

// Log every incoming request.
app.use((req, res, next) => {
  console.log('Incoming request:', req.method, req.url);
  next();
});

app.post('/api/analyze', async (req, res) => {
  try {
    if (limited(req.ip)) {
      return res.status(429).json({
        error: 'Too many requests. Wait a minute and try again.',
      });
    }

    const { status, body } = await analyze(req.body?.request);
    return res.status(status).json(body);
  } catch (error) {
    console.error('Analysis route error:', error.message);

    return res.status(500).json({
      error: 'Something went wrong while analysing the request.',
    });
  }
});

// Same handler that Vercel runs, so local development behaves like the deployed app.
app.post('/api/reply', (req, res) => replyHandler(req, res));

app.use(
  express.static(fileURLToPath(new URL('../dist', import.meta.url)))
);

const port = process.env.PORT || 3001;

app.listen(port, () => {
  console.log(`BriefReady running on http://localhost:${port}`);
});
