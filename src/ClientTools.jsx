import { useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORY } from '../shared/categories.js';
import { buildQuestions } from '../shared/brief.js';
import {
  mergeReply,
  resolveConflict,
  applyReplyChanges
} from '../shared/merge.js';
import { addVersion, baselineOf, diffPoints, makeVersion, scopeReportText } from '../shared/versions.js';
import {
  answerToPoint, buildQuestionnaire, buildReply, parseReply, questionnaireLink, replyCode,
} from '../shared/questionnaire.js';
import { requestAnalysis, requestReplyAnalysis } from './api.js';

const MAX_QUESTIONS = 20;

const card = 'rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900';
const muted = 'text-slate-500 dark:text-slate-400';
const field = 'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-600';
const btn = 'inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50';
const primary = `${btn} bg-indigo-600 text-white hover:bg-indigo-700`;
const secondary = `${btn} border border-slate-200 bg-white text-slate-600 hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-indigo-500/10`;
const label = (c) => CATEGORY[c]?.label || c;

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    const a = document.createElement('textarea'); a.value = text; document.body.appendChild(a); a.select();
    const ok = document.execCommand('copy'); a.remove(); return ok;
  }
}

function Panel({ n, title, hint, children }) {
  return (
    <div className={`${card} p-5`}>
      <div className="mb-3 flex items-start gap-3">
        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-xs font-bold text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-300">{n}</span>
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">{title}</h3>
          <p className={`text-xs ${muted}`}>{hint}</p>
        </div>
      </div>
      {children}
    </div>
  );
}

const Note = ({ children, tone = 'info' }) => (
  <p role="status" className={`mt-3 rounded-xl px-3 py-2 text-xs ${tone === 'warn' ? 'bg-amber-50 text-amber-800 dark:bg-amber-400/10 dark:text-amber-200' : 'bg-indigo-50 text-indigo-800 dark:bg-indigo-500/10 dark:text-indigo-200'}`}>{children}</p>
);

const EXAMPLE_REPLY = 'We need it ready by 15 January 2027. Our budget is 30000 rupees. Online payment is required and we also want a blog.';
const EXAMPLE_ANSWERS = {
  deadline: 'By 15 January 2027', budget: 'Around 30000 rupees', pages: 'Home, Menu, Gallery, Contact',
  design: 'Clean and simple, like a modern cafe site', acceptance: 'We approve it after checking it on our phones',
  audience: 'Local customers aged 20 to 50', platform: 'Must work well on mobile', hosting: 'We have no domain yet, please arrange it',
  maintenance: 'The owner will update photos monthly', goal: 'Get more online orders', content: 'We will provide photos and text', features: 'Online ordering and a contact form', type: 'Business website',
};
const changedCount = (s) => s.resolved.length + s.updated.length + s.added.length;

function ConflictList({ conflicts, decide }) {
  return conflicts.map((c) => (
    <div key={c.id} className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm dark:border-rose-400/20 dark:bg-rose-400/10">
      <p className="font-semibold text-rose-700 dark:text-rose-300">Contradiction: {label(c.category)}</p>
      <p className="mt-1 text-slate-700 dark:text-slate-200">Earlier: “{c.earlier.text}”</p>
      <p className="text-slate-700 dark:text-slate-200">New: “{c.later.quote || c.later.text}”</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" className={secondary} onClick={() => decide(c, 'keep')}>Keep earlier</button>
        <button type="button" className={primary} onClick={() => decide(c, 'use')}>Use new</button>
      </div>
    </div>
  ));
}

function SeeInBrief() {
  return (
    <a href="#workspace" className="mt-2 inline-block text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-300"
      onClick={(e) => { e.preventDefault(); document.getElementById('workspace')?.scrollIntoView({ behavior: 'smooth' }); }}>
      See it in the Final Project Brief ↑
    </a>
  );
}

