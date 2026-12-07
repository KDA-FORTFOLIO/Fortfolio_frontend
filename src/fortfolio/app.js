import '../../prototypes/gudgun/fortfolio/learning-hand.js';
import { CARD, CH, GROUPS, ICON, IMP, K, MIX, MW, PRACTICE, SEC, STAGES, STOCKS, impact, kospi, mixOf, reason, total } from './data.js';
import { I, ic, won, swon, r1, sg, cl, esc, r100 } from './display.ts';
import { learningHoldings, learningResult, learningServerResult } from './learning.js';
import { exampleHoldings } from './street/sample.js';
import { ZONES } from './street/layout.js';
import {approvedAtlas, approvedBounds, districtStreet, tutorialHouse} from './street/district.js';
import { ApiError, debugUser, advanceTutorial, getAttack, getChart, getGameCash, getGameCards, getGameTier, getHand, getMyPortfolio, getOrders, getPrices, getReceivedAttacks, getStocks, stressTest, getTutorial, logout, playTutorial, submitGameOrder } from '../api';
import { artSector, serverCardKey } from './battle/art';
import { tutorialCheckpoint, tutorialVillage } from './tutorial.js';
import waitPose from '../../prototypes/gudgun/fortfolio/img/pose-wait.png?url';
import { playAttack } from './attack-fx/index.js';
import { loadingMarkup } from './loading.js';
import { checkProgress } from './progress-fx/index.js';
import { sfx } from './sound/index.js';
import { cardCause, cardConditions, lowConfidence, serverSplit, splitBar, splitKey } from './card-info.js';

const $=q=>document.querySelector(q),$$=q=>[...document.querySelectorAll(q)];
const secColor=s=>s==='etf'||!Object.hasOwn(ZONES,s)?'var(--ash)':`var(--sector-${s})`;
const REWARD=100000,NAMES=['하늘 마을 12','노을 마을 34','바다 마을 08','별빛 마을 57'];
const params = new URLSearchParams(location.search);
const webview = params.get('webview') === '1' ||
  (!params.has('webview') && matchMedia('(max-width: 560px)').matches);
const connectedAccount = params.get('demo') !== '1';
const KEY = connectedAccount ? 'ff1203' : 'ff-game-prototype';
// 입장 화면에도 적용되도록 시작 전에 붙인다
if(webview)document.documentElement.dataset.webview='';
const lightModes={auto:'자동',day:'낮',night:'밤'};
let villageLight='auto', previewLight=params.get('time');
try{const preference=localStorage.getItem('ff-village-light');if(Object.hasOwn(lightModes,preference))villageLight=preference}catch{}
function syncVillageLight(){
 const hour=new Date().getHours(), automatic=hour<6||hour>=18?'night':'day';
 document.documentElement.dataset.ffTime=['day','night'].includes(previewLight)?previewLight:villageLight==='auto'?automatic:villageLight;
}
syncVillageLight();
function zoom(){
 const {style,clientWidth:width}=document.documentElement;
 if(webview){
  style.setProperty('--learning-hand-scale',Math.max(1,Math.min(1.2,width/325)));
  return;
 }
 style.setProperty('--z',width<=560?Math.min(1.4,(width-16)/270):Math.max(.9,Math.min(1.7,(innerHeight-24)/600,(width-200)/270)));
 style.setProperty('--learning-preview-scale',width<=560?Math.min(1.4,(width-16)/332):Math.max(.7,Math.min(1.5,(innerHeight-24)/744,(width-200)/332)));
}

/**
 * @param {(frame: import('../App').Frame) => void} render
 * @param {string} nickname
 */
