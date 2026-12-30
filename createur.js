/* ---------- Le portrait du créateur : découpé puis réassemblé (dans le temps et au défilement) ---------- */
const PF_ALT='Tall Abdoul Souaïbou, créateur de Siraj AI, avec son ordinateur portable';
const portrait=(kind,caption='')=>{
 const src=kind==='thumb'?'createur-mini.webp':'createur.webp';
 return `<span class="pf pf-${kind}" data-pf="${kind}"><img src="${src}" alt="${PF_ALT}" draggable="false"><span class="pf-cut" aria-hidden="true"></span>${caption}</span>`;
};
const pfCalm=matchMedia('(prefers-reduced-motion:reduce)');
const pfEase='cubic-bezier(.16,.84,.28,1)';

/* Découpe l’image en colonnes × lignes et renvoie les morceaux. */
function pfCut(el,cols,rows){
 const layer=el.querySelector('.pf-cut'),src=el.querySelector('img').getAttribute('src'),list=[];
 layer.textContent='';
 for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
  const i=document.createElement('i');
  Object.assign(i.style,{left:c*100/cols+'%',top:r*100/rows+'%',width:`calc(${100/cols}% + .6px)`,height:`calc(${100/rows}% + .6px)`,
   backgroundImage:`url(${src})`,backgroundSize:`${cols*100}% ${rows*100}%`,
   backgroundPosition:`${cols>1?c*100/(cols-1):0}% ${rows>1?r*100/(rows-1):0}%`});
  layer.append(i);list.push({i,c,r});
 }
 return list;
}

/* Trois découpes qui s’enchaînent : bandes verticales, lames horizontales, mosaïque. */
const PF_STEPS=[
 {cols:7,rows:1,dur:900,gap:70,from:({c})=>({transform:`translateY(${c%2?108:-108}%)`,opacity:0})},
 {cols:1,rows:9,dur:620,gap:38,from:({r})=>({transform:`translateX(${r%2?38:-38}%)`,opacity:.15,filter:'grayscale(1) contrast(1.25)'})},
 {cols:5,rows:6,dur:700,gap:26,from:({c,r})=>({transform:`translate(${(c-2)*34}%,${(r-2.5)*30}%) rotate(${(c-r)*7}deg) scale(.55)`,opacity:0})}
];
async function pfPlay(el){
 if(el.pfBusy||pfCalm.matches||!el.animate){el.classList.add('done');return}
 el.pfBusy=true;el.classList.remove('done','split');
 const steps=el.dataset.pf==='hero'?PF_STEPS:PF_STEPS.slice(0,1);
 for(const [n,step] of steps.entries()){
  if(!el.isConnected)break;
  const pieces=pfCut(el,step.cols,step.rows);
  el.classList.add('cutting');
  const runs=pieces.map((p,k)=>p.i.animate([step.from(p),{transform:'none',opacity:1,filter:'none'}],
   {duration:step.dur,delay:(step.rows>1&&step.cols>1?(p.c+p.r)*2.2:k)*step.gap,easing:pfEase,fill:'both'}));
  await Promise.all(runs.map(a=>a.finished.catch(()=>{})));
  if(n<steps.length-1)await new Promise(ok=>setTimeout(ok,260));
 }
 el.classList.remove('cutting');el.classList.add('done');el.pfBusy=false;
 pfScroll(el);
}

/* Au défilement, l’image se fend en bandes qui s’écartent, puis se referme quand on remonte. */
const pfScroller=el=>el.closest('.ob-page,dialog .body,#view');
function pfScroll(el){
 if(el.dataset.pf==='thumb'||el.pfBusy||pfCalm.matches)return;
 const box=pfScroller(el);if(!box)return;
 const p=Math.min(1,Math.max(0,box.scrollTop/(el.offsetHeight*.5||1)));
 if(p<.02){el.classList.remove('split');return}
 if(!el.classList.contains('split')){el.pfStrips=pfCut(el,6,1);el.classList.add('split')}
 for(const {i,c} of el.pfStrips||[])i.style.transform=`translateY(${(c%2?1:-1)*p*(14+Math.abs(c-2.5)*5)}%) scaleX(${1-p*.12})`;
}
document.addEventListener('scroll',e=>{
 const box=e.target;if(box.querySelectorAll)box.querySelectorAll('[data-pf]').forEach(pfScroll);
},{capture:true,passive:true});

/* Tout portrait ajouté à la page s’anime de lui-même. */
function pfMount(el){
 if(el.pfReady)return;el.pfReady=true;
 const img=el.querySelector('img'),go=()=>pfPlay(el);
 img.complete?go():(img.addEventListener('load',go,{once:true}),img.addEventListener('error',()=>el.classList.add('done'),{once:true}));
 if(el.dataset.pf!=='thumb')el.addEventListener('click',()=>{const box=pfScroller(el);if(!box||box.scrollTop<8)pfPlay(el)});
}
new MutationObserver(records=>{
 for(const r of records)for(const n of r.addedNodes){
  if(n.nodeType!==1)continue;
  if(n.matches('[data-pf]'))pfMount(n);
  n.querySelectorAll('[data-pf]').forEach(pfMount);
 }
}).observe(document.body,{childList:true,subtree:true});