/* ---------- Feature 1: client reply merge ---------- */
function ReplyMerge({
  points,
  setPoints,
  originalRequest,
  previousReplies,
  onMerged,
  onInteraction
}) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const [pending, setPending] = useState([]);
  const [approved, setApproved] = useState({});
  const [summary, setSummary] = useState(null);
  const [conflicts, setConflicts] = useState([]);
  const [analysedReply, setAnalysedReply] = useState('');

  async function run() {
    const reply = text.trim();

    if (!reply) {
      return setMsg('Paste the client’s reply first, or press “Use example”.');
    }

    if (!originalRequest) {
      return setMsg('Original project request is unavailable.');
    }

    if (pending.length > 0) {
      return setMsg('Please review or discard the pending changes first.');
    }

    setBusy(true);
    setMsg('');
    setPending([]);
    setSummary(null);
    setConflicts([]);

    try {
      const previous = (previousReplies || [])
        .filter(item => item.type === 'client-reply')
        .map(item => item.message)
        .filter(Boolean);

      const res = await requestReplyAnalysis({
        originalRequest,
        currentPoints: points,
        previousReplies: previous,
        latestReply: reply
      });

      setPending(res.changes);

      setApproved(
        Object.fromEntries(
          res.changes.map((change, index) => [index, true])
        )
      );

      setAnalysedReply(reply);

      setMsg(
        res.changes.length
          ? `${res.changes.length} proposed change(s) found with ${res.engine === 'ai' ? 'AI' : 'the rule engine'}${res.aiError ? ' (AI was unavailable)' : ''}. Review them before applying.`
          : `No requirement changes found in this reply (${res.engine === 'ai' ? 'AI' : 'rule engine'}). Try mentioning a date, budget, pages or features.`
      );

      setText('');

    } catch (error) {
      console.error('Reply analysis failed:', error);
      setMsg(error.message || 'Could not analyse the reply. Try again.');
    } finally {
      setBusy(false);
    }
  }

  function applyChanges() {
    const selected = pending.filter(
      (_, index) => approved[index]
    );

    if (!selected.length) {
      return setMsg('Select at least one proposed change.');
    }

    const { points: merged, summary: result } =
      applyReplyChanges(points, selected);

    setPoints(merged);

    // Record the reply only after applying its proposed changes.
    onInteraction?.({
      type: 'client-reply',
      message: analysedReply
    });

    setSummary(result);
    setConflicts(result.conflicts);

    const changed =
      result.added.length +
      result.updated.length +
      (result.unclear?.length || 0);

    if (changed > 0 || result.conflicts.length > 0) {
      onMerged?.(result);
    }

    onInteraction?.({
      type: 'reply-changes-applied',
      changes: selected
    });

    setPending([]);
    setApproved({});
    setAnalysedReply('');

    setMsg(
      `${result.added.length} added, ${result.updated.length} updated, ${result.conflicts.length} conflict(s) requiring review.`
    );
  }

  function decide(conflict, choice) {
    setPoints(list => resolveConflict(list, conflict, choice));

    setConflicts(list =>
      list.filter(item => item.id !== conflict.id)
    );

    if (choice === 'use') {
      onMerged?.({ updated: [{}] });
    }
  }

  return (
    <Panel
      n="1"
      title="Client reply"
      hint="Analyse new client messages against your existing project brief."
    >
      <textarea
        className={`${field} min-h-28`}
        maxLength={5000}
        value={text}
        onChange={e => setText(e.target.value)}
        placeholder="e.g. Actually, my budget is ₹35,000 instead of ₹50,000. I also need online payment."
        aria-label="Client reply"
      />

      <div className="mt-3 flex items-center gap-3">
        <button
          type="button"
          className={primary}
          disabled={busy || pending.length > 0}
          onClick={run}
        >
          {busy ? 'Analysing…' : 'Analyse reply'}
        </button>

        <button
          type="button"
          className={secondary}
          disabled={busy || pending.length > 0}
          onClick={() => setText(EXAMPLE_REPLY)}
        >
          Use example
        </button>
      </div>

      {msg && <Note>{msg}</Note>}

      {pending.length > 0 && (
        <div className="mt-4">
          <h4 className="font-bold text-sm text-slate-900 dark:text-white">
            Proposed changes
          </h4>

          <p className={`mt-1 text-xs ${muted}`}>
            Review each suggestion. Nothing is applied until you approve it.
          </p>

          <div className="mt-3 space-y-3">
            {pending.map((change, index) => (
              <label
                key={`${change.targetPointId}-${index}`}
                className="flex gap-3 rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-700"
              >
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={!!approved[index]}
                  onChange={e =>
                    setApproved(old => ({
                      ...old,
                      [index]: e.target.checked
                    }))
                  }
                />

                <span className="min-w-0">
                  <span className="block font-semibold text-indigo-600 dark:text-indigo-300">
                    {change.action.toUpperCase()} · {label(change.category)}
                  </span>

                  <span className="mt-1 block text-slate-800 dark:text-slate-100">
                    {change.newValue || 'No specific value provided'}
                  </span>

                  <span className={`mt-1 block text-xs ${muted}`}>
                    Evidence: “{change.evidence}”
                  </span>

                  <span className={`mt-1 block text-xs ${muted}`}>
                    {change.explanation}
                  </span>

                  {change.question && (
                    <span className="mt-1 block text-xs text-amber-600 dark:text-amber-300">
                      Question: {change.question}
                    </span>
                  )}
                </span>
              </label>
            ))}
          </div>

          <button
            type="button"
            className={`${primary} mt-3`}
            onClick={applyChanges}
          >
            Apply selected changes
          </button>
        </div>
      )}

      {summary && (
        <div className="mt-4 space-y-2 text-sm">
          <p className="font-semibold text-emerald-600 dark:text-emerald-300">
            Added: {summary.added.length}
          </p>

          <p className="font-semibold text-amber-600 dark:text-amber-300">
            Updated: {summary.updated.length}
          </p>

          <p className="font-semibold text-rose-600 dark:text-rose-300">
            Conflicts: {summary.conflicts.length}
          </p>

          {summary.unclear?.length > 0 && (
            <p className="font-semibold text-sky-600 dark:text-sky-300">
              Still unclear: {summary.unclear.length} (a follow-up question was added)
            </p>
          )}

          {summary.unchanged?.length > 0 && (
            <p className={muted}>Already in the brief: {summary.unchanged.length}</p>
          )}
        </div>
      )}

      <ConflictList
        conflicts={conflicts}
        decide={decide}
      />

      {summary && (
        <SeeInBrief />
      )}
    </Panel>
  );
}

