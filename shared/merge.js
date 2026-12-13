// Feature 1 - merge a client's reply (or approved questionnaire answers) into an existing brief.
// Pure functions, no network: the reply is analysed first (AI or rules), then merged here.
import { CATEGORY } from './categories.js';

// Categories where several different values can all be true at once.
export const ADDITIVE = new Set(['features', 'pages', 'content', 'acceptance']);

const norm = (s) =>
  String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9₹$.\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const numbers = (s) =>
  (String(s).replace(/,/g, '').match(/\d+(\.\d+)?/g) || []).map(Number).sort((a, b) => a - b);

// Two texts say the same thing if they normalise equally, or (for numeric categories) carry the same numbers.
export function sameValue(category, a, b) {
  if (norm(a) === norm(b)) return true;
  if (['budget', 'pages', 'deadline'].includes(category)) {
    const x = numbers(a);
    const y = numbers(b);
    if (x.length && x.length === y.length && x.every((n, i) => n === y[i])) return true;
  }
  const na = norm(a);
  const nb = norm(b);
  return na.length > 8 && nb.length > 8 && (na.includes(nb) || nb.includes(na));
}

let counter = 0;
const newId = () => `r${Date.now().toString(36)}${(counter++).toString(36)}`;

const fromReply = (p, source) => ({
  ...p,
  id: newId(),
  source,
  status: p.status,
  question: p.status === 'confirmed' ? '' : p.question || CATEGORY[p.category]?.ask || '',
});

/**
 * @param {Array} points existing points
 * @param {Array} replyPoints points analysed from the reply
 * @param {{source?: string}} opts
 * @returns {{points, summary:{added,updated,resolved,conflicts,unchanged}}}
 */
export function mergeReply(points, replyPoints, opts = {}) {
  const source = opts.source || 'reply';
  let list = points.map((p) => ({ ...p }));
  const summary = { added: [], updated: [], resolved: [], conflicts: [], unchanged: [] };

  for (const rp of replyPoints) {
    if (!CATEGORY[rp.category] || rp.status === 'missing') continue;
    const incoming = fromReply(rp, source);
    const same = list.filter((p) => p.category === rp.category);
    const real = same.filter((p) => p.status !== 'missing');

    // identical statement already in the brief
    const dup = real.find((p) => sameValue(rp.category, p.text, rp.text));
    if (dup) {
      if (dup.status !== 'confirmed' && rp.status === 'confirmed') {
        Object.assign(dup, { status: 'confirmed', question: '', quote: incoming.quote || dup.quote, source });
        summary.resolved.push({ id: dup.id, category: dup.category, text: dup.text });
      } else summary.unchanged.push({ id: dup.id, category: dup.category, text: dup.text });
      continue;
    }

    if (ADDITIVE.has(rp.category)) {
      const placeholders = same.filter((p) => p.status === 'missing');
      const wasOpen = placeholders.length > 0 || real.some((p) => p.status !== 'confirmed');
      list = list.filter((p) => !(p.category === rp.category && p.status === 'missing'));
      list.push(incoming);
      (placeholders.length && incoming.status === 'confirmed' ? summary.resolved : summary.added).push({
        id: incoming.id, category: incoming.category, text: incoming.text,
      });
      void wasOpen;
      continue;
    }

    // single-valued category
    const confirmed = real.find((p) => p.status === 'confirmed');
    if (confirmed && rp.status === 'confirmed') {
      summary.conflicts.push({
        id: newId(),
        pointId: confirmed.id,
        category: rp.category,
        earlier: { text: confirmed.text, quote: confirmed.quote },
        later: { text: incoming.text, quote: incoming.quote },
        incoming,
      });
      continue;
    }
    if (confirmed) {
      summary.unchanged.push({ id: confirmed.id, category: confirmed.category, text: confirmed.text });
      continue;
    }
    // existing is unclear or missing: the reply replaces it
    const target = same.find((p) => p.status === 'unclear') || same[0];
    const idx = list.findIndex((p) => p.id === target?.id);
    const replaced = { ...incoming, id: target ? target.id : incoming.id, previous: target && target.status !== 'missing' ? target.text : undefined };
    if (idx >= 0) list[idx] = replaced;
    else list.push(replaced);
    (incoming.status === 'confirmed' ? summary.resolved : summary.updated).push({
      id: replaced.id, category: replaced.category, text: replaced.text,
    });
  }
  return { points: list, summary };
}

