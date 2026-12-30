/* ---------- Des icônes qui se déplacent d’un endroit à l’autre, comme dans les applis natives ---------- */
const fluidOff=()=>matchMedia('(prefers-reduced-motion:reduce)').matches||!document.body.animate;
const rectOf=el=>el&&el.getBoundingClientRect();
const SOFT='cubic-bezier(.2,.75,.2,1)';

/* La place d’arrivée, sans compter les animations d’entrée qui déplacent encore la page. */
function finalRect(target){
 target.getAnimations().forEach(a=>{if(!(window.CSSAnimation&&a instanceof CSSAnimation))a.cancel()});
 const r=rectOf(target),col=target.closest('.col.in');
 if(!col)return r;
 const m=new DOMMatrix(getComputedStyle(col).transform);
 return new DOMRect(r.left-m.m41,r.top-m.m42,r.width,r.height);
}

/* Fait voyager une icône (ou le logo) du rectangle de départ jusqu’à sa nouvelle place, sur une courbe. */
function fly(from,art,color,target,ms=620){
 if(!target||!from?.width)return Promise.resolve();
 const to=finalRect(target);
 if(!to.width)return Promise.resolve();
 const box=document.createElement('div'),inner=document.createElement('div');
 box.className='flyer';box.setAttribute('aria-hidden','true');
 Object.assign(box.style,{left:to.left+'px',top:to.top+'px',width:to.width+'px',height:to.height+'px'});
 const copy=art.cloneNode(true);copy.removeAttribute('class');copy.style.cssText='width:100%;height:100%;display:block';
 if(art.classList.contains('mark'))copy.setAttribute('class','mark');
 inner.append(copy);box.append(inner);document.body.append(box);
 const dx=from.left+from.width/2-(to.left+to.width/2),dy=from.top+from.height/2-(to.top+to.height/2),s=from.width/to.width;
 target.style.visibility='hidden';
 box.animate([{transform:`translateX(${dx}px)`},{transform:'none'}],{duration:ms,easing:'cubic-bezier(.6,0,.3,1)',fill:'both'});
 const run=inner.animate([
  {transform:`translateY(${dy}px) scale(${s}) rotate(0deg)`,color},
  {offset:.55,transform:`translateY(${dy*.22}px) scale(${1+(s-1)*.3}) rotate(${dx>0?-13:13}deg)`},
  {transform:'none',color:getComputedStyle(target).color}],{duration:ms,easing:'cubic-bezier(.3,.3,.25,1)',fill:'both'});
 const land=()=>{box.remove();target.style.visibility='';target.animate([{transform:'scale(1.16,.86)'},{transform:'scale(.95,1.06)'},{transform:'none'}],{duration:300,easing:'ease-out'})};
 return run.finished.then(land,()=>{box.remove();target.style.visibility=''});
}
const snap=el=>el&&{rect:rectOf(el),art:el.cloneNode(true),color:getComputedStyle(el).color};

/* Fantôme : il quitte le bouton et vient se poser au centre, puis il y retourne. */
const ghostToggle=ACT.ghost;
ACT.ghost=()=>{
 if(fluidOff())return ghostToggle();
 const going=!S.private;
 const source=snap(going?$('[data-a=ghost] svg'):$('#view .bigicon svg'));
 ghostToggle();
 const button=$('[data-a=ghost]');
 button?.animate([{background:getComputedStyle(document.documentElement).getPropertyValue(going?'--card':'--ink')},{}],{duration:380,easing:'ease'});
 if(!source)return;
 if(going){
  const home=$('#view .bigicon');
  fly(source.rect,source.art,source.color,$('#view .bigicon svg'));
  home?.animate([{opacity:0,transform:'scale(.4)'},{opacity:1,transform:'none'}],{duration:520,delay:260,easing:'cubic-bezier(.3,1.5,.5,1)',fill:'backwards'});
 }else fly(source.rect,source.art,source.color,$('[data-a=ghost] svg'),540);
};

/* Au premier message : le fantôme file à côté du titre, le logo de l’accueil devient celui qui réfléchit. */
const drawPlain=draw;
draw=keep=>{
 const home=$('#view .home');
 if(!home||fluidOff())return drawPlain(keep);
 const ghost=snap(home.querySelector('.bigicon svg')),logo=snap(home.querySelector(':scope>.mark'));
 drawPlain(keep);
 if($('#view .home')||S.page!=='chat')return;
 const tag=$('#head .priv svg'),wait=$('#view .wait .mark');
 if(ghost&&tag)fly(ghost.rect,ghost.art,ghost.color,tag);
 if(logo&&wait)fly(logo.rect,logo.art,logo.color,wait,560);
};

