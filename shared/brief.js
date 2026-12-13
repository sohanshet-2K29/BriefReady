// Turns the reviewed points into the brief, checklist, questions and copyable text.
import { CATEGORIES, CATEGORY } from './categories.js';

export const TBC = 'To be confirmed';

export const confirmedText = (points, category) =>
  points.filter((p) => p.category === category && p.status === 'confirmed' && p.text.trim());

export function buildBrief(points) {
  return CATEGORIES.map((c) => ({ ...c, items: confirmedText(points, c.id) }));
}

export function buildChecklist(points) {
  const verb = { type: 'Deliver', features: 'Build', pages: 'Create' };
  return points
    .filter((p) => p.status === 'confirmed' && verb[p.category] && p.text.trim() && !p.text.startsWith('Excluded:'))
    .map((p) => ({ id: p.id, text: `${verb[p.category]}: ${p.text.trim()}` }));
}

export function buildQuestions(points) {
  return points
    .filter((p) => p.status !== 'confirmed' && p.question.trim())
    .map((p) => ({ id: p.id, category: p.category, text: p.question, priority: CATEGORY[p.category].priority, status: p.status }))
    .sort((a, b) => a.priority - b.priority || (a.status === 'unclear' ? -1 : 1) - (b.status === 'unclear' ? -1 : 1));
}

export function briefToText({ title, points, checklist, questions, request }) {
  const lines = [title.toUpperCase(), '', 'PROJECT BRIEF'];
  for (const section of buildBrief(points)) {
    const open = points.some((p) => p.category === section.id && p.status !== 'confirmed');
    const values = section.items.map((p) => (p.quote ? p.text.trim() : `${p.text.trim()} (added during review)`));
    if (!values.length) values.push(TBC);
    else if (open) values.push(`Other details: ${TBC.toLowerCase()}`);
    lines.push(`${section.label}: ${values.join('; ')}`);
  }
  lines.push('', 'DELIVERABLES CHECKLIST');
  lines.push(...(checklist.length ? checklist.map((c) => `[ ] ${c.text}`) : [TBC]));
  lines.push('', 'QUESTIONS FOR THE CLIENT');
  lines.push(...(questions.length ? questions.map((q, i) => `${i + 1}. ${q.text}`) : ['None']));
  lines.push('', 'ORIGINAL REQUEST', `"${request}"`);
  return lines.join('\n');
}
