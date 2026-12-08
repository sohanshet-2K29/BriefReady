// Sends one sample request to Adaption and shows whether it worked. Uses a little credit.
import { askAdaption } from '../server/analyze.js';
import { verifyPoints } from '../shared/verify.js';

try { process.loadEnvFile(); } catch { /* no .env file */ }

const key = process.env.ADAPTION_API_KEY;
if (!key) {
  console.log('ADAPTION_API_KEY is missing. Add it to the .env file.');
  process.exit(1);
}
const sample = 'Build a modern website quickly for my business.';
const started = Date.now();
try {
  const { accepted, rejected } = verifyPoints(sample, await askAdaption(sample, key));
  console.log(`Time: ${((Date.now() - started) / 1000).toFixed(1)}s, accepted: ${accepted}, rejected: ${rejected}`);
  console.log(accepted ? 'AI is working.' : 'Adaption replied, but no point could be verified. Try another ADAPTION_MODEL.');
} catch (error) {
  console.log('Failed:', error.message);
  process.exitCode = 1;
}