/* Barre du bas : la pastille s’étire en glissant, et chaque icône a son petit geste. */
const GESTES={
 chat:[{transform:'scale(.7) rotate(-16deg)'},{transform:'scale(1.18) rotate(9deg)'},{transform:'none'}],
 coran:[{transform:'scaleX(.25)'},{transform:'scaleX(1.18)'},{transform:'none'}],
 studio:[{transform:'rotate(-24deg) translateY(4px)'},{transform:'rotate(10deg) translateY(-4px)'},{transform:'none'}],
 explore:[{transform:'rotate(-90deg) scale(.6)'},{transform:'rotate(10deg) scale(1.15)'},{transform:'none'}]
};
let atTab=null;
const tabsPlain=tabs;
tabs=()=>{
 tabsPlain();
 const now=tabOf(S.page),was=atTab;atTab=now;
 if(was===null||was===now||fluidOff())return;
 const far=Math.abs(TABS.findIndex(t=>t[0]===now)-TABS.findIndex(t=>t[0]===was))||1;
 try{$('#tabs i')?.animate([{width:'66px',marginLeft:'-33px'},{offset:.45,width:66+Math.min(far,3)*26+'px',marginLeft:-(33+Math.min(far,3)*13)+'px',height:'40px',top:'6px'},{width:'66px',marginLeft:'-33px'}],{duration:460,easing:'ease-in-out',pseudoElement:'::after'})}catch{}
 $(`#tabs button[data-v="${now}"] svg`)?.animate(GESTES[now]||GESTES.chat,{duration:520,easing:SOFT,delay:120,fill:'backwards'});
};

/* Changement de page : le contenu arrive du côté de l’onglet choisi. */
const goPlain=go;
go=page=>{
 const order=p=>TABS.findIndex(t=>t[0]===tabOf(p));
 const d=Math.sign(order(page==='saved'||page==='read'?'coran':page)-order(S.page));
 document.documentElement.style.setProperty('--from',d*34+'px');
 goPlain(page);
};

/* En-tête : une icône qui change se transforme (menu ↔ retour, fantôme ↔ fermer…). */
const headerPlain=header;
header=()=>{
 const icons=()=>[...document.querySelectorAll('#head>button,#head .duo button')].map(b=>b.innerHTML);
 const before=icons(),html=$('#head').dataset.html;
 headerPlain();
 if(!before.length||html===$('#head').dataset.html||fluidOff())return;
 document.querySelectorAll('#head>button,#head .duo button').forEach((b,i)=>{
  if(before[i]!==b.innerHTML)b.firstElementChild?.animate([{transform:'rotate(-100deg) scale(.3)',opacity:0},{transform:'none',opacity:1}],{duration:380,easing:'cubic-bezier(.3,1.4,.5,1)'});
 });
};

/* Bouton d’envoi : le micro-ondes devient flèche, puis carré d’arrêt, en tournant. */
const sizePlain=size;
size=()=>{
 const was=$('#send')?.dataset.s;
 sizePlain();
 const send=$('#send');
 if(was&&send&&send.dataset.s!==was&&!fluidOff())send.firstElementChild?.animate([{transform:'translateY(9px) rotate(-45deg) scale(.4)',opacity:0},{transform:'none',opacity:1}],{duration:320,easing:'cubic-bezier(.3,1.5,.5,1)'});
};

/* Une tuile touchée dans Explorer s’agrandit jusqu’à devenir la page. */
let tile=null;
document.addEventListener('click',e=>{
 const el=e.target.closest('.tile,.banner,.pill');
 tile=el&&!fluidOff()?{rect:rectOf(el),art:snap(el.querySelector('i svg')),radius:getComputedStyle(el).borderRadius,page:S.page}:null;
},true);
addEventListener('click',()=>{
 const t=tile;tile=null;
 if(!t||t.page===S.page)return;
 const view=rectOf($('#view')),card=document.createElement('div');
 card.className='grow';card.setAttribute('aria-hidden','true');
 if(t.art){const i=t.art.art.cloneNode(true);i.style.cssText=`width:34px;height:34px;color:${t.art.color}`;card.append(i)}
 document.body.append(card);
 const px=r=>({left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});
 card.animate([{...px(t.rect),borderRadius:t.radius,opacity:1},{offset:.62,...px(view),borderRadius:'30px',opacity:1},{...px(view),borderRadius:'30px',opacity:0}],{duration:560,easing:SOFT,fill:'both'}).finished.finally(()=>card.remove());
});
