// Import and export. Everything happens in the browser; nothing is uploaded to read or save a file.
import { CATEGORY, MAX_REQUEST_LENGTH, STATUSES } from '../shared/categories.js';

export const MAX_FILE_BYTES = 500_000;

export function download(name, content, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([content], { type: `${type};charset=utf-8` }));
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const fileName = (title, extension) =>
  `${title.replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'brief'}.${extension}`;

export const projectToJson = ({ title, result, checkEdits, questionEdits, finalText }) =>
  JSON.stringify({ app: 'BriefReady', version: 1, title, request: result.request, engine: result.engine, points: result.points, checkEdits, questionEdits, finalText }, null, 2);

const text = (value) => (typeof value === 'string' ? value : '');

function readEdits(raw) {
  return {
    text: Object.fromEntries(Object.entries(raw?.text ?? {}).filter(([, v]) => typeof v === 'string')),
    removed: (Array.isArray(raw?.removed) ? raw.removed : []).filter((v) => typeof v === 'string'),
    added: (Array.isArray(raw?.added) ? raw.added : []).filter((a) => typeof a?.id === 'string').map((a) => ({ id: a.id, text: text(a.text) })),
  };
}

// Reads a saved project, keeping only the fields the app understands.
export function parseProject(content) {
  let data;
  try {
    data = JSON.parse(content);
  } catch {
    throw new Error('This file is not valid JSON.');
  }
  const request = text(data?.request);
  if (data?.app !== 'BriefReady' || data.version !== 1 || !request || request.length > MAX_REQUEST_LENGTH || !Array.isArray(data.points)) {
    throw new Error('This is not a BriefReady project file.');
  }
  const points = data.points
    .filter((p) => p && Object.hasOwn(CATEGORY, p.category) && STATUSES.includes(p.status) && typeof p.id === 'string')
    .map((p) => ({ id: p.id, category: p.category, status: p.status, quote: text(p.quote), text: text(p.text), note: text(p.note), question: text(p.question) }));
  if (!points.length) throw new Error('This project file has no points in it.');
  return {
    title: text(data.title) || 'Untitled project',
    result: { request, points, engine: data.engine === 'ai' ? 'ai' : 'rules', rejected: 0, imported: true },
    checkEdits: readEdits(data.checkEdits),
    questionEdits: readEdits(data.questionEdits),
    finalText: typeof data.finalText === 'string' ? data.finalText : null,
  };
}