export function startFortfolio(render, nickname) {
let revision = 0, battleSession = 0, raid = null, traveling = false;
const BASE=Object.keys(STOCKS); // 시제품에 넣어 둔 종목. DB에서 불러온 종목은 코드를 키로 STOCKS에 더해요
const fresh=()=>({name:NAMES[0],scope:'전체 공개',cash:10000,hold:{},px:Object.fromEntries(BASE.map(k=>[k,STOCKS[k][2]])),done:{},log:[],atks:null,atk:null,ch:[],v:4,tut:null,began:false,real:0,market:true,presets:[],ser:null});
// 이전 튜토리얼 단계 번호를 새 단계에 맞춰 이어가요.
const tutorialV2=[0,0,1,2,3,4,5,6,7,7,8,9,10,11,12,13,14,15,16,17,18,19,19];
// v3 → v4: 종목 선택(3)과 다른 카드 안내(12) 단계를 뺐어요.
const tutorialV3=[0,1,2,3,3,4,5,6,7,8,9,10,11,11,12,13,14,15,16,17];
let S=fresh();
try {
 const o=JSON.parse(localStorage.getItem(KEY)||'{}');
 S={...fresh(),...o,v:4};
 if(o.tut!=null&&o.v===2)S.tut=tutorialV3[tutorialV2[o.tut]]??null;
 else if(o.tut!=null&&o.v===3)S.tut=tutorialV3[o.tut]??null;
 else if(o.tut>=10&&o.v!==4)S={...fresh(),began:true,tut:0};
}catch{}
// 저장된 실제 가격에 맞는 등락률도 함께 불러와요. 없으면 첫 시세가 올 때까지 예시 등락률이 붙어요.
// 산 종목은 다시 열어도 보이게 DB 종목의 이름·업종을 저장해 둬요.
for(const c in S.meta)STOCKS[c]??=[...S.meta[c],S.px[c]??NaN,0,c];
for(const c in S.rt)if(STOCKS[c])STOCKS[c][3]=S.rt[c];
const save=()=>{try{
 const data=connectedAccount?{v:S.v,done:S.done,ch:S.ch,street:S.street,seats:S.seats,name:S.name,scope:S.scope}:S;
 localStorage.setItem(KEY,JSON.stringify(data));
}catch{}};
if(connectedAccount){
 const local=S;
 S={...fresh(),done:local.done,ch:local.ch,street:local.street,seats:local.seats,name:local.name,scope:local.scope,cash:0,px:{}};
}
let R={s:'start'},ses=null,toastMsg='',timer=0;
const villageNameKey = 'ff-village-name:' + nickname;
let accountVillageName;
if(connectedAccount)try{accountVillageName=localStorage.getItem(villageNameKey)}catch{}
// 실제 시세(백엔드 /prices, 키움). 받은 종목은 예시 가격 대신 이 값을 써요. 못 받으면 예시 가격 그대로예요.
const live=new Set();
function loadPrices(first){
 if(document.hidden&&!first)return; // 백그라운드 탭에서 열려도 첫 시세는 받아요
 // 한 번에 50개까지라서 기본 종목·보유 종목·보고 있는 종목만 새로 받아요.
 getPrices([...new Set([...BASE,...Object.keys(S.hold),R.c])].filter(k=>k!=='gk').map(k=>STOCKS[k]?.[4]).filter(Boolean).slice(0,50)).then(({quotes})=>{
  applyQuotes(quotes);
  if(!quotes.length)return;
  save();
  if((R.s==='stock'||R.s==='order')&&!orderPending&&!R.done&&!R.orderError||
   R.s==='trade'||first&&R.s==='home')draw();
 },()=>{});
}
if(connectedAccount)setInterval(loadPrices,60000);
let account, tutorial, accountError=false, accountBusy=false, orderPending=false;
let tutorialCards=[], tutorialError='';
const guidedServer=()=>connectedAccount&&S.tut!=null;
const practiceVillage=()=>guidedServer()?tutorialVillage:PRACTICE;
const stageHoldings=stage=>stage===tutorialVillage?stage.holdings:learningHoldings(stage);
const safeOrders = {busy:false, rows:null, error:false};
let received, receivedError=false, attackDetail;
async function loadAccount(practice){
 const [portfolio,cash,rank]=await Promise.all([
  getMyPortfolio().catch(error=>{if(error instanceof ApiError&&error.status===404)return null;throw error}),
  getGameCash(),getGameTier(),
 ]);
 const holdings={};
 for(const row of portfolio?.holdings??[]){
  if(row.symbol===practice?.stock_symbol){
   holdings.gk={q:Number(row.quantity),a:Number(row.price)};
   S.px.gk=Number(practice.stock_price);
   continue;
  }
  const key=keyOf(row.symbol)??row.symbol;
  STOCKS[key]=[row.name,SECODE[row.sector_code]||'industrial',NaN,0,row.symbol];
  S.px[key]=Number(row.current_price??row.price);
  holdings[key]={q:Number(row.quantity),a:Number(row.price),v:Number(row.current_value??row.market_value)};
 }
 S.hold=holdings;
 S.cash=Number(cash.balance);
 account={buildingValue:Number(portfolio?.current_total_value??portfolio?.total_value??0),tier:rank.tier,total:Number(rank.total_assets),next:rank.next_tier??null,nextAt:rank.next_tier_at==null?null:Number(rank.next_tier_at)};
}
async function connect(){
 if(accountBusy)return;
 R={s:'start'};
 accountBusy=true;accountError=false;draw();
 try{
  await loadTutorialState(await getTutorial());
  const checkpoint=tutorialCheckpoint[tutorial.step];
  S.tut=checkpoint.guide;
  R={s:checkpoint.route};
  ses=null;
  tutorialError='';
 }catch{accountError=true}
 finally{accountBusy=false;draw()}
 if(account&&tutorial?.step==='done')loadPrices(true);
}
async function loadTutorialState(next){
 tutorial=next;
 await loadAccount(next.step==='done'?undefined:next);
 if(next.step!=='done'){
  S.px.gk=Number(next.stock_price);
  live.add('gk');
 }
 if(next.step==='attack')tutorialCards=await getHand();
}
// POSTs advance the server once. Recovery reads its current checkpoint.
async function tutorialAction(step, action, apply){
 if(orderPending||tutorial?.step!==step)return;
 orderPending=true;tutorialError='';draw();
 try{
  const result=await action();
  await loadTutorialState(result);
  await apply(result);
 }catch{
  tutorialError='진행을 확인하지 못했어요. 서버에 저장된 단계부터 이어갈 수 있어요.';
 }finally{orderPending=false;draw()}
}
function tutorialOrder(){
 const step=tutorial.step;
 if((step!=='buy'&&step!=='sell')||R.c!=='gk'||R.n!==1||R.o!==step)return;
 const price=Number(tutorial.stock_price);
 return tutorialAction(step,()=>advanceTutorial(step),()=>{
  sfx(step==='sell'?'sell':'buy');
  R={s:'stock',c:'gk',from:'go:home',done:{tutorial:true,sell:step==='sell',first:step==='buy',
   n:STOCKS.gk[0],q:1,p:price,a:price,left:step==='buy'?1:0,...(step==='buy'?{avg:price}:{})}};
 });
}
async function placeOrder(){
 if(orderPending||!R.o)return;
 const route=R, side=route.o, key=route.c, symbol=STOCKS[key][4];
 if(!account||!live.has(key)||side==='sell'&&route.n>(S.hold[key]?.q||0))return;
 if(!symbol||!Number.isInteger(route.n)||route.n<1||route.n>1_000_000)return;
 const first=!S.hold[key];
 orderPending=true;delete route.orderError;draw();
 try{
  const {order,cash_balance}=await submitGameOrder(symbol,side,route.n);
  sfx(side==='sell'?'sell':'buy');   // 체결: 매수는 짤랑, 매도는 동전이 쏟아져요
  S.cash=Number(cash_balance);
  delete route.o;
  delete route.n;
  route.done={sell:side==='sell',first,n:order.name,q:Number(order.quantity),p:Number(order.price),a:Number(order.amount),
   pl:order.realized_pnl===null?null:Number(order.realized_pnl),fee:Number(order.fee),tax:Number(order.tax),
   at:new Date(order.created_at).toLocaleTimeString('ko-KR')};
  safeOrders.rows=null;
  try{
   await loadAccount();
   route.done.left=S.hold[key]?.q||0;
   route.done.avg=S.hold[key]?.a;
  }catch{account=null}
 }catch(error){
  route.orderError=error instanceof ApiError&&error.status===409?'현금이나 보유 수량이 부족해요'
   :error instanceof ApiError&&error.status===503?'서버에서 현재가를 확인하지 못했어요'
   :'주문 결과를 확인하지 못했어요. 재주문하기 전에 거래 내역을 확인해 주세요.';
 }finally{orderPending=false;draw()}
}
const keyOf=sym=>Object.keys(STOCKS).find(k=>STOCKS[k][4]===sym);
function applyQuotes(quotes){for(const q of quotes){const c=keyOf(q.symbol);if(!c)continue;STOCKS[c][2]=S.px[c]=Number(q.price);(S.rt??={})[c]=STOCKS[c][3]=Number(q.change_rate??0);live.add(c)}}
// 섹터·업종 목록은 DB(/stocks)에서 시가총액 순으로 10개씩 받아요. 더보기를 누르면 다음 10개를 받아요.
const SECODE={'10':'energy','20':'materials','30':'industrial','40':'mobility','50':'it','60':'finance','70':'consumer','80':'health','90':'media'},CODE=Object.fromEntries(Object.entries(SECODE).map(([c,k])=>[k,c]));
// 2단계 업종(KRICS). 섹터를 고르면 아래 한 줄로 보여요.
const lists={};let stockListTimer=0;
// 섹터·업종을 다시 고르면 처음 10개부터 보여요.
const resetLists=()=>{for(const k in lists)delete lists[k]};
const listKey=()=>R.g?'g:'+R.g:CODE[R.k]?'s:'+CODE[R.k]:'';
function more(key){
 if(!connectedAccount||!key)return;
 const l=lists[key]??={keys:[],done:false};if(l.busy||l.done)return;l.busy=true;l.err=false;
 const v=key.slice(2);
 getStocks({...(key[0]==='g'?{group_code:v}:{sector_code:v}),limit:10,offset:l.keys.length}).then(rows=>{
  const add=rows.map(s=>{let c=keyOf(s.symbol);if(!c){c=s.symbol;STOCKS[c]=[s.name,SECODE[s.sector_code]||'industrial',S.px[c]??NaN,S.rt?.[c]??0,c];(S.meta??={})[c]=STOCKS[c].slice(0,2)}return c});
  const n=l.keys.length;l.keys.push(...add.filter(c=>!l.keys.includes(c)));l.done=rows.length<10||l.keys.length===n;l.busy=false; // 새 종목이 없으면 멈춰요(offset을 모르는 예전 서버 대비)
  redrawList(key);
  const need=add.filter(c=>!live.has(c)).map(c=>STOCKS[c][4]);
  if(need.length)getPrices(need).then(({quotes})=>{applyQuotes(quotes);save();redrawList(key)},()=>{});
 },()=>{l.busy=false;l.err=true;redrawList(key)});
}
function redrawList(key){
 if(R.s==='stock'&&listKey()===key&&!orderPending&&!R.done&&!R.orderError)draw();
}
// ── 계산
const held=()=>Object.entries(S.hold).map(([k,h])=>({k,n:STOCKS[k][0],s:STOCKS[k][1],q:h.q,a:h.a,p:h.v!=null?h.v/h.q:S.px[k],v:h.v??h.q*S.px[k]})).sort((a,b)=>b.v-a.v);
const exampleRate=()=>{const base=S.hold.gk?.a??(connectedAccount?S.px.gk:STOCKS.gk[2]);return base>0?(S.px.gk/base-1)*100:0};
const bld=()=>account?.buildingValue??held().reduce((a,h)=>a+h.v,0),cost=()=>held().reduce((a,h)=>a+h.q*h.a,0),tot=()=>bld()+S.cash;
const TIERS=['브론즈','실버','골드','플래티넘','다이아몬드','영웅'],TCUT=[0,10500000,13000000,17000000,25000000,50000000]; // 임시 구간
const TIER_NAMES={bronze:'브론즈',silver:'실버',gold:'골드',platinum:'플래티넘',diamond:'다이아몬드',master:'마스터'};
const tier=()=>account?TIER_NAMES[account.tier]??account.tier:TIERS[TCUT.filter(c=>tot()>=c).length-1];
const myHold=()=>{const b=bld();return held().map(h=>[h.n,h.s,h.v/b*100,h.k])};
// ── 부품
const btn=(t,a,p='pri',x='')=>`<button type="button" class="ff-btn ff-btn--${p}" data-a="${a}" ${x}>${t}</button>`;
const host=(t,back,r='',backLabel='뒤로')=>t||back||r?`<div class="ff-host">${back?`<button type="button" class="bk" data-a="${back}" aria-label="${backLabel}">${ic(I.back,16)}</button>`:''}${t}${r}</div>`:'';
const brand=webview?'':'FortFolio';
// 홈·학습·전투가 같이 쓰는 위쪽 줄: 마을 위에 떠 있는 둥근 단추와 이름표. mode는 내 마을과 다른 곳임을 알리는 표시예요.
const MODES={visit:['방문','learn'],raid:['원정','attack'],practice:['연습','learn']};
const hud=(title,{back,backLabel='뒤로',mode,right=''}={})=>{const [badge,icon]=MODES[mode]??[];
 return `<header class="ff-hud"${mode?` data-mode="${mode}"`:''}>${back?`<button type="button" class="ff-hud-btn" data-a="${back}" aria-label="${backLabel}">${ic(I.back,20)}</button>`:''}<h1 class="ff-hud-title">${icon?`<span class="ff-hud-emblem" aria-hidden="true">${ic(I[icon],18)}</span>`:''}<span class="ff-hud-name">${title}</span>${badge?`<em class="ff-hud-badge">${badge}</em>`:''}</h1>${right?`<div class="ff-hud-tools">${right}</div>`:''}</header>`};
const homeBtn=()=>`<button type="button" class="ff-hud-btn" data-a="go:home" aria-label="내 마을로">${ic(I.home,20)}</button>`;
// 화면에는 안 보이고 화면 읽기 프로그램만 읽는 진행 상태
const quietStatus=t=>`<p class="sr-only" role="status">${t}</p>`;
const pg=(t,back,b,f='',cls='')=>host(t,back)+`<div class="pg ${cls}">${b}</div>`+(f?`<div class="pf">${f}</div>`:'');
const st=(t,back,v,inn,cls='')=>host(t,back)+`<div class="ff-stage ${cls}"><div class="ff-village">${v}</div>${inn}</div>`;
const pop=(b,close='close',x='')=>`<div class="scrim" data-a="${close}"></div><div class="ff-popsheet ${x}" role="dialog" aria-modal="true">${b}</div>`;
// 전체 화면 대신 마을 위에 뜨는 가운데 팝업. 위아래로 마을이 보여요.
const dialog=(title,close,body,foot='')=>`<div class="ff-stage ff-dialogstage"><div class="ff-village" aria-hidden="true">${myVillage({layout:'home'})}</div><div class="scrim" ${close?`data-a="${close}"`:''}></div><section class="ff-pop ff-dialog" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header><h3>${esc(title)}</h3>${close?`<button type="button" class="ff-dialog-x" data-a="${close}" aria-label="닫기">✕</button>`:''}</header><div class="ff-dialog-body">${body}</div>${foot?`<div class="ff-dialog-foot">${foot}</div>`:''}</section></div>`;
const card=(h,b)=>`<section class="ff-card2">${h?`<h4>${h}</h4>`:''}${b}</section>`;
const ln=(a,b,c,d,act)=>`<${act?'button type="button"':'div'} class="ln" ${act?`data-a="${act}"`:''}><span><b>${a}</b>${b?`<small>${b}</small>`:''}</span><span>${c}${d||''}</span></${act?'button':'div'}>`;
const kv=o=>`<div class="kv2">${o.map(([a,b,c])=>`<span>${a}<b class="${c||''}">${b}</b></span>`).join('')}</div>`;
// m: 마을 가치의 변화율. 내리면 피해율(양수), 오르면 변화로 보여준다
const dmg=m=>r1(m)>0?['마을 변화',sg(m),'up']:['피해율',Math.abs(r1(m)).toFixed(1)+'%',r1(m)<0?'down':''];
const note='<span class="mut ctr">교육용 모의 결과예요</span>';
// 키우마 자세별 이미지
const poseUrl = p => new URL(`./img/pose-${p}.png`, import.meta.url).href;
const km = (p = 'hello') => `<img src="${p==='wait'?waitPose:poseUrl(p)}" data-pose="${p}" alt="키우마">`;
['hello', 'point', 'cheer', 'worry', 'think'].forEach(p => new Image().src = poseUrl(p));
// 종목별 영향 + 세 몫(시장·업종·종목). 시제품 영향률은 업종 값뿐이라 시장 몫=코스피 평균, 업종 몫=나머지, 종목 몫=0이에요
// 서버 결과(imp·why를 넘김)는 세 몫이 없어 막대를 빼고, 시제품 영향률일 때만 보여 줘요
const hitList=(f,h,imp,why)=>{const demo=!imp;imp??=x=>impact(f,x[0],x[1]);why??=(x,v)=>reason(f,x[1],v);const W=r100(h.map(x=>x[2])),mk=demo?kospi(f):0;return (demo?splitKey:'')+`<div>${h.map((x,i)=>({x,w:W[i],v:imp(x)})).sort((a,b)=>a.x[2]*a.v-b.x[2]*b.v).map(({x,w,v})=>ln(x[0],why(x,v),`<b class="${cl(v)}">${sg(v)}</b>`,`<small>비중 ${w}%</small>`)+(demo?splitBar({market:mk,sector:v-mk,stock:0},'시제품 예시'):'')).join('')}</div>`};
// ── 게임 화면
const V={};
let street;
function streetMarkup(input){
 street=districtStreet(input);
 return street.markup;
}
// 아치형 타이틀: Fort는 밝은 분홍, Folio는 흰색. 뒤의 남색 글자가 두께가 돼요.
const launchLogo=`<svg viewBox="0 0 800 260" role="img" aria-label="FortFolio"><path id="ffArcSide" d="M40 231 Q400 135 760 231" fill="none"/><path id="ffArc" d="M40 216 Q400 120 760 216" fill="none"/><text fill="#16213e"><textPath href="#ffArcSide" startOffset="50%">FortFolio</textPath></text><text><textPath href="#ffArc" startOffset="50%"><tspan fill="#ff6fae">Fort</tspan><tspan fill="#fff">Folio</tspan></textPath></text></svg>`;
V.start=()=>`<div class="ff-stage ff-launch">
 <div class="ff-village" aria-hidden="true">${streetMarkup({holdings:exampleHoldings,cash:0,layout:'launch'})}</div>
 <div class="ff-launch-head"><h1 class="ff-launch-logo">${launchLogo}</h1></div>
 <div class="ff-launch-copy">${btn('시작하기','begin')}</div>
 </div>`;
// 보유·현금과 별도로 업종 자리 순서를 저장해요.
function villagePlan(positions,hit){
  const holdings=Object.entries(positions).map(([id,h])=>{
   const [name,sector]=STOCKS[id];
   return {id,name,sector,qty:h.q,value:h.v??h.q*S.px[id],change:typeof hit==='function'?hit(id):hit?impact(hit,name,sector):undefined};
  });
  const active=[...new Set(holdings.map(h=>h.sector))];
  const seats=(S.seats||[]).map(sector=>active.includes(sector)?sector:null);
  // 전량 매도로 비어 버린 자리는, 그보다 먼 자리의 업종이 가장 가까운 것부터 옮겨 와 채워요.
  const closeness=i=>[4,0,1,2,3,6,5,7,8,9][i]??i;
  const vacated=seats.flatMap((sector,i)=>sector==null&&S.seats?.[i]!=null?[i]:[]).sort((x,y)=>closeness(x)-closeness(y));
  for(const spot of vacated){
   let far=-1;
   seats.forEach((sector,i)=>{if(sector!=null&&(far<0||closeness(i)>closeness(far)))far=i});
   if(far<0||closeness(far)<=closeness(spot))break;
   seats[spot]=seats[far];seats[far]=null;
  }
  while(seats.length&&seats.at(-1)==null)seats.pop();
  for(const sector of active)if(!seats.includes(sector)){
   const vacancy=seats.indexOf(null);
   if(vacancy<0)seats.push(sector);else seats[vacancy]=sector;
  }
  return {holdings,seats};
}
function myVillage({layout='home',interactive=false,hit}){
  const {holdings,seats}=villagePlan(S.hold,hit);
  S.seats=seats;save();
  return streetMarkup({holdings,cash:S.cash,interactive,seats,layout,tutorial:layout==='home'&&S.tut!=null});
}
const homeScreen = () => {
 const open = R.s === 'acct' || R.s === 'log' && R.from !== 'home' || R.s === 'tier' && R.from === 'acct';
 const holdings = held();
 const weights = r100(holdings.map(h => h.v));
 const buildingValue = bld();
 const purchaseValue = cost();
 const rows = holdings.map((holding, i) => ({
  code: holding.k, name: holding.n, sector: SEC[holding.s], color: secColor(holding.s), qty: holding.q,
  value: holding.v, rate: (holding.p / holding.a - 1) * 100, weight: weights[i],
 }));
 return {
  open,
  village: myVillage({interactive:!open}),
  villageName: (connectedAccount ? accountVillageName : S.name) || '내 마을',
  renameVillage: S.tut==null ? name=>{
   if(connectedAccount){
    accountVillageName=name;
    try{localStorage.setItem(villageNameKey,name)}catch{}
   }else{
    S.name=name;
    save();
   }
   draw();
   $('.ff-home-name')?.focus({preventScroll:true});
  } : undefined,
  alerts: S.tut == null ? (S.atks || []).filter(a => !a.seen).length : 0,
  cash: S.cash,
  buildingValue,
  profit: buildingValue - purchaseValue,
  profitRate: purchaseValue ? (buildingValue - purchaseValue) / purchaseValue * 100 : 0,
  tier: tier(),
  scope: S.scope,
  canLogout: connectedAccount && !debugUser,
  holdings: rows,
  tutorialHolding: S.tut===13 ? rows.find(holding=>holding.code==='gk') : undefined,
 };
};
// 받은 공격. 시제품은 튜토리얼 뒤 첫 매수 때 예시 기록을 만들고, 피해는 그때 구성으로 고정해 계산한다
const attack=()=>{if(connectedAccount)return;if(S.atk){S.atks??=[{who:'노란 마을 14',f:S.atk.f,h:S.atk.h,t:Date.now(),seen:!!S.seen}];S.atk=null;save()}if(S.atks||S.tut!=null||!held().length)return;const h=myHold();S.atks=[['노란 마을 14','rate',0],['바다 마을 08','oil',1],['별빛 마을 57','chip',3]].map(([who,f,ago])=>({who,f,h,t:Date.now()-ago*864e5,seen:ago>0}));save()};
const when=t=>{const d=new Date(t),n=new Date(),k=Math.round((new Date(n.getFullYear(),n.getMonth(),n.getDate())-new Date(d.getFullYear(),d.getMonth(),d.getDate()))/864e5);return k<1?'오늘':k===1?'어제':`${d.getMonth()+1}월 ${d.getDate()}일`};
const demoAlerts=()=>S.atks?.length?S.atks.map((a,i)=>{
 const x=dmg(total(a.f,a.h));
 return `<button type="button" class="ln" data-a="alertd:${i}" aria-label="${esc(a.who)} 상세보기${a.seen?'':', 안 읽음'}">
  <span><b>${esc(a.who)}${a.seen?'':'<i class="attack-unread" aria-hidden="true"></i>'}</b><small>${when(a.t)}</small></span>
  <span>${x[0]} <b class="${x[2]}">${x[1]}</b></span></button>`;
}).join(''):'받은 공격이 없어요';
V.alerts=()=>({body:card('',connectedAccount
 ?receivedError?'기록을 불러오지 못했어요':received?received.map(row=>ln(esc(row.attacker_id),esc(row.card_name),sg(Number(row.weighted_return_pct)*100),'','serverAttack:'+esc(row.id))).join('')||'받은 공격이 없어요':'기록을 불러오는 중이에요'
 :demoAlerts())});
V.serverAttack=()=>({back:'go:alerts',body:card('',attackDetail===undefined?'결과를 불러오는 중이에요':!attackDetail?'결과를 불러오지 못했어요':`<b>${sg(Number(attackDetail.weighted_return_pct)*100)}</b>`+attackDetail.card_results.flatMap(row=>row.impact_details).map(row=>ln(esc(row.name),esc(row.reason),sg(row.impact_pct*100))).join(''))});
// 섹터별 내 비중과 손익(%p). ETF는 담은 업종으로 나눈다
const bySec=(f,h)=>{const o={};h.forEach(x=>Object.entries(mixOf(x[0],x[1])).forEach(([s,p])=>{o[s]??={w:0,v:0};o[s].w+=x[2]*p/100;o[s].v+=x[2]*p/100*IMP[f][K.indexOf(s)]/100}));return o};
// 이 공격이 알려주는 것: 쏠림, 시장과의 차이, 버틴 곳, 회복, 약한 위기
const lessons=(f,h)=>{
 const m=total(f,h),k=kospi(f),o=bySec(f,h),loss=Object.entries(o).filter(x=>x[1].v<0).sort((a,b)=>a[1].v-b[1].v),sum=loss.reduce((a,x)=>a+x[1].v,0),top=loss[0],out=[];
 if(top){const share=Math.round(top[1].v/sum*100),w=Math.round(top[1].w),n=h.filter(x=>mixOf(x[0],x[1])[top[0]]).length;out.push([`손실의 ${share}%가 ${SEC[top[0]]}에서 났어요`,`건물 비중은 ${w}%예요. `+(share>w+10?'비중보다 손실이 커서, 이 위기에 특히 약한 업종이에요.':n>1?`종목이 ${n}개여도 같은 업종이면 함께 흔들려요.`:'비중이 큰 곳이 흔들리면 마을 전체가 흔들려요.')])}
 const d=m-k,gapS=Object.keys(MW).map(s=>{const w=o[s]?.w||0;return [s,w,(w-MW[s])/100*(IMP[f][K.indexOf(s)]-k)]}).sort((a,b)=>d<0?a[2]-b[2]:b[2]-a[2])[0];
 if(Math.abs(d)>=.05)out.push([`코스피보다 ${Math.abs(r1(m)-r1(k)).toFixed(1)}%p ${d<0?'더':'덜'} 흔들렸어요`,`가장 큰 이유는 ${SEC[gapS[0]]} 비중이에요. 내 마을 ${Math.round(gapS[1])}%, 코스피 ${MW[gapS[0]]}%.`]);
 const best=h.map(x=>[x[0],impact(f,x[0],x[1]),x[1]]).sort((a,b)=>b[1]-a[1])[0];
 if(h.length>1&&top&&best[1]>m+.05)out.push([`${best[0]} 건물은 ${best[1]>.05?sg(best[1])+' 올랐어요':best[1]>-.05?'그대로였어요':'가장 덜 내렸어요'}`,'같은 위기도 업종마다 다르게 와요. 서로 다른 때 흔들리는 종목이 섞이면 충격이 줄어요.']);
 if(r1(m)<0)out.push([`되찾으려면 ${(m/(-100-m)*100).toFixed(1)}% 올라야 해요`,`${Math.abs(r1(m)).toFixed(1)}% 내린 뒤에는 남은 돈이 줄어서, 같은 %만큼 올라도 원래 금액이 안 돼요.`]);
 return out};
V.alertd=()=>{const a=S.atks?.[R.i];if(!a)return V.alerts();const f=a.f,m=total(f,a.h),x=dmg(m),z=weigh(f,a.h),all=Object.keys(CARD).map(c=>[c,total(c,a.h)]).sort((p,q)=>p[1]-q[1]),rank=all.findIndex(c=>c[0]===f)+1,list=[...new Set([all[0],all[1],all.find(c=>c[0]===f),all.at(-1)])].sort((p,q)=>p[1]-q[1]);
 return {back:'go:alerts',body:card(`${esc(a.who)}<small>${when(a.t)}</small>`,`<b>${CARD[f][0]}</b><span class="mut">${CARD[f][1]}</span><div class="hit"><div><span class="mut">${x[0]}</span><div class="big ${x[2]}">${x[1]}</div></div>${km('worry')}</div>${bars([['코스피',kospi(f),1],['내 마을',m]])}<span class="mut">내 자산은 줄지 않아요</span>`)
 +card('어떤 영향을 받았나',hitList(f,a.h))
 +card('이 공격에서 알 수 있는 것',`<ol class="ins">${lessons(f,a.h).map(l=>`<li><b>${l[0]}</b><span>${l[1]}</span></li>`).join('')}</ol>`)
 +card('다른 위기가 온다면',`<div>이 공격은 ${all.length}가지 위기 중 내 마을에 <b>${rank}번째</b>로 아파요</div>`+`<div class="wide">${bars(list.map(c=>[CARD[c[0]][0],c[1],c[0]!==f]))}</div>`)
 +z.html
 +card('스트레스 테스트란',`<div class="say">${km('point')}<p>위기가 온 것처럼 미리 흔들어 보고 <b>어디가 약한지</b> 찾는 거예요. 앞날을 맞히는 예측은 아니에요.</p></div>`)+note,foot:held().length?btn('내 마을 스트레스 테스트','retest:'+f):''}};

const SHOP_SECTORS=['it','mobility','finance','health','industrial','materials','energy','consumer','media','etf'];
const shopTabs=tab=>`<div class="seg shop-tabs">${[['acct','build','내 건물'],['buy','store','상점']].map(([key,icon,label])=>
 `<button type="button" data-a="tv:${key}" aria-pressed="${key===tab}">${ic(I[icon],17)}${label}</button>`
).join('')}</div>`;
const shopSectors={...SEC,finance:'금융·부동산'};
const shopTitle=title=>`<span class="shop-title">${esc(title)}</span>`;
const shopIcon=sector=>`<i class="sic" style="--c:${secColor(sector)}">${ic(sector==='etf'?'M4 4h7v7H4z|M13 4h7v7h-7z|M4 13h7v7H4z|M13 13h7v7h-7z':I[sector],13)}</i>`;
const shopArt=(sector,height=96,width=120)=>{
 const column=(ZONES[sector]??ZONES.industrial).atlas;
 const [left,top,right,bottom]=approvedBounds[column][1], w=right-left,h=bottom-top;
 const factor=Math.min(height/Math.max(h,330),width/Math.max(w,262));
 const px=value=>(value*factor).toFixed(1)+'px';
 return `<span class="plot" style="--c:${sector==='etf'?'var(--brand)':secColor(sector)};--ax:${px(171-left)};--ay:${px(518-top)};--pw:${px(284)}"><i class="bart" aria-hidden="true" style="width:${px(w)};height:${px(h)};background-image:url(${approvedAtlas});background-size:${px(3420)} ${px(1908)};background-position:${px(-(column*342+left))} ${px(-(636+top))}"></i></span>`;
};
const cashTag=()=>`<span class="r cash" aria-label="현금 ${won(S.cash)}"><i aria-hidden="true">₩</i><b>${won(S.cash)}</b></span>`;
const shopTile=(sector,action,name,art)=>`<button type="button" class="bd" data-a="${action}">${art??shopArt(sector,74,100)}<span class="cap">${art?'':shopIcon(sector)}<b>${esc(name)}</b></span></button>`;
function shopFirm(c){
 const [name]=STOCKS[c],h=S.hold[c],p=S.px[c],ready=p>0&&(!connectedAccount||live.has(c));
 const change=ready?(c==='gk'?exampleRate():STOCKS[c][3]):0;
 const selected=R.s==='stock'&&R.c===c;
 const ownership=h?`<small>${num(h.q)}주 보유${selected&&h.a>0?' · 평단 '+won(h.a):''}</small>`:'';
 return `<button type="button" class="firm" data-a="stock:${c}" aria-pressed="${selected}"><span><b>${esc(name)}</b>${ownership}</span><span class="pr"><b>${ready?'1주 '+won(p):'시세 확인 중'}</b>${ready?`<small class="${cl(change)}">${sg(change)}</small>`:''}</span></button>`;
}
function productVillage(k){
 const selected=R.c&&STOCKS[R.c];
 // 보유 내역을 불러오지 못했으면 예시 마을을 내 마을처럼 보여주지 않아요.
 if(connectedAccount&&S.tut==null&&!account)return '<p class="ff-st-error" role="alert">내 마을을 불러오지 못했어요</p>';
 if(selected&&!R.done&&(!S.hold[R.c]||S.tut==null)){
  const owned=S.hold[R.c];
  const price=S.px[R.c]??selected[2];
  const value=price>0?price*(R.n??1):1_000_000;
  const plan=villagePlan(owned?S.hold:{...S.hold,[R.c]:{v:value}});
  return streetMarkup({...plan,cash:S.cash,layout:'product-preview',previewId:R.c})
   +`<span class="ff-vtag">${esc(selected[0])} ${owned?num(owned.q)+'주':'미리보기'}</span>`;
 }
 const holdings=held();
 const owned=selected?holdings.filter(h=>h.k===R.c):holdings.filter(h=>h.s===k&&h.k!=='gk');
 const value=bld();
 const fallback={id:R.c||k,name:selected?.[0]??shopSectors[k],sector:k,value:1_000_000,level:2};
 const products=owned.length?owned.map(h=>{
  const weight=100*h.v/(value||1);
  return {id:h.k,name:h.n,sector:h.s,value:h.v,level:weight<10?1:weight<=25?2:3};
 }):[fallback];
 const tag=selected?`${selected[0]} ${owned.length?owned[0].q+'주':'미리보기'}`:owned.length?'보유 '+owned.length+'채':'';
 return streetMarkup({holdings:products,cash:0,layout:'product'})+(tag?`<span class="ff-vtag">${esc(tag)}</span>`:'');
}
// 매매. 전일 종가는 현재가와 등락률로 계산해요. 연습 종목 차트만 예시예요
const unit=(c,p)=>STOCKS[c][1]==='etf'?(p<2000?1:5):p<2000?1:p<5000?5:p<20000?10:p<50000?50:p<200000?100:p<500000?500:1000;
const quote=c=>{const p=S.px[c],b=c==='gk'?STOCKS[c][2]:p/(1+STOCKS[c][3]/100),t=unit(c,b),prev=Math.round(b/t)*t;return {p,prev,d:p-prev,r:(p-prev)/prev*100}};
const num=n=>Math.round(n).toLocaleString(),seed=c=>[...c].reduce((a,x)=>a*31+x.charCodeAt(),7);
// 서버 조회와 모의 장부는 종목을 공급하고, 목록·시트는 같은 화면을 써요.
// 고른 종목 바로 밑에 매매 창을 펼쳐요. 새로 고른 종목일 때만 펼치는 연출을 줘요
let unfolded=null,shopUp=false,shopDragEnd=0;
const reducedMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
// 상점 목록 시트는 상단바 바로 아래까지 펼치거나 다시 내려요. 높이가 바뀌는 걸 이어서 보여 줘요
function setShopUp(up){
 const before=$('.shopsheet')?.offsetHeight;
 shopUp=up;draw();
 const sheet=$('.shopsheet');
 if(sheet&&before&&!reducedMotion())sheet.animate([{height:before+'px'},{height:sheet.offsetHeight+'px'}],{duration:220,easing:'ease-out'});
}
function shopFirms(panel=''){
 const key=listKey(),l=lists[key];
 if(connectedAccount&&key&&!l){
  clearTimeout(stockListTimer);
  stockListTimer=setTimeout(()=>more(key),0);
 }
 const groups=connectedAccount?GROUPS[CODE[R.k]]||[]:[];
 const groupControls=groups.length>1?`<div class="grow" role="group" aria-label="업종">${[['','전체'],...groups].map(([g,n])=>`<button type="button" data-a="grp:${g}" aria-pressed="${g===(R.g||'')}">${n}</button>`).join('')}</div>`:'';
 const keys=connectedAccount?(l?.keys??[]):BASE.filter(c=>R.k?STOCKS[c][1]===R.k&&c!=='gk':c===R.c);
 const codes=R.c&&!keys.includes(R.c)?[R.c,...keys]:keys;
 const loading=connectedAccount&&key&&(!l||l.busy);
 const footer=l?.err?btn('다시 불러오기','more','flat'):loading?'<p role="status">종목을 불러오는 중이에요</p>':l&&!l.done?btn('더보기','more','flat'):'';
 const empty=!codes.length&&!footer?'<p class="shop-empty" role="status">찾는 종목이 없어요</p>':'';
 return groupControls+`<div class="firms" role="group" aria-label="회사 선택">${codes.map(c=>c===R.c&&panel?`<div class="firm-pick">${shopFirm(c)}<div class="shop-trade${unfolded!==c?' unfold':''}">${panel}</div></div>`:shopFirm(c)).join('')}${empty}${footer}</div>`;
}
function shopCatalog(){
 const housePlot=`<span class="plot" style="--c:${secColor('industrial')}"><img class="shop-house" src="${tutorialHouse}" alt=""></span>`;
 const tiles=S.tut!=null?shopTile('industrial','stock:gk',STOCKS.gk[0],housePlot):SHOP_SECTORS.filter(k=>!connectedAccount||CODE[k]).map(k=>shopTile(k,'kind:'+k,shopSectors[k])).join('');
 return `<div class="shelf">${tiles}</div>`;
}
function shopHolding(h){
 const rate=h.a>0&&h.p>0?(h.p/h.a-1)*100:null;
 return `<div class="own">
  <button type="button" class="own-i" data-a="stock:${h.k}">
   <span class="own-line"><b title="${esc(h.n)}">${esc(h.n)}</b><strong>${h.p>0?won(h.p)+'<small>/주</small>':'—'}</strong></span>
   <span class="own-line own-line--meta"><small>${num(h.q)}주 보유</small><b class="${cl(rate)}">${rate==null?'—':sg(rate)}</b></span>
  </button>
  <div class="own-b">${btn('더 짓기','quick:buy:'+h.k,'buy',`aria-label="${esc(h.n)} 더 짓기"`)}${btn('팔기','quick:sell:'+h.k,'flat',`aria-label="${esc(h.n)} 팔기"`)}</div>
 </div>`;
}
function shopHoldings(){
 const hs=held().map(h=>({...h,p:S.px[h.k]>0?S.px[h.k]:h.p}));
 if(!hs.length)return `<div class="noitem">${km('build')}<b>보유 종목이 없어요</b><span class="mut">상점에서 첫 건물을 지어 보세요</span>${btn('건물 둘러보기','tv:buy')}</div>`;
 const marketValue=hs.reduce((sum,h)=>sum+(h.p>0?h.p*h.q:h.v),0);
 const basis=cost(), profit=marketValue-basis;
 const rate=basis?profit/basis*100:0;
 const groups={};
 for(const h of hs)(groups[h.s]??=[]).push(h);
 return `<section class="worth" aria-label="보유 건물 요약">
  <span class="worth-total"><small>총 평가가치</small><b>${won(marketValue)}</b></span>
  <span><small>평가손익</small><b class="${cl(profit)}">${swon(profit)}</b></span>
  <span><small>수익률</small><b class="${cl(rate)}">${sg(rate)}</b></span>
 </section>`
  +Object.entries(groups).map(([sector,items])=>`<section class="grp" role="group" aria-label="${esc(shopSectors[sector]??sector)}">
   ${shopArt(sector,82,80)}<div class="grp-body">${items.map(shopHolding).join('')}</div>
  </section>`).join('');
}
V.trade=()=>{
 const tutorial=S.tut!=null,tab=tutorial?'buy':R.tv||'buy',own=tab==='acct';
 return host(shopTitle(own?'내 건물':'건물 상점'),'go:home',cashTag())
  +`<div class="pg shop${own?' shop-mine':''}">${own?shopHoldings():shopCatalog()}</div>`
  +(tutorial?'':`<div class="pf shopnav">${shopTabs(tab)}</div>`);
};
// 실제 분봉(백엔드 /charts, 키움). 마지막 거래일만 그려요. 서버가 30초마다 새로 받아서 그보다 자주 묻지 않아요.
const charts={};
function loadChart(c){
 const code=STOCKS[c][4],o=charts[c];
 if(!code||o?.busy||(o&&Date.now()-o.at<30000))return;
 charts[c]={...o,busy:1};
 const done=v=>{
  charts[c]={...v,at:Date.now()};
  if(R.s==='stock'&&R.c===c&&$('.shop-chart-body'))$('.shop-chart-body').innerHTML=chart(c);
 };
 getChart(code).then(({candles})=>{const d=candles.at(-1)?.time.slice(0,10);done({pts:candles.filter(k=>k.time.startsWith(d)).map(k=>[Date.parse(k.time),Number(k.close),k.time.slice(11,16)])})},()=>done({pts:o?.pts,err:1}));
}
const chart=c=>{const x=quote(c);let P,t='';if(!x.p)return '<div class="chw">시세를 불러오는 중이에요</div>';
 if(c==='gk'){const n=40,a=Math.max(Math.abs(x.d),x.p*.006),s=seed(c)%9;P=Array.from({length:n},(_,i)=>{const t=i/(n-1);return [t*222,x.prev+x.d*t+a*Math.sin(Math.PI*t)*(.22*Math.sin(t*11+s)+.12*Math.sin(t*29+s*2))]})}
 else{loadChart(c);const k=charts[c],p=k.pts;if(!p?.length)return `<div class="chw">${k.err?'차트를 불러오지 못했어요':p?'오늘 거래가 없어요':'차트를 불러오는 중이에요'}</div>`;const a=p[0][0],b=p.at(-1)[0];P=p.map(q=>[(q[0]-a)/(b-a||1)*222,q[1]]);t=`<div class="chx"><span>${p[0][2]}</span><span>${p.at(-1)[2]}</span></div>`}
 const ys=P.map(q=>q[1]),lo=Math.min(...ys,x.prev),hi=Math.max(...ys,x.prev),Y=v=>(14+(hi-v)/(hi-lo||1)*92).toFixed(1),pt=P.map(q=>`${q[0].toFixed(1)},${Y(q[1])}`).join(' '),[ex,ey]=P.at(-1),col=x.d>0?'var(--up)':x.d<0?'var(--down)':'var(--ink-muted)',py=+Y(x.prev);
 return `<span class="chl">전일 ${num(x.prev)}</span><svg class="cht" viewBox="0 0 226 120" role="img" aria-label="${c==='gk'?'예시 차트':'분봉 차트'}, 전일 ${won(x.prev)}, 현재 ${won(x.p)}"><polygon points="0,120 ${pt} ${ex.toFixed(1)},120" fill="${col}" opacity=".08"/><path d="M0 ${py}H226" stroke="var(--ash)" stroke-dasharray="3 3"/><polyline points="${pt}" fill="none" stroke="${col}" stroke-width="1.8" stroke-linejoin="round"/><circle cx="${ex.toFixed(1)}" cy="${Y(ey)}" r="3" fill="${col}"/></svg>${t}`};
const dealRow=(label,value,style='')=>`<div class="${style}"><span>${label}</span><b>${value}</b></div>`;
function order(){
 const c=R.c,p=S.px[c],h=S.hold[c],sell=R.o==='sell',q=R.n,a=q*p;
 const max=sell?h?.q||0:p>0?Math.min(1_000_000,Math.floor(S.cash/p)):0;
 const open=connectedAccount||S.market||c==='gk';
 const err=R.orderError||(orderPending?'주문 결과를 기다리고 있어요':null)||(!account&&connectedAccount?'계좌를 다시 불러와 주세요':null)||(!(p>0)||connectedAccount&&!live.has(c)?(connectedAccount?'시세를 불러오는 중이에요':'가격을 확인할 수 없어요')
  :!open?'지금은 상점 이용 시간이 아니에요':!sell&&max<1?'현금이 부족해요':!sell&&q>max?`현금이 ${won(a-S.cash)} 부족해요`:'');
 const action=sell?`${q}주 팔기`:h?`${q}주 더 짓기`:'내 마을에 짓기';
 const tabs=h&&!guidedServer()?`<div class="seg" aria-label="거래 종류">${[['buy','더 짓기'],['sell','팔기']].map(([side,label])=>`<button type="button" data-a="order:${side}" aria-pressed="${side===R.o}" ${orderPending?'disabled':''}>${label}</button>`).join('')}</div>`:'';
 const qty=`<div class="qty"><div class="step"><button type="button" data-a="qty:-1" aria-label="줄이기">−</button><span class="num" aria-live="polite">${q}주</span><button type="button" data-a="qty:1" aria-label="늘리기">+</button></div>
 <button type="button" class="word" data-a="qty:+10">10주</button><button type="button" class="word" data-a="qty:+max">${sell?'전량':'최대'}</button></div>`;
 return tabs+(guidedServer()?'<p class="mixline">연습 거래 · 1주</p>':qty)+(connectedAccount&&!guidedServer()?'<small class="mut">시장가 주문 · 실제 체결가와 다를 수 있어요</small>':'')
  +(err?`<p class="oerr" role="status">${esc(err)}</p>`:'')
  +btn(`${action}${p>0?' · '+won(a):''}`,'fill',R.o,err||q<1||q>max?'disabled':'');
}
function filled(){
 const d=R.done,side=d.sell?'sell':'buy',first=!d.sell&&(connectedAccount?d.first:d.left===d.q);
 const title=d.sell?'팔았어요':first?'건설 완료!':'증축 완료!';
 const message=d.sell?'를 팔았어요':first?'로 건물을 지었어요':'를 더 지었어요';
 return `<div class="say">${km(d.sell?'wait':'cheer')}<p><b class="head">${title}</b>${esc(d.n)} ${d.q}주${message}</p></div>
 <div class="orows">${dealRow(d.sell?'받은 금액':'건설 비용',won(d.a),'tt')}${dealRow('1주 체결가',won(d.p))}
 ${d.sell&&d.pl!=null?dealRow('실현 손익',swon(d.pl),cl(d.pl)):d.avg!=null?dealRow('평균 매수가',won(d.avg)):''}
 ${connectedAccount&&!d.tutorial?dealRow('수수료',won(d.fee))+dealRow('세금',won(d.tax))+(!account?'<p role="status">체결됐어요. 계좌를 다시 불러와 주세요.</p>':''):''}
 ${d.left!=null?dealRow('보유 수량',d.left+'주'):''}${dealRow('남은 현금',won(S.cash))}</div>
 <div class="row2">${btn('내 마을 보기','go:home','flat')}${btn('확인','close',side)}</div>`;
}
V.stock=()=>{
 const c=R.c,k=c?STOCKS[c][1]:R.k,h=c&&S.hold[c];
 const title=c==='gk'?STOCKS[c][0]:shopSectors[k]+' 건물';
 const tape=c&&connectedAccount&&!guidedServer()?`<details class="shop-chart"${R.chartOpen?' open':''}><summary>시세 차트</summary><div class="shop-chart-body">${chart(c)}</div></details>`:'';
 const mix=c&&MIX[STOCKS[c][0]]?`<p class="mixline">담은 업종 ${Object.entries(MIX[STOCKS[c][0]]).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([s,w])=>`<span>${shopSectors[s]} ${w}%</span>`).join(' · ')}</p>`:'';
 const actions=c?`<div class="row2">${h?btn('팔기','order:sell','sell'):''}${guidedServer()&&h?'':btn(h?'더 짓기':'짓기','order:buy','buy')}</div>`:'';
 return host(shopTitle(title),R.from||'go:trade',cashTag())+`<div class="ff-stage shop-detail"><div class="ff-village">${productVillage(k)}</div>
 <section class="ff-popsheet shopsheet${R.done?' shop-filled':shopUp?' shop-up':''}"${R.done?' role="status"':''}>${R.done?filled():`<button type="button" class="shop-grab" data-a="shopUp" aria-label="${shopUp?'목록 내리기':'목록 끌어올리기'}" aria-expanded="${shopUp}"></button>`+shopFirms(c&&mix+tape+(R.o?order():actions))}</section></div>`;
};
const demoLog=()=>S.log.map(l=>ln(`${esc(l.n)} ${esc(l.q)}주`,esc(l.t),`<b>${won(l.a)}</b>`,l.pl!=null?`<small class="${cl(l.pl)}">실현 ${swon(l.pl)}</small>`:'')).join('');
V.log=()=>({body:card('',(connectedAccount
 ?safeOrders.busy?'<span role="status">거래를 불러오는 중이에요</span>':safeOrders.error?btn('다시 불러오기','retryOrders'):safeOrders.rows?.map(row=>ln(esc(row.name),row.side==='buy'?'매수':'매도',won(Number(row.amount)),`<small>${Number(row.quantity)}주</small>`)).join('')
 :demoLog())||'<span class="mut">거래 내역이 없어요</span>')});
// 티어 설명과 순위. 순위는 서버에 집계가 없어서 지어내지 않고 '미집계'로 보여요.
V.tier=()=>{
 const now=tier(),total=account?.total??tot();
 let next=null,nextAt=null;
 if(account){next=account.next?TIER_NAMES[account.next]??account.next:null;nextAt=account.nextAt}
 else if(!connectedAccount){const i=TIERS.indexOf(now);next=TIERS[i+1]??null;nextAt=TCUT[i+1]??null}
 const left=nextAt!=null?Math.max(0,nextAt-total):null;
 const ladder=!connectedAccount?card('티어 구간',TIERS.map((t,i)=>ln(t===now?`${t} <small class="tier-me">지금</small>`:t,'',`${won(TCUT[i])}부터`)).join('')+'<span class="mut">모의 게임의 임시 구간이에요</span>'):'';
 return {body:card('',`<div class="tier-now"><span class="tier">${esc(now)}</span><span><small>총자산</small><b>${won(total)}</b></span></div>`
  +ln('다음 티어',next?`${won(left)} 더 모으면`:'',next?`<b>${esc(next)}</b>`:'<b>최고 티어예요</b>')
  +ln('내 순위',connectedAccount?'순위 집계가 아직 열리지 않았어요':'모의 게임은 순위를 매기지 않아요','<b class="mut">미집계</b>'))
  +card('티어란',`<p class="tier-desc">총자산(건물 평가가치 + 현금)이 늘면 티어가 올라요. 학습 보상과 건물 가치가 함께 반영돼요.</p>`)
  +ladder};
};
// 홈 건물 정보창의 더 짓기·팔기: 상점으로 가지 않고 마을 위 팝업에서 바로 주문해요.
function homeOrder(c,o){
 if(connectedAccount&&!live.has(c)&&STOCKS[c]?.[4])getPrices([STOCKS[c][4]]).then(({quotes})=>{
  applyQuotes(quotes);save();
  if(R.s==='order'&&R.c===c&&!orderPending&&!R.done)draw();
 },()=>{});
 nav({s:'order',c,o,n:1,from:'go:home'});
}
V.order=()=>{
 const c=R.c,h=S.hold[c];
 if(R.done)return dialog('주문 결과','',filled());
 return dialog(STOCKS[c][0],'go:home',`<p class="order-own">${h?`<b>${num(h.q)}주</b> 보유 중`:'아직 보유하지 않았어요'}</p>`+order());
};
const settingsReturn=()=>R.from||'acct';
const demoConf=()=>dialog('마을 이름·공개',R.first?'':'go:'+settingsReturn(),card('마을 이름',`<div class="nmf"><input id="nm" maxlength="12" value="${esc(S.name)}" aria-label="마을 이름">${btn('다른 이름','rename','flat ff-btn--sm')}</div>`)+card('공개',`<div class="opts">${['전체 공개','친구 공개','비공개'].map(x=>`<button type="button" class="opt" data-a="scope:${x}" aria-pressed="${S.scope===x}">${x}</button>`).join('')}</div><span class="mut">종목과 비중만 보여요. 금액은 보이지 않아요</span>`)+lightPanel(),btn(R.first?'마을로 가기':'저장','confok'));
const lightPanel=()=>card('마을 낮·밤',`<div class="opts">${Object.entries(lightModes).map(([mode,label])=>
 btn(label,'vlight:'+mode,'flat',`aria-pressed="${mode===villageLight}"`)).join('')}</div>`);
V.conf=()=>connectedAccount?dialog('마을 설정','go:'+settingsReturn(),lightPanel()):demoConf();
// 내 마을 스트레스 테스트
const CK=Object.keys(CARD);
function hand(cards,sel,act,used={},serverCards){
 return globalThis.renderLearningHand(cards,sel,act,used,{esc,btn,ic,describe:c=>{
  const serverCard=serverCards?.find(card=>card.code===c);
  const key=serverCard?serverCardKey(c):c;
  const color=secColor(artSector[key]??'finance');
  if(serverCard){
   const type=serverCard.event_type==='acute'?'급성 위기':'장기 위기';
   return {title:serverCard.name,conditions:cardConditions(serverCard),icon:ICON[key],type,color};
  }
  return {title:CARD[c][0],conditions:CARD[c][1].split(', '),icon:ICON[key],color};
 }});
}
// 실제 계정은 서버 카드 48장을 서버에서 내 마을에 적용해요. 데모는 학습용 카드 6장이에요.
let serverCards=null,cardsLoad=null,selfRun=null;
const loadCards=()=>cardsLoad??=getGameCards().then(c=>serverCards=c,e=>{cardsLoad=null;throw e});
const needCards=()=>{if(!serverCards)loadCards().then(draw,()=>toast('카드를 불러오지 못했어요'));return serverCards};
const cardName=c=>serverCards?.find(x=>x.code===c)?.name??CARD[c]?.[0]??'카드';
async function selfTest(f){
 const res=await stressTest(f,held().map(h=>({symbol:STOCKS[h.k][4]??h.k,name:h.n,weight:h.v})));
 const by=new Map(res.impact_details.map(d=>[d.symbol,d])),row=k=>by.get(STOCKS[k][4]??k);
 selfRun={f,card:serverCards.find(c=>c.code===f),imp:k=>(row(k)?.impact_pct??0)*100,why:k=>row(k)?.reason||'직접 영향이 작아요'};
}
const selfHit=()=>connectedAccount?(selfRun?.f===R.f?selfRun.imp:undefined):R.f;
// 공격 연출(attack-fx). 스트레스 테스트는 카드를 쓰면 정상 마을 위에서 연출이 먼저 돌고(R.fx), 끝나면 파손 그림으로 다시 그려요(R.hit).
// 학습 한 판은 playCard에서 연출과 파손 그림 준비를 함께 기다린 뒤 revealCard로 바꿔요.
let fx;
function stopFx(){fx?.stop();fx=undefined}
addEventListener('pagehide',stopFx);
const fxTargets=f=>held().map(h=>({id:h.k,loss:-impact(f,h.n,h.s)}));
V.self=()=>{const list=connectedAccount?needCards():null;
 return st('교육용 스트레스 테스트','go:acct',myVillage({layout:'self',hit:R.hit?selfHit():undefined}),R.hit?`<div class="ff-storm"></div><div class="stormkm">${km('worry')}</div>`
  :R.fx?(fx?'':'<p class="battle-progress" role="status">결과를 불러오는 중이에요</p>')
  :!connectedAccount?hand(['chip','oil','rate','crisis','virus','china'],R.f,'selfuse'):list?hand(list.map(c=>c.code),R.f,'selfuse',{},list):'<p class="battle-progress" role="status">카드를 불러오는 중이에요</p>','tst'+(R.hit?' shake':''))};
const weigh=(f,h,imp=x=>impact(f,x[0],x[1]))=>{const m=h.reduce((a,x)=>a+imp(x)*x[2]/100,0),L=h.map(x=>[x[0],x[2]*imp(x)/100]).filter(x=>x[1]<0).sort((a,b)=>a[1]-b[1]),top=L[0];if(!top)return {m,html:''};const row=h.find(x=>x[0]===top[0]),tw=row[2],w=R.w??Math.round(tw),ti=imp(row),m2=tw>99.9?m*(w/100):(m-tw*ti/100)*(100-w)/(100-tw)+w*ti/100;return {m,top,share:Math.round(top[1]/L.reduce((a,x)=>a+x[1],0)*100),html:card('비중을 바꾸면',`<label>${top[0]} <b id="sw">${w}%</b><input type="range" id="selfw" min="0" max="${Math.round(tw)}" value="${w}" aria-label="${top[0]} 비중"></label>${kv([['지금',sg(m),cl(m)],['바꾼 뒤',`<span id="sm">${sg(m2)}</span>`,cl(m2)]])}<span class="mut">줄인 만큼 ${tw>99.9?'현금으로':'나머지 종목에'} 나눈 모의 계산이에요. 투자 권유가 아니에요</span>`)}};
V.selfr=()=>{const h=myHold(),f=R.f,run=connectedAccount?selfRun?.f===f&&selfRun:null;if(connectedAccount&&!run)return V.self();const imp=run?x=>run.imp(x[3]):undefined,why=run?x=>run.why(x[3]):undefined,ks=run?run.card?.context?.kospi_change_pct:kospi(f),z=weigh(f,h,imp);return pg(run?run.card?.name??'스트레스 테스트':CARD[f][0],'go:acct',card('얼마나',`<div class="big ${cl(z.m)}">${sg(z.m)}</div>`+bars([...(ks==null?[]:[[run?'그때 코스피':'코스피',ks,1]]),['내 마을',z.m]]))+card('손실이 몰린 곳',z.top?`<div><b>${z.top[0]}</b> · 전체 손실의 <b>${z.share}%</b></div>`:'<span class="mut">내린 종목이 없어요</span>')+card('종목별 영향',hitList(f,h,imp,why))+z.html+note,btn('다른 위기','go:self','flat')+btn('마을로','go:home'))};
const bars=a=>{const m=Math.max(...a.map(x=>Math.abs(x[1])),1);return `<div class="bars">${a.map(x=>`<div class="${x[2]?'o':''}"><span>${x[0]}</span><em><i class="${r1(x[1])>0?'up':''}" style="width:${Math.abs(x[1])/m*100}%"></i></em><b class="${cl(x[1])}">${sg(x[1])}</b></div>`).join('')}</div>`};
// ── 학습 지도
const open=id=>id===1||S.done[id-1]!=null, cur=()=>STAGES.find(s=>S.done[s.id]==null);
const sel=()=>S.tut!=null?practiceVillage():STAGES.find(s=>s.id===R.m)||cur()||STAGES.at(-1);
const starTxt=n=>`<span class="best" role="img" aria-label="별 ${n}개">${'★'.repeat(n)}<i>${'★'.repeat(3-n)}</i></span>`;
// 홈과 같은 자리의 마을 하나와 흰 시트. 시트의 칸, 화살표, 좌우 넘기기로 마을을 고른다
V.map=()=>{const tu=S.tut!=null,s=sel(),rec=S.done[s.id],ok=tu||open(s.id),
 tile=x=>{const r=S.done[x.id],lk=!open(x.id);return `<button type="button" class="lv${lk?' lock':''}" style="--c:${x.boss?'var(--ink)':secColor(x.s)}" data-a="node:${x.id}" aria-pressed="${x===s}" aria-label="${x.t}${lk?', 잠김':''}"><i>${ic(lk?I.lock:x.boss?I.boss:I[x.s],16)}</i>${r?starTxt(r):''}</button>`};
 return `<div class="ff-stage lrn">${hud('학습',{mode:'visit',right:tu?'':homeBtn()})}<div class="ff-village">${streetMarkup({holdings:stageHoldings(s),cash:0,layout:'learn'}).replace('ff-street--learn','ff-street--learn'+(ok?'':' lockv'))}</div><section class="ff-popsheet lsh">${tu||s!==cur()?'':`<div class="lnav">${km('run')}</div>`}<div class="hs-t"><span class="l"><b>${s.t}</b>${rec!=null?`<small>내 기록 ${starTxt(rec)}</small>`:''}</span>${btn(!ok?'잠김':rec!=null?'다시 하기':'시작','play:'+s.id,'pri',ok?'':'disabled')}</div>${tu?'':`<div class="lgrid">${CH.map((c,k)=>{const L=STAGES.filter(x=>x.c===k);return `<div role="group" aria-label="${k+1}장 ${c[0]}"><span class="lc"><b>${k+1}장</b><small>${L.filter(x=>S.done[x.id]!=null).length}/${L.length}</small></span>${L.map(tile).join('')}</div>`}).join('')}</div>`}</section></div>`};
// 마을을 옆으로 넘긴다. from: 손가락으로 끌어 놓은 거리
function slide(id,from=0){
 const index=STAGES.findIndex(s=>s.id===+id),d=index-STAGES.indexOf(sel()),old=$('.lrn .ff-street');
 if(index<0||!d)return;
 R.m=+id;draw();const v=$('.lrn .ff-street');
 if(!old||!v||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const w=Math.sign(d)*v.parentElement.clientWidth,o={duration:300,easing:'cubic-bezier(.2,.8,.2,1)'},x=n=>({transform:`translateX(${n}px)`});
 old.setAttribute('aria-hidden',true);old.style.pointerEvents='none';v.parentElement.append(old);v.animate([x(w+from),x(0)],o);old.animate([x(from),x(-w)],{...o,fill:'forwards'}).onfinish=()=>old.remove()}
// ── 학습 한 판: 마을 하나에서 카드를 마음껏 써 보고, 가장 센 피해로 별을 받는다
const stars=(s,d)=>(s.tt||[10,15,20]).filter(v=>d>=v-1e-9).length;
const best=()=>Object.entries(ses.used).sort((a,b)=>b[1]-a[1])[0]||[null,0];
// 결과 별: 둥근 모서리의 두꺼운 별. 받은 별은 왼쪽에서 하나씩 굴러 들어와요(동작 줄이기 설정이면 바로 보여요).
const STAR='<svg viewBox="0 0 48 48" aria-hidden="true"><path class="st-b" d="M24.0 7.0L29.1 19.0L42.1 20.1L32.2 28.7L35.2 41.4L24.0 34.6L12.8 41.4L15.8 28.7L5.9 20.1L18.9 19.0Z"/><path class="st-f" d="M24.0 7.0L29.1 19.0L42.1 20.1L32.2 28.7L35.2 41.4L24.0 34.6L12.8 41.4L15.8 28.7L5.9 20.1L18.9 19.0Z"/><path class="st-s" d="M15.5 21.5c2.6-.6 4.4-2.4 5.6-5.2"/></svg>';
const starRow=(n,still)=>`<div class="stars${still?' still':''}" role="img" aria-label="별 3개 중 ${n}개">${[0,1,2].map(i=>`<i style="--n:${i}" class="${i<n?'f':''}">${STAR}</i>`).join('')}</div>`;
const bubble=(p,t)=>`<div class="say">${km(p)}<p>${t}</p></div>`;
function serverDeal(s){const seed=s.id==='p'?3:s.id,all=serverCards.map(c=>c.code),fav=all.filter(c=>serverCardKey(c)===s.best),cards=fav.length?[fav[seed%fav.length]]:[];
 for(let i=0;cards.length<6;i++){const c=all[(seed*7+i*11)%all.length];if(!cards.includes(c))cards.push(c)}
 const at=seed%6;[cards[0],cards[at]]=[cards[at],cards[0]];return cards}
function startSes(id,resuming=false){const s=id==='p'?PRACTICE:STAGES.find(x=>x.id==id);
 if(connectedAccount&&!serverCards){if($('.ff-loading'))return;$('.ff-phone')?.insertAdjacentHTML('beforeend',loadingMarkup('카드를 불러오는 중이에요'));loadCards().then(()=>startSes(id,resuming),()=>{$('.ff-loading')?.remove();toast('카드를 불러오지 못했어요')});return}
 const rest=CK.filter(c=>c!==s.best),seed=s.id==='p'?3:s.id;let cards=[s.best];if(connectedAccount)cards=serverDeal(s);else if(s.id==='p')cards=['chip','oil','rate','virus','china','ad'];else{for(let i=0;cards.length<6;i++){const c=rest[(seed*3+i)%rest.length];cards.push(c)}const at=seed%6;[cards[0],cards[at]]=[cards[at],cards[0]]}
 let line=s.tip;if(s.id!=='p'&&!S.ch.includes(s.c)){S.ch.push(s.c);line=CH[s.c][1]}
 ses={s,cards,line,sel:null,card:null,phase:'pick',used:{},results:{},holdings:learningHoldings(s),id:++battleSession,attempt:0};
 if(resuming)R={s:'ses'};
 else nav({s:'ses'});
}
function whyItems(s,f){const r=ses?.results?.[f];if(r?.details){const T=r.details.reduce((a,x)=>a+x.weight,0);return r.details.map(x=>({...x,w:x.weight/T*100,v:(x.impact_pct??0)*100})).map(x=>({...x,c:x.w*x.v/100})).sort((a,b)=>a.c-b.c).map(x=>`<li><b>${esc(x.name)}</b> <span>비중 ${Math.round(x.w)}% × 영향 ${sg(x.v)} = <b class="${x.c<0?'down':x.c>0?'up':''}">${sg(x.c)}</b></span><small>${esc(x.reason??'')}</small></li>`).join('')}
 const w={};s.hold.forEach(h=>Object.entries(mixOf(h[0],h[1])).forEach(([k,p])=>w[k]=(w[k]||0)+h[2]*p/100));
 const rows=Object.keys(w).filter(k=>w[k]>=1).map(k=>{const v=IMP[f][K.indexOf(k)]||0;return {k,v,w:w[k],c:w[k]*v/100}}).sort((a,b)=>a.c-b.c);
 return `${rows.map(r=>`<li><b>${SEC[r.k]}</b> <span>비중 ${Math.round(r.w)}% × 영향 ${sg(r.v)} = <b class="${r.c<0?'down':r.c>0?'up':''}">${sg(r.c)}</b></span><small>${reason(f,r.k,r.v)}.</small></li>`).join('')}`}
V.ses=()=>{if(ses.server)return livePractice();const z=ses,s=z.s,ph=z.phase,n=stars(s,best()[1]),tried=Object.keys(z.used).length,hasMore=tried<z.cards.length,by={};s.hold.forEach(h=>by[h[1]]=(by[h[1]]||0)+h[2]);
 const head=hud(s.t,{back:'quit',backLabel:'학습 그만하기',mode:'visit',right:ph==='pick'&&tried&&S.tut==null?'<button type="button" class="ff-hud-pill" data-a="finish">끝내기</button>':''});
 if(!z.street){
  const changes=new Map(z.result?.buildings.map(b=>[b.id,b.returnPercent]));
  z.street=districtStreet({holdings:z.holdings.map(h=>({...h,change:changes.get(h.id)})),cash:0,layout:'battle'});
 }
 street=z.street;
 let over='';
 if(ph==='pick')over=`<section class="scoutc" aria-label="상대 마을 업종 비중">${Object.entries(by).sort((a,b)=>b[1]-a[1]).map(([k,w])=>`<span><i style="background:${secColor(k)}"></i>${SEC[k]} <b>${w}%</b></span>`).join('')}</section>`+hand(z.cards,z.sel,'use',z.used,connectedAccount?serverCards:undefined);
 if(ph==='processing')over=quietStatus('카드를 쓰는 중이에요');
 if(ph==='show'||ph==='end'){const live=ph==='show',[c,d]=live?[z.card,-z.result.villageReturnPercent]:best(),first=S.done[s.id]==null,k=live?stars(s,d):n,win=live?n:k;
  const body=`<button type="button" class="detb" data-a="detail" aria-haspopup="dialog">자세히 보기<i aria-hidden="true"></i></button>`;
  const dp=z.detail?`<div class="scrim detp-scrim" data-a="detail"></div><section class="ff-pop res detp" role="dialog" aria-modal="true" aria-labelledby="detp-t"><header><h3 class="popt" id="detp-t">${cardName(c)} 카드가 준 영향</h3><button type="button" class="ff-dialog-x" data-a="detail" aria-label="닫기">${ic(I.x,17)}</button></header><div class="why"><ul>${whyItems(s,c)}</ul></div><p class="mut">비중 × 영향을 모두 더하면 마을 피해예요</p></section>`:'';
  const more=hasMore?btn('다른 카드','again','flat'):'';
  const foot=live?`${hasMore?btn('다른 카드','again',n===3?'flat':'pri'):''}${btn(n===3?'끝내고 별 셋 받기':'끝내기','finish',n===3?'pri':'flat')}`:s.id==='p'?btn('보상 받기','prac'):k?more+btn(first&&!connectedAccount?'보상 받기':'학습으로','claim'):(hasMore?btn('다시 하기','again','flat'):btn('다시 하기','restartStage','flat'))+btn('학습으로','claim');
  const reward=k?`<span><small>보상</small><b>${connectedAccount?'학습 별 기록':first?won(s.id==='p'?1e7:REWARD):'처음 한 번만'}</b></span>`:'';
  over=`<div class="scrim"></div><section class="ff-pop res endp${z.seen?'':' pop-in'}" role="dialog" aria-modal="true" aria-label="학습 결과">${starRow(k,z.seen)}<h3 class="popt ctr">${k?'승리!':'마을이 버텼어요'}</h3><div class="endk${reward?'':' one'}"><span><small>${cardName(c)} · 피해율</small><b class="big">${dmg(-Math.max(0,d))[1]}</b></span>${reward}</div>${body}<div class="row2">${foot}</div>${note}</section>${dp}`;z.seen=true}
 const quit=R.quit?pop(`<h3 class="popt">그만할까요?</h3><span class="mut">이번 판의 별이 사라져요</span><div class="row2">${btn('나가기','go:map','flat')}${btn('계속하기','close')}</div>`):'';
 return {header:head,street:street.markup,overlay:over,dialog:quit,phase:ph,mode:'visit'};
};
function startLivePractice(){
 if(!tutorialCards.length){
  tutorialError='연습 카드를 불러오지 못했어요. 서버 단계를 다시 확인해 주세요.';
  draw();return;
 }
 ses={server:true,s:tutorialVillage,holdings:tutorialVillage.holdings,cards:tutorialCards.map(card=>card.code),phase:'pick',sel:null,used:{}};
 nav({s:'ses'});
}
function livePractice(){
 const z=ses;
 z.street??=districtStreet({holdings:z.holdings,cash:0,layout:'battle'});
 street=z.street;
 const card=tutorialCards.find(item=>item.code===z.sel);
 const head=hud(z.s.t,{mode:'practice'});
 let overlay='';
 if(z.phase==='pick'){
  const hint=card?esc(card.summary):'카드를 한 장 골라 연습 마을에 사용해 보세요.';
  overlay=`<div class="scoutc">${hint}</div>`+hand(z.cards,z.sel,'tutorialUse',z.used,tutorialCards);
 }
 if(z.phase==='processing')overlay=quietStatus('연습 공격 결과를 불러오는 중이에요');
 if(z.phase==='show'){
  const {result,reward,won:success}=z.result;
  const impactRows=result.impact_details.map(row=>ln(esc(row.name),esc(row.reason),`<b>${sg(row.impact_pct*100)}</b>`)+splitBar(serverSplit(row),lowConfidence(row)?'참고용':'')).join('');
  const cause=cardCause(result.card_code);
  overlay=`<section class="ff-popsheet res" aria-label="연습 공격 결과"><div class="dmgb"><span><small>${esc(result.card_name)}${cause?` · ${esc(cause)}`:''}</small><b class="big">${sg(Number(result.weighted_return_pct)*100)}</b></span></div>
   ${bubble(success?'cheer':'explain',success?'연습 공격에 성공했어요.':'연습 공격이 끝났어요.')}
   ${kv([['받은 보상',won(Number(reward))]])}
   <details><summary>종목별 영향</summary>${impactRows}</details>
   ${btn('끝내기','finish')}</section>`;
 }
 if(z.phase==='end')overlay=pop(`${bubble('cheer','연습 보상을 받았어요. 마을로 돌아가 연습 건물을 팔아 봐요.')}${btn('내 마을로','prac')}`,'prac');
 return {header:head,street:street.markup,overlay,dialog:'',phase:z.phase,mode:'practice'};
}
function playLivePractice(){
 const run=ses;
 if(!run?.server||run.phase!=='pick'||!run.sel)return;
 const code=run.sel;
 run.phase='processing';
 return tutorialAction('attack',()=>playTutorial(code),async result=>{
  const damage=result.result.impact_details.map(row=>({id:row.symbol,returnPercent:row.impact_pct*100}));
  // 서버 결과로도 같은 공격 연출을 돌리고, 연출과 파손 그림 준비가 둘 다 끝나면 바꿔요
  stopFx();
  const info=tutorialCards?.find(c=>c.code===code);
  const mine=fx=playAttack({stage:()=>$('.ff-stage.ses'),card:serverCardKey(code)||code,type:info?.category,name:info?.name||result.result.card_name,targets:damage.map(d=>({id:d.id,loss:-d.returnPercent}))});
  const [reveal]=await Promise.all([mountedStreet?.prepareDamage(damage),mine.done]);
  reveal?.();
  if(fx===mine)mine.aftermath();
  run.result=result;
  run.phase='show';
  S.tut=10;
 });
}
// ── 전투: 구름이 지나가면 예시 마을에 도착해요. 공격하거나 다른 마을로 넘어가요(서버 상대는 아직 안 써요).
const RAID_NAMES=['구름 마을 21','단풍 마을 63','호수 마을 05','새벽 마을 48','달빛 마을 77','초록 마을 19','파도 마을 92','솔숲 마을 30'];
const shuffle=a=>{const b=[...a];for(let i=b.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[b[i],b[j]]=[b[j],b[i]]}return b};
function newRaid(){
 const t=shuffle(RAID_NAMES.filter(n=>n!==raid?.s.t))[0],picks=shuffle(BASE.filter(c=>c!=='gk'&&STOCKS[c][1]!=='etf')).slice(0,3+Math.floor(Math.random()*4));
 const weights=r100(picks.map(()=>1+Math.random()*3)),s={id:'raid'+(++battleSession),t,hold:picks.map((c,i)=>[STOCKS[c][0],STOCKS[c][1],weights[i]])};
 return {s,holdings:learningHoldings(s),cards:shuffle(connectedAccount?serverCards.map(c=>c.code):CK).slice(0,6),phase:'scout',sel:null};
}
async function travel(){
 if(traveling)return;
 // 실제 계정은 서버 카드 48장에서 6장을 받아요
 if(connectedAccount&&!serverCards){try{await loadCards()}catch{toast('카드를 불러오지 못했어요');return}}
 traveling=true;
 const phone=$('.ff-phone'),box=phone.getBoundingClientRect(),wipe=document.createElement('div');
 wipe.className='raid-wipe';wipe.setAttribute('aria-hidden','true');wipe.innerHTML='<i></i>';
 Object.assign(wipe.style,{left:box.left+'px',top:box.top+'px',width:box.width+'px',height:box.height+'px',borderRadius:parseFloat(getComputedStyle(phone).borderRadius)*box.width/phone.offsetWidth+'px'});
 document.body.append(wipe);
 const still=matchMedia('(prefers-reduced-motion: reduce)').matches,cloud=wipe.firstChild;
 const move=(from,to,duration,easing)=>cloud.animate(still?[{opacity:from?0:1},{opacity:to?0:1}]:[{transform:`translateX(${from}%)`},{transform:`translateX(${to}%)`}],{duration,easing,fill:'forwards'}).finished;
 try{
  await move(130,0,300,'cubic-bezier(.5,0,.8,.6)');
  raid=newRaid();toastMsg='';R={s:'battle'};save();draw();
  await mountedStreet?.ready;
  await move(0,-130,380,'cubic-bezier(.2,.6,.3,1)');
 }finally{
  wipe.remove();traveling=false;
  $('[data-a="raidStart"]')?.focus({preventScroll:true});
 }
}
V.battle=()=>{const z=raid,s=z.s,by={};s.hold.forEach(h=>by[h[1]]=(by[h[1]]||0)+h[2]);
 street=z.street??=districtStreet({holdings:z.holdings,cash:0,layout:'battle'});
 const head=z.phase==='pick'?hud(s.t,{back:'raidBack',backLabel:'정찰로',mode:'raid'}):hud(s.t,{back:'go:home',backLabel:'내 마을로',mode:'raid'});
 const chips=`<section class="scoutc" aria-label="상대 마을 업종 비중">${Object.entries(by).sort((a,b)=>b[1]-a[1]).map(([k,w])=>`<span><i style="background:${secColor(k)}"></i>${SEC[k]} <b>${w}%</b></span>`).join('')}</section>`;
 let over='';
 if(z.phase==='scout')over=chips+`<div class="raid-actions">${btn('다른 마을','raidNext','flat')}${btn('전투','raidStart')}</div>`;
 if(z.phase==='pick')over=chips+hand(z.cards,z.sel,'raidUse',{},connectedAccount?serverCards:undefined);
 if(z.phase==='processing')over=quietStatus('카드를 쓰는 중이에요');
 if(z.phase==='end'){const d=-z.result.villageReturnPercent,k=stars(s,d);
  over=`<section class="ff-popsheet raid-result" aria-label="전투 결과">${starRow(k,z.seen)}<h3 class="popt ctr">${k?'승리!':'마을이 버텼어요'}</h3><div class="ctr"><small class="mut">${cardName(z.card)} · 피해율</small><b class="big">${dmg(-Math.max(0,d))[1]}</b></div><div class="row2">${btn('내 마을로','go:home','flat')}${btn('다음 마을','raidNext')}</div>${note}</section>`;
  z.seen=true}
 return {header:head,street:street.markup,overlay:over,dialog:'',phase:z.phase,mode:'raid'};
};
async function playRaid(){
 const z=raid;
 if(!z?.sel||z.phase!=='pick')return;
 z.card=z.sel;z.sel=null;z.phase='processing';
 draw();
 if(connectedAccount){
  try{z.result=await learningServerResult(z.s.id,z.s,z.card,z.holdings)}
  catch{if(raid===z){z.phase='pick';z.card=null;toast('카드 결과를 불러오지 못했어요');draw()}return}
  if(raid!==z)return;
 }else z.result=learningResult(z.s.id,z.s,z.card,z.holdings);
 const mount=mountedStreet;
 if(!mount)return;
 await mount.ready;
 if(raid!==z||mount!==mountedStreet)return;
 // 학습 한 판과 같은 공격 연출: 연출과 파손 그림 준비가 둘 다 끝나면 바꾸고, 결과 위에 연기·잔해를 남겨요
 stopFx();
 const info=connectedAccount?serverCards?.find(c=>c.code===z.card):null;
 const mine=fx=playAttack({stage:()=>$('.ff-stage.ses'),card:serverCardKey(z.card)||z.card,type:info?.category,name:info?.name??CARD[z.card]?.[0],targets:z.result.buildings.map(b=>({id:b.id,loss:-b.returnPercent}))});
 const [reveal]=await Promise.all([mount.prepareDamage(z.result.buildings),mine.done]);
 if(raid!==z||mount!==mountedStreet||!reveal?.())return;
 z.phase='end';draw();
 if(fx===mine)mine.aftermath();
 $('[data-a="raidNext"]')?.focus({preventScroll:true});
}
// ── 튜토리얼: 화면, 눌러야 할 곳, 말(없으면 말풍선 없음), 키우마 자세, 아무 데나 눌러 넘기기(1)
const TUT=[
['home',null,'반가워요, 키우마예요!<br>주식으로 마을을 키워 봐요.','hello',1,'left low'],
['home','[data-a="go:trade"]','첫 주식을 사 볼까요?','buy'],
['trade','[data-a="stock:gk"]'],
['stock','[data-a="fill"]',0,0,0,'soft'],
['home','.ff-vt[data-k="gk"]','첫 건물이 생겼어요!<br>건물 하나가 종목 하나예요.','build',1],
['home','[data-a="go:map"]','다음은 학습 기능을 볼까요?','point',0,'left'],
['map','[data-a="play:p"]'],
['ses','.scoutc','정보기술이 80%예요.<br>무엇에 약할까요?','think',1,'left'],
['ses','[data-a="pick:chip"]','반도체 카드를 써 봐요!','battle',0,'left'],
['ses','[data-a="use"]'],
['ses','.dmgb','피해율 10% 이상이면<br>승리예요!','cheer',1],
['ses','[data-a="finish"]'],
['ses','[data-a="prac"]'],
['home','.ff-vt[data-k="gk"]','굳건주식이 10% 올랐어요!<br>팔아 볼까요?','surprise',0,'','.ff-sheet'],
['stock','[data-a="order:sell"]'],
['stock','[data-a="fill"]'],
['home','.ff-sheet-grab','1,000원 벌었어요!<br>총자산이 늘면<br>티어가 올라요.','proud',1],
['recap','[data-a="recapok"]'],
];
const liveGuides={
 1:['home','[data-a="go:trade"]','상점으로 가면 연습 자금을 받아요.','buy'],
 7:['ses','.scoutc','연습 마을이에요. 서버에서 제공하는 카드 중 한 장을 골라 봐요.','think',1,'left'],
 10:['ses','.dmgb','서버가 계산한 연습 공격 결과예요.','cheer',1],
 11:['ses','[data-a="finish"]','종목마다 영향이 달라요. 결과를 확인하고 끝내기를 눌러요.','explain'],
 16:['home','.ff-sheet-grab','연습 공격 보상과 매도 금액이 현금에 반영됐어요.','proud',1],
};
function currentGuide(){
 if(guidedServer()){
  if(S.tut===8)return null; // 서버 연습에서는 어느 카드든 선택할 수 있어요.
  if(S.tut===9)return ['ses','[data-a="tutorialUse"]'];
  if(S.tut===13&&Math.abs(exampleRate()-10)>.05)
   return ['home','.ff-vt[data-k="gk"]','연습 공격을 마쳤어요. 굳건주식을 팔아 볼까요?','surprise',0,'','.ff-sheet'];
  if(R.done)return ['stock','.shop-filled [data-a="go:home"]'];
  return liveGuides[S.tut]??TUT[S.tut];
 }
 return TUT[S.tut];
}
V.recap=()=>dialog('마을이 크는 법','',`<div class="loop">${[['learn','1. 학습에서 이겨요','카드로 마을을 흔들고 현금을 받아요'],['store','2. 건물을 지어요','상점에서 주식을 사면 마을에 건물이 생겨요'],['crown','3. 총자산을 키워요','건물과 현금이 늘면 티어가 올라요']].map(x=>`<div><i>${ic(I[x[0]])}</i><span><b>${x[1]}</b><small>${x[2]}</small></span></div>`).join('')}</div>`,btn('알겠어요','recapok'));
function tutNext(){S.tut++;const t=TUT[S.tut];if(t&&t[0]!==R.s)R={s:t[0]};save();draw()}
// 새로고침해도 튜토리얼은 하던 단계에서 이어간다
function resume(){const t=S.tut;if(!TUT[t]){S.tut=null;S.began=true;R={s:'home'};return}
 const at=q=>TUT.findIndex(x=>x[1]===`[data-a="${q}"]`),use=at('use'),buying=t<at('play:p');
 if(TUT[t][0]==='ses'){startSes('p',true);if(t===use)ses.sel='chip';if(t>use){ses.card='chip';ses.result=learningResult(`p:${ses.id}:${++ses.attempt}`,PRACTICE,'chip',ses.holdings);ses.used.chip=-ses.result.villageReturnPercent;ses.phase=t>at('finish')?'end':'show'}return}
 R={s:TUT[t][0]};if(R.s==='stock'){R.c='gk';R.from=buying?'go:trade':'go:home';if(TUT[t][1].includes('fill')){R.o=buying?'buy':'sell';R.n=1}}}
let guideFrame=0;
function visibleGuideRect(el, ph, bounds){
 const r=el.getBoundingClientRect();
 let left=Math.max(r.left,bounds.left),top=Math.max(r.top,bounds.top);
 let right=Math.min(r.right,bounds.right),bottom=Math.min(r.bottom,bounds.bottom);
 for(let parent=el.parentElement;parent&&parent!==ph;parent=parent.parentElement){
  const {overflowX,overflowY}=getComputedStyle(parent);
  if(overflowX==='visible'&&overflowY==='visible')continue;
  const clip=parent.getBoundingClientRect();
  if(overflowX!=='visible'){left=Math.max(left,clip.left);right=Math.min(right,clip.right)}
  if(overflowY!=='visible'){top=Math.max(top,clip.top);bottom=Math.min(bottom,clip.bottom)}
 }
 return {left,top,width:Math.max(0,right-left),height:Math.max(0,bottom-top)};
}
function coach(){
 cancelAnimationFrame(guideFrame);
 const t=currentGuide(),ph=$('.ff-phone');
 if(!ph)return;
 ph.querySelectorAll('.spot,.coach,.tutorial-footer,.tutorial-error,.tutorial-skip').forEach(el=>el.remove());
 if(guidedServer()){
  if(!orderPending)ph.insertAdjacentHTML('beforeend','<div class="tutorial-footer"><button type="button" class="tutorial-exit" data-a="leaveTutorial">나중에 이어하기</button></div>');
  if(tutorialError)ph.insertAdjacentHTML('beforeend',`<div class="tutorial-error" role="alert">${esc(tutorialError)}${btn('단계 다시 확인','begin')}</div>`);
  if(orderPending||tutorialError)return;
 }
 if(!guidedServer()&&S.tut!=null&&TUT[S.tut]?.[0]!=='recap')ph.insertAdjacentHTML('beforeend','<button type="button" class="tutorial-skip" data-a="skipTutorial">건너뛰기</button>');
 if(!t||t[0]!==R.s||(R.s==='ses'&&ses?.phase==='processing'))return;
 ph.querySelectorAll('.tut-lit').forEach(el=>el.classList.remove('tut-lit'));
 if(t[6])ph.querySelectorAll(t[6]).forEach(el=>el.classList.add('tut-lit'));
 ph.insertAdjacentHTML('beforeend',`<div aria-hidden="true" class="spot${t[4]?'':' do'}${t[5]?.includes('soft')?' soft':''}${t[0]==='recap'?' lite':''} none"></div>`);
 if(t[2])ph.insertAdjacentHTML('beforeend',`<div class="coach${t[5]?' coach--'+t[5].split(' ').join(' coach--'):''}" aria-live="polite">${km(t[3])}<div>${t[2]}${t[4]?'<em>화면을 누르면 다음</em>':''}</div></div>`);
 const spot=ph.querySelector('.spot'),bubble=ph.querySelector('.coach'),footer=ph.querySelector('.tutorial-footer');
 let previousTarget,previousBox;
 // The stage can replace its building buttons on resize, and the hand/sheets move during transitions.
 function align(){
  if(!spot.isConnected)return;
  const el=t[1]&&ph.querySelector(t[1]);
  if(el&&el!==previousTarget&&!t[4]){
   el.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
  }
  previousTarget=el;
  const z=ph.getBoundingClientRect(),k=z.width/ph.offsetWidth;
  const left=z.left+ph.clientLeft*k,top=z.top+ph.clientTop*k;
  const bounds={left,top,right:left+ph.clientWidth*k,bottom:footer?.getBoundingClientRect().top??top+ph.clientHeight*k};
  const r=el&&visibleGuideRect(el,ph,bounds);
  const visible=!!(r?.width&&r.height);
  const x=visible?(r.left-left)/k:ph.clientWidth/2;
  const y=visible?(r.top-top)/k:(bounds.bottom-top)/k/2;
  const w=visible?r.width/k:0,h=visible?r.height/k:0;
  const limit=(bounds.bottom-top)/k;
  const ch=bubble?.offsetHeight??0;
  const coachTop=Math.max(8,visible?(y-ch-16>44?y-ch-16:Math.min(y+h+16,limit-ch-12)):y-ch/2+(t[5]?.includes('low')?110:0));
  const box=[x,y,w,h,coachTop].join();
  if(box!==previousBox){
   Object.assign(spot.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
   spot.classList.toggle('none',!visible);
   if(bubble)bubble.style.top=coachTop+'px';
   previousBox=box;
  }
  guideFrame=requestAnimationFrame(align);
 }
 align();
}
// ── 그리기
let mountedStreet;
function mountStreet(){
 const root=$('.ff-street');
 if(root&&mountedStreet?.root===root)return;
 mountedStreet?.controller.abort();
 mountedStreet=undefined;
 if(!street||!root)return;
 const controller=new AbortController();
 mountedStreet={controller,root,...street.mount(root,controller.signal)};
}
function draw() {
 attack();
 const fxScreen = (R.s === 'self' && (R.fx || R.hit)) || (R.s === 'ses' && ['processing', 'show'].includes(ses?.phase)) || (R.s === 'battle' && ['processing', 'end'].includes(raid?.phase));
 if (!fxScreen) stopFx();   // 연출 중인 화면(스트레스 테스트·학습 한 판)을 떠나거나 다른 카드로 돌아가면 연출을 지워요
 const previousHand=$('.battle-hand-row'), handScroll=previousHand?.scrollLeft, activeCard=previousHand?.contains(document.activeElement)?document.activeElement.dataset.card:null;
 const previousPageScroll = $('.pg')?.scrollTop;
 const sheetSelector='.ff-sheet-full, .shopsheet';
 const previousSheetScroll=$(sheetSelector)?.scrollTop;
 const previousFirmsScroll=$('.shopsheet .firms')?.scrollTop;
 const sameScreen = draw.last === R.s;
 const logPopup = R.s === 'log';
 const popup = logPopup || ['alerts','alertd','serverAttack','tier'].includes(R.s) ? V[R.s]() : null;
 const home = R.s === 'home' || R.s === 'acct' || popup;

 street=undefined;
 const shell={revision:++revision,webview,toast:toastMsg};
 if(connectedAccount&&R.s==='start'&&(accountBusy||accountError))render({...shell,kind:'markup',markup:accountError?loadingMarkup('계좌를 불러오지 못했어요',btn('다시 시도','begin')):loadingMarkup('계좌를 불러오는 중이에요')});
 else if(home)render({...shell,kind:'home',home:{...homeScreen(),dialog:popup?{
  ...popup,title:logPopup?'거래 내역':R.s==='tier'?'티어':popup.back?'받은 공격 상세':'받은 공격',
  dismiss:()=>{
   const from=R.s,back=(logPopup||from==='tier')&&R.from==='acct'?'acct':'home';
   nav({s:back});
   $(from==='tier'?'.tier':logPopup?(back==='acct'?'.ff-sheet-grab':'.ff-home-menu .ff-home-tool'):'.bell')?.focus({preventScroll:true});
  },
 }:undefined}});
 else if(R.s==='ses'||R.s==='battle')render({...shell,kind:'battle',battle:V[R.s]()});
 else render({...shell,kind:'markup',markup:V[R.s]()});

 if (sameScreen && $('.pg')) $('.pg').scrollTop = previousPageScroll || 0;
 const sameAssetSheet = logPopup&&draw.last==='acct' || R.s==='acct'&&draw.last==='log';
 if((sameScreen||sameAssetSheet)&&$(sheetSelector))$(sheetSelector).scrollTop=previousSheetScroll||0;
 if(sameScreen&&$('.shopsheet .firms'))$('.shopsheet .firms').scrollTop=previousFirmsScroll||0;
 // 새로 펼친 매매 창이 목록 아래로 잘리면, 고른 종목이 밀려나지 않는 만큼만 올려 보여 줘요
 const pick=R.s==='stock'&&!R.done&&unfolded!==R.c&&$('.shopsheet .firm-pick');
 if(pick){
  const box=pick.parentElement,trade=pick.querySelector('.shop-trade');
  const over=pick.offsetTop+pick.firstElementChild.offsetHeight+trade.scrollHeight-(box.scrollTop+box.clientHeight);
  if(over>0)box.scrollTo({top:box.scrollTop+Math.min(over,pick.offsetTop-box.scrollTop),behavior:reducedMotion()?'auto':'smooth'});
 }
 if(R.s!=='stock')unfolded=null;else if(!R.done)unfolded=R.c??null;
 draw.last = R.s;
 mountStreet();
 // 건물 이름표는 마을을 둘러보는 동안만 둬요. 카드를 쓰거나 결과가 뜨면 지워요.
 if(!(R.s==='map'||R.s==='ses'&&ses?.phase==='pick'||R.s==='battle'&&['scout','pick'].includes(raid?.phase)))$$('.vinfo').forEach(el=>el.remove());
 // 성장 연출: 마을 화면에서 티어·건물 크기가 지난번과 달라졌으면 한 번 보여 줘요(튜토리얼·계좌 불러오는 중에는 비교하지 않아요)
 if(R.s==='home'&&S.tut==null&&(!connectedAccount||account))checkProgress({key:KEY+'.progress',tier:tier(),stage:()=>$('.ff-stage'),name:id=>STOCKS[id]?.[0]||id});
 const nextHand=$('.battle-hand-row');
 if(nextHand&&previousHand){nextHand.scrollLeft=handScroll;if(activeCard)nextHand.querySelector(`[data-card="${CSS.escape(activeCard)}"]`)?.focus({preventScroll:true})}
 if(nextHand&&R.s==='ses'&&(S.tut!=null||!previousHand||ses.sel))center(ses.sel||ses.cards.find(c=>!Object.hasOwn(ses.used,c)),!!previousHand);
 if(nextHand&&R.s==='battle')center(raid.sel||raid.cards[0],!!previousHand);
 if(nextHand&&R.s==='self'&&R.f)center(R.f,!!previousHand);
 coach();

 const section = R.s === 'ses' ? 'map' : R.s;
 $$('#side [data-j]').forEach(button => button.setAttribute('aria-pressed', button.dataset.j === section));
 const market = $('#mk');
 if (market) market.textContent = '장 시간: ' + (S.market ? '열림' : '닫힘');
}
function center(card,smooth){if(!card)return;const row=$('.battle-hand-row'),el=row?.querySelector(`[data-card="${CSS.escape(card)}"]`)?.parentElement;if(!el)return;
 const a=row.getBoundingClientRect(),b=el.getBoundingClientRect(),k=a.width/row.offsetWidth;
 row.scrollTo({left:row.scrollLeft+(b.left+b.width/2-a.left-a.width/2)/k,behavior:smooth&&!matchMedia('(prefers-reduced-motion: reduce)').matches?'smooth':'auto'})}
function nav(r){
 if(orderPending)return;
 if(connectedAccount&&!account&&tutorial?.step==='done'&&['trade','stock','acct','map','battle'].includes(r.s))return connect();
 if(r.s==='battle')return travel();
 raid=null;
 if(connectedAccount&&r.s==='home'&&!account&&tutorial?.step==='done'){R={s:'start'};return connect()}
 if(connectedAccount&&r.s==='log'&&!safeOrders.busy&&!safeOrders.rows){
  safeOrders.busy=true;safeOrders.error=false;
  getOrders().then(rows=>{safeOrders.rows=rows},()=>{safeOrders.error=true}).finally(()=>{safeOrders.busy=false;if(R.s==='log')draw()});
 }
 if(connectedAccount&&r.s==='alerts'&&R.s!=='serverAttack'){
  received=undefined;receivedError=false;
  const update=(rows,error)=>{if(R!==r)return;received=rows;receivedError=error;draw()};
  getReceivedAttacks().then(rows=>update(rows,false),()=>update(undefined,true));
 }
 toastMsg='';R=r;save();draw()}
function toast(a,b=''){toastMsg=`<div class="toast" role="status"><span>${a}</span><span>${b}</span></div>`;draw();clearTimeout(toast.t);toast.t=setTimeout(()=>{toastMsg='';$('.toast')?.remove()},2600)}
// 학습을 하나 깰 때마다 시세가 조금 움직인다(시제품)
function tick(){const k=Object.keys(S.done).length;BASE.forEach((c,i)=>{if(c==='gk'||live.has(c))return;const m=((i*7+k*5)%9-3.4)/100;S.px[c]=Math.max(100,Math.round(S.px[c]*(1+m)/100)*100)})}
const A={
 vlight:mode=>{
  if(!Object.hasOwn(lightModes,mode))return;
  villageLight=mode;previewLight=null;
  try{localStorage.setItem('ff-village-light',mode)}catch{}
  const url=new URL(location.href);url.searchParams.delete('time');history.replaceState(history.state,'',url);
  syncVillageLight();draw();
 },
 serverAttack:id=>{
  const route={s:'serverAttack'};
  attackDetail=undefined;nav(route);
  const update=result=>{if(R!==route)return;attackDetail=result;draw()};
  getAttack(id).then(update,()=>update(null));
 },
 retryOrders:()=>nav({s:'log'}),
go:s=>{
 if(s==='conf'&&R.s==='home')return nav({s,from:'home'});
 if((s==='log'||s==='tier')&&S.tut==null)return nav({s,from:R.s==='acct'?'acct':'home'});
 if(s==='trade'&&guidedServer()&&tutorial.step==='start')return tutorialAction('start',()=>advanceTutorial('start'),()=>{S.tut=2;R={s:'trade'}});
 if(s==='home'&&R.s==='home')return;if(s==='map'&&ses){const m=ses.s.id;ses=null;return nav({s,m})}if(s==='trade'&&R.s==='stock')return nav({s,k:R.k,g:R.g,tv:R.tv});nav({s})},back:s=>nav({s,custom:R.custom}),close:()=>{if(orderPending)return;if(R.s==='order')return nav({s:'home'});const q=R.quit;delete R.o;delete R.n;delete R.orderError;delete R.done;delete R.quit;delete R.acc;draw();if(q&&ses?.phase==='processing')revealCard(ses)},
leaveTutorial:()=>logout(),
begin:()=>{if(connectedAccount)return connect();const m=S.market;S=fresh();S.market=m;S.began=true;S.tut=0;nav({s:'home'})},
soon:()=>toast('공격은 준비 중이에요'),alertd:i=>{if(S.atks?.[i])S.atks[i].seen=true;nav({s:'alertd',i:+i})},retest:f=>nav({s:'self',f}),
bld:(x,e)=>{
 const c=e.dataset.k||Object.keys(STOCKS).find(k=>STOCKS[k][0]===e.dataset.v);
 if(R.s==='home'&&S.tut==null&&e.getAttribute('aria-pressed')==='false')return mountedStreet.selectHome(c);
 if(S.hold[c])nav({s:'stock',c,from:'go:home'});
},
stock:(c,side)=>{
 if(R.s==='stock'&&R.c===c&&typeof side!=='string'&&S.tut==null&&!R.done)return A.unpick();
 const from=R.from||(R.s==='acct'?'go:acct':'go:trade');
 const o=S.tut==null?(typeof side==='string'?side:'buy'):R.s==='trade'?'buy':undefined;
 if(connectedAccount&&!guidedServer()&&!live.has(c)&&STOCKS[c][4])getPrices([STOCKS[c][4]]).then(({quotes})=>{
  applyQuotes(quotes);save();
  if(R.s==='stock'&&R.c===c&&!orderPending&&!R.done)draw();
 },()=>{});
 nav({s:'stock',c,from,k:R.k,g:R.g,tv:R.tv,o,n:o?1:undefined});
},
held:c=>{
 if(S.tut!=null)return;
 nav({s:'acct'});
 // 시트가 올라온 뒤 그 종목 행으로 스크롤
 setTimeout(()=>{const row=[...document.querySelectorAll('.ff-sheet-full .ff-acct-row')].find(el=>el.dataset.a==='stock:'+c);row?.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})},320);
},
tv:t=>{R.tv=t;resetLists();draw();const p=$('.pg');if(p)p.scrollTop=0},
quick:v=>{const [o,c]=v.split(':');if(R.s==='home'&&S.tut==null&&S.hold[c])return homeOrder(c,o);A.stock(c,o)},
kind:k=>{resetLists();shopUp=false;nav({s:'stock',k,tv:'buy'})},
unpick:()=>{if(orderPending||S.tut!=null||R.done||!R.c)return;nav({s:'stock',k:R.k??STOCKS[R.c][1],g:R.g,tv:R.tv,from:R.from})},
shopUp:()=>{if(Date.now()-shopDragEnd>300)setShopUp(!shopUp)},
grp:g=>{R.g=g;resetLists();draw()},
more:()=>{more(listKey());draw()},
order:o=>{if(orderPending||R.o===o)return;R.o=o;R.n=1;delete R.orderError;draw()},
qty:v=>{if(orderPending)return;delete R.orderError;const max=R.o==='sell'?S.hold[R.c]?.q||0:Math.min(1_000_000,Math.floor(S.cash/S.px[R.c])||0);R.n=Math.max(1,Math.min(Math.max(1,max),v==='+max'?max:v==='+10'?(R.n===1?10:R.n+10):R.n+ +v));draw()},
fill:()=>{if(guidedServer())return tutorialOrder();if(connectedAccount)return placeOrder();const c=R.c,q=R.n,p=S.px[c],sell=R.o==='sell',h=S.hold[c],a=q*p,n=STOCKS[c][0];let pl;if(!(p>0)||(!S.market&&c!=='gk'))return;if(sell){if(!Number.isInteger(q)||q<1||!h||q>h.q)return;pl=q*(p-h.a);S.cash+=a;h.q-=q;if(!h.q)delete S.hold[c];S.real+=pl}else{if(!Number.isInteger(q)||q<1||a>S.cash)return;S.cash-=a;S.hold[c]=h?{q:h.q+q,a:(h.q*h.a+a)/(h.q+q)}:{q,a:p}}S.log.unshift({n,q,a,t:sell?'매도':'매수',...(sell?{pl}:{})});sfx(sell?'sell':'buy');
 // 튜토리얼은 마을로 돌아가고, 그 밖에는 주문한 화면에 체결 창을 띄운다
 nav(S.tut!=null?{s:'home'}:{s:R.s,c,from:R.from,k:R.k,g:R.g,tv:R.tv,done:{sell,n,q,p,a,pl,left:S.hold[c]?.q||0,avg:S.hold[c]?.a,at:new Date().toTimeString().slice(0,8)}})},
rename:()=>{S.name=NAMES[(NAMES.indexOf(S.name)+1)%NAMES.length];draw()},scope:x=>{const n=$('#nm').value.trim();if(n)S.name=n;S.scope=x;draw()},confok:()=>{const n=$('#nm').value.trim();if(n)S.name=n;const welcome=R.first&&S.log.length<3;nav({s:R.first?'home':settingsReturn()});toast(welcome?`${esc(S.name)}에 온 걸 환영해요`:'저장했어요')},
pick:c=>{if(R.s==='battle'){if(raid?.phase!=='pick'||!raid.cards.includes(c))return;raid.sel=c}else if(R.s==='self'){if(R.hit)return;R.f=c}else if(ses?.phase==='pick'&&ses.cards.includes(c)&&!Object.hasOwn(ses.used,c)&&!R.quit){ses.sel=c;if(ses.server)S.tut=9;}else return;draw()},selfuse:()=>{if(!R.f||R.fx||R.hit)return;const run=R,f=R.f;clearTimeout(timer);stopFx();R.fx=1;draw();
 // 실제 계정은 서버 결과가 와야 어느 건물이 얼마나 맞는지 알아서, 결과를 받은 뒤 연출을 돌려요
 const req=connectedAccount?selfTest(f):Promise.resolve();
 req.then(()=>{if(R!==run)return;const sc=connectedAccount?selfRun?.card:null;
  const mine=fx=playAttack({stage:()=>$('.ff-stage'),card:connectedAccount?serverCardKey(f)||f:f,type:sc?.category,name:sc?.name,targets:connectedAccount?held().map(h=>({id:h.k,loss:-selfRun.imp(h.k)})):fxTargets(f)});draw();
  return mine.done.then(()=>{if(R!==run||fx!==mine)return;delete R.fx;R.hit=1;draw();mine.aftermath();timer=setTimeout(()=>{if(R===run)nav({s:'selfr',f})},2200)})},
 ()=>{if(R===run){delete R.fx;toast('결과를 불러오지 못했어요');draw()}})},
node:id=>{if(R.s==='map'&&S.tut==null)slide(id)},step:d=>{const s=STAGES[STAGES.indexOf(sel())+ +d];if(s)slide(s.id)},play:id=>{if(R.s==='map'&&String(sel().id)===id&&(id==='p'||open(+id))){if(guidedServer())startLivePractice();else startSes(id)}},quit:()=>{if(S.tut!=null)return;if(ses.phase!=='processing'&&!Object.keys(ses.used).length)return A.go('map');R.quit=1;draw();$('[data-a="close"].ff-btn')?.focus()},
use:playCard,tutorialUse:playLivePractice,
raidStart:()=>{if(raid?.phase!=='scout')return;raid.phase='pick';draw();$('[data-a^="pick:"]')?.focus({preventScroll:true})},raidBack:()=>{if(raid?.phase!=='pick')return;raid.phase='scout';raid.sel=null;draw()},raidNext:()=>travel(),raidUse:playRaid,
detail:()=>{if(!ses||!['end','show'].includes(ses.phase)||R.quit)return;ses.detail=!ses.detail;draw();$('.ses [data-a="detail"]')?.focus()},restartStage:()=>{if(ses?.phase==='end')startSes(ses.s.id)},
again:()=>{if(!ses||!['end','show'].includes(ses.phase)||R.quit)return;if(Object.keys(ses.used).length>=ses.cards.length)return;mountedStreet?.resetDamage();Object.assign(ses,{phase:'pick',detail:false,seen:false,card:null,result:null,line:ses.s.tip});draw();$('[data-a^="pick:"]')?.focus()},
finish:()=>{if(ses?.server&&ses.phase==='show'){ses.phase='end';draw();return}if(!ses||!['pick','show'].includes(ses.phase)||!Object.keys(ses.used).length||R.quit)return;ses.phase='end';draw();$('.ses [data-a="claim"],.ses [data-a="prac"],.ses .ff-popsheet [data-a="again"]')?.focus()},
claim:()=>{if(ses?.phase!=='end'||R.quit)return;const s=ses.s,n=stars(s,best()[1]),f=S.done[s.id]==null,b=tier();if(n){S.done[s.id]=Math.max(S.done[s.id]||0,n);if(f&&!connectedAccount){S.cash+=REWARD;tick()}}ses=null;nav({s:'map',m:s.id});if(f&&n&&!connectedAccount)toast('보상을 받았어요',tier()!==b?`${tier()} 티어!`:'+'+won(REWARD))},
prac:()=>{if(ses?.server&&ses.phase==='end'){ses=null;return nav({s:'home'})}if(ses?.s!==PRACTICE||ses.phase!=='end')return;S.cash+=1e7;S.px.gk=11000;ses=null;nav({s:'home'})},skipTutorial:()=>{if(connectedAccount)return;const m=S.market;S=fresh();S.market=m;S.began=true;S.cash=1e7;ses=null;clearTimeout(timer);save();nav({s:'home'})},
recapok:()=>{S.tut=null;nav(connectedAccount?{s:'home'}:{s:'conf',first:1})},
};
// 결과는 한 카드에 한 번 만들어요. 그림이 준비되는 동안에도 직전 건물은 그대로예요.
async function playCard(){
 const z=ses;
 if(!z?.sel||Object.hasOwn(z.used,z.sel)||z.phase!=='pick'||R.quit)return;
 z.card=z.sel;
 z.sel=null;
 z.phase='processing';
 const attempt=`${z.s.id}:${z.id}:${++z.attempt}`;
 if(connectedAccount){
  draw();
  try{z.result=await learningServerResult(attempt,z.s,z.card,z.holdings)}
  catch{if(ses===z){z.phase='pick';z.card=null;toast('카드 결과를 불러오지 못했어요');draw()}return}
  if(ses!==z)return;
 }else z.result=learningResult(attempt,z.s,z.card,z.holdings);
 z.results[z.card]=z.result;
 draw();
 const mount=mountedStreet;
 if(!mount)return;
 await mount.ready;
 if(ses!==z||mount!==mountedStreet)return;
 emitCard('use',z);
 // 연출과 파손 그림 준비를 함께 기다려요. 나가기 창이 떠 있으면 revealCard가 보류하고, 계속하기에서 이어가요.
 stopFx();
 const info=connectedAccount?serverCards?.find(c=>c.code===z.card):null;
 const mine=fx=playAttack({stage:()=>$('.ff-stage.ses'),card:serverCardKey(z.card)||z.card,type:info?.category,name:info?.name,targets:z.result.buildings.map(b=>({id:b.id,loss:-b.returnPercent}))});
 const [reveal]=await Promise.all([mount.prepareDamage(z.result.buildings),mine.done]);
 if(ses!==z||mount!==mountedStreet)return;
 z.reveal=reveal;
 z.fx=mine;
 revealCard(z);
}
function revealCard(z){
 if(ses!==z||R.s!=='ses'||R.quit||z.phase!=='processing'||!z.reveal)return;
 const reveal=z.reveal;
 z.reveal=null;
 if(!reveal())return;
 z.used[z.card]=-z.result.villageReturnPercent;
 z.phase=S.tut==null?'end':'show';
 if(S.tut!=null){S.tut++;save()}
 draw();
 if(z.fx===fx)fx?.aftermath();
 emitCard('result',z);
 if(S.tut==null)$('[data-a="again"]')?.focus();
}
function emitCard(type,z){
 const {root,scene}=mountedStreet;
 root.dispatchEvent(new CustomEvent('fortfolio:card-'+type,{
  bubbles:true,detail:{result:z.result,scene:scene()},
 }));
}
function act(el){const [k,...v]=el.dataset.a.split(':');A[k]?.(v.join(':'),el)}
document.addEventListener('click',e=>{const j=e.target.closest('[data-j]');if(j){if(connectedAccount)return;const k=j.dataset.j;if(k==='market'){S.market=!S.market;save();draw();return}ses=null;clearTimeout(timer);if(k==='reset'){const m=S.market;S=fresh();S.market=m;nav({s:'start'})}else if(k==='skip'){const m=S.market;S=fresh();S.market=m;S.began=true;S.cash=10011000;nav({s:'home'})}else if(k==='full'){STAGES.forEach(s=>S.done[s.id]??=1);save();nav({s:'map'})}else{if(k!=='start'&&k!=='pf'&&S.tut!=null){S.tut=null;S.hold={};S.cash=10011000;S.px.gk=10000;S.log=[]}if(k==='home'&&!S.began){S.began=true;S.cash=10011000}if(k==='map'&&!S.began){S.began=true;S.cash=10011000}nav({s:k})}return}
 if(!e.target.closest('#app'))return;
 if(guidedServer()){
  if(orderPending)return;
  const control=e.target.closest('.tutorial-exit, .tutorial-error [data-a]');
  if(control){act(control);return}
  if(tutorialError)return;
 }
 const skip=e.target.closest('.tutorial-skip');
 if(skip){act(skip);return}
 const step=currentGuide(),t=R.s===step?.[0]?step:null;
 if(R.s==='ses'&&S.tut!=null&&ses?.phase==='processing')return;
 if(t){
  if(t[4]){tutNext();return}
  const el=$('#app').querySelector(t[1]);
  const otherCard=el?.dataset.a==='tutorialUse'&&e.target.closest('.battle-hand-row [data-a^="pick:"]');
  if(otherCard){act(otherCard);return}
  // Street drag capture can retarget a mouse click to the frame.
  const captured=e.detail&&el?.matches('.ff-vt')&&e.target===el.closest('.district-frame');
  const spot=captured&&$('.spot:not(.none)')?.getBoundingClientRect();
  const inside=spot&&e.clientX>=spot.left&&e.clientX<=spot.right&&e.clientY>=spot.top&&e.clientY<=spot.bottom;
  if(!el||el.disabled||(!inside&&!el.contains(e.target)))return;
  if(['use','tutorialUse'].includes(el.dataset.a)||guidedServer()&&el.dataset.a==='fill'){act(el);return}
  S.tut++;act(el);save();draw();return;
 }
 if(R.s==='stock'&&R.c&&e.target.closest('.shop-detail>.ff-village')){A.unpick();return}
 const inStreet=mountedStreet?.root.contains(e.target);
 // 학습·전투 마을의 건물을 누르면 업종과 종목 이름을 보여 줘요(끌어 넘긴 직후의 클릭은 빼요).
 if(inStreet&&e.detail&&['map','ses','battle'].includes(R.s)&&S.tut==null&&Date.now()-swipedAt>300&&!e.target.closest('[data-a]')){mountedStreet.inspect?.(e);return}
 const mapTap=inStreet&&e.detail&&!e.target.closest('.vtag,.vsel,.vmembers');
 const el=mapTap?mountedStreet.pick(e):e.target.closest('[data-a]');
 if(el?.dataset.a&&!el.disabled)act(el);
 else if(mapTap&&R.s==='home'&&S.tut==null)mountedStreet.selectHome();
});
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('[role=button][data-a]')){e.preventDefault();e.target.click()}if(e.key==='Escape'&&S.tut==null)A.close()});
document.addEventListener('input',e=>{const t=e.target;
 if(t.id==='selfw'){R.w=+t.value;const f=document.createElement('div');f.innerHTML=V[R.s]();$('#sw').textContent=t.value+'%';$('#sm').textContent=f.querySelector('#sm').textContent}});
