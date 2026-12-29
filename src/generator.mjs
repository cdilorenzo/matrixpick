export const samples = {
  services: ['Webshop = api, web, payments\nMobile = api, ios, android\nworker\nnotifications\nsearch\nreporting', [0,1]],
  oshi: ['linux\nmacos\nwindows\nfreebsd\nopenbsd\nnetbsd\naix\nopenindiana', [1,5]],
  meteor: ['unit-tests\ntest-tools\nwindows-selftest\ntest-packages\ntest-ddp-transport\ne2e-tests\ne2e-accounts\ntype-coverage\ncheck-code-style\ncheck-syntax\nupstream-services', [9]],
  own: ['',[]]
};
export function parseSpec(raw, copy) {
  const groups = [], keys = new Set(), allTargets = new Set();
  for (const [index,line] of raw.split(/\r?\n/).entries()) {
    if(!line.trim()) continue;
    const invalid = message => { throw Error(copy.line + (index + 1) + ' · ' + message); };
    const pieces = line.split('=').map(s => s.trim());
    if(pieces.length > 2) invalid(copy.equals);
    const label = pieces[0];
    const targets = pieces.at(-1).split(',').map(s=>s.trim());
    if(pieces.length === 1 && targets.length > 1) invalid(copy.needName);
    if(!/^[A-Za-z0-9][A-Za-z0-9_. /-]{0,59}$/.test(label))
      invalid(copy.labelInvalid);
    const key = 'pick_' + label.toLowerCase().replace(/[^a-z0-9]+/g,'_');
    if(keys.has(key)) invalid(copy.collision);
    if(targets.some(t=>!/^[A-Za-z0-9][A-Za-z0-9_./-]{0,59}$/.test(t) || t.includes('..') || t.includes('//') || t.endsWith('/')))
      invalid(copy.badTarget);
    if(groups.length === 25) invalid(copy.tooManyInputs);
    targets.forEach(t=>allTargets.add(t));
    if(allTargets.size > 64) invalid(copy.tooManyTargets);
    groups.push({key,label,targets:[...new Set(targets)]});
    keys.add(key);
  }
  if (!groups.length) throw Error(copy.empty);
  return groups;
}
const expression = body => '$' + '{{ ' + body + ' }}';
export function workflow(groups) {
  const lines = [
    '# Generated with MatrixPick. Preview only. No deployment steps.',
    'name: MatrixPick preview',
    'on:',
    '  workflow_dispatch:',
    '    inputs:'
  ];
  for (const g of groups) lines.push(
    '      ' + g.key + ':',
    '        description: ' + JSON.stringify(g.label + (g.label===g.targets.join(',') ? '' : ' ('+g.targets.length+' '+ (g.targets.length===1?'target':'targets') +')')),
    '        type: boolean',
    '        required: false',
    '        default: false'
  );
  lines.push('','permissions: {}','','jobs:',
    '  plan:',
    '    runs-on: ubuntu-latest',
    '    outputs:',
    '      targets: ' + expression('steps.pick.outputs.targets'),
    '      csv: ' + expression('steps.pick.outputs.csv'),
    '    steps:',
    '      - id: pick',
    '        name: Resolve selected targets',
    '        shell: python',
    '        env:',
    '          PICKS: ' + expression('toJSON(inputs)'),
    '        run: |',
    '          import json, os');
  // Keep the usual short groups readable. Index the shared targets only when
  // literal repetition could bring the Python step near GitHub's 21k limit.
  const entries = groups.map(g => '              '+JSON.stringify(g.key)+': '+JSON.stringify(g.targets)+',');
  const compact = entries.join('\n').length > 18000;
  if (compact) {
    const targets = [...new Set(groups.flatMap(g => g.targets))];
    lines.push('          names = ' + JSON.stringify(targets), '          groups = {');
    for (const g of groups) {
      const ids = g.targets.map(t => targets.indexOf(t));
      lines.push('              '+JSON.stringify(g.key)+': '+JSON.stringify(ids)+',');
    }
  } else {
    lines.push('          groups = {', ...entries);
  }
  lines.push('          }',
    '          inputs = json.loads(os.environ["PICKS"])',
    compact ? '          selected = [names[target] for key, items in groups.items()'
            : '          selected = [target for key, items in groups.items()',
    '                      if inputs.get(key) is True for target in items]',
    '          targets = list(dict.fromkeys(selected))',
    '          if not targets:',
    '              raise SystemExit("Select at least one target.")',
    '          with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as out:',
    '              print("targets=" + json.dumps(targets), file=out)',
    '              print("csv=" + ",".join(targets), file=out)',
    '',
    '  preview:',
    '    needs: plan',
    '    runs-on: ubuntu-latest',
    '    strategy:',
    '      max-parallel: 4',
    '      matrix:',
    '        target: ' + expression('fromJSON(needs.plan.outputs.targets)'),
    '    steps:',
    '      - name: Show selected target',
    '        env:',
    '          TARGET: ' + expression('matrix.target'),
    '        shell: bash',
    '        run: |',
    '          printf "Selected target — %s\\n" "$TARGET"',
    '');
  return lines.join('\n');
}

export function resolveSelection(groups, selected) {
  const values = groups.filter(g => selected.has(g.key)).flatMap(g => g.targets);
  return [...new Set(values)];
}
