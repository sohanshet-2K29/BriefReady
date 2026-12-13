import { rulesReplyChanges } from '../shared/replyRules.js';

import { analyzeWithRules } from '../shared/rules.js';

export async function requestAnalysis(request) {
  try {
    const response = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ request }),
      signal: AbortSignal.timeout(30000),
    });

    const body = await response.json();

    if (!response.ok) {
      throw new Error(body.error || `Server error: ${response.status}`);
    }

    if (Array.isArray(body.points)) {
      return body;
    }

    throw new Error('Invalid response received from backend.');
  } catch (error) {
    console.error('Backend analysis failed:', error);

    return {
      engine: 'rules',
      points: analyzeWithRules(request),
      rejected: 0,
      aiError: `Backend request failed: ${error.message}`,
    };
  }
}
export async function requestReplyAnalysis({
  originalRequest,
  currentPoints,
  previousReplies = [],
  latestReply
}) {
  try {
    const response = await fetch('/api/reply', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ originalRequest, currentPoints, previousReplies, latestReply }),
      signal: AbortSignal.timeout(30000)
    });

    const body = await response.json();

    if (!response.ok) {
      throw new Error(body.error || `Server error: ${response.status}`);
    }

    if (Array.isArray(body.changes)) {
      return body;
    }

    throw new Error('Invalid reply analysis received from backend.');
  } catch (error) {
    // AI unavailable, not configured, offline or invalid: keep the feature working with the rule engine.
    return {
      changes: rulesReplyChanges(currentPoints, latestReply),
      rejected: 0,
      engine: 'rules',
      aiError: error.message || 'AI unavailable.'
    };
  }
}
