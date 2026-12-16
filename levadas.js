const FLAG_ENABLED = import.meta.env.VITE_FEATURE_CADERNO_LEVADAS === 'true';
const STORAGE_KEY = 'hg.caderno-levadas.v3';
const OLD_STORAGE_KEY = 'hg.caderno-levadas.v2';
const FORMAT = 'hormonios-da-garoa.caderno-levadas';
const SCHEMA_VERSION = 3;
const $ = id => document.getElementById(id);
const app=$('app'),disabled=$('disabled');
if(!FLAG_ENABLED) disabled.hidden=false;
else {
 app.hidden=false;
 const meters={
  '12/8':{steps:12,group:3,labels:['1','+','a','2','+','a','3','+','a','4','+','a']},
  '6/8':{steps:6,group:3,labels:['1','+','a','2','+','a']},
  '4/4':{steps:8,group:2,labels:['1','e','2','e','3','e','4','e']},
  '2/4':{steps:4,group:2,labels:['1','e','2','e']},
  '3/4':{steps:6,group:2,labels:['1','e','2','e','3','e']}
 };
 const makeCells=n=>Array.from({length:n},()=>({right:'',left:''}));
 const fromLegacy=r=>({...r,notation:'two-hand-accent-grid',pattern:(r.pattern||[]).map(c=>({right:c.right===true?'D':typeof c.right==='string'?c.right:'',left:c.left===true?'E':typeof c.left==='string'?c.left:''}))});
 let cells=makeCells(12),editingId=null;
 let records=(()=>{
  try{
   const current=JSON.parse(localStorage.getItem(STORAGE_KEY)||'null');
   if(Array.isArray(current))return current;
   const old=JSON.parse(localStorage.getItem(OLD_STORAGE_KEY)||'[]');
   if(Array.isArray(old)&&old.length){const migrated=old.map(fromLegacy);localStorage.setItem(STORAGE_KEY,JSON.stringify(migrated));return migrated}
   return [];
  }catch{return []}
 })();
 const persist=()=>localStorage.setItem(STORAGE_KEY,JSON.stringify(records));
 const info=()=>meters[$('meter').value]||meters['12/8'];
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function renderGrid(){
  const {steps,group,labels}=info();$('step-count').textContent=steps+' subdivisões';
  const head='<thead><tr><th class="meter-cell">'+$('meter').value+'</th>'+labels.map((v,i)=>'<th class="beat-label '+((i+1)%group===0&&i!==steps-1?'group-end':'')+'">'+v+'</th>').join('')+'</tr></thead>';
  const row=(hand,label)=>'<tr><th class="hand-label '+hand+'">'+label+'</th>'+cells.map((c,i)=>{
   const value=c[hand],cls=(i+1)%group===0&&i!==steps-1?'group-end':'';
   return '<td class="'+cls+'">'+(value
    ?'<div class="hit-editor"><input class="accent-input '+hand+'" data-hand="'+hand+'" data-step="'+i+'" maxlength="12" value="'+esc(value)+'" aria-label="Nome do acento, '+label.toLowerCase()+', subdivisão '+(i+1)+'"><button type="button" class="remove-hit" data-remove-hand="'+hand+'" data-step="'+i+'" aria-label="Apagar golpe">×</button></div>'
    :'<button type="button" class="add-hit '+hand+'" data-add-hand="'+hand+'" data-step="'+i+'" aria-label="Adicionar golpe, '+label.toLowerCase()+', subdivisão '+(i+1)+'">+</button>')+'</td>';
  }).join('')+'</tr>';
  $('rhythm-grid').innerHTML=head+'<tbody>'+row('right','Direita')+row('left','Esquerda')+'</tbody>';
  $('rhythm-grid').querySelectorAll('[data-add-hand]').forEach(b=>b.addEventListener('click',()=>{const h=b.dataset.addHand,i=Number(b.dataset.step);cells[i][h]=h==='right'?'D':'E';renderGrid();const input=$('rhythm-grid').querySelector('[data-hand="'+h+'"][data-step="'+i+'"]');input?.focus();input?.select()}));
  $('rhythm-grid').querySelectorAll('[data-remove-hand]').forEach(b=>b.addEventListener('click',()=>{cells[Number(b.dataset.step)][b.dataset.removeHand]='';renderGrid()}));
  $('rhythm-grid').querySelectorAll('.accent-input').forEach(input=>input.addEventListener('input',()=>{cells[Number(input.dataset.step)][input.dataset.hand]=input.value}));
 }
 function score(pattern){
  return ['right','left'].map((h,i)=>'<div class="mini-score"><b>'+(i?'E':'D')+'</b>'+pattern.map(c=>'<span class="'+(c[h]?'has-hit':'')+'">'+(c[h]?esc(c[h]):'·')+'</span>').join('')+'</div>').join('');
 }
 function renderList(){
  $('saved-count').textContent=records.length+' salvas';
  if(!records.length){$('saved-list').innerHTML='<div class="empty">Ainda não há levadas salvas. Monte a primeira acima.</div>';return}
  $('saved-list').innerHTML=records.slice().sort((a,b)=>(b.updatedAt||'').localeCompare(a.updatedAt||'')).map(r=>'<article class="saved-item"><div><h3>'+esc(r.name)+'</h3><div class="saved-meta">'+esc(r.instrument||'Instrumento não informado')+' · '+esc(r.family||'Ritmo não informado')+' · '+esc(r.meter)+(r.bpm?' · '+r.bpm+' BPM':'')+'</div><div class="saved-preview">'+score(r.pattern)+'</div></div><div class="saved-controls"><button class="mini" data-edit="'+r.id+'">Editar</button><button class="mini" data-delete="'+r.id+'">Excluir</button></div></article>').join('');
  $('saved-list').querySelectorAll('[data-edit]').forEach(b=>b.addEventListener('click',()=>load(b.dataset.edit)));
  $('saved-list').querySelectorAll('[data-delete]').forEach(b=>b.addEventListener('click',()=>remove(b.dataset.delete)));
 }
 function load(id){
  const r=records.find(x=>x.id===id);if(!r)return;
  editingId=id;$('name').value=r.name;$('instrument').value=r.instrument||'';$('family').value=r.family||'';$('meter').value=r.meter;$('bpm').value=r.bpm||'';$('notes').value=r.notes||'';
  cells=fromLegacy(r).pattern.map(c=>({right:c.right||'',left:c.left||''}));renderGrid();$('save').textContent='Atualizar levada';$('feedback').textContent='Editando: '+r.name;window.scrollTo({top:0,behavior:'smooth'});
 }
 function clearEditor(){editingId=null;$('name').value='';$('instrument').value='';$('family').value='';$('bpm').value='';$('notes').value='';$('meter').value='12/8';$('save').textContent='Salvar levada';$('feedback').textContent='';cells=makeCells(12);renderGrid()}
 function remove(id){const r=records.find(x=>x.id===id);if(!r||!confirm('Excluir a levada “'+r.name+'”?'))return;records=records.filter(x=>x.id!==id);persist();renderList();if(editingId===id)clearEditor()}
 $('meter').addEventListener('change',()=>{cells=makeCells(info().steps);renderGrid()});
 $('clear').addEventListener('click',()=>{cells=makeCells(info().steps);renderGrid()});
 $('save').addEventListener('click',()=>{
  const name=$('name').value.trim();if(!name){$('feedback').textContent='Dê um nome para a levada antes de salvar.';return}
  const bpm=$('bpm').value?Number($('bpm').value):null;if(bpm!==null&&(!Number.isFinite(bpm)||bpm<30||bpm>240)){$('feedback').textContent='Informe um andamento entre 30 e 240 BPM.';return}
  const now=new Date().toISOString(),old=records.find(r=>r.id===editingId);
  const record={id:editingId||crypto.randomUUID(),name,instrument:$('instrument').value.trim(),family:$('family').value.trim(),meter:$('meter').value,bpm,notes:$('notes').value.trim(),unit:'eighth',notation:'two-hand-accent-grid',pattern:cells.map(c=>({right:c.right.trim(),left:c.left.trim()})),createdAt:old?.createdAt||now,updatedAt:now};
  records=old?records.map(r=>r.id===editingId?record:r):[...records,record];persist();renderList();$('feedback').textContent='Levada salva neste dispositivo.';editingId=null;$('save').textContent='Salvar levada';
 });
 $('export').addEventListener('click',()=>{
  const data={format:FORMAT,schemaVersion:SCHEMA_VERSION,notation:'two-hand-accent-grid',exportedAt:new Date().toISOString(),records};
  const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='caderno-levadas-v3-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 });
 $('import').addEventListener('change',async e=>{
  const file=e.target.files?.[0];if(!file)return;
  try{
   const d=JSON.parse(await file.text());
   if(d.format!==FORMAT||!Array.isArray(d.records)||![2,3].includes(d.schemaVersion))throw Error('Formato não reconhecido. Use um JSON exportado pelo Caderno de Levadas.');
   const incoming=d.records.map(fromLegacy);
   const valid=incoming.filter(r=>r&&typeof r.id==='string'&&typeof r.name==='string'&&meters[r.meter]&&Array.isArray(r.pattern)&&r.pattern.length===meters[r.meter].steps&&r.pattern.every(c=>typeof c.right==='string'&&typeof c.left==='string'));
   if(valid.length!==incoming.length)throw Error('O arquivo contém registros inválidos.');
   const merged=new Map(records.map(r=>[r.id,r]));valid.forEach(r=>merged.set(r.id,r));records=[...merged.values()];persist();renderList();$('feedback').textContent=valid.length+' levada(s) importada(s).';
  }catch(err){$('feedback').textContent=err.message||'Não foi possível importar.'}finally{e.target.value=''}
 });
 renderGrid();renderList();
}