const FLAG_ENABLED = import.meta.env.VITE_FEATURE_CADERNO_LEVADAS === 'true';
const STORAGE_KEY = 'hg.caderno-levadas.v1';
const $ = (id) => document.getElementById(id);
const app = $('app');
const disabled = $('disabled');
if (!FLAG_ENABLED) {
  disabled.hidden = false;
} else {
  app.hidden = false;
  const meters = {'12/8':{steps:12,group:3},'6/8':{steps:6,group:3},'4/4':{steps:8,group:2},'2/4':{steps:4,group:2},'3/4':{steps:6,group:2}};
  let cells = Array.from({length:12},()=>({hit:true,accent:false}));
  let records = readRecords();
  let editingId = null;
  function readRecords(){try{const data=JSON.parse(localStorage.getItem(STORAGE_KEY)||'[]');return Array.isArray(data)?data:[]}catch{return[]}}
  function persist(){localStorage.setItem(STORAGE_KEY,JSON.stringify(records))}
  function meterInfo(){return meters[$('meter').value]||meters['12/8']}
  function resetCells(){cells=Array.from({length:meterInfo().steps},()=>({hit:true,accent:false}));renderGrid()}
  function renderGrid(){
    const {steps,group}=meterInfo();$('rhythm-grid').style.setProperty('--steps',steps);
    $('step-count').textContent=steps+' subdivisões';
    $('rhythm-grid').innerHTML=cells.map((cell,i)=>{const end=(i+1)%group===0&&i!==steps-1;return '<div class="rhythm-cell '+(end?'group-end':'')+'"><button class="accent-toggle '+(cell.accent?'active':'')+'" data-accent="'+i+'" aria-label="Alternar acento no tempo '+(i+1)+'" aria-pressed="'+cell.accent+'">▲</button><button class="note-toggle '+(!cell.hit?'rest':'')+' '+(cell.accent?'accented':'')+'" data-hit="'+i+'" aria-label="Tempo '+(i+1)+': '+(cell.hit?'som':'pausa')+'" title="Alternar som e pausa"></button><span class="cell-index">'+(i+1)+'</span></div>'}).join('');
    $('rhythm-grid').querySelectorAll('[data-hit]').forEach(b=>b.addEventListener('click',()=>{const i=Number(b.dataset.hit);cells[i].hit=!cells[i].hit;if(!cells[i].hit)cells[i].accent=false;renderGrid()}));
    $('rhythm-grid').querySelectorAll('[data-accent]').forEach(b=>b.addEventListener('click',()=>{const i=Number(b.dataset.accent);if(cells[i].hit)cells[i].accent=!cells[i].accent;renderGrid()}));
  }
  function patternText(pattern){return pattern.map(c=>c.hit?(c.accent?'X':'●'):'–').join(' ')}
  function escapeHtml(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
  function renderList(){
    $('saved-count').textContent=records.length+' salvas';
    if(!records.length){$('saved-list').innerHTML='<div class="empty">Ainda não há levadas salvas. Monte a primeira acima.</div>';return}
    $('saved-list').innerHTML=records.slice().sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)).map(r=>'<article class="saved-item"><div><h3>'+escapeHtml(r.name)+'</h3><div class="saved-meta">'+escapeHtml(r.instrument||'Naipe não informado')+' · '+escapeHtml(r.family||'Sem família')+' · '+escapeHtml(r.meter)+(r.bpm?' · '+r.bpm+' BPM':'')+'</div><div class="saved-preview">'+patternText(r.pattern)+'</div></div><div class="saved-controls"><button class="mini" data-edit="'+r.id+'">Editar</button><button class="mini" data-delete="'+r.id+'">Excluir</button></div></article>').join('');
    $('saved-list').querySelectorAll('[data-edit]').forEach(b=>b.addEventListener('click',()=>loadRecord(b.dataset.edit)));
    $('saved-list').querySelectorAll('[data-delete]').forEach(b=>b.addEventListener('click',()=>deleteRecord(b.dataset.delete)));
  }
  function loadRecord(id){
    const r=records.find(x=>x.id===id);if(!r)return;
    editingId=id;$('name').value=r.name;$('instrument').value=r.instrument||'';$('family').value=r.family||'';$('meter').value=r.meter;$('bpm').value=r.bpm||'';$('notes').value=r.notes||'';cells=r.pattern.map(c=>({...c}));renderGrid();$('save').textContent='Atualizar levada';window.scrollTo({top:0,behavior:'smooth'});$('feedback').textContent='Editando: '+r.name;
  }
  function deleteRecord(id){const r=records.find(x=>x.id===id);if(!r||!confirm('Excluir a levada “'+r.name+'”?'))return;records=records.filter(x=>x.id!==id);persist();renderList();if(editingId===id)clearEditor()}
  function clearEditor(){editingId=null;$('name').value='';$('instrument').value='';$('family').value='';$('bpm').value='';$('notes').value='';$('meter').value='12/8';$('save').textContent='Salvar levada';$('feedback').textContent='';resetCells()}
  $('meter').addEventListener('change',resetCells);
  $('clear').addEventListener('click',()=>{cells=cells.map(()=>({hit:false,accent:false}));renderGrid()});
  $('save').addEventListener('click',()=>{
    const name=$('name').value.trim();if(!name){$('feedback').textContent='Dê um nome para a levada antes de salvar.';return}
    const now=new Date().toISOString();const old=records.find(r=>r.id===editingId);
    const record={id:editingId||crypto.randomUUID(),name,instrument:$('instrument').value.trim(),family:$('family').value.trim(),meter:$('meter').value,bpm:$('bpm').value?Number($('bpm').value):null,notes:$('notes').value.trim(),unit:'eighth',pattern:cells.map(c=>({...c})),createdAt:old?.createdAt||now,updatedAt:now};
    if(old)records=records.map(r=>r.id===editingId?record:r);else records.push(record);
    persist();renderList();$('feedback').textContent='Levada salva neste dispositivo.';editingId=null;$('save').textContent='Salvar levada';
  });
  $('export').addEventListener('click',()=>{
    const payload={format:'hormonios-da-garoa.caderno-levadas',schemaVersion:1,exportedAt:new Date().toISOString(),records};
    const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='caderno-levadas-'+new Date().toISOString().slice(0,10)+'.json';a.click();URL.revokeObjectURL(url);
  });
  $('import').addEventListener('change',async e=>{
    const file=e.target.files?.[0];if(!file)return;
    try{const data=JSON.parse(await file.text());if(data.format!=='hormonios-da-garoa.caderno-levadas'||data.schemaVersion!==1||!Array.isArray(data.records))throw new Error('Formato de arquivo não reconhecido.');
      const valid=data.records.filter(r=>r&&typeof r.name==='string'&&meters[r.meter]&&Array.isArray(r.pattern)&&r.pattern.length===meters[r.meter].steps&&r.pattern.every(c=>typeof c.hit==='boolean'&&typeof c.accent==='boolean'));
      if(valid.length!==data.records.length)throw new Error('O arquivo contém registros inválidos.');
      const merged=new Map(records.map(r=>[r.id,r]));valid.forEach(r=>merged.set(r.id,r));records=[...merged.values()];persist();renderList();$('feedback').textContent=valid.length+' levada(s) importada(s).';
    }catch(err){$('feedback').textContent=err.message||'Não foi possível importar o arquivo.'}finally{e.target.value=''}
  });
  renderGrid();renderList();
}
