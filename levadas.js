const FLAG_ENABLED = import.meta.env.VITE_FEATURE_CADERNO_LEVADAS === 'true';
const STORAGE_KEY = 'hg.caderno-levadas.v2';
const FORMAT = 'hormonios-da-garoa.caderno-levadas';
const SCHEMA_VERSION = 2;
const $ = (id) => document.getElementById(id);
const app = $('app'), disabled = $('disabled');
if (!FLAG_ENABLED) disabled.hidden = false;
else {
  app.hidden = false;
  const meters = {
    '12/8':{steps:12,group:3,labels:['1','+','a','2','+','a','3','+','a','4','+','a']},
    '6/8':{steps:6,group:3,labels:['1','+','a','2','+','a']},
    '4/4':{steps:8,group:2,labels:['1','+','2','+','3','+','4','+']},
    '2/4':{steps:4,group:2,labels:['1','+','2','+']},
    '3/4':{steps:6,group:2,labels:['1','+','2','+','3','+']}
  };
  const makeCells=n=>Array.from({length:n},()=>({right:false,left:false}));
  let cells=makeCells(12), editingId=null;
  let records=(()=>{try{const v=JSON.parse(localStorage.getItem(STORAGE_KEY)||'[]');return Array.isArray(v)?v:[]}catch{return[]}})();
  const persist=()=>localStorage.setItem(STORAGE_KEY,JSON.stringify(records));
  const info=()=>meters[$('meter').value]||meters['12/8'];
  function renderGrid(){
    const {steps,group,labels}=info();$('step-count').textContent=steps+' subdivisões';
    const head='<thead><tr><th class="meter-cell">'+$('meter').value+'</th>'+labels.map((v,i)=>'<th class="beat-label '+((i+1)%group===0&&i!==steps-1?'group-end':'')+'">'+v+'</th>').join('')+'</tr></thead>';
    const row=(hand,label)=>'<tr><th class="hand-label '+hand+'">'+label+'</th>'+cells.map((c,i)=>'<td class="'+((i+1)%group===0&&i!==steps-1?'group-end':'')+'"><button type="button" class="hand-mark '+(c[hand]?'marked':'')+'" data-hand="'+hand+'" data-step="'+i+'" aria-label="'+label+', subdivisão '+(i+1)+': '+(c[hand]?'marcada':'vazia')+'" aria-pressed="'+c[hand]+'">'+(c[hand]?hand==='right'?'R':'L':'')+'</button></td>').join('')+'</tr>';
    $('rhythm-grid').innerHTML=head+'<tbody>'+row('right','Right')+row('left','Left')+'</tbody>';
    $('rhythm-grid').querySelectorAll('[data-hand]').forEach(b=>b.addEventListener('click',()=>{const h=b.dataset.hand,i=Number(b.dataset.step);cells[i][h]=!cells[i][h];renderGrid()}));
  }
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function score(pattern){return ['right','left'].map((h,i)=>'<div class="mini-score"><span class="mini-row-label">'+(i?'L':'R')+'</span>'+pattern.map(c=>'<span>'+(c[h]?(i?'L':'R'):'·')+'</span>').join('')+'</div>').join('')}
  function renderList(){
    $('saved-count').textContent=records.length+' salvas';
    if(!records.length){$('saved-list').innerHTML='<div class="empty">Ainda não há levadas salvas. Monte a primeira acima.</div>';return}
    $('saved-list').innerHTML=records.slice().sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)).map(r=>'<article class="saved-item"><div><h3>'+esc(r.name)+'</h3><div class="saved-meta">'+esc(r.instrument||'Naipe não informado')+' · '+esc(r.family||'Sem família')+' · '+esc(r.meter)+(r.bpm?' · '+r.bpm+' BPM':'')+'</div><div class="saved-preview">'+score(r.pattern)+'</div></div><div class="saved-controls"><button class="mini" data-edit="'+r.id+'">Editar</button><button class="mini" data-delete="'+r.id+'">Excluir</button></div></article>').join('');
    $('saved-list').querySelectorAll('[data-edit]').forEach(b=>b.addEventListener('click',()=>load(b.dataset.edit)));
    $('saved-list').querySelectorAll('[data-delete]').forEach(b=>b.addEventListener('click',()=>remove(b.dataset.delete)));
  }
  function load(id){const r=records.find(x=>x.id===id);if(!r)return;editingId=id;$('name').value=r.name;$('instrument').value=r.instrument||'';$('family').value=r.family||'';$('meter').value=r.meter;$('bpm').value=r.bpm||'';$('notes').value=r.notes||'';cells=r.pattern.map(c=>({right:!!c.right,left:!!c.left}));renderGrid();$('save').textContent='Atualizar levada';$('feedback').textContent='Editando: '+r.name;window.scrollTo({top:0,behavior:'smooth'})}
  function clearEditor(){editingId=null;$('name').value='';$('instrument').value='';$('family').value='';$('bpm').value='';$('notes').value='';$('meter').value='12/8';$('save').textContent='Salvar levada';$('feedback').textContent='';cells=makeCells(12);renderGrid()}
  function remove(id){const r=records.find(x=>x.id===id);if(!r||!confirm('Excluir a levada “'+r.name+'”?'))return;records=records.filter(x=>x.id!==id);persist();renderList();if(editingId===id)clearEditor()}
  $('meter').addEventListener('change',()=>{cells=makeCells(info().steps);renderGrid()});
  $('clear').addEventListener('click',()=>{cells=makeCells(info().steps);renderGrid()});
  $('save').addEventListener('click',()=>{
    const name=$('name').value.trim();if(!name){$('feedback').textContent='Dê um nome para a levada antes de salvar.';return}
    const bpm=$('bpm').value?Number($('bpm').value):null;if(bpm!==null&&(!Number.isFinite(bpm)||bpm<30||bpm>240)){$('feedback').textContent='Informe um BPM entre 30 e 240.';return}
    const now=new Date().toISOString(),old=records.find(r=>r.id===editingId);
    const record={id:editingId||crypto.randomUUID(),name,instrument:$('instrument').value.trim(),family:$('family').value.trim(),meter:$('meter').value,bpm,notes:$('notes').value.trim(),unit:'eighth',notation:'two-hand-grid',pattern:cells.map(c=>({...c})),createdAt:old?.createdAt||now,updatedAt:now};
    records=old?records.map(r=>r.id===editingId?record:r):[...records,record];persist();renderList();$('feedback').textContent='Levada salva neste dispositivo.';editingId=null;$('save').textContent='Salvar levada';
  });
  $('export').addEventListener('click',()=>{const data={format:FORMAT,schemaVersion:SCHEMA_VERSION,notation:'two-hand-grid',exportedAt:new Date().toISOString(),records};const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='caderno-levadas-v2-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
  $('import').addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file)return;try{const d=JSON.parse(await file.text());if(d.format!==FORMAT||d.schemaVersion!==SCHEMA_VERSION||d.notation!=='two-hand-grid'||!Array.isArray(d.records))throw Error('Formato não reconhecido. Use um JSON exportado pelo Caderno de Levadas v2.');const valid=d.records.filter(r=>r&&typeof r.id==='string'&&typeof r.name==='string'&&meters[r.meter]&&Array.isArray(r.pattern)&&r.pattern.length===meters[r.meter].steps&&r.pattern.every(c=>typeof c.right==='boolean'&&typeof c.left==='boolean'));if(valid.length!==d.records.length)throw Error('O arquivo contém registros inválidos.');const merged=new Map(records.map(r=>[r.id,r]));valid.forEach(r=>merged.set(r.id,r));records=[...merged.values()];persist();renderList();$('feedback').textContent=valid.length+' levada(s) importada(s).'}catch(err){$('feedback').textContent=err.message||'Não foi possível importar.'}finally{e.target.value=''}});
  renderGrid();renderList();
}
