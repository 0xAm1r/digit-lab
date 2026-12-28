'use strict';
const M=DigitModel,$=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
const el=(tag,cls,text)=>{const a=document.createElement(tag);if(cls)a.className=cls;if(text!=null)a.textContent=text;return a};
const icons={code:'M7 6l-6 6 6 6M17 6l6 6-6 6M14 3l-4 18',reset:'M4 10a8 8 0 1 1 1 7M4 4v6h6',undo:'M8 5l-5 5 5 5M3 10h11a6 6 0 0 1 6 6v3',trash:'M3 6h18M5 6l1 15h12l1-15M9 6V3h6v3M10 10v7m4-7v7',pen:'M4 15L16 3l5 5-12 12-6 1zM14 5l5 5',copy:'M9 9h12v12H9zM5 15H3V3h12v2',left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',arrow:'M3 12h18m-6-6 6 6-6 6',shuffle:'M3 6h2c6 0 8 12 14 12h2m-3-3 3 3-3 3M3 18h2c2 0 3-1 5-4m4-5c2-3 3-3 7-3m-3-3 3 3-3 3',close:'M5 5l14 14m0-14L5 19'};
for(const host of all('i[data-icon]')){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  const path=document.createElementNS(svg.namespaceURI,'path');
  for(const [k,v] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.7','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(k,v);
  path.setAttribute('d',icons[host.dataset.icon]);svg.append(path);host.replaceWith(svg);
}
const fmt=n=>n.toLocaleString('en-US'), pct=n=>(n/100).toFixed(2)+'%', code=c=>c===' '?'␣':c;
const digitSet=Array.from({length:10},(_,i)=>i);
const presets=Object.keys(M.keys), models=Object.fromEntries(presets.map(k=>[k,M.benchmark(M.decode(M.keys[k]))]));
let model='Tuned', text=M.keys.Tuned, W=M.decode(text), stats=models.Tuned, j=41,index=0, img=M.picture(0),F=M.feature(0);
let filter=-1,page=0, view='play',toastTimer;
const original=models.Original;
const preset=$('#presets'), chooser=$('#replace');
for(const k of presets)preset.add(new Option(k,k));
function notify(message){
  clearTimeout(toastTimer);$('#toast').textContent=message;$('#toast').hidden=false;
  toastTimer=setTimeout(()=>$('#toast').hidden=true,2100);
}
function bitmap(data,cn=el('canvas'),signed=false){
  cn.width=cn.height=28;
  const g=cn.getContext('2d'),buf=g.createImageData(28,28);
  const max=signed?Math.max(1,...data.map(Math.abs)):255;
  for(let i=0;i<784;i++){
    const rgb=signed?(data[i]>=0?[198,249,110]:[184,160,252]):[244,245,247];
    buf.data.set(rgb,4*i);buf.data[4*i+3]=255*Math.abs(data[i])/max;
  }
  g.putImageData(buf,0,0);return cn;
}
const pad=$('#pad'), ctx=pad.getContext('2d',{willReadFrequently:true}),dim=pad.width;
let history=[],active=null,last=null;
function useSample(i){
  if(i<0||i>=10000)return;
  history=[];active=null;index=i;img=M.picture(i);F=M.feature(i);
  ctx.clearRect(0,0,dim,dim);ctx.imageSmoothingEnabled=false;
  ctx.drawImage(bitmap(img),0,0,dim,dim);predict();
}
function snapshot(){
  history.push({image:ctx.getImageData(0,0,dim,dim),index});
  if(history.length>25)history.shift();
}
function readInk(){
  const raw=ctx.getImageData(0,0,dim,dim).data;
  const alpha=new Uint8Array(dim*dim);
  for(let i=0;i<alpha.length;i++)alpha[i]=raw[i*4+3];
  img=M.center(alpha,dim);F=M.extract(img).f;predict();
}
function point(e){
  const r=pad.getBoundingClientRect();
  return [(e.clientX-r.left)*dim/r.width,(e.clientY-r.top)*dim/r.height];
}
function mark(e){
  if(e.pointerId!==active)return;
  const p=point(e);
  ctx.lineWidth=32;ctx.lineCap='round';ctx.strokeStyle='#f4f5f7';
  ctx.beginPath();ctx.moveTo(...last);ctx.lineTo(p[0]+.001,p[1]);ctx.stroke();last=p;readInk();
}
pad.onpointerdown=e=>{
  if(active!==null||e.button!==0)return;
  snapshot();active=e.pointerId;pad.setPointerCapture(active);
  if(index!==null)ctx.clearRect(0,0,dim,dim);
  index=null;last=point(e);mark(e);
};
pad.onpointermove=mark;
pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=e=>{if(e.pointerId===active)active=null};
$('#clear').onclick=()=>{snapshot();index=null;ctx.clearRect(0,0,dim,dim);readInk()};
$('#undo').onclick=()=>{
  const past=history.pop();if(!past)return;
  ctx.putImageData(past.image,0,0);index=past.index;
  if(index===null)readInk();else{img=M.picture(index);F=M.feature(index);predict()}
};
$('#random').onclick=()=>useSample(Math.floor(Math.random()*10000));
const sampleButtons=digitSet.map(d=>{
  const b=el('button','',d);b.title='Sample a handwritten '+d;
  b.setAttribute('aria-label',b.title);
  b.onclick=()=>{let i=Math.floor(Math.random()*10000);while(M.labels[i]!==d||i===index)i=(i+1)%10000;useSample(i)};
  $('.samples').append(b);return b;
});
const scoreLines=digitSet.map(d=>{
  const line=el('div','score'),bar=el('div','track');
  bar.append(el('span'));line.append(el('b','',d),bar,el('strong'));$('.scores').append(line);return line;
});
function predict(){
  const blank=!img.some(Boolean), sample=index!==null;
  const scores=M.scores(W,F), sorted=digitSet.slice().sort((a,b)=>scores[a]-scores[b]);
  const top=sorted[0], hit=sample&&top===M.labels[index], mag=Math.max(1,...scores.map(Math.abs));
  const result=blank?'—':top;
  $('#winner').textContent=result;
  $('#truth').textContent=blank?'Draw a digit':sample?'Actual digit '+M.labels[index]:'Your drawing';
  $('#runner').textContent=blank?'Waiting for ink':scores[sorted[1]]===scores[top]?'Tied scores':'Runner-up '+sorted[1];
  $('#status').textContent=sample?(hit?'✓ Correct':'Incorrect'):'';
  $('#status').className=sample&&!hit?'bad':'';
  $('#empty').hidden=!blank;$('#undo').disabled=!history.length;
  $('#image-label').textContent=sample?'Test image #'+String(index).padStart(5,'0'):'Freehand · auto-centered';
  sampleButtons.forEach((b,d)=>b.classList.toggle('active',sample&&d===M.labels[index]));
  scoreLines.forEach((row,d)=>{
    const value=scores[d],bar=row.querySelector('span');
    row.classList.toggle('best',d===result);
    row.querySelector('strong').textContent=blank?'—':Math.round(value).toLocaleString('en-US');
    bar.style.width=Math.abs(value)*50/mag+'%';bar.style.left=(50+Math.min(0,value*50/mag))+'%';
    row.title='Digit '+d+' · scaled score '+value.toFixed(2);
  });
}
const charButtons=Array.from(text,(c,i)=>{
  const b=el('button','',code(c));b.onclick=()=>selectColumn(i);
  b.onkeydown=e=>{
    if(e.ctrlKey||e.altKey||e.metaKey)return;
    const offsets={ArrowLeft:-1,ArrowRight:1,ArrowUp:-19,ArrowDown:19};
    if(e.key in offsets){e.preventDefault();selectColumn((i+offsets[e.key]+57)%57);charButtons[j].focus()}
    else if(/^[ -~]$/.test(e.key)){e.preventDefault();selectColumn(i);change(e.key.charCodeAt(0))}
  };
  $('.chars').append(b);return b;
});
for(let c=32;c<127;c++)chooser.add(new Option(code(String.fromCharCode(c)),String(c)));
function selectColumn(i){
  j=i;
  charButtons.forEach((b,k)=>{
    b.textContent=code(text[k]);
    const title='Position '+(k+1)+' · '+(text[k]===' '?'space':text[k])+' · ASCII '+text.charCodeAt(k);
    b.title=title;b.setAttribute('aria-label',title);b.setAttribute('aria-pressed',String(k===j));
    b.classList.toggle('changed',text[k]!==M.keys[model][k]);b.classList.toggle('selected',k===j);
  });
  chooser.value=String(text.charCodeAt(j));$('#posinfo').textContent='Position '+(j+1)+' · ASCII '+chooser.value;
  $('#feature').value=j+1;paintHeat();
}
function change(c){text=text.slice(0,j)+String.fromCharCode(c)+text.slice(j+1);updateModel()}
chooser.onchange=()=>change(Number(chooser.value));
$('#prev').onclick=()=>change(32+(text.charCodeAt(j)-32+94)%95);
$('#next').onclick=()=>change(32+(text.charCodeAt(j)-32+1)%95);
const heat=$('#heat');
function paintHeat(){
  const ratio=window.devicePixelRatio||1,r=heat.getBoundingClientRect();
  if(!r.width)return;
  heat.width=Math.round(r.width*ratio);heat.height=Math.round(r.height*ratio);
  const g=heat.getContext('2d'),cw=heat.width/57,ch=heat.height/10;
  for(let d=0;d<10;d++)for(let i=0;i<57;i++){
    const v=W[d*57+i];
    g.fillStyle=v<0?'#b8a0fc':'#c6f96e';g.globalAlpha=.08+.90*Math.abs(v);
    const x=Math.round(i*cw),y=Math.round(d*ch);
    g.fillRect(x,y,Math.max(1,Math.round((i+1)*cw)-x-ratio),Math.max(1,Math.round((d+1)*ch)-y-ratio));
  }
  g.globalAlpha=1;g.lineWidth=ratio;g.strokeStyle='#fff';
  g.strokeRect(j*cw+.25*ratio,ratio/2,cw-.75*ratio,heat.height-ratio);
}
function locate(e){const r=heat.getBoundingClientRect();return [Math.min(56,Math.max(0,Math.floor((e.clientX-r.left)*57/r.width))),Math.min(9,Math.max(0,Math.floor((e.clientY-r.top)*10/r.height)))]}
heat.onpointermove=e=>{const [i,d]=locate(e);$('#weight-text').textContent=(i+1)+' → '+d+' · '+W[d*57+i].toFixed(3)};
heat.onpointerleave=()=>$('#weight-text').textContent='Select a column';
heat.onclick=e=>selectColumn(locate(e)[0]);
new ResizeObserver(paintHeat).observe(heat);
function updateModel(){
  W=M.decode(text);
  const k=presets.find(k=>M.keys[k]===text);
  stats=k?models[k]:M.benchmark(W);
  const custom=text!==M.keys[model];
  if(custom&&!preset.querySelector('[value="Custom"]'))preset.add(new Option('Custom','Custom'));
  if(!custom)preset.querySelector('[value="Custom"]')?.remove();
  preset.value=custom?'Custom':model;
  $('#reset').disabled=!custom;
  selectColumn(j);predict();compareChanges();
  if(view==='test'){filter=-1;page=0;testView()}
  if(view==='learn')lesson();
}
function useModel(name){
  if(!M.keys[name])return;
  model=name;text=M.keys[model];updateModel();
}
preset.onchange=()=>useModel(preset.value);
$('#reset').onclick=()=>useModel(model);
const dialog=$('#dialog'),raw=$('#raw');
function validate(){
  const ok=/^[ -~]*$/.test(raw.value);
  $('#counter').textContent=ok?raw.value.length+' / 57 characters':'Printable ASCII only';
  $('#apply').disabled=!ok||raw.value.length!==57;
}
function edit(){raw.value=text;dialog.showModal();validate();raw.select()}
$('#edit').onclick=edit;
$('#close').onclick=()=>dialog.close();raw.oninput=validate;
$('#form').onsubmit=e=>{e.preventDefault();validate();if($('#apply').disabled)return;text=raw.value;dialog.close();updateModel()};
$('#copy').onclick=async()=>{
  try{await navigator.clipboard.writeText(text);notify('57 characters copied')}
  catch{edit();notify('String selected. Use your keyboard to copy.')}
};
function compareChanges(){
  all('.accuracy').forEach(node=>node.textContent=pct(stats.correct));
  $('.correct').textContent=fmt(stats.correct)+' of 10,000 correct';
  const delta=stats.correct-original.correct;
  $('.delta').textContent=delta?(delta>0?'+':'')+(delta/100).toFixed(2)+' pp':(text===M.keys.Original?'Baseline':'±0.00 pp');
  $('.delta').classList.toggle('negative',delta<0);
  const ids=[];
  for(let i=0;i<10000;i++)if(stats.preds[i]!==original.preds[i])ids.push(i);
  $('#changes-title').textContent=fmt(ids.length)+' changes vs. original';
  const target=$('#diffs');target.replaceChildren();
  if(!ids.length)target.append(el('p','','Select Tuned or change a character to compare predictions.'));
  for(const i of ids.slice(0,5)){
    const b=el('button'),label=el('span','',original.preds[i]+' → ');
    const hit=stats.preds[i]===M.labels[i];
    label.append(el('b',hit?'good':'bad',stats.preds[i]),el('small','','#'+i));
    b.title='Actual '+M.labels[i]+' · original '+original.preds[i]+' · current '+stats.preds[i];
    b.append(bitmap(M.picture(i)),label);b.onclick=()=>useSample(i);target.append(b);
  }
  if(ids.length>5)$('#changes-title').textContent='First 5 of '+fmt(ids.length)+' changes';
}
function testView(){
  const cm=$('#cm');cm.replaceChildren(el('span'));
  for(const d of digitSet)cm.append(el('span','muted',d));
  const biggest=Math.max(1,...stats.counts.filter((_,k)=>k%11));
  stats.counts.forEach((n,k)=>{
    const a=Math.floor(k/10),d=k%10;
    if(!d)cm.append(el('span','muted',a));
    const b=el('button',filter===k?'chosen':'',n);
    b.title='Actual '+a+' → predicted '+d+' · '+fmt(n)+' images';
    b.setAttribute('aria-label',b.title);b.disabled=n===0;
    b.style.background=a===d?'rgba(181,240,109,.23)':'rgba(167,134,242,'+(n?.09+.6*n/biggest:.02)+')';
    b.onclick=()=>{filter=k;page=0;testView()};
    cm.append(b);
  });
  const compare=$('#compare');compare.replaceChildren();
  for(const [k,o] of Object.entries(models)){
    const row=el('button',text===M.keys[k]?'active':'');
    const bar=el('div','meter'),meter=el('i');meter.style.width=pct(o.correct);bar.append(meter);
    row.append(el('span','',k),bar,el('strong','',pct(o.correct)));
    row.onclick=()=>useModel(k);compare.append(row);
  }
  gallery();
}
function gallery(){
  const res=[];
  stats.preds.forEach((d,i)=>{if(filter<0?d!==M.labels[i]:M.labels[i]*10+d===filter)res.push(i)});
  const pages=Math.max(1,Math.ceil(res.length/20));
  page=Math.max(0,Math.min(pages-1,page));
  $('#size').textContent=fmt(res.length)+' images';
  $('#filter-title').textContent=filter<0?'All errors':'Actual '+Math.floor(filter/10)+' → predicted '+filter%10;
  $('#page').textContent=(page+1)+' / '+pages;
  $('#back').disabled=page===0;$('#forward').disabled=page>=pages-1;
  $('#images').replaceChildren();
  for(const i of res.slice(page*20,page*20+20)){
    const b=el('button');b.title='Test image #'+i;
    b.append(bitmap(M.picture(i)),el('span','',M.labels[i]+' → '+stats.preds[i]));
    b.onclick=()=>{useSample(i);location.hash='play'};$('#images').append(b);
  }
}
$('#errors').onclick=()=>{filter=-1;page=0;testView()};
$('#back').onclick=()=>{page--;gallery()};
$('#forward').onclick=()=>{page++;gallery()};
function lesson(){
  const {dy,dx,maps}=M.extract(img);
  const target=$('#maps');target.replaceChildren();
  [img,dy,dx,...maps].forEach((a,i)=>{
    const tile=el('div');tile.append(bitmap(a,el('canvas'),i!==0),el('span','',['Input','Dy','Dx','M1','M2','M3','M4','M5','M6'][i]));
    target.append(tile);
  });
  const area=$('#featurebars'),max=Math.max(1,...F.map(Math.abs));area.replaceChildren();
  F.forEach((value,i)=>{
    const button=el('button',i===j?'selected':''),line=el('i');
    button.title='Feature '+(i+1)+' · '+value.toFixed(2);button.setAttribute('aria-label',button.title);
    line.style.height=Math.abs(value)*50/max+'%';line.style[value>0?'bottom':'top']='50%';
    line.style.background=value>0?'var(--lime)':'var(--violet)';
    button.append(line);button.onclick=()=>focusFeature(i);area.append(button);
  });
  focusFeature(j);
}
function focusFeature(i){
  selectColumn(i);
  all('#featurebars button').forEach((b,k)=>b.classList.toggle('selected',k===j));
  $('#featurelabel').textContent='Feature '+(j+1)+' of 57  ·  '+F[j].toFixed(2);
  $('#focusinfo').textContent='Position '+(j+1)+'  ·  '+code(text[j])+'  ·  ASCII '+text.charCodeAt(j);
  const results=$('#products'),s=M.scores(W,F);
  results.replaceChildren();
  for(let d=-1;d<10;d++){
    const row=el('div',d===s.indexOf(Math.min(...s))?'good':'');
    const v=W[d*57+j];
    const vals=d<0?['Digit','Weight','Product','Score']:[d,v.toFixed(3),(v*F[j]).toFixed(1),s[d].toFixed(1)];
    for(const val of vals)row.append(el('span','',val));
    results.append(row);
  }
}
$('#feature').oninput=e=>focusFeature(Number(e.target.value)-1);
let runId=77,pass=24,timer=null;
const curve=$('#curve'), runColors=['#ba9df8','#66c9ef','#c6f96e'], seeds=[12,42,77];
function stop(){clearInterval(timer);timer=null;$('#replay').textContent='▶ Replay'}
function drawChart(){
  const {width:w,height:h}=curve.getBoundingClientRect();if(!w)return;
  const r=window.devicePixelRatio||1;
  curve.width=Math.round(w*r);curve.height=Math.round(h*r);
  const c=curve.getContext('2d');c.scale(r,r);
  const x=i=>43+i*(w-57)/25,y=v=>12+(4700-v)*(h-43)/400;
  c.font='12px ui-monospace, monospace';c.textBaseline='middle';
  for(let n=86;n<=94;n+=2){
    c.fillStyle='#a1a3ad';c.fillText(n+'%',1,y(n*50));
    c.strokeStyle='#34353d';c.lineWidth=1;c.beginPath();c.moveTo(43,y(n*50));c.lineTo(w-14,y(n*50));c.stroke();
  }
  c.textAlign='center';
  for(const n of [1,6,11,16,21,26])c.fillText(n,x(n-1),h-10);
  c.beginPath();c.setLineDash([3,3]);c.strokeStyle='#9b9ba8';
  c.moveTo(x(pass-1),9);c.lineTo(x(pass-1),h-28);c.stroke();c.setLineDash([]);
  for(const seed of [...seeds.filter(id=>id!==runId),runId]){
    const active=seed===runId, rows=runs[seed];
    c.strokeStyle=c.fillStyle=runColors[seeds.indexOf(seed)];c.lineWidth=active?2.5:1.75;
    c.lineJoin='round';c.globalAlpha=active?1:.45;
    c.beginPath();
    rows.forEach(([val],i)=>{if(!i)c.moveTo(x(i),y(val));else c.lineTo(x(i),y(val))});c.stroke();
    c.beginPath();c.arc(x(pass-1),y(rows[pass-1][0]),active?5:3,0,Math.PI*2);c.fill();
  }
}
function replayFrame(){
  const rows=runs[runId], [val,train,key]=rows[pass-1],prev=pass===1?'@'.repeat(57):rows[pass-2][2];
  $('#checkpoint').textContent='Seed '+runId+' · '+pass+' / 26';
  $('#pass').value=pass;$('#passlabel').textContent='Pass '+pass;
  const rates=$('#pairrates');rates.replaceChildren();
  for(const [a,b] of [['Validation',val/50],['Training',train/550]]){
    const block=el('div');block.append(el('small','',a),el('strong','',b.toFixed(2)+'%'));rates.append(block);
  }
  let edits=0;
  $('#runkey').replaceChildren(...Array.from(key,(v,i)=>{
    const changed=v!==prev[i];if(changed)edits++;return el('span',changed?'updated':'',code(v));
  }));
  $('#edited').textContent=edits+' characters changed since '+(pass===1?'initialization':'pass '+(pass-1))+'.';
  all('#seeds button').forEach((b,i)=>{
    const active=seeds[i]===runId;
    b.setAttribute('aria-pressed',String(active));b.style.borderColor=active?runColors[i]:'';
  });
  drawChart();
}
seeds.forEach((id,i)=>{
  const b=el('button','btn'),dot=el('em','dot');dot.style.background=runColors[i];
  b.append(dot,'Run '+(i+1));b.onclick=()=>{runId=id;replayFrame()};$('#seeds').append(b);
});
$('#replay').onclick=()=>{
  if(timer){stop();return}
  pass=1;replayFrame();$('#replay').textContent='Ⅱ Pause';
  timer=setInterval(()=>{pass++;replayFrame();if(pass===26)stop()},480);
};
$('#pass').oninput=e=>{stop();pass=Number(e.target.value);replayFrame()};
curve.onclick=e=>{
  stop();const rect=curve.getBoundingClientRect();
  pass=Math.min(26,Math.max(1,1+Math.round((e.clientX-rect.left-43)*25/(rect.width-57))));replayFrame();
};
new ResizeObserver(drawChart).observe(curve);
$('#trykey').onclick=()=>{
  stop();model='From scratch';text=runs[runId][pass-1][2];updateModel();location.hash='play';
  notify('Run '+(seeds.indexOf(runId)+1)+' · pass '+pass+' loaded');
};
const copy={
  training:['Three runs.','57 positions.','Replay the training process and test any intermediate string.'],
  play:['57 characters.','10 digits.','Draw a digit or edit the string to see how the classifier responds.'],
  test:['10,000 images.','One test.','Choose a cell to inspect the handwritten digits behind the score.'],
  learn:['From pixels','to predictions.','Follow the current input through the original NumPy classifier.']
};
function navigate(){
  const hash=location.hash.slice(1);
  view=Object.hasOwn(copy,hash)?hash:'play';
  stop();
  $('.model-select').hidden=view==='training';
  $('.small-acc').hidden=view!=='play';
  for(const id of Object.keys(copy))$('#'+id).hidden=view!==id;
  for(const a of all('nav a')){
    if(a.hash==='#'+view)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  }
  const [first,second,description]=copy[view];
  $('#title').replaceChildren(first+' ',el('span','',second));$('#intro').textContent=description;
  if(view==='training')replayFrame();else if(view==='test')testView();else if(view==='learn')lesson();else paintHeat();
  window.scrollTo(0,0);
}
window.addEventListener('hashchange',navigate);
useSample(0);updateModel();navigate();
