import { CATEGORIES, CATEGORY } from './categories.js';

// Generates a unique ID for a new point.
function generateId() {
  if (globalThis.crypto?.randomUUID) {
    return `p_${globalThis.crypto.randomUUID()}`;
  }

  return `p_${Date.now()}_${Math.random().toString(36).slice(2)}`;
}

// Removes duplicates, adds missing categories and preserves stable IDs.
export function completePoints(points) {
  const seen = new Set();

  const list = (Array.isArray(points) ? points : []).filter((p) => {
    const key = `${p.category}|${p.status}|${String(
      p.text || p.quote || ''
    ).toLowerCase()}`;

    if (seen.has(key)) return false;

    seen.add(key);
    return true;
  });

  const completed = [...list];

  // Add missing placeholders for categories not already represented.
  for (const c of CATEGORIES) {
    if (!completed.some((p) => p.category === c.id)) {
      completed.push({
        category: c.id,
        status: 'missing',
        quote: '',
        text: `No specific information about ${c.label.toLowerCase()} was provided.`,
        note: '',
        question: c.ask,
      });
    }
  }

  const order = CATEGORIES.map((c) => c.id);

  // Reserve existing IDs so newly generated IDs cannot collide with them.
  const reservedIds = new Set(
    completed
      .filter((p) => p.id)
      .map((p) => String(p.id))
  );

  const usedIds = new Set();

  function getStableId(existingId) {
    if (existingId && !usedIds.has(String(existingId))) {
      usedIds.add(String(existingId));
      return String(existingId);
    }

    let id;

    do {
      id = generateId();
    } while (reservedIds.has(id) || usedIds.has(id));

    usedIds.add(id);
    reservedIds.add(id);

    return id;
  }

  return completed
    .sort((a, b) => order.indexOf(a.category) - order.indexOf(b.category))
    .map((p) => ({
      ...p,
      id: getStableId(p.id),
      question:
        p.status === 'confirmed'
          ? ''
          : p.question || CATEGORY[p.category].ask,
    }));
}