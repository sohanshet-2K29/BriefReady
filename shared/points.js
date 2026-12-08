import { CATEGORIES, CATEGORY } from './categories.js';

// Removes duplicates, adds a Missing point for every silent category and numbers the points.
export function completePoints(points) {
  const seen = new Set();

  const list = points.filter((p) => {
    const key = `${p.category}|${p.status}|${(p.text || p.quote).toLowerCase()}`;

    if (seen.has(key)) return false;

    seen.add(key);
    return true;
  });

  // Preserve all existing points, including AI-generated missing requirements
  const completed = [...list];

  // Add default missing requirements only for categories not already present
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

  return completed
    .sort((a, b) => order.indexOf(a.category) - order.indexOf(b.category))
    .map((p, i) => ({
      ...p,
      id: `p${i + 1}`,
      question:
        p.status === 'confirmed'
          ? ''
          : p.question || CATEGORY[p.category].ask,
    }));
}