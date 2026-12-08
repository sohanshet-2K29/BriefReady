import { findQuote } from '../shared/verify.js';

// Shows the original request with every quoted phrase marked by status.
export default function Highlighted({ request, points }) {
  const spans = [];

  for (const p of points) {
    const exact = p.quote && findQuote(request, p.quote);
    if (!exact) continue;

    const start = request.indexOf(exact);
    spans.push({ start, end: start + exact.length, status: p.status });
  }

  // Cut at every boundary; unclear wins over confirmed where phrases overlap.
  const cuts = [
    ...new Set([
      0,
      request.length,
      ...spans.flatMap((s) => [s.start, s.end]),
    ]),
  ].sort((a, b) => a - b);

  return (
    <p className="whitespace-pre-wrap text-sm leading-7 text-slate-700 dark:text-slate-300">
      {cuts.slice(0, -1).map((from, i) => {
        const text = request.slice(from, cuts[i + 1]);

        const covering = spans.filter(
          (s) => s.start <= from && s.end >= cuts[i + 1]
        );

        if (!covering.length) return text;

        const status = covering.some((s) => s.status === 'unclear')
          ? 'unclear'
          : 'confirmed';

        return (
          <mark
            key={from}
            title={status}
            className={`rounded px-1 py-0.5 font-medium ${
              status === 'unclear'
                ? 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200'
                : 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-200'
            }`}
          >
            {text}
          </mark>
        );
      })}
    </p>
  );
}