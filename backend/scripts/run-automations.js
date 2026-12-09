#!/usr/bin/env node
/**
 * MARTEN KPG — Headless Background Automation Runner
 * Dapat dijalankan via cron, Docker exec, atau CI/CD:
 *   node scripts/run-automations.js [--job=<job_key>] [--live]
 */
const { getDb } = require('../src/db/database');
const { seedIfEmpty } = require('../src/db/seed');
const { runAutomationJob, runAllAutomations } = require('../src/services/automationEngine');

async function main() {
  const args = process.argv.slice(2);
  const allowLive = args.includes('--live');
  const jobArg = args.find((a) => a.startsWith('--job='));
  const jobKey = jobArg ? jobArg.slice('--job='.length).trim() : '';

  const db = getDb();
  seedIfEmpty(db);

  if (jobKey) {
    const res = await runAutomationJob(db, jobKey, { triggerType: 'cli', allowLive });
    console.log(JSON.stringify(res, null, 2));
    return;
  }

  const summary = await runAllAutomations(db, { triggerType: 'cli', allowLive });
  console.log(JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error('[MARTEN Automations CLI] Fatal:', err);
  process.exit(1);
});
