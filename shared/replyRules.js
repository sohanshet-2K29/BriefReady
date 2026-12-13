// Rule-based fallback for client replies, used when the AI is unavailable or not configured.
// It produces the same "proposed changes" shape as /api/reply so the review-and-apply flow is identical.
import { analyzeWithRules } from './rules.js';
import { ADDITIVE, sameValue } from './merge.js';
import { CATEGORY } from './categories.js';

const REPLACE = /\b(actually|instead|change(d)? (it )?to|now|revised?|updated?|no longer|rather|correction)\b/i;

export function rulesReplyChanges(points, replyText) {
  const found = analyzeWithRules(String(replyText || '')).filter((p) => p.status !== 'missing');
  const changes = [];

  for (const rp of found) {
    const same = points.filter((p) => p.category === rp.category);
    const real = same.filter((p) => p.status !== 'missing');
    if (real.some((p) => sameValue(rp.category, p.text, rp.text))) continue;

    const base = {
      category: rp.category,
      newValue: rp.text || rp.quote,
      evidence: rp.quote || rp.text,
      explanation: 'Found by the rule engine (AI was not available).',
      question: '',
    };

    if (rp.status === 'unclear') {
      const target = same.find((p) => p.status !== 'confirmed') || same[0];
      if (target) {
        changes.push({ ...base, action: 'unclear', targetPointId: target.id, question: rp.question || CATEGORY[rp.category]?.ask || '' });
      } else {
        changes.push({ ...base, action: 'add', targetPointId: null });
      }
      continue;
    }

    const confirmed = real.find((p) => p.status === 'confirmed');
    if (!ADDITIVE.has(rp.category) && confirmed) {
      changes.push({
        ...base,
        action: REPLACE.test(replyText) ? 'update' : 'conflict',
        targetPointId: confirmed.id,
      });
    } else {
      changes.push({ ...base, action: 'add', targetPointId: null });
    }
  }
  return changes;
}
