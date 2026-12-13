function ThemeButton({ theme, setTheme }) {
  const dark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={() => setTheme(dark ? 'light' : 'dark')}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={dark ? 'Light mode' : 'Dark mode'}
      className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:border-indigo-300 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-amber-300 dark:hover:border-indigo-400"
    >
      {dark ? (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
      ) : (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
        </svg>
      )}
    </button>
  );
}

const wrap = 'mx-auto w-full max-w-[1440px] px-[5%] min-[1500px]:px-0';
const eyebrow = 'text-[13px] font-bold tracking-[1.7px] text-slate-500 dark:text-slate-400';
const display = "font-['Manrope',system-ui,sans-serif]";

function Brand({ small }) {
  return (
    <a href="#top" className={`${display} flex items-center gap-2.5 font-extrabold tracking-[-0.8px] ${small ? 'text-[15px]' : 'text-xl'}`}>
      <span className={`grid place-items-center text-white bg-[#111b37] dark:bg-indigo-600 ${small ? 'h-6 w-6 rounded-[7px] text-[15px]' : 'h-[30px] w-[30px] rounded-[9px] text-[17px]'}`}>B</span>
      <span>briefready<span className="text-indigo-600 dark:text-indigo-400">.</span></span>
    </a>
  );
}

export function Header({
  theme,
  setTheme,
  hasResults = false,
  onDeepAnalysis,
  activeSection = 'workspace',
  onHistory,
  onWorkspace,
  view = 'workspace',
}) {
  const link = (id) =>
    `transition hover:text-indigo-600 dark:hover:text-indigo-400 ${activeSection === id && view === 'workspace' ? 'font-bold text-indigo-600 dark:text-indigo-400' : ''}`;

  const goToWorkspace = (target = 'workspace') => {
    onWorkspace?.(target);
  };

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/70 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-950/90">
      <div className="mx-auto flex h-[68px] w-full max-w-[1440px] items-center justify-between gap-3 px-[5%] min-[1500px]:px-0">
        <button type="button" onClick={() => goToWorkspace('top')} aria-label="BriefReady home" className="text-left">
          <Brand />
        </button>
        <nav className="hidden gap-7 text-[15px] text-slate-500 md:flex dark:text-slate-400" aria-label="Main navigation">
          <button type="button" onClick={() => goToWorkspace('workspace')} className={link('workspace')}>Workspace</button>
          <button
            type="button"
            onClick={() => goToWorkspace('review')}
            disabled={!hasResults}
            className={`${link('analysis')} disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:text-slate-500`}
          >
            Analysis
          </button>
          <button
            type="button"
            disabled={!hasResults || view === 'history'}
            onClick={onDeepAnalysis}
            aria-label="Open Deep Analysis"
            className={`${link('deep-analysis')} disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:text-slate-500`}
          >
            Deep Analysis
          </button>
          <button type="button" onClick={() => goToWorkspace('how')} className={link('how')}>How it works</button>
          <button type="button" onClick={onHistory} className={`transition hover:text-indigo-600 dark:hover:text-indigo-400 ${view === 'history' ? 'font-bold text-indigo-600 dark:text-indigo-400' : ''}`}>History</button>
        </nav>
        <div className="flex items-center gap-4 sm:gap-5">
          <span className="hidden items-center gap-1.5 text-sm text-slate-500 xl:flex dark:text-slate-400">
            <i className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Saved locally
          </span>
          <button type="button" onClick={() => goToWorkspace('workspace')} className="text-sm font-semibold text-slate-600 hover:text-indigo-600 md:hidden dark:text-slate-300">Workspace</button>
          <button type="button" onClick={onHistory} className="text-sm font-semibold text-slate-600 hover:text-indigo-600 md:hidden dark:text-slate-300">History</button>
          <button type="button" onClick={() => goToWorkspace('workspace')} className="hidden text-sm font-bold text-indigo-600 sm:inline dark:text-indigo-400">Try it free <span className="ml-1">↗</span></button>
          <ThemeButton theme={theme} setTheme={setTheme} />
        </div>
      </div>
    </header>
  );
}

function Note({ className, icon, tone, title, sub }) {
  const tones = {
    blue: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300',
    green: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300',
  };
  return (
    <div className={`absolute z-30 flex items-center gap-2 rounded-[9px] border border-slate-200 bg-white px-3.5 py-2.5 shadow-lg shadow-slate-900/10 dark:border-slate-800 dark:bg-slate-900 ${className}`}>
      <span className={`grid h-6 w-6 place-items-center rounded-[7px] ${tones[tone]}`}>{icon}</span>
      <div className="grid gap-1">
        <b className="text-[10px]">{title}</b>
        <small className="text-[8px] text-slate-500 dark:text-slate-400">{sub}</small>
      </div>
    </div>
  );
}