/* ---------- Feature 3: shareable questionnaire ---------- */
function Questionnaire({ points, title, setPoints, onMerged, onInteraction }) {
  const questions = useMemo(() => buildQuestions(points), [points]);
  const [link, setLink] = useState('');
  const [note, setNote] = useState('');
  const [code, setCode] = useState('');
  const [answers, setAnswers] = useState(null);
  const [approved, setApproved] = useState({});
  const [added, setAdded] = useState([]);
  const [conflicts, setConflicts] = useState([]);

  async function make() {
    if (!questions.length) return setNote('No open questions. Nothing to send.');
    const l = questionnaireLink(window.location.origin + window.location.pathname.replace(/\/$/, ''), buildQuestionnaire(title, questions));
    onInteraction?.({ type: 'questionnaire-sent', questions: questions.map((q) => ({ ...q })) });
    setLink(l);
    const extra = [];
    if (questions.length > MAX_QUESTIONS) extra.push(`Only the ${MAX_QUESTIONS} most important questions are included.`);
    if (l.length > 2000) extra.push('This link is long; some chat apps may cut it. Send it by email if so.');
    setNote(`${(await copyText(l)) ? 'Link copied. Send it to your client.' : 'Link ready. Copy it below.'} ${extra.join(' ')}`.trim());
  }

  function read() {
    const r = parseReply(code);
    if (!r) { setAnswers(null); return setNote('That reply code is not valid. Ask the client to copy it again.'); }
    setAnswers(r.answers);
    setApproved(Object.fromEntries(r.answers.map((_, i) => [i, true])));
    setNote(`${r.answers.length} answer(s) received. Untick any you do not accept, then add them.`);
  }

  function apply() {
    const chosen = answers.filter((_, i) => approved[i]);
    if (!chosen.length) return setNote('No answers selected.');
    onInteraction?.({ type: 'questionnaire-answers', answers: chosen.map((a) => ({ ...a })) });
    const { points: merged, summary } = mergeReply(points, chosen.map(answerToPoint), { source: 'client-answer' });
    setPoints(merged);
    setAnswers(null); setCode('');
    setConflicts(summary.conflicts);
    const n = changedCount(summary);
    setNote(`${n} answer(s) added to the brief${summary.unchanged.length ? `, ${summary.unchanged.length} already matched` : ''}${summary.conflicts.length ? `, ${summary.conflicts.length} contradict a confirmed point and need your choice below` : ''}.`);
    setAdded(n ? [...summary.resolved, ...summary.updated, ...summary.added] : []);
    if (n) onMerged?.(summary);
  }

  return (
    <Panel n="2" title="Client questionnaire" hint="Send a link with only the open questions. The client’s answers come back for you to approve.">
      <p className={`text-sm ${muted}`}>{questions.length} open question(s). The link holds only the questions, never the original request.</p>
      <button type="button" className={`${primary} mt-3`} onClick={make}>Create client link</button>
      {link && <input readOnly value={link} onFocus={(e) => e.target.select()} className={`${field} mt-3 font-mono text-xs`} aria-label="Client link" />}
      <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
        <label className="text-sm font-semibold text-slate-800 dark:text-slate-100" htmlFor="reply-code">Import client answers</label>
        <textarea id="reply-code" className={`${field} mt-2 min-h-16 font-mono text-xs`} value={code} onChange={(e) => setCode(e.target.value)} placeholder="Paste the reply code the client sent back (starts with BRIEFREADY-REPLY:)" />
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" className={secondary} disabled={!code.trim()} onClick={read}>Review answers</button>
          <button type="button" className={secondary} disabled={!questions.length} onClick={() => setCode(replyCode(buildReply(title, questions, Object.fromEntries(questions.slice(0, 3).map((q, i) => [i, EXAMPLE_ANSWERS[q.category] || 'Example answer'])))))}>Use example</button>
        </div>
      </div>
      {answers && (
        <div className="mt-3 space-y-2">
          {answers.map((a, i) => (
            <label key={i} className="flex gap-3 rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-700">
              <input type="checkbox" className="mt-1" checked={!!approved[i]} onChange={(e) => setApproved((o) => ({ ...o, [i]: e.target.checked }))} />
              <span><span className="block text-xs font-semibold text-indigo-600 dark:text-indigo-300">{label(a.category)}</span><span className={`block text-xs ${muted}`}>{a.question}</span><span className="block text-slate-800 dark:text-slate-100">{a.answer}</span></span>
            </label>
          ))}
          <button type="button" className={primary} onClick={apply}>Add approved answers</button>
        </div>
      )}
      {note && <Note>{note}</Note>}
      {added.length > 0 && (
        <ul className="mt-2 list-disc pl-5 text-sm text-slate-700 dark:text-slate-200">
          {added.map((a) => <li key={a.id}><b>{label(a.category)}:</b> {a.text}</li>)}
        </ul>
      )}
      <ConflictList conflicts={conflicts} decide={(c, choice) => { setPoints((l) => resolveConflict(l, c, choice)); setConflicts((cs) => cs.filter((x) => x.id !== c.id)); if (choice === 'use') onMerged?.({ resolved: [], updated: [{}], added: [] }); }} />
      {added.length > 0 && <SeeInBrief />}
    </Panel>
  );
}

