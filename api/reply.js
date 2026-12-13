import { analyzeReply } from '../server/reply.js';
import { limited } from '../server/analyze.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({
      error: 'Use POST.'
    });
  }

  const ip = String(req.headers['x-forwarded-for'] || '')
    .split(',')[0];

  if (limited(ip)) {
    return res.status(429).json({
      error: 'Too many requests. Wait a minute and try again.'
    });
  }

  try {
    const {
      originalRequest,
      currentPoints,
      previousReplies,
      latestReply
    } = req.body || {};

    if (
      typeof originalRequest !== 'string' ||
      !originalRequest.trim() ||
      typeof latestReply !== 'string' ||
      !latestReply.trim() ||
      !Array.isArray(currentPoints) ||
      !Array.isArray(previousReplies || [])
    ) {
      return res.status(400).json({
        error: 'Invalid reply analysis request.'
      });
    }

    if (
      originalRequest.length > 5000 ||
      latestReply.length > 5000 ||
      currentPoints.length > 100 ||
      (previousReplies || []).length > 20
    ) {
      return res.status(413).json({
        error: 'Request exceeds the allowed limits.'
      });
    }

    const { status, body } = await analyzeReply({
      originalRequest,
      currentPoints,
      previousReplies: previousReplies || [],
      latestReply
    });

    return res.status(status).json(body);

  } catch (error) {
    console.error('Reply analysis endpoint failed:', error);

    return res.status(500).json({
      error: 'Unable to analyse the client reply.'
    });
  }
}