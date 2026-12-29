const $ = id => document.getElementById(id);
let copy;
function setLanguage(code) {
  copy=messages[code === 'de' ? 'de':'en'];
  document.documentElement.lang=copy.lang;
  document.title=copy.pageTitle;
  document.querySelector('meta[name=description]').content=copy.description;
  for (const el of document.querySelectorAll('[data-copy]')) el.textContent=copy[el.dataset.copy];
  $('switch').lang=copy.otherLang;
  $('switch').setAttribute('aria-label',copy.otherName);
  $('example').setAttribute('aria-label',copy.examples);
  $('options').setAttribute('aria-label',copy.optionLabel);
}
setLanguage(location.hash==='#de'||(!location.hash&&navigator.language.startsWith('de'))?'de':'en');
let draft='';
let active=[], generated='', csv='', timer;
function selection() {
  const selected = new Set(Array.from($('options').querySelectorAll('input:checked'),el=>el.value));
  const targets = resolveSelection(active,selected);
  csv=targets.join(',');
  $('summary').textContent = targets.length===1 ? copy.one : targets.length+copy.many;
  $('csv').textContent = csv || (active.length ? copy.noChoice : copy.invalidList);
  $('csv').className=csv?'':'error';
  $('copyCSV').disabled=!csv;
}
function render(checkIndices) {
  const checked = new Set(Array.from($('options').querySelectorAll('input:checked'),el=>el.value));
  $('options').replaceChildren();
  $('err').textContent='';
  try {
    active=parseSpec($('spec').value, copy);
    generated=workflow(active);
    active.forEach((g,i)=>{
      const label=document.createElement('label'), box=document.createElement('input'), name=document.createElement('span');
      label.className='opt';
      name.textContent=g.label;
      box.type='checkbox';box.value=g.key;box.checked=checkIndices?checkIndices.includes(i):checked.has(g.key);
      if(g.label!==g.targets.join(',')){
        const sub=document.createElement('small');sub.textContent=g.targets.join(', ');name.append(sub);
      }
      label.append(box,name);$('options').append(label);
    });
  } catch(e) {
    active=[];generated='';$('err').textContent=e.message;
  }
  $('spec').setAttribute('aria-invalid',String(!generated));
  $('counter').textContent=active.length+copy.inputs;
  const n=new Set(active.flatMap(g=>g.targets)).size;
  $('total').textContent=n+(n===1?copy.targetCount:copy.targetsCount);
  $('yaml').textContent=generated;
  for(const b of ['download','copy','all','none']) $(b).disabled=!generated;
  $('details').hidden=!generated;
  selection();
}
function loadSample(){
  const [spec,picks]=$('example').value==='own'?[draft,[]]:samples[$('example').value];
  $('spec').value=spec; $('details').open=false; render(picks);
  if(!spec) $('spec').focus();
}
function notice(msg){clearTimeout(timer);$('status').textContent=msg;timer=setTimeout(()=>$('status').textContent='',3100);}
async function copyText(value,isYaml) {
  if(!value) return;
  let ok=false;
  try { await navigator.clipboard.writeText(value);ok=true; } catch(err) {
    const aux=document.createElement('textarea');aux.value=value;aux.style.cssText='position:fixed;top:0;left:-9999px';document.body.append(aux);aux.select();
    try {ok=document.execCommand('copy');}catch(e){} finally{aux.remove();}
  }
  if(ok){notice(isYaml?copy.copiedYaml:copy.copiedCSV);return;}
  if(isYaml) $('details').open=true;
  const el=$(isYaml?'yaml':'csv'), r=document.createRange(), s=window.getSelection();
  r.selectNodeContents(el);s.removeAllRanges();s.addRange(r);el.scrollIntoView({block:'center'});
  notice(copy.manualCopy);
}
$('switch').onclick=()=>{
  const next=copy.otherLang;
  const url = new URL(location.href);
  url.hash=next;
  // Only the language changes. No project data is sent anywhere.
  try { history.replaceState(null, '', url.href); } catch { /* local preview may disallow history */ }
  setLanguage(next);
  render();
};
$('example').addEventListener('change',loadSample);
$('spec').addEventListener('input',()=>{ draft=$('spec').value; $('example').value='own'; render(); });
$('options').addEventListener('change',selection);
for (const mode of ['all','none']) $(mode).onclick=()=>{for(const box of $('options').querySelectorAll('input')) box.checked=mode==='all';selection();};
$('copy').onclick=()=>copyText(generated,true);
$('copyCSV').onclick=()=>copyText(csv,false);
$('download').onclick=()=>{
  if(!generated) return;
  const a=document.createElement('a');
  const url=URL.createObjectURL(new Blob([generated],{type:'text/yaml;charset=utf-8'}));
  a.href=url; a.download='matrixpick.yml'; document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),10000);
};
loadSample();