/* ---------- Feature 2: versions and scope changes ---------- */
const optLabel = (v) => `${v.label}${v.agreed ? ' (agreed)' : ''} · ${when(v.savedAt)} · ${v.points.length} points`;
const when = (iso) => new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

function Versions({ points, title, versions, setVersions }) {
  const [name, setName] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [fromId, setFromId] = useState('');
  const [toId, setToId] = useState('current');
  const [note, setNote] = useState('');

  const base = baselineOf(versions);
  const from = versions.find((v) => v.id === fromId) || base;
  const current = useMemo(() => makeVersion({ label: 'Current brief', points }), [points]);
  const to = toId === 'current' ? current : versions.find((v) => v.id === toId) || current;
  // Always compare older -> newer, whatever order the two boxes were set in.
  const [older, newer] = useMemo(() => (from && to.savedAt && from.savedAt > to.savedAt ? [to, from] : [from, to]), [from, to]);
  const swapped = older !== from;
  const diff = useMemo(() => (older ? { ...diffPoints(older.points, newer.points), from: older, to: newer } : null), [older, newer]);

  function save() {
    const last = versions[versions.length - 1];
    if (last && !agreed && diffPoints(last.points, points).total === 0) {
      return setNote(`Nothing changed since “${last.label}”, so no new version was saved.`);
    }
    setVersions(addVersion(versions, makeVersion({ label: name || (agreed ? 'Agreed brief' : `Version ${versions.length + 1}`), agreed, points })));
    const open = buildQuestions(points).length;
    setName(''); setAgreed(false);
    setNote(agreed && open ? `Version saved. Note: ${open} question(s) are still open, so answers to them later will show as “clarified”, not as scope changes. Close them first if you want a complete baseline.` : 'Version saved.');
  }

  return (
    <Panel n="3" title="Version history and scope changes" hint="Save the brief when it is agreed, then compare later to see what the scope gained or lost.">
      <div className="flex flex-wrap gap-2">
        <input className={`${field} min-w-0 flex-1`} value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="Version name, e.g. Agreed with client" aria-label="Version name" />
        <button type="button" className={primary} onClick={save}>Save version</button>
      </div>
      <label className="mt-2 flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300"><input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} /> Mark as the agreed baseline</label>
      {note && <Note>{note}</Note>}
      <p className={`mt-2 text-xs ${muted}`}>Saved with this project in this browser only. Export the project to keep these versions or open them on another device.</p>

      {versions.length === 0 ? (
        <p className={`mt-4 text-sm ${muted}`}>No versions yet. Save one to start tracking scope.</p>
      ) : (
        <>
          <ul className="mt-4 divide-y divide-slate-100 text-sm dark:divide-slate-800">
            {[...versions].reverse().map((v) => (
              <li key={v.id} className="flex items-center justify-between gap-2 py-2">
                <span><span className="font-semibold text-slate-800 dark:text-slate-100">{v.label}</span>{v.agreed && <span className="ml-2 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300">Agreed</span>}<span className={`block text-xs ${muted}`}>{when(v.savedAt)} · {v.points.length} points</span></span>
                <button type="button" className="text-xs font-semibold text-rose-600 hover:underline" onClick={() => setVersions(versions.filter((x) => x.id !== v.id))}>Delete</button>
              </li>
            ))}
          </ul>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <label className="text-xs font-semibold">Compare from
              <select className={`${field} mt-1`} value={from?.id || ''} onChange={(e) => setFromId(e.target.value)}>{versions.map((v) => <option key={v.id} value={v.id}>{optLabel(v)}</option>)}</select></label>
            <label className="text-xs font-semibold">To
              <select className={`${field} mt-1`} value={toId} onChange={(e) => setToId(e.target.value)}><option value="current">Current brief</option>{versions.map((v) => <option key={v.id} value={v.id}>{optLabel(v)}</option>)}</select></label>
          </div>
          {diff && <p className={`mt-2 text-xs ${muted}`}>Showing what changed from <b>{diff.from.label}</b> ({when(diff.from.savedAt)}) to <b>{diff.to.label}{diff.to.id === current.id ? '' : ` (${when(diff.to.savedAt)})`}</b>{swapped ? ' (the older one is always shown first)' : ''}.</p>}
          {diff && <Diff diff={diff} title={title} onCopy={async () => setNote((await copyText(scopeReportText(diff, title))) ? 'Scope report copied.' : 'Copy failed.')} />}
        </>
      )}
    </Panel>
  );
}