function Result({ mark, tone, title, sub, n }) {
  const tones = {
    ok: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300',
    unclear: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300',
    missing: 'bg-rose-50 text-rose-500 dark:bg-rose-500/15 dark:text-rose-300',
  };
  return (
    <div className="flex items-center gap-2.5 border-b border-slate-100 py-2 dark:border-slate-800">
      <span className={`grid h-6 w-6 place-items-center rounded-[7px] font-bold ${tones[tone]}`}>{mark}</span>
      <div className="grid gap-[3px]">
        <b className="text-[10px] text-slate-700 dark:text-slate-200">{title}</b>
        <small className="text-[9px] text-slate-500 dark:text-slate-400">{sub}</small>
      </div>
      <em className="ml-auto text-[11px] not-italic text-slate-400">{n}</em>
    </div>
  );
}

export function Hero() {
  return (
    <>
      <div className="overflow-x-clip">
      <section className={`${wrap} grid items-center gap-4 py-5 md:grid-cols-2 md:gap-10 md:py-6`}>
        <div>
          <div className={eyebrow}><span className="mr-2 text-[15px] text-indigo-600 dark:text-indigo-400">✳</span>THE CLARITY LAYER FOR CLIENT WORK</div>
          <h1 className={`${display} my-3 text-[clamp(28px,3vw,40px)] font-extrabold leading-[1.08] tracking-[-0.045em] text-[#111b37] dark:text-white`}>
            Vague requests.<br />
            <span className="text-indigo-600 dark:text-indigo-400">Clear projects.</span>
          </h1>
          <p className="max-w-[480px] text-sm leading-[1.65] text-slate-500 dark:text-slate-400">
            Stop guessing what a client means. Turn scattered messages into an evidence-backed brief, a deliverables list, and the right questions to ask before work begins.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-6">
            <a href="#workspace" className="inline-flex items-center gap-6 rounded-lg bg-indigo-600 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-indigo-600/25 transition hover:-translate-y-px hover:bg-indigo-700">
              Build your first brief <span>→</span>
            </a>
            <a href="#how" className="text-sm font-bold text-slate-500 transition hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400">See how it works <span>↓</span></a>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2.5 text-[13px] text-slate-500 dark:text-slate-400">
            <div className="flex pl-1">
              {[['R', 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-200'], ['M', 'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-200'], ['A', 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200']].map(([l, c]) => (
                <b key={l} className={`-ml-1 grid h-[23px] w-[23px] place-items-center rounded-full border-2 border-slate-50 text-xs dark:border-slate-950 ${c}`}>{l}</b>
              ))}
            </div>
            <span>Built for freelancers &amp; small teams</span>
            <span className="text-slate-300 dark:text-slate-600">·</span>
            <span>Human-reviewed, always</span>
          </div>
        </div>

        <div className="relative mx-auto grid h-[270px] w-full max-w-[420px] place-items-center scale-[.8] md:scale-[.72] md:justify-self-end">
          <div className="absolute h-[370px] w-[370px] rounded-full bg-[radial-gradient(circle,#e5ebff_0%,#edf0fc_47%,transparent_70%)] dark:bg-[radial-gradient(circle,#1b2650_0%,#121a36_47%,transparent_70%)]" />
          <Note className="right-0 top-11" icon="↗" tone="blue" title="Source-backed" sub="Quotes from your text" />
          <div className="relative z-20 w-[310px] -rotate-2 overflow-hidden rounded-[13px] border border-slate-200 bg-white shadow-2xl shadow-indigo-950/15 sm:w-[350px] dark:border-slate-800 dark:bg-slate-900">
            <div className="flex h-[38px] items-center justify-between border-b border-slate-100 px-3.5 text-[9px] text-slate-400 dark:border-slate-800">
              <div className="flex gap-1"><i className="h-1.5 w-1.5 rounded-full bg-slate-300 dark:bg-slate-600" /><i className="h-1.5 w-1.5 rounded-full bg-slate-300 dark:bg-slate-600" /><i className="h-1.5 w-1.5 rounded-full bg-slate-300 dark:bg-slate-600" /></div>
              <span>briefready / analysis</span>
              <span className="rounded-full bg-emerald-50 px-[7px] py-1 text-[8px] text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">EXAMPLE</span>
            </div>
            <div className="px-[22px] pb-4 pt-5">
              <div className="text-[8px] font-bold tracking-[1.2px] text-slate-400">CLIENT MESSAGE</div>
              <div className={`${display} my-2.5 mb-4 text-sm font-semibold leading-[1.6] text-slate-700 dark:text-slate-200`}>
                “Build a <mark className="rounded-[3px] bg-amber-100 px-[3px] py-px text-amber-700 dark:bg-amber-500/25 dark:text-amber-200">modern</mark> website quickly. It should support payments and be easy to use.”
              </div>
              <div className="mb-4 h-px bg-slate-100 dark:bg-slate-800" />
              <div className="mb-2.5 text-[8px] font-bold tracking-[1.2px] text-slate-400">BRIEFREADY FOUND</div>
              <Result mark="✓" tone="ok" title="Confirmed" sub="Website · Payments" n="02" />
              <Result mark="~" tone="unclear" title="Needs clarity" sub="Modern · Quickly · Easy" n="03" />
              <Result mark="?" tone="missing" title="Still missing" sub="Budget · Deadline · Pages" n="03" />
              <div className="mt-3.5 text-[9px] text-slate-400"><span className="mr-1 text-indigo-600 dark:text-indigo-400">✦</span> No assumptions. Just clarity.</div>
            </div>
          </div>
          <Note className="bottom-9 left-0 sm:-left-4" icon="✓" tone="green" title="Ready to clarify" sub="Client questions prioritised" />
          <div className="absolute h-[220px] w-[450px] -rotate-[24deg] rounded-full border border-indigo-100 dark:border-indigo-950" />
          <div className="absolute h-[300px] w-[400px] rotate-[35deg] rounded-full border border-indigo-100 dark:border-indigo-950" />
        </div>
      </section>
      </div>

      <section className="flex flex-wrap items-center justify-center gap-x-[18px] gap-y-2 border-y border-slate-200/70 bg-white px-[5%] py-3 text-xs tracking-[1px] text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
        <span>ONE MESSY MESSAGE IN</span>
        <b className="text-indigo-600 dark:text-indigo-400">→</b>
        <span>ONE ACTIONABLE BRIEF OUT</span>
        <div className="flex w-full justify-center gap-6 text-[13px] tracking-normal sm:ml-14 sm:w-auto">
          <span>✳ Evidence first</span><span>◈ Editable</span><span>⌁ No account needed</span>
        </div>
      </section>
    </>
  );
}