// choice: 'keep' leaves the earlier statement; 'use' replaces it with the client's new one.
export function resolveConflict(points, conflict, choice) {
  if (choice !== 'use') return points;
  return points.map((p) =>
    p.id === conflict.pointId
      ? { ...conflict.incoming, id: p.id, previous: p.text, note: `Changed from: ${p.text}` }
      : p
  );
}
// Generates IDs for newly introduced requirements and conflicts.
function generateMergeId() {
    if (globalThis.crypto?.randomUUID) {
        return `r_${globalThis.crypto.randomUUID()}`;
    }

    return `r_${Date.now()}_${Math.random().toString(36).slice(2)}`;
}

// Applies AI-proposed changes to existing project points.
export function applyReplyChanges(points, changes) {
    const list = points.map(p => ({ ...p }));

    const summary = {
        added: [],
        updated: [],
        conflicts: [],
        unclear: [],
        unchanged: []
    };

    for (const change of changes) {

        if (!CATEGORY[change.category]) continue;

        if (change.action === 'irrelevant') continue;

        const target = list.find(
            p => p.id === change.targetPointId
        );

        const incoming = {
            id: generateMergeId(),
            category: change.category,
            status: 'confirmed',
            text: change.newValue,
            quote: change.evidence,
            note: change.explanation,
            question: '',
            source: 'client-reply'
        };

        // 1. New requirement
        if (change.action === 'add') {
            const sameCategory = list.filter(p => p.category === change.category);

            // Already in the brief: nothing to add.
            const dup = sameCategory.find(
                p => p.status !== 'missing' && sameValue(change.category, p.text, change.newValue)
            );
            if (dup) {
                summary.unchanged.push(dup);
                continue;
            }

            // A single-valued category that already has a confirmed value is a contradiction, not an addition.
            const confirmed = sameCategory.find(p => p.status === 'confirmed');
            if (!ADDITIVE.has(change.category) && confirmed) {
                summary.conflicts.push({
                    id: generateMergeId(),
                    pointId: confirmed.id,
                    category: change.category,
                    earlier: { text: confirmed.text, quote: confirmed.quote },
                    later: { text: change.newValue, quote: change.evidence },
                    explanation: change.explanation,
                    incoming
                });
                continue;
            }

            // The reply answers an open question: replace the Missing placeholder (and any unclear point for single-valued categories).
            for (let i = list.length - 1; i >= 0; i--) {
                const p = list[i];
                if (p.category === change.category &&
                    (p.status === 'missing' || (!ADDITIVE.has(change.category) && p.status === 'unclear'))) {
                    list.splice(i, 1);
                }
            }
            list.push(incoming);
            summary.added.push(incoming);
            continue;
        }

        // All remaining actions require an existing target.
        if (!target || target.category !== change.category) {
            continue;
        }

        // 2. Explicit update
        if (change.action === 'update') {
            const updated = {
                ...target,
                status: 'confirmed',
                text: change.newValue,
                quote: change.evidence,
                note: change.explanation,
                question: '',
                source: 'client-reply',
                previous: target.text
            };

            const index = list.findIndex(p => p.id === target.id);

            list[index] = updated;

            summary.updated.push({
                previous: target,
                current: updated
            });

            continue;
        }

        // 3. Contradiction requiring human review
        if (change.action === 'conflict') {
            const conflict = {
                id: generateMergeId(),
                pointId: target.id,
                category: change.category,
                earlier: {
                    text: target.text,
                    quote: target.quote
                },
                later: {
                    text: change.newValue,
                    quote: change.evidence
                },
                explanation: change.explanation,
                incoming
            };

            summary.conflicts.push(conflict);

            continue;
        }

        // 4. Insufficient clarification
        if (change.action === 'unclear') {
            const unclear = {
                ...target,
                status: 'unclear',
                text: target.status === 'missing' && change.newValue ? change.newValue : target.text,
                quote: target.status === 'missing' ? change.evidence : target.quote,
                note: change.explanation,
                question: change.question || CATEGORY[change.category].ask
            };

            const index = list.findIndex(p => p.id === target.id);

            list[index] = unclear;

            summary.unclear.push(unclear);
        }
    }

    return {
        points: list,
        summary
    };
}
