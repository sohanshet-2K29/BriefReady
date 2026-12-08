
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { analyzeWithRules } from '../shared/rules.js';
import { findQuote, verifyPoints } from '../shared/verify.js';
import {
  briefToText,
  buildChecklist,
  buildQuestions,
} from '../shared/brief.js';
import { CATEGORIES } from '../shared/categories.js';
import { analyze } from '../server/analyze.js';

const EXAMPLE = 'Build a modern website quickly for my business.';

const has = (points, category, status, quote) =>
  points.some(
    (p) =>
      p.category === category &&
      p.status === status &&
      (!quote || p.quote.toLowerCase().includes(quote))
  );

test('separates confirmed, unclear and missing', () => {
  const points = analyzeWithRules(EXAMPLE);

  assert.ok(has(points, 'type', 'confirmed', 'website'));
  assert.ok(has(points, 'goal', 'confirmed', 'for my business'));
  assert.ok(has(points, 'design', 'unclear', 'modern'));
  assert.ok(has(points, 'deadline', 'unclear', 'quickly'));

  for (const c of ['pages', 'features', 'content', 'budget']) {
    assert.ok(has(points, c, 'missing'), c);
  }

  for (const c of CATEGORIES) {
    assert.ok(points.some((p) => p.category === c.id), c.id);
  }
});

test('every quote comes from the request', () => {
  const request =
    'We need a shop app, maybe with payments later. No chat. I will send the photos. Budget around Rs 20,000 and by 5 March.';

  for (const p of analyzeWithRules(request)) {
    if (p.quote) {
      assert.ok(request.includes(p.quote), p.quote);
    }
  }
});

test('hedged, excluded and approximate statements', () => {
  const points = analyzeWithRules(
    'We need a website, maybe with online payment later. No chat needed. Budget is around Rs 60,000.'
  );

  assert.ok(has(points, 'features', 'unclear', 'online payment'));
  assert.ok(points.some((p) => p.text === 'Excluded: Chat'));
  assert.ok(has(points, 'budget', 'unclear'));

  assert.ok(
    !buildChecklist(points).some((c) => /chat|payment/i.test(c.text))
  );
});

test('rejects AI statements that are not in the request', () => {
  const { points, rejected } = verifyPoints(EXAMPLE, [
    {
      category: 'features',
      status: 'confirmed',
      quote: 'payment gateway',
    },
    {
      category: 'design',
      status: 'confirmed',
      quote: 'modern',
    },
    {
      category: 'type',
      status: 'confirmed',
      quote: 'website',
      text: 'A 10-page WordPress website',
    },
    {
      category: 'nonsense',
      status: 'confirmed',
      quote: 'website',
    },
  ]);

  assert.equal(rejected, 1);
  assert.ok(has(points, 'features', 'missing'));
  assert.ok(has(points, 'design', 'unclear'));

  assert.equal(
    points.find((p) => p.category === 'type').text,
    'website'
  );

  assert.equal(findQuote(EXAMPLE, 'web'), null);
});

test('brief text marks unresolved fields', () => {
  const points = analyzeWithRules(EXAMPLE);

  const text = briefToText({
    title: 'T',
    points,
    request: EXAMPLE,
    checklist: buildChecklist(points),
    questions: buildQuestions(points),
  });

  assert.match(text, /Deadline: To be confirmed/);
  assert.match(text, /Project type: website/);
});

test('AI path, failure fallback and validation', async () => {
  const realFetch = globalThis.fetch;
  const previousKey = process.env.ADAPTION_API_KEY;

  const brief = {
    confirmed_requirements: [
      {
        category: 'type',
        requirement: 'A website',
        evidence: 'website',
      },
    ],
    unclear_requirements: [],
    missing_information: [],
    deliverables: [
      {
        deliverable: 'Website',
      },
    ],
    client_questions: [],
  };

  try {
    process.env.ADAPTION_API_KEY = 'test';

    // 1. Successful Adaption response
    globalThis.fetch = async (url) => {
      assert.ok(
        String(url).endsWith('/api/v1/responses'),
        'Incorrect Adaption API endpoint'
      );

      return new Response(
        JSON.stringify({
          status: 'completed',
          output_text: JSON.stringify(brief),
        })
      );
    };

    const success = await analyze(EXAMPLE);
    assert.equal(success.body.engine, 'ai');

    // 2. API failure should fall back to rules
    globalThis.fetch = async () =>
      new Response('quota', { status: 429 });

    const fallback = await analyze(EXAMPLE);
    assert.equal(fallback.body.engine, 'rules');

    // 3. Invalid API key
    globalThis.fetch = async () =>
      new Response('bad key', { status: 401 });

    const invalidKey = await analyze(EXAMPLE);
    assert.equal(invalidKey.body.engine, 'rules');
    assert.equal(
      invalidKey.body.aiError,
      'the API key was rejected'
    );

    // 4. Missing API key should use rules
    delete process.env.ADAPTION_API_KEY;

    const noKey = await analyze(EXAMPLE);
    assert.equal(noKey.body.engine, 'rules');
    assert.equal(
      noKey.body.aiError,
      'Adaption API key is missing'
    );

    // 5. Input validation
    assert.equal((await analyze('   ')).status, 400);
    assert.equal((await analyze('a'.repeat(5001))).status, 400);
  } finally {
    globalThis.fetch = realFetch;

    if (previousKey === undefined) {
      delete process.env.ADAPTION_API_KEY;
    } else {
      process.env.ADAPTION_API_KEY = previousKey;
    }
  }
});
