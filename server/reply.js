import { z } from 'zod';
import { aiConfig } from './aiConfig.js';
import { CATEGORIES, CATEGORY } from '../shared/categories.js';
import { findQuote } from '../shared/verify.js';

const categoryIds = CATEGORIES.map(c => c.id);

const changeSchema = z.object({
    action: z.enum([
        'add',
        'update',
        'conflict',
        'unclear',
        'irrelevant'
    ]),

    category: z.enum(categoryIds),

    targetPointId: z.string().nullable(),

    newValue: z.string(),

    evidence: z.string(),

    explanation: z.string(),

    question: z.string()
});

const replySchema = z.object({
    changes: z.array(changeSchema).max(50)
});

const REPLY_PROMPT = `
You are an expert project requirements analyst.

Your task is to analyse a client's latest reply in the context
of an existing project brief.

You will receive:

1. ORIGINAL REQUEST
The client's initial project description.

2. CURRENT POINTS
The requirements currently recorded in the project brief.

3. PREVIOUS REPLIES
Earlier client clarifications, if any.

4. LATEST REPLY
The client's newest message.

Your job is to identify proposed changes to the existing brief.

Classify each relevant statement using exactly one action:

ADD:
A genuinely new requirement that does not already exist.

UPDATE:
The client explicitly revises an existing requirement.

CONFLICT:
The new statement contradicts an existing confirmed requirement,
but the client has not explicitly indicated that the earlier
requirement should be replaced.

UPDATE:
Use UPDATE only when the client clearly communicates an intention
to modify or replace an existing requirement.

Examples:

Existing: Website must use React.

Client: "The website should be built using Angular."
Action: CONFLICT

Client: "Actually, use Angular instead of React."
Action: UPDATE

Client: "Change the framework from React to Angular."
Action: UPDATE

Client: "I no longer want React. Use Angular."
Action: UPDATE

IMPORTANT:
A contradictory statement alone is NOT sufficient evidence
of an intended update. Prefer CONFLICT when replacement intent
is ambiguous.

UNCLEAR:
The client expresses a relevant requirement or intention,
but the information is too vague or incomplete to establish
a sufficiently defined requirement.

Examples:

Client: "I also want some payment functionality."
Action: UNCLEAR

Client: "The website should have some advanced features."
Action: UNCLEAR

Client: "I want better security."
Action: UNCLEAR

Do not classify vague feature requests as ADD merely because
they introduce a new topic.

For UNCLEAR:
- Preserve the client's intended requirement in newValue.
- Ask a specific clarification question.
- Do not invent implementation details.
- Use an existing point ID if the unclear statement relates
  to an existing requirement.
- If it introduces a new topic, targetPointId may be null.

IRRELEVANT:
The statement does not concern project requirements.

IMPORTANT RULES:

- Never invent requirements.
- Never assume a correction unless the client clearly indicates it.
- Use the existing point ID when referring to an existing requirement.
- For ADD, targetPointId must be null.
- For UPDATE and CONFLICT, targetPointId must refer to an existing point.
- Evidence must be copied exactly from the LATEST REPLY.
- Never use evidence from the original request or previous replies.
- Do not treat an existing requirement as new merely because
  it is mentioned again.
- Distinguish additional requirements from corrections.
- If the client explicitly says "Actually", "Instead", "Change it to",
  or similar language, consider whether this indicates an update.
- If a correction is ambiguous, use CONFLICT.
IMPORTANT CLASSIFICATION PRIORITY:

Every relevant statement in the LATEST REPLY must be evaluated.

- If it introduces a sufficiently defined new requirement, use ADD.
- If it introduces a relevant but vague requirement, use UNCLEAR.
- If it explicitly revises an existing requirement, use UPDATE.
- If it contradicts an existing requirement without clear
  replacement intent, use CONFLICT.
- Use IRRELEVANT only for statements unrelated to project requirements.

Never return an empty changes array merely because a statement
lacks implementation details.

Example:

Existing brief: E-commerce website with shopping cart.

Latest reply: "I also want some payment functionality."

Expected:
{
  "action": "unclear",
  "category": "features",
  "targetPointId": null,
  "newValue": "Payment functionality",
  "evidence": "I also want some payment functionality.",
  "explanation": "The client wants payment functionality but has not specified the required payment methods.",
  "question": "Which payment methods should the website support, such as UPI, cards, or net banking?"
}

For every change:

category: Existing category ID.
action: One of the five allowed actions.
targetPointId: Existing point ID or null.
newValue: The proposed requirement or relevant statement.
evidence: Exact quotation from the latest reply.
explanation: Brief explanation of the classification.
question: A clarification question if action is UNCLEAR,
otherwise an empty string.

Return ONLY valid JSON in this format:

{
  "changes": [
    {
      "action": "update",
      "category": "budget",
      "targetPointId": "p1",
      "newValue": "₹35,000",
      "evidence": "Actually, my budget is ₹35,000.",
      "explanation": "The client explicitly revised the budget.",
      "question": ""
    }
  ]
}
`;