// 상점 시트 손잡이를 끌어서 올리고 내려요. 손을 떼면 펼침·접힘 중 가까운 쪽으로 붙어요
document.addEventListener('pointerdown',e=>{
 const grab=e.target.closest('.shopsheet .shop-grab');
 if(!grab||e.button)return;
 const sheet=grab.parentElement,start=e.clientY,from=sheet.offsetHeight,top=sheet.parentElement.clientHeight-8;
 let moved=false;
 grab.setPointerCapture(e.pointerId);
 const move=ev=>{
  const dy=ev.clientY-start;
  if(!moved&&Math.abs(dy)<6)return;
  moved=true;
  sheet.getAnimations().forEach(animation=>animation.cancel());
  sheet.dataset.dragging='';
  sheet.style.maxHeight='none';
  sheet.style.height=Math.max(120,Math.min(top,from-dy))+'px';
 };
 const end=ev=>{
  grab.removeEventListener('pointermove',move);
  if(!moved||!sheet.isConnected)return;
  shopDragEnd=Date.now();
  const dy=ev.clientY-start;
  // 끌어 놓은 높이에서 이어서 움직여요. 인라인 크기를 지우기 전에 재야 해요
  const shown=sheet.offsetHeight;
  shopUp=dy<-40?true:dy>40?false:shopUp;
  draw();
  const next=$('.shopsheet');
  if(next&&!reducedMotion())next.animate([{height:shown+'px'},{height:next.offsetHeight+'px'}],{duration:180,easing:'ease-out'});
 };
 grab.addEventListener('pointermove',move);
 grab.addEventListener('pointerup',end,{once:true});
 grab.addEventListener('pointercancel',end,{once:true});
});
document.addEventListener('toggle',e=>{if(e.target.matches('.shop-chart'))R.chartOpen=e.target.open},true);
// 웹뷰 자산 시트는 손잡이에서만 끌고, 상세 영역은 기본 스크롤을 쓴다.
if(webview){
 let drag;
 const app=$('#app');
 app.addEventListener('touchstart',e=>{
  const grab=e.target.closest('.ff-sheet-grab');
  if(!grab||S.tut!=null||e.touches.length!==1)return;
  const {identifier,clientX,clientY}=e.touches[0],sheet=grab.parentElement;
  if(sheet!==$('.hs'))return;
  const offset=sheet.getBoundingClientRect().bottom-sheet.parentElement.getBoundingClientRect().bottom;
  const limit=sheet.offsetHeight-parseFloat(getComputedStyle(sheet).getPropertyValue('--sheet-peek'));
  drag={grab,sheet,identifier,clientX,clientY,offset,limit,route:R,position:offset};
 },{passive:true});
 app.addEventListener('touchmove',e=>{
  if(!drag||drag.route!==R||!drag.sheet.isConnected||e.touches.length!==1)return;
  const touch=e.touches[0],dy=touch.clientY-drag.clientY,dx=touch.clientX-drag.clientX;
  if(touch.identifier!==drag.identifier||(!drag.moving&&(Math.abs(dy)<6||Math.abs(dy)<=Math.abs(dx))))return;
  const {sheet,offset,limit}=drag;
  if(!drag.moving){
   sheet.getAnimations().forEach(animation=>animation.cancel());
   sheet.style.transition='none';
   drag.moving=true;
  }
  drag.position=Math.max(0,Math.min(limit,offset+dy));
  sheet.style.transform=`translateY(${drag.position}px)`;
 },{passive:true});
 const finish=e=>{
  const touch=drag&&Array.from(e.changedTouches).find(t=>t.identifier===drag.identifier);
  if(!touch)return;
  const {grab,sheet,route,clientY,position,moving}=drag;
  drag=null;
  if(!moving||route!==R||!sheet.isConnected)return;
  const delta=touch.clientY-clientY;
  const switchSheet=e.type==='touchend'&&(route.s==='home'?delta<-36:delta>36);
  if(e.cancelable)e.preventDefault();
  sheet.style.removeProperty('transform');
  sheet.style.removeProperty('transition');
  if(switchSheet)act(grab);
  const target=$('.hs');
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
   target.animate([{transform:`translateY(${position}px)`},{transform:getComputedStyle(target).transform}],{duration:180,easing:'ease-out'});
  }
 };
 app.addEventListener('touchend',finish,{passive:false});
 app.addEventListener('touchcancel',finish,{passive:true});
}
// 터치는 브라우저 스크롤을 쓰고, 마우스 드래그만 보완한다.
{
 let drag;
 document.addEventListener('pointerdown',e=>{
  const row=e.target.closest('.battle-hand-row');
  if(!row||e.pointerType!=='mouse'||e.button!==0||S.tut!=null)return;
  drag={row,id:e.pointerId,x:e.clientX,scale:row.getBoundingClientRect().width/row.offsetWidth,left:row.scrollLeft};
 });
 document.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId||!drag.row.isConnected)return;
  const {row,x,scale,left}=drag,delta=e.clientX-x;
  if(!row.hasAttribute('data-drag')){
   if(Math.abs(delta)<5)return;
   row.setPointerCapture(e.pointerId);
   row.setAttribute('data-drag','');
  }
  row.scrollLeft=left-delta/scale;
 });
 const endDrag=e=>{
  if(drag?.id!==e.pointerId)return;
  drag.row.removeAttribute('data-drag');
  drag=null;
 };
 document.addEventListener('pointerup',endDrag);
 document.addEventListener('pointercancel',endDrag);
}
// 학습 마을을 좌우로 끌어 넘긴다
let swipedAt=0;
{let g;
 const stop=e=>{if(!g||e.pointerId!==g.id)return;const {v,x,dx,run}=g;g=null;if(dx)swipedAt=Date.now();if(run!==R||!v.isConnected)return;v.style.transform='';
  const s=e.type==='pointerup'&&Math.abs(dx)>48&&STAGES[STAGES.indexOf(sel())-Math.sign(dx)];
  if(s)slide(s.id,dx);else if(dx&&!matchMedia('(prefers-reduced-motion: reduce)').matches)v.animate([{transform:`translateX(${x}px)`},{transform:'none'}],{duration:200,easing:'ease-out'})};
 addEventListener('pointerdown',e=>{const f=e.target.closest('.lrn .ff-village');if(!f||g||S.tut!=null||e.button)return;g={id:e.pointerId,v:f.querySelector('.ff-street'),k:f.getBoundingClientRect().width/f.clientWidth,sx:e.clientX,dx:0,x:0,run:R}});
 addEventListener('pointermove',e=>{if(!g||e.pointerId!==g.id)return;const d=(e.clientX-g.sx)/g.k;if(!g.dx&&Math.abs(d)<6)return;g.dx=d;g.x=STAGES[STAGES.indexOf(sel())-Math.sign(d)]?d:d/4;g.v.style.transform=`translateX(${g.x}px)`});
 addEventListener('pointerup',stop);addEventListener('pointercancel',stop)}
function fit(){
 document.documentElement.toggleAttribute('data-tall',!webview||innerHeight>=640);
 zoom();
}
fit();
addEventListener('resize',()=>{fit();if(!webview&&!document.activeElement?.matches('input'))draw()});
if(!connectedAccount&&S.began&&S.tut==null)R={s:'home'};
else if(!connectedAccount&&S.tut!=null)resume();
draw();
}
