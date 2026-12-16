const FLAG_ENABLED = import.meta.env.VITE_FEATURE_CADERNO_LEVADAS === 'true';
const STORAGE_KEY='hg.caderno-levadas.v5', OLD_STORAGE_KEY='hg.caderno-levadas.v4', FORMAT='hormonios-da-garoa.caderno-levadas', SCHEMA_VERSION=5;
const $=id=>document.getElementById(id), app=$('app'),disabled=$('disabled');
if(!FLAG_ENABLED)disabled.hidden=false;
else{
 app.hidden=false;
 const meters={
  '12/8':{steps:12,group:3,labels:['1','+','a','2','+','a','3','+','a','4','+','a']},
  '6/8':{steps:6,group:3,labels:['1','+','a','2','+','a']},
  '4/4':{steps:8,group:2,labels:['1','e','2','e','3','e','4','e']},
  '2/4':{steps:4,group:2,labels:['1','e','2','e']},
  '3/4':{steps:6,group:2,labels:['1','e','2','e','3','e']}
 };
 const makeCells=n=>Array.from({length:n},()=>({right:'',left:''}));
 const fromLegacy=r=>({...r,bars:r.bars||1,notation:'two-hand-accent-grid',pattern:(r.pattern||[]).map(c=>({right:c.right===true?'D':typeof c.right==='string'?c.right:'',left:c.left===true?'E':typeof c.left==='string'?c.left:''}))});
 const totalSteps=()=>meters[$('meter').value].steps*Number($('bars').value||1);
 let cells=makeCells(24),editingId=null,audio=null,timer=null,nextTime=0,playIndex=0;
 let records=(()=>{
  try{
   let v=JSON.parse(localStorage.getItem(STORAGE_KEY)||'null');if(Array.isArray(v))return v;
   v=JSON.parse(localStorage.getItem(OLD_STORAGE_KEY)||'null');
   if(!Array.isArray(v))v=JSON.parse(localStorage.getItem('hg.caderno-levadas.v3')||'null');
   if(!Array.isArray(v))v=JSON.parse(localStorage.getItem('hg.caderno-levadas.v2')||'[]');
   if(Array.isArray(v)&&v.length){const migrated=v.map(fromLegacy);localStorage.setItem(STORAGE_KEY,JSON.stringify(migrated));return migrated}
   return [];
  }catch{return []}
 })();
 const persist=()=>localStorage.setItem(STORAGE_KEY,JSON.stringify(records));
 const info=()=>meters[$('meter').value]||meters['12/8'];
 const bpm=()=>Math.max(30,Math.min(240,Number($('bpm').value)||100));
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function resizeCells(n){const next=makeCells(n);cells.slice(0,n).forEach((c,i)=>next[i]=c);cells=next}
 function renderGrid(){
  const {steps,group,labels}=info(),bars=Number($('bars').value||1);
  $('step-count').textContent=bars+' compasso(s) · '+steps*bars+' subdivisões';
  const heads=Array.from({length:bars},(_,bar)=>labels.map((v,i)=>'<th class="beat-label '+((i+1)%group===0&&i!==steps-1?'group-end ':'')+(i===0?'bar-start':'')+'">'+(bar*steps+i===0?v:v)+'</th>').join('')).join('');
  const head='<thead><tr><th class="meter-cell">'+$('meter').value+'</th>'+heads+'</tr></thead>';
  const row=(hand,label)=>'<tr><th class="hand-label '+hand+'">'+label+'</th>'+cells.map((c,i)=>{
   const local=i%steps,cls=((local+1)%group===0&&local!==steps-1?'group-end ':'')+(local===0?'bar-start ':'');
   const value=c[hand];
   return '<td class="'+cls+'" data-cell="'+i+'">'+(value
    ?'<div class="hit-editor"><input class="accent-input '+hand+'" data-hand="'+hand+'" data-step="'+i+'" maxlength="12" value="'+esc(value)+'" aria-label="Acento '+label.toLowerCase()+', subdivisão '+(local+1)+'"><button type="button" class="remove-hit" data-remove-hand="'+hand+'" data-step="'+i+'" aria-label="Apagar golpe">×</button></div>'
    :'<button type="button" class="add-hit '+hand+'" data-add-hand="'+hand+'" data-step="'+i+'" aria-label="Adicionar golpe, '+label.toLowerCase()+', subdivisão '+(local+1)+'">+</button>')+'</td>';
  }).join('')+'</tr>';
  $('rhythm-grid').innerHTML=head+'<tbody>'+row('right','Direita')+row('left','Esquerda')+'</tbody>';
  $('rhythm-grid').querySelectorAll('[data-add-hand]').forEach(b=>b.addEventListener('click',()=>{const h=b.dataset.addHand,i=+b.dataset.step;cells[i][h]=h==='right'?'D':'E';renderGrid();const input=$('rhythm-grid').querySelector('[data-hand="'+h+'"][data-step="'+i+'"]');input?.focus();input?.select()}));
  $('rhythm-grid').querySelectorAll('[data-remove-hand]').forEach(b=>b.addEventListener('click',()=>{cells[+b.dataset.step][b.dataset.removeHand]='';renderGrid()}));
  $('rhythm-grid').querySelectorAll('.accent-input').forEach(input=>input.addEventListener('input',()=>{cells[+input.dataset.step][input.dataset.hand]=input.value}));
 }
 function score(pattern){return ['right','left'].map((h,i)=>'<div class="mini-score"><b>'+(i?'E':'D')+'</b>'+pattern.map((c,j)=>'<span class="'+(c[h]?'has-hit':'')+'">'+(c[h]?esc(c[h]):'·')+'</span>').join('')+'</div>').join('')}
 function renderList(){
  $('saved-count').textContent=records.length+' salvas';
  if(!records.length){$('saved-list').innerHTML='<div class="empty">Ainda não há levadas salvas. Monte a primeira acima.</div>';return}
  $('saved-list').innerHTML=records.slice().sort((a,b)=>(b.updatedAt||'').localeCompare(a.updatedAt||'')).map(r=>'<article class="saved-item"><div><h3>'+esc(r.name)+'</h3><div class="saved-meta">'+esc(r.instrument||'Instrumento não informado')+' · '+esc(r.family||'Ritmo não informado')+' · '+esc(r.meter)+' · '+(r.bars||1)+' compasso(s)'+(r.bpm?' · '+r.bpm+' BPM':'')+'</div><div class="saved-preview">'+score(r.pattern)+'</div></div><div class="saved-controls"><button class="mini" data-edit="'+r.id+'">Editar</button><button class="mini" data-delete="'+r.id+'">Excluir</button></div></article>').join('');
  $('saved-list').querySelectorAll('[data-edit]').forEach(b=>b.addEventListener('click',()=>load(b.dataset.edit)));
  $('saved-list').querySelectorAll('[data-delete]').forEach(b=>b.addEventListener('click',()=>remove(b.dataset.delete)));
 }
 function load(id){
  const r=records.find(x=>x.id===id);if(!r)return;stop();
  editingId=id;$('name').value=r.name;$('instrument').value=r.instrument||'';$('family').value=r.family||'';$('meter').value=r.meter;$('bars').value=String(r.bars||1);$('bpm').value=r.bpm||100;$('sound').value=r.sound||'click';$('notes').value=r.notes||'';
  const legacy=fromLegacy(r),n=totalSteps();cells=makeCells(n);legacy.pattern.slice(0,n).forEach((c,i)=>cells[i]={right:c.right||'',left:c.left||''});
  renderGrid();$('save').textContent='Atualizar levada';$('feedback').textContent='Editando: '+r.name;window.scrollTo({top:0,behavior:'smooth'});
 }
 function clearEditor(){stop();editingId=null;$('name').value='';$('instrument').value='';$('family').value='';$('meter').value='12/8';$('bars').value='2';$('bpm').value=100;$('sound').value='click';$('notes').value='';$('save').textContent='Salvar levada';$('feedback').textContent='';resizeCells(totalSteps());renderGrid()}
 function remove(id){const r=records.find(x=>x.id===id);if(!r||!confirm('Excluir a levada “'+r.name+'”?'))return;records=records.filter(x=>x.id!==id);persist();renderList();if(editingId===id)clearEditor()}
 function tick(time,strong,kind=$('sound').value){
  const master=audio.createGain();master.gain.setValueAtTime(strong?0.72:0.42,time);master.connect(audio.destination);
  const tone=(frequency,type,duration,level,detune=0)=>{
   const osc=audio.createOscillator(),gain=audio.createGain();osc.type=type;osc.frequency.setValueAtTime(frequency,time);osc.detune.setValueAtTime(detune,time);gain.gain.setValueAtTime(0.0001,time);gain.gain.exponentialRampToValueAtTime(level,time+0.004);gain.gain.exponentialRampToValueAtTime(0.0001,time+duration);osc.connect(gain);gain.connect(master);osc.start(time);osc.stop(time+duration+0.01);
  };
  if(kind==='agogo'){tone(strong?1046:784,'sine',0.19,0.8);tone(strong?1568:1175,'sine',0.14,0.28,5)}
  else if(kind==='alfaia'){tone(strong?82:108,'sine',strong?0.22:0.13,1);tone(strong?164:216,'triangle',0.075,0.22)}
  else if(kind==='timbal'){tone(strong?230:310,'triangle',0.13,0.8);tone(strong?460:620,'sine',0.07,0.28)}
  else if(kind==='tamborim'){tone(strong?1480:1120,'sine',0.075,0.9);tone(strong?2200:1760,'triangle',0.035,0.18)}
  else tone(strong?1450:950,'sine',0.055,0.7);
  setTimeout(()=>master.disconnect(),350);
 }
 function schedule(){
  const {group}=info(),bpmValue=bpm(),subdivision=60/bpmValue/group,steps=totalSteps();
  while(nextTime<audio.currentTime+0.12){
   const local=playIndex%info().steps,barStep=playIndex%steps;
   tick(nextTime,local%group===0);
   const at=barStep;
   setTimeout(()=>{if(timer!==null){$('rhythm-grid').querySelectorAll('.playing-step').forEach(el=>el.classList.remove('playing-step'));$('rhythm-grid').querySelectorAll('[data-cell="'+at+'"]').forEach(el=>el.classList.add('playing-step'))}},Math.max(0,(nextTime-audio.currentTime)*1000));
   nextTime+=subdivision;playIndex=(playIndex+1)%steps;
  }
 }
 async function play(){
  const tempo=Number($('bpm').value);if(!Number.isFinite(tempo)||tempo<30||tempo>240){$('feedback').textContent='Informe um andamento entre 30 e 240 BPM para tocar.';return}
  try{
   const AudioContextClass=window.AudioContext||window.webkitAudioContext;
   if(!AudioContextClass)throw new Error('Este navegador não oferece suporte ao áudio Web.');
   if(!audio||audio.state==='closed')audio=new AudioContextClass();
   await audio.resume();
   if(audio.state!=='running')throw new Error('O navegador manteve o áudio bloqueado. Toque novamente em Tocar e confira se o celular não está no silencioso.');
   // Primeiro som imediato: confirma que o áudio foi liberado pelo toque do usuário.
   tick(audio.currentTime+0.025,true);
   playIndex=0;nextTime=audio.currentTime+0.16;timer=setInterval(schedule,25);
   $('play').textContent='■ Parar';$('play-status').textContent='Áudio ativo · '+bpm()+' BPM · '+$('sound').selectedOptions[0].text;
   $('feedback').textContent='';
  }catch(error){stop();$('play-status').textContent='Não foi possível iniciar o áudio';$('feedback').textContent=error.message||'Falha ao iniciar o áudio.'}
 }
 function stop(){if(timer!==null){clearInterval(timer);timer=null}if($('play'))$('play').textContent='▶ Tocar';if($('play-status'))$('play-status').textContent='Pronto para tocar · '+bpm()+' BPM';$('rhythm-grid')?.querySelectorAll('.playing-step').forEach(el=>el.classList.remove('playing-step'))}
 $('play').addEventListener('click',()=>timer===null?play():stop());
 $('meter').addEventListener('change',()=>{stop();resizeCells(totalSteps());renderGrid()});
 $('sound').addEventListener('change',()=>{if(timer!==null){stop();play()}else $('play-status').textContent='Som selecionado · '+$('sound').selectedOptions[0].text});
 $('bars').addEventListener('change',()=>{stop();resizeCells(totalSteps());renderGrid()});
 $('bpm').addEventListener('change',()=>{if(timer!==null){stop();play()}else $('play-status').textContent='Pronto para tocar · '+bpm()+' BPM'});
 $('clear').addEventListener('click',()=>{stop();cells=makeCells(totalSteps());renderGrid()});
 $('save').addEventListener('click',()=>{
  const name=$('name').value.trim();if(!name){$('feedback').textContent='Dê um nome para a levada antes de salvar.';return}
  const tempo=bpm(),now=new Date().toISOString(),old=records.find(r=>r.id===editingId);
  const record={id:editingId||crypto.randomUUID(),name,instrument:$('instrument').value.trim(),family:$('family').value.trim(),meter:$('meter').value,bars:+$('bars').value,bpm:tempo,sound:$('sound').value,notes:$('notes').value.trim(),unit:'eighth',notation:'two-hand-accent-grid',pattern:cells.map(c=>({right:c.right.trim(),left:c.left.trim()})),createdAt:old?.createdAt||now,updatedAt:now};
  records=old?records.map(r=>r.id===editingId?record:r):[...records,record];persist();renderList();$('feedback').textContent='Levada salva neste dispositivo.';editingId=null;$('save').textContent='Salvar levada';
 });
 $('export').addEventListener('click',()=>{const data={format:FORMAT,schemaVersion:SCHEMA_VERSION,notation:'two-hand-accent-grid',exportedAt:new Date().toISOString(),records};const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='caderno-levadas-v5-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
 $('import').addEventListener('change',async e=>{
  const file=e.target.files?.[0];if(!file)return;
  try{
   const d=JSON.parse(await file.text());if(d.format!==FORMAT||!Array.isArray(d.records)||![2,3,4,5].includes(d.schemaVersion))throw Error('Formato não reconhecido. Use um JSON exportado pelo Caderno de Levadas.');
   const incoming=d.records.map(fromLegacy),valid=incoming.filter(r=>{const bars=Number(r.bars||1);return r&&typeof r.id==='string'&&typeof r.name==='string'&&meters[r.meter]&&Number.isInteger(bars)&&bars>=1&&bars<=4&&Array.isArray(r.pattern)&&r.pattern.length===meters[r.meter].steps*bars&&r.pattern.every(c=>typeof c.right==='string'&&typeof c.left==='string')});
   if(valid.length!==incoming.length)throw Error('O arquivo contém registros inválidos.');const merged=new Map(records.map(r=>[r.id,r]));valid.forEach(r=>merged.set(r.id,r));records=[...merged.values()];persist();renderList();$('feedback').textContent=valid.length+' levada(s) importada(s).';
  }catch(err){$('feedback').textContent=err.message||'Não foi possível importar.'}finally{e.target.value=''}
 });
 window.addEventListener('pagehide',stop);renderGrid();renderList();
}