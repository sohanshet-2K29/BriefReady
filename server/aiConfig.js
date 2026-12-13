// One place for AI settings. Generic names (AI_*) are preferred; the original ADAPTION_* names still work.
// The endpoint must accept the "Responses API" format used by Adaption (POST { model, instructions, input, max_output_tokens }).
export const DEFAULT_AI_URL = 'https://api.prod.adaptionlabs.ai/api/v1/responses';
export const DEFAULT_AI_MODEL = 'gemma-4-31b-it';

export function aiConfig(env = process.env) {
  return {
    key: (env.AI_API_KEY || env.ADAPTION_API_KEY || '').trim(),
    model: (env.AI_MODEL || env.ADAPTION_MODEL || DEFAULT_AI_MODEL).trim(),
    url: (env.AI_API_URL || env.ADAPTION_API_URL || DEFAULT_AI_URL).trim(),
  };
}
