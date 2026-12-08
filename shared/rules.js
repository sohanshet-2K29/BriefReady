// Rule-based analyser. Every quote it returns is cut directly from the request.
import { CATEGORY } from './categories.js';
import { completePoints } from './points.js';

const HEDGE = /\b(maybe|may be|perhaps|possibly|probably|might|if possible|not sure|not decided|or something|i think|we think|could|later|optional)\b/i;
const NEGATION = /\b(no|not|without|don'?t|do not|doesn'?t|won'?t|never)\b[^,.;]{0,30}$/i;
const MONTH = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const NUMBER = '(?:\\d+|one|two|three|four|five|six|seven|eight|nine|ten)';

const FEATURES = [
  ['Contact form', /\b(contact|enquiry|inquiry) form\b/i],
  ['User login / accounts', /\b(log[- ]?in|sign[- ]?(in|up)|user accounts?|registration)\b/i],
  ['Online payments', /\b((online )?payments?( gateway)?|pay online|upi|razorpay|stripe)\b/i],
  ['Shopping cart and checkout', /\b(shopping cart|cart|checkout)\b/i],
  ['Online ordering', /\b(online order(ing|s)?|order online|(place|take) orders?)\b/i],
  ['Booking / appointments', /\b(bookings?|appointments?|reservations?|book (a )?(table|slot|room|appointment)s?)\b/i],
  ['Product catalogue', /\b(product (catalog(ue)?|listing|list|page)s?|catalog(ue)?|(list|show|display|sell) (our |my )?products?)\b/i],
  ['Search', /\bsearch( bar| option| feature)?\b/i],
  ['Chat', /\b(live chat|chat ?bot|chat( feature| option| support)?)\b/i],
  ['WhatsApp link', /\bwhats ?app( button| link| chat)?\b/i],
  ['Admin panel', /\badmin (panel|dashboard|page|login)\b/i],
  ['Photo gallery', /\b((photo|image) )?gallery\b/i],
  ['Blog', /\bblog( section| page)?\b/i],
  ['Map / location', /\b(google )?maps?\b/i],
  ['Reviews / testimonials', /\b(reviews?|testimonials?|ratings?)\b/i],
  ['Newsletter', /\bnewsletter\b/i],
  ['Notifications', /\b((email|sms|push) )?notifications?\b/i],
  ['Dashboard / reports', /(?<!admin )\b(dashboard|reports?)\b(?! panel)/i],
];

// [category, pattern, why it is unclear, question]
const VAGUE = [
  ['design', /\b(modern|simple|clean|minimal(ist)?|nice|good[- ]looking|beautiful|attractive|professional|stylish|cool|fancy|premium|elegant|catchy|unique)\b/gi, 'means different things to different people', (w) => `What does “${w}” mean to you? Please share two or three examples you like.`],
  ['design', /\b(user[- ]friendly|easy to use|intuitive)\b/gi, 'has no measurable definition', (w) => `Which tasks must be easy for users when you say “${w}”?`],
  ['design', /\b(like|similar to) (amazon|flipkart|zomato|swiggy|instagram|facebook|airbnb|uber|youtube|netflix)\b/gi, 'does not say which parts to copy', (w) => `You wrote “${w}”. Which specific features or style do you mean?`],
  ['deadline', /\b(asap|a\.s\.a\.p\.?|as soon as possible|quickly|quick|soon|urgent(ly)?|immediately|fast(?![- ]load))\b/gi, 'is not a date', (w) => `You wrote “${w}”. What is the exact date you need it by?`],
  ['deadline', /\b(next (week|month)|end of (the )?(month|year)|in a (few|couple of) (days|weeks|months))\b/gi, 'is not an exact date', (w) => `Which exact date do you mean by “${w}”?`],
  ['budget', /\b(cheap|affordable|low[- ]budget|low cost|reasonable( price| cost)?|(not (be )?)?too expensive|small budget)\b/gi, 'is not an amount', (w) => `You wrote “${w}”. What amount or range do you have in mind?`],
  ['features', /\b((some|few|basic|all( the)?|necessary|required|usual|standard) (features?|functions?|functionality|things)|etc\.?|and so on|and more|everything)(?!\w)/gi, 'does not list the features', (w) => `You wrote “${w}”. Can you list each feature you expect?`],
  ['pages', /\b((a )?few|some|several|multiple|many) (pages|screens)\b/gi, 'is not a page count', () => 'Exactly which pages or screens do you need?'],
];

function sentences(text) {
  const out = [];
  for (const m of text.matchAll(/(?:[^.!?;\n]|\.(?=\d))+/g)) out.push({ start: m.index, end: m.index + m[0].length, text: m[0] });
  return out;
}

export function analyzeWithRules(request) {
  const parts = sentences(request);
  const points = [];

  const add = (category, status, quote, text, question, note) =>
    points.push({ category, status, quote: quote.trim(), text: text ?? quote.trim(), question: question || '', note: note || '' });

  const contextOf = (index) => {
    const s = parts.find((p) => index >= p.start && index < p.end);
    if (!s) return { sentence: '', before: '', clause: '' };
    const before = request.slice(s.start, index).split(/,|\bbut\b/i).pop();
    const offset = index - s.start;
    const clause = s.text.slice(s.text.lastIndexOf(',', offset) + 1).split(/,|\bbut\b/i)[0];
    return { sentence: s.text, before, clause };
  };

  // A clearly stated fact, unless the sentence hedges it.
  const stated = (category, match, text) => {
    const { clause } = contextOf(match.index);
    if (HEDGE.test(clause)) {
      add(category, 'unclear', clause, text ?? match[0], `You wrote “${clause.trim()}”. Is this definitely required?`, 'Stated tentatively');
    } else add(category, 'confirmed', match[0], text);
  };

  const each = (pattern, fn) => {
    const global = new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : pattern.flags + 'g');
    for (const m of request.matchAll(global)) fn(m);
  };
  const first = (category, pattern, text) => {
    const m = request.match(pattern);
    if (m) stated(category, m, text);
  };

  first('type', /\b(e-?commerce (web ?site|site|store|app)|online (store|shop)|(business |portfolio |company )?web ?site|web ?app(lication)?|mobile app(lication)?|android app|ios app|landing page|portfolio|web portal|portal|app|logo|management system)\b/i);

  first('goal', /\bfor (my|our|a|an|the) ([\w'-]+ ){0,3}?(business|shop|store|company|restaurant|caf[eé]|bakery|salon|gym|clinic|school|college|startup|ngo|hotel|agency|event|club|boutique|studio)\b/i);
  first('goal', /\bto (sell|promote|showcase|advertise|manage|track|collect|attract|increase)\b[^,.;\n]{0,50}/i);

  first('audience', /\b(customers|students|visitors|patients|members|parents|employees|staff|tourists|buyers)\b/i);

  for (const [label, pattern] of FEATURES) {
    const m = request.match(pattern);
    if (!m) continue;
    const { before, sentence } = contextOf(m.index);
    if (NEGATION.test(before)) add('features', 'confirmed', sentence, `Excluded: ${label}`);
    else stated('features', m, label);
  }

  each(new RegExp(`\\b${NUMBER}[- ]?(pages?|screens?)\\b`, 'i'), (m) => stated('pages', m));
  each(/\b(home|about( us)?|contact( us)?|services?|products?|pricing|menu|faq|team|careers) page\b/i, (m) => stated('pages', m));

  first('content', /\b(i|we)('ll| will| can| shall)? (provide|send|share|give|supply|write)\b[^.;\n]{0,40}?\b(content|text|photos?|images?|pictures?|logo|videos?)\b/i);
  first('content', /\b(you|developer|your team)( will| should| need to| must| have to| can)? (write|create|provide|make|design|arrange)\b[^.;\n]{0,40}?\b(content|text|photos?|images?|pictures?|logo)\b/i);
  if (!points.some((p) => p.category === 'content')) {
    const m = request.match(/\b(content|photos?|images?|pictures?|logo|videos?)\b/i);
    if (m && !(m[0].toLowerCase() === 'logo' && points.some((p) => p.category === 'type' && p.text.toLowerCase() === 'logo'))) {
      add('content', 'unclear', contextOf(m.index).sentence, '', `You mention “${m[0]}”. Who will provide it, and by when?`, 'Does not say who provides it');
    }
  }

  const date = new RegExp(`\\b(by|before|on|deadline( is|:)?|due( on| by)?|launch(ing)? on)\\s+(\\d{1,2}(st|nd|rd|th)?\\s+(of\\s+)?${MONTH}(\\s+\\d{4})?|${MONTH}\\s+\\d{1,2}(st|nd|rd|th)?(,?\\s+\\d{4})?|\\d{1,2}[/-]\\d{1,2}[/-]\\d{2,4})`, 'i');
  first('deadline', date);
  first('deadline', new RegExp(`\\b(in|within) ${NUMBER} (days?|weeks?|months?)\\b`, 'i'));
  each(/\b(by|before) (next )?(mon|tues|wednes|thurs|fri|satur|sun)day\b/i, (m) =>
    add('deadline', 'unclear', m[0], '', `Which calendar date do you mean by “${m[0]}”?`, 'Not a calendar date'));

  const money = request.match(/(₹|\$|\brs\.?|\binr\b)\s?\d[\d,]*(\.\d+)?\s?(k\b|lakhs?|thousand)?|\b\d[\d,]*\s?(rupees|inr|dollars|usd)\b|\bbudget (is |of |: ?)\d[\d,]*\s?(k\b|lakhs?|thousand)?/i);
  if (money) {
    const { sentence } = contextOf(money.index);
    if (/\b(around|about|approx\w*|roughly|up ?to|under|maybe|between)\b/i.test(sentence)) {
      add('budget', 'unclear', sentence, money[0], `You wrote “${sentence.trim()}”. What is the fixed amount or upper limit?`, 'Approximate amount');
    } else stated('budget', money);
  }

  each(/\b(dark|light) (theme|mode)\b|\b(red|blue|green|black|white|yellow|orange|purple|pink|brown|gold)( and (red|blue|green|black|white|yellow|orange|purple|pink|brown|gold))? (colou?rs?|theme|scheme)\b/i, (m) => stated('design', m));
  each(/\b(mobile[- ]friendly|responsive|word ?press|shopify|react|flutter|android|ios|works? (well )?on (mobile|phones?))\b/i, (m) => stated('platform', m));
  first('hosting', /\b(i|we) (already )?(have|own|bought) (a |the )?(domain|hosting)\b[^,.;\n]{0,20}/i);
  if (!points.some((p) => p.category === 'hosting')) {
    const m = request.match(/\b(domain|hosting)\b/i);
    if (m) add('hosting', 'unclear', contextOf(m.index).sentence, '', 'Do you already have a domain and hosting, or should we arrange and bill them?', 'Does not say who arranges it');
  }
  const upkeep = request.match(/\b(maintenance|maintain|update it|updates|after[- ]sales|support after)\b/i);
  if (upkeep) add('maintenance', 'unclear', contextOf(upkeep.index).sentence, '', 'Who will handle updates and maintenance, for how long, and is it included in the price?', 'Scope not defined');

  for (const [category, pattern, reason, ask] of VAGUE) {
    for (const m of request.matchAll(pattern)) add(category, 'unclear', m[0], '', ask(m[0]), `“${m[0]}” ${reason}`);
  }

  return completePoints(points.filter((p) => CATEGORY[p.category]));
}
