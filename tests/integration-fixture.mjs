import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseSpec, resolveSelection, workflow } from '../src/generator.mjs';

const copy = JSON.parse(readFileSync(new URL('../src/copy.json', import.meta.url), 'utf8')).en;
export const spec = [
  'Webshop = api, web, payments',
  'Mobile = api, ios, android',
  'Special Targets = linux/amd64, release.v1, test_unit, test-unit',
  'Solo = worker'
].join('\n');
export const groups = parseSpec(spec, copy);

export function expectedTargets(...keys) {
  return resolveSelection(groups, new Set(keys));
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const output = new URL('../.github/workflows/integration-preview.yml', import.meta.url);
  mkdirSync(new URL('.', output), { recursive: true });
  writeFileSync(output, workflow(groups));
  console.log(`Wrote ${output.pathname}`);
}