function Diff({ diff, title, onCopy }) {
  const Row = ({ sign, cls, children }) => <li className="flex gap-2 text-sm"><span className={`w-4 shrink-0 font-bold ${cls}`}>{sign}</span><span className="text-slate-700 dark:text-slate-200">{children}</span></li>;
  return (
    <div className="mt-4 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-bold text-slate-900 dark:text-white">{diff.scopeChanges ? `${diff.scopeChanges} scope change(s)` : 'No scope changes'} <span className={`font-normal ${muted}`}>({diff.added.length} added to scope, {diff.removed.length} removed, {diff.changed.length} changed{diff.clarified.length ? `; ${diff.clarified.length} clarified` : ''})</span></p>
        <button type="button" className={secondary} onClick={onCopy}>Copy scope report</button>
      </div>
      <ul className="mt-2 space-y-1">
        {diff.clarified.map((x, i) => <Row key={`k${i}`} sign="=" cls="text-sky-600"><b>{label(x.category)}:</b> {x.text} <span className={`text-xs ${muted}`}>(was an open question)</span></Row>)}
        {diff.added.map((x, i) => <Row key={`a${i}`} sign="+" cls="text-emerald-600"><b>{label(x.category)}:</b> {x.text}</Row>)}
        {diff.removed.map((x, i) => <Row key={`r${i}`} sign="−" cls="text-rose-600"><b>{label(x.category)}:</b> {x.text}</Row>)}
        {diff.changed.map((x, i) => <Row key={`c${i}`} sign="~" cls="text-amber-600"><b>{label(x.category)}:</b> {x.kind === 'value' ? `“${x.from}” → “${x.to}”` : `${x.to}: ${x.fromStatus} → ${x.toStatus}`}</Row>)}
      </ul>
      <span className="sr-only">{title}</span>
    </div>
  );
}