function extractJSON(data) {
    if (typeof data.output_text === 'string') {
        return data.output_text;
    }

    const content = data.output
        ?.flatMap(item => item.content || [])
        ?.find(item => item.type === 'output_text');

    if (content?.text) {
        return content.text;
    }

    throw new Error('AI returned an unexpected response format.');
}

async function askAdaption(context, key, model, url) {
    const response = await fetch(
        url,
        {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${key}`
            },
            body: JSON.stringify({
                model,
                instructions: REPLY_PROMPT,
                input: JSON.stringify(context),
                max_output_tokens: 3000
            }),
            signal: AbortSignal.timeout(25000)
        }
    );

    if (!response.ok) {
        throw new Error(`Adaption API error: ${response.status}`);
    }

    const data = await response.json();

    const raw = extractJSON(data);

const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');

const parsed = JSON.parse(cleaned);
if (Array.isArray(parsed.changes)) {
    parsed.changes = parsed.changes.map(change => ({
        ...change,
        action: typeof change.action === 'string'
            ? change.action.toLowerCase()
            : change.action
    }));
}

return replySchema.parse(parsed);
}

function verifyReplyChanges(changes, latestReply, currentPoints) {
    const existingIds = new Set(
        currentPoints.map(p => p.id)
    );

    const verified = [];
    let rejected = 0;

    for (const change of changes) {

        // Every proposed change must have evidence in the latest reply.
        const quote = findQuote(latestReply, change.evidence);

        if (!quote) {
            rejected++;
            continue;
        }

        // Existing-point references must be valid.
        if (
            ['update', 'conflict', 'unclear'].includes(change.action) &&
            !existingIds.has(change.targetPointId)
        ) {
            rejected++;
            continue;
        }

        // New requirements must not target existing points.
        if (
            change.action === 'add' &&
            change.targetPointId !== null
        ) {
            rejected++;
            continue;
        }

        verified.push({
            ...change,
            evidence: quote
        });
    }

    return { verified, rejected };
}

export async function analyzeReply({
    originalRequest,
    currentPoints,
    previousReplies,
    latestReply
}) {
    const { key, model, url } = aiConfig();

    if (!key) {
        return {
            status: 503,
            body: {
                error: 'AI service is not configured.'
            }
        };
    }

    try {
        const context = {
            originalRequest,
            currentPoints: currentPoints.map(p => ({
                id: p.id,
                category: p.category,
                status: p.status,
                text: p.text,
                quote: p.quote
            })),
            previousReplies,
            latestReply
        };

        const result = await askAdaption(context, key, model, url);

        const { verified, rejected } = verifyReplyChanges(
            result.changes,
            latestReply,
            currentPoints
        );
        return {
            status: 200,
            body: {
                changes: verified,
                rejected,
                engine: 'ai'
            }
        };

    } catch (error) {
        console.error('Reply analysis failed:', error);

        return {
            status: 502,
            body: {
                error: 'AI could not analyse this reply. Please try again.'
            }
        };
    }
}