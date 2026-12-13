// Sends one sample request to Adaption and shows whether it worked. Uses a little credit.
import { askAdaption } from '../server/analyze.js';
import { verifyPoints } from '../shared/verify.js';

try { process.loadEnvFile(); } catch { /* no .env file */ }

import { aiConfig } from '../server/aiConfig.js';
const { key } = aiConfig();
if (!key) {
  console.log('AI_API_KEY (or ADAPTION_API_KEY) is missing. Add it to the .env file.');
  process.exit(1);
}
const sample = 'Build a modern website quickly for my business.';
const started = Date.now();
try {
  const { accepted, rejected } = verifyPoints(sample, await askAdaption(sample, key));
  console.log(`Time: ${((Date.now() - started) / 1000).toFixed(1)}s, accepted: ${accepted}, rejected: ${rejected}`);
  console.log(accepted ? 'AI is working.' : 'Adaption replied, but no point could be verified. Try another AI_MODEL.');
} catch (error) {
  console.log('Failed:', error.message);
  process.exitCode = 1;
}
