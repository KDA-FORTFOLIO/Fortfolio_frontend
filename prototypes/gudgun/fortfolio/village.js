const TILE={energy:0,materials:1,industrial:2,mobility:3,it:4,finance:5,consumer:6,health:7,media:8,etf:9};
const hasTile=s=>Object.prototype.hasOwnProperty.call(TILE,s);
const secColor=s=>s==='etf'||!hasTile(s)?'var(--ash)':`var(--sector-${s})`;
const specs=[];
const stockName=name=>name.normalize('NFC').trim();
const stockCodes=new Map(Object.entries(STOCKS).map(([code,[name]])=>[stockName(name),code]));
// hold: [이름, 업종, 비중, 등락률?]
function village(hold,{act,cash,cashAmount,seats}={}){
 const unique=new Map();
 for(const [label,sector,weight,change] of hold){
  if(!(weight>0))continue;
  const name=stockName(label),code=stockCodes.get(name),key=code??name;
  const previous=unique.get(key);
  if(previous){
   const total=previous[2]+weight;
   if(previous[3]!=null||change!=null)previous[3]=((previous[3]??0)*previous[2]+(change??0)*weight)/total;
   previous[2]=total;
  }else unique.set(key,[code?STOCKS[code][0]:name,code?STOCKS[code][1]:sector,weight,change]);
 }
 specs.push({hold:[...unique.values()],act,cash,cashAmount,seats});
 return `<div class="ff-vlg" data-street role="${act?'group':'img'}" aria-label="건물 ${unique.size}채" data-vk="${specs.length-1}"></div>`;
}
function insets(el){
 const stage=el.closest('.ff-stage'),tall=document.documentElement.hasAttribute('data-tall'),q=s=>stage.querySelector(s),H=el.offsetHeight;
 let top=8,bottom=tall?164:138;
 // 내 마을은 아래 버튼 위까지를 보이는 영역으로 써요
 if(q('.acts'))bottom=H-q('.acts').offsetTop+8;
 if(q('.scoutc'))top=q('.scoutc').offsetTop+q('.scoutc').offsetHeight+4;
 if(q('.foot')){top=40;bottom=q('.foot').offsetHeight-96}
 else if(q('.shopsheet'))bottom=q('.shopsheet').offsetHeight;
 else if(q('.lsh'))bottom=q('.lsh').offsetHeight+4;
 else if(q('.ff-popsheet.res'))bottom=q('.ff-popsheet.res').offsetHeight-6;
 else if(stage.classList.contains('tst')||q('.hand')||q('.scoutc'))bottom=tall?240:200;
 return [top,Math.min(bottom,H*.56)];
}
function render(el){
 const v=el.view, canvas=el.firstChild, request={};
 v.request=request;
 KiwoomStreet.paint(canvas,v.scene,v.focus,()=>canvas.isConnected&&v.request===request).then(()=>{
  if(canvas.isConnected&&v.request===request)el.dataset.ready='';
 }).catch(error=>{console.error(error);el.dataset.error='마을을 불러오지 못했어요'});
}
// 건물 하나를 고른다. 그 건물과 구역만 밝게 하고 이름표를 띄운다. 이름이 없으면 해제
function focusVillage(el,name){
 const v=el.view;if(!v)return;
 const b=v.list.find(x=>x.name===name);
 v.focus=b?.name;el.toggleAttribute('data-focus',!!b);
 el.querySelector('.vsel')?.remove();
 if(b)el.insertAdjacentHTML('beforeend',`<button type="button" class="vsel" data-a="${b.action}" data-v="${esc(b.name)}" data-go style="left:clamp(72px,${b.mid}%,calc(100% - 72px));top:${b.top}%">${b.label}</button>`);
 render(el);
}
function mountVillages(selected){
 for(const el of document.querySelectorAll('.ff-vlg[data-vk]')){
  const spec=specs[el.dataset.vk], W=el.offsetWidth, H=el.offsetHeight;
  if(!spec||el.firstChild||!W||!H)continue;
  const stocks=spec.hold.map(([name,sector,weight,change])=>{
   sector=hasTile(sector)?sector:'etf';
   return {name,sector,weight,change,zone:({it:'tech',industrial:'industry'})[sector]??sector,
    atlas:TILE[sector],house:stockCodes.get(name)==='gk',level:weight<10?1:weight<=25?2:3,damage:KiwoomStreet.damageLevel(change)};
  });
  const seats=spec.seats?.map(sector=>sector&&(({it:'tech',industrial:'industry'})[sector]??sector));
  const home=!!el.closest('.hom');
  const scene=KiwoomStreet.layout(stocks,W,H,...insets(el),spec.cash,true,seats,spec.cashAmount,home);
  const x=n=>100*n/W, y=n=>100*n/H, list=[];
  let boxes='', tags='';
  for(const [order,b] of scene.sprites.entries()){
   const {name,sector,left,top,width,height,change,weight,merged}=b;
   const action=merged&&spec.act?'go:acct':spec.act, mid=x(left+width/2);
   if(action)boxes+=`<i class="ff-vt" data-hit="${order}" data-a="${action}" data-v="${esc(name)}" role="button" tabindex="0" aria-label="${esc(name)}" style="left:${x(left)}%;top:${y(top)}%;width:${x(width)}%;height:${y(height)}%"></i>`;
   if(change!=null)tags+=`<span class="vtag ${cl(r1(change))}" style="--n:${order};left:${mid}%;top:${y(Math.max(12,top))}%">${sg(change)}</span>`;
   list.push({name,action,mid,top:y(Math.max(30,top-6)),label:`${esc(name)} ${Math.round(weight)}%${merged?'':` · ${sector==='etf'?'ETF':SEC[sector]}`}`});
  }
  const resolution=Math.min((devicePixelRatio||1)*(el.closest('.hom')?1.7:1),2200/Math.max(W,H));
  el.innerHTML=`<canvas width="${Math.round(W*resolution)}" height="${Math.round(H*resolution)}" aria-hidden="true"></canvas>${boxes}${tags}`;
  el.view={scene,list};
  if(selected)focusVillage(el,selected);else render(el);
 }
 specs.length=0;
}

function pickBuilding(e){
 const original=e.target.closest('[data-a]');
 if(original?.classList.contains('vsel'))return original;
 const village=e.target.closest('.ff-vlg');
 for(const el of [...village.querySelectorAll('[data-hit]')].reverse()){
  const r=el.getBoundingClientRect(), x=(e.clientX-r.left)/r.width, y=(e.clientY-r.top)/r.height;
  if(x>=0&&x<1&&y>=0&&y<1&&KiwoomStreet.hasPixel(village.view.scene.sprites[el.dataset.hit].sprite,x,y))return el;
 }
 return null;
}
