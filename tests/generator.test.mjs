import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { samples, parseSpec, resolveSelection, workflow } from '../src/generator.mjs';
const {en,de} = JSON.parse(readFileSync(new URL('../src/copy.json', import.meta.url),'utf8'));
const parse = spec => parseSpec(spec,en);
const series = n => Array.from({length:n}, (_,i) => 't'+i);

test('one target per line, CRLF and blank lines', ()=>{
  assert.deepEqual(parse('  a/b \r\n\r\nweb-api  ').map(x=>x.key),['pick_a_b','pick_web_api']);
});
test('overlapping groups keep the first occurrence of every target', ()=>{
  const groups = parse('Cart = web, api, api\nWorker = api, payments\nlogs');
  const selected=new Set(['pick_worker','pick_cart','debug']);
  assert.deepEqual(resolveSelection(groups,selected),['web','api','payments']);
  assert.deepEqual(resolveSelection(groups,new Set()),[]);
});
test('empty input, ambiguous labels and unsafe values disable the export', ()=>{
  for(const bad of ['','foo=','a,b','foo = a=b','-x','a = no spaces','x\nX','x-y\nX_y',
    'a = ../x','a = b//c','a = cc/','a = abc"','a = app;echo','a = $(echo)','app = a,',
    'x = '+ 'a'.repeat(61),'a = $'+'{{ github.actor }}']) {
    assert.throws(()=>parse(bad),Error,bad);
  }
});
test('25 inputs and 64 unique targets are accepted at the boundary', ()=>{
  assert.equal(parse(series(25).join('\n')).length,25);
  assert.throws(()=>parse(series(26).join('\n')),/25/);
  assert.equal(parse('Bulk = '+series(64).join(','))[0].targets.length,64);
  assert.throws(()=>parse('Bulk = '+series(65).join(',')),/64/);
});
test('the exported workflow is identical in both languages', ()=>{
  for(const [spec] of Object.values(samples)) if(spec) {
    const yaml=workflow(parse(spec));
    assert.equal(workflow(parseSpec(spec,de)), yaml);
    assert.ok(yaml.includes('permissions: {}'));
    assert.doesNotMatch(yaml,/uses:|secrets\.|default: true/);
  }
});
test('large overlapping names stay within the step length limit', ()=>{
  const targets=series(64).map(x=>x.padEnd(60,'a'));
  const spec=series(25).map(x=>x.padEnd(60,'b')+' = '+targets.join(',')).join('\n');
  const output=workflow(parse(spec));
  assert.ok(output.includes('names = ['));
  assert.ok(output.split('        run: |\n')[1].split('\n  preview:')[0].length<21000);
});
