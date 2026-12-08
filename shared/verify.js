// Guard rails for AI output: nothing is Confirmed or Unclear unless its quote is really in the request.
import { CATEGORY, STATUSES } from './categories.js';
import { completePoints } from './points.js';

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Returns the exact slice of the request that matches the quote, or null.
export function findQuote(request, quote) {
  const words = String(quote || '').trim().replace(/^["“'‘]+|["”'’]+$/g, '').split(/\s+/).filter(Boolean);
  if (!words.length) return null;
  const body = words.map((w) => escape(w).replace(/['’]/g, "['’]")).join('\\s+');
  const left = /^\w/.test(words[0]) ? '(?<!\\w)' : '';
  const right = /\w$/.test(words.at(-1)) ? '(?!\\w)' : '';
  const match = request.match(new RegExp(left + body + right, 'i'));
  return match ? match[0] : null;
}

const ONLY_VAGUE = /^(a |an |very )?(modern|simple|clean|nice|beautiful|attractive|professional|good|asap|as soon as possible|quickly|quick|soon|urgent|cheap|affordable|user[- ]friendly)$/i;

export function verifyPoints(request, raw) {
  let rejected = 0;
  const points = [];

  for (const item of Array.isArray(raw) ? raw : []) {
    if (
      !item ||
      !Object.hasOwn(CATEGORY, item.category) ||
      !STATUSES.includes(item.status)
    ) continue;

    const question = String(item.question || '').slice(0, 300);

    if (item.status === 'missing') {
      points.push({
        category: item.category,
        status: 'missing',
        quote: '',
        text: String(item.text || '').slice(0, 300),
        note: String(item.note || '').slice(0, 300),
        question,
      });

      continue;
    }

    const quote = findQuote(request, item.quote);

    if (!quote) {
      rejected += 1;
      continue;
    }

    const status =
      item.status === 'confirmed' && ONLY_VAGUE.test(quote)
        ? 'unclear'
        : item.status;

    const text =
      status === 'confirmed'
        ? quote
        : String(item.text || '').slice(0, 300);

    const note =
      status === 'unclear'
        ? String(item.note || 'Stated vaguely').slice(0, 300)
        : '';

    points.push({
      category: item.category,
      status,
      quote,
      text,
      note,
      question,
    });
  }

  return {
    points: completePoints(points),
    rejected,
    accepted: points.filter((p) => p.status !== 'missing').length,
  };
}
