// Feature 2 - version history and scope-change tracking.
import { CATEGORIES, CATEGORY } from './categories.js';
import { ADDITIVE, sameValue } from './merge.js';

export const MAX_VERSIONS = 30;

const slim = (p) => ({ category: p.category, status: p.status, text: p.text || p.quote || '', quote: p.quote || '' });

export function makeVersion({ label, agreed = false, points, now = new Date() }) {
  return {
    id: `v${now.getTime().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
    label: (label || '').trim() || 'Untitled version',
    agreed: !!agreed,
    savedAt: now.toISOString(),
    points: points.filter((p) => p.status !== 'missing').map(slim),
  };
}

// Only one version can be the agreed baseline.
export function addVersion(versions, version) {
  const base = version.agreed ? versions.map((v) => ({ ...v, agreed: false })) : versions;
  return [...base, version].slice(-MAX_VERSIONS);
}

export const baselineOf = (versions) => versions.find((v) => v.agreed) || versions[0] || null;

/** Compares two lists of points and returns what was added, removed or changed. */
export function diffPoints(oldPoints, newPoints) {
  const a = oldPoints.filter((p) => p.status !== 'missing');
  const b = newPoints.filter((p) => p.status !== 'missing');
  const added = [], removed = [], changed = [], clarified = [];

  for (const c of CATEGORIES) {
    const olds = a.filter((p) => p.category === c.id);
    const news = b.filter((p) => p.category === c.id);
    const oldLeft = [...olds];
    const newLeft = [];
    // Nothing was known for this category in the old version: new info is a clarification, not new scope.
    const addNew = (n) => (olds.length === 0 ? clarified : added).push({ category: c.id, text: n.text, status: n.status });

    for (const n of news) {
      const i = oldLeft.findIndex((o) => sameValue(c.id, o.text, n.text));
      if (i >= 0) {
        const [o] = oldLeft.splice(i, 1);
        if (o.status !== n.status) changed.push({ category: c.id, from: o.text, to: n.text, fromStatus: o.status, toStatus: n.status, kind: 'status' });
      } else newLeft.push(n);
    }

    if (ADDITIVE.has(c.id)) {
      newLeft.forEach(addNew);
      oldLeft.forEach((o) => removed.push({ category: c.id, text: o.text, status: o.status }));
    } else {
      while (oldLeft.length && newLeft.length) {
        const o = oldLeft.shift();
        const n = newLeft.shift();
        changed.push({ category: c.id, from: o.text, to: n.text, fromStatus: o.status, toStatus: n.status, kind: 'value' });
      }
      newLeft.forEach(addNew);
      oldLeft.forEach((o) => removed.push({ category: c.id, text: o.text, status: o.status }));
    }
  }
  const scopeChanges = added.length + removed.length + changed.filter((x) => x.kind === 'value').length;
  return { added, removed, changed, clarified, total: added.length + removed.length + changed.length + clarified.length, scopeChanges };
}

export function diffVersions(from, to) {
  return { ...diffPoints(from.points, to.points), from, to };
}

const fmt = (iso) => (iso ? new Date(iso).toISOString().slice(0, 16).replace('T', ' ') + ' UTC' : '');

export function scopeReportText(diff, title = 'Project') {
  const L = (c) => CATEGORY[c]?.label || c;
  const out = [
    `SCOPE CHANGE REPORT - ${title}`,
    `Compared: "${diff.from.label}" (${fmt(diff.from.savedAt)}) -> "${diff.to.label}" (${fmt(diff.to.savedAt)})`,
    `Scope changes: ${diff.scopeChanges} (${diff.added.length} added, ${diff.removed.length} removed, ${diff.changed.filter((x) => x.kind === 'value').length} changed)`,
    `Clarified (was still open in the older version): ${diff.clarified.length}`,
    '',
  ];
  if (!diff.total) out.push('No differences. The scope is unchanged.');
  if (diff.clarified.length) { out.push('CLARIFIED (open questions answered, not new scope)'); diff.clarified.forEach((x) => out.push(`  = [${L(x.category)}] ${x.text}`)); out.push(''); }
  if (diff.added.length) { out.push('ADDED TO SCOPE'); diff.added.forEach((x) => out.push(`  + [${L(x.category)}] ${x.text}`)); out.push(''); }
  if (diff.removed.length) { out.push('REMOVED'); diff.removed.forEach((x) => out.push(`  - [${L(x.category)}] ${x.text}`)); out.push(''); }
  if (diff.changed.length) {
    out.push('CHANGED');
    diff.changed.forEach((x) => out.push(x.kind === 'value'
      ? `  ~ [${L(x.category)}] "${x.from}" -> "${x.to}"`
      : `  ~ [${L(x.category)}] ${x.text || x.to}: ${x.fromStatus} -> ${x.toStatus}`));
  }
  return out.join('\n').trim() + '\n';
}