const STEPS = [
  ['01', '↳', 'Bring the messy brief', 'Paste a real client message. Keep the original context, not a cleaned-up interpretation.'],
  ['02', '⌕', 'Separate facts from gaps', 'See what is explicit, what is vague, and what the client has not decided yet.'],
  ['03', '✳', 'Ask better questions', 'Use a prioritised checklist and editable brief to align before you start building.'],
];

export function Closing() {
  return (
    <>
      <section id="how" className="bg-white px-[5%] pb-10 pt-10 text-center dark:bg-slate-900/50">
        <div className={eyebrow}>A BETTER WAY TO START</div>
        <h2 className={`${display} mb-6 mt-2 text-[clamp(26px,3vw,34px)] font-extrabold tracking-[-0.045em] text-[#111b37] dark:text-white`}>
          Clarity is a <span className="text-indigo-600 dark:text-indigo-400">process.</span>
        </h2>
        <div className="mx-auto grid max-w-[1440px] gap-4 text-left md:grid-cols-3">
          {STEPS.map(([n, icon, title, text]) => (
            <article key={n} className="relative rounded-[10px] border border-slate-200/80 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <span className={`${display} absolute right-5 top-5 text-[13px] font-bold text-slate-300 dark:text-slate-600`}>{n}</span>
              <div className="mb-5 grid h-[38px] w-[38px] place-items-center rounded-[9px] bg-indigo-50 text-xl text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">{icon}</div>
              <h3 className={`${display} mb-2 text-[15px] font-extrabold`}>{title}</h3>
              <p className="max-w-[260px] text-[13px] leading-[1.7] text-slate-500 dark:text-slate-400">{text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className={`${wrap} flex flex-col items-start justify-between gap-6 py-8 md:flex-row md:items-center md:py-8`}>
        <div>
          <div className={eyebrow}>LESS GUESSING. BETTER WORK.</div>
          <h2 className={`${display} mt-3 text-[clamp(22px,2.6vw,28px)] font-extrabold leading-[1.1] tracking-[-0.045em] text-[#111b37] dark:text-white`}>
            Start every project<br />on the same page.
          </h2>
        </div>
        <a href="#workspace" className="inline-flex items-center gap-6 whitespace-nowrap rounded-lg bg-indigo-600 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-indigo-600/25 transition hover:bg-indigo-700 md:mr-9">
          Build a brief <span>↑</span>
        </a>
      </section>

      <footer className="flex min-h-0 flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 bg-white px-[5%] py-2.5 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
        <Brand small />
        <span className="hidden sm:inline">Clarity before commitment.</span>
        <span>Built by Recursive Minds · NIT Goa</span>
      </footer>
    </>
  );
}
