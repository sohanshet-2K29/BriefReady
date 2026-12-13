import { useEffect, useMemo, useState } from 'react';
import { CATEGORY, MAX_REQUEST_LENGTH, STATUSES } from '../shared/categories.js';
import {
  TBC,
  briefToText,
  buildBrief,
  buildChecklist,
  buildQuestions,
} from '../shared/brief.js';
import { requestAnalysis } from './api.js';
import {
  MAX_FILE_BYTES,
  download,
  fileName,
  parseProject,
  projectToJson,
} from './files.js';
import Highlighted from './Highlighted.jsx';
import { ClientTools, ClientQuestionnaire, BadClientLink } from './ClientTools.jsx';
import { parseQuestionnaire } from '../shared/questionnaire.js';
import { Closing, Header, Hero } from './Landing.jsx';

const EXAMPLES = [
  ['Business website', 'Build a modern website quickly for my business.'],
  [
    'Bakery orders',
    'Hi, we need a simple website for our bakery. It should have 4 pages, a photo gallery and a contact form. Customers should be able to order online, maybe with online payment later. We will provide the photos. We need it ASAP and it should not be too expensive.',
  ],
  [
    'Clinic app',
    'We want a mobile app for our clinic where patients can book appointments and get SMS notifications. No chat needed. Blue and white theme, user-friendly. Launch by 15 February 2027. Budget is around Rs 60,000.',
  ],
];

const LABEL = {
  confirmed: 'Confirmed',
  unclear: 'Unclear',
  missing: 'Missing',
};

const NO_EDITS = { text: {}, removed: [], added: [] };

const STATUS_STYLE = {
  confirmed: {
    badge:
      'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-400/10 dark:text-emerald-300 dark:ring-emerald-400/20',
    dot: 'bg-emerald-500',
    border: 'border-l-emerald-500',
  },
  unclear: {
    badge:
      'bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-400/10 dark:text-amber-300 dark:ring-amber-400/20',
    dot: 'bg-amber-500',
    border: 'border-l-amber-500',
  },
  missing: {
    badge:
      'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-400/10 dark:text-rose-300 dark:ring-rose-400/20',
    dot: 'bg-rose-500',
    border: 'border-l-rose-500',
  },
};

const card =
  'rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900';

const muted = 'text-slate-500 dark:text-slate-400';

const field =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-600 dark:focus:border-indigo-400';

const button =
  'inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition duration-200 disabled:cursor-not-allowed disabled:opacity-50';

const primaryButton = `${button} bg-indigo-600 text-white shadow-sm shadow-indigo-600/20 hover:bg-indigo-700 active:scale-[0.98]`;

const secondaryButton = `${button} border border-slate-200 bg-white text-slate-600 hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-indigo-500/40 dark:hover:bg-indigo-500/10 dark:hover:text-indigo-300`;

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  }
}

const merge = (generated, edits) =>
  [...generated, ...edits.added]
    .filter((item) => !edits.removed.includes(item.id))
    .map((item) => ({
      ...item,
      text: edits.text[item.id] ?? item.text,
    }));

function SectionHeading({ number, title, description, action }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
      <div className="flex items-start gap-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-xs font-bold text-indigo-600 dark:bg-indigo-400/10 dark:text-indigo-300">
          {number}
        </span>

        <div>
          <h3 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            {title}
          </h3>

          {description && (
            <p className={`mt-1 text-sm leading-relaxed ${muted}`}>
              {description}
            </p>
          )}
        </div>
      </div>

      {action}
    </div>
  );
}

function StatusBadge({ status }) {
  const style = STATUS_STYLE[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${style.badge}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {LABEL[status]}
    </span>
  );
}

function EditableList({ items, edits, setEdits, addLabel, numbered }) {
  const List = numbered ? 'ol' : 'ul';

  return (
    <div>
      {!items.length && (
        <p
          className={`rounded-xl border border-dashed border-slate-200 p-5 text-center text-sm dark:border-slate-700 ${muted}`}
        >
          Nothing here yet. You can add an item below.
        </p>
      )}

      <List className="space-y-2.5">
        {items.map((item, i) => (
          <li
            key={item.id}
            className="group flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 transition hover:border-indigo-200 dark:border-slate-800 dark:bg-slate-950/50 dark:hover:border-indigo-500/40"
          >
            <span className="mt-2 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-white text-xs font-bold text-slate-500 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-400 dark:ring-slate-700">
              {numbered ? i + 1 : '✓'}
            </span>

            <textarea
              rows="1"
              aria-label={`Item ${i + 1}`}
              value={item.text}
              onChange={(e) =>
                setEdits({
                  ...edits,
                  text: {
                    ...edits.text,
                    [item.id]: e.target.value,
                  },
                })
              }
              className="min-h-8 flex-1 resize-y bg-transparent py-1 text-sm leading-relaxed text-slate-700 outline-none dark:text-slate-200"
            />

            <button
              className="shrink-0 rounded-lg px-2 py-1 text-xs font-medium text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-400/10 dark:hover:text-rose-300"
              aria-label={`Remove item ${i + 1}`}
              onClick={() =>
                setEdits({
                  ...edits,
                  removed: [...edits.removed, item.id],
                })
              }
            >
              Remove
            </button>
          </li>
        ))}
      </List>

      <button
        type="button"
        className={`${secondaryButton} mt-4`}
        onClick={() =>
          setEdits({
            ...edits,
            added: [
              ...edits.added,
              { id: `u${Date.now()}`, text: '' },
            ],
          })
        }
      >
        <span className="text-lg leading-none">+</span>
        {addLabel}
      </button>
    </div>
  );
}

