// Build with a stock Node installation. The public file also works from file://.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { samples, parseSpec, workflow } from './src/generator.mjs';
const file = path => new URL('./'+path, import.meta.url);
const read = path => readFileSync(file(path),'utf8').replace(/\r\n/g,'\n');
const check = process.argv.includes('--check');
function emit(path,data) {
  if(check) {
    if(read(path)!==data) throw Error(path+' is stale. Run node build.mjs');
  } else {
    mkdirSync(new URL('.',file(path)),{recursive:true});
    writeFileSync(file(path),data);
  }
}
const translations=JSON.parse(read('src/copy.json'));
const core=read('src/generator.mjs').replace(/^export /gm,'');
const script=["'use strict';", 'const messages = '+JSON.stringify(translations).replaceAll('<','\\u003c')+';', core,read('src/ui.js')].join('\n');
if(/<\/script/i.test(script)) throw Error('Unexpected script boundary');
const attr=new Set(['lang','description','pageTitle','otherLang','examples','optionLabel','noJS']);
const escapeHTML=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const html=read('src/page.html').replace(/@@(\w+)@@/g, (_,key)=>{
  if(key==='script') return script;
  if(key==='style') return read('src/style.css');
  for(const lang of Object.values(translations)) if(!Object.hasOwn(lang,key)) throw Error('Missing translation: '+key);
  const text=escapeHTML(translations.en[key]);
  return attr.has(key) ? text : '<span data-copy="'+key+'">'+text+'</span>';
});
emit('docs/index.html',html);
for (const [id,[spec]] of Object.entries(samples)) {
  if(!spec) continue;
  const yaml=workflow(parseSpec(spec,translations.en));
  emit('examples/'+id+'.yml',yaml);
  if(id==='services') emit('.github/workflows/preview.yml',yaml);
}
console.log(check?'Generated files are current.':'Wrote the offline page, examples and manual workflow.');
