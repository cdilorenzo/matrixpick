import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { expectedTargets } from './integration-fixture.mjs';

const repo = process.env.MATRIXPICK_REPO || 'cdilorenzo/matrixpick';
const branch = process.env.MATRIXPICK_BRANCH || exec('git', ['branch', '--show-current']).trim();
const workflowFile = 'integration-preview.yml';

function exec(command, args, options = {}) {
  return execFileSync(command, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...options });
}

function dispatch(name, selections, expected) {
  const args = ['workflow', 'run', workflowFile, '--repo', repo, '--ref', branch];
  for (const [key, value] of Object.entries(selections)) args.push('-f', `${key}=${value}`);
  const output = exec('gh', args);
  const url = output.match(/https:\/\/github\.com\/[^/]+\/[^/]+\/actions\/runs\/(\d+)/)?.[0];
  assert.ok(url, `Could not find a run URL in gh output: ${output}`);
  const runId = url.split('/').at(-1);
  exec('gh', ['run', 'watch', runId, '--repo', repo, '--exit-status'], { stdio: 'pipe' });
  const run = JSON.parse(exec('gh', ['run', 'view', runId, '--repo', repo, '--json', 'conclusion,jobs,url']));
  assert.equal(run.conclusion, 'success', `${name} failed: ${run.url}`);
  compareJobs(name, run.jobs, expected);
  console.log(`${name}: ${run.url} -> ${expected.length} targets`);
  return run.url;
}

function compareJobs(name, jobs, expected) {
  const previewJobs = jobs
    .filter(job => job.name.startsWith('preview ('))
    .map(job => job.name.slice('preview ('.length, -1));
  assert.equal(new Set(previewJobs).size, previewJobs.length, `${name} produced duplicate matrix jobs`);
  assert.deepEqual([...previewJobs].sort(), [...expected].sort(), `${name} matrix mismatch`);
  assert.ok(jobs.some(job => job.name === 'plan' && job.conclusion === 'success'), `${name} plan did not succeed`);
}

function verifyEmptySelection() {
  const output = exec('gh', ['workflow', 'run', workflowFile, '--repo', repo, '--ref', branch]);
  const url = output.match(/https:\/\/github\.com\/[^/]+\/[^/]+\/actions\/runs\/(\d+)/)?.[0];
  assert.ok(url, `Could not find the empty-selection run URL: ${output}`);
  const runId = url.split('/').at(-1);
  assert.throws(
    () => exec('gh', ['run', 'watch', runId, '--repo', repo, '--exit-status']),
    /Command failed/
  );
  const run = JSON.parse(exec('gh', ['run', 'view', runId, '--repo', repo, '--json', 'conclusion,jobs,url']));
  assert.equal(run.conclusion, 'failure');
  assert.ok(run.jobs.some(job => job.name === 'plan' && job.conclusion === 'failure'));
  assert.ok(run.jobs.some(job => job.name === 'preview' && job.conclusion === 'skipped'));
  const log = exec('gh', ['run', 'view', runId, '--repo', repo, '--log-failed']);
  assert.match(log, /Select at least one target\./);
  console.log(`empty selection: ${run.url} -> intended validation failure`);
}

dispatch(
  'webshop only',
  { pick_webshop: true },
  expectedTargets('pick_webshop')
);
dispatch(
  'webshop and mobile',
  { pick_webshop: true, pick_mobile: true },
  expectedTargets('pick_webshop', 'pick_mobile')
);
dispatch(
  'special characters and single target',
  { pick_special_targets: true, pick_solo: true },
  expectedTargets('pick_special_targets', 'pick_solo')
);
verifyEmptySelection();
