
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
