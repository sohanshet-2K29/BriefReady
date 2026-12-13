// Feature 3 - shareable client questionnaire. No server: the open questions travel inside the link.
// The link carries only the questions and the project title, never the original request text.
import { CATEGORY } from './categories.js';

const MAX_Q = 20;
const MAX_ANSWER = 1000;

export function toB64(obj) {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromB64(str) {
  const s = String(str).replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(s + '='.repeat((4 - (s.length % 4)) % 4));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

export function buildQuestionnaire(title, questions) {
  return {
    v: 1,
    t: String(title || 'Project').slice(0, 120),
    q: questions.slice(0, MAX_Q).map((x) => ({ c: x.category, q: String(x.question ?? x.text).slice(0, 300) })),
  };
}

export const questionnaireLink = (origin, q) => `${origin}/#q=${toB64(q)}`;

export function parseQuestionnaire(hash) {
  const m = /^#?q=([A-Za-z0-9_-]+)$/.exec(hash || '');
  if (!m) return null;
  try {
    const d = fromB64(m[1]);
    if (d?.v !== 1 || !Array.isArray(d.q)) return null;
    const q = d.q.filter((x) => CATEGORY[x?.c] && typeof x.q === 'string' && x.q).slice(0, MAX_Q);
    return q.length ? { title: String(d.t || 'Project').slice(0, 120), questions: q.map((x) => ({ category: x.c, question: x.q })) } : null;
  } catch {
    return null;
  }
}

// Answers a client typed; blank ones are dropped.
export function buildReply(title, questions, answers) {
  return {
    v: 1,
    t: title,
    a: questions
      .map((x, i) => ({ c: x.category, q: x.question ?? x.text, a: String(answers[i] || '').trim().slice(0, MAX_ANSWER) }))
      .filter((x) => x.a),
  };
}

export const replyCode = (reply) => `BRIEFREADY-REPLY:${toB64(reply)}`;

// Accepts either the full code, a link containing #reply=..., or the bare token.
export function parseReply(input) {
  const m = /(?:BRIEFREADY-REPLY:|reply=)?([A-Za-z0-9_-]{8,})\s*$/.exec(String(input || '').trim());
  if (!m) return null;
  try {
    const d = fromB64(m[1]);
    if (d?.v !== 1 || !Array.isArray(d.a)) return null;
    const a = d.a.filter((x) => CATEGORY[x?.c] && typeof x.a === 'string' && x.a.trim()).slice(0, MAX_Q)
      .map((x) => ({ category: x.c, question: String(x.q || ''), answer: x.a.trim().slice(0, MAX_ANSWER) }));
    return a.length ? { title: String(d.t || ''), answers: a } : null;
  } catch {
    return null;
  }
}

// Turns an approved answer into a point that merge.js understands.
export const answerToPoint = (a) => ({
  category: a.category, status: 'confirmed', text: a.answer, quote: a.answer, note: 'Answered by the client via questionnaire', question: '',
});
