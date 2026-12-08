import { analyze, limited } from '../server/analyze.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' });
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0];
  if (limited(ip)) return res.status(429).json({ error: 'Too many requests. Wait a minute and try again.' });
  const { status, body } = await analyze(req.body?.request);
  res.status(status).json(body);
}