export function ClientTools({
  points,setPoints,title,originalRequest,conversation,versions,setVersions,onMerged,onInteraction}) {
  return (
    <section id="client" className="scroll-mt-24">
      <div className="mb-3">
        <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">Client loop</h2>
        <p className={`text-sm ${muted}`}>Close the open questions with the client, and track how the scope moves after the brief is agreed.</p>
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <ReplyMerge points={points}setPoints={setPoints}originalRequest={originalRequest}previousReplies={conversation}onMerged={onMerged}onInteraction={onInteraction}/>
        <Questionnaire points={points} title={title} setPoints={setPoints} onMerged={onMerged} onInteraction={onInteraction} />
        <div className="lg:col-span-2"><Versions points={points} title={title} versions={versions} setVersions={setVersions} /></div>
      </div>
    </section>
  );
}

/* ---------- Standalone client view ---------- */
const draftKey = () => `briefready-draft-${window.location.hash.slice(0, 80)}-${window.location.hash.length}`;
export function ClientQuestionnaire({ data }) {
  const [answers, setAnswersState] = useState(() => {
    try { return JSON.parse(localStorage.getItem(draftKey()) || '{}'); } catch { return {}; }
  });
  const setAnswers = (fn) => setAnswersState((a) => {
    const next = typeof fn === 'function' ? fn(a) : fn;
    try { localStorage.setItem(draftKey(), JSON.stringify(next)); } catch { /* draft kept for this visit only */ }
    return next;
  });
  const [code, setCode] = useState('');
  const [copied, setCopied] = useState(false);
  const codeBox = useRef(null);

  // Bring the reply code into view as soon as it is generated.
  useEffect(() => {
    if (!code) return;
    codeBox.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    codeBox.current?.querySelector('textarea')?.focus({ preventScroll: true });
  }, [code]);

  function finish() {
    const reply = buildReply(data.title, data.questions, answers);
    if (!reply.a.length) return;
    setCode(replyCode(reply)); setCopied(false);
  }

  return (
    <main className="mx-auto min-h-screen max-w-2xl px-4 py-8 sm:px-6">
      <p className="text-xs font-bold uppercase tracking-widest text-indigo-600 dark:text-indigo-300">BriefReady · client questions</p>
      <h1 className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">{data.title}</h1>
      <p className={`mt-2 text-sm ${muted}`}>Please answer what you can. Skip anything you are unsure about. Nothing is uploaded. Your answers are saved on this device while you type, so refreshing is safe.</p>
      <div className="mt-6 space-y-4">
        {data.questions.map((q, i) => (
          <div key={i} className={`${card} p-4`}>
            <label htmlFor={`q${i}`} className="text-sm font-semibold text-slate-900 dark:text-white"><span className="mr-2 text-indigo-600 dark:text-indigo-300">{i + 1}.</span>{q.question}</label>
            <textarea id={`q${i}`} className={`${field} mt-2 min-h-20`} maxLength={1000} value={answers[i] || ''} onChange={(e) => setAnswers((a) => ({ ...a, [i]: e.target.value }))} />
          </div>
        ))}
      </div>
      <button type="button" className={`${primary} mt-5`} onClick={finish} disabled={!Object.values(answers).some((v) => v.trim())}>Finish and get reply code</button>
      {code && (
        <div ref={codeBox} className={`${card} mt-5 scroll-mt-6 p-4`}>
          <p className="text-sm font-semibold text-slate-900 dark:text-white">Copy this code and send it back to your freelancer.</p>
          <textarea readOnly className={`${field} mt-2 min-h-24 font-mono text-xs`} value={code} onFocus={(e) => e.target.select()} aria-label="Reply code" />
          <button type="button" className={`${secondary} mt-2`} onClick={async () => setCopied(await copyText(code))}>{copied ? 'Copied' : 'Copy code'}</button>
        </div>
      )}
    </main>
  );
}

export function BadClientLink() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 text-center">
      <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">This link looks incomplete</h1>
      <p className={`mt-2 text-sm ${muted}`}>The questionnaire link was probably cut off when it was copied. Please ask the sender to share it again, as one line.</p>
      <a href={window.location.pathname} className={`${primary} mx-auto mt-5`}>Open BriefReady</a>
    </main>
  );
}
