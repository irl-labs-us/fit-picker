// Run with --import during hosted acceptance checks. Record destinations only.
import assert from 'node:assert/strict';
import { appendFileSync } from 'node:fs';
const allowed = new URL(process.env.SUPABASE_URL).origin;
const originalFetch = globalThis.fetch;
globalThis.fetch = async (input, options) => {
  const destination = new URL(input instanceof Request ? input.url : input).origin;
  appendFileSync(process.env.FITS_EGRESS_REPORT, destination + '\n');
  assert.equal(destination, allowed, 'Unexpected outbound destination');
  return originalFetch(input, options);
};
