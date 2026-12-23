/**
 * smoke-llm.ts
 *
 * Validates that Anthropic (the only LLM provider, D-16) accepts requests for
 * every model the pipeline uses. Makes one minimal call per model (no retries)
 * and exits non-zero if ANY model fails.
 *
 * Run: npm run smoke:llm (locally) or the "LLM smoke test" workflow, which has
 * the real key.
 */

import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
dotenv.config({ path: '.env' });

import { callLlm } from '../lib/llm/client';
import type { LlmModel } from '../lib/llm/types';

type CheckResult = { label: string; ok: boolean; detail?: string };

const check = (label: string, ok: boolean, detail?: string): CheckResult => ({ label, ok, detail });

// Every model a script can set in its *_LLM constant (D-07). The Record type
// makes the typecheck fail when a model is added to LlmModel but not here.
const PIPELINE_MODELS = Object.keys({
  'claude-haiku-4-5': true,
  'claude-sonnet-4-6': true
} satisfies Record<LlmModel, true>) as ReadonlyArray<LlmModel>;

const runSmoke = async (): Promise<void> => {
  const results: CheckResult[] = [];

  if (!process.env['ANTHROPIC_API_KEY']) {
    console.log('\nLLM Smoke Test');
    console.log('==============');
    console.log('✗ ANTHROPIC_API_KEY must be set.');
    console.log('  → Set ANTHROPIC_API_KEY in .env.local (locally) or repo secrets (CI)');
    process.exitCode = 1;
    return;
  }

  results.push(check('ANTHROPIC_API_KEY present', true));

  for (const model of PIPELINE_MODELS) {
    try {
      const response = await callLlm(
        {
          model,
          messages: [{ role: 'user', content: 'Reply with the single word PONG.' }],
          maxTokens: 10,
          temperature: 0
        },
        { retries: 0, requestId: `smoke-${model}` }
      );
      const content = response.content.trim();
      results.push(
        check(`anthropic (${model}) responded (${response.usage.inputTokens}in / ${response.usage.outputTokens}out tokens): "${content}"`, true)
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      results.push(check(`anthropic (${model}) responded`, false, message));
    }
  }

  // Print results
  console.log('\nLLM Smoke Test');
  console.log('==============');
  let allPassed = true;
  for (const r of results) {
    const icon = r.ok ? '✓' : '✗';
    console.log(`${icon} ${r.label}`);
    if (!r.ok && r.detail) console.log(`  ${r.detail}`);
    if (!r.ok) allPassed = false;
  }
  console.log('');

  if (!allPassed) {
    process.exitCode = 1;
  }
};

runSmoke().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`\n[smoke-llm] FATAL: ${message}`);
  process.exitCode = 1;
});