function Point({ point, onChange }) {
  const category = CATEGORY[point.category];
  const confirmed = point.status === 'confirmed';
  const style = STATUS_STYLE[point.status];

  return (
    <article
      className={`flex min-h-80 flex-col rounded-xl border border-slate-200 border-l-[3px] ${style.border} bg-white p-4 transition hover:border-slate-300 hover:shadow-sm dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-slate-700`}
    >
      {/* Header */}
      <div className="mb-3 flex items-start justify-between gap-2">
        <h5 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
          {category.label}
        </h5>

        <div
          role="radiogroup"
          aria-label={`Status of ${category.label}`}
          className="flex shrink-0 rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[10px] dark:border-slate-700 dark:bg-slate-900"
        >
          {STATUSES.map((status) => (
            <button
              key={status}
              type="button"
              role="radio"
              aria-checked={point.status === status}
              onClick={() => onChange({ status })}
              className={`rounded-md px-1.5 py-1 font-bold transition ${point.status === status
                ? STATUS_STYLE[status].badge
                : 'text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200'
                }`}
            >
              {LABEL[status]}
            </button>
          ))}
        </div>
      </div>

      {/* Confirmed detail */}
      {confirmed && (
        <label className="block">
          <span className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Confirmed detail
          </span>

          <input
            value={point.text}
            onChange={(e) => onChange({ text: e.target.value })}
            className={`${field} px-3 py-2`}
          />
        </label>
      )}

      {/* Current understanding */}
      {!confirmed && (
        <label className="mb-3 block">
          <span className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Current understanding
          </span>

          <textarea
            rows="5"
            value={point.text || ""}
            onChange={(e) => onChange({ text: e.target.value })}
            placeholder="Add what is currently understood..."
            className={`${field} min-h-16 resize-y px-3 py-2`}
          />
        </label>
      )}



      {/* Client question */}
      {!confirmed && (
        <label className="mt-2 block">
          <span className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Question for the client
          </span>

          <textarea
            rows="3"
            value={point.question}
            onChange={(e) => onChange({ question: e.target.value })}
            className={`${field} min-h-24 resize-y px-3 py-2`}
          />
        </label>
      )}

      {/* Empty confirmed detail warning */}
      {confirmed && !point.text.trim() && (
        <p className="mt-1.5 text-[11px] text-amber-600 dark:text-amber-400">
          Add the confirmed detail, or the brief will say "{TBC}".
        </p>
      )}



    </article>
  );
}
function GlanceTable({ rows, compact = false }) {
  const pad = compact ? 'px-4' : 'px-5';
  return (
    <table className={`w-full text-left ${compact ? '' : 'min-w-[600px]'}`}>
      <thead className="bg-slate-50 dark:bg-slate-950">
        <tr>
          <th className={`${pad} py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500`}>Requirement</th>
          <th className={`${pad} py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500`}>Status</th>
          <th className={`${pad} py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500`}>Project details</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
        {rows.map((point) => (
          <tr key={point.id} className="transition hover:bg-slate-50/80 dark:hover:bg-slate-800/30">
            <td className={`${pad} py-3 text-sm font-semibold text-slate-800 dark:text-slate-200`}>
              {CATEGORY[point.category]?.label ?? point.category}
            </td>
            <td className={`${pad} py-3`}>
              <StatusBadge status={point.status} />
            </td>
            <td className={`${compact ? '' : 'max-w-md'} ${pad} py-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400`}>
              {point.text?.trim() || point.note || 'Not specified'}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function RequirementsOverview({ points }) {
  return (
    <section className={`${card} overflow-hidden`}>
      {/* Heading and compact counters */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 p-5 dark:border-slate-800">
        <div>
          <h3 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
            <span className="text-indigo-600 dark:text-indigo-400">✳</span>
            Project at a glance
          </h3>
          <p className={`mt-1 text-xs ${muted}`}>
            A quick overview of what the client expects.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {STATUSES.map((status) => {
            const count = points.filter(
              (p) => p.status === status
            ).length;

            return (
              <div
                key={status}
                className={`flex items-center gap-2 rounded-lg px-3 py-2 ${STATUS_STYLE[status].badge}`}
              >
                <span className={`h-2 w-2 rounded-full ${STATUS_STYLE[status].dot}`} />
                <span className="text-xs font-semibold">
                  {LABEL[status]}
                </span>
                <span className="text-sm font-extrabold">{count}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Requirements table: tablet and small laptops (one table) */}
      <div className="hidden overflow-x-auto md:block xl:hidden">
        <GlanceTable rows={points} />
      </div>

      {/* Requirements table: wide screens (two tables side by side) */}
      <div className="hidden xl:grid xl:grid-cols-2 xl:divide-x xl:divide-slate-100 dark:xl:divide-slate-800">
        <GlanceTable rows={points.slice(0, Math.ceil(points.length / 2))} compact />
        <GlanceTable rows={points.slice(Math.ceil(points.length / 2))} compact />
      </div>

      {/* Requirement cards: mobile */}
      <div className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
        {points.map((point) => (
          <article key={point.id} className="p-4">
            <div className="mb-2 flex items-center justify-between gap-3">
              <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                {CATEGORY[point.category]?.label ?? point.category}
              </h4>
              <StatusBadge status={point.status} />
            </div>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {point.text?.trim() || point.note || 'Not specified'}
            </p>
          </article>
        ))}
      </div>

      {!points.length && (
        <p className={`p-5 text-center text-sm ${muted}`}>
          No requirements were extracted.
        </p>
      )}
    </section>
  );
}
export default function App() {
  const clientData = useMemo(() => parseQuestionnaire(window.location.hash), []);
  if (clientData) return <ClientQuestionnaire data={clientData} />;
  if (/^#q=/.test(window.location.hash)) return <BadClientLink />;
  return <Workspace />;
}

function Workspace() {
  // Versions belong to the open project and are saved with it in the project history.
  const [versions, setVersions] = useState([]);
  const setPoints = (next) => setResult((r) => ({ ...r, points: typeof next === 'function' ? next(r.points) : next }));
  const [input, setInput] = useState('');
  const [history, setHistory] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('briefready-history') || '[]');
      return Array.isArray(saved) ? saved.filter((item) => item && item.id && item.result) : [];
    } catch { return []; }
  });
  const [currentProjectId, setCurrentProjectId] = useState(null);
  const [conversation, setConversation] = useState([]);
  const [confirmClear, setConfirmClear] = useState(false);
  const [view, setView] = useState('workspace');
  const [storageWarning, setStorageWarning] = useState(false);
  const [result, setResult] = useState(null);
  const [fileImported, setFileImported] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [title, setTitle] = useState('Untitled project');
  const [checkEdits, setCheckEdits] = useState(NO_EDITS);
  const [questionEdits, setQuestionEdits] = useState(NO_EDITS);
  const [finalText, setFinalText] = useState(null);
  const [copied, setCopied] = useState('');
  const [deepAnalysisOpen, setDeepAnalysisOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('workspace');
  const [briefEditing, setBriefEditing] = useState(false);
  const [briefStale, setBriefStale] = useState(false);
  useEffect(() => { if (finalText === null) setBriefStale(false); }, [finalText]);

  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('briefready-theme') || 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');

    try {
      localStorage.setItem('briefready-theme', theme);
    } catch {
      // Theme still works for the current session.
    }
  }, [theme]);

  // Highlight the nav item for the section that contains a reference line near the top of the screen.
  // The sections are nested (workspace > review > deep-analysis), so the last matching one is the deepest.
  useEffect(() => {
    const order = [['workspace', 'workspace'], ['review', 'analysis'], ['deep-analysis', 'deep-analysis'], ['how', 'how']];
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = window.innerHeight * 0.3;
      let current = 'workspace';
      for (const [id, name] of order) {
        const el = document.getElementById(id);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (r.top <= line && r.bottom > line) current = name;
      }
      setActiveSection(current);
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [Boolean(result), deepAnalysisOpen, view]);

  function openDeepAnalysis() {
    if (!result) return;
    setDeepAnalysisOpen(true);
    setTimeout(() => document.getElementById('deep-analysis')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  }

  useEffect(() => {
    const timer = copied && setTimeout(() => setCopied(''), 4000);
    return () => clearTimeout(timer);
  }, [copied]);


  const points = result?.points ?? [];

  const checklist = useMemo(
    () => merge(buildChecklist(points), checkEdits),
    [points, checkEdits]
  );

  const questions = useMemo(
    () => merge(buildQuestions(points), questionEdits),
    [points, questionEdits]
  );

  const generated = result
    ? briefToText({
      title,
      points,
      request: result.request,
      checklist: checklist.filter((c) => c.text.trim()),
      questions: questions.filter((q) => q.text.trim()),
    })
    : '';

  useEffect(() => {
    try {
      localStorage.setItem('briefready-history', JSON.stringify(history));
      setStorageWarning(false);
    } catch {
      setStorageWarning(true);
    }
  }, [history]);

  useEffect(() => {
    if (!result || !currentProjectId) return;
    const timer = setTimeout(() => {
      const now = new Date().toISOString();
      const entry = {
        id: currentProjectId, title, originalRequest: result.request || input,
        result, checkEdits, questionEdits, finalText,
        fullBrief: finalText ?? generated, versions, conversation,
        createdAt: history.find((x) => x.id === currentProjectId)?.createdAt || now,
        updatedAt: now
      };
      setHistory((items) => {
        const index = items.findIndex((x) => x.id === currentProjectId);
        if (index < 0) return [entry, ...items];
        const next = [...items]; next[index] = entry; return next;
      });
    }, 500);
    return () => clearTimeout(timer);
  }, [result, currentProjectId, title, input, checkEdits, questionEdits, finalText, versions, conversation, generated]);

  function recordInteraction(item) {
    setConversation((items) => [...items, { ...item, timestamp: new Date().toISOString() }]);
  }

  function reopenProject(project) {
    setCurrentProjectId(project.id);
    setTitle(project.title || 'Untitled project');
    setInput(project.originalRequest || project.result?.request || '');
    setResult(project.result);
    setCheckEdits(project.checkEdits || NO_EDITS);
    setQuestionEdits(project.questionEdits || NO_EDITS);
    setFinalText(project.finalText ?? null);
    setVersions(project.versions || []);
    setConversation(project.conversation || []);
    setDeepAnalysisOpen(false);
    setBriefEditing(false);
    setView('workspace');
    setCopied('Project restored from history.');
    setTimeout(() => document.getElementById('workspace')?.scrollIntoView({ behavior: 'smooth' }), 50);
  }


  async function analyse(e) {
    e.preventDefault();

    const request = input.trim();

    if (!request) {
      return setError('Paste a project request first, or pick an example.');
    }

    if (
      result &&
      !window.confirm('Analysing again replaces your current edits. Continue?')
    ) {
      return;
    }

    setError('');
    setBusy(true);

    try {
      const response = await requestAnalysis(request);

      setCurrentProjectId(globalThis.crypto?.randomUUID?.() || `project-${Date.now()}-${Math.random().toString(36).slice(2)}`);
      setConversation([]);
      setVersions([]);
      setResult({ ...response, request });
      setCheckEdits(NO_EDITS);
      setQuestionEdits(NO_EDITS);
      setFinalText(null);
      setCopied('');
      setDeepAnalysisOpen(false);
      setBriefEditing(false);

      setTimeout(() => {
        document.getElementById('review')?.scrollIntoView({
          behavior: 'smooth',
        });
      }, 50);
    } catch (problem) {
      setError(
        problem.message || 'Something went wrong while analysing the request.'
      );
    } finally {
      setBusy(false);
    }
  }

  function update(id, change) {
    setResult((r) => ({
      ...r,
      points: r.points.map((p) =>
        p.id === id ? { ...p, ...change } : p
      ),
    }));

    const drop = (edits) => {
      const { [id]: _, ...text } = edits.text;

      return {
        ...edits,
        text,
        removed: edits.removed.filter((x) => x !== id),
      };
    };

    setCheckEdits(drop);
    setQuestionEdits(drop);
  }

  async function importFile(e) {
    const file = e.target.files[0];
    e.target.value = '';

    if (!file) return;

    setError('');

    try {
      if (file.size > MAX_FILE_BYTES) {
        throw new Error('That file is too large.');
      }

      const content = await file.text();

      if (/\.json$/i.test(file.name)) {
        const project = parseProject(content);

        if (
          result &&
          !window.confirm(
            'Opening this project replaces your current work. Continue?'
          )
        ) {
          return;
        }

        setCurrentProjectId(globalThis.crypto?.randomUUID?.() || `project-${Date.now()}-${Math.random().toString(36).slice(2)}`);
        setConversation([]);
        setTitle(project.title);
        setResult(project.result);
        setInput(project.result.request);
        setCheckEdits(project.checkEdits);
        setQuestionEdits(project.questionEdits);
        setFinalText(project.finalText);
        setVersions(project.versions);
        setDeepAnalysisOpen(false);
        setBriefEditing(false);
        setCopied('Project opened.');
      } else {
        if (!/\.(txt|md)$/i.test(file.name)) {
          throw new Error('Choose a .txt, .md or saved .json file.');
        }

        if (!content.trim()) {
          throw new Error('That file is empty.');
        }

        if (content.trim().length > MAX_REQUEST_LENGTH) {
          throw new Error(
            `The request must be under ${MAX_REQUEST_LENGTH} characters.`
          );
        }

        setInput(content.trim());
        setCopied('Request imported. Select Analyse request.');
      }
      setFileImported(true);
    } catch (problem) {
      setError(problem.message);
    }
  }

  async function doCopy(what, text) {
    setCopied(
      (await copy(text))
        ? `${what} copied.`
        : 'Copy was blocked. Select the text and copy it manually.'
    );
  }

  const sectionHead = (number, heading, hint, action) => (
    <SectionHeading
      number={number}
      title={heading}
      description={hint}
      action={action}
    />
  );

  const questionText = () =>
    questions
      .filter((q) => q.text.trim())
      .map((q, i) => `${i + 1}. ${q.text}`)
      .join('\n');

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 transition-colors duration-300 dark:bg-slate-950 dark:text-slate-100">
      <Header
        theme={theme}
        setTheme={setTheme}
        hasResults={Boolean(result)}
        activeSection={activeSection}
        onDeepAnalysis={openDeepAnalysis}
        onHistory={() => setView('history')}
        onWorkspace={(target = 'workspace') => {
          setView('workspace');
          requestAnimationFrame(() => {
            document.getElementById(target)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          });
        }}
        view={view}
      />

      <main id="top">
        {view === 'history' ? (
          <section className="min-h-[80vh] bg-slate-50 px-4 py-10 dark:bg-slate-950 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-6xl">
              <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
                <div><p className="text-xs font-bold uppercase tracking-widest text-indigo-600">Your saved work</p><h1 className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">Project history</h1><p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Your previous briefs and client conversations, saved in this browser.</p></div>
                <div className="flex flex-wrap gap-2">
                  {history.length > 0 && (
                    <button type="button" onClick={() => setConfirmClear(true)} className="rounded-xl border border-rose-200 px-4 py-2.5 text-sm font-bold text-rose-600 hover:bg-rose-50 dark:border-rose-500/30 dark:hover:bg-rose-500/10">Delete all</button>
                  )}
                  <button onClick={() => setView('workspace')} className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white">Back to workspace</button>
                </div>
              </div>
              {confirmClear && history.length > 0 && (
                <div role="alertdialog" aria-labelledby="clear-title" aria-describedby="clear-desc" className="mb-6 rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-100">
                  <p id="clear-title" className="font-bold">Delete all {history.length} saved project{history.length === 1 ? '' : 's'}?</p>
                  <p id="clear-desc" className="mt-1">This removes every project, its versions and its client conversations from this browser. It cannot be undone. Export a project first if you want a backup.{currentProjectId && history.some((x) => x.id === currentProjectId) ? ' The project open now stays on screen but will not be saved again until you analyse a new request.' : ''}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" autoFocus onClick={() => setConfirmClear(false)} className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200">Cancel</button>
                    <button type="button" onClick={() => { setHistory([]); setCurrentProjectId(null); setConfirmClear(false); setCopied('All saved projects deleted.'); }} className="rounded-lg bg-rose-600 px-3.5 py-2 text-sm font-bold text-white hover:bg-rose-700">Yes, delete all</button>
                  </div>
                </div>
              )}
              <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                <b>Local storage notice:</b> History is stored only in this browser on this device. It is not synced to an account or other devices. Clearing browser/site data may permanently erase it. Export your project as JSON to keep a backup.
                {storageWarning && <p className="mt-2 font-semibold">The browser could not save the latest changes. Storage may be full or unavailable; export a JSON backup.</p>}
              </div>
              {!history.length ? <div className="rounded-2xl border border-dashed border-slate-300 p-12 text-center dark:border-slate-700"><p className="font-semibold text-slate-700 dark:text-slate-200">No project history yet</p><p className="mt-2 text-sm text-slate-500">Analyse a client request and it will appear here automatically.</p></div> : (
                <div className="grid gap-4 md:grid-cols-2">
                  {history.map((item) => <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                    <div className="flex items-start justify-between gap-3"><h2 className="text-lg font-bold text-slate-900 dark:text-white">{item.title || 'Untitled project'}</h2><span className="shrink-0 rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">{item.conversation?.length || 0} interactions</span></div>
                    <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{item.originalRequest || 'No original request saved.'}</p>
                    <p className="mt-4 text-xs text-slate-400">Updated {new Date(item.updatedAt || item.createdAt).toLocaleString()}</p>
                    <div className="mt-5 flex flex-wrap gap-2"><button onClick={() => reopenProject(item)} className="rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white">Open project</button><button onClick={() => { if (window.confirm('Delete this project from history?')) setHistory((items) => items.filter((x) => x.id !== item.id)); }} className="rounded-lg border border-rose-200 px-3.5 py-2 text-sm font-semibold text-rose-600 dark:border-rose-500/30">Delete</button></div>
                    {!!item.conversation?.length && <details className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800"><summary className="cursor-pointer text-sm font-semibold text-slate-700 dark:text-slate-200">View client conversation</summary><div className="mt-3 space-y-3">{item.conversation.map((entry, i) => <div key={i} className="rounded-lg bg-slate-50 p-3 text-sm dark:bg-slate-950"><p className="mb-1 text-xs font-bold uppercase text-indigo-600">{entry.type === 'client-reply' ? 'Client reply' : entry.type === 'questionnaire-sent' ? 'Questionnaire sent' : entry.type === 'reply-changes-applied' ? 'Reply changes applied' : 'Questionnaire answers'}</p>{entry.message && <p className="whitespace-pre-wrap">{entry.message}</p>}{entry.questions?.length > 0 && <p className="text-slate-600 dark:text-slate-300">{entry.questions.length} questions sent</p>}{entry.changes?.map((c, j) => <p key={`c${j}`} className="mt-1"><b>{c.action}</b> · {c.category}: {c.newValue}</p>)}{entry.answers?.map((a, j) => <p key={j} className="mt-1"><b>{a.question}</b><br />{a.answer}</p>)}</div>)}</div></details>}
                  </article>)}
                </div>
              )}
            </div>
          </section>
        ) : <>
        <Hero />

        <section
          className="workspace-shell bg-slate-50 px-4 pb-10 pt-5 dark:bg-slate-950 sm:px-6 lg:px-8"
          id="workspace"
        >
          <div className="mx-auto max-w-[1440px]">
            {/* Workspace heading */}
            <div className="mb-5 mt-4 sm:mt-6">
              <div className="flex items-center gap-2 text-[13px] font-bold uppercase tracking-[.17em] text-slate-500 dark:text-slate-400">
                <span className="h-2 w-2 rounded-full bg-indigo-500" />
                Your project workspace
              </div>
              <h2 className="mb-2 mt-3 font-['Manrope',system-ui,sans-serif] text-[clamp(28px,3vw,40px)] font-extrabold leading-[1.1] tracking-[-0.045em] text-[#111b37] dark:text-white">
                Let's make things <span className="text-indigo-600 dark:text-indigo-400">clear.</span>
              </h2>
              <p className={`text-[15px] ${muted}`}>
                Paste the client's message. We separate what they said from what still needs a decision.
              </p>
            </div>

            {/* Request input */}

            <div className={`grid gap-5 lg:grid-cols-[.9fr_1.1fr] ${result ? 'items-stretch' : 'items-start'}`}>
              <div className="flex min-w-0 flex-col gap-5">
                <form onSubmit={analyse} className={`${card} workspace-panel p-5 sm:p-6`}>
                  <div className="mb-4 flex items-center gap-2.5">
                    <span className="rounded-[5px] bg-indigo-50 px-2 py-1.5 text-xs font-extrabold tracking-wider text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">01</span>
                    <h3 className="font-['Manrope',system-ui,sans-serif] text-[17px] font-extrabold text-slate-800 dark:text-slate-100">Original request</h3>
                  </div>

                  <textarea
                    id="requestInput"
                    aria-label="Project request"
                    maxLength={MAX_REQUEST_LENGTH}
                    rows="10"
                    value={input}
                    placeholder="e.g. Build a modern website quickly for my business."
                    onChange={(e) => setInput(e.target.value)}
                    className={`${field} ${result ? 'min-h-32' : 'min-h-60'} resize-y rounded-lg p-4 text-[15px] leading-[1.7]`}
                  />

                  <div className={`mt-2 text-xs ${muted}`}>
                    {input.length} / {MAX_REQUEST_LENGTH}
                  </div>

                  <div className={`mt-3 flex flex-wrap items-center gap-2 text-[13px] ${muted}`}>
                    <span>Try an example:</span>
                    {EXAMPLES.map(([name, text]) => (
                      <button
                        type="button"
                        key={name}
                        onClick={() => {
                          setInput(text);
                          setError('');
                        }}
                        className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-[13px] font-semibold text-slate-600 transition hover:border-indigo-300 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-indigo-400 dark:hover:text-indigo-300"
                      >
                        {name}
                      </button>
                    ))}
                  </div>

                  <div className={`mt-3 flex flex-wrap items-center gap-3 text-[13px] ${muted}`}>
                    <label className={`inline-flex cursor-pointer items-center gap-2 ${fileImported ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300' : 'hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800 dark:hover:text-indigo-300'} rounded-lg px-2 py-2 text-xs font-semibold text-slate-500 transition`}>
                      <span className={`text-base ${fileImported ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300' : ''}`}>↥</span>
                      {fileImported ? 'Imported' : 'Import file'}
                      <input
                        type="file"
                        accept=".txt,.md,.json"
                        className="sr-only"
                        onChange={importFile}
                      />
                    </label>
                    <span>A request (.txt, .md) or a saved project (.json)</span>
                  </div>

                  {error && (
                    <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-400/10 dark:text-rose-300">
                      {error}
                    </p>
                  )}

                  <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
                    <p className={`max-w-[270px] text-xs leading-relaxed ${muted}`}>
                      Do not paste passwords or sensitive data. With AI on, the text goes to an external AI provider.
                    </p>
                    <button
                      type="submit"
                      disabled={busy}
                      className="inline-flex items-center gap-4 rounded-lg bg-indigo-600 px-4 py-3 text-[13px] font-bold text-white shadow-lg shadow-indigo-600/25 transition hover:-translate-y-px hover:bg-indigo-700 disabled:cursor-wait disabled:opacity-65"
                    >
                      {busy ? (
                        <>
                          <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                          Analysing request...
                        </>
                      ) : (
                        <>
                          Analyse request <span>→</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>

                {result && (
                  <div className="grid flex-1 auto-rows-fr grid-cols-2 gap-3">
                    {[
                      ['Total findings', points.length, 'text-indigo-600 dark:text-indigo-300', 'All extracted points'],
                      ['Confirmed', points.filter((p) => p.status === 'confirmed').length, 'text-emerald-600 dark:text-emerald-300', 'Explicitly stated'],
                      ['Need clarity', points.filter((p) => p.status === 'unclear').length, 'text-amber-600 dark:text-amber-300', 'Ambiguous details'],
                      ['Missing', points.filter((p) => p.status === 'missing').length, 'text-rose-600 dark:text-rose-300', 'Client decisions'],
                    ].map(([label, value, color, hint]) => (
                      <div key={label} className={`${card} px-4 py-3`}>
                        <p className={`text-2xl font-extrabold ${color}`}>{value}</p>
                        <p className="mt-0.5 text-xs font-bold text-slate-800 dark:text-slate-100">{label}</p>
                        <p className={`mt-1 text-[10px] ${muted}`}>{hint}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {result && (
                <div className="min-w-0 min-h-0">
                  {/* FINAL BRIEF (right) */}
                  <section className="h-full min-h-0 overflow-y-auto rounded-2xl border border-indigo-200 bg-white shadow-lg shadow-indigo-100/40 dark:border-indigo-500/30 dark:bg-slate-900 dark:shadow-indigo-950/20">
                    <div className="flex flex-wrap items-center justify-between gap-3 bg-indigo-600 px-5 py-4 sm:px-6">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-indigo-200">
                          YOUR PROJECT, DEFINED
                        </p>
                        <h3 className="mt-1 text-xl font-bold text-white">
                          Final Project Brief
                        </h3>
                      </div>

                      <span className="rounded-full border border-white/30 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white">
                        Ready for review
                      </span>
                    </div>

                    <div className="p-5 sm:p-6">
                      <div className="mb-5">
                        <label className={`mb-2 block text-xs font-bold uppercase tracking-wider ${muted}`}>
                          Project title
                        </label>

                        <input
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                          className={`${field} font-semibold`}
                        />
                      </div>

                      <textarea
                        aria-label="Final brief text"
                        rows="14"
                        value={finalText ?? generated}
                        onChange={(e) => setFinalText(e.target.value)}
                        className={`${field} h-[350px] min-h-[350px] resize-y overflow-y-auto font-mono text-xs leading-6 transition-opacity sm:text-sm ${briefEditing ? 'block' : 'hidden'}`}
                      />

                      {!briefEditing && (
                        <div className="h-[350px] shrink-0 overflow-y-auto whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-4 font-mono text-xs leading-6 text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 sm:p-5 sm:text-sm">
                          {finalText ?? generated}
                        </div>
                      )}

                      <div className="mt-5 flex flex-wrap gap-2">
                        <button
                          type="button"
                          className={secondaryButton}
                          onClick={() => setBriefEditing((editing) => !editing)}
                        >
                          {briefEditing ? 'Done editing' : 'Edit brief'}
                        </button>

                        <button
                          type="button"
                          className={primaryButton}
                          onClick={() => doCopy('Brief', finalText ?? generated)}
                        >
                          <span>▣</span> Copy full brief
                        </button>

                        {finalText !== null && (
                          <button
                            type="button"
                            className={secondaryButton}
                            onClick={() => setFinalText(null)}
                          >
                            Regenerate text
                          </button>
                        )}
                      </div>

                      <div className="mt-6 border-t border-slate-100 pt-5 dark:border-slate-800">
                        <p className={`mb-3 text-xs font-bold uppercase tracking-wider ${muted}`}>
                          Export your work
                        </p>

                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            className={secondaryButton}
                            onClick={() =>
                              download(
                                fileName(title, 'txt'),
                                finalText ?? generated
                              )
                            }
                          >
                            ↓ Text file
                          </button>

                          <button
                            type="button"
                            className={secondaryButton}
                            onClick={() => window.print()}
                          >
                            Print / PDF
                          </button>

                          <button
                            type="button"
                            className={secondaryButton}
                            onClick={() =>
                              download(
                                fileName(title, 'json'),
                                projectToJson({
                                  title,
                                  result,
                                  checkEdits,
                                  questionEdits,
                                  finalText,
                                  versions,
                                }),
                                'application/json'
                              )
                            }
                          >
                            ↓ Save project (.json)
                          </button>
                        </div>

                        <p className={`mt-3 text-xs leading-relaxed ${muted}`}>
                          Exported files contain the client's request. A saved
                          project can be imported later to continue editing.
                        </p>
                      </div>

                      {finalText !== null && (
                        <div role="alert" className={`mt-4 rounded-lg p-3 text-xs ${briefStale ? 'border border-amber-300 bg-amber-100 text-amber-900 dark:border-amber-400/40 dark:bg-amber-400/15 dark:text-amber-200' : 'bg-amber-50 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300'}`}>
                          <p>
                            {briefStale
                              ? 'New client answers were added to the points, but this brief has manual edits, so it was not updated.'
                              : 'Manual edits are active. Later changes to the points are not reflected in this text.'}
                          </p>
                          <button
                            type="button"
                            className="mt-2 rounded-lg bg-amber-600 px-3 py-1.5 font-semibold text-white hover:bg-amber-700"
                            onClick={() => { setFinalText(null); setBriefStale(false); }}
                          >
                            Update brief from points (replaces manual edits)
                          </button>
                        </div>
                      )}

                      <div className="mt-5 flex items-start gap-3 rounded-xl bg-indigo-50 p-4 dark:bg-indigo-400/5">
                        <span className="text-lg text-indigo-600 dark:text-indigo-400">
                          ✳
                        </span>

                        <p className="text-xs leading-relaxed text-indigo-900 dark:text-indigo-200">
                          <strong>Human review required.</strong> This is a first
                          draft, not an agreement. Confirm every open item with
                          the client.
                        </p>
                      </div>
                    </div>
                  </section>
                </div>
              )}

              {!result && (
                <section className={`${card} overview-panel flex min-h-[400px] flex-col items-center justify-center p-9 text-center`}>
                  <div className="mb-5 grid h-28 w-28 place-items-center rounded-full bg-indigo-50 dark:bg-indigo-500/10">
                    <div className="relative h-[68px] w-[57px] rounded-[5px] border border-slate-200 bg-white px-[9px] py-3.5 shadow-md dark:border-slate-700 dark:bg-slate-900">
                      <span className="absolute right-[7px] top-[5px] text-indigo-600 dark:text-indigo-400">✳</span>
                      <i className="my-[5px] block h-[3px] w-7 bg-slate-200 dark:bg-slate-700" />
                      <i className="my-[5px] block h-[3px] w-7 bg-slate-200 dark:bg-slate-700" />
                      <i className="my-[5px] block h-[3px] w-7 bg-slate-200 dark:bg-slate-700" />
                      <b className="absolute -bottom-[7px] -right-2 grid h-[22px] w-[22px] place-items-center rounded-full bg-indigo-600 text-sm text-white">?</b>
                    </div>
                  </div>

                  <h3 className="mb-2 font-['Manrope',system-ui,sans-serif] text-base font-extrabold text-slate-800 dark:text-slate-100">
                    Your clarity report lives here
                  </h3>

                  <p className={`max-w-[310px] text-sm leading-[1.7] ${muted}`}>
                    After analysis you will see confirmed details, vague wording, missing decisions and an editable brief.
                  </p>

                  <div className={`mt-6 flex flex-wrap justify-center gap-5 text-xs ${muted}`}>
                    {['Paste', 'Analyse', 'Clarify'].map((x, i) => (
                      <span key={x}>
                        <b className="mr-1.5 inline-grid h-[17px] w-[17px] place-items-center rounded-full bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">{i + 1}</b>
                        {x}
                      </span>
                    ))}
                  </div>
                </section>
              )}
            </div>


            {/* Analysis results */}
            {result && (
              <div className="mt-5 space-y-5" id="review">
                {/* PROJECT AT A GLANCE */}
                <RequirementsOverview points={points} />
               <ClientTools
  points={points}
  setPoints={setPoints}
  title={title}
  originalRequest={result.request}
  conversation={conversation}
  versions={versions}
  setVersions={setVersions}
  onInteraction={recordInteraction}
  onMerged={() => {
    if (finalText !== null) setBriefStale(true);
  }}
/>
                <p className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  Want to modify a requirement? Open Deep Analysis to edit its details.
                </p>

                {/* DEEP ANALYSIS - COLLAPSIBLE */}
                <section id="deep-analysis" className={`${card} scroll-mt-24 overflow-hidden`}>
                  <button
                    type="button"
                    onClick={() => setDeepAnalysisOpen((open) => !open)}
                    aria-expanded={deepAnalysisOpen}
                    aria-controls="deep-analysis-content"
                    className="flex w-full items-center justify-between gap-4 p-5 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/50 sm:p-6"
                  >
                    <div className="flex items-center gap-4">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-xl text-indigo-600 dark:bg-indigo-400/10 dark:text-indigo-300">
                        ⌕
                      </span>

                      <div>
                        <h3 className="text-lg font-bold text-slate-900 dark:text-white sm:text-xl">
                          Deep Analysis
                        </h3>

                        <p className={`mt-1 text-xs leading-relaxed sm:text-sm ${muted}`}>
                          Inspect evidence, requirements, deliverables and
                          unanswered questions.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {points.filter((point) => point.status !== 'confirmed').length > 0 && (
                        <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-700 dark:bg-amber-400/10 dark:text-amber-300">
                          {points.filter((point) => point.status !== 'confirmed').length} to clarify
                        </span>
                      )}
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-indigo-200 bg-indigo-50 text-lg font-bold text-indigo-700 transition-transform dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300 ${deepAnalysisOpen ? 'rotate-180' : ''
                          }`}
                      >
                        ↓
                      </span>
                    </div>
                  </button>

                  {deepAnalysisOpen && (
                    <div
                      id="deep-analysis-content"
                      className="space-y-6 border-t border-slate-100 p-5 dark:border-slate-800 sm:p-6"
                    >
                      {/* Analysis engine information */}
                      <div className="rounded-xl bg-indigo-50 p-4 dark:bg-indigo-400/5">
                        <p className="text-sm font-semibold text-indigo-900 dark:text-indigo-200">
                          {result.engine === 'ai'
                            ? '✦ AI-powered analysis'
                            : 'Rule-based analysis'}
                        </p>

                        <p className="mt-1 text-xs leading-relaxed text-indigo-800 dark:text-indigo-300">
                          {result.aiError &&
                            `AI was not used: ${result.aiError}. `}
                          {result.engine === 'ai'
                            ? 'Every AI quote was checked against your original text.'
                            : 'The rule engine can miss unusual wording, so review each point.'}
                          {result.rejected > 0 &&
                            ` ${result.rejected} unsupported AI statement(s) were discarded.`}
                        </p>
                      </div>

                      {/* Original request */}
                      <section>
                        <SectionHeading
                          number="01"
                          title="Original client request"
                          description="See where the extracted details came from."
                        />

                        <div className="rounded-xl bg-slate-50 p-4 text-sm leading-7 text-slate-700 dark:bg-slate-950 dark:text-slate-300 sm:p-5">
                          <Highlighted
                            request={result.request}
                            points={points}
                          />
                        </div>

                        <div className="mt-4 flex flex-wrap gap-4">
                          {STATUSES.map((status) => (
                            <div
                              key={status}
                              className="flex items-center gap-2"
                            >
                              <span
                                className={`h-2.5 w-2.5 rounded-full ${STATUS_STYLE[status].dot}`}
                              />
                              <span className={`text-xs font-medium ${muted}`}>
                                {LABEL[status]}
                              </span>
                            </div>
                          ))}
                        </div>
                      </section>

                      {/* Extracted requirements */}
                      <section>
                        <SectionHeading
                          number="02"
                          title="Extracted requirements"
                          description="Review each detail and change its status or wording if needed."
                        />

                        <div className="mb-3 flex flex-wrap gap-2">
                          {STATUSES.map((status) => (
                            <span
                              key={status}
                              className={`inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLE[status].badge}`}
                            >
                              <span className={`h-2 w-2 rounded-full ${STATUS_STYLE[status].dot}`} />
                              {LABEL[status]}
                              <span className="font-extrabold">
                                {points.filter((point) => point.status === status).length}
                              </span>
                            </span>
                          ))}
                        </div>

                        {points.length ? (
                          <div
                            aria-label="Requirements; scroll horizontally to view more"
                            className="-mx-5 overflow-x-auto px-5 pb-3 sm:-mx-6 sm:px-6"
                          >
                            <div className="flex w-max snap-x snap-mandatory gap-3">
                              {points.map((point) => (
                                <div
                                  key={point.id}
                                  className="w-72 shrink-0 snap-start sm:w-80"
                                >
                                  <Point
                                    point={point}
                                    onChange={(change) => update(point.id, change)}
                                  />
                                </div>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <p className={`rounded-xl border border-dashed border-slate-200 p-5 text-center text-sm dark:border-slate-700 ${muted}`}>
                            No requirements were extracted.
                          </p>
                        )}
                      </section>

                      {/* Structured project overview */}
                      <section className={`${card} workspace-panel p-4 sm:p-5`}>
                        <SectionHeading
                          number="03"
                          title="Structured project overview"
                          description={`Confirmed details are shown below. Unconfirmed items remain "${TBC}".`}
                        />

                        <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
                          {buildBrief(points).map((section, index) => {
                            const items = points.filter(
                              (p) =>
                                p.category === section.id &&
                                p.status === 'confirmed'
                            );

                            const open = points.some(
                              (p) =>
                                p.category === section.id &&
                                p.status !== 'confirmed'
                            );

                            return (
                              <div
                                key={section.id}
                                className={`grid gap-2 p-4 sm:grid-cols-[180px_1fr] sm:gap-5 ${index % 2 === 0
                                  ? 'bg-slate-50/80 dark:bg-slate-950/50'
                                  : 'bg-white dark:bg-slate-900'
                                  }`}
                              >
                                <dt className="text-xs font-bold text-slate-500 dark:text-slate-400 sm:pt-3">
                                  {section.label}
                                </dt>

                                <dd className="space-y-2">
                                  {items.map((point) => (
                                    <input
                                      key={point.id}
                                      aria-label={section.label}
                                      value={point.text}
                                      onChange={(e) =>
                                        update(point.id, {
                                          text: e.target.value,
                                        })
                                      }
                                      className={field}
                                    />
                                  ))}

                                  {!items.some((p) => p.text.trim()) && (
                                    <span className="inline-block rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-700 dark:bg-amber-400/10 dark:text-amber-300">
                                      {TBC}
                                    </span>
                                  )}

                                  {items.length > 0 && open && (
                                    <p className="text-xs text-amber-600 dark:text-amber-400">
                                      Other details: to be confirmed
                                    </p>
                                  )}
                                </dd>
                              </div>
                            );
                          })}
                        </div>
                      </section>

                      {/* Deliverables */}
                      <section className={`${card} workspace-panel p-4 sm:p-5`}>
                        <SectionHeading
                          number="04"
                          title="Deliverables checklist"
                          description="A practical list generated from the confirmed requirements."
                        />

                        <EditableList
                          items={checklist}
                          edits={checkEdits}
                          setEdits={setCheckEdits}
                          addLabel="Add deliverable"
                        />
                      </section>

                      {/* Client questions */}
                      <section className={`${card} workspace-panel p-4 sm:p-5`}>
                        <SectionHeading
                          number="05"
                          title="Questions for the client"
                          description="Resolve these open points before starting development."
                          action={
                            <button
                              type="button"
                              className={secondaryButton}
                              onClick={() =>
                                doCopy('Questions', questionText())
                              }
                            >
                              Copy questions
                            </button>
                          }
                        />

                        <EditableList
                          items={questions}
                          edits={questionEdits}
                          setEdits={setQuestionEdits}
                          addLabel="Add question"
                          numbered
                        />
                      </section>
                    </div>
                  )}
                </section>
              </div>
            )}
          </div>
        </section>

        <Closing />
        </>}
      </main>

      {/* Copy/import feedback */}
      {copied && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-medium text-white shadow-xl dark:bg-white dark:text-slate-900"
        >
          ✓ {copied}
        </div>
      )}

      {/* Print-only brief */}
      {result && (
        <pre className="hidden whitespace-pre-wrap text-black print:block">
          {finalText ?? generated}
        </pre>
      )}
    </div>
  );
}