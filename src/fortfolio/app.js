import '../../prototypes/gudgun/fortfolio/learning-hand.js';
import { CARD, CARD_SECTOR, CH, GROUPS, PRACTICE, groupOf, noteGroup, SEC, STAGES as DEMO_STAGES, STOCKS, impact, kospi, reason, total } from './data.js';
import { BADGES, I, ic, tierEmblem, won, swon, r1, sg, cl, esc, r100 } from './display.ts';
import { attackServerResult, learningHoldings, learningResult, practicePlay, practiceRaidResult, questServerResult, serverPlay, stack } from './learning.js';
import { exampleHoldings } from './street/sample.js';
import { LEVEL_KRW, ZONES, levelFor } from './street/layout.js';
import {approvedAtlas, approvedBounds, districtStreet, tutorialHouse} from './street/district.js';
import { ApiError, getSubquests, openSubquestBox, getTierBoxes, openTierBox, attackQuest, playQuest, getQuests, debugUser, advanceTutorial, getAttack, getChart, getGameCash, getGameCards, getGameTier, getTierTop, getHand, getMyPortfolio, getOrders, getPrices, getReceivedAttacks, getMe, updateProfile, getFriends, requestFriend, acceptFriend, removeFriend, getDuels, getDuel, openDuelSocket, requestDuel, acceptDuel, dropDuel, duelAttack, duelRematch, forfeitDuel, getStockInfo, getStocks, getVillage, getVillages, releaseRaid, reserveRaid, stressTest, submitAttack, getTutorial, playTutorial, submitGameOrder } from '../api';
import { disablePush, enablePush, pushEnabled, pushPermission, signOut } from '../push';
import { serverCardKey } from './battle/art';
import { animatePreviewUse, previewCard, previewCardPlaying, previewFace, snapshotPreviewHand, syncPreviewSelection } from './battle/card-preview.js';
import { renderRaidHud } from './battle/raid-hud.js';
import { tutorialCheckpoint, tutorialVillage } from './tutorial.js';
import waitPose from '../../prototypes/gudgun/fortfolio/img/pose-wait.png?url';
import { playAttack } from './attack-fx/index.js';
import { loadingMarkup } from './loading.js';
import { checkProgress } from './progress-fx/index.js';
import { sfx, music } from './sound/index.js';
import { cardStory, sentences, splitBar, splitKey } from './card-info.js';
import { isKrxSessionOpen } from './market-hours.js';
import { applyServer, applyTierServer, boxRange, claimableStage, questState, questView, recordAdventure, recordBattle, recordBuy, recordClaim, recordSell, recordTierClaim, sampleInfo, startWelcome, syncLive, welcomePending, welcomeView, tierClaimable, tierRewardView, tierRewards } from './subquests.js';
import { drawChests, openRewardChest } from './reward-chest/index.js';

const $=q=>document.querySelector(q),$$=q=>[...document.querySelectorAll(q)];
const secColor=s=>!Object.hasOwn(ZONES,s)?'var(--ash)':`var(--sector-${s})`;
const REWARD=100000,NAMES=['하늘 마을 12','노을 마을 34','바다 마을 08','별빛 마을 57'];
const params = new URLSearchParams(location.search);
const webview = params.get('webview') === '1' ||
  (!params.has('webview') && matchMedia('(max-width: 560px)').matches);
const connectedAccount = params.get('demo') !== '1';
// 실제 계정은 서버 마을(id 1~15)과 맞는 예전 단계표를, 체험 모드는 업종 하나씩 배우는 1~8단계가 들어간 단계표를 써요.
const STAGES = DEMO_STAGES;
const reviewMode=import.meta.env.DEV&&!connectedAccount&&params.get('review')==='1';
const ledgerStorage=reviewMode?sessionStorage:localStorage;
const KEY = connectedAccount ? 'ff1203' : reviewMode ? 'ff-feedback-review' : 'ff-game-prototype';
// 입장 화면에도 적용되도록 시작 전에 붙인다
if(webview)document.documentElement.dataset.webview='';
const lightModes={auto:'자동',day:'낮',night:'밤'};
let villageLight='auto', previewLight=params.get('time');
try{const preference=localStorage.getItem('ff-village-light');if(Object.hasOwn(lightModes,preference))villageLight=preference}catch{}
function syncVillageLight(){
 const {dataset}=document.documentElement;
 const time=['day','night'].includes(previewLight)?previewLight:villageLight==='auto'?(isKrxSessionOpen()?'day':'night'):villageLight;
 if(dataset.ffTime===time)return false;
 dataset.ffTime=time;
 return true;
}
syncVillageLight();
// 구형 브라우저(크롬 127 이하 등)는 CSS zoom으로 키운 요소의 위치를 키우기 전 값으로 알려줘요.
function rectsFollowZoom(){
 const probe=document.createElement('div');
 probe.style.cssText='position:absolute;visibility:hidden;width:10px;zoom:2';
 document.documentElement.append(probe);
 const follows=probe.getBoundingClientRect().width>15;
 probe.remove();
 return follows;
}
function zoom(){
 const {style,clientWidth:width}=document.documentElement;
 if(webview){
  // 그런 브라우저에서 손패를 키우면 튜토리얼 강조 상자가 카드에서 밀려나서, 원래 크기로 둬요.
  style.setProperty('--learning-hand-scale',rectsFollowZoom()?Math.max(1,Math.min(1.2,width/325)):1);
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
const fresh=()=>({name:NAMES[0],cash:10000,hold:{},px:Object.fromEntries(BASE.map(k=>[k,STOCKS[k][2]])),done:{},log:[],atks:null,atk:null,ch:[],v:4,tut:null,began:false,real:0,market:true,presets:[],ser:null,seatsAt:2,sq:null});
// 이전 튜토리얼 단계 번호를 새 단계에 맞춰 이어가요.
const tutorialV2=[0,0,1,2,3,4,5,6,7,7,8,9,10,11,12,13,14,15,16,17,18,19,19];
// v3 → v4: 종목 선택(3)과 다른 카드 안내(12) 단계를 뺐어요.
const tutorialV3=[0,1,2,3,3,4,5,6,7,8,9,10,11,11,12,13,14,15,16,17];
let S=fresh();
try {
 const o=JSON.parse(ledgerStorage.getItem(KEY)||'{}');
 S={...fresh(),...o,v:4,seatsAt:o.seatsAt};
 if(o.tut!=null&&o.v===2)S.tut=tutorialV3[tutorialV2[o.tut]]??null;
 else if(o.tut!=null&&o.v===3)S.tut=tutorialV3[o.tut]??null;
 else if(o.tut>=10&&o.v!==4)S={...fresh(),began:true,tut:0};
}catch{}
delete S.scope;
// 저장된 실제 가격에 맞는 등락률도 함께 불러와요. 없으면 첫 시세가 올 때까지 예시 등락률이 붙어요.
// 산 종목은 다시 열어도 보이게 DB 종목의 이름·업종을 저장해 둬요.
// ETF를 게임에서 뺐어요. 예전 저장에 남은 ETF(KODEX 200·고배당, DB에서 산 ETF)는 산 값만큼 현금으로 돌려주고 지워요.
for(const c in S.meta)if(S.meta[c]?.[1]==='etf')delete S.meta[c];
for(const c of Object.keys(S.hold))if(c==='k2'||c==='kd'||(!STOCKS[c]&&!S.meta?.[c])){const h=S.hold[c];S.cash+=Math.round((h?.q??0)*(h?.a??0))||0;delete S.hold[c]}
for(const c in S.meta)STOCKS[c]??=[...S.meta[c],S.px[c]??NaN,0,c];
for(const c in S.rt)if(STOCKS[c])STOCKS[c][3]=S.rt[c];
const save=()=>{try{
 const data=connectedAccount?{v:S.v,done:S.done,ch:S.ch,street:S.street,seats:S.seats,seatsAt:S.seatsAt,name:S.name,sq:S.sq}:S;
 ledgerStorage.setItem(KEY,JSON.stringify(data));
}catch{}};
if(connectedAccount){
 const local=S;
 S={...fresh(),done:local.done,ch:local.ch,street:local.street,seats:local.seats,seatsAt:local.seatsAt,name:local.name,sq:local.sq,cash:0,px:{}};
}
// 예전에는 업종이 꼭 넷이면 그릴 때마다 맨 위 업종을 오른쪽 위 자리로 옮겨 그렸어요.
// 지금은 저장된 자리를 그대로 그리니, 그렇게 보이던 마을은 보이던 자리를 한 번만 그대로 저장해 둬요.
if(S.seatsAt!==2){
 const seats=S.seats;
 if(seats?.length===4&&seats.every(Boolean)&&new Set(seats).size===4)S.seats=[null,seats[1],seats[2],seats[3],seats[0]];
 S.seatsAt=2;
}
let R={s:'start'},ses=null,toastMsg='',toastInVillage=false,timer=0;
let loadingNotice;
function placeLoadingNotice(){
 const notice=loadingNotice;
 if(!notice?.element)return;
 if(notice.route!==R||!notice.isCurrent()){notice.element.remove();return}
 const host=$('.ff-home-dialog[open]')||$('.ff-phone');
 if(host&&notice.element.parentNode!==host)host.append(notice.element);
}
function waitOnScreen(title,isCurrent=()=>true){
 loadingNotice?.element?.remove();
 const notice=loadingNotice={route:R,isCurrent};
 const delay=setTimeout(()=>{
  if(loadingNotice!==notice||notice.route!==R||!isCurrent())return;
  const element=notice.element=document.createElement('div');
  element.className='ff-wait-float ff-wait-float--ready';
  element.innerHTML=loadingMarkup(title,'',true);
  placeLoadingNotice();
 },220);
 return ()=>{
  clearTimeout(delay);
  notice.element?.remove();
  if(loadingNotice===notice)loadingNotice=undefined;
 };
}
let previewOrigin;
const previewBattle=()=>R.s==='battle'?raid:R.s==='ses'?ses:null;
// 지금 위로 올려 둔 카드(스트레스 테스트·모험·전투)
const liftedCard=()=>R.s==='self'?(R.hit||R.fx?null:R.f):!R.quit&&(previewBattle()?.phase==='pick'||previewBattle()?.launching)?previewBattle().sel:null;
const villageNameKey = 'ff-village-name:' + nickname;
let accountVillageName;
if(connectedAccount)try{accountVillageName=localStorage.getItem(villageNameKey)}catch{}
// 실제 시세(백엔드 /prices, 키움). 받은 종목은 예시 가격 대신 이 값을 써요. 못 받으면 예시 가격 그대로예요.
const live=new Set(),checkedPrices=new Set(),noRate=new Set(); // noRate: 시세는 왔지만 등락률이 빈 종목
function requestQuotes(keys,done){
 getPrices(keys.map(c=>STOCKS[c][4])).then(({quotes})=>{applyQuotes(quotes);save()},()=>{}).finally(()=>{
  keys.forEach(c=>checkedPrices.add(c));
  done();
 });
}
function loadPrices(first){
 if(document.hidden&&!first)return; // 백그라운드 탭에서 열려도 첫 시세는 받아요
 // 한 번에 50개까지라서 기본 종목·보유 종목·보고 있는 종목만 새로 받아요.
 getPrices([...new Set([...Object.keys(S.hold),R.c,...BASE])].filter(k=>k!=='gk').map(k=>STOCKS[k]?.[4]).filter(Boolean).slice(0,50)).then(({quotes})=>{
  applyQuotes(quotes);
  if(!quotes.length)return;
  save();
  if(R.s==='stock'&&R.k)redrawList(listKey());
  else if((R.s==='stock'||R.s==='order')&&!orderPending&&!R.done&&!R.orderError||
   R.s==='trade'||first&&R.s==='home'&&!$('.ff-name-dialog[open],.ff-home-menu'))draw();
  else if(R.s==='home'||R.s==='acct')draw(true);
 },()=>{});
}
if(connectedAccount)setInterval(loadPrices,60000);
let account, tutorial, accountError=false, accountBusy=false, orderPending=false;
let tutorialCards=[], tutorialError='';
const guidedServer=()=>connectedAccount&&S.tut!=null;
const practiceVillage=()=>guidedServer()?tutorialVillage:PRACTICE;
const safeOrders = {busy:false, rows:null, error:false};
let received, receivedError=false;
// 종 배지: 종을 마지막으로 열었을 때의 최신 공격보다 나중에 받은 공격 수예요. 그 공격의 id를 닉네임별로 이 기기에 남겨요.
const seenAttackKey='ff-attack-seen:'+nickname;
let unseenAttacks=0;
function loadReceived(){
 const before=unseenAttacks;
 return getReceivedAttacks().then(rows=>{
  received=rows;receivedError=false;
  if(R.s==='alerts'||R.s==='serverAttack')localStorage.setItem(seenAttackKey,rows[0]?.id??''); // 종을 열어 두었으면 다 본 거예요
  const at=rows.findIndex(row=>row.id===localStorage.getItem(seenAttackKey));
  unseenAttacks=at<0?rows.length:at;
 },()=>{receivedError=true}).then(()=>{
  if(R.s==='alerts')draw();
  else if(R.s==='home'&&unseenAttacks!==before)draw(true);
 });
}
// 공격 푸시가 오거나(public/sw.js가 알려요) 게임으로 돌아오면 종을 다시 맞춰요.
const refreshAttacks=()=>{if(account&&tutorial?.step==='done')loadReceived()};
if(connectedAccount){
 navigator.serviceWorker?.addEventListener('message',event=>{
  if(event.data?.type==='attack')refreshAttacks();
  if(['friend_request','duel'].includes(event.data?.type))refreshFriendNotifications();
  if(event.data?.type==='open_requests')openRequests();
 });
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden)return;
  refreshAttacks();refreshFriendNotifications();
 });
 setInterval(()=>{if(!document.hidden&&['home','friends'].includes(R.s))refreshFriendNotifications()},30_000);
}
async function loadAccount(practice){
 const [portfolio,cash,rank]=await Promise.all([
  getMyPortfolio().catch(error=>{if(error instanceof ApiError&&error.status===404)return null;throw error}),
  getGameCash(),getGameTier(),
 ]);
 const holdings={};
 for(const row of portfolio?.holdings??[]){
  if(isEtf(row))continue;   // ETF는 게임에서 다루지 않아요
  noteGroup(row.name,row.group_name);
  if(row.symbol===practice?.stock_symbol){
   holdings.gk={q:Number(row.quantity),a:Number(row.price)};
   S.px.gk=Number(practice.stock_price);
   continue;
  }
  const key=keyOf(row.symbol)??row.symbol;
  // 시세를 못 받은 종목에 평균 매수가(row.price)를 현재가처럼 넣지 않아요. 매도 창에 구매가가 뜨게 돼요.
  STOCKS[key]=[row.name,SECODE[row.sector_code]||'industrial',STOCKS[key]?.[2]??NaN,STOCKS[key]?.[3]??0,row.symbol];
  if(row.current_price!=null)S.px[key]=Number(row.current_price);
  holdings[key]={q:Number(row.quantity),a:Number(row.price),v:Number(row.current_value??row.market_value)};
 }
 S.hold=holdings;
 S.cash=Number(cash.balance);
 account={ladder:rank.ladder,tier:rank.tier,bestTier:rank.best_tier,total:Number(rank.total_assets),next:rank.next_tier??null,nextAt:rank.next_tier_at==null?null:Number(rank.next_tier_at)};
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
 if(account&&tutorial?.step==='done'){loadPrices(true);loadReceived();refreshFriendNotifications()}
 // 대전 요청 알림으로 새로 열었으면 요청함부터 보여 줘요(public/sw.js).
 const url=new URL(location.href);
 if(url.searchParams.get('open')==='requests'){url.searchParams.delete('open');history.replaceState(history.state,'',url);openRequests()}
}
function openRequests(){
 if(account&&tutorial?.step==='done'&&!traveling)nav({s:'friends',tab:'req'});
}
async function loadTutorialState(next){
 tutorial=next;
 await loadAccount(next.step==='done'?undefined:next);
 if(next.step==='done')loadServerBoxes().then(()=>draw(),()=>{});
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
 const finishWaiting=step==='attack'?undefined:waitOnScreen('처리하는 중이에요');
 try{
  const result=await action();
  await loadTutorialState(result);
  await apply(result);
 }catch{
  tutorialError='진행을 확인하지 못했어요. 서버에 저장된 단계부터 이어갈 수 있어요.';
 }finally{finishWaiting?.();orderPending=false;draw()}
}
function tutorialOrder(){
 const step=tutorial.step;
 if((step!=='buy'&&step!=='sell')||R.c!=='gk'||R.n!==1||R.o!==step)return;
 const price=Number(tutorial.stock_price),previousCost=S.hold.gk?.a;
 return tutorialAction(step,()=>advanceTutorial(step),()=>{
  sfx(step==='sell'?'sell':'buy');
  if(step==='sell'){startWelcome(questState(S));save()}
  R={s:'stock',c:'gk',from:'go:home',done:{tutorial:true,sell:step==='sell',first:step==='buy',
   n:STOCKS.gk[0],q:1,p:price,a:price,left:step==='buy'?1:0,...(step==='buy'?{avg:price}:{cost:S.hold.gk?.a??previousCost})}};
 });
}
async function placeOrder(){
 if(orderPending||!R.o)return;
 const route=R, side=route.o, key=route.c, symbol=STOCKS[key][4];
 if(!symbol||orderIssue(route))return;
 const previousQty=S.hold[key]?.q??0,previousCost=S.hold[key]?.a;
 orderPending=true;delete route.orderError;draw();
 const finishWaiting=waitOnScreen('주문을 처리하고 있어요');
 try{
  const {order,cash_balance}=await submitGameOrder(symbol,side,route.n);
  sfx(side==='sell'?'sell':'buy');   // 체결: 매수는 짤랑, 매도는 동전이 쏟아져요
  S.cash=Number(cash_balance);
  delete route.o;
  delete route.n;
  const q=Number(order.quantity),p=Number(order.price),sell=side==='sell';
  route.done={sell,first:previousQty===0,n:order.name,q,p,a:Number(order.amount),cost:sell?previousCost:undefined,
   left:previousQty+(sell?-q:q),growth:orderGrowth(previousQty,sell?-q:q,p),
   pl:order.realized_pnl===null?null:Number(order.realized_pnl),
   at:new Date(order.created_at).toLocaleTimeString('ko-KR')};
  safeOrders.rows=null;
  try{
   await loadAccount();
   route.done.left=S.hold[key]?.q||0;
   route.done.avg=S.hold[key]?.a;
  }catch{account=null}
  subqTrade({side,key,profit:route.done.pl??0}).catch(()=>{});
 }catch(error){
  route.orderError=error instanceof ApiError&&error.status===409?'현금이나 보유 수량이 부족해요'
   :error instanceof ApiError&&error.status===503?'서버에서 현재가를 확인하지 못했어요'
   :'주문 결과를 확인하지 못했어요. 재주문하기 전에 거래 내역을 확인해 주세요.';
 }finally{finishWaiting();orderPending=false;draw()}
}
const keyOf=sym=>Object.keys(STOCKS).find(k=>STOCKS[k][4]===sym);
function applyQuotes(quotes){for(const q of quotes){const c=keyOf(q.symbol);if(!c)continue;STOCKS[c][2]=S.px[c]=Number(q.price);(S.rt??={})[c]=STOCKS[c][3]=Number(q.change_rate??0);noRate[q.change_rate==null?'add':'delete'](c);live.add(c)}}
// 섹터·업종 목록은 DB(/stocks)에서 시가총액 순으로 10개씩 받아요. 더보기를 누르면 다음 10개를 받아요.
// ETF는 게임에서 다루지 않아요. 서버 목록·보유 종목에서 ETF(업종 코드 00, 시장 ETF)는 빼요
const isEtf=row=>row?.sector_code==='00'||row?.market==='ETF';
const SECODE={'10':'energy','20':'materials','30':'industrial','40':'mobility','50':'it','60':'finance','70':'consumer','80':'health','90':'media'},CODE=Object.fromEntries(Object.entries(SECODE).map(([c,k])=>[k,c]));
// 2단계 업종(KRICS). 섹터를 고르면 아래 한 줄로 보여요.
const lists={},stockInfo={};let stockListTimer=0,searchTimer=0,shopSort='cap';
const SORTS={cap:'시가총액순',popular:'인기순'};
// 모의 화면의 인기순은 고정된 예시 순서예요.
const DEMO_POPULAR=['ss','hy','nv','hm','kk','ce','kb','ha','po','ki','lg','hd','yu','am','sh','kz','ho','lc'];
// 섹터·업종·정렬·검색어를 다시 고르면 처음 10개부터 보여요.
const resetLists=()=>{for(const k in lists)delete lists[k]};
const listKey=()=>{const base=R.g?'g:'+R.g:R.k==='all'?'all':CODE[R.k]?'s:'+CODE[R.k]:'';return base&&[base,shopSort,(R.q||'').trim()].join('|')};
function more(key){
 if(!connectedAccount||!key)return;
 const l=lists[key]??={keys:[],done:false};if(l.busy||l.done)return;l.busy=true;l.err=false;
 const [base,sort,...rest]=key.split('|'),q=rest.join('|'),v=base.slice(2);
 const filter=base==='all'?{}:base[0]==='g'?{group_code:v}:{sector_code:v};
 getStocks({...filter,...(q?{q}:{}),...(sort==='popular'?{sort:'popular'}:{}),limit:10,offset:l.keys.length}).then(rows=>{
  const add=rows.filter(s=>!isEtf(s)).map(s=>{let c=keyOf(s.symbol);if(!c){c=s.symbol;STOCKS[c]=[s.name,SECODE[s.sector_code]||'industrial',S.px[c]??NaN,S.rt?.[c]??0,c];(S.meta??={})[c]=STOCKS[c].slice(0,2)}
   stockInfo[c]={market:s.market,group:s.group_name,cap:s.market_cap,holders:s.holders};noteGroup(s.name,s.group_name);return c});
  const n=l.keys.length;l.keys.push(...add.filter(c=>!l.keys.includes(c)));l.done=rows.length<10||l.keys.length===n;l.busy=false; // 새 종목이 없으면 멈춰요(offset을 모르는 예전 서버 대비)
  redrawList(key);
  const need=add.filter(c=>!live.has(c));
  if(need.length)requestQuotes(need,()=>redrawList(key));
 },()=>{l.busy=false;l.err=true;redrawList(key)});
}
// 목록만 바꿔 끼워요. 화면 전체를 다시 그리면 검색창의 글자 조합과 스크롤이 끊겨요.
function redrawList(key){
 const list=$('.ff-shop-results');
 if(!list||R.s!=='stock'||listKey()!==key||orderPending||R.done)return;
 const focused=list.contains(document.activeElement)?document.activeElement.dataset.a:null;
 list.innerHTML=shopResults();
 if(focused)(list.querySelector(`[data-a="${CSS.escape(focused)}"]`)??list.querySelector('button:last-of-type'))?.focus({preventScroll:true});
}
// ── 계산
// 새 시세를 받은 종목은 그 값으로, 못 받은 종목은 계좌를 조회할 때의 평가액으로 계산해요.
const valueOf=(k,h)=>live.has(k)?h.q*S.px[k]:h.v??h.q*S.px[k];
const held=()=>Object.entries(S.hold).map(([k,h])=>({k,n:STOCKS[k][0],s:STOCKS[k][1],q:h.q,a:h.a,p:valueOf(k,h)/h.q,v:valueOf(k,h)})).sort((a,b)=>b.v-a.v);
const exampleRate=()=>{const base=S.hold.gk?.a??(connectedAccount?S.px.gk:STOCKS.gk[2]);return base>0?(S.px.gk/base-1)*100:0};
const bld=()=>held().reduce((a,h)=>a+h.v,0),tot=()=>bld()+S.cash;
// 보유 종목 수익률은 평균 매수가 기준이에요. 전일 종가 기준이면 산 직후에도 그날 등락만큼 손익이 생겨 보여요.
const buyRate=k=>{if(k==='gk')return exampleRate();const h=S.hold[k],r=h?.a>0?(valueOf(k,h)/(h.q*h.a)-1)*100:NaN;return Number.isFinite(r)?r:null};
const TIERS=['브론즈','실버','골드','플래티넘','다이아몬드','영웅'],TCUT=[0,10500000,13000000,17000000,25000000,50000000]; // 임시 구간
// 가장 높은 티어는 영웅이에요. 서버는 master로 보내요.
const TIER_NAMES={bronze:'브론즈',silver:'실버',gold:'골드',platinum:'플래티넘',diamond:'다이아몬드',hero:'영웅',master:'영웅'};
const tier=()=>account?TIER_NAMES[account.tier]??account.tier:TIERS[TCUT.filter(c=>tot()>=c).length-1];
const TIER_ICONS=['bronze','silver','gold','platinum','diamond','master'];
const bestTierIndex=()=>Math.max(0,TIERS.indexOf(tier()),
 connectedAccount?TIERS.indexOf(TIER_NAMES[account?.bestTier]):S.bestTier??0);
const myHold=()=>{const b=bld();return held().map(h=>[h.n,h.s,h.v/b*100,h.k])};
// ── 부품
const btn=(t,a,p='pri',x='')=>`<button type="button" class="ff-btn ff-btn--${p}" data-a="${a}" ${x}>${t}</button>`;
const host=(t,back,r='',backLabel='뒤로')=>t||back||r?`<div class="ff-host">${back?`<button type="button" class="bk" data-a="${back}" aria-label="${backLabel}">${ic(I.back,16)}</button>`:''}${t}${r}</div>`:'';
const brand=webview?'':'FortFolio';
// 홈·모험·전투가 같이 쓰는 위쪽 줄: 마을 위에 떠 있는 둥근 단추와 이름표. mode는 내 마을과 다른 곳임을 알리는 표시예요.
const MODES={visit:['방문','learn'],adventure:['모험','adventure']};
const hud=(title,{back,backLabel='뒤로',mode,right=''}={})=>{const [badge,icon]=MODES[mode]??[];
 return `<header class="ff-hud"${mode?` data-mode="${mode}"`:''}>${back?`<button type="button" class="ff-hud-btn" data-a="${back}" aria-label="${backLabel}">${ic(I.back,20)}</button>`:''}<h1 class="ff-hud-title">${icon?`<span class="ff-hud-emblem" aria-hidden="true">${ic(I[icon],18)}</span>`:''}<span class="ff-hud-name">${title}</span>${badge?`<em class="ff-hud-badge">${badge}</em>`:''}</h1>${right?`<div class="ff-hud-tools">${right}</div>`:''}</header>`};
// 카드 결과를 기다리는 동안 마을 가운데에 표시해요.
const villageLoading=t=>`<div class="ff-wait-float">${loadingMarkup(t,'',true)}</div>`;
const pg=(t,back,b,f='',cls='')=>host(t,back)+`<div class="pg ${cls}">${b}</div>`+(f?`<div class="pf">${f}</div>`:'');
const st=(t,back,v,inn,cls='')=>host(t,back)+`<div class="ff-stage ${cls}"><div class="ff-village">${v}</div>${inn}</div>`;
const pop=(b,close='close',x='')=>`<div class="scrim" data-a="${close}"></div><div class="ff-popsheet ${x}" role="dialog" aria-modal="true">${b}</div>`;
// 전체 화면 대신 마을 위에 뜨는 가운데 팝업. 위아래로 마을이 보여요.
const dialog=(title,close,body,foot='',className='')=>`<div class="ff-stage ff-dialogstage ${className}"><div class="ff-village" aria-hidden="true">${myVillage({layout:'home'})}</div><div class="scrim" ${close?`data-a="${close}"`:''}></div><section class="ff-pop ff-dialog" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header><h3>${esc(title)}</h3>${close?`<button type="button" class="ff-dialog-x" data-a="${close}" aria-label="닫기">✕</button>`:''}</header><div class="ff-dialog-body">${body}</div>${foot?`<div class="ff-dialog-foot">${foot}</div>`:''}</section></div>`;
const card=(h,b)=>`<section class="ff-card2">${h?`<h4>${h}</h4>`:''}${b}</section>`;
const ln=(a,b,c,d,act)=>`<${act?'button type="button"':'div'} class="ln" ${act?`data-a="${act}"`:''}><span><b>${a}</b>${b?`<small>${b}</small>`:''}</span><span>${c}${d||''}</span></${act?'button':'div'}>`;
const kv=o=>`<div class="kv2">${o.map(([a,b,c])=>`<span>${a}<b class="${c||''}">${b}</b></span>`).join('')}</div>`;
// m: 마을 가치의 변화율. 내리면 피해율(양수), 오르면 변화로 보여준다
const dmg=m=>r1(m)>0?['마을 변화',sg(m),'up']:['피해율',Math.abs(r1(m)).toFixed(1)+'%',r1(m)<0?'down':''];
// 결과 카드와 상세 창이 같은 말(피해율)과 같은 숫자를 쓰게 해요.
const dmgText=m=>dmg(m).slice(0,2).join(' ');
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
// 아치형 타이틀: Fort는 밝은 분홍, Folio는 흰색. 뒤의 글자는 얕은 옆면이에요.
const launchLogo=`<svg viewBox="0 0 800 260" role="img" aria-label="FortFolio"><path id="ffArcSide" d="M40 224 Q400 128 760 224" fill="none"/><path id="ffArc" d="M40 216 Q400 120 760 216" fill="none"/><text aria-hidden="true"><textPath href="#ffArcSide" startOffset="50%">FortFolio</textPath></text><text><textPath href="#ffArc" startOffset="50%"><tspan fill="#ff6fae">Fort</tspan><tspan fill="#fff">Folio</tspan></textPath></text></svg>`;
V.start=()=>`<div class="ff-stage ff-launch">
 <div class="ff-village" aria-hidden="true">${streetMarkup({holdings:exampleHoldings,cash:0,layout:'launch'})}</div>
 <div class="ff-launch-head"><h1 class="ff-launch-logo">${launchLogo}</h1></div>
 <div class="ff-launch-copy">${btn('시작하기','begin')}</div>
 </div>`;
// 보유·현금과 별도로 업종 자리 순서를 저장해요.
function villagePlan(positions,hit){
  const holdings=Object.entries(positions).filter(([,h])=>h.q>0).map(([id,h])=>{
   const [name,sector]=STOCKS[id];
   return {id,name,sector,qty:h.q,value:valueOf(id,h),change:typeof hit==='function'?hit(id):hit?impact(hit,name,sector):undefined};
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
 const rows = holdings.map((holding, i) => ({
  code: holding.k, name: holding.n, sector: SEC[holding.s], color: secColor(holding.s), qty: holding.q,
  price: holding.p, value: holding.v, rate: buyRate(holding.k), cost: holding.q * holding.a, weight: weights[i],
 }));
 // 평가손익: 평가금액 - 매수금액(수량 × 평균 매수가). 평가금액을 모르는 종목은 빼요.
 const priced = rows.filter(row => row.rate != null);
 const before = priced.reduce((sum, row) => sum + row.cost, 0);
 const profit = priced.reduce((sum, row) => sum + row.value, 0) - before;
 return {
  open,
  village: myVillage({interactive:!open}),
  villageName: (connectedAccount ? accountVillageName || nickname : S.name) || '내 마을',
  emblem: avatar(myIcon()), icon: myIcon(), icons: iconChoices(), changeIcon,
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
  alerts: S.tut != null ? 0 : connectedAccount ? unseenAttacks : (S.atks || []).filter(a => !a.seen).length,
  friendRequests: requestCount(),
  cash: S.cash,
  buildingValue,
  profit: rows.length && !priced.length ? null : profit,
  profitRate: rows.length && !priced.length ? null : before ? profit / before * 100 : 0,
  tier: tier(),
  canLogout: connectedAccount && !debugUser,
  holdings: rows,
  quests: S.tut==null?(welcomePending(questState(S))||claimableStage(questState(S),subqCtx())>=0?1:0):undefined,
  // 환영 선물을 알리는 동안(퀘스트를 처음 누르기 전)에는 다른 알림 점을 잠시 숨겨요.
  questGift: S.tut==null&&questState(S).welcome==='new'&&welcomePending(questState(S)),
  tierBoxes: S.tut==null&&questState(S).welcome!=='new'?tierClaimable(questState(S),subqCtx().tier):0,
  tutorialHolding: S.tut===13 ? rows.find(holding=>holding.code==='gk') : undefined,
 };
};
// 받은 공격. 시제품은 튜토리얼 뒤 첫 매수 때 예시 기록을 만들고, 피해는 그때 구성으로 고정해 계산한다
const attack=()=>{if(connectedAccount)return;if(S.atk){S.atks??=[{who:'노란 마을 14',f:S.atk.f,h:S.atk.h,t:Date.now(),seen:!!S.seen}];S.atk=null;save()}if(S.atks||S.tut!=null||!held().length)return;const h=myHold();S.atks=[['노란 마을 14','rate',0],['바다 마을 08','oil',1],['별빛 마을 57','chip',3]].map(([who,f,ago])=>({who,f,h,t:Date.now()-ago*864e5,seen:ago>0}));save()};
const avatar=icon=>{
 const rank=typeof icon==='string'&&icon.startsWith('tier_')?TIER_ICONS.indexOf(icon.slice(5)):-1;
 if(rank>=0){
  const name=TIERS[rank];
  return `<span class="ff-avatar ff-avatar--tier" data-tier="${name}">${tierEmblem(name,true)}</span>`;
 }
 if(Object.hasOwn(LETTERS,icon)){
  const [letter,color]=LETTERS[icon];
  return `<span class="ff-avatar ff-avatar--badge ff-avatar--letter" style="--badge:${color}"><svg viewBox="5 5 22 22" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${LETTER_PATHS[letter]}"/></svg></span>`;
 }
 if(POSES.includes(icon))return `<span class="ff-avatar" data-portrait="${icon}"><img src="${poseUrl(icon)}" alt=""></span>`;
 const [,color,path]=BADGES[icon]??BADGES.house;
 return `<span class="ff-avatar ff-avatar--badge" style="--badge:${color}"><svg viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd" aria-hidden="true"><path d="${path}"/></svg></span>`;
};
const LETTERS={letter_k:['k','#b12371'],letter_i:['i','#246782'],letter_w:['w','#564493'],letter_o:['o','#a34b37'],letter_o2:['o','#366843'],letter_m:['m','#6e4c3a']};
const LETTER_PATHS={
 k:'M11 8v16m10-12-10 7m4-3 6 8',
 i:'M16 8v.1m0 5v11',
 w:'M7 11l4 10 5-8 5 8 4-10',
 o:'M22 16a6 6 0 1 1-12 0 6 6 0 0 1 12 0z',
 m:'M8 21V11m0 3c1.5-4 8-4 8 1v6m0-7c1.5-4 8-4 8 1v6',
};
const POSES=['hello','point','cheer','worry','think','battle','build','buy','explain','proud','run','sad','surprise'];
const demoIcon=name=>({'노란 마을 14':'think','바다 마을 08':'battle','별빛 마을 57':'proud'})[name];
const revengeButton=name=>btn('복수하기','revenge:'+esc(name),'pri');
// 방어 기록(잃은 현금)과 공격 기록(가져온 현금)이 같은 행 모양을 써요.
// cap: 별을 얻었는데 하루 한도 때문에 돈이 오가지 않은 기록이에요(손실 한도 도달·수익 한도 도달).
const attackRow=(name,icon,action,unread=false,loss,gain,cap='')=>`<button type="button" class="ln ff-attack-row" data-a="${action}">
 ${avatar(icon)}<span><b>${esc(name)}${unread?'<i class="attack-unread" aria-label="안 읽음"></i>':''}</b>
 ${Number(loss)>0||cap&&gain==null?`<strong class="ff-attack-loss">현금 −${won(Number(loss)||0)}${cap?capNote(cap):''}</strong>`:''}${gain==null?'':`<strong class="ff-attack-gain">현금 +${won(Number(gain))}${cap?capNote(cap):''}</strong>`}</span><b><span class="ff-attack-more">상세 </span>보기</b></button>`;
const attackSummary=(name,icon,change,rows,loss,broken=[],back='go:alerts',gain)=>{
 const [label,value,color]=dmg(change);
 const sorted=[...rows].sort((a,b)=>a.change-b.change);
 return {back,body:card('',`<div class="ff-attack-summary">${avatar(icon)}
 <span><b>${esc(name)}</b></span>
 <span><small>${label}</small><b class="big ${color}">${value}</b></span></div>`
 + (loss==null?'':`<div class="ff-loss-total"><span>차감된 현금</span><strong>${Number(loss)>0?'−':''}${won(Number(loss))}</strong></div>`)
 + (gain==null?'':`<div class="ff-loss-total ff-gain-total"><span>가져온 현금</span><strong>+${won(Number(gain))}</strong></div>`)
 + (broken.length?card('공격으로 매도된 종목',broken.map(name=>ln(esc(name),'','','')).join('')):'')
 + (sorted.length?card('종목별 평가금액 변화',impactRows(sorted)):''))};
};
// 내가 한 공격 기록. 서버에는 보낸 공격 목록이 없어서, 이 기기에서 끝낸 전투를 닉네임별로 남겨요.
const sentKey=()=>KEY+'.sent.'+(connectedAccount?nickname:'demo');
const loadSent=()=>{try{const rows=JSON.parse(localStorage.getItem(sentKey()));return Array.isArray(rows)?rows:[]}catch{return[]}};
const logSent=entry=>{try{localStorage.setItem(sentKey(),JSON.stringify([entry,...loadSent().filter(row=>row.id!==entry.id)].slice(0,30)))}catch{}};
const when=t=>{const d=new Date(t);return `${d.getMonth()+1}/${d.getDate()} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`};
const sentRow=(row,action)=>attackRow(row.who,row.icon??'house',action,false,undefined,row.reward??0,row.stars>0&&!(Number(row.reward)>0)?'수익 한도 도달':'');
const alertTabs=(tab,sent,received)=>`<div class="ff-friend-tabs" role="group" aria-label="전투 기록">
 <button type="button" data-a="alertTab:atk" aria-pressed="${tab==='atk'}">공격 기록${sent==null?'':`<em>${sent}</em>`}</button>
 <button type="button" data-a="alertTab:def" aria-pressed="${tab==='def'}">방어 기록${received==null?'':`<em>${received}</em>`}</button></div>`;
V.alerts=()=>{
 const tab=R.tab==='atk'?'atk':'def',sent=loadSent();
 const defense=connectedAccount
  ?receivedError?btn('다시 불러오기','retryAlerts','flat')
  :received?received.map(row=>attackRow(row.attacker_id,row.attacker_icon,'serverAttack:'+esc(row.id),false,row.loss,undefined,lossCap(row))).join('')||'받은 공격이 없어요'
  :loadingMarkup('기록을 불러오는 중이에요','',true)
  :S.atks?.map((a,i)=>attackRow(a.who,demoIcon(a.who),'alertd:'+i,!a.seen,reviewMode?a.loss:undefined)).join('')||'받은 공격이 없어요';
 const attack=sent.map((row,i)=>sentRow(row,connectedAccount?'sentAttack:'+esc(row.id):'sentd:'+i)).join('')
  ||'아직 한 공격이 없어요.<br>전투에서 카드 세 장을 모두 쓰면 여기에 남아요.';
 const note=tab==='atk'&&connectedAccount&&sent.length?'<p class="ff-attack-note">이 기기에서 한 전투만 보여요.</p>':'';
 return {body:alertTabs(tab,sent.length,connectedAccount?received?.length:S.atks?.length)+card('',(tab==='atk'?attack:defense)+note)};
};
// 전투 기록 상세(2026-12-11): 전투 결과 창과 같은 모양으로 카드 3장과 카드별 상세를 보여 줘요.
// 마을 비중은 지금 그 마을 모습(defender_id)을 쓰고, 못 받으면 카드 결과에 나온 종목들로 대신해요.
const capNote=text=>`<em class="ff-cap-note">${text}</em>`;
// 받은 공격에서 별만큼 현금이 빠지지 않은 이유: 공격한 쪽이 하루 보상 한도에 닿았으면 아무 돈도 오가지 않고(상대 수익 한도),
// 그 밖에는 내 하루 손실 한도예요. 예전 서버(별 수 없음)는 0원일 때만 손실 한도로 봐요.
function lossCap(d){
 const k=Number(d.stars)||0;
 if(!k)return '';
 if(d.loss_stars==null)return Number(d.loss)>0?'':'손실 한도 도달';
 if(!Number(d.reward_stars))return '상대 수익 한도 도달';
 return Number(d.loss_stars)<k?'손실 한도 도달':'';
}
function logHoldings(detail,village){
 if(village?.holdings?.length)return village.holdings;
 const seen=new Map();
 for(const result of detail.card_results)for(const row of result.impact_details){
  if(seen.has(row.symbol))continue;
  const key=keyOf(row.symbol);
  seen.set(row.symbol,{id:row.symbol,name:row.name,sector:STOCKS[key]?.[1]??'industrial',value:1});
 }
 return [...seen.values()];
}
// 공격 한 건과 공격받은 마을(카드 설명에 쓸 업종 비중)을 함께 받아요.
async function attackLog(id){
 const detail=await getAttack(id).catch(()=>null);
 const village=detail?.defender_id?await getVillage(detail.defender_id).then(villageFromServer,()=>null):null;
 return {detail,village};
}
V.serverAttack=()=>{
 const d=R.detail;
 const sentSide=R.side==='atk',back=sentSide?'alertTab:atk':'go:alerts';
 if(!d)return {back,body:card('','결과를 불러오지 못했어요')};
 const sentInfo=sentSide?loadSent().find(row=>row.id===R.id):null;
 const info=sentSide?null:received?.find(row=>row.id===R.id);
 const who=sentSide?d.defender_id??sentInfo?.who:d.attacker_id??info?.attacker_id;
 const icon=sentSide?sentInfo?.icon??'house':info?.attacker_icon;
 const holdings=logHoldings(d,R.village);
 const result=attackServerResult({id:'log:'+d.id},holdings,d);
 const k=Number(d.stars)||0;
 const title=sentSide?(k?'승리!':'별을 얻지 못했어요'):(k?`약점 ${k}곳이 뚫렸어요`:'방어 성공!');
 // 하루 한도: 별을 얻었는데 돈이 다 오가지 않았으면 그 이유를 숫자 옆에 적어요.
 const money=sentSide
  ?`<div class="ff-loss-total ff-gain-total"><span>가져온 현금</span><strong>+${won(Number(d.reward))}${k&&Number(d.reward_stars)<k?capNote('수익 한도 도달'):''}</strong></div>`
   +(Number(d.fee)>0?`<p class="ctr mut ff-log-fee">출정비 −${won(Number(d.fee))}</p>`:'')
  :`<div class="ff-loss-total"><span>차감된 현금</span><strong>${Number(d.loss)>0?'−':''}${won(Number(d.loss))}${lossCap(d)?capNote(lossCap(d)):''}</strong></div>`;
 const head=`<div class="ff-attack-summary">${avatar(icon)}<span><b>${esc(who??'상대 마을')}</b><small>${sentSide?'내가 공격한 마을':'나를 공격한 마을'} · ${when(d.attacked_at)}</small></span><span></span></div>`;
 const body=card('',head+`<div class="ff-log-result">${starRow(k,true)}<h3 class="popt ctr">${title}</h3>${money}${raidPlays(result,true,holdings,!sentSide)}</div>`)
  +(d.broken_buildings?.length?card('공격으로 매도된 종목',d.broken_buildings.map(row=>ln(esc(row.name),'','','')).join('')):'');
 // 나를 공격한 마을로 바로 가서 되갚아 줘요
 return {back,body,...(sentSide||!who?{}:{foot:revengeButton(who)})};
};
V.sentd=()=>{
 const row=loadSent()[R.i];
 if(!row)return V.alerts();
 return attackSummary(row.who,row.icon??'house',row.change,row.rows??[],undefined,[],'alertTab:atk',row.reward??0);
};
V.alertd=()=>{
 const a=S.atks?.[R.i];
 if(!a)return V.alerts();
 const summary=attackSummary(a.who,demoIcon(a.who),total(a.f,a.h),
  a.h.map(([name,sector])=>({name,change:impact(a.f,name,sector)})),reviewMode?a.loss:undefined);
 return {...summary,foot:held().length?`<div class="row2">${btn('스트레스 테스트','retest:'+a.f,'flat')}${revengeButton(a.who)}</div>`:revengeButton(a.who)};
};

const firstDemoFriends=()=>({friends:[],incoming:[{nickname:'바다 마을 08',icon:'battle',buildings:3}],outgoing:[]});
const friendsKey=KEY+'.friends';
let friends=connectedAccount?undefined:demoFriends(), friendsRefresh, friendsBusy=false, friendsError='';
const friendName=()=>connectedAccount?nickname:S.name;
// 끝나지 않은 내 대전(GET /duels). 친구 목록과 같이 받아요. 체험 모드에는 없어요.
let duels=[];
// 내가 보낸 대전은 수락 전에도, 수락된 뒤 내가 선공을 하기 전에도 '보낸 요청'에 남아요.
const sentDuel=(d,me)=>d.challenger===me&&(d.status==='pending'||d.status==='playing'&&d.round===1&&d.turn===me);
const duelsFor=me=>({
 incoming:duels.filter(d=>d.status==='pending'&&d.opponent===me),
 outgoing:duels.filter(d=>sentDuel(d,me)),
 live:duels.filter(d=>d.status!=='pending'&&!sentDuel(d,me)),
});
// 친구 아이콘 배지: 받은 친구·대전 요청과 내 차례인 대전
const requestCount=()=>(friends?.incoming.length??0)+duels.filter(d=>d.status==='pending'?d.opponent===nickname:d.turn===nickname).length;
function demoFriends(){
 try{return JSON.parse(localStorage.getItem(friendsKey))??firstDemoFriends()}
 catch{return firstDemoFriends()}
}
function refreshFriendNotifications(){
 if(account&&tutorial?.step==='done')refreshFriends();
}
function refreshFriends(){
 if(!connectedAccount||friendsBusy||friendsRefresh)return;
 const request=friendsRefresh=Promise.all([getFriends(),getDuels().catch(()=>duels)]);
 request.then(([rows,list])=>{
  if(friendsRefresh!==request)return;
  const before=requestCount();
  const changed=JSON.stringify([friends,duels])!==JSON.stringify([rows,list]);
  if(!friends)friendsError='';
  // 내가 보낸 대전이 수락되면 앱 안에서도 알려 줘요(푸시는 서버가 보내요).
  const accepted=list.find(d=>d.challenger===nickname&&d.status==='playing'&&duels.some(old=>old.id===d.id&&old.status==='pending'));
  friends=rows;duels=list;
  if(accepted)toast(`${esc(accepted.opponent)}님이 대전 요청을 수락했어요`);
  if(R.s==='friends'&&changed){
   if(requestCount()&&R.tab==null)R.tab='req';
   const input=$('.ff-friend-form input'), draft=input?.value, focused=input===document.activeElement;
   draw(true);
   const newInput=$('.ff-friend-form input');
   if(newInput&&draft!=null){newInput.value=draft;if(focused)newInput.focus({preventScroll:true})}
  }else if(R.s==='home'&&before!==requestCount())draw(true);
 },()=>{
  if(friendsRefresh===request&&R.s==='friends'&&!friends){friendsError='친구 목록을 불러오지 못했어요.';draw(true)}
 }).finally(()=>{if(friendsRefresh===request)friendsRefresh=undefined});
}
function friendRows(rows,group,empty){
 const act=(label,action,name,style='flat')=>btn(label,action+':'+esc(name),style,`aria-label="${esc(name)} ${label}" ${friendsBusy?'disabled':''}`);
 return rows.map(row=>{
  if(group==='friends'&&R.remove===row.nickname)return `<article class="ff-friend-row"><p>‘${esc(row.nickname)}’님을 친구 목록에서 삭제할까요?</p>
   <div class="ff-friend-actions">${btn('취소','cancelRemoveFriend','flat')}${btn('친구 삭제','confirmRemoveFriend','pri')}</div></article>`;
  const name=`<b>${esc(row.nickname)}</b><small>${row.buildings?`건물 ${row.buildings}채`:'아직 건물이 없어요'}</small>`+(group==='incoming'?'<em class="ff-req-kind">친구 요청</em>':'');
  const head=`<div class="ff-friend-head">${avatar(row.icon)}<span>${name}</span>${group==='friends'?`<button type="button" class="ff-friend-remove" data-a="askRemoveFriend:${esc(row.nickname)}" aria-label="${esc(row.nickname)} 삭제" ${friendsBusy?'disabled':''}>${ic(I.trash,17)}</button>`:''}</div>`;
  const actions=group==='friends'?duelButtons(row.nickname,friendsBusy)
   :group==='incoming'?act('거절','removeFriend',row.nickname)+act('수락','acceptFriend',row.nickname,'pri'):act('요청 취소','removeFriend',row.nickname);
  return `<article class="ff-friend-row">${head}<div class="ff-friend-actions">${actions}</div></article>`;
 }).join('')||(empty&&`<p class="ff-friend-empty">${empty}</p>`);
}
// 정찰 화면의 대전 신청은 닉네임 규칙(EnterScreen의 NICKNAME)에 맞는 주인만 보여요. 예전 테스트 마을(e2e-…)은 대전 상대가 될 수 없어요.
// 친구 줄과 전투 정찰 화면의 버튼: 전투(왼쪽), 대전 신청(오른쪽). 대전은 실제 계정만 돼요.
const iconButton=(icon,label,action,arg,style,busy,who=arg)=>`<button type="button" class="ff-btn ff-btn--${style} ff-icon-btn" data-a="${action}:${esc(arg)}" aria-label="${esc(who)} ${label}" ${busy?'disabled':''}>${ic(icon,17)}<span>${label}</span></button>`;
const duelButtons=(name,busy)=>iconButton(I.attack,'전투','fightFriend',name,'pri',busy)+(connectedAccount?iconButton(I.swords,'대전 요청','askDuel',name,'flat',busy):'');
// 대전 요청·진행 중인 대전. 요청한 사람이 선공이에요.
function duelRows(rows,group){
 const act=(label,action,id,name,style='flat')=>btn(label,action+':'+id,style,`aria-label="${esc(name)} ${label}" ${friendsBusy?'disabled':''}`);
 return rows.map(d=>{
  const mine=d.challenger===nickname,other=mine?d.opponent:d.challenger,icon=mine?d.opponent_icon:d.challenger_icon;
  const note=group==='live'?(d.status==='tied'?'무승부 · 재경기를 정해요':d.turn===nickname?'내 차례예요':'상대 차례예요'):group==='outgoing'?'':'상대가 선공이에요';
  const actions=group==='incoming'?act('거절','dropDuel',d.id,other)+act('수락','acceptDuel',d.id,other,'pri')
   :group==='outgoing'?(d.status==='pending'?iconButton(I.x,'요청 취소','dropDuel',d.id,'flat',friendsBusy,other)
    :iconButton(I.swords,'대전 입장','openDuel',d.id,'pri',friendsBusy,other))
   :act('대전 열기','openDuel',d.id,other,'pri');
  return `<article class="ff-friend-row"><div class="ff-friend-head">${avatar(icon)}<span><b>${esc(other)}</b>${note?`<small>${note}</small>`:''}${group==='live'?'':'<em class="ff-req-kind is-duel">대전 요청</em>'}</span></div><div class="ff-friend-actions">${actions}</div></article>`;
 }).join('');
}
V.friends=()=>{
 const tab=R.tab==='req'?'req':'list',incoming=requestCount(),duel=duelsFor(nickname);
 const tabs=`<div class="ff-friend-tabs" role="group" aria-label="친구 화면">
  <button type="button" data-a="friendTab:list" aria-pressed="${tab==='list'}">친구 목록${friends?`<em>${friends.friends.length}</em>`:''}</button>
  <button type="button" data-a="friendTab:req" aria-pressed="${tab==='req'}">요청${incoming?`<em class="new">${incoming}</em>`:''}</button></div>`;
 const form=`<form class="nmf ff-friend-form"><input name="nickname" maxlength="40" required aria-label="닉네임" placeholder="친구 닉네임으로 요청" ${friendsBusy?'disabled':''}>
  <button type="submit" class="ff-btn ff-btn--pri" ${friendsBusy||!friends?'disabled':''}>보내기</button></form>`;
 const error=friendsError?`<p class="ff-friend-note" role="status">${friendsError}</p>`:'';
 const list=!friends?(friendsError?btn('다시 불러오기','go:friends','flat'):loadingMarkup('친구를 불러오는 중이에요','',true))
  :tab==='list'?friendRows(friends.friends,'friends','아직 친구가 없어요.<br>요청 탭에서 닉네임으로 보내 보세요.')
  :(duel.live.length?`<h3>진행 중인 대전</h3>${duelRows(duel.live,'live')}`:'')
   +`<h3>받은 요청</h3>${duelRows(duel.incoming,'incoming')+friendRows(friends.incoming,'incoming','')||'<p class="ff-friend-empty">받은 요청이 없어요</p>'}`
   +`<h3>보낸 요청</h3>${duelRows(duel.outgoing,'outgoing')+friendRows(friends.outgoing,'outgoing','')||'<p class="ff-friend-empty">보낸 요청이 없어요</p>'}`;
 return {body:tabs+(tab==='req'?form:'')+error+`<div class="ff-friend-list">${list}</div>`};
};
function editDemoFriends(action,name){
 const from=Object.keys(friends).find(key=>friends[key].some(row=>row.nickname===name));
 const row=from&&friends[from].find(item=>item.nickname===name);
 if(action==='request'&&from&&from!=='incoming')throw new ApiError(409,'');
 if(action!=='request'&&!row||action==='accept'&&from!=='incoming')throw new ApiError(404,'');
 if(from)friends[from]=friends[from].filter(item=>item!==row);
 if(action==='accept'||action==='request'&&from==='incoming')friends.friends.push(row);
 else if(action==='request')friends.outgoing.push({nickname:name,icon:'hello',buildings:0});
 localStorage.setItem(friendsKey,JSON.stringify(friends));
}
async function changeFriend(action,name){
 if(!friends||friendsBusy)return;
 if(!name)return;
 const route=R;
 const before=friends.incoming.length;
 if(action==='request'&&name===friendName()){friendsError='내 닉네임에는 요청을 보낼 수 없어요.';draw();return}
 friendsRefresh=undefined;
 friendsBusy=true;friendsError='';draw();
 const finishWaiting=connectedAccount?waitOnScreen('친구 정보를 처리하고 있어요'):undefined;
 try{
  if(connectedAccount){
   await ({request:requestFriend,accept:acceptFriend,remove:removeFriend,drop:n=>removeFriend(n,true)})[action](name);
   friends=await getFriends();
  }else editDemoFriends(action,name);
 }catch(error){
  // 상대가 먼저 처리했으면 목록을 새로 받아 지금 상태를 보여 줘요.
  if(connectedAccount&&[404,409].includes(error.status))friends=await getFriends().catch(()=>friends);
  if(R!==route)return;
  friendsError=error.status===409&&action==='drop'?'이미 친구가 됐어요.':error.status===404?(action==='request'?'그 닉네임을 찾지 못했어요.':'요청이나 친구를 찾지 못했어요.')
   :error.status===409?'이미 친구이거나 요청을 보냈어요.'
   :error.status===422?'닉네임을 확인해 주세요.':'친구 정보를 처리하지 못했어요. 다시 시도해 주세요.';
 }finally{
  finishWaiting?.();friendsBusy=false;
  if(R===route||R.s==='friends')draw();
  else if(R.s==='home'&&before!==friends.incoming.length)draw(true);
 }
}

const SHOP_SECTORS=['it','mobility','finance','health','industrial','materials','energy','consumer','media'];   // 업종 9칸 = 3×3
const shopSectors={...SEC,all:'전체 종목'};
const shopArt=(sector,height,width,level=2)=>{
 const column=(ZONES[sector]??ZONES.industrial).atlas;
 const [left,top,right,bottom]=approvedBounds[column][level-1],w=right-left,h=bottom-top;
 const factor=Math.min(height/Math.max(h,330),width/Math.max(w,262));
 const px=value=>(value*factor).toFixed(1)+'px';
 return `<span class="plot" style="--c:${secColor(sector)};--ax:${px(171-left)};--ay:${px(518-top)};--pw:${px(284)}"><i class="bart" aria-hidden="true" style="width:${px(w)};height:${px(h)};background-image:url(${approvedAtlas});background-size:${px(3420)} ${px(1908)};background-position:${px(-(column*342+left))} ${px(-((level-1)*636+top))}"></i></span>`;
};
const num=n=>Math.round(n).toLocaleString('ko-KR');
const cashTag=()=>`<span class="ff-shop-cash" aria-label="현금 ${won(S.cash)}"><small>현금</small><b>${won(S.cash)}</b></span>`;
const shopTile=(sector,action,name,art,aria='')=>`<button type="button" class="bd" data-a="${action}" ${aria}>${art??shopArt(sector,86,74)}<span class="cap"><b>${esc(name)}</b></span></button>`;
const ownedQty=c=>S.hold[c]?.q??0;
const priceReady=c=>S.px[c]>0&&(!connectedAccount||live.has(c));
const marketLabel=()=>connectedAccount?(guidedServer()?'연습 거래':'계좌 연동'):'모의 거래';
const capText=v=>!v?'':v>=1e12?`${(v/1e12).toLocaleString('ko-KR',{maximumFractionDigits:v>=1e14?0:1})}조`:`${Math.round(v/1e8).toLocaleString('ko-KR')}억`;
// 종목 카드 전체가 단추예요. 누르면 매수 창이 열려요. 매도는 내 마을의 건물과 자산 시트에서 해요.
function shopFirm(c){
 const [name,sector,,rate]=STOCKS[c],q=ownedQty(c),ready=priceReady(c),info=stockInfo[c]??{};
 const where=[info.market,info.group??shopSectors[sector]].filter(Boolean).map(t=>`<span class="ff-nobr">${esc(t)}</span>`).join(' · '); // 업종 이름 중간에서 줄이 갈라지지 않게
 const tags=[info.cap?`<em>시총 ${capText(info.cap)}</em>`:'',info.holders?`<em>${num(info.holders)}명 보유</em>`:'',''].join('');
 return `<button type="button" class="ff-shop-firm" data-a="quick:buy:${esc(c)}">
 <span class="ff-firm-name"><span class="ff-firm-title"><b>${esc(name)}</b>${q?`<em class="mine">${num(q)}주 보유</em>`:''}</span><small>${where}</small></span>
 <span class="ff-firm-price">${ready?`<b>${won(S.px[c])}</b>${noRate.has(c)?'':`<small class="${cl(rate)}">오늘 ${sg(rate)}</small>`}`:`<small>${checkedPrices.has(c)?'현재가 없음':'시세 확인 중'}</small>`}</span>
 ${tags?`<span class="ff-firm-tags">${tags}</span>`:''}<span class="ff-firm-go" aria-hidden="true">${ic(I.fwd,16)}</span></button>`;
}
function shopCodes(){
 if(connectedAccount)return lists[listKey()]?.keys??[];
 const q=(R.q||'').trim().toLowerCase(),rank=c=>{const i=DEMO_POPULAR.indexOf(c);return i<0?99:i};
 const codes=BASE.filter(c=>(R.k==='all'||STOCKS[c][1]===R.k)&&c!=='gk'&&(!q||STOCKS[c][0].toLowerCase().includes(q)||STOCKS[c][4]?.startsWith(q)));
 return shopSort==='popular'?codes.sort((a,b)=>rank(a)-rank(b)):codes;
}
function shopResults(){
 const key=listKey(),l=lists[key];
 if(connectedAccount&&key&&!l){
  clearTimeout(stockListTimer);
  stockListTimer=setTimeout(()=>more(key),0);
 }
 const codes=shopCodes();
 const loading=connectedAccount&&key&&(!l||l.busy);
 const footer=l?.err?btn('다시 불러오기','more','flat'):loading?loadingMarkup('종목을 불러오는 중이에요','',true):l&&!l.done?btn('더보기','more','flat'):'';
 const empty=!codes.length&&!footer?'<p role="status">찾는 종목이 없어요</p>':'';
 return codes.map(shopFirm).join('')+empty+footer;
}
const shopSortControls=()=>`<div class="ff-shop-sort" role="group" aria-label="정렬">${Object.entries(SORTS).map(([key,label])=>`<button type="button" data-a="sort:${key}" aria-pressed="${key===shopSort}" aria-label="${label}">${key==='cap'?'시총순':label}</button>`).join('')}</div>`;
const shopSearch=()=>`<label class="ff-shop-search">${ic(I.search,17)}<input id="shopq" type="search" value="${esc(R.q||'')}" placeholder="종목명이나 코드 검색" aria-label="종목 검색" maxlength="30" autocomplete="off" enterkeyhint="search"></label>`;
function shopFirms(){
 const groups=connectedAccount?GROUPS[CODE[R.k]]||[]:[];
 const groupControls=groups.length>1?`<div class="grow" role="group" aria-label="상세 업종">${[['','전체'],...groups].map(([g,n])=>`<button type="button" data-a="grp:${g}" aria-pressed="${g===(R.g||'')}">${n}</button>`).join('')}</div>`:'';
 return `<div class="ff-shop-tools">
 <div class="ff-shop-find">${shopSearch()}${shopSortControls()}</div>
 ${groupControls}</div>
 <div class="ff-market-scroll"><div class="ff-shop-list ff-shop-results" aria-label="종목">${shopResults()}</div></div>`;
}
function shopCatalog(){
 const housePlot=`<span class="plot" style="--c:${secColor('industrial')}"><img class="shop-house" src="${tutorialHouse}" alt=""></span>`;
 const tiles=S.tut===2&&R.practiceSector?shopTile('industrial','stock:gk',STOCKS.gk[0],housePlot,'aria-label="굳건주식 매수"'):SHOP_SECTORS.map(sector=>{
  const action=S.tut===2&&sector==='industrial'?'tutorialSector':'kind:'+sector;
  return shopTile(sector,action,shopSectors[sector]);
 }).join('');
 return `<div class="shelf">${tiles}</div>`;
}
// 주문 창 맨 위의 배너: 종목 이름과 현금
const marketBanner=title=>`<header class="ff-market-banner"><h2>${esc(title)}</h2>${cashTag()}</header>`;
function shopWindow(title,body,{kind='catalog',result=false,sector=''}={}){
 const preview=kind==='order'&&!result;
 const village=preview?orderVillage():myVillage({layout:'home'});
 const banner=result?'':preview?marketBanner(title):`<header class="ff-market-banner ff-market-banner--shop"><h2 class="ff-market-sign">${esc(sector||'상점')}</h2>${cashTag()}</header>`;
 // 종목 목록에는 업종 화면으로 돌아가는 단추를 닫기 옆에 둬요.
 const foot=!result&&!preview&&S.tut==null?`<footer class="ff-market-foot">${kind==='firms'?btn('뒤로 가기','go:trade','flat'):''}${btn('닫기','go:home','flat')}</footer>`:'';
 return `<div class="ff-stage ff-market-stage" data-market="${kind}">
 <div class="ff-market-modal" tabindex="-1" role="dialog" aria-modal="true" aria-label="${esc(title)}">
 <div class="ff-village" ${preview?'':'aria-hidden="true"'}>${village}</div>${preview?orderLabel():''}<section class="ff-market-panel">${banner}${body}${foot}</section></div></div>`;
}
const sectorHead=(label,controls='')=>`<div class="ff-market-heading"><h2>${esc(label)}</h2>${controls}</div>`;
// 업종을 고르기 전에도 위쪽 검색창으로 전체 종목에서 찾을 수 있어요. 튜토리얼 중에는 업종 고르기만 보여요.
V.trade=()=>shopWindow('상점',`${S.tut===2&&R.practiceSector?sectorHead(shopSectors.industrial):''}${S.tut==null?`<div class="ff-shop-tools">${shopSearch()}</div>`:''}<div class="ff-market-scroll">${shopCatalog()}</div>`);
V.stock=()=>{
 if(R.o||R.done)return V.order();
 if(R.c==='gk'&&S.tut!=null){
  return shopWindow('상점',sectorHead(STOCKS.gk[0])+`<div class="ff-market-scroll"><div class="ff-shop-list"><article class="ff-shop-own"><div><b>${esc(STOCKS.gk[0])}</b><small>${num(ownedQty('gk'))}주 보유</small><span>${won(S.px.gk)} / 주</span></div>${btn('매도','order:sell','sell')}</article></div></div>`,{kind:'firms'});
 }
 return shopWindow('상점',shopFirms(),{kind:'firms',sector:shopSectors[R.k]});
};

// 차트는 기본 1년이에요. 1일은 분봉, 나머지는 일봉(/charts?interval=day)에서 잘라 써요.
const PERIODS={d:'1일',m1:'1개월',m3:'3개월',y:'1년'},PERIOD_DAYS={m1:31,m3:92,y:366};
const periodNow=()=>Object.hasOwn(PERIODS,R.period)?R.period:'y';
const charts={};
function loadChart(c,interval){
 const code=c==='gk'?tutorial?.stock_symbol:STOCKS[c][4],key=c+':'+interval,o=charts[key];
 if(!code||o?.busy||(o&&Date.now()-o.at<30000))return;
 charts[key]={busy:true};
 getChart(code,interval).then(({candles})=>candles.map(row=>({time:row.time,price:Number(row.close)})).filter(row=>row.price>0))
  .catch(()=>[]).then(points=>{
   charts[key]={points,at:Date.now()};
   const body=$('.ff-order-chart-body');
   if(body&&R.c===c)body.innerHTML=chart(c);
  });
}
// 모의 화면의 가격 흐름: 항상 지금 가격에서 끝나는 예시 선이에요.
function demoPoints(c,period,price){
 const n={d:24,m1:22,m3:62,y:120}[period],amp={d:.008,m1:.04,m3:.07,y:.14}[period];
 const seed=[...c].reduce((a,ch)=>a+ch.charCodeAt(0),0);
 return Array.from({length:n},(_,i)=>({price:price*(1+amp*(Math.sin(i*.31+seed)+.5*Math.sin(i*.83+seed*2))*(n-1-i)/n)}));
}
function chart(c){
 // 굳건주식(튜토리얼 연습 종목)은 시세 기록이 없어서 실제 계정에서도 예시 선을 그려요.
 const demo=!connectedAccount||c==='gk',period=periodNow(),interval=period==='d'?'minute':'day';
 if(!demo)loadChart(c,interval);
 const stored=charts[c+':'+interval];
 let points=demo?(S.px[c]>0?demoPoints(c,period,S.px[c]):[]):stored?.points;
 if(!demo&&points?.length){
  const last=points.at(-1).time;
  if(period==='d')points=points.filter(row=>row.time.startsWith(last.slice(0,10)));
  else{const from=Date.parse(last)-PERIOD_DAYS[period]*864e5;points=points.filter(row=>Date.parse(row.time)>=from)}
 }
 if(!points?.length)return stored?.busy?loadingMarkup('차트를 불러오는 중이에요','',true):'<p class="ff-chart-empty" role="status">데이터 없음</p>';
 const prices=points.map(row=>row.price),lo=Math.min(...prices),hi=Math.max(...prices),change=(prices.at(-1)/prices[0]-1)*100;
 const coords=points.map(({price},i)=>[4+i*252/(points.length-1||1),hi===lo?30:6+(hi-price)*46/(hi-lo)]);
 const [x,y]=coords.at(-1);
 const label=row=>demo?'':period==='d'?row.time.slice(11,16):row.time.slice(2,10).replaceAll('-','.');
 return `<svg viewBox="0 0 260 58" preserveAspectRatio="none" role="img" aria-label="${demo?'모의 가격 예시':PERIODS[period]+' 가격 기록'}, 마지막 가격 ${won(prices.at(-1))}"><path d="M4 55H256"/><polyline points="${coords.join(' ')}"/><circle cx="${x}" cy="${y}" r="2.5"/></svg>
 <div class="ff-chart-times"><span>${label(points[0])}</span><b class="${cl(change)}">${PERIODS[period]} ${sg(change)}</b><span>${label(points.at(-1))}</span></div>`;
}
// ── 종목 정보(GET /stocks/{symbol}/info): DART 연간 재무, 키움 지표, 같은 업종 비교. 종목마다 10분 동안 기억해요.
const infos={},INFO_TABS={sum:'지표',pl:'손익',bs:'재무상태',peer:'비교'},INFO_YEARS=4;
const INFO_COLORS={a:'#257de0',b:'#f47230'}; // 차트 두 계열(자본·부채, 매출·영업이익). 표와 범례를 같이 보여 줘요.
const infoSymbol=c=>c&&c!=='gk'?STOCKS[c]?.[4]:null;
// 업종·주요제품(한국거래소 KIND 상장법인목록, scripts/build-stock-profile.py). 250KB라 정보를 처음 열 때 받아요.
let stockProfiles=null,profileLoad=null;
const loadProfiles=()=>profileLoad??=import('./stock-profile.json').then(m=>{stockProfiles=m.default},()=>{stockProfiles={}});
function loadInfo(code){
 const o=infos[code];
 if(!code||o?.busy||(o&&Date.now()-o.at<600000))return;
 infos[code]={busy:true};
 Promise.all([getStockInfo(code).then(data=>({data}),()=>({error:true})),loadProfiles()]).then(([r])=>{
  infos[code]={...r,at:Date.now()};
  if((R.s==='info'||R.s==='order'&&R.infoOpen)&&infoSymbol(R.c)===code)draw();
 });
}
const eok=v=>v==null?'—':Math.round(v/100).toLocaleString('ko-KR'); // 백만원 → 억원
const bigWon=v=>v==null?'—':`${v<0?'-':''}${capText(Math.abs(v)*1e6)||'0'}원`; // 백만원 → 조·억
// 표 칸은 좁아서 긴 값을 줄여요: 100% 넘는 비율은 소수점 없이(518.5% → 519%),
// 10조원 넘는 회사는 표 전체를 조원 단위로(3,008,709억 → 300.9), 비교 표는 칸마다 조·억(300.9조, 924억).
const pctCell=v=>v==null?'—':Math.abs(v)>=100?`${Math.round(v).toLocaleString('ko-KR')}%`:`${Number(v).toFixed(1)}%`;
const moneyUnit=values=>Math.max(0,...values.filter(v=>v!=null).map(Math.abs))>=1e7
 ?{fmt:v=>v==null?'—':(v/1e6).toLocaleString('ko-KR',{minimumFractionDigits:1,maximumFractionDigits:1}),name:'조원'}
 :{fmt:eok,name:'억원'};
const shortWon=v=>v==null?'—':`${v<0?'-':''}${capText(Math.abs(v)*1e6)||'0억'}`;
const numText=(v,unit='')=>v==null||v===''?'—':`${Number(v).toLocaleString('ko-KR',{maximumFractionDigits:2})}${unit}`;
function yoy(now,before){
 if(now==null||before==null)return '—';
 if(before>0&&now>=0)return sg(r1((now/before-1)*100));
 if(before<=0&&now>0)return '흑자전환';
 if(before<0&&now<0)return '적자지속';
 if(before>0&&now<0)return '적자전환';
 return '—';
}
// 용어 설명(주식 처음 하는 사람용). 타일이나 표의 항목 이름을 누르면 그 아래에 펼쳐져요(R.term).
// 사거나 팔라는 말로 들리는 표현(싸다·좋다)은 피하고 뜻만 풀어요. '이 종목은' 줄은 termNow가 그 종목 숫자로 써요.
const INFO_TERMS={
 cap:{name:'시가총액',mean:'주가 × 전체 주식 수',easy:'회사 전체를 지금 가격으로 사려면 드는 돈',read:'클수록 큰 회사예요. 주가만으로는 회사 크기를 알 수 없어요(회사마다 주식 수가 달라서).'},
 per:{name:'PER',full:'주가수익비율',mean:'주가 ÷ 1주가 1년에 번 순이익',easy:'지금 버는 만큼이면 주가를 버는 데 몇 년 걸리나',read:'낮으면 버는 돈에 비해 싸요. 높으면 앞으로 더 벌 거라는 기대가 커요. 적자면 계산이 안 돼요.'},
 pbr:{name:'PBR',full:'주가순자산비율',mean:'주가 ÷ 1주의 장부상 몫(BPS)',easy:'회사를 지금 정리하면 남는 돈의 몇 배 가격인가',read:'1배보다 낮으면 장부 가치보다 싸게 사고팔리는 중이에요.'},
 roe:{name:'ROE',full:'자기자본이익률',mean:'순이익 ÷ 자본',easy:'회사 돈 100원으로 1년에 얼마 벌었나',read:'높을수록 돈을 잘 굴려요. 마이너스면 손해를 봤어요.'},
 eps:{name:'EPS',full:'주당순이익',mean:'순이익 ÷ 주식 수',easy:'주식 1주 몫의 1년 이익',read:'해마다 늘면 1주가 버는 돈이 느는 거예요.'},
 bps:{name:'BPS',full:'주당순자산',mean:'자본 ÷ 주식 수',easy:'회사를 정리했을 때 1주 몫으로 남는 돈',read:'PBR을 계산할 때 쓰는 값이에요.'},
 high:{name:'1년 최고',mean:'최근 1년(250거래일) 중 가장 비쌌던 가격',easy:'1년 동안의 천장',read:'지금 가격이 1년 범위에서 어디쯤인지 보는 기준이에요.'},
 low:{name:'1년 최저',mean:'최근 1년(250거래일) 중 가장 쌌던 가격',easy:'1년 동안의 바닥',read:'지금 가격이 1년 범위에서 어디쯤인지 보는 기준이에요.'},
 foreign:{name:'외국인 소진율',mean:'외국인이 살 수 있는 한도 중 이미 산 비율',easy:'외국인이 이 회사 주식을 얼마나 가졌나',read:'대부분 종목은 한도가 전체 주식이라, 외국인 보유 비율과 같아요.'},
 revenue:{name:'매출액',mean:'물건·서비스를 팔아 들어온 돈 전체',easy:'가게의 1년 매상(비용 빼기 전)',read:'회사 덩치예요. 해마다 느는지 보세요.'},
 op:{name:'영업이익',mean:'매출 − 원가·월급·임대료 같은 본업 비용',easy:'본업으로 번 돈',read:'마이너스면 본업에서 손해(영업손실)예요.'},
 net:{name:'당기순이익',mean:'영업이익에서 이자·세금·일회성 손익까지 뺀 최종 이익',easy:'주인 통장에 마지막으로 남은 돈',read:'영업이익과 차이가 크면 본업 말고 다른 데서 생긴 손익이 큰 거예요.'},
 opm:{name:'영업이익률',mean:'영업이익 ÷ 매출',easy:'100원 팔아서 본업으로 몇 원 남겼나',read:'업종마다 달라요. 같은 업종끼리 비교하세요.'},
 npm:{name:'순이익률',mean:'순이익 ÷ 매출',easy:'100원 팔아서 최종으로 몇 원 남겼나',read:'업종마다 달라요. 같은 업종끼리 비교하세요.'},
 assets:{name:'자산총계',mean:'회사가 가진 모든 것: 현금, 공장, 재고, 받을 돈',easy:'빌린 돈으로 산 것까지 합친 전 재산',read:'자산 = 부채 + 자본이에요.'},
 liabilities:{name:'부채총계',mean:'갚아야 할 돈 전부: 대출, 줄 돈',easy:'남의 돈',read:'자본과 같이 봐야 해요(→ 부채비율).'},
 equity:{name:'자본총계',mean:'자산 − 부채',easy:'빚을 다 갚고 남는 회사 몫(내 돈)',read:'0보다 작으면 "자본잠식"이에요. 빚이 가진 것보다 많다는 뜻이에요.'},
 debt:{name:'부채비율',mean:'부채 ÷ 자본',easy:'내 돈 100원당 빚이 몇 원인가',read:'100%면 빚과 내 돈이 같아요. 은행처럼 원래 높은 업종도 있어서 같은 업종끼리 비교하세요.'},
 current:{name:'유동비율',mean:'1년 안에 현금이 될 자산 ÷ 1년 안에 갚을 빚',easy:'당장 갚을 빚을 당장 쓸 돈으로 얼마나 갚을 수 있나',read:'100%보다 낮으면 단기 자금이 빠듯해요.'},
};
const infoDate=d=>d?d.slice(2).replaceAll('-','.'):'';
// '○○로 보면' 칸: 그 종목의 실제 숫자로 쓴 설명. 숫자가 없으면 그 문장만 빠지고, 다 없으면 칸을 안 보여 줘요.
// 원칙: 계산식을 숫자로 보여 주고(주가 ÷ EPS = PER), 전년과 비교하고, 사라·팔라로 들리는 말은 쓰지 않아요.
// 이름이 겹치지 않게 도우미들은 이 블록 안에만 둬요.
const {termNow,indicatorPrice}=(()=>{
// 백만원 금액: 표와 같은 정밀도(1조 이상은 0.1조, 아래는 1억). 빼기도 이 반올림한 값으로 해서 '979억-198억=781억'처럼 맞아떨어져요.
const rnd=v=>Math.abs(v)>=1e6?Math.round(v/1e5)*1e5:Math.round(v/100)*100;
const money=v=>{const a=Math.abs(rnd(v));if(!a)return v?'1억원 미만':'0원';return a>=1e6?`${(a/1e6).toLocaleString('ko-KR',{maximumFractionDigits:1})}조원`:`${(a/100).toLocaleString('ko-KR')}억원`}; // 부호 없이
const won=n=>`${Math.round(n).toLocaleString('ko-KR')}원`;
const x2=v=>Number(v).toLocaleString('ko-KR',{maximumFractionDigits:Math.abs(v)<10?2:1});
const n1=v=>Number(v).toLocaleString('ko-KR',{maximumFractionDigits:1});
const int=v=>Math.round(Math.abs(v)).toLocaleString('ko-KR');
const sharesText=n=>n>=1e8?`${Math.floor(n/1e8)}억 ${Math.round(n%1e8/1e4).toLocaleString('ko-KR')}만 주`:`${Math.round(n/1e4).toLocaleString('ko-KR')}만 주`;
const fullDate=d=>{const [y,m,dd]=d.split('-');return `${y}년 ${+m}월 ${+dd}일`};
// 키움 지표와 같은 순간의 주가: 시가총액 ÷ 상장주식 수를 호가 단위로 반올림(PER·PBR 계산식이 딱 맞게)
const TICKS=[[2e3,1],[5e3,5],[2e4,10],[5e4,50],[2e5,100],[5e5,500],[Infinity,1000]];
const indicatorPrice=k=>{const c=Number(k?.market_cap),s=Number(k?.listed_shares);if(!c||!s)return null;const p=c/s,t=TICKS.find(([lim])=>p<lim)[1];return Math.round(p/t)*t};
function change(now,before){
 if(now==null||before==null)return '';
 if(before>0&&now>0){const r=now/before;return r>=2?`${n1(r)}배로 늘었어요.`:r>=1?`${n1((r-1)*100)}% 늘었어요.`:`${n1((1-r)*100)}% 줄었어요.`}
 if(before<=0&&now>0)return '흑자로 돌아섰어요.';
 if(before>0&&now<=0)return '적자로 돌아섰어요.';
 return now>before?'손해가 줄었어요.':'손해가 커졌어요.';
}
function streak(vals){
 const v=vals.filter(x=>x!=null);let up=0,down=0;
 for(let i=v.length-1;i>0;i--){if(v[i]>v[i-1]&&!down)up++;else if(v[i]<v[i-1]&&!up)down++;else break}
 return up>=2?`${up}년 연속 늘었어요.`:down>=2?`${down}년 연속 줄었어요.`:'';
}
const lossStreak=vals=>{let n=0;for(let i=vals.length-1;i>=0&&vals[i]!=null&&vals[i]<0;i--)n++;return n};
function per100(m,pv){
 if(pv==null)return '';
 if(Math.abs(m-pv)<0.5)return `전년(${n1(Math.abs(pv))}원 ${pv>=0?'남김':'손해'})과 거의 같아요.`;
 if(m>=0&&pv>=0)return `전년 ${n1(pv)}원보다 ${m>pv?'더':'덜'} 남겼어요.`;
 if(m<0&&pv<0)return `전년(${n1(-pv)}원 손해)보다 손해가 ${m>pv?'줄었어요':'커졌어요'}.`;
 return m>=0?`전년엔 ${n1(-pv)}원 손해였는데 이익으로 돌아섰어요.`:`전년엔 ${n1(pv)}원 남겼는데 손해로 돌아섰어요.`;
}
// 비율이 1년 새 얼마나 움직였는지(10% 안쪽은 '조금', 1.5배 넘게는 '크게')
const moved=(r,p,up='올랐어요',down='내려갔어요')=>r===p?'그대로예요':r>p?(r>p*1.5?`크게 ${up}`:r<p*1.1?`조금 ${up}`:up):(r<p/1.5?`크게 ${down}`:r>p*0.9?`조금 ${down}`:down);
const join=(...parts)=>parts.filter(Boolean).join(' ');

// held: 플레이어가 이 종목을 가진 주 수(없으면 0). price: indicatorPrice(k).
function termNow(key,{info,k,price,held=0}){
 const years=info.financials.slice(-INFO_YEARS),last=years.at(-1),prev=years.at(-2),y=last?`${last.year}년`:'';
 const num=v=>v==null||v===''?null:Number(v);
 const per=num(k?.per),pbr=num(k?.pbr),eps=num(k?.eps),bps=num(k?.bps),roe=num(k?.roe),cap=num(k?.market_cap)??info.market_cap;
 const fin=info.group_code==='6010'; // KRICS '금융'(은행·보험·증권·투자회사)
 const qty=held>0?held:10,mine=held>0?`지금 가진 ${held.toLocaleString('ko-KR')}주`:'10주를 가졌다면 그';
 switch(key){
  case 'cap':{if(!cap)return '';
   const shares=num(k?.listed_shares);
   return join(`약 ${capText(cap)}원이에요.`,shares&&price?`주식 ${sharesText(shares)} × 주가 ${won(price)}으로 계산해요.`:'',
    shares?`그래서 주가가 1,000원 오르면 회사 전체 가격은 약 ${capText(shares*1000)||'1억 미만 '}원 늘어요.`.replace('미만 원','원 미만으로'):'')}
  case 'per':{if(!k)return '';
   if(per!=null&&per>0)return join(price&&eps?`주가 ${won(price)} ÷ 1주 이익 ${won(eps)} = 약 ${x2(per)}배예요.`:`약 ${x2(per)}배예요.`,`지금처럼 벌면 주가만큼 버는 데 약 ${Math.round(per)}년 걸린다는 뜻이에요.`);
   if(eps==null||eps>=0)return '';
   return join(`1주당 ${won(-eps)} 손해(적자)라 계산할 수 없어요.`,`적자 회사는 PBR이나 매출이 느는지를 같이 봐요.`,
    last&&prev&&last.revenue>0&&prev.revenue>0?`참고로 ${y} 매출은 전년보다 ${change(last.revenue,prev.revenue)}`:'')}
  case 'pbr':{if(pbr==null)return '';
   if(bps!=null&&bps<=0)return '자본잠식이라 1주 장부 몫이 0원 이하예요. 그래서 PBR로 비교하기 어려워요.';
   const head=price&&bps?`주가 ${won(price)} ÷ 1주 장부 몫 ${won(bps)} = ${x2(pbr)}배예요.`:`${x2(pbr)}배예요.`;
   return join(head,pbr<1?`장부 몫보다 ${Math.round((1-pbr)*100)}% 낮은 값에 사고팔리고 있어요.`:pbr<1.05?'장부 몫과 거의 같은 값에 사고팔려요.':`시장에서는 장부 몫의 ${x2(pbr)}배 값에 사고팔려요.`)}
  case 'roe':{if(roe==null)return '';
   const ex=Math.round(Math.abs(roe)*10).toLocaleString('ko-KR'); // 1,000만원 × roe% → 만원
   if(Math.abs(roe)<0.05)return '자본 100원으로 1년 동안 거의 벌지도 잃지도 않았어요.';
   if(roe>=0)return join(`자본 100원으로 1년에 ${n1(roe)}원을 벌었어요.`,`1,000만원을 맡긴 사업이라면 1년에 약 ${ex}만원을 번 셈이에요.`);
   return join(`자본 100원으로 1년에 ${n1(-roe)}원 손해를 봤어요.`,roe<=-100?'가진 자본보다 손해가 더 컸다는 뜻이에요.':`1,000만원을 맡긴 사업이라면 1년에 약 ${ex}만원을 잃은 셈이에요.`)}
  case 'eps':{if(eps==null)return '';
   return join(eps>=0?`1주당 1년에 ${won(eps)}을 벌었어요.`:`1주당 1년에 ${won(-eps)} 손해를 봤어요.`,
    eps>=0?`${mine} 몫은 ${won(eps*qty)}이에요. 이 돈을 다 받는 건 아니고, 회사가 정하는 만큼 배당으로 나눠 줘요.`
     :`${mine} 몫은 ${won(-eps*qty)} 손해예요. 내 계좌에서 돈이 빠지는 건 아니지만, 손해가 이어지면 회사 가치가 줄어요.`)}
  case 'bps':{if(bps==null)return '';
   if(bps<=0)return '1주 몫이 0원 이하예요. 빚이 회사 재산보다 많은 자본잠식 상태예요.';
   return join(`회사를 지금 정리하면 장부상 1주당 ${won(bps)}이 남는다는 뜻이에요.`,`${mine} 몫은 ${won(bps*qty)}이에요.`)}
  case 'high':{const h=num(k?.high_250);if(!h)return '';
   return join(`${fullDate(k.high_250_date)}에 ${won(h)}이었어요.`,price&&h>num(k?.low_250)?(price>=h?'지금이 1년 중 가장 비싼 가격이에요.':`지금 ${won(price)}은 그때보다 ${n1((1-price/h)*100)}% 낮아요.`):'')}
  case 'low':{const l=num(k?.low_250),h=num(k?.high_250);if(!l)return '';
   return join(`${fullDate(k.low_250_date)}에 ${won(l)}이었어요.`,price&&h>l?(price<=l?'지금이 1년 중 가장 싼 가격이에요.':`지금 ${won(price)}은 그때보다 ${n1((price/l-1)*100)}% 높아요.`):'',
    price&&h>l&&price>l&&price<h?`1년 바닥을 0, 천장을 100으로 치면 지금은 ${Math.round((price-l)/(h-l)*100)}쯤이에요.`:'')}
  case 'foreign':{const f=num(k?.foreign_exhaustion_rate);if(f==null)return '';
   if(f<0.5)return '외국인은 이 회사 주식을 거의 가지고 있지 않아요.';
   return join(`외국인이 살 수 있는 한도의 ${n1(f)}%를 채웠어요.`,`통신·항공처럼 한도가 따로 정해진 업종이 아니면, 주식 100주 중 약 ${Math.round(f)}주를 외국인이 가진 셈이에요.`)}
 }
 if(!last)return '';
 switch(key){
  case 'revenue':{if(last.revenue==null)return fin?'금융회사는 매출 대신 이자이익·보험이익 같은 항목으로 실적을 봐서, 주요계정에 매출이 없어요.':'';
   return join(`${y} ${money(last.revenue)}이에요.`,prev?.revenue!=null?`전년 ${money(prev.revenue)}보다 ${change(last.revenue,prev.revenue)}`:'',streak(years.map(x=>x.revenue)))}
  case 'op':{const o=last.operating_income;if(o==null)return fin?'금융회사는 공시 방식이 달라 이 해의 영업이익이 주요계정에 없어요.':'';
   const cost=last.revenue!=null?rnd(last.revenue)-rnd(o):null,ls=lossStreak(years.map(x=>x.operating_income));
   const head=cost==null||cost<=0?(o>=0?`${y} 본업으로 ${money(o)}을 벌었어요.`:`${y} 본업에서 ${money(o)} 손해를 봤어요.`)
    :o>=0?`${y} ${money(last.revenue)}을 팔아 원가·월급 같은 본업 비용으로 ${money(cost)}을 쓰고 ${money(o)}을 남겼어요.`
    :`${y} ${money(last.revenue)}을 팔았는데 본업 비용이 ${money(cost)} 들어 ${money(o)} 손해를 봤어요.`;
   return join(head,ls>=2?`${ls}년 연속 적자예요.`:prev?.operating_income!=null?(o>=0&&prev.operating_income>0?`전년보다 ${change(o,prev.operating_income)}`:change(o,prev.operating_income)):'')}
  case 'net':{const nt=last.net_income,o=last.operating_income;if(nt==null)return '';
   if(o==null)return nt>=0?`${y} 최종으로 ${money(nt)}이 남았어요.`:`${y} 최종으로 ${money(nt)} 손해예요.`;
   const d=rnd(nt)-rnd(o),end=`최종 ${money(nt)} ${nt>=0?'남았어요':'손해예요'}.`;
   if(Math.abs(d)<Math.max(100,Math.abs(o)*0.02))return `본업 ${o>=0?'이익':'손해'} ${money(o)}에서 이자·세금 등을 더하고 빼도 거의 그대로, ${end}`;
   return `본업 ${o>=0?'이익':'손해'} ${money(o)}에 이자·세금·일회성 손익 등으로 ${money(d)}이 ${d>0?'더해져':'더 빠져'} ${end}`}
  case 'opm':case 'npm':{const f=key==='opm'?'operating_margin':'net_margin',m=last[f];if(m==null)return '';
   const vals=years.map(x=>x[f]).filter(v=>v!=null),word=key==='opm'?'본업으로':'최종으로';
   const head=m>=0?`100원어치 팔 때마다 ${word} ${n1(m)}원을 남겼어요.`:`100원어치 팔 때마다 ${word} ${n1(-m)}원 손해를 봤어요.`;
   const rank=vals.length>=3?(m===Math.max(...vals)?`최근 ${vals.length}년 중 ${m>=0?'가장 많이 남겼어요':'손해가 가장 작았어요'}.`:m===Math.min(...vals)?`최근 ${vals.length}년 중 ${m>=0?'가장 적게 남겼어요':'손해가 가장 컸어요'}.`:''):'';
   return join(head,per100(m,prev?.[f]),rank)}
  case 'assets':{if(last.assets==null)return '';
   const li=last.liabilities,eq=last.equity;
   return join(`${y} ${money(last.assets)}이에요.`,li!=null&&eq!=null&&eq>0?`그중 빌린 돈(부채)이 ${money(li)}(${Math.round(li/last.assets*100)}%), 내 돈(자본)이 ${money(eq)}(${Math.round(eq/last.assets*100)}%)이에요.`:'',
    prev?.assets!=null?`1년 전보다 ${change(last.assets,prev.assets)}`:'')}
  case 'liabilities':{if(last.liabilities==null)return '';
   return join(`${y} ${money(last.liabilities)}이에요.`,prev?.liabilities!=null?`1년 전 ${money(prev.liabilities)}보다 ${change(last.liabilities,prev.liabilities)}`:'',
    fin&&last.debt_ratio>=300?'은행·보험은 고객이 맡긴 돈(예금·보험료)이 부채로 잡혀서 부채가 커요.':'')}
  case 'equity':{const eq=last.equity;if(eq==null)return '';
   if(eq<=0)return `${y} -${money(eq)}으로 자본잠식이에요. 빚이 회사 재산보다 많아요.`;
   const d=prev?.equity!=null&&prev.equity>0?rnd(eq)-rnd(prev.equity):null;
   return join(`${y} ${money(eq)}이에요.`,d?`1년 전 ${money(prev.equity)}에서 ${money(d)} ${d>0?'늘었어요':'줄었어요'}.`:d===0?'1년 전과 거의 같아요.':'',
    last.net_income!=null?`같은 해 ${money(last.net_income)} ${last.net_income>=0?'이익을 냈어요':'손해를 봤어요'}. 이익은 자본을 늘리고, 손해는 자본을 줄여요.`:'')}
  case 'debt':{if(last.equity!=null&&last.equity<=0)return '자본잠식이라 계산할 수 없어요. 빚이 회사 재산보다 많다는 뜻이에요.';
   const r=last.debt_ratio;if(r==null)return '';
   return join(`빚 ${money(last.liabilities)} ÷ 자본 ${money(last.equity)} = ${int(r)}%예요. 내 돈 100원당 빚이 ${int(r)}원이에요.`,
    prev?.debt_ratio!=null?`1년 전 ${int(prev.debt_ratio)}%보다 ${moved(r,prev.debt_ratio)}.`:'',
    fin&&r>=300?'금융회사는 고객 돈이 부채로 잡혀 원래 아주 높아요. 다른 업종과 바로 비교하면 안 돼요.':'')}
  case 'current':{const c=last.current_ratio;if(c==null)return fin?'금융회사는 유동자산·유동부채를 따로 나누지 않는 경우가 많아서 유동비율이 없어요.':'';
   return join(`1년 안에 갚을 빚 100원에, 1년 안에 쓸 수 있는 돈이 ${int(c)}원 있어요.`,
    c<100?'당장 쓸 돈이 당장 갚을 빚보다 적어요.':c<120?'겨우 갚을 수 있는 정도예요.':c>=200?'넉넉한 편이에요.':'갚을 수 있는 정도예요.',
    prev?.current_ratio!=null?`1년 전 ${int(prev.current_ratio)}원보다 ${moved(c,prev.current_ratio,'늘었어요','줄었어요')}.`:'')}
 }
 return '';
}
return {termNow,indicatorPrice};
})();
const withRo=name=>{const c=name.charCodeAt(name.length-1)-0xac00;return name+(c>=0&&c<11172&&c%28&&c%28!==8?'으로':'로')};
// 용어 설명 팝업. 화면 맨 위 층(<dialog>.showModal)에 떠요. 여는 건 draw 끝의 openTermDialog.
function termDialog(info){
 const key=R.term,t=INFO_TERMS[key];
 if(!t)return '';
 const k=info.indicators,c=keyOf(info.symbol);
 const now=termNow(key,{info,k,price:indicatorPrice(k),held:c?ownedQty(c):0});
 return `<dialog class="ff-term" id="ff-term-dialog" aria-labelledby="ff-term-title"><div class="ff-term-panel">
 <header><h3 id="ff-term-title">${t.name}${t.full?` <small>${t.full}</small>`:''}</h3><button type="button" class="ff-term-x" data-a="term:${key}" aria-label="닫기">${ic(I.x,17)}</button></header>
 <p class="ff-term-lead">${t.easy}</p>
 <dl><dt>이렇게 구해요</dt><dd>${t.mean}</dd><dt>이렇게 읽어요</dt><dd>${t.read}</dd></dl>
 ${now?`<p class="ff-term-now"><small>${esc(withRo(info.name))} 보면</small>${now}</p>`:''}</div></dialog>`;
}
function openTermDialog(){
 const d=$('#ff-term-dialog');
 if(d&&!d.open)d.showModal();
}
// 업종 칩 줄: 옆으로 더 넘길 곳이 있는 쪽 가장자리만 흐리게 해요.
function fadeChips(row){
 const room=row.scrollWidth-row.clientWidth;
 row.toggleAttribute('data-fade-start',row.scrollLeft>2);
 row.toggleAttribute('data-fade-end',row.scrollLeft<room-2);
}
document.addEventListener('scroll',e=>{if(e.target.matches?.('.ff-market-stage .grow'))fadeChips(e.target)},true);
function openOrderInfoDialog(popup,scroll,action){
 if(!webview){
  const phone=popup.closest('.ff-phone'),bounds=phone.getBoundingClientRect(),scale=bounds.width/phone.offsetWidth;
  popup.style.setProperty('--home-dialog-width',`${Math.min(360,phone.clientWidth-32)}px`);
  popup.style.setProperty('--home-dialog-height',`${phone.clientHeight-96}px`);
  popup.style.left=`${(bounds.left+bounds.width/2)/scale}px`;
  popup.style.top=`${(bounds.top+bounds.height/2)/scale}px`;
 }
 popup.showModal();
 popup.querySelector('.ff-dialog-body').scrollTop=scroll??0;
 if(action)popup.querySelector(`[data-a="${CSS.escape(action)}"]`)?.focus({preventScroll:true});
}
const termAttrs=key=>`data-a="term:${key}" aria-haspopup="dialog"`;
// 첫 열(항목 이름)은 그 표에서 가장 긴 이름이 딱 들어가는 너비(글자당 약 10.5px + 여백), 나머지 열은 똑같이 나눠요(table-layout:fixed).
// 숫자는 오른쪽 정렬이라 칸마다 오른쪽 여백을 둬서, 이름과 첫 숫자·숫자끼리·마지막 숫자와 표 끝 간격이 비슷해 보이게 해요.
// keys[i]가 있으면 i번째 줄 이름을 누르면 그 용어 설명 팝업이 떠요.
const labelWidth=rows=>`${Math.ceil(Math.max(...rows.map(([label])=>String(label).replace(/<[^>]*>/g,'').length))*10.5+16)}px`;
const infoTable=(head,rows,first=labelWidth(rows),keys=[],cls='')=>`<div class="ff-info-table ${cls}" role="region" tabindex="0" aria-label="표"><table><colgroup><col style="width:${first}">${'<col>'.repeat(head.length-1)}</colgroup><thead><tr>${head.map((h,i)=>`<th scope="col"${i?'':' class="l"'}>${h}</th>`).join('')}</tr></thead>
 <tbody>${rows.map(([label,...cells],i)=>{const key=keys[i];
  return `<tr><th scope="row" class="l">${key?`<button type="button" class="ff-info-term" ${termAttrs(key)}>${label}</button>`:label}</th>${cells.map(cell=>`<td class="${typeof cell==='string'&&/^[−-]/.test(cell)?'dn':''}">${cell}</td>`).join('')}</tr>`}).join('')}</tbody></table></div>`;
// 표 오른쪽 아래에 금액 단위를 적어요(비율 줄은 칸마다 %가 붙어 있어요).
const unitNote=unit=>`<p class="ff-info-unit">(단위: ${unit.name})</p>`;
const infoLegend=(a,b)=>`<div class="ff-info-legend"><span><i style="background:${INFO_COLORS.a}"></i>${a}</span><span><i style="background:${INFO_COLORS.b}"></i>${b}</span></div>`;
// 연도별 막대 두 개(매출·영업이익). 0 아래로 내려가는 손실도 그려요.
function plChart(years){
 const vals=years.flatMap(y=>[y.revenue??0,y.operating_income??0]),hi=Math.max(0,...vals),lo=Math.min(0,...vals),span=hi-lo||1;
 const H=120,top=14,zero=top+H*hi/span,y=v=>top+H*(hi-v)/span,slot=280/years.length,w=Math.min(18,slot/4);
 const bar=(v,x,color,label)=>{if(v==null)return '';const y0=Math.min(zero,y(v)),h=Math.max(1,Math.abs(y(v)-zero));
  return `<rect x="${x}" y="${y0}" width="${w}" height="${h}" rx="2" fill="${color}"><title>${label} ${eok(v)}억원</title></rect>`};
 return `<svg class="ff-info-chart" viewBox="0 0 300 ${top+H+22}" role="img" aria-label="연도별 매출액과 영업이익">
 <line x1="10" x2="290" y1="${zero}" y2="${zero}" class="base"/>
 ${years.map((yr,i)=>{const cx=10+slot*i+slot/2;return bar(yr.revenue,cx-w-1,INFO_COLORS.a,`${yr.year} 매출액`)+bar(yr.operating_income,cx+1,INFO_COLORS.b,`${yr.year} 영업이익`)+`<text x="${cx}" y="${top+H+16}" text-anchor="middle">${yr.year}</text>`}).join('')}</svg>`;
}
// 연도별 쌓은 막대(아래 자본, 위 부채)와 막대 위 부채비율. 자본잠식이면 부채만 그려요.
function bsChart(years){
 const totals=years.map(y=>Math.max(0,y.equity??0)+(y.liabilities??0)),hi=Math.max(1,...totals);
 const H=120,top=22,base=top+H,slot=280/years.length,w=Math.min(26,slot/2.4);
 return `<svg class="ff-info-chart" viewBox="0 0 300 ${base+22}" role="img" aria-label="연도별 자본과 부채, 부채비율">
 <line x1="10" x2="290" y1="${base}" y2="${base}" class="base"/>
 ${years.map((yr,i)=>{const x=10+slot*i+slot/2-w/2,eq=Math.max(0,yr.equity??0),li=yr.liabilities??0,he=H*eq/hi,hl=H*li/hi;
  const tag=yr.equity!=null&&yr.equity<=0?'자본잠식':yr.debt_ratio==null?'':`${Math.round(yr.debt_ratio).toLocaleString('ko-KR')}%`;
  return `${he?`<rect x="${x}" y="${base-he}" width="${w}" height="${he}" rx="2" fill="${INFO_COLORS.a}"><title>${yr.year} 자본 ${eok(yr.equity)}억원</title></rect>`:''}
  ${hl?`<rect x="${x}" y="${base-he-hl}" width="${w}" height="${Math.max(0,hl-2)}" rx="2" fill="${INFO_COLORS.b}"><title>${yr.year} 부채 ${eok(li)}억원</title></rect>`:''}
  <text x="${x+w/2}" y="${base-he-hl-5}" text-anchor="middle" class="tag">${tag}</text><text x="${x+w/2}" y="${base+16}" text-anchor="middle">${yr.year}</text>`}).join('')}</svg>`;
}
function infoTabBody(tab,info){
 const years=info.financials.slice(-INFO_YEARS),last=years.at(-1),prev=years.at(-2);
 const none='<p class="mut">DART 사업보고서 재무가 없는 종목이에요(신규 상장 등).</p>';
 if(tab==='pl'){
  if(!years.length)return none;
  const unit=moneyUnit(years.flatMap(y=>[y.revenue,y.operating_income,y.net_income]));
  const row=(label,key,fmt=unit.fmt)=>[label,...years.map(y=>fmt(y[key]))]; // 전년 대비는 지표 탭 첫 줄에 있어요(표가 휴대폰 폭을 넘지 않게)
  return `${infoLegend('매출액','영업이익')}${plChart(years)}
  ${infoTable([''].concat(years.map(y=>String(y.year))),[row('매출액','revenue'),row('영업이익','operating_income'),row('당기순이익','net_income'),
   ['영업이익률',...years.map(y=>pctCell(y.operating_margin))],['순이익률',...years.map(y=>pctCell(y.net_margin))]],undefined,['revenue','op','net','opm','npm'])}${unitNote(unit)}
  <p class="ff-info-note">${esc(last.statement)} 재무제표 · 사업보고서(연간)</p>`;
 }
 if(tab==='bs'){
  if(!years.length)return none;
  const unit=moneyUnit(years.flatMap(y=>[y.assets,y.liabilities,y.equity]));
  return `${infoLegend('자본','부채')}${bsChart(years)}
  ${infoTable([''].concat(years.map(y=>String(y.year))),[['자산총계',...years.map(y=>unit.fmt(y.assets))],['부채총계',...years.map(y=>unit.fmt(y.liabilities))],['자본총계',...years.map(y=>unit.fmt(y.equity))],
   ['부채비율',...years.map(y=>y.equity!=null&&y.equity<=0?'자본잠식':pctCell(y.debt_ratio))],['유동비율',...years.map(y=>pctCell(y.current_ratio))]],undefined,['assets','liabilities','equity','debt','current'])}${unitNote(unit)}
  <p class="ff-info-note">부채비율 = 부채 ÷ 자본</p>`;
 }
 if(tab==='peer'){
  const me={symbol:info.symbol,name:info.name,market_cap:info.indicators?.market_cap??info.market_cap,latest:last??null};
  const rows=[me,...info.peers].map(p=>[`<span title="${esc(p.name)}">${p.symbol===info.symbol?'<b>':''}${esc(p.name)}${p.symbol===info.symbol?'</b>':''}</span>`,p.market_cap?capText(p.market_cap):'—',
   shortWon(p.latest?.revenue),shortWon(p.latest?.operating_income),p.latest?.equity!=null&&p.latest.equity<=0?'자본잠식':pctCell(p.latest?.debt_ratio)]);
  return `<p class="mut">${esc(info.group_name)} 업종에서 시가총액이 큰 종목이에요.</p>${infoTable(['종목','시총','매출액','영업이익','부채비율'],rows,'27%',[],'peer')}
  <p class="ff-info-note">재무는 각 종목의 최근 사업보고서(연간) 기준이에요</p>`;
 }
 const k=info.indicators,cap=k?.market_cap??info.market_cap;
 const tile=(key,label,value,sub='')=>`<button type="button" class="ff-info-tile" ${termAttrs(key)}><small>${label}</small><b>${value}</b>${sub?`<span>${sub}</span>`:''}</button>`;
 const list=[tile('cap','시가총액',cap?capText(cap):'—'),tile('per','PER',k?.per?numText(k.per,'배'):k?'적자':'—'),tile('pbr','PBR',numText(k?.pbr,'배')),tile('roe','ROE',k?.roe==null?'—':`${Number(k.roe).toFixed(1)}%`),
  tile('eps','EPS',numText(k?.eps,'원')),tile('bps','BPS',numText(k?.bps,'원')),tile('high','1년 최고',k?.high_250?won(Number(k.high_250)):'—',infoDate(k?.high_250_date)),tile('low','1년 최저',k?.low_250?won(Number(k.low_250)):'—',infoDate(k?.low_250_date)),
  tile('foreign','외국인 소진율',k?.foreign_exhaustion_rate==null?'—':`${Number(k.foreign_exhaustion_rate).toFixed(1)}%`)];
 const tiles=list.join('');
 const brief=last?`<p class="ff-info-brief">${last.year}년 매출 <b>${bigWon(last.revenue)}</b>${prev?`(전년 대비 ${yoy(last.revenue,prev.revenue)})`:''}, 영업이익 <b class="${cl(last.operating_income??0)}">${bigWon(last.operating_income)}</b>${prev?`(${yoy(last.operating_income,prev.operating_income)})`:''}</p>`:'';
 return `${brief}<div class="ff-info-tiles">${tiles}</div><p class="ff-info-note">${['항목을 누르면 뜻을 알려 줘요',...(k?['지표: 키움증권','10분마다 갱신']:['키움 지표를 불러오지 못했어요']),...(last?['재무: DART 사업보고서']:[])].map(t=>`<span class="ff-nobr">${t}</span>`).join(' · ')}</p>`;
}
// 종목 정보 본문(자산 시트의 팝업과 주문 화면에서 같이 써요)
function stockInfoBody(c){
 const code=infoSymbol(c);
 if(!code)return '<p class="mut">연습 종목은 기업 정보가 없어요.</p>';
 if(!connectedAccount)return '<p class="mut">모의 거래에서는 기업 정보를 볼 수 없어요. 계좌를 연결하면 실제 재무와 지표를 보여 줘요.</p>';
 loadInfo(code);
 const o=infos[code];
 if(!o||o.busy)return '<div class="ff-wait ff-info-wait" role="status"><i aria-hidden="true"></i><span>기업 정보를 불러오는 중이에요</span></div>';
 if(o.error)return `<p class="mut">기업 정보를 불러오지 못했어요.</p>${btn('다시 불러오기','infoRetry:'+c,'flat')}`;
 const tab=Object.hasOwn(INFO_TABS,R.infoTab)?R.infoTab:'sum';
 const [industry,products]=stockProfiles?.[code]??[];
 const profile=[['업종',industry],['주요제품',products]].filter(([,v])=>v).map(([k,v])=>`<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('');
 return `<div class="ff-info"><div class="ff-info-head">${profile?`<dl class="ff-info-profile">${profile}</dl>`:''}<small>${esc(o.data.symbol)} · ${esc(o.data.market)} · ${esc(o.data.group_name)}</small></div>
 <div class="ff-info-tabs" role="group" aria-label="기업 정보 보기">${Object.entries(INFO_TABS).map(([key,label])=>`<button type="button" data-a="infoTab:${key}" aria-pressed="${key===tab}">${label}</button>`).join('')}</div>
 <div class="ff-info-body">${infoTabBody(tab,o.data)}</div>${termDialog(o.data)}</div>`;
}
const dealRow=(label,value,style='')=>`<div class="${style}"><span>${label}</span><b>${value}</b></div>`;
const MAX_ORDER_QTY=1_000_000;
function orderMax(c,sell){
 if(sell)return Math.min(MAX_ORDER_QTY,ownedQty(c));
 if(!priceReady(c))return 0;
 return Math.min(MAX_ORDER_QTY,Math.floor(S.cash/S.px[c])); // 수수료가 없어서 현금 ÷ 가격이에요
}
function orderIssue({c,o,n}){
 if(connectedAccount&&!account)return '계좌를 다시 불러와 주세요';
 if(!priceReady(c))return checkedPrices.has(c)?'현재가를 확인할 수 없어요':'시세를 불러오는 중이에요';
 if(!connectedAccount&&!S.market&&c!=='gk')return '지금은 상점 이용 시간이 아니에요';
 if(!Number.isInteger(n)||n<1||n>MAX_ORDER_QTY)return '1주 이상 100만 주 이하로 골라 주세요';
 if(o==='sell'&&n>ownedQty(c))return `보유 수량 ${num(ownedQty(c))}주를 넘었어요`;
 if(o==='buy'&&n*S.px[c]>S.cash)return `현금이 ${won(n*S.px[c]-S.cash)} 부족해요`;
 return '';
}
const holdingLevel=(q,p)=>q>0?levelFor(q*p):0;
function orderGrowth(q,delta,p){
 const from=holdingLevel(q,p),to=holdingLevel(q+delta,p);
 return to>Math.max(1,from)?{from,to}:null;
}
const orderAfter=()=>({q:ownedQty(R.c)+(R.o==='sell'?-R.n:R.n),p:priceReady(R.c)?S.px[R.c]:0});
function orderVillage(){
 const c=R.c,[name,sector]=STOCKS[c],{q,p}=orderAfter();
 // Resolve sites from the held village, then change only the preview sprite.
 return streetMarkup({...villagePlan(S.hold),cash:S.cash,layout:'product-preview',preview:{id:c,name,sector,value:q*p}});
}
// 주문 창 바로 위에 붙는 "주문 후" 이름표. 마을 그림은 이 이름표 위쪽에 건물을 맞춰요.
function orderLabel(){
 const {q,p}=orderAfter();
 const label=q<0?'수량 확인':!p?'현재가 없음':q?`Lv.${holdingLevel(q,p)} · ${num(q)}주`:'건물 없음';
 return `<div class="ff-order-preview-label" role="status"><span>주문 후</span><b>${label}</b></div>`;
}
function order(){
 const {c,o,n}=R,p=S.px[c],sell=o==='sell',max=orderMax(c,sell),busy=orderPending?'disabled':'';
 const error=R.orderError||(orderPending?'주문 결과를 기다리고 있어요':orderIssue(R));
 const previewQty=ownedQty(c)+(sell?-n:n),value=priceReady(c)&&previewQty>=0?won(previewQty*p):'—';
 const qty=`<div class="ff-order-qty"><div class="ff-order-step">
 <button type="button" data-a="qty:-1" aria-label="1주 줄이기" ${busy||n<=1?'disabled':''}>−</button><b aria-live="polite">${num(n)}주</b>
 <button type="button" data-a="qty:1" aria-label="1주 늘리기" ${busy||n>=MAX_ORDER_QTY?'disabled':''}>+</button></div>
 <button type="button" data-a="qty:min" ${busy||n<=1?'disabled':''}>최소</button><button type="button" data-a="qty:10" aria-label="10주 늘리기" ${busy||n>=MAX_ORDER_QTY?'disabled':''}>+10주</button><button type="button" data-a="qty:max" ${busy||!max?'disabled':''}>${sell?'전량':'최대'}</button></div>`;
 return `<div class="ff-market-scroll ff-order-body">
 <div class="ff-order-meta"><span><small>현재가 (1주)</small><b>${priceReady(c)?won(p):'현재가 없음'}</b></span><span><small>${num(ownedQty(c))}주 보유${sell&&S.hold[c]?` · 평균 매수가 ${won(S.hold[c].a)}`:''}</small><b>주문 후 ${value}</b></span></div>
 <section class="ff-order-chart" aria-label="가격 차트"><div class="ff-period" role="group" aria-label="차트 기간">${connectedAccount?'':'<small>모의 가격 예시</small>'}${Object.entries(PERIODS).map(([key,label])=>`<button type="button" data-a="period:${key}" aria-pressed="${key===periodNow()}">${label}</button>`).join('')}</div><div class="ff-order-chart-body">${chart(c)}</div></section>
 ${S.tut!=null?'<p class="mixline">연습 거래 · 1주</p>':qty}
 ${connectedAccount&&!guidedServer()?'<small class="mut">시장가 주문 · 실제 체결가와 다를 수 있어요</small>':''}
 ${error?`<p class="oerr" role="status">${esc(error)}</p>`:''}
 ${infoSymbol(c)?`<button type="button" class="ff-order-info-toggle" data-a="orderInfo" aria-haspopup="dialog">정보 보기${ic(I.fwd,14)}</button>`:''}</div>
 <div class="ff-order-actions row2">${S.tut==null?btn('취소','cancelOrder','flat',busy):''}${btn(`${sell?'매도':'매수'}${priceReady(c)?' · '+won(n*p):''}`,'fill',sell?'sell':'buy',error?'disabled':'')}</div>`;
}
function filled(){
 const {sell,first,n,q,p,a,pl,left,avg,cost,growth,seenGrowth}=R.done;
 const title=sell?'매도 완료':first?'건설 완료':'증축 완료';
 const sector=STOCKS[R.c][1];
 const stage=level=>`<div>${level?shopArt(sector,70,100,level):'<span class="ff-empty-lot" aria-hidden="true"></span>'}<span>${level?'Lv.'+level:'빈터'}</span></div>`;
 const upgrade=growth?`<section class="ff-order-growth" ${seenGrowth?'':'data-animate'}><h3>레벨업!</h3><div>${stage(growth.from)}<span aria-label="에서">→</span>${stage(growth.to)}</div></section>`:'';
 if(growth)R.done.seenGrowth=true;
 return `<div class="ff-market-scroll ff-receipt"><header><small>${marketLabel()}</small><h2>${title}</h2><p>${esc(n)} ${num(q)}주</p></header>
 ${upgrade}<div class="orows">${dealRow(sell?'매도 금액':'매수 금액',won(a),'tt')}${dealRow(sell?'1주 매도 체결가':'1주 매수 체결가',won(p))}
 ${sell?(cost!=null?dealRow('1주 평균 매수가',won(cost)):'')+(pl!=null?dealRow('실현 손익',swon(pl),cl(pl)):''):avg!=null?dealRow('평균 매수가',won(avg)):''}
 ${connectedAccount&&!account?'<p role="status">체결됐어요. 계좌를 다시 불러와 주세요.</p>':''}
 ${left!=null?dealRow('보유 수량',num(left)+'주'):''}${dealRow('남은 현금',won(S.cash))}</div></div>
 <div class="ff-order-actions">${btn('확인','finishOrder',sell?'sell':'buy')}</div>`;
}
function orderInfoDialog(name){
 return `<dialog id="ff-order-info-dialog" class="ff-dialog ff-home-dialog" aria-labelledby="ff-order-info-title">
 <div class="ff-home-dialog-panel"><header><h2 id="ff-order-info-title">${esc(name)}</h2>
 <button type="button" class="ff-dialog-x" data-a="closeOrderInfo" aria-label="닫기">${ic(I.x,17)}</button></header>
 <div class="ff-dialog-body">${stockInfoBody(R.c)}</div></div></dialog>`;
}
V.order=()=>{
 if(R.done)return shopWindow('주문 결과',filled(),{kind:'receipt',result:true});
 const name=STOCKS[R.c][0];
 return shopWindow(name,order(),{kind:'order'})+(R.infoOpen?orderInfoDialog(name):'');
};
const tradeLogRow=(name,sell,quantity,price,amount,pl)=>`<div class="ln ff-trade-log">
 <strong class="ff-trade-side" data-side="${sell?'sell':'buy'}">${sell?'매도':'매수'}</strong>
 <span><b>${esc(name)}</b><small>${num(quantity)}주 · 1주 ${won(price)}</small></span>
 <span><b>${won(amount)}</b>${pl==null?'':`<small class="${cl(pl)}">실현 ${swon(pl)}</small>`}</span></div>`;
const demoLog=()=>S.log.map(l=>tradeLogRow(l.n,l.t==='매도',l.q,l.a/l.q,l.a,l.pl)).join('');
V.log=()=>({body:card('',(connectedAccount
 ?safeOrders.busy?loadingMarkup('거래를 불러오는 중이에요','',true):safeOrders.error?btn('다시 불러오기','retryOrders'):safeOrders.rows?.map(row=>tradeLogRow(row.name,row.side==='sell',Number(row.quantity),Number(row.price),Number(row.amount),row.realized_pnl==null?undefined:Number(row.realized_pnl))).join('')
 :demoLog())||'<span class="mut">거래 내역이 없어요</span>')});
// 티어 설명과 순위. 순위는 서버에 집계가 없어서 지어내지 않고 '미집계'로 보여요.
// 낮은 티어부터의 구간. 서버가 구간을 안 보내면(예전 서버) 이름만 보여요.
function tierSteps(){
 if(!connectedAccount)return TIERS.map((name,i)=>({name,floor:TCUT[i]}));
 const rows=account?.ladder??['bronze','silver','gold','platinum','diamond','master'].map(tier=>({tier,floor:null}));
 return rows.map(row=>({name:TIER_NAMES[row.tier]??row.tier,floor:row.floor==null?null:Number(row.floor)}));
}
V.info=()=>({title:STOCKS[R.c]?.[0]??'기업 정보',body:stockInfoBody(R.c)});
// 영웅 TOP 10: 연결된 게임에서만 서버(/tier/top)에서 받아요. 티어 창을 열 때마다 새로 불러요.
let heroTop;
const heroTopBody=()=>{
 if(!connectedAccount)return '<p>순위는 아직 서버에서 집계하지 않아요</p>';
 if(heroTop==='error')return `<p>순위를 불러오지 못했어요</p>${btn('다시 불러오기','retryTop','flat')}`;
 if(!heroTop)return '<p role="status">순위를 불러오는 중이에요</p>';
 if(!heroTop.length)return '<p>아직 영웅이 없어요</p>';
 return `<ol class="ff-tier-rank" aria-label="영웅 순위">${heroTop.map(row=>`<li data-rank="${row.rank}"${row.nickname===nickname?' class="mine" aria-current="true"':''}><b>${row.rank}</b><span>${esc(row.nickname)}</span></li>`).join('')}</ol>`;
};
const paintHeroTop=()=>{const box=$('.ff-tier-top');if(box)box.innerHTML='<h4>영웅 TOP 10</h4>'+heroTopBody()};
function loadHeroTop(){
 if(!connectedAccount)return;
 heroTop=undefined;paintHeroTop();
 getTierTop().then(rows=>{heroTop=rows.sort((a,b)=>a.rank-b.rank)},()=>{heroTop='error'}).then(paintHeroTop);
}
V.tier=()=>{
 const steps=tierSteps(),now=tier(),total=account?.total??tot();
 const at=Math.max(0,steps.findIndex(step=>step.name===now)),next=steps[at+1];
 const nextAt=next?next.floor??account?.nextAt??null:null,from=steps[at].floor??0;
 const percent=nextAt==null?null:Math.min(100,Math.max(0,(total-from)/(nextAt-from)*100));
 const state=i=>i===at?'now':i<at?'done':'locked';
 const cards=steps.map((step,i)=>`<article class="ff-tier-card" data-tier="${esc(step.name)}" data-state="${state(i)}">
  <div class="ff-tier-art">${tierEmblem(step.name)}</div>
  <strong>${esc(step.name)}</strong>
  ${state(i)==='locked'&&step.floor?`<small class="ff-tier-cap">${ic(I.lock,13)}${won(step.floor)}부터</small>`:''}
  ${step.name==='영웅'?'<small class="ff-tier-ranking">TOP 10</small>':''}</article>`).join('');
 const road=steps.map((step,i)=>`<button type="button" data-a="tierGo:${i}" data-state="${state(i)}" data-tier="${esc(step.name)}" aria-pressed="${i===at}"${i===at?' aria-current="true"':''} aria-label="${esc(step.name)} 보기">${tierEmblem(step.name,true)}</button>`).join('');
 return {body:`<div class="ff-tier-view">
  <div class="ff-tier-stage">
   <button type="button" class="ff-tier-arrow" data-a="tierMove:-1" aria-label="이전 티어">${ic(I.back,18)}</button>
   <div class="ff-tier-track" data-at="${at}" data-index="${at}" role="region" aria-label="티어 순서, 옆으로 넘겨 보세요">${cards}</div>
   <button type="button" class="ff-tier-arrow" data-a="tierMove:1" aria-label="다음 티어">${ic(I.fwd,18)}</button>
  </div>
  <div class="ff-tier-road" style="--p:${steps.length>1?at/(steps.length-1):0}">${road}</div>
  <section class="ff-tier-top" aria-label="영웅 TOP 10" ${steps[at].name==='영웅'?'':'hidden'}><h4>영웅 TOP 10</h4>${heroTopBody()}</section>
  ${S.tut==null?tierRewardView(questState(S),subqCtx().tier):''}
  <section class="ff-tier-goal" ${steps[at].name==='영웅'?'hidden':''}>
   <p><span>내 총자산</span><b>${won(total)}</b></p>
   ${percent==null?'':`<div role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(percent)}" aria-label="다음 티어까지"><i style="width:${percent}%"></i></div>`}
   ${next?`<p class="ff-tier-next"><span>다음 티어 <b>${esc(next.name)}</b>까지</span>${nextAt!=null?`<span>남은 금액 <b>${won(Math.max(0,nextAt-total))}</b></span>`:next.name==='영웅'?'<span>상위 10명 진입</span>':''}</p>`:''}
  </section>
 </div>`};
};
// Home and shop actions enter the same order window.
function homeOrder(c,o){
 const returnTo=R.s==='stock'?{s:'stock',k:R.k,g:R.g,q:R.q,scroll:$('.ff-market-scroll')?.scrollTop}
  :{s:R.s,building:$('.vsel')?.dataset.k};
 nav({s:'order',c,o,n:1,returnTo});
 if(connectedAccount&&STOCKS[c]?.[4]){
  const before=priceReady(c)?S.px[c]:null;
  requestQuotes([c],()=>{if(R.s==='order'&&R.c===c&&!orderPending&&!R.done&&(before===null||S.px[c]!==before))draw()});
 }
}
let pushBusy=false,pushMessage='';
V.conf=()=>{
 const permission=pushPermission(),enabled=connectedAccount&&pushEnabled();
 const disabled=!connectedAccount||permission==='unsupported'||permission==='denied'||pushBusy;
 const message=!connectedAccount?'로그인한 기기에서 알림을 받을 수 있어요.':permission==='unsupported'?'이 브라우저에서는 푸시 알림을 받을 수 없어요.':permission==='denied'?'브라우저 설정에서 알림을 허용해 주세요.':pushMessage;
 return {title:'설정',body:`<div class="ff-settings">
  <section><h3>테마</h3><div class="ff-light-options" role="group" aria-label="마을 테마">${Object.entries(lightModes).map(([mode,label])=>
  btn(label+(mode===villageLight?ic(I.check,12):''),'vlight:'+mode,'flat',`aria-pressed="${mode===villageLight}"`)).join('')}</div></section>
 <section><h3>알림</h3><div class="ff-settings-row"><span>공격·친구 요청 알림</span>
  <button type="button" class="ff-push-switch" role="switch" aria-checked="${enabled}" aria-label="공격·친구 요청 알림" data-a="changePush" ${disabled?'disabled':''}><span aria-hidden="true">${enabled?'켜짐':'꺼짐'}</span><span class="ff-push-track" aria-hidden="true"></span></button></div>
  ${message?`<p class="mut" role="status">${message}</p>`:''}</section></div>`};
};
V.villageName=()=>dialog('마을 이름','',
 `<div class="nmf"><input id="nm" maxlength="12" value="${esc(S.name)}" aria-label="마을 이름">${btn('다른 이름','rename','flat ff-btn--sm')}</div>`,
 btn('마을로 가기','confok'),'ff-settings-stage');
// 프로필 아이콘은 홈 왼쪽 위 이름표를 눌러 바꿔요. 받은 공격 기록과 친구 목록에도 같은 그림이 보여요.
let profileIcon=null, iconChanged=false;
const myIcon=()=>(connectedAccount?profileIcon:S.icon)||'house';
function iconChoices(){
 const option=(key,label,locked=false)=>({key,label,locked,markup:avatar(key)});
 const best=bestTierIndex();
 return {
  tiers:TIER_ICONS.map((key,index)=>option('tier_'+key,TIERS[index],index>best)),
  emblems:[
   ...Object.entries(LETTERS).map(([key,[label]])=>option(key,key==='letter_o2'?label+' 초록색':label)),
   ...Object.entries(BADGES).map(([key,[label]])=>option(key,label)),
   ...POSES.map((key,i)=>option(key,'키우마 '+POSE_LABELS[i])),
  ],
 };
}
const POSE_LABELS=['인사','가리키기','응원','걱정','생각','전투','짓기','구매','설명','자랑','달리기','슬픔','놀람'];
const refreshHome=()=>{if(R.s==='home'||R.s==='acct')draw(true)};
async function changeIcon(icon){
 const rank=TIER_ICONS.indexOf(icon.slice(5));
 if(icon.startsWith('tier_')&&(rank<0||rank>bestTierIndex()))return;
 if(!connectedAccount){S.icon=icon;save();refreshHome();return}
 const before=profileIcon;
 iconChanged=true;profileIcon=icon;refreshHome();
 try{profileIcon=(await updateProfile(icon)).icon}
 catch{profileIcon=before;toast('아이콘을 저장하지 못했어요')}
}
if(connectedAccount)getMe().then(me=>{if(!iconChanged){profileIcon=me.icon;refreshHome()}},()=>{});
// 내 마을 스트레스 테스트
const CK=Object.keys(CARD);
// 손패는 승인된 공격 카드 46장의 그림만 써요. 체험 모드의 예시 카드도 같은 그림으로 보여요.
function hand(cards,sel,act,used={},status=''){
 return globalThis.renderLearningHand(cards,sel,act,used,{esc,btn,ic,describe:previewFace,status});
}
let serverCards=null,cardsLoad=null,selfRun=null,cardsError=false;
const loadCards=()=>cardsLoad??=getGameCards().then(c=>serverCards=c.filter(card=>previewCard(card.code)),e=>{cardsLoad=null;throw e});
const needCards=()=>{
 if(!serverCards&&!cardsLoad&&!cardsError)loadCards().then(()=>{if(R.s==='self')draw()},()=>{cardsError=true;if(R.s==='self')draw()});
 return serverCards;
};
const cardName=c=>serverCards?.find(x=>x.code===c)?.name??previewCard(c)?.card.name??'카드';
async function selfTest(f){
 const res=await stressTest(f,held().map(h=>({symbol:STOCKS[h.k][4]??h.k,name:h.n,weight:h.v})));
 const by=new Map(res.impact_details.map(d=>[d.symbol,d])),row=k=>by.get(STOCKS[k][4]??k);
 selfRun={f,card:serverCards.find(c=>c.code===f),imp:k=>(row(k)?.impact_pct??0)*100,why:k=>row(k)?.reason||'직접 영향이 작아요'};
}
const selfHit=()=>connectedAccount?(selfRun?.f===R.f?selfRun.imp:undefined):R.f;
// 공격 연출(attack-fx). 스트레스 테스트는 카드를 쓰면 정상 마을 위에서 연출이 먼저 돌고(R.fx), 끝나면 파손 그림으로 다시 그려요(R.hit).
// 모험 한 판은 playCard에서 연출과 파손 그림 준비를 함께 기다린 뒤 revealCard로 바꿔요.
let fx;
function stopFx(){fx?.stop();fx=undefined}
addEventListener('pagehide',stopFx);
const fxTargets=f=>held().map(h=>({id:h.k,loss:-impact(f,h.n,h.s)}));
V.self=()=>{const list=connectedAccount?needCards():null,pickFrom=codes=>hand(codes,R.f,'selfuse')+'<div class="battle-preview-host"></div>';
 return st('교육용 스트레스 테스트','go:acct',myVillage({layout:'self',hit:R.hit?selfHit():undefined}),R.hit?`<div class="ff-storm"></div><div class="stormkm">${km('worry')}</div>`
  :R.fx?(fx?'':villageLoading('결과를 불러오는 중이에요'))
  :!connectedAccount?pickFrom(['chip','oil','rate','crisis','virus','china']):list?pickFrom(list.map(c=>c.code)):cardsError?btn('다시 불러오기','retryCards','flat'):villageLoading('카드를 불러오는 중이에요'),'tst'+(R.hit?' shake':''))};
const weigh=(f,h,imp=x=>impact(f,x[0],x[1]))=>{const m=h.reduce((a,x)=>a+imp(x)*x[2]/100,0),L=h.map(x=>[x[0],x[2]*imp(x)/100]).filter(x=>x[1]<0).sort((a,b)=>a[1]-b[1]),top=L[0];if(!top)return {m,html:''};const row=h.find(x=>x[0]===top[0]),tw=row[2],w=R.w??Math.round(tw),ti=imp(row),m2=tw>99.9?m*(w/100):(m-tw*ti/100)*(100-w)/(100-tw)+w*ti/100;return {m,top,share:Math.round(top[1]/L.reduce((a,x)=>a+x[1],0)*100),html:card('비중을 바꾸면',`<label>${top[0]} <b id="sw">${w}%</b><input type="range" id="selfw" min="0" max="${Math.round(tw)}" value="${w}" aria-label="${top[0]} 비중"></label>${kv([['지금',sg(m),cl(m)],['바꾼 뒤',`<span id="sm">${sg(m2)}</span>`,cl(m2)]])}<span class="mut">줄인 만큼 ${tw>99.9?'현금으로':'나머지 종목에'} 나눈 모의 계산이에요. 투자 권유가 아니에요</span>`)}};
V.selfr=()=>{const h=myHold(),f=R.f,run=connectedAccount?selfRun?.f===f&&selfRun:null;if(connectedAccount&&!run)return V.self();const imp=run?x=>run.imp(x[3]):undefined,why=run?x=>run.why(x[3]):undefined,ks=run?run.card?.context?.kospi_change_pct:kospi(f),z=weigh(f,h,imp);return pg(run?run.card?.name??'스트레스 테스트':cardName(f),'go:acct',card('얼마나',`<div class="big ${cl(z.m)}">${sg(z.m)}</div>`+bars([...(ks==null?[]:[[run?'그때 코스피':'코스피',ks,1]]),['내 마을',z.m]]))+card('손실이 몰린 곳',z.top?`<div><b>${z.top[0]}</b> · 전체 손실의 <b>${z.share}%</b></div>`:'<span class="mut">내린 종목이 없어요</span>')+card('종목별 영향',hitList(f,h,imp,why))+z.html+note,btn('다른 위기','go:self','flat')+btn('마을로','go:home'))};
const bars=a=>{const m=Math.max(...a.map(x=>Math.abs(x[1])),1);return `<div class="bars">${a.map(x=>`<div class="${x[2]?'o':''}"><span>${x[0]}</span><em><i class="${r1(x[1])>0?'up':''}" style="width:${Math.abs(x[1])/m*100}%"></i></em><b class="${cl(x[1])}">${sg(x[1])}</b></div>`).join('')}</div>`};
// ── 모험 지도
const open=id=>id===1||S.done[id-1]!=null, cur=()=>STAGES.find(s=>S.done[s.id]==null);
const selectedStage=()=>S.tut!=null?practiceVillage():STAGES.find(s=>s.id===R.m);
const starTxt=n=>`<span class="best" role="img" aria-label="별 ${n}개">${'★'.repeat(n)}<i>${'★'.repeat(3-n)}</i></span>`;
const sectorChipList=hold=>{
 const weights={};
 hold.forEach(([,sector,weight])=>weights[sector]=(weights[sector]||0)+weight);
 return Object.entries(weights).sort((a,b)=>b[1]-a[1]).map(([sector,weight])=>
  `<span><i style="background:${secColor(sector)}"></i>${SEC[sector]} <b>${Math.round(weight)}%</b></span>`).join('');
};
const sectorChips=hold=>`<section class="scoutc" aria-label="마을 업종 비중">${sectorChipList(hold)}</section>`;
// 마을 아틀라스의 건물을 지도 단계의 둥근 칸 안에 맞춰요.
const mapArt=(sector,level,size)=>{
 const column=(ZONES[sector]??ZONES.industrial).atlas,[left,top,right,bottom]=approvedBounds[column][level-1];
 const k=Math.min(size/262,64/Math.max(right-left,bottom-top));
 const px=value=>(value*k).toFixed(1)+'px';
 return `<i class="ff-map-art" aria-hidden="true" style="width:${px(right-left)};height:${px(bottom-top)};background:url(${approvedAtlas}) ${px(-(column*342+left))} ${px(-((level-1)*636+top))}/${px(3420)} ${px(1908)}"></i>`;
};
const MAP_TREE=`<svg viewBox="0 0 64 60" aria-hidden="true">
 <ellipse cx="31" cy="51" rx="26" ry="6" fill="#789b59" opacity=".24"/>
 <path d="M19 37v13m0-6 7-6m23 4v8" fill="none" stroke="#8a6a4a" stroke-width="3.5" stroke-linecap="round"/>
 <g fill="#6fa653"><circle cx="19" cy="25" r="14"/><circle cx="10" cy="32" r="8"/><circle cx="29" cy="33" r="9"/></g>
 <g fill="#96c870"><circle cx="17" cy="22" r="10"/><circle cx="9" cy="29" r="5.5"/><circle cx="25" cy="29" r="6.5"/></g>
 <path d="M49 16 41 30h3l-7 9h5l-7 9h28l-7-9h5l-7-9h3Z" fill="#78ae62"/>
 <path d="M49 16v32h14l-7-9h5l-7-9h3Z" fill="#568f4c"/>
 </svg>`;
const MAP_POND=`<svg viewBox="0 0 64 60" aria-hidden="true">
 <ellipse cx="32" cy="38" rx="29" ry="16" fill="#789b59" opacity=".22"/>
 <ellipse cx="31" cy="34" rx="29" ry="16" fill="#f1efdf"/>
 <ellipse cx="31" cy="34" rx="26" ry="13" fill="#6fb4cc"/>
 <ellipse cx="31" cy="36" rx="24" ry="10" fill="#a5dbe8"/>
 <path d="M17 35h8m13-4h9m-18 10h12" stroke="#effbff" stroke-width="1.6" stroke-linecap="round"/>
 <ellipse cx="22" cy="27" rx="5" ry="2.7" fill="#7fb865"/><ellipse cx="46" cy="40" rx="4" ry="2.2" fill="#7fb865"/>
 </svg>`;
const MAP_FLOWERS='<svg viewBox="0 0 64 60" aria-hidden="true"><ellipse cx="32" cy="44" rx="29" ry="12" fill="#a9d184"/><g fill="#fff"><circle cx="18" cy="40" r="5"/><circle cx="44" cy="46" r="5"/></g><g fill="#f58ab8"><circle cx="32" cy="36" r="5.5"/><circle cx="50" cy="37" r="4"/></g><g fill="#ffd25a"><circle cx="18" cy="40" r="2"/><circle cx="32" cy="36" r="2.2"/><circle cx="44" cy="46" r="2"/></g></svg>';
// 1·2장 풍경. 마을과 같은 그림체로 가을 숲과 구름길을 그려요.
// 물길·언덕처럼 폭에 맞춰 늘어나도 되는 것은 바탕 한 장(x는 %, y는 px)에, 나머지는 제 비율을 지키는 작은 그림에 담아요.
const MAP_LANDSCAPES=(()=>{
 const oval=(x,y,rx,ry,fill,o=1)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" opacity="${o}"/>`;
 const line=(d,color,width,o=1)=>`<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" opacity="${o}"/>`;
 const leaf=(x,y,r,dark='#6fa653',light='#96c870')=>oval(x+r*.12,y+r*.12,r,r*.95,dark)+oval(x-r*.14,y-r*.16,r*.74,r*.7,light);
 const shade=(x,y,r)=>oval(x+r*.3,y+1,r,r*.42,'#4f7a3c',.2);
 const tree=(x,y,k=1,dark,light)=>shade(x,y,10*k)+line(`M${x} ${y}v${-9*k}`,'#8a6a4a',3*k)+leaf(x,y-17*k,10*k,dark,light)+leaf(x-6*k,y-11*k,6*k,dark,light)+leaf(x+6*k,y-12*k,5.6*k,dark,light);
 const pine=(x,y,k=1,light='#78ae62',dark='#568f4c')=>shade(x,y,8*k)+line(`M${x} ${y}v${-5*k}`,'#7d5f43',2.6*k)+[[9,4,15],[7.4,11,13],[5.4,18,11]].map(([w,base,tall])=>
  `<path d="M${x-w*k} ${y-base*k}L${x} ${y-(base+tall)*k}V${y-(base-2.5)*k}Z" fill="${light}"/><path d="M${x+w*k} ${y-base*k}L${x} ${y-(base+tall)*k}V${y-(base-2.5)*k}Z" fill="${dark}"/>`).join('');
 const bush=(x,y,k=1)=>shade(x,y,9*k)+leaf(x-5*k,y-3*k,5*k)+leaf(x+5*k,y-3*k,4.4*k)+leaf(x,y-6*k,6*k,'#75a95a','#a0cf7c');
 const art=(width,height,y,total,side,body)=>`<svg viewBox="0 0 ${width} ${height}" style="--w:${width};top:${(y/total*100).toFixed(2)}%;${side}">${body}</svg>`;
 const base=(total,body)=>`<svg class="ff-map-terrain" viewBox="0 0 100 ${total}" preserveAspectRatio="none">${body}</svg>`;

 // 1장: 2장과 같은 짜임이에요. 구름층 자리에 겹겹의 능선, 구름 자리에 먼·중간·가까운 숲을 두고 못 하나로 숨을 틔워요.
 const ground=(()=>{
  const H=956,at=(w,h,y,side,body)=>art(w,h,y,H,side,body);
  const ridges=[[150,'M0 168C16 128 34 132 48 154S80 166 100 118'],[350,'M0 322C18 332 30 380 52 382S82 338 100 346'],
   [560,'M0 590C14 546 36 538 54 564S84 590 100 550'],[780,'M0 762C20 760 34 806 58 804S86 766 100 780']]
   .map(([y,edge])=>`<path d="${edge}V${y+170}H0Z" fill="url(#ff-map-ridge)"/>`).join('')
   +'<defs><linearGradient id="ff-map-ridge" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d6aa88"/><stop offset=".8" stop-color="#d6aa88" stop-opacity="0"/></linearGradient></defs>';
  // 숲 한 덩어리: 옅은 바닥 그늘 위에 둥근 나무와 뾰족한 나무를 앞뒤로 겹쳐요.
  const round=(x,y,k,[dark,light])=>tree(x,y,k,dark,light);
  const cone=(x,y,k,[,,light,dark])=>pine(x,y,k,light,dark);
  const deep=['#ad7655','#cb9569','#c69a68','#a87852'],soft=['#c09165','#dab080','#d4ab7e','#b48662'];
  const near=oval(76,82,72,14,'#ddb795')+cone(42,66,1.55,soft)+round(76,60,1.6,soft)+cone(108,68,1.7,soft)
   +round(28,82,1.35,deep)+cone(66,86,1.4,deep)+round(100,87,1.7,deep)+round(130,80,1.1,deep);
  const middle=oval(52,58,46,10,'#e0bb9c')+cone(30,50,1.15,soft)+round(55,52,1.35,soft)+cone(80,59,1.1,deep)+round(34,62,.9,deep);
  const far=cone(14,34,.85,soft)+round(30,35,.8,soft)+cone(46,37,.65,soft);
  const shore='M8 28C6 15 26 11 44 14S70 5 88 13S106 36 86 42S58 38 42 46S10 44 8 28Z';
  const pond=[[4,'#dcb18d'],[0,'#fbebd4']].map(([dy,color])=>`<path d="${shore}" transform="translate(0 ${dy})" fill="${color}" stroke="${color}" stroke-width="7" stroke-linejoin="round"/>`).join('')
   +`<path d="${shore}" fill="#b2dfe4"/>`+line('M26 24h12m18 10h10','#f1fcff',1.6);
  return `<div class="ff-map-landscape ff-map-forest" aria-hidden="true">${base(H,ridges)}${[
   at(60,42,36,'left:5%;opacity:.7',far),
   at(60,42,148,'right:15%;opacity:.6',far),
   at(60,42,318,'left:22%;opacity:.55',far),
   at(60,42,636,'right:7%;opacity:.7',far),
   at(104,70,250,'right:-18px',middle),
   at(104,70,590,'left:-16px',middle),
   at(104,70,756,'left:-34px',middle),
   at(150,100,16,'right:-42px',near),
   at(150,100,170,'left:-96px',near),
   at(150,100,350,'left:-54px',near),
   at(150,100,704,'right:-36px',near),
   at(108,56,478,'left:3%',pond),
  ].join('')}</div>`;
 })();

 // 2장: 먼 구름띠, 중간 구름, 화면 밖에서 들어오는 가까운 구름의 세 겹. 맨 아래에는 멀어지는 능선이 보여요.
 const sky=(()=>{
  const H=1124,at=(w,h,y,side,body)=>art(w,h,y,H,side,body);
  const heap=(puffs,[x,y,width,height],fill,dy=0)=>`<g fill="${fill}" transform="translate(0 ${dy})">${puffs.map(([cx,cy,r])=>`<circle cx="${cx}" cy="${cy}" r="${r}"/>`).join('')}<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${height/2}"/></g>`;
  // 마을 바닥판처럼 아랫면 두께를 먼저 깔고 윗면을 올려요.
  const puffy=(puffs,foot,side='#c9ddf1',top='#f7fbff',depth=6)=>heap(puffs,foot,side)+heap(puffs.map(([x,y,r])=>[x,y,r-1]),[foot[0]+3,foot[1],foot[2]-6,foot[3]-4],top,-depth);
  const middle=puffy([[32,36,14],[55,27,20],[80,37,13]],[8,32,96,21]);
  const small=puffy([[24,26,11],[42,20,14]],[7,22,52,16],'#c4daf0','#eef6fe',4);
  const near=puffy([[66,48,23],[100,34,29],[136,52,19]],[34,44,132,34],'#b3cdea','#dcebfa')
   +puffy([[40,70,17],[66,60,24],[98,72,18],[122,76,13]],[14,66,126,30],'#cbdef2','#fbfdff',7)
   +oval(60,49,12,5,'#fff',.9)+oval(96,24,13,5,'#fff',.8);
  const balloon=oval(20,19,17,18,'#ef7fb0')+`<path d="M20 1C9 8 9 30 17 38h6C31 30 31 8 20 1Z" fill="#fff2dc"/><path d="M20 1c-4 8-4 29-1 37h2c3-8 3-29-1-37Z" fill="#f6b9cf"/><path d="M8 30 17 38h6l9-8c-5 5-19 5-24 0Z" fill="#c9528a" opacity=".5"/>`+line('M16 38l1 8M24 38l-1 8','#8d7a6a',1.2)+'<rect x="15" y="46" width="10" height="8" rx="2.5" fill="#b98552"/>';
  const bird=(x,y,k=1)=>line(`M${x} ${y}q${4*k} ${-5*k} ${8*k} 0q${4*k} ${-5*k} ${8*k} 0`,'#5f7ea6',1.5,.75);
  const hills=`<path d="M0 958C12 930 24 936 34 958S56 978 70 950S92 928 100 940V1124H0Z" fill="#b7d4da"/><path d="M0 1002C14 976 30 990 44 1006S68 1000 80 982S96 978 100 984V1124H0Z" fill="#d5d9d3"/><path d="M0 1036C18 1018 36 1044 58 1038S86 1016 100 1024V1124H0Z" fill="#e1d6c7"/><path d="M0 1086C24 1070 48 1096 70 1088S92 1074 100 1078V1124H0Z" fill="#ead2b7"/>`;
  const far=(x,y,k)=>oval(x,y-5*k,5*k,6.5*k,'#93bcae');
  // 먼 구름층. 높이와 기운 방향을 달리해, 아래층을 하나씩 지나 올라가는 것처럼 보여요.
  const strata=[[238,'M0 238Q5 212 13 222Q19 196 30 220Q37 212 44 232Q58 246 70 254Q79 232 88 248Q94 236 100 246'],
   [520,'M0 556Q8 536 16 548Q27 548 38 538Q45 506 56 518Q64 486 76 506Q86 494 90 514Q96 508 100 516'],
   [790,'M0 780Q7 752 17 770Q25 742 36 768Q43 760 50 784Q62 800 74 802Q82 782 90 796Q95 788 100 794']]
   .map(([y,edge])=>`<path d="${edge}V${y+112}H0Z" fill="url(#ff-map-strata)"/>`).join('')
   +'<defs><linearGradient id="ff-map-strata" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".7" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>';
  return `<div class="ff-map-landscape ff-map-sky" aria-hidden="true">${base(H,strata+hills)}${[
   at(68,42,30,'left:7%;opacity:.8',small),
   at(68,42,262,'left:21%;opacity:.55',small),
   at(68,42,506,'right:12%;opacity:.7',small),
   at(68,42,842,'left:30%;opacity:.7',small),
   at(112,60,132,'right:-18px',middle),
   at(104,56,330,'left:-30px',middle),
   at(96,52,606,'right:-16px',middle),
   at(112,60,742,'left:5%;opacity:.92',middle),
   at(180,104,166,'left:-80px',near),
   at(180,104,398,'right:-56px',near),
   at(180,104,632,'left:-62px',near),
   at(180,104,846,'right:-72px',near),
   at(40,56,236,'left:9%',balloon),
   at(40,56,566,'right:9%;width:18px;opacity:.6',balloon),
   at(44,24,66,'left:16%',bird(2,16)+bird(24,8,.7)),
   at(44,24,690,'left:26%',bird(4,12,.8)+bird(25,19,.6)),
   at(52,28,962,'left:5%',far(10,24,.9)+far(20,27,1.2)+far(31,25,.8)),
   at(40,24,978,'right:6%',far(12,21,1)+far(24,18,.7)),
   at(80,54,990,'left:-8px',pine(20,38,.8)+tree(40,44,.7)+bush(60,46,.7)),
   at(70,50,982,'right:-6px',tree(22,40,.7)+pine(42,42,.85)),
   at(132,50,918,'left:-34px;opacity:.9',puffy([[34,28,12],[58,22,16],[84,30,11]],[8,26,112,15],'#cfe2f2','#f4f9fe',4)),
  ].join('')}</div>`;
 })();
 return [ground,sky];
})();
const STEP=168,SIGN=96,SIGN_GAP=20;
V.map=()=>{
 const tutorialMap=S.tut!=null,s=selectedStage(),current=cur()?.id;
 const positions=[32,57,70,44];
 const chapters=tutorialMap?[0]:CH.map((_,k)=>k);
 const points=[];let height=0;
 // 아래에서 위로 올라가요: 위에서부터 마지막 장, 장 안에서도 마지막 단계부터 그리고 간판은 장의 맨 아래에 둬요.
 const sections=[...chapters].reverse().map(chapter=>{
  const stages=tutorialMap?[s]:STAGES.filter(stage=>stage.c===chapter);
  const steps=[...stages].reverse().map(stage=>{
   const i=tutorialMap?0:STAGES.indexOf(stage),x=tutorialMap?50:positions[i%positions.length];
   const picked=stage===s,locked=!tutorialMap&&!open(stage.id),score=S.done[stage.id];
   const moon=chapter===2&&i===STAGES.length-1;
   points.push({x,y:height+56});
   height+=STEP;
   const side=x<50?'right':'left';
   const badge=locked?ic(I.lock,13):stage.boss?ic(I.crown,14):tutorialMap?ic(I.adventure,14):stage.id===current?'':i+1;
   const start=picked?`<div class="ff-adventure-start"><b>${esc(stage.t)}</b>${score!=null&&!connectedAccount&&!stage.lesson?starTxt(score):''}${btn(locked?'잠김':score!=null?'다시 하기':'시작','play:'+stage.id,'pri',locked?'disabled':'')}</div>`
    :`<span class="ff-adventure-name">${esc(stage.t)}${score!=null&&!connectedAccount&&!stage.lesson?starTxt(score):''}</span>`;
   return `<div class="ff-adventure-step" data-open="${picked}" data-side="${side}" style="--node-x:${x}%">
    ${picked?`<div class="ff-map-km" aria-hidden="true">${km('point')}</div>`:moon?'<div class="ff-map-decor" aria-hidden="true"><span class="ff-map-moon"></span></div>':''}
    <button type="button" class="ff-adventure-node" data-a="node:${stage.id}" data-state="${locked?'locked':score!=null?'done':'open'}" aria-pressed="${picked}" aria-label="${esc(stage.t)}${locked?', 잠김':''}" ${tutorialMap?'disabled':''}>
     ${mapArt(stage.boss?stage.hold[0][1]:stage.s??'it',stage.boss?3:2,stage.boss?82:74)}
     ${badge?`<span class="ff-node-badge">${badge}</span>`:''}
    </button>${start}</div>`;
  }).join('');
  let sign='';
  if(!tutorialMap){
   const cleared=stages.filter(stage=>S.done[stage.id]!=null).length;
   sign=`<header class="ff-chapter-sign"><span>${chapter+1}장</span><div><h2>${esc(CH[chapter][0])}</h2><small>마을 ${cleared}/${stages.length}</small></div></header>`;
   // 우주 장의 연결선은 안내판 뒤에서 끝나고, 아래 장의 첫 마을에서 다시 시작해요.
   if(chapter===2)points.at(-1).roadEnd=height+SIGN_GAP+36;
   height+=SIGN+SIGN_GAP;
  }
  // 연습 지도는 단계가 하나뿐이라 둘레에 풍경을 따로 놓아요.
  const scene=tutorialMap?`<div class="ff-map-scene" aria-hidden="true">${[MAP_TREE,MAP_FLOWERS,MAP_POND,MAP_FLOWERS,MAP_TREE,MAP_TREE].map(item=>`<span>${item}</span>`).join('')}</div>`:MAP_LANDSCAPES[chapter]??'';
  const stars=chapter===2?`<div class="ff-map-stars" aria-hidden="true">${'<i></i>'.repeat(6)}</div>`:'';
  return `<section class="ff-chapter" data-chapter="${chapter}" aria-label="${chapter+1}장 ${esc(CH[chapter][0])}">${scene}${stars}${steps}${sign}</section>`;
 }).join('');
 // 간판 자리만큼 비는 구간도 길이 이어지도록 각 점의 높이를 그대로 이어요.
 const road=points.map(({x,y},i)=>{
  if(!i)return `M${x},${y}`;
  const prev=points[i-1];
  if(prev.roadEnd!=null)return `V${prev.roadEnd} M${x},${y}`;
  const mid=(prev.y+y)/2;
  return `C${prev.x},${mid} ${x},${mid} ${x},${y}`;
 }).join(' ');
 return `<div class="ff-stage lrn ff-adventure-map${tutorialMap?' ff-adventure-map--practice':''}">
  <button type="button" class="ff-hud-btn" data-a="go:home" aria-label="내 마을로">${ic(I.back,20)}</button>
  <div class="ff-adventure-scroll" role="region" aria-label="모험 지도, 아래에서 위로 올라가요">
   <div class="ff-adventure-path" style="--step-height:${STEP}px;--chapter-sign-gap:${SIGN_GAP}px">${sections}
    ${tutorialMap?'':`<svg class="ff-map-road" viewBox="0 0 100 ${height}" style="height:${height}px" preserveAspectRatio="none" aria-hidden="true"><path d="${road}"/><path d="${road}"/><path d="${road}"/></svg>`}
   </div>
  </div>
 </div>`;
};
const stageMix=s=>s.hold??s.holdings.map(h=>[h.name,h.sector,100*h.value/s.holdings.reduce((a,row)=>a+row.value,0)]);
// ── 모험 한 판: 마을 하나에서 카드를 마음껏 써 보고, 가장 센 피해로 별을 받는다
const starCutoffs=s=>s.tt??[10,15,20];
const stars=(s,d)=>starCutoffs(s).filter(v=>d>=v-1e-9).length;
const best=()=>Object.entries(ses.used).sort((a,b)=>b[1]-a[1])[0]||[null,0];
// 결과 별: 둥근 모서리의 두꺼운 별. 받은 별은 왼쪽에서 하나씩 굴러 들어와요(동작 줄이기 설정이면 바로 보여요).
const STAR='<svg viewBox="0 0 48 48" aria-hidden="true"><path class="st-b" d="M24.0 7.0L29.1 19.0L42.1 20.1L32.2 28.7L35.2 41.4L24.0 34.6L12.8 41.4L15.8 28.7L5.9 20.1L18.9 19.0Z"/><path class="st-f" d="M24.0 7.0L29.1 19.0L42.1 20.1L32.2 28.7L35.2 41.4L24.0 34.6L12.8 41.4L15.8 28.7L5.9 20.1L18.9 19.0Z"/><path class="st-s" d="M15.5 21.5c2.6-.6 4.4-2.4 5.6-5.2"/></svg>';
const starRow=(n,still)=>`<div class="star-line"><div class="stars${still?' still':''}" role="img" aria-label="별 3개 중 ${n}개">${[0,1,2].map(i=>`<i style="--n:${i}" class="${i<n?'f':''}">${STAR}</i>`).join('')}</div></div>`;
const bubble=(p,t)=>`<div class="say">${km(p)}<p>${t}</p></div>`;
// ── 모험(실제 계정): 서버 마을(GET /quests)에 손패 세 장을 한 번 제출해요(POST /quests/{code}/attack). 별·보상·기록은 서버 값만 써요.
let quests=null,questPending=false,recenterMap=false;
const questId=quest=>+quest.code.replace('stage_','');
function applyQuests(rows){
 quests=rows;
 S.done=Object.fromEntries(rows.filter(quest=>quest.cleared).map(quest=>[questId(quest),2]));
 save();
 subqSync({delay:50});
}
function refreshQuests(){
 const first=!quests,finishWaiting=first?waitOnScreen('모험 기록을 불러오는 중이에요'):null;
 getQuests().then(rows=>{applyQuests(rows);if(R.s==='map'){recenterMap=first;draw()}},()=>{if(R.s==='map')toast('모험 기록을 불러오지 못했어요')})
  .finally(()=>finishWaiting?.());
}
function startQuest(id){
 if(questPending)return;
 questPending=true;
 const s=STAGES.find(x=>x.id==id),route=R,selection=R.m,active=()=>R===route&&R.m===selection;
 const finishWaiting=waitOnScreen('모험 마을을 불러오는 중이에요',active);
 const code='stage_'+s.id,quiz=Boolean(s.lesson);
 // 1~8단계는 서버가 준 카드 네 장으로 한 장씩 써 보는 퀴즈 마을, 9~15단계는 손패 세 장으로 공격하는 전투 마을이에요.
 Promise.all([getQuests(),quiz?[]:getHand(),loadCards()]).then(([rows,dealt])=>{
  applyQuests(rows);
  if(!active())return;
  const quest=rows.find(row=>row.code===code);
  if(!quest){toast('지금은 이 마을에 갈 수 없어요');return}
  if(quest.mode==='quiz'&&s.lesson){
   const cards=(quest.cards??[]).filter(previewCard);
   if(cards.length<4){toast('지금은 이 마을에 갈 수 없어요');return}
   const turn=(s.id*3+lessonRun++)%4,hand=[...cards.slice(turn),...cards.slice(0,turn)];
   ses={s,qz:quest,cards:hand,line:s.tip,sel:null,card:null,phase:'pick',used:{},results:{},holdings:learningHoldings(s),id:++battleSession,attempt:0};
   nav({s:'ses'});
   return;
  }
  const cards=dealt.map(c=>c.code).filter(previewCard);
  if(cards.length<RAID_CARDS){toast('지금은 이 마을에 갈 수 없어요');return}
  const sectors=new Map(s.hold.map(([name,sector])=>[name,sector]));
  // 서버 비중은 0~1이라, 건물 크기는 체험 마을과 같은 크기가 되게 맞춰요.
  const holdings=quest.holdings.map(h=>({id:h.symbol,name:h.name,sector:sectors.get(h.name)??'industrial',value:h.weight*1e7}));
  const positions=quest.holdings.map(({symbol,name,weight})=>({symbol,name,weight}));
  ses={s,quest,holdings,positions,cards,phase:'pick',sel:null,used:{},picked:[],plays:[],id:++battleSession};
  nav({s:'ses'});
 },()=>{if(active())toast('모험 마을을 불러오지 못했어요')}).finally(()=>{questPending=false;finishWaiting()});
}
function startSes(id,resuming=false){
 if(connectedAccount&&id!=='p')return startQuest(id);
 const s=id==='p'?PRACTICE:STAGES.find(x=>x.id==id);
 const rest=CK.filter(c=>c!==s.best),seed=s.id==='p'?3:s.id;let cards=[s.best];if(s.id==='p')cards=['chip','oil','rate','virus','china','ad'];else if(s.lesson){const L=s.lesson;cards=[...L.wrong];cards.splice((s.id*3+lessonRun++)%4,0,L.right)}else{for(let i=0;cards.length<6;i++){const c=rest[(seed*3+i)%rest.length];cards.push(c)}const at=seed%6;[cards[0],cards[at]]=[cards[at],cards[0]]}
 let line=s.tip;if(s.id!=='p'&&!S.ch.includes(s.c)){S.ch.push(s.c);line=CH[s.c][1]}
 ses={s,cards,line,sel:null,card:null,phase:'pick',used:{},results:{},holdings:learningHoldings(s),id:++battleSession,attempt:0};
 if(resuming)R={s:'ses'};
 else nav({s:'ses'});
}
// 모험 상단의 후퇴 버튼은 진행 상황에 따라 지도로 바로 가거나 확인창을 띄워요.
function adventureTop(z,fresh=true,finish=false,alwaysQuit=false){
 const ph=z.phase,back=ph==='pick'||ph==='processing'?btn('후퇴하기',fresh&&!alwaysQuit?'go:map':'quit','flat raid-return'):'';
 const tools=ph==='pick'&&finish&&S.tut==null?btn('끝내기','finish','flat ff-adv-finish'):'';
 return raidTop(z,{title:z.s.t,icon:`<span class="ff-hud-emblem" aria-hidden="true">${ic(I.adventure,18)}</span>`,retreat:tools?`<div class="ff-adv-tools">${back}${tools}</div>`:back,mode:'adventure',badge:'모험'});
}
function questScreen(){
 const z=ses,s=z.s,ph=z.phase;
 street=z.street??=districtStreet({holdings:z.holdings,cash:0,layout:'battle'});
 const free=ph==='end'||ph==='pick'&&!z.picked.length;
 const head=adventureTop(z,free);
 let over='';
 if(ph==='pick'||ph==='reveal')over=cardPicker(z,'use');
 if(ph==='explain'){const play=z.plays.at(-1);over=`<section class="ff-popsheet raid-result learn-explain" role="dialog" aria-label="카드 해설"><p class="ctr mut learn-step">방금 쓴 카드 · 써 본 카드 ${z.picked.length}/${RAID_CARDS}</p>${playsList([play],{holdings:z.holdings,open:-2,change:false})}<div class="row2 one">${btn('다음 카드 고르기','explainNext')}</div></section>`}
 if(z.waitingForResult)over='<p class="ff-raid-pending" role="status">공격 결과를 확인하고 있어요</p>';
 if(ph==='end'){const r=z.result,k=r.success;
  const money=r.reward>0?`보상 <b>+${won(r.reward)}</b>`:k?'이미 보상받은 마을이에요':'받은 보상이 없어요';
  over=`<section class="ff-popsheet raid-result learn-end" role="dialog" aria-label="모험 결과">${k?'<h3 class="popt ctr">승리!</h3>':'<h3 class="popt ctr">아쉬워요</h3>'}<p class="ctr mut">${money}</p>${playsList(r.cards,{seen:z.seen,holdings:z.holdings,open:-2,change:false,stars:false})}<div class="row2">${btn('다시 하기','restartStage','flat')}${btn('모험으로','claim')}</div>${note}</section>`;
  z.seen=true}
 const quit=R.quit&&ph!=='end'?pop(`<h3 class="popt">그만할까요?</h3><span class="mut">${z.submitting?'세 번째 카드까지 보냈어요. 결과는 서버에 기록돼요':'세 장을 다 내기 전에는 기록되지 않아요'}</span><div class="row2">${btn('나가기','go:map','flat')}${btn('계속하기','close')}</div>`):'';
 return {header:head,street:street.markup,overlay:over,dialog:quit,phase:ph,mode:'adventure'};
}
// 튜토리얼 연습 결과: 전투 결과와 같은 창이에요. 마을이 시장 평균보다 더 내리면 그 카드로 별 하나를 받아요.
function tutorialResult(z,play,reward,button){
 const k=(play.star??(play.market!=null&&play.change<play.market))?1:0;
 const html=`<section class="ff-popsheet raid-result learn-end" role="dialog" aria-label="연습 공격 결과">${starRow(k,z.seen)}${k?'<h3 class="popt ctr">승리!</h3>':''}<p class="ctr mut">보상 <b>+${won(reward)}</b></p>${playsList([play],{seen:z.seen,holdings:z.holdings,open:0})}<div class="row2 one">${button}</div>${note}</section>`;
 z.seen=true;
 return html;
}
// 체험 모험의 카드 한 장을 결과 목록 모양으로 바꿔요.
function practicePlayRow(z,card){
 const result=z.results[card];
 return {card,change:result.villageReturnPercent,market:kospi(card),
  rows:z.holdings.map((h,i)=>{const change=result.buildings[i]?.returnPercent??0;return {name:h.name,change,reason:reason(card,h.sector,change)}})};
}
V.ses=()=>{if(ses.server)return livePractice();if(ses.quest)return questScreen();const z=ses,s=z.s,ph=z.phase,n=stars(s,best()[1]),tried=Object.keys(z.used).length,hasMore=tried<z.cards.length;
 const head=S.tut==null?adventureTop(z,ph==='pick'&&!tried,lessonOf(z)?0:tried,true):hud(s.t,{back:'go:map',backLabel:'모험 지도로',mode:'adventure'})+sectorChips(s.hold);
 if(!z.street){
  const done=new Map(z.result?.buildings.map(b=>[b.id,b]));
  z.street=districtStreet({holdings:z.holdings.map(h=>({...h,change:done.get(h.id)?.returnPercent,weak:done.get(h.id)?.weakPercent})),cash:0,layout:'battle'});
 }
 street=z.street;
 let over='';
 if(ph==='pick')over=hand(z.cards,z.sel,'use',z.used,learnHint(z));
 if(lessonOf(z)&&(ph==='wrong'||ph==='end'))over=lessonPop(z);
 else if(S.tut!=null&&(ph==='show'||ph==='end'))over=tutorialResult(z,practicePlayRow(z,z.card),1e7,ph==='show'?btn('끝내기','finish'):btn('보상 받기','prac'));
 else if(ph==='end'){const first=S.done[s.id]==null,k=n,plays=Object.keys(z.results).map(card=>practicePlayRow(z,card));
  const more=hasMore?btn('다른 카드','again','flat'):'';
  const foot=s.id==='p'?btn('보상 받기','prac'):k?more+btn(first?'보상 받기':'모험으로','claim'):(hasMore?btn('다시 하기','again','flat'):btn('다시 하기','restartStage','flat'))+btn('모험으로','claim');
  over=`<section class="ff-popsheet raid-result learn-end" role="dialog" aria-label="모험 결과">${starRow(k,z.seen)}${k?'<h3 class="popt ctr">승리!</h3>':''}<p class="ctr mut">${k?`보상 <b>${first?won(s.id==='p'?1e7:REWARD):'처음 한 번만'}</b>`:'받은 보상이 없어요'}</p>${playsList(plays,{seen:z.seen,holdings:z.holdings,open:-2,change:false})}<div class="row2">${foot}</div>${note}</section>`;z.seen=true}
 const quit=R.quit?pop(`<h3 class="popt">그만할까요?</h3><span class="mut">${lessonOf(z)?'이 마을에서 나가요':'이번 판의 별이 사라져요'}</span><div class="row2">${btn('나가기','go:map','flat')}${btn('계속하기','close')}</div>`):'';
 return {header:head,street:street.markup,overlay:over,dialog:quit,phase:ph,mode:'adventure'};
};
function startLivePractice(){
 if(!tutorialCards.length){
  tutorialError='연습 카드를 불러오지 못했어요. 서버 단계를 다시 확인해 주세요.';
  draw();return;
 }
 ses={server:true,s:tutorialVillage,holdings:tutorialVillage.holdings,cards:tutorialCards.map(card=>card.code).filter(previewCard),phase:'pick',sel:null,used:{},id:++battleSession};
 nav({s:'ses'});
}
function livePractice(){
 const z=ses;
 z.street??=districtStreet({holdings:z.holdings,cash:0,layout:'battle'});
 street=z.street;
 const card=tutorialCards.find(item=>item.code===z.sel);
 const head=hud(z.s.t,{back:'go:map',backLabel:'모험 지도로',mode:'adventure'})+sectorChips(stageMix(z.s));
 let overlay='';
 if(z.phase==='pick'){
  const hint=card?esc(card.summary):'카드를 한 장 골라 연습 마을에 사용해 보세요.';
  overlay=`<div class="ff-practice-hint">${hint}</div>`+hand(z.cards,z.sel,'tutorialUse',z.used);
 }
 if(z.phase==='processing')overlay=villageLoading('연습 공격 결과를 불러오는 중이에요');
 if(z.phase==='show'){
  const {result,reward}=z.result;
  const market=tutorialCards.find(item=>item.code===result.card_code)?.context?.kospi_change_pct;
  overlay=tutorialResult(z,serverPlay(result.card_code,result,market),Number(reward),btn('끝내기','finish'));
 }
 if(z.phase==='end')overlay=pop(`${bubble('cheer','연습 보상을 받았어요. 마을로 돌아가 연습 건물을 팔아 봐요.')}${btn('내 마을로','prac')}`,'prac');
 return {header:head,street:street.markup,overlay,dialog:'',phase:z.phase,mode:'adventure'};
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
  const prep=mountedStreet?.prepareDamage(damage);   // 연출이 건물에 닿을 때마다 그 건물부터 무너져요(onHit)
  const mine=fx=playAttack({stage:()=>$('.ff-stage.ses'),card:code,key:serverCardKey(code),type:info?.category,name:info?.name||result.result.card_name,targets:damage.map(d=>({id:d.id,loss:-d.returnPercent})),onHit:(id,color)=>prep?.then(r=>r?.hit?.(id,color))});
  const [reveal]=await Promise.all([prep,mine.done]);
  reveal?.();
  if(fx===mine)mine.aftermath();
  run.result=result;
  run.phase='show';
  S.tut=10;
 });
}
// ── 전투: 구름이 지나가면 상대 마을에 도착해요. 공격하거나 다른 마을로 넘어가요.
// 실제 계정은 서버의 다른 플레이어 마을, 체험 모드는 예시 마을이에요.
const RAID_CARDS=3;
const RAID_NAMES=['구름 마을 21','단풍 마을 63','호수 마을 05','새벽 마을 48','달빛 마을 77','초록 마을 19','파도 마을 92','솔숲 마을 30'];
const shuffle=a=>{const b=[...a];for(let i=b.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[b[i],b[j]]=[b[j],b[i]]}return b};
// 튜토리얼 연습 전투(2026-12-11): 실제 전투와 같은 화면에서 가상의 연습 마을을 카드 3장으로 공격해요.
// 업종이 셋뿐이고 손패 6장 중 3장이 그 업종에 크게 닿는 카드라, 처음 해도 별을 받기 쉬워요.
// 피해·시장 평균은 교육용 영향표로 계산하고, 보상(10만 원)만 서버 튜토리얼 공격으로 받아요.
const TUTORIAL_RAID={id:'tutorial',t:'연습 마을',hold:[['반짝반도체','it',50],['씽씽자동차','mobility',25],['든든은행','finance',25]]};
const TUTORIAL_HAND=['memory_winter_2024','hlb_trial_2019','us_232_autos_2018','oil_recession_2022','ex_dividend_2021','china_commodity_crackdown_2021'];
const TUTORIAL_REWARD=100000;
noteGroup('반짝반도체','반도체 및 디스플레이');noteGroup('씽씽자동차','자동차 및 부품');noteGroup('든든은행','금융');
function tutorialRaid(){
 return {s:{...TUTORIAL_RAID},holdings:learningHoldings(TUTORIAL_RAID),cards:TUTORIAL_HAND.filter(previewCard),phase:'scout',sel:null,tutorial:true};
}
// 카드 한 장: 마을 변화(비중 가중)와 그 카드의 시장 평균. 마을이 평균보다 더 떨어지면 별이에요.
function tutorialPlay(z,card){
 const rows=z.holdings.map(h=>{const change=impact(card,h.name,h.sector);return {name:h.name,change,reason:reason(card,h.sector,change)}});
 const change=total(card,z.s.hold),market=kospi(card);
 return {card,change,market,star:change<market,rows,hit:new Map(z.holdings.map((h,i)=>[h.id,rows[i].change]))};
}
function tutorialRaidResult(z){
 const steps=stack(z.holdings,z.plays);
 return {source:'tutorial',targetId:String(z.s.id),villageReturnPercent:Math.max(-100,z.plays.reduce((sum,play)=>sum+play.change,0)),
  buildings:steps.at(-1).buildings,steps,cards:z.plays.map(({card,change,market,star,rows})=>({card,change,market,star,rows})),
  stars:z.plays.filter(play=>play.star).length,reward:TUTORIAL_REWARD};
}
function newRaid(){
 const t=shuffle(RAID_NAMES.filter(n=>n!==raid?.s.t))[0],picks=shuffle(BASE.filter(c=>c!=='gk')).slice(0,3+Math.floor(Math.random()*4));
 const weights=r100(picks.map(()=>1+Math.random()*3)),s={id:'raid'+(++battleSession),t,hold:picks.map((c,i)=>[STOCKS[c][0],STOCKS[c][1],weights[i]])};
 const cards=shuffle(connectedAccount?serverCards.map(c=>c.code):CK).slice(0,8);
 return {s,holdings:learningHoldings(s),cards,phase:'scout',sel:null};
}
function villageFromServer(village){
 for(const h of village.holdings)noteGroup(h.name,h.group_name);
 const holdings=village.holdings.filter(h=>!isEtf(h)).map(h=>({id:h.symbol,name:h.name,sector:SECODE[h.sector_code]||'industrial',value:Number(h.current_value??h.market_value)})).filter(h=>h.value>0);
 if(!holdings.length)return null;
 const weights=r100(holdings.map(h=>h.value));
 const s={id:'raid'+(++battleSession),t:village.owner_id,hold:holdings.map((h,i)=>[h.name,h.sector,weights[i]])};
 // 카드 영향 계산은 서버 공격과 같은 저장 평가액 비중을 써요.
 const positions=village.holdings.filter(h=>!isEtf(h)).map(h=>({symbol:h.symbol,name:h.name,weight:Number(h.market_value),asset_group:h.asset_group??undefined})).filter(h=>h.weight>0);
 return {s,owner:village.owner_id,holdings,positions};
}
function demoFriendVillage(name){
 const s={...PRACTICE,id:'friend'+(++battleSession),t:name,hold:[['현대차','mobility',40],['삼성전자','it',35],['KB금융','finance',25]]};
 return {s,holdings:learningHoldings(s)};
}
async function serverRaid(name){
 if(!name){
  const matches=await getVillages();
  name=(matches.find(v=>v.owner_id!==raid?.owner)??matches[0])?.owner_id;
  if(!name)return null;
 }
 const [village,hand]=await Promise.all([getVillage(name),getHand(name)]);
 const target=villageFromServer(village);
 if(!target)return null;
 return {...target,cards:hand.map(c=>c.code).filter(previewCard),phase:'scout',sel:null};
}
function leaveRaid(z){
 if(!z?.reservation||z.submitting)return;
 const token=z.reservation;delete z.reservation;
 void releaseRaid(z.owner,token).catch(()=>{});
}
addEventListener('pagehide',()=>leaveRaid(raid));
// 전투 결과 창은 손잡이를 끌어 내려 마을을 볼 수 있어요(2026-12-10). 내려간 창은 누르거나 끌어 올리면 다시 열려요.
let sheetDragged=false;
function setSheetPeek(peek){
 raid.sheetPeek=peek;
 const sheet=$('.raid-result.has-grip'),grip=sheet?.querySelector('.sheet-grip');
 if(!sheet)return;
 sheet.classList.toggle('is-peek',peek);
 if(peek)sheet.scrollTop=0;
 grip.setAttribute('aria-expanded',String(!peek));
 grip.setAttribute('aria-label',peek?'결과 창 올리기':'결과 창 내려서 마을 보기');
}
addEventListener('pointerdown',e=>{
 const sheet=e.target.closest?.('.raid-result.has-grip');
 if(!sheet||!raid||e.button>0)return;
 const peek=sheet.classList.contains('is-peek');
 if(!peek&&!e.target.closest('.sheet-grip'))return;
 const y0=e.clientY,base=peek?sheet.offsetHeight-SHEET_PEEK:0;
 let dy=0;
 const move=ev=>{dy=ev.clientY-y0;if(Math.abs(dy)>6){sheet.style.transition='none';sheet.style.transform=`translateY(${Math.max(0,base+dy)}px)`}};
 const up=()=>{
  removeEventListener('pointermove',move);removeEventListener('pointerup',up);removeEventListener('pointercancel',up);
  sheet.style.transition='';sheet.style.transform='';
  const moved=Math.abs(dy)>6;
  if(moved||peek){sheetDragged=true;setTimeout(()=>{sheetDragged=false},0)}   // 여기서 처리했으면 뒤따르는 클릭(손잡이 누름)은 건너뛰어요
  if(peek)setSheetPeek(moved&&dy>-40);   // 내려간 창: 누르거나 위로 끌면 열려요
  else if(moved)setSheetPeek(dy>70);
 };
 addEventListener('pointermove',move);addEventListener('pointerup',up);addEventListener('pointercancel',up);
});
const SHEET_PEEK=92;   // 내려간 결과 창이 남기는 높이(px): 손잡이와 별이 보여요
addEventListener('pageshow',event=>{
 if(!event.persisted||R.s!=='battle'||!raid?.owner||raid.duel||raid.phase==='end'||raid.reservation||raid.submitting)return;
 raid={...raid,phase:'scout',picked:[],plays:[],sel:null,launching:false,waitingForResult:false};
 mountedStreet?.resetDamage();draw();
});
let destinationSource;
async function loadDestination(title,request){
 const source=R;
 if(destinationSource===source)return;
 destinationSource=source;
 const finishWaiting=waitOnScreen(title);
 try{
  const destination=await request();
  if(R===source)nav(destination);
 }finally{
  if(destinationSource===source)destinationSource=undefined;
  finishWaiting();
 }
}
function visitFriend(name){
 if(!connectedAccount)return nav({s:'visit',name,village:demoFriendVillage(name)});
 return loadDestination('마을을 불러오는 중이에요',async()=>{
  const destination={s:'visit',name,village:null};
  try{destination.village=villageFromServer(await getVillage(name))}
  catch(error){if(error.status!==404)destination.error='마을을 불러오지 못했어요.'}
  return destination;
 });
}
V.visit=()=>{
 const village=R.village;
 const back=hud(esc(R.name),{back:'go:friends',backLabel:'친구 목록으로',mode:'visit'});
 if(!village)return `<div class="ff-stage ff-friend-visit">${back}<p class="ff-visit-message" role="status">${R.error??'아직 건물이 없어요'}</p></div>`;
 return `<div class="ff-stage ff-friend-visit">${back}${sectorChips(village.s.hold)}
  <div class="ff-village">${streetMarkup({holdings:village.holdings,cash:0,layout:'battle'})}</div>
  <div class="raid-actions">${btn('전투','fightFriend:'+esc(R.name))}</div></div>`;
};
// 흰 구름 두 번: 먼저 쓸고 들어와 화면을 덮고, 상대 마을을 다 그리면 마저 지나가며 보여 줘요.
// popover라서 친구 창 같은 모달 위에도 덮여요.
function raidWipe(){
 const phone=$('.ff-phone'),wipe=document.createElement('div');
 wipe.className='raid-wipe';wipe.popover='manual';wipe.setAttribute('role','status');wipe.setAttribute('aria-label','상대 마을로 이동하고 있어요');wipe.innerHTML='<i></i><span aria-hidden="true">상대 마을로 가는 중이에요</span>';
 if(document.documentElement.dataset.webview==null){
  const box=phone.getBoundingClientRect();
  Object.assign(wipe.style,{left:box.left+'px',top:box.top+'px',width:box.width+'px',height:box.height+'px',borderRadius:parseFloat(getComputedStyle(phone).borderRadius)*box.width/phone.offsetWidth+'px'});
 }
 document.body.append(wipe);
 wipe.showPopover?.();
 const still=matchMedia('(prefers-reduced-motion: reduce)').matches,cloud=wipe.firstChild;
 const move=(from,to,duration,easing)=>cloud.animate(still?[{opacity:from?0:1,transform:'none'},{opacity:to?0:1,transform:'none'}]
  :[{transform:`translateX(${from}%)`},{transform:`translateX(${to}%)`}],{duration,easing,fill:'forwards'}).finished.catch(()=>{});
 return {cover:()=>move(130,0,340,'cubic-bezier(.5,0,.8,.6)'),leave:()=>{wipe.lastChild.remove();return move(0,-130,420,'cubic-bezier(.2,.6,.3,1)').then(()=>wipe.remove())}};
}
async function travel(friend,revenge=false){
 if(traveling)return;
 leaveRaid(raid);
 traveling=true;
 const wipe=raidWipe(),covered=wipe.cover();
 let error='';
 try{
  const next=S.tut!=null&&!friend?tutorialRaid():connectedAccount?(await Promise.all([serverRaid(friend),loadCards()]))[0]
   :friend?{...demoFriendVillage(friend),cards:shuffle(CK).slice(0,8),phase:'scout',sel:null}:newRaid();
  await covered;
  if(!next){error=friend?'아직 건물이 없어요':'지금은 공격할 마을이 없어요';return}
  if(!next.cards.length){error='사용할 카드가 없어요';return}
  leaveRaid(raid);
  raid={...next,friend,revenge,picked:[],plays:[]};toastMsg='';R={s:'battle'};save();draw();
  await mountedStreet?.ready;
 }catch(err){
  error=friend&&err?.status===404?'아직 건물이 없어요':'상대 마을을 불러오지 못했어요';
 }finally{
  await covered;
  await wipe.leave();
  traveling=false;
  if(error&&R.s==='friends'){friendsError=error;draw()}
  else if(error)toast(error);
  else $('[data-a="raidStart"]')?.focus({preventScroll:true});
 }
}
// ── 1대1 대전(FRONTEND_GUIDE 13-1): 요청한 사람이 선공이에요. 공격할 차례면 상대 마을에서 카드 8장 중 3장을 내고,
// 상대 차례면 내 마을을 띄워 두고 GET /duels/{id}를 불러 상대 공격이 오면 같은 연출로 보여 줘요.
const DUEL_POLL=1000;   // 웹소켓이 안 될 때 상대 공격이 늦게 뜨지 않게 자주 봐요
async function changeDuel(action,arg){
 if(!connectedAccount||friendsBusy||!arg)return;
 if(action==='request'&&arg===nickname){friendsError='내 닉네임에는 요청을 보낼 수 없어요.';draw();return}
 const route=R;
 friendsBusy=true;friendsError='';draw();
 const finishWaiting=waitOnScreen('대전 정보를 처리하고 있어요');
 let open,sent;
 try{
  if(action==='request'){await requestDuel(arg);sent=arg}
  else if(action==='accept')open=(await acceptDuel(arg)).id;
  else await dropDuel(arg);
 }catch(error){
  friendsError=action==='request'?(error.status===404?'그 닉네임을 찾지 못했거나 마을에 건물이 없어요.'
   :error.status===409?(/Build a village/.test(error.message)?'내 마을에 건물을 먼저 지어 주세요.':'이미 대전을 요청했거나 대전 중인 상대예요.')
   :error.status===422?'닉네임을 확인해 주세요.':'대전을 요청하지 못했어요. 다시 시도해 주세요.')
   :[404,409].includes(error.status)?'이미 취소됐거나 시작한 대전이에요.':'대전 요청을 처리하지 못했어요. 다시 시도해 주세요.';
 }finally{
  finishWaiting();
  duels=await getDuels().catch(()=>duels);
  friendsBusy=false;
  if(friendsError&&R.s!=='friends'){toast(friendsError);friendsError=''}
  else if(sent)toast(`${esc(sent)}님에게 대전을 요청했어요`);
  else if(R===route||R.s==='friends')draw();
 }
 if(open)openDuel(open);
}
const duelOther=d=>d.challenger===nickname?d.opponent:d.challenger;
const duelIcon=(d,name)=>name===d.challenger?d.challenger_icon:d.opponent_icon;
async function duelVillage(z,owner){
 if(!z.villages[owner]){
  const village=villageFromServer(await getVillage(owner));
  if(!village)throw new ApiError(404,'');
  z.villages[owner]=village;
 }
}
// 대전 공격 하나(카드 한 장)를 stack()이 쓰는 모양으로 바꿔요.
const duelPlayOf=attack=>[...attack.card_results].sort((a,b)=>a.play_order-b.play_order).map(result=>({card:result.card_code,market:result.market_return_pct==null?undefined:Number(result.market_return_pct)*100,hit:new Map(result.impact_details.map(row=>[row.symbol,row.impact_pct*100]))}));
// owner 마을이 이번 판 앞쪽 upto개 공격까지 받은 카드들이에요.
const duelPlaysOn=(d,owner,upto=d.attacks.length)=>d.attacks.slice(0,upto).filter(a=>a.attacker_id!==owner).flatMap(duelPlayOf);
// 받은 피해를 미리 칠한 마을 그림이에요.
function damagedStreet(village,plays,layout){
 const last=plays.length?stack(village.holdings,plays).at(-1):null;
 const done=new Map(last?.buildings.map(b=>[b.id,b]));
 return districtStreet({holdings:village.holdings.map(h=>({...h,change:done.get(h.id)?.returnPercent,weak:done.get(h.id)?.weakPercent})),cash:0,layout});
}
// 공격받는 마을은 메인 화면에, 공격하는 사람의 마을은 왼쪽 아래 작은 창에 둬요(영상 통화의 내 얼굴처럼).
// 앞쪽 upto개 공격까지의 피해로 그리고, 같은 모습이면 다시 그리지 않아요. 바뀌면 장면 id를 새로 받아 두 마을이 자리를 바꿔요.
function showDuelVillage(z,owner,upto=z.duel.attacks.length){
 const d=z.duel,key=`${d.round}:${owner}:${upto}`;
 if(z.view===key&&z.street)return;
 const village=z.villages[owner],plays=duelPlaysOn(d,owner,upto);
 const swapped=Boolean(z.owner)&&z.owner!==owner;
 Object.assign(z,village,{s:{...village.s,id:'duel'+(++battleSession)},street:damagedStreet(village,plays,'battle'),picked:[],plays,sel:null,portfolio:false,view:key,swapped});
 const attacker=owner===nickname?duelOther(d):nickname,other=z.villages[attacker];
 z.pip=other?{owner:attacker,street:damagedStreet(other,duelPlaysOn(d,attacker,upto),'scout')}:null;
}
// 지금 대전 상태에 맞는 마을·단계로 맞춰요. 끝났으면 결과 팝업에서 두 사람 공격의 마을을 함께 써요.
async function duelStage(z){
 const d=z.duel,other=duelOther(d);
 await Promise.all([nickname,other].map(name=>duelVillage(z,name).catch(()=>{})));
 if(d.status==='tied'||d.status==='done'){
  if(!z.s){
   const shown=[other,nickname].find(name=>z.villages[name]);
   if(!shown)throw new ApiError(404,'');
   showDuelVillage(z,shown);
  }
  z.phase='end';z.tab??=0;z.confirmForfeit=false;
  return;
 }
 const target=d.status==='playing'&&d.turn!==nickname?nickname:other;
 if(!z.villages[target])throw new ApiError(404,'');
 if(z.phase==='end')z.view=null;
 showDuelVillage(z,target);
 z.phase=d.status==='pending'?'wait':d.turn===nickname?'pick':'watch';
 if(z.phase==='pick'){
  // 이번 판에 낸 카드는 손패 뒤로 보내고 사용 횟수에서 빼요.
  const used=d.attacks.filter(a=>a.attacker_id===nickname).flatMap(a=>a.card_results.map(r=>r.card_code));
  z.cards=[...d.my_cards.map(c=>c.code),...used].filter(previewCard);
  z.picked=used;
 }
}
async function openDuel(id){
 if(traveling)return;
 traveling=true;
 const wipe=raidWipe(),covered=wipe.cover();
 let error='';
 try{
  const [d]=await Promise.all([getDuel(id),loadCards()]);
  const z={duel:d,villages:{},round:d.round,seen:d.attacks.length,picked:[],plays:[],sel:null};
  await duelStage(z);
  z.swapped=false;
  await covered;
  leaveRaid(raid);
  raid=z;toastMsg='';R={s:'battle'};save();draw();
  await mountedStreet?.ready;
 }catch(err){
  error=err?.status===404?'상대 마을에 건물이 없어서 대전을 열 수 없어요':'대전을 불러오지 못했어요';
 }finally{
  await covered;
  await wipe.leave();
  traveling=false;
  if(error&&R.s==='friends'){friendsError=error;draw()}
  else if(error)toast(error);
 }
}
// 상대 카드 한 장의 피해를 지금 메인 화면(내 마을)에 보여 줘요. step은 그 장까지 쌓인 피해예요.
async function animateDuelStep(z,step){
 await mountedStreet?.ready;
 const mount=mountedStreet;
 if(raid!==z||R.s!=='battle'||!mount)return;
 stopFx();
 const info=serverCards?.find(c=>c.code===step.card);
 const prep=mount.prepareDamage(step.buildings);
 const run=fx=playAttack({stage:()=>$('.ff-stage.ses'),card:step.card,key:serverCardKey(step.card)??step.card,type:info?.category,name:cardName(step.card),targets:step.targets,onHit:(id,color)=>prep.then(r=>r?.hit?.(id,color))});
 const [reveal]=await Promise.all([prep,run.done]);
 if(raid===z&&mount===mountedStreet)reveal?.();
}
const pause=ms=>new Promise(done=>setTimeout(done,ms));
// 지금 차례 남은 시간(1분). 내 차례엔 카드 오른쪽 위, 상대 차례엔 포기하기 위에 두고, 10초 남으면 빨갛게 바꿔요.
// 화면은 그대로 두고 글자만 매 순간 고쳐요. 선공이 아직 들어오지 않아 시간이 시작 전이면(turn_deadline 없음) 1:00에 멈춰 있어요.
const duelLeft=d=>d?.turn_deadline?Date.parse(d.turn_deadline)-Date.now():null;
const duelClock=ms=>{const s=Math.max(0,Math.ceil(ms/1000));return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`};
// 판의 첫 1분 앞에는 서버가 10초를 더 줘요(turn_deadline이 60초보다 멀어요). 그동안은 1:00에 멈춰 두고 둘러보라고만 알려요.
const DUEL_TURN=60000;
const duelLooking=z=>(duelLeft(z.duel)??0)>DUEL_TURN;
const duelIntro=z=>`<p class="duel-intro" role="status"${(duelLeft(z.duel)??0)>DUEL_TURN?'':' hidden'}>${esc(duelOther(z.duel))}님의 마을을 공략할 전략을 세워보세요</p>`;
function duelTimer(z){
 const left=duelLeft(z.duel)??(z.duel.status==='playing'?DUEL_TURN:null);
 if(left==null)return '';
 return `<p class="duel-timer${left<=10000?' is-low':''}" role="timer" aria-label="${z.phase==='pick'?'내':'상대'} 남은 시간">${duelClock(Math.min(left,DUEL_TURN))}</p>`;
}
setInterval(()=>{
 const el=$('.duel-timer'),left=duelLeft(raid?.duel);
 if(!el||left==null)return;
 el.textContent=duelClock(Math.min(left,DUEL_TURN));el.classList.toggle('is-low',left<=10000);
 // 둘러보기가 시작되면 문구를 띄우고(상대 차례엔 마감만 바뀌어 다시 그리지 않아요), 끝나면 내리고 내 차례면 카드를 꺼내요.
 const intro=$('.duel-intro'),looking=left>DUEL_TURN;
 if(intro&&intro.hidden===looking){intro.hidden=!looking;if(raid.phase==='pick')draw()}
},250);
// 새 대전 상태를 받아 화면을 옮겨요. 내 공격 응답도 여기로 와요.
async function applyDuel(z,d){
 const before=z.duel;
 z.duel=d;
 if(d.round!==z.round){z.round=d.round;z.seen=0;z.tab=0}
 // 아직 못 본 상대 카드를 한 장씩 내 마을에 보여 줘요. 내 카드는 낼 때 이미 봤어요.
 let fresh=false;
 for(let i=z.seen;i<d.attacks.length;i++){
  const attack=d.attacks[i];
  fresh=true;
  if(attack.attacker_id===nickname||!await duelVillage(z,nickname).then(()=>true,()=>false))continue;
  if(raid!==z)return;
  showDuelVillage(z,nickname,i);
  z.phase='replay';draw();
  if(z.swapped){await pause(650);z.swapped=false}   // 두 마을이 자리를 바꾸는 동안 기다려요
  if(raid!==z)return;
  const plays=[...z.plays,...duelPlayOf(attack)];
  for(const step of stack(z.holdings,plays).slice(z.plays.length)){
   await animateDuelStep(z,step);
   if(raid!==z)return;
  }
  z.plays=plays;z.view=`${d.round}:${nickname}:${i+1}`;
  await pause(700);
  if(raid!==z)return;
 }
 z.seen=d.attacks.length;
 // 차례가 바뀌었는데 공격이 늘지 않았으면 시간이 지나 별 0개로 넘어간 거예요.
 if(before.status==='playing'&&d.round===before.round&&d.turn!==before.turn&&d.attacks.length===before.attacks.length)
  toast(before.turn===nickname?'시간 초과! 이번 차례는 별 0개로 넘어갔어요':`${esc(before.turn)}님이 시간 안에 카드를 내지 않았어요`);
 const same=['status','round','turn','challenger_rematch','opponent_rematch'].every(key=>before[key]===d[key]);
 if(same&&!fresh&&z.phase!=='replay')return;
 try{await duelStage(z)}catch{z.phase=d.status==='playing'||d.status==='pending'?'gone':'end'}
 if(raid!==z||R.s!=='battle')return;
 draw();
 if(z.phase==='pick')$('.battle-hand-row [data-a^="pick:"]')?.focus({preventScroll:true});
 else if(z.phase==='end')$('.duel-result .ff-btn--pri')?.focus({preventScroll:true});
}
// 왼쪽 아래 작은 창: 지금 공격하는 사람의 마을이에요. 마을 그림과 같은 장면에 붙어서, 장면이 바뀔 때만 다시 그려져요.
// 상대 차례에는 작은 창을 누르면 두 마을의 자리만 바꿔 볼 수 있어요(타이머·포기하기는 그대로).
function duelPip(z){
 const pip=z.pip;
 if(!pip)return '';
 const name=pip.owner===nickname?'내 마을':esc(pip.owner)+' 마을';
 return `<figure class="duel-pip" data-a="duelPeek" role="button" tabindex="0" aria-label="${name} 크게 보기"><div class="duel-pip-view" aria-hidden="true">${pip.street.markup}</div><figcaption>${pip.owner===nickname?'내 마을':esc(pip.owner)}</figcaption></figure>`;
}
// 대전 웹소켓: 서버가 대전이 바뀔 때마다 changed를 보내면 GET으로 따라가요.
// 연결되면 서버가 곧바로 changed를 한 번 보내요. 그걸 받은 뒤에만 믿고(live) 폴링을 멈춰요. 끊겼거나 조용하면 폴링이 대신해요.
const DUEL_SOCKET_HELLO=5000,DUEL_SOCKET_RETRY=30000;
let duelPolling=false,duelSocket=null,duelStale=false,duelSocketPause={id:null,until:0};
function syncDuelSocket(){
 const z=raid,id=z?.duel&&R.s==='battle'&&z.duel.status!=='done'?z.duel.id:null;
 if(duelSocket?.duelId===id)return;
 duelSocket?.close();duelSocket=null;
 if(!id||duelSocketPause.id===id&&Date.now()<duelSocketPause.until)return;
 const socket=duelSocket=openDuelSocket(id);
 socket.duelId=id;
 socket.onmessage=()=>{socket.live=true;duelStale=true;refreshDuel()};
 socket.onclose=event=>{
  if(duelSocket===socket)duelSocket=null;
  if(event.code===4401||event.code===4404)duelSocketPause={id,until:Infinity};   // 다시 붙어도 같아요: 폴링만 써요
 };
 // 열렸는데 첫 changed가 안 오면(프록시가 막는 등) 닫고 한동안 폴링만 써요.
 setTimeout(()=>{if(!socket.live&&duelSocket===socket){duelSocketPause={id,until:Date.now()+DUEL_SOCKET_RETRY};socket.close()}},DUEL_SOCKET_HELLO);
}
async function refreshDuel(){
 const z=raid;
 // 카드를 고르거나 연출 중일 때는 화면을 바꾸지 않아요(duelStale이 남아 끝나고 다시 읽어요). 상대가 포기한 것만 그때 반영돼요.
 if(!z?.duel||duelPolling||R.s!=='battle'||document.hidden||['processing','replay'].includes(z.phase)||z.duel.status==='done'||z.busy)return;
 duelPolling=true;duelStale=false;
 try{
  const d=await getDuel(z.duel.id);
  if(raid!==z||z.busy||['processing','replay'].includes(z.phase))return;
  if(z.phase==='pick'&&d.status==='playing'&&d.round===z.round&&d.turn===nickname){z.duel=d;return}
  await applyDuel(z,d);
 }catch(error){
  if(error?.status===404&&raid===z){nav({s:'friends',tab:'req'});toast('상대가 대전 요청을 거절했어요')}
 }finally{duelPolling=false}
}
setInterval(()=>{
 syncDuelSocket();
 // 마감이 한참 지났는데 소식이 없으면 연결이 말없이 끊긴 거라 직접 읽어요.
 if(!duelSocket?.live||duelStale||duelLeft(raid?.duel)<-5000)refreshDuel();
},DUEL_POLL);
async function duelAction(request,failure){
 const z=raid;
 if(!z?.duel||z.busy)return;
 z.busy=true;draw();
 try{await applyDuel(z,await request(z.duel.id))}
 catch{if(raid===z)toast(failure)}
 finally{z.busy=false;if(raid===z&&R.s==='battle')draw()}
}
// 상단: 내 닉네임은 늘 왼쪽, 지금 공격하는 쪽에 테두리를 둘러요.
function duelBar(z){
 const d=z.duel,other=duelOther(d),attacked=new Set(d.attacks.map(a=>a.attacker_id));
 // 상대 공격을 다시 보여 주는 동안은 서버의 차례가 이미 나로 넘어왔어도 상대에게 테두리를 둘러요.
 const attacker=z.phase==='replay'?other:d.status==='playing'?d.turn:null;
 const plate=name=>{
  const turn=attacker===name,stars=name===d.challenger?d.challenger_stars:d.opponent_stars;
  return `<span class="ff-duel-name${turn?' is-turn':''}"${turn?' aria-current="true"':''}>${avatar(duelIcon(d,name))}<b>${esc(name)}</b>${attacked.has(name)?`<em aria-label="별 ${stars}개">★${stars}</em>`:''}${turn?'<small>공격 중</small>':''}</span>`;
 };
 return `<div class="ff-duel-bar" role="group" aria-label="1대1 대전${d.round>1?` ${d.round}번째 판`:''}">${plate(nickname)}<i aria-hidden="true">VS</i>${plate(other)}</div>`;
}
// 한 사람이 낸 카드 한 장짜리 공격들을 3장 공격 하나처럼 합쳐요(결과 팝업이 전투와 같은 모양을 써요).
function mergeDuelAttacks(list){
 const sum=key=>list.reduce((total,a)=>total+Number(a[key]),0);
 return {...list[0],card_results:list.flatMap(a=>a.card_results).map((result,i)=>({...result,play_order:i})),
  weighted_return_pct:sum('weighted_return_pct'),stars:sum('stars'),reward:sum('reward'),fee:sum('fee'),loss:sum('loss')};
}
// 결과 팝업: 두 사람의 공격을 넘겨 보고, 내가 이겼으면 승리!, 졌으면 패배!예요.
function duelResult(z){
 const d=z.duel,other=duelOther(d),tied=d.status==='tied';
 const title=tied||!d.winner?'무승부':d.winner===nickname?'승리!':'패배!';
 const order=[nickname,other].map(by=>({by,list:d.attacks.filter(a=>a.attacker_id===by)})).filter(row=>row.list.length).map(({by,list})=>({by,attack:mergeDuelAttacks(list)}));
 const tab=Math.min(z.tab??0,Math.max(0,order.length-1)),shown=order[tab];
 const tabs=order.length>1?`<div class="ff-friend-tabs duel-tabs" role="group" aria-label="공격 결과">${order.map((row,i)=>`<button type="button" data-a="duelTab:${i}" aria-pressed="${i===tab}"><span>${row.by===nickname?'내 공격':esc(row.by)+' 공격'}</span> <em>★${row.attack.stars}</em></button>`).join('')}</div>`:'';
 let body='<p class="ctr mut">공격 기록이 없어요</p>';
 if(shown){
  const village=z.villages[shown.by===nickname?other:nickname];
  body=starRow(shown.attack.stars,true)+(village?raidPlays(attackServerResult(village.s,village.holdings,shown.attack),true,village.holdings,shown.by!==nickname):'');
 }
 const score=`<p class="duel-score"><span><span>나</span> <b>★${nickname===d.challenger?d.challenger_stars:d.opponent_stars}</b></span><span><span>${esc(other)}</span> <b>★${nickname===d.challenger?d.opponent_stars:d.challenger_stars}</b></span></p>`;
 const forfeit=d.forfeited_by?`<p class="ctr mut">${d.forfeited_by===nickname?'대전을 포기했어요':esc(d.forfeited_by)+'님이 포기했어요'}</p>`:'';
 const mine=nickname===d.challenger?d.challenger_rematch:d.opponent_rematch;
 const foot=tied?(mine?'<p class="ctr mut" role="status">상대가 재경기를 정하길 기다리고 있어요</p>'
  :`<p class="ctr mut">별이 같아요. 재경기할까요?</p><div class="row2">${btn('그만하기','duelRematch:no','flat',z.busy?'disabled':'')}${btn('재경기','duelRematch:yes','pri',z.busy?'disabled':'')}</div>`)
  :`<div class="row2">${btn('내 마을로','go:home','flat')}${btn('친구 목록','go:friends')}</div>`;
 return `<section class="ff-popsheet raid-result duel-result" role="dialog" aria-label="대전 결과"><h3 class="popt ctr">${title}</h3>${score}${forfeit}${tabs}<div class="duel-play">${body}</div>${foot}</section>`;
}
const duelForfeitButton=(z,style='pri')=>btn('포기하기','duelForfeit:ask',style,z.busy?'disabled':'');
const duelForfeitDialog=z=>`<div class="scrim" data-a="duelForfeit:no"></div>
 <section class="ff-pop duel-forfeit" role="dialog" aria-modal="true" aria-labelledby="duel-forfeit-title" aria-describedby="duel-forfeit-description" tabindex="-1">
  <div class="ff-pop-text"><h3 class="popt" id="duel-forfeit-title">대전을 포기하고 나갈까요?</h3><span class="mut" id="duel-forfeit-description">${esc(duelOther(z.duel))}님이 이겨요.</span></div>
  ${z.forfeitError?'<p class="mut ctr" role="alert">포기하지 못했어요. 다시 시도해 주세요.</p>':''}
  <div class="row2">${btn('아니오','duelForfeit:no','flat',z.busy?'disabled':'')}${btn('예','duelForfeit:yes','pri',z.busy?'disabled':'')}</div>
 </section>`;
function duelOverlay(z){
 const other=esc(duelOther(z.duel));
 if(z.phase==='end')return duelResult(z);
 // 둘러보는 10초 동안은 카드를 숨기고, 상대 차례처럼 포기하기 위에 1:00만 둬요.
 if(z.phase==='pick'&&duelLooking(z))return `${duelIntro(z)}${duelTimer(z)}<div class="raid-actions duel-actions">${duelForfeitButton(z)}</div>`;
 if(z.phase==='pick')return cardPicker(z,'raidUse',duelTimer(z),null);
 if(z.phase==='processing')return '';
 // 상대 차례·상대 공격 연출 중에는 문구 없이 마을만 보여 줘요. 상대 차례엔 포기하기 위에 상대 남은 시간을 둬요.
 if(z.phase==='replay')return '';
 if(z.phase==='watch')return `${duelIntro(z)}${duelTimer(z)}<div class="raid-actions duel-actions">${duelForfeitButton(z)}</div>`;
 const message=z.phase==='wait'?`${other}님이 대전을 수락하길 기다리고 있어요`:'상대 마을에 건물이 없어서 대전을 이어갈 수 없어요';
 return `<div class="raid-actions duel-actions"><p class="ff-raid-pending" role="status">${message}</p>${z.phase==='wait'?btn('요청 취소','duelCancel','flat',z.busy?'disabled':''):duelForfeitButton(z)}</div>`;
}
// 방금 낸 카드의 별 판정 게이지(2026-12-10): 별은 마을 전체(건물 비중대로 섞은 값)를 시장 평균과 견줘 정해요.
// 건물 이름표는 카드 여러 장의 약점을 쌓은 값이라, 카드 한 장의 별 이유는 이 게이지로 따로 보여 줘요.
// 막대가 시장 평균 선을 넘은 부분이 금색(약점)이고, 별은 위 별 칸으로 날아가요. 다음 카드를 낼 때까지 남아 있어요.
const GAUGE_FILL=1.6;   // 막대가 차오르는 시간(초)
function raidGauge(z){
 const play=z.plays?.at(-1);
 if(!play||play.market==null||play.change==null)return '';
 const hit=play.star??play.change<play.market,fresh=z.gaugePlay!==play;   // 카드를 새로 낸 뒤 처음 그릴 때만 움직여요
 if(fresh){z.gaugePlay=play;z.starFlying=hit&&slotsOn(z)?z.plays.length-1:null;setTimeout(()=>gaugeMotion(z),0)}
 const fv=-play.change,fm=-play.market,lo=Math.min(0,fv,fm),span=(Math.max(fv,fm,lo+1)-lo)*1.18;
 const at=x=>(x-lo)/span*100,v=at(fv),m=at(fm),gap=r1(Math.abs(play.change-play.market)).toFixed(1);
 const base=Math.min(v,m),over=Math.max(0,v-m),d1=GAUGE_FILL*(v>0?base/v:1),d2=GAUGE_FILL-d1;
 // 아래 줄: 시장 평균 이름표는 선 바로 밑, '이 마을' 값은 선과 먼 쪽 끝에 둬서 겹치지 않게 해요.
 return `<section class="raid-gauge ${hit?'is-hit':'is-miss'}${fresh?' is-new':''}" role="status" aria-label="방금 카드 ${esc(cardName(play.card))}: 이 마을 ${sg(play.change)}, 시장 평균 ${sg(play.market)}, ${hit?'별 받음':'별 없음'}" style="--v:${v}%;--m:${m}%;--base:${base}%;--over:${over}%;--d1:${d1}s;--d2:${d2}s">
  <div class="rg-top"><span class="rg-card">${esc(cardName(play.card))}</span><span class="rg-chip">${hit?`★ 약점 +${gap}%p`:`평균에 ${gap}%p 못 미침`}</span></div>
  <div class="rg-track" aria-hidden="true"><i class="rg-fill"></i><i class="rg-over"></i><span class="rg-line"></span></div>
  <div class="rg-foot ${m>50?'vil-left':'vil-right'}" aria-hidden="true"><span class="rg-vil">이 마을 <b data-to="${play.change}">${sg(play.change)}</b></span><span class="rg-tag">시장 평균 <b>${sg(play.market)}</b></span></div>
 </section>`;
}
// 새 게이지만 움직여요: 숫자를 세어 올리고, 별을 받았으면 말풍선에서 위 별 칸으로 날려요.
function gaugeMotion(z){
 const gauge=$('.raid-gauge.is-new');
 if(!gauge||raid!==z)return;
 const still=matchMedia('(prefers-reduced-motion: reduce)').matches,num=gauge.querySelector('.rg-vil b'),to=Number(num.dataset.to);
 const land=()=>{if(z.starFlying==null)return;$(`.raid-slot[data-i="${z.starFlying}"]`)?.classList.add('on');z.starFlying=null};
 if(still){land();return}
 const t0=performance.now(),ms=GAUGE_FILL*1000;
 const tick=t=>{const k=Math.min(1,(t-t0)/ms);num.textContent=sg(to*(1-Math.pow(1-k,2)));if(k<1&&num.isConnected)requestAnimationFrame(tick)};
 requestAnimationFrame(tick);
 if(z.starFlying==null)return;
 setTimeout(()=>{
  const chip=gauge.isConnected?gauge.querySelector('.rg-chip'):null,slot=$(`.raid-slot[data-i="${z.starFlying}"]`);
  if(!chip||!slot){land();return}
  const a=chip.getBoundingClientRect(),b=slot.getBoundingClientRect(),star=document.createElement('i');
  star.className='raid-star-fly';star.innerHTML=STAR;document.body.append(star);
  const x0=a.left+10,y0=a.top-4,x1=b.left+b.width/2-14,y1=b.top+b.height/2-14;
  star.animate([{transform:`translate(${x0}px,${y0}px) scale(1)`},{transform:`translate(${(x0+x1)/2}px,${Math.min(y0,y1)-48}px) scale(1.5)`,offset:.5},{transform:`translate(${x1}px,${y1}px) scale(.8)`}],{duration:700,easing:'ease-in-out'}).finished.finally(()=>{star.remove();land()});
 },GAUGE_FILL*1000+450);
}
// 마지막 카드의 게이지를 보여 주고 다 움직일 때까지 기다려요. 그새 화면을 떠났으면 true예요.
async function revealLast(z,card,gone){
 const last=z.result?.cards?.at(-1);
 if(last?.card===card&&z.plays.at(-1)?.card!==card)z.plays.push({...last});
 const play=z.plays.at(-1);
 if(play?.card!==card||play.market==null||play.change==null)return false;
 const hit=play.star??play.change<play.market;
 z.phase='reveal';z.submitting=false;draw();
 await pause(GAUGE_FILL*1000+(hit&&slotsOn(z)?450+700:0)+900);
 return gone()||z.phase!=='reveal';
}
// 전투 마을 이름 옆 별 칸: 카드 한 장에 별 하나. 날아오는 중인 별은 도착할 때 채워요.
// 실제 전투(서버 결과에 시장 평균이 와요)에서만 보여요. 대전은 위 점수판이 별을 보여 줘요.
const slotsOn=z=>!z.duel&&(connectedAccount||z.plays.some(play=>play.market!=null));
function raidSlots(z){
 if(!slotsOn(z))return '';
 // 마을 상단은 게이지보다 먼저 그려져요: 아직 게이지가 안 움직인 마지막 카드의 별도 날아오는 중으로 쳐요.
 const last=z.plays.length-1,won=(p,i)=>p&&(p.star??(p.market!=null&&p.change<p.market))&&!(i===last&&(z.gaugePlay!==p||z.starFlying===i));
 return `<span class="raid-slots" role="img" aria-label="별 ${z.plays.filter(won).length}개">${Array.from({length:RAID_CARDS},(_,i)=>
  `<i class="raid-slot${won(z.plays[i],i)?' on':''}" data-i="${i}">${STAR}</i>`).join('')}</span>`;
}
// 낸 카드는 손패 뒤로 보내고 남은 사용 횟수를 함께 보여 줘요.
function cardPicker(z,act,controls='',selected=z.sel){
 const capacity=Math.min(RAID_CARDS,z.cards.length);
 // 대전은 시간이 지나 넘어간 차례도 기회 하나를 써요(서버의 my_turns_left).
 const remaining=Math.max(0,z.duel?.my_turns_left!=null?Math.min(capacity,z.duel.my_turns_left):capacity-z.picked.length);
 const status=`${controls}<p class="raid-count" role="status">사용 가능 카드 ${remaining}/${capacity}</p>${raidGauge(z)}`;
 return hand(z.cards,selected,act,Object.fromEntries(z.picked.map(c=>[c,true])),status);
}
// 전투와 같은 모양의 마을 상단: 마을 이름, 평가금액, 업종 비중 막대, 포트폴리오 펼침. 모험은 파란 색을 써요.
function raidTop(z,{title,icon,retreat='',mode='raid',badge='',extra=''}){
 const values=new Map();
 let total=0;
 for(const {sector,value} of z.holdings){
  total+=value;
  values.set(sector,(values.get(sector)??0)+value);
 }
 const sectors=[...values].filter(([,value])=>value>0).sort((a,b)=>b[1]-a[1]).map(([sector,value])=>({
  label:SEC[sector]??sector,share:value/total*100,color:secColor(sector),
 }));
 return renderRaidHud({title,icon,value:total,sectors,expanded:Boolean(z.portfolio),portfolio:z.portfolio?raidPortfolioRows(z.holdings,total):'',retreat,mode,badge,extra});
}
V.battle=()=>{const z=raid,s=z.s;
 street=z.street??=districtStreet({holdings:z.holdings,cash:0,layout:'battle'});
 const back=z.revenge?'go:alerts':z.friend?'go:friends':'go:home';
 // 첫 카드를 내기 전에만 정찰로 돌아갈 수 있어요. 한 장이라도 공격했으면 그 판은 끝까지 해요(후퇴 없음).
 const rescout=z.phase==='pick'&&!z.picked.length;
 const returnButton=rescout?btn('돌아가기','raidBack','flat raid-return'):'';
 const values=new Map();
 let total=0;
 for(const {sector,value} of z.holdings){
  total+=value;
  values.set(sector,(values.get(sector)??0)+value);
 }
 const sectors=[...values].filter(([,value])=>value>0).sort((a,b)=>b[1]-a[1]).map(([sector,value])=>({
  label:SEC[sector]??sector,share:value/total*100,color:secColor(sector),
 }));
 const head=renderRaidHud({
  title:s.t,icon:avatar(z.duel?duelIcon(z.duel,s.t):friends?.friends.find(row=>row.nickname===s.t)?.icon),
  value:total,sectors,expanded:Boolean(z.portfolio),portfolio:z.portfolio?raidPortfolioRows(z.holdings,total):'',
  retreat:z.phase!=='pick'||z.duel&&duelLooking(z)?'':z.duel?duelForfeitButton(z,'pri raid-return'):returnButton,   // 둘러보는 동안엔 아래 큰 포기하기 하나만
  stars:z.phase==='pick'||z.phase==='reveal'?raidSlots(z):'',
 });
 if(z.duel)return {header:duelBar(z)+head,street:street.markup+duelPip(z),overlay:z.waitingForResult?'<p class="ff-raid-pending" role="status">공격 결과를 확인하고 있어요</p>':duelOverlay(z),dialog:z.confirmForfeit?duelForfeitDialog(z):'',phase:z.phase,mode:'raid'};
 let over='';
 if(z.phase==='scout')over=`<div class="raid-actions scout-actions">${btn(ic(I.undo,28),back,'flat raid-return','aria-label="후퇴하기"')}${z.friend||z.tutorial?'':btn(ic(I.refresh,28),'raidNext','flat','aria-label="다른 마을"')}${btn(`${ic(I.swords,32)}<span>${z.reserving?'전투 준비 중':'전투'}</span>`,'raidStart','pri',z.reserving?'disabled':'')}</div>`;
 if(z.phase==='pick'||z.phase==='reveal')over=cardPicker(z,'raidUse','',null);
 if(z.waitingForResult)over='<p class="ff-raid-pending" role="status">공격 결과를 확인하고 있어요</p>';
 if(z.phase==='end'){const d=-z.result.villageReturnPercent,k=z.result.stars??stars(s,d);
  if(!z.questCounted){z.questCounted=true;setTimeout(()=>subqBattle(k),0)}
  if(z.tutorial)z.questCounted=true;
  const money=z.tutorial?`<p class="ctr mut">연습 보상 <b>+${won(TUTORIAL_REWARD)}</b></p>`:z.owner?`<p class="ctr mut">${z.result.fee>0?`${k?`보상 <b>+${won(z.result.reward)}</b> · `:''}출정비 −${won(z.result.fee)}`:'오늘 받을 수 있는 보상을 다 받았어요'}</p>`:'';
  const known=z.result.stars!=null;
  over=`<section class="ff-popsheet raid-result has-grip${z.sheetPeek?' is-peek':''}" aria-label="전투 결과"><button type="button" class="sheet-grip" data-a="raidSheet" aria-label="${z.sheetPeek?'결과 창 올리기':'결과 창 내려서 마을 보기'}" aria-expanded="${!z.sheetPeek}"></button>${starRow(k,z.seen)}${k?'<h3 class="popt ctr">승리!</h3>':''}${known?'':`<div class="ctr"><small class="mut">카드 ${RAID_CARDS}장 · 피해율</small><b class="big">${dmg(-Math.max(0,d))[1]}</b></div>`}${money}${raidPlays(z.result,z.seen,z.holdings)}<div class="row2${z.tutorial?' one':''}">${z.tutorial?btn('보상 받기','tutorialClaim','pri',z.claiming?'disabled':''):btn('내 마을로','go:home','flat')+btn(z.revenge?'전투 기록':z.friend?'친구 목록':'다음 마을',z.friend?back:'raidNext')}</div>${note}</section>`;
  z.seen=true}
 return {header:head,street:street.markup,overlay:over,dialog:'',phase:z.phase,mode:'raid'};
};
function raidPortfolioRows(holdings,total){
 const rows=[...holdings].sort((a,b)=>b.value-a.value);
 return `<ul class="ff-impact-rows">${rows.map(h=>{const weight=total?h.value/total*100:0;
 return `<li><div><span><b>${esc(h.name)}</b><small>${esc(SEC[h.sector]??h.sector)} · ${won(h.value)}</small></span><strong>${r1(weight).toFixed(1)}%</strong></div><meter style="--sector-color:${secColor(h.sector)}" min="0" max="100" value="${weight}" aria-label="${esc(h.name)} 비중"></meter></li>`;}).join('')}</ul>`;
}
function impactRows(rows){
 return `<ul class="ff-impact-rows">${rows.map(row=>`<li><div><b>${esc(row.name)}</b><strong class="${cl(row.change)}">${sg(row.change)}</strong></div>
 <meter class="${cl(row.change)}" min="0" max="100" value="${Math.min(100,Math.abs(row.change))}" aria-label="${esc(row.name)} 변화 폭"></meter>${row.reason?`<small>${sentences(row.reason)}</small>`:''}</li>`).join('')}</ul>`;
}
// 마을 업종 비중(큰 순서). 예상하기 보기와 배움 정리에 써요.
function villageSectors(holdings){
 const total=holdings.reduce((sum,h)=>sum+h.value,0)||1,by=new Map();
 for(const h of holdings)by.set(h.sector,(by.get(h.sector)??0)+h.value/total*100);
 return [...by].sort((a,b)=>b[1]-a[1]).map(([key,share])=>({key,label:SEC[key]??key,share}));
}
// 종목 비중 × 종목 변화율을 업종마다 더한 값. 가장 크게 내린 업종은 맨 앞이에요.
function sectorPain(rows,holdings){
 const info=new Map(holdings.map(h=>[h.name,h])),total=holdings.reduce((sum,h)=>sum+h.value,0)||1,by=new Map();
 for(const row of rows){const h=info.get(row.name);if(h)by.set(h.sector,(by.get(h.sector)??0)+h.value/total*row.change)}
 const list=[...by].sort((a,b)=>a[1]-b[1]);
 return {info,worst:list[0]&&list[0][1]<0?list[0]:null};
}
// 마을의 세부 업종(그룹) 비중. 전투·대전 결과의 카드 설명이 마을이 가진 업종을 고를 때 써요.
function groupShares(holdings){
 const total=holdings.reduce((sum,h)=>sum+h.value,0)||1,by=new Map();
 for(const h of holdings){const g=groupOf(h.name);if(g)by.set(g,(by.get(g)??0)+h.value/total*100)}
 return by;
}
// 카드마다 한 줄: 실제 카드 모습 + 별 여부. 누르면 시장 평균과의 비교, 가장 아픈 업종, 종목별 이유가 펼쳐져요.
// story: 전투·대전 결과에서는 가장 아픈 업종·종목별 이유 대신 카드 상세 설명(사건·영향 → 전문가가 본 시장 → 업종이 더 빠진 이유)을 보여 줘요. 모험은 그대로예요.
// defending: 남이 내 마을을 공격한 기록(1대1의 상대 공격 탭)이면 방어하는 쪽 말로 보여 줘요.
function playsList(plays,{seen=true,holdings=[],open=-1,change=true,stars=true,story=false,defending=false}={}){
 const shares=story?groupShares(holdings):null;
 const got=stars?'별을 받았어요':'승리 조건을 채웠어요',none=stars?'별이 없어요':'승리 조건에 못 미쳤어요';
 return `<ul class="raid-plays" aria-label="사용한 카드">${plays.map((play,index)=>{
  const hit=play.star??(play.market==null?null:play.change<play.market),known=hit!=null,face=previewFace(play.card)?.face;
  const rows=[...play.rows].sort((a,b)=>a.change-b.change);
  const {info,worst:worstSector}=sectorPain(rows,holdings);
  const sectorOf=row=>info.get(row.name)?.sector;
  const scale=play.market==null?1:Math.max(Math.abs(play.market),Math.abs(play.change),1);
  const gap=play.market==null?0:play.change-play.market,gp=`${r1(Math.abs(gap)).toFixed(1)}%p`;
  // 이 마을 막대(2026-12-10): 회색은 시장 평균만큼(이 위기 때 모든 마을이 함께 맞는 피해), 주황은 평균보다 더 떨어진 만큼(약점)이에요.
  const fell=Math.max(0,-play.change),avg=play.market==null?0:Math.max(0,-play.market),pct=v=>`${v/scale*100}%`;
  const vilBar=play.change<0&&play.market!=null?`<i class="base" style="width:${pct(Math.min(fell,avg))}"></i>${fell>avg?`<i class="weak" style="width:${pct(fell-avg)}"></i>`:''}`:`<i style="width:${pct(Math.abs(play.change))}"></i>`;
  const why=!known?`같은 기간 시장 평균은 ${sg(play.market)}였어요.`
   :hit?(gap<0?`시장 평균보다 ${gp} 더 내려서 ${got}. 회색은 모든 마을이 함께 맞는 피해, 주황이 이 마을의 약점이에요.`:`시장 평균보다 더 내려서 ${got}.`)
   :(gap>=0?`시장 평균보다 ${gp} 덜 내려서 ${none}. 이 마을은 이 위기를 잘 버텼어요.`:`시장 평균보다 더 내리지 않아서 ${none}.`);
  const cmp=play.market==null?'':`<div class="raid-cmp" role="img" aria-label="시장 평균 ${sg(play.market)}, 이 마을 ${sg(play.change)}">
    <div><span>시장 평균</span><span class="raid-bar"><i style="width:${pct(Math.abs(play.market))}"></i></span><b class="${cl(play.market)}">${sg(play.market)}</b></div>
    <div class="vil"><span>이 마을</span><span class="raid-bar">${vilBar}</span><b class="${cl(play.change)}">${sg(play.change)}</b></div>
    <p class="raid-why">${sentences(why)}</p></div>`;
  // 카드 줄의 큰 숫자는 시장 평균과의 차이예요: 약점이면 −%p, 덜 내렸으면 +%p(평균을 모르면 마을 변화율).
  // 배지는 공격하는 쪽이면 약점 적중/공격 실패, 방어하는 쪽이면 약점 뚫림/방어 성공이에요. 건물 위 '방어'는 그대로예요.
  const head=known?`<strong class="raid-gap ${hit?'weak':'shield'}">${hit?'−':'+'}${gp}</strong>`:`<strong class="${cl(play.change)}">${sg(play.change)}</strong>`;
  const badge=known?`<span class="raid-badge ${hit?'hit':'miss'}">${hit?(defending?'약점 뚫림':'약점 적중'):(defending?'방어 성공':'공격 실패')}</span>`:'';
  const star=known&&stars?`<span class="stars mini${seen?' still':''}" role="img" aria-label="${hit?'별 받음':'별 없음'}"><i style="--n:${index+3}" class="${hit?'f':''}">${STAR}</i></span>`:'';
  const items=rows.map((row,at)=>{
   const sec=sectorOf(row),hot=worstSector&&sec===worstSector[0]&&at===0;
   const group=groupOf(row.name)??(sec?SEC[sec]??sec:'');
   return `<li${hot&&!story?' class="worst"':''}><div><span class="raid-stock"><b>${esc(row.name)}</b>${group?`<small class="raid-sec">${esc(group)}</small>`:''}</span><strong class="${cl(row.change)}">${sg(row.change)}</strong></div>
   <meter class="${cl(row.change)}" min="0" max="100" value="${Math.min(100,Math.abs(row.change))}" aria-label="${esc(row.name)} 변화 폭"></meter>${row.reason&&!story?`<small class="raid-reason">${sentences(row.reason)}</small>`:''}</li>`;
  }).join('');
  const detail=story?cardStory(play.card,shares):'';
  return `<li><details class="raid-play${known?hit?' is-hit':' is-miss':''}"${open===-2||index===open?' open':''}><summary>
   <span class="raid-face attack-card-skin">${face?`<span class="holder">${face}</span>`:''}</span>
   <span class="raid-meta"><b>${esc(cardName(play.card)).replace(/ ([^ ]{1,2})$/,'\u00a0$1')}</b>${badge}</span>
   ${change?head:''}${star}<i class="raid-chev" aria-hidden="true"></i></summary>
   <div class="raid-body">${cmp}${story?detail+`<details class="raid-more"><summary><span class="more-show">종목별 영향 더보기</span><span class="more-hide">종목별 영향 접기</span></summary>`:(worstSector?`<p class="raid-worst"><b>가장 아픈 업종 : ${esc(SEC[worstSector[0]]??worstSector[0])}</b><strong class="${cl(worstSector[1])}">마을 ${sg(worstSector[1]).replace('%','%p')}</strong></p>`:'')+'<h4>종목별 영향과 이유</h4>'}<ul class="ff-impact-rows raid-rows">${items}</ul>${story?'</details>':''}</div></details></li>`;
 }).join('')}</ul>`;
}
const raidPlays=(result,seen,holdings,defending=false)=>playsList(result.cards,{seen,holdings,story:true,defending});
// 받침에 따라 이/가·은/는·을/를을 골라 붙여요.
const josa=(w,a,b)=>{const c=w.charCodeAt(w.length-1)-0xAC00;return w+(c>=0&&c<11172&&c%28?a:b)};
// 모험 1~8단계(체험 모드): 한 업종만 있는 마을에서 카드 4장 중 그 업종에 크게 닿는 정답 1장을 골라요.
// 오답 카드는 연출이 끝난 뒤 오답 팝업으로 이유를 알려 주고, 쓴 카드로 처리한 다음 남은 카드 중에서 다시 골라요.
const lessonOf=z=>z&&S.tut==null&&!z.server&&!z.quest?z.s?.lesson??null:null;
const learnHint=z=>lessonOf(z)&&z.phase==='pick'?(z.sel?'<p class="learn-hint up" role="status">카드를 클릭하거나 돌려서 카드 뒷면을 확인해보세요</p>':'<p class="learn-hint" role="status">이 마을에 가장 크게 영향을 줄 카드를 골라보세요</p>'):'';
let lessonRun=0;
// 카드를 들어 올리면 안내를 HUD(위 패널과 '후퇴하기' 버튼) 바로 아래로 옮기고, 카드가 그 아래 자리에 맞춰요.
function placeHint(){
 const h=$('.learn-hint.up');if(!h)return 0;
 const hud=$('.ff-raid-hud'),parent=h.offsetParent;
 const parts=hud?[...hud.querySelectorAll(':scope>.ff-raid-panel,:scope>.raid-return,.ff-adv-tools')].filter(el=>el.offsetHeight):[];
 const bottom=parts.length?Math.max(...parts.map(el=>el.getBoundingClientRect().bottom)):hud?.getBoundingClientRect().bottom;
 if(bottom!=null&&parent){const zoom=parent.getBoundingClientRect().width/(parent.offsetWidth||1)||1;h.style.setProperty('--h-top',`${(bottom-parent.getBoundingClientRect().top)/zoom+10}px`)}
 return h.offsetHeight+12;
}
function lessonPop(z){
 const L=lessonOf(z),clear=z.phase==='end',name=cardName(z.card),sector=SEC[L.sector];
 if(clear){
  const first=z.qz?z.paid>0:S.done[z.s.id]==null,pay=z.qz?z.paid:REWARD;
  return `<div class="scrim learn-scrim"></div><section class="ff-pop res learn-pop pop-in" role="dialog" aria-modal="true" aria-label="클리어"><h3 class="popt ctr learn-verdict ok">클리어!</h3><p class="learn-chip"><span>${esc(name)}</span><i aria-hidden="true">→</i><b>${esc(sector)}</b></p><p class="learn-head">${esc(L.head)}</p><ul class="learn-points">${L.points.map(t=>`<li>${esc(t)}</li>`).join('')}</ul><p class="learn-reward">${first?`보상 <b>+${won(pay)}</b>`:'이미 보상받은 마을이에요'}</p><div class="row2">${btn('다시 하기','restartStage','flat')}${btn(first?'보상 받기':'모험으로','claim')}</div></section>`;
 }
 const own=SEC[CARD_SECTOR[z.card]]??'다른',summary=previewCard(z.card)?.card.summary??'';
 return `<div class="scrim learn-scrim"></div><section class="ff-pop res learn-pop pop-in" role="dialog" aria-modal="true" aria-label="오답"><h3 class="popt ctr learn-verdict no">오답입니다</h3><p class="learn-chip no"><span>${esc(name)}</span><i aria-hidden="true">→</i><b>${esc(own)}</b></p><p class="learn-head">${esc(summary)}</p><ul class="learn-points"><li>${esc(name)} 카드는 ${esc(own)} 업종에 닿는 사건이에요</li><li>이 마을은 ${esc(sector)} 회사뿐이라 거의 영향이 없어요</li></ul><div class="row2 one">${btn('다시 고르기','lessonRetry')}</div></section>`;
}
function raidDetail(result){
 const items=result.cards.map((play,index)=>`<details class="ff-impact-card" ${index===0?'open':''}><summary><b>${play.star&&result.source!=='quest'?'★ ':''}${esc(cardName(play.card))}</b><strong class="${cl(play.change)}">${sg(play.change)}</strong></summary>
 ${play.market==null?'':`<p class="mut">같은 기간 시장 평균 ${sg(play.market)}</p>`}${impactRows([...play.rows].sort((a,b)=>a.change-b.change))}</details>`).join('');
 return `<div class="scrim detp-scrim" data-a="detail"></div><section class="ff-pop res detp" role="dialog" aria-modal="true" aria-labelledby="detp-t"><header><h3 class="popt" id="detp-t">카드가 준 영향</h3><button type="button" class="ff-dialog-x" data-a="detail" aria-label="닫기">${ic(I.x,17)}</button></header>
  <div class="detp-summary"><b>${dmgText(result.villageReturnPercent)}</b><p>카드 ${RAID_CARDS}장의 영향을 더한 값이에요.${result.stars==null||result.source==='quest'?'':' 마을이 시장 평균보다 더 빠진 카드마다 별(★)을 받아요.'}</p></div>
  <div class="ff-impact-details" aria-label="카드별 영향">${items}</div></section>`;
}
// 전투·모험 공통: 한 장씩 써요. 낸 카드의 피해를 마을에 바로 반영한 뒤 다음 카드를 고르고, 세 번째 카드에서 서버에 한 번만 제출해요.
async function playRaid(flight=Promise.resolve(true)){
 const z=previewBattle(),screen=R.s;
 if(!z?.sel||z.phase!=='pick'||R.quit||z.portfolio)return;
 const card=z.sel,final=Boolean(z.duel)||z.picked.length===RAID_CARDS-1,gone=()=>previewBattle()!==z||R.s!==screen;
 const records=Boolean(z.owner||z.quest);
 z.phase='processing';z.launching=true;z.submitting=final&&records;
 let waiting=records,waitTimer;
 const afterFlight=async()=>{
  await flight;
  z.launching=false;z.sel=null;
  if(gone())return;
  draw();
  if(waiting)waitTimer=setTimeout(()=>{
   if(gone()||!waiting)return;
   z.waitingForResult=true;draw();
  },500);
 };
 const resultAvailable=()=>{
  waiting=false;clearTimeout(waitTimer);
  if(z.waitingForResult){z.waitingForResult=false;if(!gone())draw()}
 };
 const launched=afterFlight();
 // 마지막 장은 서버 제출을 바로 시작해요. 연출은 제출과 같은 stress-test 계산으로 먼저 돌리고,
 // 연출이 끝났는데 결과가 아직 없을 때만 '결과 확인 중'을 보여요.
 const submitFinal=async()=>{
  const codes=[...z.picked,card];
  if(z.duel){
   const d=await duelAttack(z.duel.id,card);
   const mine=d.attacks.filter(a=>a.attacker_id===nickname).at(-1);
   z.result=attackServerResult(z.s,z.holdings,mine);z.next=d;
   S.cash+=z.result.reward-z.result.fee;save();
  }else if(z.quest){
   const run=await attackQuest(z.quest.code,codes);
   z.result=questServerResult(z.s,z.holdings,run);
   S.cash=Number(run.cash_balance);
   applyQuests(quests.map(row=>row.code===run.quest.code?run.quest:row));
  }else{
   // 다른 플레이어 마을은 실제 공격으로 기록되고, 별만큼 보상을 받아요
   z.result=attackServerResult(z.s,z.holdings,await submitAttack(z.owner,codes,z.reservation));
   delete z.reservation;
   S.cash+=z.result.reward-z.result.fee;save();
   logSent({id:z.result.attemptId,who:z.owner,icon:null,t:Date.now(),change:z.result.villageReturnPercent,stars:z.result.stars,reward:z.result.reward});
  }
  loadAccount().catch(()=>{}); // 현금과 티어를 서버 값으로 다시 맞춰요
 };
 const request=final&&records?submitFinal():null;
 let answered=false;
 const outcome=request?.then(()=>{answered=true;return null},error=>{answered=true;return error});
 const earlyStep=request?(async()=>{
  try{
   const result=(z.preview?.card===card?await z.preview.result:null)??await stressTest(card,z.positions);
   return stack(z.holdings,[...z.plays,serverPlay(card,result)]).at(-1);
  }catch{return null}
 })():null;
 // undo: 연출로 이미 보여 준 이번 카드의 피해를 이전 카드까지의 모습으로 되돌려요.
 const fail=async(error,undo)=>{
  resultAvailable();
  await launched;
  z.submitting=false;
  if(gone()){leaveRaid(z);return}
  if(undo){
   const before=z.plays.length?stack(z.holdings,z.plays).at(-1):null;
   if(before)(await mountedStreet?.prepareDamage(before.buildings))?.();
   else mountedStreet?.resetDamage();
  }
  z.phase='pick';
  if(z.duel&&error.status===409){
   toast(/Not enough game cash/.test(error.message)?'출정비를 낼 현금이 모자라요':'대전 상태가 바뀌었어요. 다시 불러올게요');
   getDuel(z.duel.id).then(d=>{if(raid===z)applyDuel(z,d)},()=>{});
   return;
  }
  if(error.status!==409){toast(final&&records?'공격을 기록하지 못했어요. 다시 밀어 올려 주세요':'결과를 불러오지 못했어요. 다시 밀어 올려 주세요');return}
  if(z.owner&&/Target village is busy|Raid reservation expired/.test(error.message)){
   leaveRaid(z);z.picked=[];z.plays=[];z.phase='scout';mountedStreet?.resetDamage();
   toast('전투 시간이 끝났거나 다른 플레이어가 전투 중이에요.');
   return;
  }
  // 손패가 바뀌었을 수 있어서(다른 기기에서 공격 등) 처음부터 새로 받아요
  z.picked=[];z.plays=[];mountedStreet?.resetDamage();
  toast(z.quest?'손패가 바뀌었어요. 카드를 다시 골라 주세요':'손패가 바뀌었거나 출정비가 모자라요');
  getHand(z.quest?undefined:z.owner).then(cards=>{if(!gone()&&z.phase==='pick'){z.cards=cards.map(c=>c.code).filter(previewCard);draw()}},()=>{});
 };
 let step;
 try{
  if(request){
   step=await earlyStep;
   // 연출용 계산을 못 받았으면 예전처럼 서버 결과를 기다렸다가 연출해요
   if(!step){await request;step=z.duel?stack(z.holdings,[...z.plays,...duelPlayOf(z.next.attacks.filter(a=>a.attacker_id===nickname).at(-1))]).at(-1):z.result.steps.at(-1)}
   resultAvailable();
  }else{
   const play=records?serverPlay(card,(z.preview?.card===card?await z.preview.result:null)??await stressTest(card,z.positions),serverCards?.find(c=>c.code===card)?.context?.kospi_change_pct):z.tutorial?tutorialPlay(z,card):practicePlay(z.s,card,z.holdings,z.picked.length);
   z.plays.push(play);
   step=stack(z.holdings,z.plays).at(-1);
   if(final&&z.tutorial)z.result=tutorialRaidResult(z);
   else if(final){
    z.result=practiceRaidResult(z.s,[...z.picked,card],z.holdings);
    logSent({id:'demo-'+Date.now(),who:z.s.t,icon:null,t:Date.now(),change:z.result.villageReturnPercent,reward:z.result.reward,rows:z.holdings.map((h,i)=>({name:h.name,change:z.result.buildings[i]?.returnPercent??0}))});
   }
  }
 }catch(error){return fail(error)}
 if(!request)resultAvailable();
 await launched;
 if(gone())return;
 if(!request)z.picked.push(card);
 await mountedStreet?.ready;
 if(gone())return;
 const mount=mountedStreet;
 if(!mount){
  if(request){const error=await outcome;resultAvailable();if(error)return fail(error);z.picked.push(card)}
  z.phase=final?'end':'pick';z.submitting=false;draw();return;
 }
 stopFx();
 const info=serverCards?.find(c=>c.code===card);
 const prep=mount.prepareDamage(step.buildings);
 const mine=fx=playAttack({stage:()=>$('.ff-stage.ses'),card,key:serverCardKey(card)??card,type:info?.category,name:cardName(card),targets:step.targets,onHit:(id,color)=>prep.then(r=>r?.hit?.(id,color))});
 const [reveal]=await Promise.all([prep,mine.done]);
 if(gone())return;
 if(mount===mountedStreet)reveal?.();
 if(request){
  // 연출이 끝났는데 서버 결과가 아직이면 그때부터 로딩을 보여요.
  if(!answered){waiting=true;z.waitingForResult=true;draw()}
  const error=await outcome;
  resultAvailable();
  if(gone()){leaveRaid(z);return}
  if(error)return fail(error,true);
  z.picked.push(card);
 }
 if(!final){
  if(z.quest){z.phase='explain';draw();$('[data-a="explainNext"]')?.focus({preventScroll:true});return}
  if(z.tutorial){S.tut=z.picked.length===1?TUT_GAUGE:CARD_PICK_GUIDE;z.readCard=false;save()}
  z.phase='pick';draw();
  $('.battle-hand-row [data-a^="pick:"]')?.focus({preventScroll:true});
  return;
 }
 if(z.duel&&z.next){
  // 카드 한 장이 끝나면 별을 알려 주고, 두 마을이 자리를 바꿔 상대 차례(내 마을) 또는 결과로 넘어가요.
  z.submitting=false;z.seen=z.next.attacks.length;
  if(z.result.stars)toast('별을 얻었어요');
  await pause(1100);
  if(raid===z)await applyDuel(z,z.next);
  return;
 }
 // 세 번째 카드도 첫째·둘째처럼 아래 게이지(시장 평균과 비교)와 별이 날아가는 모습을 다 보여 준 뒤 결과 창을 열어요.
 if(z.tutorial){S.tut=TUT_RESULT;save()}
 if(await revealLast(z,card,gone))return;
 z.phase='end';z.submitting=false;draw();
 if(fx===mine)mine.aftermath();
 $('[data-a="raidNext"],.raid-result [data-a="go:friends"],.ses [data-a="claim"]')?.focus({preventScroll:true});
}
// ── 튜토리얼: 화면, 눌러야 할 곳, 말(없으면 말풍선 없음), 키우마 자세, 아무 데나 눌러 넘기기(1)
// 올라온 카드. 새 카드 그림이 없는 카드만 '사용' 버튼이 남아요.
const LIFTED='.battle-preview-focus .flipper';
const CARD_PICK_GUIDE=8,CARD_USE_GUIDE=9,TUT_GAUGE=10,TUT_RESULT=11,TUT_CLAIM=12;
const TUT=[
['home',null,'키우마와 첫 주식을 사고, 건물을 키우고, 전투에서 카드를 써 봐요.','hello',1,'left low'],
['home','[data-a="go:trade"]','마을을 키우려면 먼저 주식이 필요해요. 상점으로 가요.','buy'],
['trade','[data-a="tutorialSector"]','상점에서는 업종을 고른 뒤 종목을 찾을 수 있어요. 산업재를 눌러 봐요.','point'],
['stock','[data-a="fill"]','실제 종목의 현재가는 키움 시세를 받아 갱신해요. 굳건주식은 연습 시세예요. 1주를 사 봐요.','buy',0,'soft'],
['home','.ff-vt[data-k="gk"]','종목 하나가 건물 한 채예요. 평가금액은 <b>보유 수량 × 현재가</b>예요. 금액이 커지면 같은 종목의 건물 외관도 달라져요.','build',1],
['home','[data-a="go:battle"]','이제 전투를 해 봐요! 사건 카드로 다른 마을을 흔들어 별을 모으는 거예요. 먼저 연습 마을로 가요.','battle',0,'left'],
['battle','.ff-raid-panel','위쪽 막대는 상대 마을의 업종 비중이에요. 연습 마을은 <b>정보기술이 절반</b>이고, 모빌리티와 금융이 나머지를 채워요.','think',1,'below'],
['battle','[data-a="raidStart"]','비중이 큰 업종을 크게 흔드는 카드일수록 잘 통해요. 전투를 눌러 카드를 받아요.','battle'],
['battle','.battle-hand-row','카드를 한 장 눌러 크게 열어요.','battle',0,'left'],
['battle',`${LIFTED},[data-a="raidUse"]`],
['battle','.raid-gauge'],
['battle','.raid-result .raid-plays'],
['battle','[data-a="tutorialClaim"]','실제 전투에서는 별 하나마다 내 총자산의 1%를 보상으로 받아요. 오늘은 연습 보상을 받고 마을로 돌아가요.','cheer'],
['home','.ff-vt[data-k="gk"]','전투를 하고 온 사이 내 종목이 <span style="white-space:nowrap"><b>10%</b>나</span> 올랐어요! 수익을 내 볼까요? 건물을 누르면 보유 종목을 볼 수 있어요.','surprise',0,'','.ff-sheet'],
['stock','[data-a="order:sell"]','보유한 주식을 팔아 현금으로 바꾸는 게 매도예요.','point'],
['stock','[data-a="fill"]','이 종목을 전부 팔면 내 마을에서 건물이 사라져요.','explain',0,'soft'],
['home','.ff-sheet-toggle','현금과 건물의 평가금액을 합치면 총자산이에요. 총자산이 늘면 티어를 올릴 수 있어요.','proud',1],
['recap','[data-a="recapok"]'],
];
const liveGuides={
 1:['home','[data-a="go:trade"]','상점에 가면 연습 자금을 받아요. 이 돈으로 첫 주식을 사요.','buy'],
};
function currentGuide(){
 if(R.s==='battle'&&raid?.tutorial&&S.tut!=null)return battleGuide();
 if(R.s==='trade'&&S.tut===2&&R.practiceSector)
  return ['trade','[data-a="stock:gk"]','오늘은 연습용 굳건주식을 골라요. 평소에는 종목 이름이나 코드로도 검색할 수 있어요.','point'];
 if(R.s==='ses'&&S.tut===CARD_USE_GUIDE){
  const use=guidedServer()?'tutorialUse':'use';
  const tip=ses?.readCard?'카드를 위로 밀어 던지면 사용해요. 아래로 내리면 손패로 돌아가요.'
   :'카드를 누르거나 옆으로 밀어 뒤집어요. 뒷면에서 카드 효과를 읽을 수 있어요.';
  return ['ses',`${LIFTED},[data-a="${use}"]`,tip,'point',0,'left card'];
 }
 if(guidedServer()){
  if(R.done)return ['stock','[data-a="finishOrder"]',R.done.sell?'매도한 금액이 현금으로 들어왔어요.':'첫 종목을 샀어요. 내 마을에 생긴 건물을 확인해 봐요.','cheer'];
  return liveGuides[S.tut]??TUT[S.tut];
 }
 return TUT[S.tut];
}
// 연습 전투 안내: 카드를 고를 때마다, 첫 카드의 게이지, 마지막 결과를 그때그때 설명해요.
function battleGuide(){
 const z=raid,t=TUT[S.tut];
 if(!t||t[0]!=='battle')return t;
 if(S.tut===CARD_PICK_GUIDE||S.tut===CARD_USE_GUIDE){
  if(z.phase!=='pick')return null;
  if(z.sel&&S.tut===CARD_USE_GUIDE){
   const tip=z.readCard?'카드를 위로 밀어 던지면 사용해요. 아래로 내리면 손패로 돌아가요.'
    :'카드를 누르거나 옆으로 밀어 뒤집어요. 뒷면에서 이 사건이 어떤 회사에 닿는지 읽어 봐요.';
   return ['battle',`${LIFTED},[data-a="raidUse"]`,tip,'point',0,'left card'];
  }
  const n=z.picked.length;
  const tip=n===0?'카드를 한 장 눌러 크게 열어요. <b>반도체</b>처럼 이 마을의 큰 업종에 닿는 사건을 찾아봐요.'
   :n===1?'카드는 한 판에 세 장까지 써요. 이번엔 <b>자동차</b>나 <b>은행</b>처럼 아직 덜 흔든 건물을 노려 봐요.'
   :'마지막 카드예요. 남은 건물 중 아직 안 흔든 업종이 있는지 보고 골라요.';
  return ['battle','.battle-hand-row',tip,'battle',0,'left'];
 }
 if(S.tut===TUT_GAUGE){
  const play=z.plays.at(-1);
  if(z.phase!=='pick'||!play)return null;
  const hit=play.star??play.change<play.market;
  return ['battle','.raid-gauge',hit
   ?'위기는 모든 마을에 와요. 막대의 선이 <b>시장 평균</b>(국내 전 종목 평균)이에요. 이 마을이 평균보다 더 떨어진 <b>금색만큼이 약점</b>이고, 약점을 찌르면 <b>별 하나</b>를 받아요.'
   :'위기는 모든 마을에 와요. 막대의 선이 <b>시장 평균</b>(국내 전 종목 평균)이에요. 이번 카드는 이 마을을 평균만큼도 못 떨어뜨려서 별이 없어요. 큰 업종에 닿는 카드를 골라 봐요.','explain',1];
 }
 if(S.tut===TUT_RESULT){
  if(z.phase!=='end')return null;
  return ['battle','.raid-result .raid-plays',`카드 세 장으로 별 <b>${z.result.stars}개</b>를 받았어요. 카드를 누르면 무슨 사건이었고, 왜 그 업종이 더 빠졌는지 읽을 수 있어요.`,'cheer',1];
 }
 return z.phase==='end'||t[1]!=='[data-a="tutorialClaim"]'?t:null;
}
V.recap=()=>dialog('마을이 크는 법','',`<div class="loop">${[
 ['store','주식을 사요','종목 하나가 건물 한 채가 돼요.'],
 ['build','건물이 커져요','평가금액이 늘면 건물도 커져요.'],
 ['learn','카드로 싸워요','시장보다 더 떨어뜨리면 별을 받아요.'],
 ['crown','티어를 올려요','건물과 현금을 합친 총자산으로 정해요.'],
 ].map(([icon,title,body])=>`<div><i>${ic(I[icon])}</i><span><b>${title}</b><small>${body}</small></span></div>`).join('')}</div>`,btn('알겠어요','recapok'));
function tutNext(){S.tut++;const t=TUT[S.tut];if(t&&t[0]!==R.s)R={s:t[0]};save();draw()}
// 새로고침해도 튜토리얼은 하던 단계에서 이어간다
function resume(){const t=S.tut;if(!TUT[t]){S.tut=null;S.began=true;R={s:'home'};return}
 const at=q=>TUT.findIndex(x=>x[1]===`[data-a="${q}"]`),use=CARD_USE_GUIDE,buying=t<at('go:battle');
 // 연습 전투 중에 새로 열었으면 전투로 가는 단계부터 다시 해요.
 if(TUT[t][0]==='battle'){S.tut=at('go:battle');R={s:'home'};return}
 if(TUT[t][0]==='ses'){
  startSes('p',true);
  if(t===use)ses.sel='chip';
  if(t>use){
   ses.card='chip';
   ses.result=ses.results.chip=learningResult(`p:${ses.id}:${++ses.attempt}`,PRACTICE,'chip',ses.holdings);
   ses.used.chip=-ses.result.villageReturnPercent;
   ses.phase=t>at('finish')?'end':'show';
  }
  return;
 }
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
function tutorialLevels(){
 const labels=[won(LEVEL_KRW[0])+' <wbr>미만',won(LEVEL_KRW[0])+'<wbr>부터',won(LEVEL_KRW[1])+'<wbr>부터'];
 return `<span class="ff-tutorial-levels" role="group" aria-label="같은 종목의 평가금액별 건물 예시">${labels.map((label,i)=>
  `<span data-level="${i+1}">${shopArt('it',40,52,i+1)}<b>Lv.${i+1}</b><small>${label}</small></span>`).join('')}</span>`;
}
function coach(){
 cancelAnimationFrame(guideFrame);
 const t=currentGuide(),ph=$('.ff-phone');
 if(!ph)return;
 ph.querySelectorAll('.spot,.coach,.tutorial-footer,.tutorial-error,.tutorial-skip').forEach(el=>el.remove());
 if(guidedServer()){
  if(!orderPending&&!R.done)ph.insertAdjacentHTML('beforeend','<div class="tutorial-footer"><button type="button" class="tutorial-exit" data-a="leaveTutorial">나중에 이어하기</button></div>');
  if(tutorialError)ph.insertAdjacentHTML('beforeend',`<div class="tutorial-error" role="alert">${esc(tutorialError)}${btn('단계 다시 확인','begin')}</div>`);
  if(orderPending||tutorialError)return;
 }
 if(!guidedServer()&&S.tut!=null&&TUT[S.tut]?.[0]!=='recap')ph.insertAdjacentHTML('beforeend','<button type="button" class="tutorial-skip" data-a="skipTutorial">건너뛰기</button>');
 if(!t||t[0]!==R.s||(R.s==='ses'&&ses?.phase==='processing')||(R.s==='battle'&&raid?.tutorial&&['processing','reveal'].includes(raid.phase))||(R.s==='home'&&constructing))return;
 ph.querySelectorAll('.tut-lit').forEach(el=>el.classList.remove('tut-lit'));
 if(t[6])ph.querySelectorAll(t[6]).forEach(el=>el.classList.add('tut-lit'));
 ph.insertAdjacentHTML('beforeend',`<div aria-hidden="true" class="spot${t[4]?'':' do'}${t[5]?.includes('soft')?' soft':''}${t[0]==='recap'?' lite':''} none"></div>`);
 if(t[2])ph.insertAdjacentHTML('beforeend',`<div class="coach${t[5]?' coach--'+t[5].split(' ').join(' coach--'):''}" aria-live="polite">${km(t[3])}<div>${t[2]}${S.tut===4?tutorialLevels():''}${t[4]?'<button type="button" class="ff-tutorial-next">화면을 누르면 다음</button>':''}</div></div>`);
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
  // 강조 테두리는 대상 바깥으로 7px 나가요. 화면 끝에 붙은 대상은 그만큼 안으로 들여야 테두리가 다 보여요.
  const edge=7*k,inner={left:left+edge,top:top+edge,right:bounds.right-edge,bottom:bounds.bottom-edge};
  // 전투 결과 목록은 아래에 붙은 보상 버튼 밑으로 이어져서, 버튼 위까지만 둘러요.
  const claim=el?.matches('.raid-plays')&&ph.querySelector('[data-a="tutorialClaim"]');
  if(claim)inner.bottom=Math.min(inner.bottom,claim.getBoundingClientRect().top-edge);
  const r=el&&visibleGuideRect(el,ph,inner);
  const visible=!!(r?.width&&r.height);
  const x=visible?(r.left-left)/k:ph.clientWidth/2;
  const y=visible?(r.top-top)/k:(bounds.bottom-top)/k/2;
  const w=visible?r.width/k:0,h=visible?r.height/k:0;
  const limit=(bounds.bottom-top)/k;
  const ch=bubble?.offsetHeight??0;
  const chips=bubble?.classList.contains('coach--card')&&ph.querySelector('.scoutc');
  const coachTop=Math.max(8,chips?(chips.getBoundingClientRect().bottom-top)/k+8
   :visible?(y-ch-16>44&&!t[5]?.includes('below')?y-ch-16:Math.min(y+h+16,limit-ch-12)):y-ch/2+(t[5]?.includes('low')?110:0));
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
let pipStreet;
function mountStreet(){
 // 대전의 작은 창 마을은 메인 마을과 따로 붙여요.
 const pipRoot=$('.duel-pip .ff-street');
 if(pipRoot!==pipStreet?.root){
  pipStreet?.controller.abort();pipStreet=undefined;
  const pip=R.s==='battle'&&raid?.pip?.street;
  if(pipRoot&&pip){const controller=new AbortController();pipStreet={controller,root:pipRoot,...pip.mount(pipRoot,controller.signal)}}
 }
 const root=$('.ff-street:not(.duel-pip .ff-street)');
 if(root&&mountedStreet?.root===root)return;
 mountedStreet?.controller.abort();
 mountedStreet=undefined;
 if(!street||!root)return;
 const controller=new AbortController();
 mountedStreet={controller,root,...street.mount(root,controller.signal)};
}
// keep: 같은 화면의 숫자만 바꿔요. 마을 그림, 확대 상태, 열린 메뉴를 그대로 둬요.
let homeVillage;
function draw(keep) {
 attack();
 if(!connectedAccount&&S.tut==null){
  const best=bestTierIndex();
  if(best>(S.bestTier??0)){S.bestTier=best;save()}
 }
 const fxScreen = (R.s === 'self' && (R.fx || R.hit)) || (R.s === 'ses' && ['processing', 'show', 'end'].includes(ses?.phase)) || (R.s === 'battle' && ['processing', 'end', 'replay'].includes(raid?.phase));
 if (!fxScreen) stopFx();   // 연출 중인 화면(스트레스 테스트·모험 한 판)을 떠나거나 다른 카드로 돌아가면 연출을 지워요
 music(['map','ses','battle'].includes(R.s)?'battle':['trade','stock','order'].includes(R.s)?'shop':'town');   // 학습(지도·한 판)·전투는 전투 음악, 건물 상점(목록·종목·주문)은 상점 음악, 나머지는 마을 음악
 const previousHand=$('.battle-hand-row'), handScroll=previousHand?.scrollLeft, activeCard=previousHand?.contains(document.activeElement)?document.activeElement.dataset.card:null;
 const mapScroll=$('.ff-adventure-scroll')?.scrollTop;
 const friendScroll=$('.ff-home-dialog .ff-dialog-body')?.scrollTop;
 const previewKey=previewCard(liftedCard())?liftedCard():null;
 const raidHand=R.s==='battle';
 const previousCards=raidHand?undefined:snapshotPreviewHand(previousHand,previewKey);
 const previousPageScroll = $('.pg')?.scrollTop;
 const sheetSelector='.ff-sheet-full';
 const previousSheetScroll=$(sheetSelector)?.scrollTop;
 const previousMarketScroll=$('.ff-market-scroll')?.scrollTop;
 const previousShopGroups=$('.ff-shop-tools .grow')?.scrollLeft;
 const marketKind=$('.ff-market-stage')?.dataset.market;
 const activeMarket=$('.ff-market-modal')?.contains(document.activeElement)?document.activeElement.dataset.a:null;
 const previousOrderInfo=$('#ff-order-info-dialog');
 const orderInfoScroll=previousOrderInfo?.querySelector('.ff-dialog-body').scrollTop;
 const activeOrderInfo=previousOrderInfo?.contains(document.activeElement)?document.activeElement.dataset.a:null;
 const sameScreen = draw.last === R.s;
 const logPopup = R.s === 'log';
 const popup = logPopup || ['alerts','alertd','serverAttack','sentd','tier','friends','conf','info','quests'].includes(R.s) ? V[R.s]() : null;
 const home = R.s === 'home' || R.s === 'acct' || popup;

 street=undefined;
 const shell={revision:keep===true?revision:++revision,webview,toast:toastMsg};
 if(connectedAccount&&R.s==='start'&&(accountBusy||accountError))render({...shell,kind:'markup',markup:accountError?loadingMarkup('계좌를 불러오지 못했어요',btn('다시 시도','begin')):loadingMarkup('계좌를 불러오는 중이에요')});
 else if(home){
  const view=homeScreen();
  if(keep===true)view.village=homeVillage;else homeVillage=view.village;
  render({...shell,toast:toastInVillage?'':shell.toast,kind:'home',home:{...view,announcement:toastInVillage?toastMsg:undefined,dialog:popup?{
  ...popup,title:popup.title??(logPopup?'거래 내역':R.s==='friends'?'친구':R.s==='tier'?'티어':popup.back?(R.s==='sentd'||R.side==='atk'?'공격 상세':'받은 공격 상세'):'전투 기록'),
  dismiss:()=>{
   const from=R.s,code=R.c,back=(logPopup||from==='tier'||from==='info')&&R.from==='acct'?'acct':'home';
   nav({s:back});
   const trigger=from==='info'?`[data-a="info:${code}"]`:from==='friends'?'.ff-friends-tool':from==='tier'?'.tier':from==='quests'?'.ff-quest-tool':from==='conf'||logPopup?'.ff-menu-tool':'.bell';
   $(trigger)?.focus({preventScroll:true});
  },
 }:undefined}});
 }
 else if(R.s==='ses'||R.s==='battle')render({...shell,kind:'battle',battle:{...V[R.s](),sceneKey:R.s==='battle'?raid.s.id:ses.id}});
 else render({...shell,kind:'markup',markup:V[R.s]()});

 if (sameScreen && $('.pg')) $('.pg').scrollTop = previousPageScroll || 0;
 if(sameScreen&&R.s==='friends'&&friendScroll!=null) $('.ff-home-dialog .ff-dialog-body').scrollTop=friendScroll;
 const sameAssetSheet = logPopup&&draw.last==='acct' || R.s==='acct'&&draw.last==='log';
 if((sameScreen||sameAssetSheet)&&$(sheetSelector))$(sheetSelector).scrollTop=previousSheetScroll||0;
 const modal=$('.ff-market-modal'),marketScroll=$('.ff-market-scroll'),kind=$('.ff-market-stage')?.dataset.market;
 const orderInfo=$('#ff-order-info-dialog');
 if(modal){
  const groups=modal.querySelector('.ff-shop-tools .grow');
  if(groups&&sameScreen&&marketKind===kind&&previousShopGroups!=null)groups.scrollLeft=previousShopGroups;
  modal.querySelectorAll('.grow').forEach(fadeChips);
  if(R.scroll!=null){marketScroll.scrollTop=R.scroll;delete R.scroll}
  else if(kind===marketKind&&sameScreen)marketScroll.scrollTop=previousMarketScroll||0;
  if(S.tut==null&&!orderInfo){
   const action=R.focus||(kind===marketKind?activeMarket:null);
   const target=action&&modal.querySelector(`[data-a="${CSS.escape(action)}"]:not([disabled])`);
   (target||modal.querySelector('button:not([disabled])')||modal).focus({preventScroll:true});
   delete R.focus;
  }
 }
 if(orderInfo)openOrderInfoDialog(orderInfo,orderInfoScroll,activeOrderInfo);
 const map=$('.ff-adventure-scroll');
 if(map){
  if(mapScroll!=null&&!recenterMap)map.scrollTop=mapScroll;
  else{
   recenterMap=false;
   const current = cur() || STAGES.at(-1);
   const step=$('.ff-adventure-step[data-open=true]')||$(`[data-a="node:${current.id}"]`)?.closest('.ff-adventure-step');
   map.scrollTop=step?Math.max(0,stepTop(step)-map.clientHeight*.4):map.scrollHeight;
  }
 }
 draw.last = R.s;
 if(R.s==='tier')showTier(+($('.ff-tier-track')?.dataset.at??0));
 if(R.s==='quests'){const view=$('.ff-quest-view,.ff-quest-welcome');if(view)drawChests(view)}
 mountStreet();
 // 건물 이름표는 마을을 둘러보는 동안만 둬요. 카드를 쓰거나 결과가 뜨면 지워요.
 const inspectors=mountedStreet?.root.querySelector('.district-buildings:has([data-inspect])');
 if(inspectors){
  inspectors.inert=S.tut!=null||!(R.s==='visit'||R.s==='self'&&!R.hit&&!R.fx||R.s==='ses'&&ses?.phase==='pick'||R.s==='battle'&&['scout','pick'].includes(raid?.phase));
  if(inspectors.inert)mountedStreet.clearInspect();
 }
 const battleHeader=$('.ses .ff-battle-part:has(> .ff-hud)');
 if(battleHeader)battleHeader.inert=Boolean(R.s==='ses'&&['show','end'].includes(ses?.phase)&&!ses.server);
 // 건물 레벨업은 체결 결과에서만 보여요. 홈에서는 티어 변화만 확인해요.
 if(R.s==='home'&&S.tut==null&&(!connectedAccount||account)){
  checkProgress({key:KEY+'.progress',tier:tier(),stage:()=>$('.ff-stage'),quiet:quietHomeProgress});
  quietHomeProgress=false;
 }
 const nextHand=$('.battle-hand-row');
 if(nextHand&&raidHand){
  const previous=nextHand.querySelector('[data-lifted-card]');
  if(previous&&previous.dataset.liftedCard!==previewKey){
   delete previous.dataset.liftedCard;
   previous.firstElementChild.disabled=false;
  }
  if(previewKey){
   const button=nextHand.querySelector(`[data-card="${CSS.escape(previewKey)}"]`);
   if(button){
    button.parentElement.dataset.liftedCard=previewKey;
    button.disabled=true;
   }
  }
 }
 if(nextHand&&!previousHand)sfx('cardDeal',Math.min(5,nextHand.querySelectorAll('.attack-card-button').length||3));   // 손패가 새로 깔릴 때 '촤, 촤, 촥'
 if(nextHand&&previousHand&&nextHand!==previousHand){nextHand.scrollLeft=handScroll;if(activeCard)nextHand.querySelector(`[data-card="${CSS.escape(activeCard)}"]`)?.focus({preventScroll:true})}
 if(nextHand&&R.s==='ses'&&(S.tut!=null||!previousHand||ses.sel))center(ses.sel||ses.cards.find(c=>!Object.hasOwn(ses.used,c)),!!previousHand);
 // 들어 올린 카드는 자리를 비워 두므로 손패를 다시 가운데로 옮기지 않아요.
 if(nextHand&&R.s==='battle'&&!previousHand)center(raid.cards.find(c=>!raid.picked.includes(c)),false);
 const hintSpace=R.s==='ses'?placeHint():0;
 syncPreviewSelection($('.battle-preview-host'),previewKey,{origin:previewOrigin,previousCards,onPlay:playRaisedCard,onCancel:cancelRaisedCard,onFlip:flipTutorialCard,
  guideSpace:R.s==='ses'&&S.tut===CARD_USE_GUIDE?66:hintSpace});
 previewOrigin=null;
 coach();
 placeLoadingNotice();
 openTermDialog();

 const section = R.s === 'ses' ? 'map' : R.s;
 $$('#side [data-j]').forEach(button => button.setAttribute('aria-pressed', button.dataset.j === section));
 const market = $('#mk');
 if (market) market.textContent = '장 시간: ' + (S.market ? '열림' : '닫힘');
}
function markTier(track,index){
 track.dataset.index=index;
 [...track.children].forEach((card,i)=>card.toggleAttribute('data-focus',i===index));
 $$('.ff-tier-road button').forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));
 $$('.ff-tier-arrow').forEach((button,i)=>button.disabled=i?index>=track.children.length-1:index<=0);
 // 영웅 칸을 보면 승급 목표 대신 TOP 10을 보여요.
 const hero=track.children[index]?.dataset.tier==='영웅',top=$('.ff-tier-top'),goal=$('.ff-tier-goal');
 if(top&&goal){top.hidden=!hero;goal.hidden=hero}
 // 티어 보상은 내 티어 칸을 볼 때만 보여요.
 const rewards=$('.ff-tier-rewards');
 if(rewards)rewards.hidden=index!==+track.dataset.at;
}
function showTier(index,smooth){
 const track=$('.ff-tier-track');if(!track)return;
 const at=Math.max(0,Math.min(track.children.length-1,index)),card=track.children[at];
 track.scrollTo({left:card.offsetLeft-(track.clientWidth-card.offsetWidth)/2,behavior:smooth&&!matchMedia('(prefers-reduced-motion: reduce)').matches?'smooth':'auto'});
 markTier(track,at);
}
// 손가락으로 넘기면 아래 티어 줄과 화살표도 가운데 카드를 따라가요.
document.addEventListener('scroll',e=>{
 const track=e.target;
 if(!track.classList?.contains('ff-tier-track'))return;
 const middle=track.scrollLeft+track.clientWidth/2;
 const distance=card=>Math.abs(card.offsetLeft+card.offsetWidth/2-middle);
 const cards=[...track.children];
 markTier(track,cards.indexOf(cards.reduce((a,b)=>distance(b)<distance(a)?b:a)));
},true);
const stepTop=step=>step.offsetTop+step.parentElement.offsetTop;
function pickStage(id){
 if(R.s!=='map'||S.tut!=null)return;
 const find=()=>$(`[data-a="node:${CSS.escape(id)}"]`)?.closest('.ff-adventure-step');
 const map=$('.ff-adventure-scroll'),before=find(),offset=before&&map?stepTop(before)-map.scrollTop:null;
 R.m=R.m===+id?undefined:+id;draw();
 const next=$('.ff-adventure-scroll'),step=find();
 if(!next||!step)return;
 if(offset!=null)next.scrollTop=stepTop(step)-offset;
 // 시작 카드가 화면 가장자리에 걸리면 카드가 보이는 곳까지만 움직여요.
 const start=step.querySelector('.ff-adventure-start');
 if(start){
  const card=start.getBoundingClientRect(),viewport=next.getBoundingClientRect();
  const scale=viewport.height/next.clientHeight;
  const above=(card.top-viewport.top)/scale-12,below=(card.bottom-viewport.bottom)/scale+12;
  next.scrollTop+=Math.min(0,above)+Math.max(0,below);
 }
 step.querySelector('.ff-adventure-node').focus({preventScroll:true});
}
function center(card,smooth){if(!card)return;const row=$('.battle-hand-row'),el=row?.querySelector(`[data-card="${CSS.escape(card)}"]`)?.parentElement;if(!el)return;
 const a=row.getBoundingClientRect(),b=el.getBoundingClientRect(),k=a.width/row.offsetWidth;
 row.scrollTo({left:row.scrollLeft+(b.left+b.width/2-a.left-a.width/2)/k,behavior:smooth&&!matchMedia('(prefers-reduced-motion: reduce)').matches?'smooth':'auto'})}
function nav(r){
 if(orderPending||traveling)return;
 if(connectedAccount&&!account&&tutorial?.step==='done'&&['trade','stock','acct','map','battle'].includes(r.s))return connect();
 if(r.s==='battle')return travel();
 leaveRaid(raid);
 raid=null;
 if(connectedAccount&&r.s==='home'&&!account&&tutorial?.step==='done'){R={s:'start'};return connect()}
 if(connectedAccount&&r.s==='log'&&!safeOrders.busy&&!safeOrders.rows){
  safeOrders.busy=true;safeOrders.error=false;
  getOrders().then(rows=>{safeOrders.rows=rows},()=>{safeOrders.error=true}).finally(()=>{safeOrders.busy=false;if(R.s==='log')draw()});
 }
 if(r.s==='friends'){
  friendsError='';
  if(requestCount()&&r.tab==null)r.tab='req';
  refreshFriends();
 }
 if(connectedAccount&&r.s==='alerts'&&R.s!=='serverAttack'){
  received=undefined;receivedError=false;
  loadReceived(); // 응답이 올 때는 아래에서 R이 종 화면으로 바뀐 뒤라, 목록을 그리고 배지를 지워요
 }
 toastMsg='';R=r;save();draw();
 if(connectedAccount&&r.s==='map'&&S.tut==null)refreshQuests();
}
function toast(a,b='',nearVillage=false){
 toastInVillage=nearVillage;
 toastMsg=`<div class="toast${nearVillage?' ff-tutorial-welcome':''}" role="status"><span>${a}</span>${b?`<span>${b}</span>`:''}</div>`;
 draw(nearVillage);clearTimeout(toast.t);toast.t=setTimeout(()=>{toastMsg='';$('.toast')?.remove()},2600);
}
// 모험을 하나 깰 때마다 시세가 조금 움직인다(시제품)
function tick(){const k=Object.keys(S.done).length;BASE.forEach((c,i)=>{if(c==='gk'||live.has(c))return;const m=((i*7+k*5)%9-3.4)/100;S.px[c]=Math.max(100,Math.round(S.px[c]*(1+m)/100)*100)})}
let quietHomeProgress=false;
let constructing=null;   // 처음 산 종목의 건물이 지어지는 동안(그동안 튜토리얼 말풍선을 미뤄요)
// ── 퀘스트(subquests.js): 단계마다 퀘스트 5개를 모두 깨면 그 단계의 상자를 받아요. 진행은 S.sq에 저장해요.
const subqCtx=()=>({
 stages:STAGES,total:account?.total??tot(),
 held:held().filter(h=>h.k!=='gk'&&h.s!=='etf').map(h=>({k:h.k,s:h.s})),
 // 티어 보상: 가장 높았던 티어까지 첫 달성 상자, 한국 시간 기준 이번 달 상자
 tier:{best:bestTierIndex(),now:Math.max(0,TIERS.indexOf(tier())),month:new Date(Date.now()+9*36e5).toISOString().slice(0,7)},
});
function subqNotify(fresh){
 if(!fresh.length)return;
 save();
 if(R.s==='start'||S.tut!=null)return;
 const all=claimableStage(questState(S),subqCtx())>=0;
 toast(all?'퀘스트를 모두 깼어요!':'퀘스트를 깼어요',all?'퀘스트에서 상자를 받아 가세요':fresh.length>1?`${esc(fresh[0].text)} 외 ${fresh.length-1}개`:esc(fresh[0].text));
}
// 지금 상태(깬 마을·보유 종목·총자산)로 새로 깬 퀘스트를 기록해요. quiet면 알림 없이 저장만 해요.
function subqSync({quiet=false,delay=0}={}){
 if(S.tut!=null)return;
 const run=()=>{const fresh=syncLive(questState(S),subqCtx());if(quiet){if(fresh.length)save()}else subqNotify(fresh)};
 delay?setTimeout(run,delay):run();
}
// 모의 화면은 예시 지표, 실제 계정은 종목 정보(GET /stocks/{symbol}/info)로 조건을 봐요.
async function subqInfo(key){
 if(!connectedAccount)return sampleInfo(key,BASE.filter(k=>k!=='gk'&&STOCKS[k][1]===STOCKS[key]?.[1]));
 const code=STOCKS[key]?.[4],cached=code&&infos[code];
 if(cached?.data&&Date.now()-cached.at<600000)return cached.data;
 if(!code)return null;
 try{const data=await getStockInfo(code);infos[code]={data,at:Date.now()};return data}catch{return null}
}
async function subqTrade({side,key,profit=0}){
 if(S.tut!=null||!STOCKS[key])return;
 if(connectedAccount)return loadServerBoxes({notify:true}); // 서버가 매수·매도를 보고 판정해요
 const state=questState(S);
 const fresh=side==='sell'?recordSell(state,profit):recordBuy(state,await subqInfo(key)??{});
 subqNotify([...fresh,...syncLive(state,subqCtx())]);
}
function subqBattle(stars){
 if(S.tut!=null||!Number.isFinite(stars))return;
 if(connectedAccount)return void loadServerBoxes({notify:true}).catch(()=>{});
 const state=questState(S);
 subqNotify([...recordBattle(state,stars),...syncLive(state,subqCtx())]);
}
function openQuests(){
 const state=questState(S);
 if(state.welcome==='new')state.welcome='seen';
 subqSync({quiet:true});
 nav({s:'quests',from:'home'});
 if(connectedAccount&&account)loadServerBoxes().then(()=>{if(R.s==='quests')draw()},()=>{});
}
// 실제 계정: 퀘스트 판정과 받은 상자는 서버 값(GET /subquests, /tier/boxes)을 써요.
async function loadServerBoxes({notify=false}={}){
 const [rows,boxes]=await Promise.all([getSubquests(),getTierBoxes()]);
 const state=questState(S),fresh=applyServer(state,rows);
 applyTierServer(state,boxes,subqCtx().tier.month);
 if(notify)subqNotify(fresh);else save();
 return {rows,boxes};
}
// 응답이 영영 안 와도 로딩 화면에 갇히지 않게 15초에서 끊어요.
const inTime=promise=>new Promise((ok,fail)=>{const timer=setTimeout(fail,15000,new Error('timeout'));promise.then(ok,fail).finally(()=>clearTimeout(timer))});
const NO_STOCK=['지금은 이 상자에서 나올 종목이 없어요','잠시 뒤에 다시 열어 보세요'];
const BOX_FAILED=['상자를 열지 못했어요','잠시 뒤에 다시 해 보세요'];
// 상자를 열면 서버가 종목을 골라 마을에 1주 넣어요. 지급은 됐는데 응답만 끊길 수 있어서,
// 실패하면 다시 열지(POST) 않고 상자 목록을 한 번 읽어(GET) 확인해요. 보유 종목·현금·티어는 afterServerBox 가 다시 불러와요.
async function openServerBox(open,find){
 try{
  const box=await inTime(open());
  if(!box)throw new Error('empty box');
  return {box};
 }catch(error){
  const status=error instanceof ApiError?error.status:0;
  const server=await inTime(loadServerBoxes()).catch(()=>null);
  const box=status!==409&&server&&find(server);
  if(box)return {box};
  return {fail:status===503?NO_STOCK:status===409?['이 상자는 지금 열 수 없어요','이미 열었거나 아직 조건을 채우지 않았어요']:BOX_FAILED};
 }
}
const boxReward=box=>{const key=keyOf(box.symbol)??box.symbol;return {key,code:box.symbol,name:box.name,price:Number(box.price)}};
async function afterServerBox(){
 await loadAccount().catch(()=>{});
 await loadServerBoxes().catch(()=>{});
}
V.quests=()=>{const state=questState(S);
 return welcomePending(state)?{title:'환영 선물',body:welcomeView()}:{title:'퀘스트',body:questView(state,subqCtx(),R.qs,R.qhelp)}};
// 환영 선물은 브론즈 첫 달성 상자(f0)예요. 닫으면 같은 창이 퀘스트로 바뀌어 다음에 할 일이 보여요.
function claimWelcome(){
 if(boxBusy||R.s!=='quests'||!welcomePending(questState(S)))return;
 const tc=subqCtx().tier;
 return claimReward({
  rank:0,
  open:()=>openTierBox('f0'),
  find:server=>server.boxes.find(row=>row.box==='f0'),
  record:reward=>recordTierClaim(questState(S),{id:'f0',rank:0,kind:'first'},tc,reward),
  closed:received=>{
   if(received)subqSync({quiet:true});
   if(R.s!=='quests')return;
   draw();
   if(welcomePending(questState(S)))return;
   $('.ff-quest-view')?.classList.add('is-first');
   $('.ff-quest-road [aria-pressed="true"]')?.focus({preventScroll:true});
  },
 });
}
// 상자에서 나올 수 있는 종목: 게임에 있는 일반 종목 중 지금 1주 가격이 그 상자 구간에 드는 것(굳건주식·ETF 제외).
// 브론즈(1~3만 원)처럼 목록에 맞는 종목이 없거나 적은 구간이 있어서 예시 종목을 더해요(실제 계정은 서버가 골라요).
const BOX_EXTRA=[['LG디스플레이','it','034220',11800],['삼성중공업','industrial','010140',19500],['대한항공','mobility','003490',23500],['삼성전기','it','009150',152000],['KT&G','consumer','033780',142000],['현대모비스','mobility','012330',355000],['삼성SDI','industrial','006400',385000],['LG에너지솔루션','industrial','373220',510000]];
async function boxPool(stage){
 const need=[];
 for(const [name,sector,code,price] of BOX_EXTRA){
  const key=keyOf(code)??code;
  STOCKS[key]??=[name,sector,price,0,code];
  // 모의 게임을 처음부터 다시 해도 가격과 이름이 저장에 남아야, 받은 주식이 새로고침 뒤에도 보여요.
  S.px[key]??=STOCKS[key][2];
  if(key===code)(S.meta??={})[key]??=[name,sector];
  if(connectedAccount&&!live.has(key))need.push(key);
 }
 if(need.length)await new Promise(done=>{const wait=setTimeout(done,4000);requestQuotes(need,()=>{clearTimeout(wait);done()})});
 const [low,high]=boxRange(stage);
 return Object.keys(STOCKS).filter(k=>k!=='gk'&&STOCKS[k][4]&&STOCKS[k][1]!=='etf'&&(!connectedAccount||live.has(k))&&S.px[k]>=low&&S.px[k]<=high)
  .map(k=>({key:k,name:STOCKS[k][0],code:STOCKS[k][4],price:S.px[k]}));
}
let boxBusy=false;
// '상자 받기' 한 번의 흐름: 누르자마자 상자 화면(로딩)을 띄우고, 종목이 정해지면 상자를 보여줘요.
// 실제 계정은 서버가 열어 준 순간 지급이 끝나고, 모의 화면은 상자를 누르는 순간 지급해요.
async function claimReward({rank,open,find,record,closed}){
 boxBusy=true;
 let reward,received=false;
 const receive=()=>{
  if(received)return;
  received=true;
  record(reward);
  if(!connectedAccount){const h=S.hold[reward.key];S.hold[reward.key]=h?{q:h.q+1,a:(h.q*h.a+reward.price)/(h.q+1)}:{q:1,a:reward.price}}
  save();
 };
 const chest=openRewardChest({rank,onOpen:receive,onClose:()=>closed(received)});
 try{
  if(connectedAccount){
   const {box,fail}=await openServerBox(open,find);
   if(!box)return chest.fail(...fail);
   reward=boxReward(box);
   receive();
   // 상자가 떠 있는 동안에는 뒤 화면을 새로 그리지 않아요(닫을 때 그려요).
   afterServerBox().then(()=>{if(!$('#ff-unboxing'))draw()});
  }else{
   const pool=await boxPool(rank);
   reward=pool[Math.floor(Math.random()*pool.length)];
   if(!reward)return chest.fail(...NO_STOCK);
  }
  const shown=chest.ready({reward,note:connectedAccount?'마을에 건물로 들어갔어요.':'',granted:connectedAccount});
  if(!shown&&connectedAccount)toast(`${esc(reward.name)} 1주를 받았어요`,'마을에 건물로 들어갔어요.');
 }catch{
  chest.fail(...BOX_FAILED);
 }finally{boxBusy=false}
}
function claimBox(stage){
 if(boxBusy||R.s!=='quests'||claimableStage(questState(S),subqCtx())!==stage)return;
 return claimReward({
  rank:stage,
  open:()=>openSubquestBox(stage+1).then(row=>row?.box),
  find:server=>server.rows.find(row=>row.stage===stage+1)?.box,
  record:reward=>recordClaim(questState(S),stage,reward),
  closed:received=>{
   if(received){subqSync({quiet:true});R.qs=Math.min(stage+1,5)}
   if(R.s==='quests'){draw();$('.ff-quest-road [aria-pressed="true"]')?.focus({preventScroll:true})}
  },
 });
}
// 티어 보상 상자('f3' = 3번 티어 첫 달성, 'm' = 이번 달 월간). 상자 구간은 그 티어의 단계 상자와 같아요.
function claimTierBox(id){
 if(boxBusy||R.s!=='tier')return;
 const tc=subqCtx().tier,item=tierRewards(questState(S),tc).find(row=>row.id===id);
 if(!item||item.claimed)return;
 const first=item.kind==='first';
 return claimReward({
  rank:item.rank,
  open:()=>openTierBox(first?item.id:'m'),
  find:server=>server.boxes.find(row=>row.box===(first?item.id:'m'+tc.month)),
  record:reward=>recordTierClaim(questState(S),item,tc,reward),
  closed:received=>{
   if(received)subqSync({quiet:true});
   if(R.s==='tier'){draw();$('.ff-tier-rewards button')?.focus({preventScroll:true})}
  },
 });
}
function flipTutorialCard(showingBack){
 const z=R.s==='ses'?ses:R.s==='battle'&&raid?.tutorial?raid:null;
 if(!showingBack||!z||S.tut!==CARD_USE_GUIDE||!z.sel||z.readCard)return;
 z.readCard=true;
 coach();
}
function playRaisedCard(){
 const run=previewBattle(),route=R,key=liftedCard();
 if(!previewCard(key)||previewCardPlaying()||run?.portfolio)return false;
 if((R.s==='ses'||R.s==='battle'&&run?.tutorial)&&S.tut===CARD_USE_GUIDE&&!run.readCard)return false;
 // 카드가 날아가는 동안에는 튜토리얼 표시를 걷어요.
 $$('.spot,.coach').forEach(el=>el.remove());
 const flight=animatePreviewUse();
 if(R.s==='battle'||run?.quest)void playRaid(flight);
 else void flight.then(landed=>{
  if(!landed||route!==R||key!==liftedCard())return;
  return R.s==='self'?A.selfuse():run.server?playLivePractice():playCard();
 });
 return true;
}
function cancelRaisedCard(){
 const code=liftedCard();
 if(!code||previewCardPlaying())return false;
 if((R.s==='ses'||R.s==='battle'&&raid?.tutorial)&&S.tut===CARD_USE_GUIDE){S.tut=CARD_PICK_GUIDE;save()}
 if(R.s==='self')R.f=null;else previewBattle().sel=null;
 draw();
 $(`.battle-hand-row [data-card="${CSS.escape(code)}"]`)?.focus({preventScroll:true});
 return true;
}
const A={
 vlight:mode=>{
  if(!Object.hasOwn(lightModes,mode))return;
  villageLight=mode;previewLight=null;
  try{localStorage.setItem('ff-village-light',mode)}catch{}
  const url=new URL(location.href);url.searchParams.delete('time');history.replaceState(history.state,'',url);
  syncVillageLight();save();draw();
  $(`[data-a="vlight:${mode}"]`)?.focus({preventScroll:true});
 },
 serverAttack:id=>loadDestination('결과를 불러오는 중이에요',async()=>({s:'serverAttack',id,...await attackLog(id)})),
 sentAttack:id=>loadDestination('결과를 불러오는 중이에요',async()=>({s:'serverAttack',id,side:'atk',...await attackLog(id)})),
 sentd:i=>{if(loadSent()[+i])nav({s:'sentd',i:+i})},
 alertTab:tab=>{
  if(R.s!=='alerts'){nav({s:'alerts',tab:tab==='atk'?'atk':'def'});return}
  R.tab=tab==='atk'?'atk':'def';draw();
  $(`[data-a="alertTab:${R.tab}"]`)?.focus({preventScroll:true});
 },
 visitFriend:name=>visitFriend(name),
 fightFriend:name=>travel(name),
 openDuel:id=>openDuel(id),
 askDuel:name=>{if(!traveling)changeDuel('request',name)},
 acceptDuel:id=>changeDuel('accept',id),
 dropDuel:id=>changeDuel('drop',id),
 duelCancel:async()=>{
  const z=raid;
  if(!z?.duel||z.busy)return;
  z.busy=true;draw();
  try{await dropDuel(z.duel.id);duels=duels.filter(d=>d.id!==z.duel.id);nav({s:'friends',tab:'req'})}
  catch(error){if(raid===z)toast(error.status===409?'상대가 이미 수락했어요':'요청을 취소하지 못했어요')}   // 수락됐으면 다음 확인 때 내 차례로 넘어가요
  finally{z.busy=false;if(raid===z)draw()}
 },
 duelPeek:()=>{
  const z=raid;
  if(!z?.duel||z.phase!=='watch'||!z.pip)return;
  showDuelVillage(z,z.pip.owner);draw();
 },
 duelTab:i=>{if(raid?.phase!=='end')return;raid.tab=+i;draw();$(`[data-a="duelTab:${+i}"]`)?.focus({preventScroll:true})},
 duelRematch:answer=>duelAction(id=>duelRematch(id,answer==='yes'),'답을 보내지 못했어요. 다시 시도해 주세요'),
 duelForfeit:async step=>{
  const z=raid;
  if(R.s!=='battle'||!z?.duel||z.busy||z.phase==='end')return;
  if(step==='ask'||step==='no'){
   z.confirmForfeit=step==='ask';z.forfeitError=false;draw();
   $(step==='ask'?'.duel-forfeit button':'[data-a="duelForfeit:ask"]')?.focus({preventScroll:true});
   return;
  }
  if(step!=='yes'||!z.confirmForfeit)return;
  z.busy=true;z.forfeitError=false;draw();
  $('.duel-forfeit')?.focus({preventScroll:true});
  try{
   await forfeitDuel(z.duel.id);
   duels=duels.filter(d=>d.id!==z.duel.id);
   if(raid===z)nav({s:'home'});
  }catch{
   if(raid===z){z.busy=false;z.forfeitError=true;draw();$('.duel-forfeit button')?.focus({preventScroll:true})}
  }
 },
 revenge:name=>travel(name,true),
 acceptFriend:name=>changeFriend('accept',name),
 removeFriend:name=>changeFriend('drop',name), // 받은 요청 거절, 보낸 요청 취소
 friendTab:tab=>{
  if(R.s!=='friends')return;
  R.tab=tab;delete R.remove;friendsError='';draw();
  $(`[data-a="friendTab:${tab==='req'?'req':'list'}"]`)?.focus({preventScroll:true});
 },
 tierGo:i=>showTier(+i,true),
 tierMove:d=>showTier(+($('.ff-tier-track')?.dataset.index??0)+ +d,true),
 questStage:i=>{if(R.s!=='quests'||!/^[0-5]$/.test(i))return;R.qs=+i;draw();$(`.ff-quest-road [data-a="questStage:${i}"]`)?.focus({preventScroll:true})},
 questClaim:i=>claimBox(+i),
 welcomeClaim:()=>claimWelcome(),
 tierClaim:id=>claimTierBox(id),
 questHelp:id=>{
  if(R.s!=='quests')return;
  const was=R.qhelp;R.qhelp=id||null;draw();
  const target=id?$('.ff-quest-help .ff-btn--pri'):$(`[data-a="questHelp:${was}"]`)??$('.ff-quest-road [aria-pressed="true"]');
  target?.focus({preventScroll:true});
 },
 askRemoveFriend:name=>{
  if(R.s!=='friends'||friendsBusy||!friends?.friends.some(row=>row.nickname===name))return;
  R.remove=name;draw();
  $('[data-a="cancelRemoveFriend"]')?.focus();
 },
 cancelRemoveFriend:()=>{
  const name=R.remove;
  delete R.remove;draw();
  $(`[data-a="${CSS.escape('askRemoveFriend:'+name)}"]`)?.focus();
 },
 confirmRemoveFriend:async()=>{
  if(R.s!=='friends'||friendsBusy||!R.remove)return;
  const route=R,name=R.remove;
  delete R.remove;
  await changeFriend('remove',name);
  if(R===route)$('[data-a="askRemoveFriend:'+CSS.escape(name)+'"]')?.focus({preventScroll:true});
 },
 retryCards:()=>{cardsError=false;draw()},
 retryAlerts:()=>nav({s:'alerts'}),retryTop:()=>loadHeroTop(),
 changePush:async()=>{
  if(pushBusy||!connectedAccount)return;
  const route=R;
  pushBusy=true;pushMessage='';draw(true);
  try{
   if(pushEnabled())await disablePush();
   else if(!await enablePush())pushMessage='알림 권한을 허용해 주세요.';
  }catch{pushMessage='알림 설정을 완료하지 못했어요. 잠시 후 다시 시도해 주세요.'}
  finally{pushBusy=false;if(R===route){draw(true);$('[data-a="changePush"]')?.focus({preventScroll:true})}}
 },
 retryOrders:()=>nav({s:'log',from:R.from}),
go:s=>{
 if((s==='log'||s==='tier')&&S.tut==null){nav({s,from:R.s==='acct'?'acct':'home'});if(s==='tier')loadHeroTop();return}
 if(s==='quests'&&S.tut==null)return openQuests();
 if(s==='trade'&&guidedServer()&&tutorial.step==='start')return tutorialAction('start',()=>advanceTutorial('start'),()=>{S.tut=2;R={s:'trade'}});
 if(s==='home'&&R.s==='home')return;
 if(s==='map'&&ses){const m=ses.s.id;ses=null;return nav({s,m})}
 if(s==='trade'&&R.s==='stock')return nav({s,focus:'kind:'+R.k});
 const focus=s==='home'&&R.s==='trade'?'.acts [data-a="go:trade"]':null;
 nav({s});if(focus)$(focus)?.focus({preventScroll:true});
},back:s=>nav({s,custom:R.custom}),close:()=>{if(orderPending)return;if(R.s==='order')return A.cancelOrder();if(R.s==='trade')return A.go('home');if(R.s==='stock')return A.go('trade');const q=R.quit;delete R.o;delete R.n;delete R.orderError;delete R.done;delete R.quit;delete R.acc;draw();if(q&&ses?.phase==='processing')revealCard(ses)},
leaveTutorial:()=>signOut(),
begin:()=>{if(connectedAccount)return connect();const m=S.market;S=fresh();S.market=m;S.began=true;S.tut=0;nav({s:'home'})},
soon:()=>toast('공격은 준비 중이에요'),alertd:i=>{if(S.atks?.[i])S.atks[i].seen=true;nav({s:'alertd',i:+i})},retest:f=>nav({s:'self',f}),
bld:(x,e)=>{
 const c=e.dataset.k||Object.keys(STOCKS).find(k=>STOCKS[k][0]===e.dataset.v);
 if(R.s==='home'&&S.tut==null)return mountedStreet.selectHome(e.getAttribute('aria-pressed')==='true'?undefined:c);
 if(S.tut!=null&&S.hold[c])nav({s:'stock',c,from:'go:home'});
},
stock:c=>{if(c==='gk'&&S.tut!=null)nav({s:'stock',c,o:'buy',n:1,from:'go:trade'})},
tutorialSector:()=>{if(R.s==='trade'&&S.tut===2){R.practiceSector=true;draw()}},
held:c=>{
 if(S.tut!=null)return;
 nav({s:'acct'});
 // 시트가 올라온 뒤 그 종목 행으로 스크롤
 setTimeout(()=>{const row=[...document.querySelectorAll('.ff-sheet-full .ff-acct-row')].find(el=>el.dataset.code===c);row?.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})},320);
},
info:c=>{if(S.tut==null&&STOCKS[c])nav({s:'info',c,infoTab:'sum',term:null,from:R.s==='acct'?'acct':'home'})},
infoTab:tab=>{if(Object.hasOwn(INFO_TABS,tab)){R.infoTab=tab;R.term=null;draw()}},
term:key=>{if(!Object.hasOwn(INFO_TERMS,key))return;R.term=R.term===key?null:key;draw();if(!R.term)$(`.ff-info-body [data-a="term:${key}"]`)?.focus({preventScroll:true})},
infoRetry:c=>{const code=infoSymbol(c);if(code){delete infos[code];draw()}},
orderInfo:()=>{if(R.s==='order'&&!R.done){R.infoOpen=true;R.infoTab='sum';R.term=null;draw()}},
closeOrderInfo:()=>{if(R.s==='order'&&R.infoOpen){R.infoOpen=false;R.term=null;R.focus='orderInfo';draw()}},
quick:v=>{const [o,c]=v.split(':');if(S.tut==null&&STOCKS[c]&&!orderPending)homeOrder(c,o)},
kind:k=>{resetLists();nav({s:'stock',k})},
grp:g=>{R.g=g;R.scroll=0;R.focus='grp:'+g;resetLists();draw()},
sort:key=>{if(!Object.hasOwn(SORTS,key)||key===shopSort)return;shopSort=key;R.scroll=0;R.focus='sort:'+key;resetLists();draw()},
more:()=>{const key=listKey();more(key);redrawList(key)},
period:key=>{
 if(!Object.hasOwn(PERIODS,key)||!R.c)return;
 R.period=key;
 $$('.ff-period button').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.a==='period:'+key)));
 const body=$('.ff-order-chart-body');if(body)body.innerHTML=chart(R.c);
},
order:o=>{if(S.tut==null||orderPending||R.o===o)return;R.o=o;R.n=1;delete R.orderError;draw()},
cancelOrder:()=>{
 if(orderPending||!R.returnTo||R.done)return;
 const {c,o,returnTo}=R,action='quick:'+o+':'+c;
 nav({...returnTo,focus:action});
 if(R.s==='acct')$(`[data-a="${CSS.escape(action)}"]`)?.focus();
 if(R.s==='home'){
  mountedStreet?.selectHome(returnTo.building??c);
  $(`.vmembers [data-a="${CSS.escape(action)}"]`)?.focus({preventScroll:true});
 }
},
finishOrder:()=>{
 if(!R.done||orderPending)return;
 const built=R.done.first&&!R.done.sell?R.c:null;
 quietHomeProgress=true;
 nav({s:'home'});
 // 처음 산 종목은 마을의 그 자리에서 건물이 지어지는 모습을 보여 줘요.
 // 튜토리얼은 이 클릭 뒤에 화면을 한 번 더 그려서(마을을 새로 붙여요) 그다음에 짓기 시작해요.
 // 건물이 다 지어진 뒤에 다음 안내('종목 하나가 건물 한 채예요')를 띄워요.
 if(built&&R.s==='home'){
  const building=constructing=pause(0)
   .then(()=>R.s==='home'&&mountedStreet?Promise.race([mountedStreet.construct(built),pause(6000)]):null).catch(()=>{});
  building.then(()=>{if(constructing!==building)return;constructing=null;if(R.s==='home')coach()});
 }
 $('.acts [data-a="go:trade"]')?.focus({preventScroll:true});
},
qty:v=>{
 if(orderPending||!R.o)return;
 delete R.orderError;
 R.n=v==='max'?Math.max(1,orderMax(R.c,R.o==='sell')):v==='min'?1:Math.max(1,Math.min(MAX_ORDER_QTY,R.n+Number(v)));
 draw();
},
fill:()=>{
 if(guidedServer())return tutorialOrder();
 if(connectedAccount)return placeOrder();
 if(!R.o||orderIssue(R))return;
 const {c,n:q,o}=R,p=S.px[c],sell=o==='sell',h=S.hold[c],a=q*p,n=STOCKS[c][0];
 const growth=orderGrowth(ownedQty(c),sell?-q:q,p);
 let pl;
 if(sell){
  pl=q*(p-h.a);S.cash+=a;h.q-=q;
  if(!h.q)delete S.hold[c];
  S.real+=pl;
 }else{
  S.cash-=a;
  S.hold[c]=h?{q:h.q+q,a:(h.q*h.a+a)/(h.q+q)}:{q,a:p};
 }
 S.log.unshift({n,q,a,t:sell?'매도':'매수',...(sell?{pl}:{})});
 sfx(sell?'sell':'buy');
 nav(S.tut!=null?{s:'home'}:{s:'order',c,done:{sell,first:!h,n,q,p,a,pl,cost:sell?h.a:undefined,left:ownedQty(c),avg:S.hold[c]?.a,growth}});
 subqTrade({side:o,key:c,profit:pl??0}).catch(()=>{});
},
rename:()=>{S.name=NAMES[(NAMES.indexOf(S.name)+1)%NAMES.length];draw()},confok:()=>{
 const name=$('#nm').value.trim();
 if(name)S.name=name;
 const welcome=S.log.length<3;
 nav({s:'home'});
 if(welcome)toast(`${esc(S.name)}에 온 걸 환영해요`,'',true);
 else toast('저장했어요');
},

lessonRetry:()=>{const z=ses;if(!lessonOf(z)||z.phase!=='wrong')return;mountedStreet?.resetDamage();Object.assign(z,{phase:'pick',detail:false,seen:false,card:null,result:null,fx:null});draw();$('.battle-hand-row [data-a^="pick:"]')?.focus({preventScroll:true})},
explainNext:()=>{if(ses?.phase!=='explain')return;ses.phase='pick';draw();$('.battle-hand-row [data-a^="pick:"]')?.focus({preventScroll:true})},
pick:(c,button)=>{
 if(previewCardPlaying())return;
 if(R.s==='battle'){if(raid?.phase!=='pick'||raid.portfolio||!raid.cards.includes(c)||raid.picked.includes(c))return;if(raid.tutorial&&S.tut!=null){if(raid.sel!==c)raid.readCard=false;S.tut=CARD_USE_GUIDE}raid.sel=c}
 else if(R.s==='self'){if(R.hit)return;R.f=c}
 else if(ses?.phase==='pick'&&!ses.portfolio&&ses.cards.includes(c)&&!Object.hasOwn(ses.used,c)&&!ses.picked?.includes(c)&&!R.quit){
  if(ses.sel!==c)ses.readCard=false;
  ses.sel=c;
  if(ses.server)S.tut=CARD_USE_GUIDE;
 }
 else return;
 const z=previewBattle();
 if((z?.owner||z?.quest)&&z.preview?.card!==c){
  z.preview={card:c,result:stressTest(c,z.positions).catch(()=>null)};
 }
 if(button.matches('.attack-card-button'))previewOrigin={rect:button.getBoundingClientRect(),keyboard:button.matches(':focus-visible')};
 draw();
},selfuse:()=>{if(!R.f||R.fx||R.hit)return;const run=R,f=R.f;clearTimeout(timer);stopFx();R.fx=1;draw();
 // 실제 계정은 서버 결과가 와야 어느 건물이 얼마나 맞는지 알아서, 결과를 받은 뒤 연출을 돌려요
 const req=connectedAccount?selfTest(f):Promise.resolve();
 req.then(()=>{if(R!==run)return;const sc=connectedAccount?selfRun?.card:null;
  const mine=fx=playAttack({stage:()=>$('.ff-stage'),card:f,key:connectedAccount?serverCardKey(f):undefined,type:sc?.category,name:sc?.name,targets:connectedAccount?held().map(h=>({id:h.k,loss:-selfRun.imp(h.k)})):fxTargets(f)});draw();
  return mine.done.then(()=>{if(R!==run||fx!==mine)return;delete R.fx;R.hit=1;draw();mine.aftermath();timer=setTimeout(()=>{if(R===run)nav({s:'selfr',f})},2200)})},
 ()=>{if(R===run){delete R.fx;toast('결과를 불러오지 못했어요');draw()}})},
node:id=>pickStage(id),play:id=>{if(R.s==='map'&&String(selectedStage()?.id)===id&&(id==='p'||open(+id))){if(guidedServer())startLivePractice();else startSes(id)}},quit:()=>{if(S.tut!=null)return;if(ses.phase!=='processing'&&!(ses.quest?ses.picked:Object.keys(ses.used)).length)return A.go('map');R.quit=1;draw();$('[data-a="close"].ff-btn')?.focus()},
use:playCard,tutorialUse:playLivePractice,
raidStart:async()=>{
 const z=raid;
 if(z?.phase!=='scout'||z.reserving||z.portfolio)return;
 if(z.owner){
  z.reserving=true;draw();
  try{
   const {reservation_id}=await reserveRaid(z.owner);
   z.reservation=reservation_id;
   if(raid!==z||R.s!=='battle'||traveling){leaveRaid(z);return}
  }catch(error){
   if(raid===z)toast(error.status===409?'이미 전투 중인 마을이에요. 다른 마을을 찾아보세요.':'전투를 시작하지 못했어요. 다시 시도해 주세요.');
   return;
  }finally{z.reserving=false;if(raid===z)draw()}
 }
 z.phase='pick';draw();$('[data-a^="pick:"]')?.focus({preventScroll:true});
},
raidBack:()=>{if(raid?.phase!=='pick'||raid.picked.length)return;leaveRaid(raid);raid.phase='scout';raid.sel=null;raid.portfolio=false;draw();$('[data-a="raidStart"]')?.focus({preventScroll:true})},
raidNext:()=>travel(),raidUse:()=>playRaid(),
tutorialClaim:()=>{
 const z=raid;
 if(!z?.tutorial||z.phase!=='end'||z.claiming)return;
 S.tut=TUT_CLAIM;   // 실패하면 이 버튼부터 다시 눌러요
 const home=()=>{raid=null;S.tut=tutorialCheckpoint.sell.guide;R={s:'home'};save()};
 if(!connectedAccount){S.cash+=1e7;S.px.gk=11000;home();draw();return}
 z.claiming=true;
 // 보상은 서버 튜토리얼 공격으로 받아요(이 단계에서 받은 손패 카드 한 장을 보내요).
 return tutorialAction('attack',()=>playTutorial(tutorialCards[0]?.code??z.picked[0]),result=>{
  home();toast('연습 보상을 받았어요','+'+won(Number(result.reward??TUTORIAL_REWARD)));
 }).finally(()=>{z.claiming=false});
},
raidSheet:()=>{if(sheetDragged){sheetDragged=false;return}if(raid)setSheetPeek(!raid.sheetPeek)},
raidPortfolio:()=>{
 const z=R.s==='battle'?raid:R.s==='ses'&&S.tut==null&&!ses?.server?ses:null;
 if(!z||z.phase==='processing'||z.detail||z.reserving||previewCardPlaying())return;
 z.portfolio=!z.portfolio;draw();
 $('.ff-raid-chevron')?.focus({preventScroll:true});
},
detail:()=>{
 const result=R.s==='battle'?raid:R.s==='ses'?ses:null;
 if(!result||result.server||!['end','show'].includes(result.phase)||R.quit)return;
 result.detail=!result.detail;
 draw();
 $(result.detail?'.detp button':'.ses .detb')?.focus({preventScroll:true});
},restartStage:()=>{if(ses?.phase==='end')startSes(ses.s.id)},
again:()=>{if(!ses||!['end','show'].includes(ses.phase)||R.quit)return;if(Object.keys(ses.used).length>=ses.cards.length)return;mountedStreet?.resetDamage();Object.assign(ses,{phase:'pick',detail:false,seen:false,card:null,result:null,line:ses.s.tip});draw();$('[data-a^="pick:"]')?.focus()},
finish:()=>{if(ses?.server&&ses.phase==='show'){ses.phase='end';draw();return}if(!ses||!['pick','show'].includes(ses.phase)||!Object.keys(ses.used).length||R.quit)return;ses.phase='end';draw();$('.ses [data-a="claim"],.ses [data-a="prac"],.ses .ff-popsheet [data-a="again"]')?.focus()},
claim:()=>{if(ses?.phase!=='end'||R.quit)return;if(ses.quest||ses.qz){const m=ses.s.id,paid=ses.paid;ses=null;nav({s:'map',m});if(paid>0)toast('보상을 받았어요','+'+won(paid));return}const s=ses.s,n=s.lesson?2:stars(s,best()[1]),f=S.done[s.id]==null,b=tier();if(n){S.done[s.id]=Math.max(S.done[s.id]||0,n);recordAdventure(questState(S),s.id);if(f){S.cash+=REWARD;tick()}subqSync({delay:f?2800:300})}ses=null;nav({s:'map',m:s.id});if(f&&n)toast('보상을 받았어요',tier()!==b?`${tier()} 티어!`:'+'+won(REWARD))},
prac:()=>{if(ses?.server&&ses.phase==='end'){ses=null;return nav({s:'home'})}if(ses?.s!==PRACTICE||ses.phase!=='end')return;S.cash+=1e7;S.px.gk=11000;ses=null;nav({s:'home'})},skipTutorial:()=>{if(connectedAccount)return;const m=S.market;S=fresh();S.market=m;S.began=true;S.cash=1e7;startWelcome(questState(S));ses=null;clearTimeout(timer);save();nav({s:'home'})},
recapok:()=>{
 S.tut=null;
 startWelcome(questState(S));
 nav({s:connectedAccount?'home':'villageName'});
 if(connectedAccount){
  toast(`${esc(accountVillageName || nickname)}님, 환영해요`,'',true);
  loadPrices(true);loadReceived();refreshFriendNotifications();
 }
},
};
// 결과는 한 카드에 한 번 만들어요. 그림이 준비되는 동안에도 직전 건물은 그대로예요.
async function playCard(){
 const z=ses;
 if(!z?.sel||Object.hasOwn(z.used,z.sel)||z.phase!=='pick'||R.quit)return;
 z.card=z.sel;
 z.sel=null;
 z.phase='processing';
 // 실제 계정의 퀴즈 마을은 정답·보상을 서버가 정해요. 연출은 같은 시간에 먼저 돌려요.
 const verdict=z.qz?playQuest(z.qz.code,z.card).then(run=>({run}),error=>({error})):null;
 z.result=learningResult(`${z.s.id}:${z.id}:${++z.attempt}`,z.s,z.card,z.holdings);
 z.results[z.card]=z.result;
 draw();
 const mount=mountedStreet;
 if(!mount)return;
 await mount.ready;
 if(ses!==z||mount!==mountedStreet)return;
 emitCard('use',z);
 // 연출과 파손 그림 준비를 함께 기다려요. 나가기 창이 떠 있으면 revealCard가 보류하고, 계속하기에서 이어가요.
 stopFx();
 const prep=mount.prepareDamage(z.result.buildings);
 const mine=fx=playAttack({stage:()=>$('.ff-stage.ses'),card:z.card,key:serverCardKey(z.card),targets:z.result.buildings.map(b=>({id:b.id,loss:-b.returnPercent})),onHit:(id,color)=>prep.then(r=>r?.hit?.(id,color))});
 const [reveal]=await Promise.all([prep,mine.done]);
 if(ses!==z||mount!==mountedStreet)return;
 if(verdict){
  const {run,error}=await verdict;
  if(ses!==z||mount!==mountedStreet)return;
  if(error){
   // 서버가 받지 못했으니 이번 카드는 쓰지 않은 것으로 돌려요.
   mount.resetDamage();delete z.results[z.card];Object.assign(z,{phase:'pick',card:null,result:null,fx:null});
   toast('카드를 기록하지 못했어요. 다시 골라 주세요');draw();return;
  }
  z.correct=run.correct;z.paid=Number(run.reward);
  if(z.paid>0||run.correct){S.cash=Number(run.cash_balance);if(quests)applyQuests(quests.map(row=>row.code===run.quest.code?run.quest:row));loadAccount().catch(()=>{})}
 }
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
 z.phase=S.tut==null?(lessonOf(z)&&(z.qz?!z.correct:z.card!==z.s.lesson.right)?'wrong':'end'):'show';
 if(S.tut!=null){S.tut++;save()}
 draw();
 if(z.fx===fx)fx?.aftermath();
 emitCard('result',z);
 if(S.tut==null)$('.learn-pop button:last-of-type,[data-a="again"]')?.focus();
}
function emitCard(type,z){
 const {root,scene}=mountedStreet;
 root.dispatchEvent(new CustomEvent('fortfolio:card-'+type,{
  bubbles:true,detail:{result:z.result,scene:scene()},
 }));
}
function act(el){if(traveling)return;const [k,...v]=el.dataset.a.split(':');A[k]?.(v.join(':'),el)}
// 버튼 소리: 누른 버튼 종류에 맞는 짧은 효과음(sound/index.js의 tap·select·confirm·back·card).
// 체결(fill)은 동전 소리, 카드 사용(use)은 공격 연출 소리가 따로 나서 빼요. 화면이 바뀌기 전에 나게 캡처 단계에서 들어요
const uiSound=el=>{
 const a=el.dataset.a||'',c=el.classList,label=`${el.getAttribute('aria-label')||''} ${el.textContent.trim()}`.trim();
 if(['fill','use','tutorialUse','raidUse','selfuse'].includes(a)||a.startsWith('pick:')||c.contains('attack-card-button')||el.closest('.battle-preview-host'))return null;   // 카드는 card-preview.js가 집기·뒤집기·날리기 소리를 내요
 if(c.contains('ff-card'))return 'card';
 if(c.contains('ff-hud-btn')||c.contains('raid-return')||['quit','raidBack','cancelOrder','close'].includes(a)||/^(취소|닫기|뒤로)|닫기|뒤로 가기/.test(label))return 'back';
 if(/^(order|quick):sell/.test(a)||c.contains('ff-btn--sell'))return 'confirmLow';   // 매도 버튼은 매수보다 낮은 띠링
 if(c.contains('ff-btn--pri')||c.contains('ff-btn--buy')||/^(order|quick):/.test(a)||el.closest('.acts')&&/^go:(map|trade|battle)$/.test(a))return 'confirm';
 if(/^(kind|node|stock|qty|grp|scope|step):/.test(a)||c.contains('ff-vt')||c.contains('bd')||el.getAttribute('role')==='tab'||el.hasAttribute('aria-pressed'))return 'select';
 return 'tap';
};
document.addEventListener('click',e=>{if(traveling)return;const el=e.target.closest?.('#app button, #app [role="button"], #app [data-a]');const k=el&&!el.disabled&&el.getAttribute('aria-disabled')!=='true'&&uiSound(el);if(k)sfx(k)},true);
// 확인용(개발 서버만): 전투 마을에서 공격 연출 9개를 차례로 보여 줘요. 건물이 맞는 순간 무너지는 것까지 보고, 다음 연출 전에 원래대로 되돌려요
const FX_TOUR=[['missile','war_outbreak','미사일'],['gas','pandemic','가스'],['quake','financial_crisis','지진'],['flood','tightening_shock','홍수'],['fire','dotcom_crash','불'],['lightning','memory_winter','번개'],['typhoon','trade_war','태풍'],['cash','yen_carry_unwind','돈다발'],['chain','japan_export_curbs','쇠사슬']];
let touring=false;
async function fxTour(){
 if(touring||traveling)return;
 touring=true;
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 const tag=document.createElement('div');
 tag.style.cssText='position:absolute;left:50%;top:96px;translate:-50%;z-index:30;padding:6px 14px;border-radius:999px;background:#000b;color:#fff;font:800 15px Pretendard,sans-serif;pointer-events:none';
 try{
  if(R.s!=='battle'){if(!S.began){S.began=true;S.cash=10011000}nav({s:'battle'})}                 // 전투 마을은 화면이 다시 그려져도 같은 마을을 유지해요
  for(let i=0;i<80&&(traveling||R.s!=='battle'||raid?.phase!=='scout'||!mountedStreet);i++)await wait(200);
  if(R.s!=='battle')return;
  await mountedStreet.ready;
  for(const [i,[,code,label]] of FX_TOUR.entries()){
   const el=$('.ff-stage');if(R.s!=='battle'||!el)break;                       // 다른 화면으로 가면 멈춰요
   tag.textContent=`${i+1}/9 ${label}`;el.append(tag);
   const targets=[...el.querySelectorAll('.ff-vt[data-k]')].map((b,n)=>({id:b.dataset.k,loss:[30,18,9,3][n%4]}));   // 크게·중간·조금 무너짐 + 맞지 않은 건물
   const mount=mountedStreet,prep=mount.prepareDamage(targets.map(t=>({id:t.id,returnPercent:-t.loss})));
   const run=playAttack({stage:()=>$('.ff-stage'),card:code,targets,onHit:(id,color)=>prep.then(r=>r?.hit?.(id,color))});
   const [reveal]=await Promise.all([prep,run.done]);reveal?.();run.aftermath();
   await wait(1800);run.stop();if(mount===mountedStreet)mount.resetDamage();
   await wait(500);
  }
 }finally{tag.remove();touring=false}
}
document.addEventListener('click',e=>{if(traveling)return;const j=e.target.closest('[data-j]');if(j){if(connectedAccount)return;const k=j.dataset.j;if(k==='market'){S.market=!S.market;save();draw();return}if(k==='fxtour'){fxTour();return}ses=null;clearTimeout(timer);if(k==='reset'){const m=S.market;S=fresh();S.market=m;nav({s:'start'})}else if(k==='skip'){const m=S.market;S=fresh();S.market=m;S.began=true;S.cash=10011000;nav({s:'home'})}else if(k==='full'){STAGES.forEach(s=>S.done[s.id]??=1);save();nav({s:'map'})}else{if(k!=='start'&&k!=='pf'&&S.tut!=null){S.tut=null;S.hold={};S.cash=10011000;S.px.gk=10000;S.log=[]}if(k==='home'&&!S.began){S.began=true;S.cash=10011000}if(k==='map'&&!S.began){S.began=true;S.cash=10011000}nav({s:k})}return}
 if(!e.target.closest('#app'))return;
 if((R.s==='battle'&&raid?.portfolio||R.s==='ses'&&ses?.portfolio)&&!e.target.closest('.ff-raid-hud,.raid-return')){A.raidPortfolio();return}
 if(guidedServer()){
  if(orderPending)return;
  const control=e.target.closest('.tutorial-exit, .tutorial-error [data-a]');
  if(control){act(control);return}
  if(tutorialError)return;
 }
 const skip=e.target.closest('.tutorial-skip');
 if(skip){act(skip);return}
 const inStreet=mountedStreet?.root.contains(e.target);
 // 끌어서 지도를 옮긴 직후의 클릭은 거리에서 이미 걸러요.
 if(inStreet&&['ses','battle'].includes(R.s)&&!e.target.closest('[data-a]')&&cancelRaisedCard())return;
 const step=currentGuide(),t=R.s===step?.[0]?step:null;
 if(R.s==='ses'&&S.tut!=null&&ses?.phase==='processing')return;
 if(R.s==='battle'&&S.tut!=null&&raid?.tutorial&&['processing','reveal'].includes(raid.phase))return;
 if(R.s==='home'&&S.tut!=null&&constructing)return;   // 건물이 다 지어진 뒤에 안내를 넘겨요
 if(t){
  if(t[4]){
   // 첫 카드 게이지 설명을 넘기면 다음 카드를 고르러 가요.
   if(R.s==='battle'&&S.tut===TUT_GAUGE){S.tut=CARD_PICK_GUIDE;save();draw();return}
   tutNext();return;
  }
  const el=$('#app').querySelector(t[1]);
  const otherCard=(guidedServer()&&R.s==='ses'||R.s==='battle'&&raid?.tutorial)&&[CARD_PICK_GUIDE,CARD_USE_GUIDE].includes(S.tut)&&e.target.closest('.battle-hand-row [data-a^="pick:"]');
  if(otherCard){act(otherCard);return}
  // Street drag capture can retarget a mouse click to the frame.
  const captured=e.detail&&el?.matches('.ff-vt')&&e.target===el.closest('.district-frame');
  const spot=captured&&$('.spot:not(.none)')?.getBoundingClientRect();
  const inside=spot&&e.clientX>=spot.left&&e.clientX<=spot.right&&e.clientY>=spot.top&&e.clientY<=spot.bottom;
  // 올라온 카드는 눌러서 뒤집고, 위로 밀어야 사용돼요.
  if(!el?.dataset.a||el.matches(LIFTED)||el.disabled||(!inside&&!el.contains(e.target)))return;
  if(['use','tutorialUse','tutorialSector','raidUse'].includes(el.dataset.a)||guidedServer()&&el.dataset.a==='fill'){act(el);return}
  S.tut++;act(el);save();draw();return;
 }
 const inspectTile=inStreet&&!e.detail&&e.target.closest('[data-inspect]');
 if(inspectTile){mountedStreet.inspect(e,inspectTile);return}
 // 모험·전투 마을의 건물을 누르면 업종과 종목 이름을 보여 줘요(끌어 넘긴 직후의 클릭은 빼요).
 if(inStreet&&e.detail&&['ses','battle','self','visit'].includes(R.s)&&S.tut==null&&!e.target.closest('[data-a]')){mountedStreet.inspect?.(e);return}
 const mapTap=inStreet&&e.detail&&!e.target.closest('.vtag,.vsel,.vmembers');
 const el=mapTap?mountedStreet.pick(e):e.target.closest('[data-a]');
 if(el?.dataset.a&&!el.disabled)act(el);
 else if(mapTap&&R.s==='home'&&S.tut==null)mountedStreet.selectHome();
});
// Siblings keep their native one-finger scroll and the street camera owns pinching.
for(const type of ['touchstart','touchmove'])document.addEventListener(type,event=>{
 if(event.touches.length>1&&event.cancelable)event.preventDefault();
},{passive:false});
for(const type of ['gesturestart','gesturechange'])document.addEventListener(type,event=>event.preventDefault(),{passive:false});
document.addEventListener('wheel',event=>{if(event.ctrlKey)event.preventDefault()},{passive:false});
document.addEventListener('keydown',e=>{
 if(traveling&&['Enter',' ','Escape','Tab'].includes(e.key)){e.preventDefault();return}
 if((e.key==='Enter'||e.key===' ')&&e.target.matches('[role=button][data-a]')){e.preventDefault();e.target.click()}
 const modal=$('.duel-forfeit, .ff-market-modal, .detp');
 const orderInfo=$('#ff-order-info-dialog[open]');
 if(modal&&!orderInfo&&S.tut==null&&e.key==='Tab'){
  const controls=[...modal.querySelectorAll('button:not([disabled]),input,summary,[tabindex="0"]')],at=controls.indexOf(document.activeElement);
  if(at<0||at===(e.shiftKey?0:controls.length-1)){
   e.preventDefault();
   (controls[e.shiftKey?controls.length-1:0]||modal).focus();
  }
 }
 if(e.key==='Escape'&&S.tut==null){
  if(R.s==='battle'&&raid?.confirmForfeit){e.preventDefault();return A.duelForfeit('no')}
  if(R.term&&$('#ff-term-dialog')){e.preventDefault();return A.term(R.term)}
  if(orderInfo)return;
  if(R.s==='battle'&&raid?.portfolio||R.s==='ses'&&ses?.portfolio)return A.raidPortfolio();
  if($('.detp'))return A.detail();
  const preview=$('.battle-preview-focus');
  if(preview&&liftedCard()&&!previewCardPlaying()){
   return cancelRaisedCard();
  }
  if($('.vinfo'))return mountedStreet?.clearInspect();
  A.close();
 }
});
function dismissInfoPopup(event){
 if(event.target.id==='ff-term-dialog'&&R.term){
  event.preventDefault();
  A.term(R.term);
 }
 if(event.target.id==='ff-order-info-dialog'){
  event.preventDefault();
  A.closeOrderInfo();
 }
}
document.addEventListener('click',dismissInfoPopup);
document.addEventListener('cancel',dismissInfoPopup,true);
document.addEventListener('submit',e=>{
 if(!e.target.matches('.ff-friend-form'))return;
 e.preventDefault();
 if(!traveling)changeFriend('request',String(new FormData(e.target).get('nickname')??'').trim());
});
// 한글을 조합하는 중에 화면을 바꾸면 글자가 끊겨서, 조합이 끝난 뒤에 옮겨요.
let composing=false;
document.addEventListener('compositionstart',()=>{composing=true});
document.addEventListener('compositionend',()=>{composing=false});
document.addEventListener('input',e=>{const t=e.target;
 if(t.id==='shopq'&&R.s==='trade'){
  R.q=t.value;
  clearTimeout(searchTimer);
  const route=R;
  const go=()=>{
   if(R!==route||R.s!=='trade')return;
   if(composing){searchTimer=setTimeout(go,120);return}
   if(!t.value.trim())return;
   resetLists();
   nav({s:'stock',k:'all',q:t.value});
   const next=$('#shopq');
   if(next&&R.s==='stock'){next.focus({preventScroll:true});next.setSelectionRange(next.value.length,next.value.length)}
  };
  searchTimer=setTimeout(go,200);
  return;
 }
 if(t.id==='shopq'){
  R.q=t.value;
  clearTimeout(searchTimer);
  const route=R;
  searchTimer=setTimeout(()=>{
   if(R!==route||R.s!=='stock')return;
   const scroll=$('.ff-market-scroll');if(scroll)scroll.scrollTop=0;
   redrawList(listKey());
  },connectedAccount?250:0);
  return;
 }
 if(t.id==='selfw'){R.w=+t.value;const f=document.createElement('div');f.innerHTML=V[R.s]();$('#sw').textContent=t.value+'%';$('#sm').textContent=f.querySelector('#sm').textContent}});
// 웹뷰 자산 시트는 손잡이에서만 끌고, 상세 영역은 기본 스크롤을 쓴다.
if(webview){
 let drag;
 const app=$('#app');
 app.addEventListener('touchstart',e=>{
  const grab=e.target.closest('.ff-sheet-toggle');
  if(!grab||S.tut!=null||e.touches.length!==1)return;
  const {identifier,clientX,clientY}=e.touches[0],sheet=grab.closest('.hs');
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
  const row=e.target.closest('.battle-hand-row,.ff-tier-track');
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
function fit(){
 document.documentElement.toggleAttribute('data-tall',!webview||innerHeight>=640);
 zoom();
}
fit();
addEventListener('resize',()=>{fit();if(!webview&&!document.activeElement?.matches('input'))draw()});
function refreshVillageLight(){
 if(syncVillageLight())mountedStreet?.repaint();
}
function scheduleVillageLight(){
 setTimeout(()=>{refreshVillageLight();scheduleVillageLight()},60_000-Date.now()%60_000);
}
refreshVillageLight();
scheduleVillageLight();
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshVillageLight()});
if(!connectedAccount&&S.began&&S.tut==null)R={s:'home'};
else if(!connectedAccount&&S.tut!=null)resume();
draw();
// 닉네임·PIN으로 들어오면 '시작하기' 화면 없이 바로 서버에 저장된 단계(처음이면 튜토리얼)로 가요(2026-12-11).
if(connectedAccount)connect();
}
