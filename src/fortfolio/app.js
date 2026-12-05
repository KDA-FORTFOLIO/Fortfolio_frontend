import { ACCTS, CARD, CH, ICON, IMP, K, MIX, MW, PRACTICE, SCN, SEC, STAGES, STOCKS, impact, kospi, mixOf, reason, total } from './data.js';
import { I, ic, won, swon, r1, sg, cl, esc, r100 } from './display.ts';
import { learningHoldings, learningResult } from './learning.js';
import { exampleHoldings } from './street/sample.js';
import { ZONES } from './street/layout.js';
import { streetVillage } from './street/index.js';
import { playAttack } from './attack-fx/index.js';
import { getChart, getPrices, getStocks } from '../api';

const $=q=>document.querySelector(q),$$=q=>[...document.querySelectorAll(q)];
const secColor=s=>s==='etf'||!Object.hasOwn(ZONES,s)?'var(--ash)':`var(--sector-${s})`;
const REWARD=100000,KEY='ff1203',NAMES=['하늘 마을 12','노을 마을 34','바다 마을 08','별빛 마을 57'];
const params = new URLSearchParams(location.search);
const webview = params.get('webview') === '1' ||
  (!params.has('webview') && matchMedia('(max-width: 560px)').matches);
const connectedAccount = params.get('demo') !== '1';
// 입장 화면에도 적용되도록 시작 전에 붙인다
if(webview)document.documentElement.dataset.webview='';
{const f=params.get('time'),h=new Date().getHours();document.documentElement.dataset.ffTime=f||(h<6||h>=18?'night':'day')}
const zoom=()=>document.documentElement.style.setProperty('--z',innerWidth<=560?Math.min(1.4,(innerWidth-16)/270):Math.max(.9,Math.min(1.7,(innerHeight-24)/560,(innerWidth-200)/270)));
if(!webview){zoom();addEventListener('resize',zoom)}

/** @param {(frame: import('../App').Frame) => void} render */
export function startFortfolio(render) {
let revision = 0, battleSession = 0;
let samplePortfolio = false;
const BASE=Object.keys(STOCKS); // 시제품에 넣어 둔 종목. DB에서 불러온 종목은 코드를 키로 STOCKS에 더해요
const fresh=()=>({name:NAMES[0],scope:'전체 공개',cash:10000,hold:{},px:Object.fromEntries(BASE.map(k=>[k,STOCKS[k][2]])),done:{},log:[],atks:null,atk:null,ch:[],v:3,tut:null,began:false,real:0,market:true,presets:[],ser:null});
// 이전 튜토리얼 단계 번호를 새 단계에 맞춰 이어가요.
const tutorialV2=[0,0,1,2,3,4,5,6,7,7,8,9,10,11,12,13,14,15,16,17,18,19,19];
let S=fresh();
try {
 const o=JSON.parse(localStorage.getItem(KEY)||'{}');
 S={...fresh(),...o,v:3};
 if(o.tut!=null&&o.v===2)S.tut=tutorialV2[o.tut]??null;
 else if(o.tut>=10&&o.v!==3)S={...fresh(),began:true,tut:0};
}catch{}
// 저장된 실제 가격에 맞는 등락률도 함께 불러와요. 없으면 첫 시세가 올 때까지 예시 등락률이 붙어요.
// 산 종목은 다시 열어도 보이게 DB 종목의 이름·업종을 저장해 둬요.
for(const c in S.meta)STOCKS[c]??=[...S.meta[c],S.px[c]??NaN,0,c];
for(const c in S.rt)if(STOCKS[c])STOCKS[c][3]=S.rt[c];
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch{}};
let R={s:'start'},ses=null,toastMsg='',timer=0;
// 실제 시세(백엔드 /prices, 키움). 받은 종목은 예시 가격 대신 이 값을 써요. 못 받으면 예시 가격 그대로예요.
const live=new Set();
function loadPrices(first){
 if(document.hidden&&!first)return; // 백그라운드 탭에서 열려도 첫 시세는 받아요
 // 한 번에 50개까지라서 기본 종목·보유 종목·보고 있는 종목만 새로 받아요.
 getPrices([...new Set([...BASE,...Object.keys(S.hold),R.c])].map(k=>STOCKS[k]?.[4]).filter(Boolean).slice(0,50)).then(({quotes})=>{
  applyQuotes(quotes);
  if(!quotes.length)return;
  save();
  // 주문·검색 중에는 시세로 화면을 다시 그리지 않아 입력을 지켜요.
  if(first?R.s!=='ses':(R.s==='trade'||R.s==='stock')&&!R.o&&document.activeElement?.id!=='q')draw();
 },()=>{});
}
setInterval(loadPrices,60000);
const keyOf=sym=>Object.keys(STOCKS).find(k=>STOCKS[k][4]===sym);
function applyQuotes(quotes){for(const q of quotes){const c=keyOf(q.symbol);if(!c)continue;STOCKS[c][2]=S.px[c]=Number(q.price);(S.rt??={})[c]=STOCKS[c][3]=Number(q.change_rate??0);live.add(c)}}
// 섹터·검색 목록은 DB(/stocks)에서 시가총액 순으로 10개씩 받아요. 더보기를 누르면 다음 10개를 받아요.
const SECODE={'10':'energy','20':'materials','30':'industrial','40':'mobility','50':'it','60':'finance','70':'consumer','80':'health','90':'media'},CODE=Object.fromEntries(Object.entries(SECODE).map(([c,k])=>[k,c]));
// 2단계 업종(KRICS). 섹터를 고르면 아래 한 줄로 보여요.
const GROUPS={'10':[['1010','에너지'],['1020','기초 화학'],['1030','유틸리티']],'20':[['2010','소재']],'30':[['3010','자본재'],['3020','배터리 및 전기 장비'],['3030','기업 서비스'],['3040','무역 및 물류 서비스'],['3050','복합 기업']],'40':[['4010','자동차 및 부품'],['4020','모빌리티 서비스']],'50':[['5010','IT 소프트웨어'],['5020','IT 하드웨어'],['5030','반도체 및 디스플레이'],['5040','IT 서비스']],'60':[['6010','금융'],['6020','부동산']],'70':[['7010','필수소비재'],['7020','자유소비재']],'80':[['8010','헬스케어 제품 및 서비스'],['8020','제약 및 바이오']],'90':[['9010','통신 서비스'],['9020','미디어'],['9030','콘텐츠']]};
const lists={};let composing=false,searchTimer=0;
// 섹터·업종을 다시 고르면 처음 10개부터 보여요.
const resetLists=()=>{for(const k in lists)delete lists[k]};
const listKey=()=>{const q=(R.q||'').trim();return q?'q:'+q:R.g?'g:'+R.g:CODE[R.k]?'s:'+CODE[R.k]:''};
function more(key){
 const l=lists[key]??={keys:[],done:false};if(!key||l.busy||l.done)return;l.busy=true;l.err=false;
 const v=key.slice(2);
 getStocks({...(key[0]==='q'?{q:v}:key[0]==='g'?{group_code:v}:{sector_code:v}),limit:10,offset:l.keys.length}).then(rows=>{
  const add=rows.map(s=>{let c=keyOf(s.symbol);if(!c){c=s.symbol;STOCKS[c]=[s.name,SECODE[s.sector_code]||'industrial',S.px[c]??NaN,S.rt?.[c]??0,c];(S.meta??={})[c]=STOCKS[c].slice(0,2)}return c});
  const n=l.keys.length;l.keys.push(...add.filter(c=>!l.keys.includes(c)));l.done=rows.length<10||l.keys.length===n;l.busy=false; // 새 종목이 없으면 멈춰요(offset을 모르는 예전 서버 대비)
  redrawList(key);
  const need=add.filter(c=>!live.has(c)).map(c=>STOCKS[c][4]);
  if(need.length)getPrices(need).then(({quotes})=>{applyQuotes(quotes);save();redrawList(key)},()=>{});
 },()=>{l.busy=false;l.err=true;redrawList(key)});
}
// 검색 중이면 입력 위치를 지키고, 한글 조합 중이면 조합이 끝날 때 다시 그려요.
function redrawList(key){if(R.s!=='trade'||R.o||composing||listKey()!==key)return;const f=document.activeElement?.id==='q',p=f&&$('#q').selectionStart;draw();if(f){const n=$('#q');n.focus();n.setSelectionRange(p,p)}}
// ── 계산
const held=()=>Object.entries(S.hold).map(([k,h])=>({k,n:STOCKS[k][0],s:STOCKS[k][1],q:h.q,a:h.a,p:S.px[k],v:h.q*S.px[k]})).sort((a,b)=>b.v-a.v);
const bld=()=>held().reduce((a,h)=>a+h.v,0),cost=()=>held().reduce((a,h)=>a+h.q*h.a,0),tot=()=>bld()+S.cash;
const TIERS=['브론즈','실버','골드','플래티넘','다이아몬드','영웅'],TCUT=[0,10500000,13000000,17000000,25000000,50000000]; // 임시 구간
const tier=()=>TIERS[TCUT.filter(c=>tot()>=c).length-1];
const myHold=()=>{const b=bld();return held().map(h=>[h.n,h.s,h.v/b*100])};
// ── 부품
const btn=(t,a,p='pri',x='')=>`<button type="button" class="ff-btn ff-btn--${p}" data-a="${a}" ${x}>${t}</button>`;
const host=(t,back,r='')=>`<div class="ff-host">${back?`<button type="button" class="bk" data-a="${back}" aria-label="뒤로">${ic(I.back,16)}</button>`:''}${t}${r}</div>`;
const pg=(t,back,b,f='',cls='')=>host(t,back)+`<div class="pg ${cls}">${b}</div>`+(f?`<div class="pf">${f}</div>`:'');
const st=(t,back,v,inn,cls='')=>host(t,back)+`<div class="ff-stage ${cls}"><div class="ff-village">${v}</div>${inn}</div>`;
const pop=(b,close='close',x='')=>`<div class="scrim" data-a="${close}"></div><div class="ff-popsheet ${x}" role="dialog" aria-modal="true">${b}</div>`;
const card=(h,b)=>`<section class="ff-card2">${h?`<h4>${h}</h4>`:''}${b}</section>`;
const ln=(a,b,c,d,act)=>`<${act?'button type="button"':'div'} class="ln" ${act?`data-a="${act}"`:''}><span><b>${a}</b>${b?`<small>${b}</small>`:''}</span><span>${c}${d||''}</span></${act?'button':'div'}>`;
const kv=o=>`<div class="kv2">${o.map(([a,b,c])=>`<span>${a}<b class="${c||''}">${b}</b></span>`).join('')}</div>`;
// m: 마을 가치의 변화율. 내리면 피해율(양수), 오르면 변화로 보여준다
const dmg=m=>r1(m)>0?['마을 변화',sg(m),'up']:['피해율',Math.abs(r1(m)).toFixed(1)+'%',r1(m)<0?'down':''];
const note='<span class="mut ctr">교육용 모의 결과예요</span>';
// 키우마 그림은 여기서만 고른다: 인사 hello, 설명 point, 기쁨 cheer, 걱정 worry, 정찰 think (512px 정사각형)
const poseUrl = p => new URL(`./img/pose-${p}.png`, import.meta.url).href;
const km = (p = 'hello') => `<img src="${poseUrl(p)}" alt="키우마">`;
['hello', 'point', 'cheer', 'worry', 'think'].forEach(p => new Image().src = poseUrl(p));
const holdList=h=>`<div class="hold">${h.map(x=>`<div><i style="background:${secColor(x[1])}"></i><span>${x[0]}<small>${SEC[x[1]]}</small></span><b>${x[2]}%</b></div>`).join('')}</div>`;
const hitList=(f,h)=>{const W=r100(h.map(x=>x[2]));return `<div>${h.map((x,i)=>[...x,W[i],impact(f,x[0],x[1])]).sort((a,b)=>a[2]*a[4]-b[2]*b[4]).map(x=>ln(x[0],reason(f,x[1],x[4]),`<b class="${cl(x[4])}">${sg(x[4])}</b>`,`<small>비중 ${x[3]}%</small>`)).join('')}</div>`};
// ── 게임 화면
const V={};
let street;
function streetMarkup(input){
 street=streetVillage(input);
 return street.markup;
}
V.start=()=>host('FortFolio','')+`<div class="ff-stage ff-hero"><div class="ff-village">${streetMarkup({holdings:exampleHoldings,cash:0,layout:'sample'})}<span class="ff-vtag">예시 마을</span></div><div class="foot"><h2>위기를 공략하며<br>내 마을을 키워요</h2>${btn('시작하기','begin')}</div></div>`;
// 보유·현금은 장부 S 그대로이고, 건물 필지(S.street)만 함께 저장해요.
function myVillage({layout='home',interactive=false,hit}){
 const markup=streetMarkup({
  holdings:held().map(h=>({id:h.k,name:h.n,sector:h.s,value:h.v,change:hit?impact(hit,h.n,h.s):undefined})),
  cash:S.cash,anchors:S.street,layout,interactive,
 });
 if(JSON.stringify(street.anchors)!==JSON.stringify(S.street??[])){S.street=street.anchors;save()}
 return markup;
}
const homeScreen = () => {
 const open = R.s === 'acct';
 const holdings = held();
 const weights = r100(holdings.map(h => h.v));
 const buildingValue = bld();
 const purchaseValue = cost();
 return {
  open,
  village: myVillage({interactive:!open}),
  alerts: S.tut == null ? (S.atks || []).filter(a => !a.seen).length : 0,
  cash: S.cash,
  buildingValue,
  profit: buildingValue - purchaseValue,
  profitRate: purchaseValue ? (buildingValue - purchaseValue) / purchaseValue * 100 : 0,
  tier: tier(),
  scope: S.scope,
  holdings: holdings.map((holding, i) => ({
   code: holding.k, name: holding.n, sector: SEC[holding.s], color: secColor(holding.s),
   value: holding.v, rate: (holding.p / holding.a - 1) * 100,
   weight: weights[i],
  })),
 };
};
// 받은 공격. 시제품은 튜토리얼 뒤 첫 매수 때 예시 기록을 만들고, 피해는 그때 구성으로 고정해 계산한다
const attack=()=>{if(S.atk){S.atks??=[{who:'노란 마을 14',f:S.atk.f,h:S.atk.h,t:Date.now(),seen:!!S.seen}];S.atk=null;save()}if(S.atks||S.tut!=null||!held().length)return;const h=myHold();S.atks=[['노란 마을 14','rate',0],['바다 마을 08','oil',1],['별빛 마을 57','chip',3]].map(([who,f,ago])=>({who,f,h,t:Date.now()-ago*864e5,seen:ago>0}));save()};
const when=t=>{const d=new Date(t),n=new Date(),k=Math.round((new Date(n.getFullYear(),n.getMonth(),n.getDate())-new Date(d.getFullYear(),d.getMonth(),d.getDate()))/864e5);return k<1?'오늘':k===1?'어제':`${d.getMonth()+1}월 ${d.getDate()}일`};
V.alerts=()=>pg('받은 공격','go:home',S.atks?.length?card('',`<div>${S.atks.map((a,i)=>{const x=dmg(total(a.f,a.h));return `<div class="ln al"><span><b>${a.who}${a.seen?'':'<i role="img" aria-label="안 읽음"></i>'}</b></span><span>${x[0]} <b class="${x[2]}">${x[1]}</b></span>${btn('상세보기','alertd:'+i,'flat ff-btn--sm',`aria-label="${a.who} 상세보기"`)}</div>`}).join('')}</div>`):card('','<span class="mut ctr">받은 공격이 없어요</span>'));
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
 return pg('받은 공격','go:alerts',card(`${a.who}<small>${when(a.t)}</small>`,`<b>${CARD[f][0]}</b><span class="mut">${CARD[f][1]}</span><div class="hit"><div><span class="mut">${x[0]}</span><div class="big ${x[2]}">${x[1]}</div></div>${km('worry')}</div>${bars([['코스피',kospi(f),1],['내 마을',m]])}<span class="mut">내 자산은 줄지 않아요</span>`)
 +card('어떤 영향을 받았나',hitList(f,a.h))
 +card('이 공격에서 알 수 있는 것',`<ol class="ins">${lessons(f,a.h).map(l=>`<li><b>${l[0]}</b><span>${l[1]}</span></li>`).join('')}</ol>`)
 +card('다른 위기가 온다면',`<div>이 공격은 ${all.length}가지 위기 중 내 마을에 <b>${rank}번째</b>로 아파요</div>`+`<div class="wide">${bars(list.map(c=>[CARD[c[0]][0],c[1],c[0]!==f]))}</div>`)
 +z.html
 +card('스트레스 테스트란',`<div class="say">${km('point')}<p>위기가 온 것처럼 미리 흔들어 보고 <b>어디가 약한지</b> 찾는 거예요. 앞날을 맞히는 예측은 아니에요.</p></div>`)+note,held().length?btn('내 마을 스트레스 테스트','retest:'+f):'')};
// 매매. 전일 종가는 현재가와 등락률로 계산해요. 연습 종목 차트만 예시예요
const unit=(c,p)=>STOCKS[c][1]==='etf'?(p<2000?1:5):p<2000?1:p<5000?5:p<20000?10:p<50000?50:p<200000?100:p<500000?500:1000;
const quote=c=>{const p=S.px[c],b=c==='gk'?STOCKS[c][2]:p/(1+STOCKS[c][3]/100),t=unit(c,b),prev=Math.round(b/t)*t;return {p,prev,d:p-prev,r:(p-prev)/prev*100}};
const num=n=>Math.round(n).toLocaleString(),diff=d=>(d>0?'▲':d<0?'▼':'')+num(Math.abs(d)),seed=c=>[...c].reduce((a,x)=>a*31+x.charCodeAt(),7);
// 섹터 칸에서 고르거나 검색한다. 내 마을 비중은 건물 평가액 기준이고 ETF는 ETF 칸에 둔다
const SK=['it','mobility','finance','health','industrial','materials','energy','consumer','media','etf'],SN={...SEC,finance:'금융·<wbr>부동산',energy:'에너지<wbr>화학',media:'미디어·<wbr>콘텐츠'};
const tradeList=()=>{const q=(R.q||'').trim().toLowerCase(),tu=S.tut!=null,key=tu?'':listKey(),l=lists[key];
 if(key&&!l){clearTimeout(searchTimer);searchTimer=setTimeout(()=>more(key),q?300:0)}
 // DB에 ETF가 없어서 ETF는 시제품 목록에서 찾아요.
 const L=tu?['gk']:!key?BASE.filter(c=>c!=='gk'&&(!R.k||STOCKS[c][1]===R.k)):[...(q?BASE.filter(c=>STOCKS[c][1]==='etf'&&(STOCKS[c][0].toLowerCase().includes(q)||STOCKS[c][4]?.startsWith(q))):[]),...(l?.keys||[])];
 const foot=!key||l?.done?'':l?.err?btn('다시 불러오기','more','flat'):!l||l.busy?'<span class="mut">불러오는 중이에요</span>':'<button type="button" class="ff-more" data-a="more">더보기<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>';
 return (q||tu?'':`<h3 class="sec stt">섹터</h3><div class="sgrid">${SK.map(k=>`<button type="button" class="stile" data-a="kind:${k}" aria-pressed="${k===R.k}" style="--c:${secColor(k)}"><i>${ic(I[k]||ICON.order,18)}</i><b>${SN[k]}</b></button>`).join('')}</div>${(GROUPS[CODE[R.k]]||[]).length>1?`<div class="grow" role="group" aria-label="업종">${[['','전체'],...GROUPS[CODE[R.k]]].map(([g,n])=>`<button type="button" data-a="grp:${g}" aria-pressed="${g===(R.g||'')}">${n}</button>`).join('')}</div>`:''}`)+card('',L.length||foot?`<div>${L.map(c=>{const v=STOCKS[c],x=quote(c);return `<button type="button" class="sr" data-a="stock:${c}"><b>${v[0]}</b><b class="${cl(x.d)}">${x.p?num(x.p):'—'}</b><b class="${cl(x.d)}">${x.p?sg(x.r):''}</b></button>`}).join('')}${foot}</div>`:'<span class="mut">찾는 종목이 없어요</span>')};
// 매매의 첫 화면은 내 계좌. 살 종목 찾기는 옆 탭에 둔다. 튜토리얼은 바로 종목 탭
const account=()=>{const hs=held(),b=bld(),c=cost(),pl=b-c;
 return card('',`<span class="mut">총평가금액</span><span class="big">${won(b)}</span>${kv([['평가손익',swon(pl),cl(pl)],['수익률',sg(c?pl/c*100:0),cl(pl)],['총매입금액',won(c)],['주문 가능 현금',won(S.cash)]])}`)
 +card(`보유 종목<small>${hs.length}종목</small>`,hs.length?`<div>${hs.map(h=>{const d=h.q*(h.p-h.a);return `<div class="own"><button type="button" class="own-i" data-a="stock:${h.k}"><b>${h.n}</b><small>${h.q}주 · 평균 ${won(h.a)}</small><strong>${won(h.v)}</strong><small class="${cl(d)}">${swon(d)} (${sg((h.p/h.a-1)*100)})</small></button><div class="own-b">${['buy','sell'].map(o=>btn(o==='buy'?'매수':'매도',`quick:${o}:${h.k}`,o+' ff-btn--sm',`aria-label="${h.n} ${o==='buy'?'매수':'매도'}"`)).join('')}</div></div>`}).join('')}</div>`:'<span class="mut ff-empty">보유 종목이 없어요</span>')};
V.trade=()=>{const tu=S.tut!=null,t=tu?'buy':R.tv||'acct';return pg('매매','go:home',(tu?'':`<div class="seg">${[['acct','내 계좌'],['buy','종목 매수']].map(x=>`<button type="button" data-a="tv:${x[0]}" aria-pressed="${x[0]===t}">${x[1]}</button>`).join('')}</div>`)+(t==='acct'?account():`<label class="srch">${ic(I.search,16)}<input id="q" placeholder="종목 이름 또는 코드" aria-label="종목 이름 또는 코드" value="${esc(R.q||'')}"></label><div class="tl">${tradeList()}</div>`),'','trd')+(R.o?order():R.done?filled():'')};
// 실제 분봉(백엔드 /charts, 키움). 마지막 거래일만 그려요. 서버가 30초마다 새로 받아서 그보다 자주 묻지 않아요.
const charts={};
function loadChart(c){
 const code=STOCKS[c][4],o=charts[c];
 if(!code||o?.busy||(o&&Date.now()-o.at<30000))return;
 charts[c]={...o,busy:1};
 const done=v=>{charts[c]={...v,at:Date.now()};if(R.s==='stock'&&R.c===c&&!R.o)draw()};
 getChart(code).then(({candles})=>{const d=candles.at(-1)?.time.slice(0,10);done({pts:candles.filter(k=>k.time.startsWith(d)).map(k=>[Date.parse(k.time),Number(k.close),k.time.slice(11,16)])})},()=>done({pts:o?.pts,err:1}));
}
const chart=c=>{const x=quote(c);let P,t='';if(!x.p)return '<div class="chw">시세를 불러오는 중이에요</div>';
 if(c==='gk'){const n=40,a=Math.max(Math.abs(x.d),x.p*.006),s=seed(c)%9;P=Array.from({length:n},(_,i)=>{const t=i/(n-1);return [t*222,x.prev+x.d*t+a*Math.sin(Math.PI*t)*(.22*Math.sin(t*11+s)+.12*Math.sin(t*29+s*2))]})}
 else{loadChart(c);const k=charts[c],p=k.pts;if(!p?.length)return `<div class="chw">${k.err?'차트를 불러오지 못했어요':p?'오늘 거래가 없어요':'차트를 불러오는 중이에요'}</div>`;const a=p[0][0],b=p.at(-1)[0];P=p.map(q=>[(q[0]-a)/(b-a||1)*222,q[1]]);t=`<div class="chx"><span>${p[0][2]}</span><span>${p.at(-1)[2]}</span></div>`}
 const ys=P.map(q=>q[1]),lo=Math.min(...ys,x.prev),hi=Math.max(...ys,x.prev),Y=v=>(14+(hi-v)/(hi-lo||1)*92).toFixed(1),pt=P.map(q=>`${q[0].toFixed(1)},${Y(q[1])}`).join(' '),[ex,ey]=P.at(-1),col=x.d>0?'var(--up)':x.d<0?'var(--down)':'var(--ink-muted)',py=+Y(x.prev);
 return `<span class="chl">전일 ${num(x.prev)}</span><svg class="cht" viewBox="0 0 226 120" role="img" aria-label="${c==='gk'?'예시 차트':'분봉 차트'}, 전일 ${won(x.prev)}, 현재 ${won(x.p)}"><polygon points="0,120 ${pt} ${ex.toFixed(1)},120" fill="${col}" opacity=".08"/><path d="M0 ${py}H226" stroke="var(--ash)" stroke-dasharray="3 3"/><polyline points="${pt}" fill="none" stroke="${col}" stroke-width="1.8" stroke-linejoin="round"/><circle cx="${ex.toFixed(1)}" cy="${Y(ey)}" r="3" fill="${col}"/></svg>${t}`};
V.stock=()=>{const c=R.c,v=STOCKS[c],h=S.hold[c],x=quote(c),p=x.p;return host(v[0],R.from||'go:trade')+`<div class="ff-stage" style="display:flex;flex-direction:column"><div class="pg">${card('',`<div class="qh ${cl(x.d)}"><small>${v[1]==='etf'?'ETF':c==='gk'?'연습 종목':SEC[v[1]]}</small><span class="big">${p?won(p):'—'}</span><b>${p?`${diff(x.d)} <span>${sg(x.r)}</span>`:''}</b></div>`)}${h?card(`내 건물<small>${h.q}주</small>`,kv([['평가액',won(h.q*p)],['평가손익',swon(h.q*(p-h.a)),cl(p-h.a)],['평균 매수가',won(h.a)],['수익률',sg((p/h.a-1)*100),cl(p-h.a)]])):''}${card('',chart(c))}${MIX[v[0]]?card('담은 업종',holdList(Object.entries(MIX[v[0]]).sort((a,b)=>b[1]-a[1]).slice(0,4).map(([s,w])=>[SEC[s],s,w])).replace(/<small>.*?<\/small>/g,'')):''}</div><div class="pf">${btn('매도','order:sell','sell',h?'':'disabled')}${btn('매수','order:buy','buy')}</div>${R.o?order():R.done?filled():''}</div>`};
const order=()=>{const c=R.c,x=quote(c),p=x.p,h=S.hold[c],sell=R.o==='sell',max=sell?h?.q||0:Math.floor(S.cash/p),q=R.n,a=q*p,open=S.market||c==='gk',err=!p?'시세를 불러오는 중이에요':!open?'지금은 주문 시간이 아니에요':!sell&&max<1?'현금이 부족해요':'',row=(k,v,z='')=>`<div class="${z}"><span>${k}</span><b>${v}</b></div>`;return pop(`<div class="otab">${[['buy','매수'],['sell','매도']].map(t=>`<button type="button" class="${t[0]}" data-a="side:${t[0]}" aria-pressed="${t[0]===R.o}" ${t[0]==='sell'&&!h?'disabled':''}>${t[1]}</button>`).join('')}</div><div class="onm"><h3 class="popt">${STOCKS[c][0]}</h3><b class="${cl(x.d)}">${won(p)} <small>${sg(x.r)}</small></b></div><div class="orows">${row('주문 방식','시장가')}${sell?row('평균 매수가',h?won(h.a):'-')+row('주문 가능 수량',max+'주'):row('주문 가능 금액',won(S.cash))+row('주문 가능 수량',max+'주')}</div><div class="qty"><button type="button" data-a="qty:-1" aria-label="줄이기">−</button><span class="num">${q}주</span><button type="button" data-a="qty:1" aria-label="늘리기">+</button></div><div class="row2">${[['10주',10],[sell?'전량':'최대','max']].map(z=>btn(z[0],'qty:+'+z[1],'flat ff-btn--sm')).join('')}</div><div class="orows sum">${row('주문 금액',won(a),'tt')}${sell?row('예상 손익',swon(q*(p-h.a)),cl(p-h.a)):S.cash<a?row('부족한 금액',won(a-S.cash)):row('주문 후 현금',won(S.cash-a))}</div>${btn(err?`<span role="alert">${err}</span>`:sell?'매도':'매수','fill',R.o,err||q<1||q>max?'disabled':'')}`,'close','ord '+R.o)};
const filled=()=>{const d=R.done,o=d.sell?'sell':'buy',row=(k,v,z='')=>`<div class="${z}"><span>${k}</span><b>${v}</b></div>`;return pop(`<div class="done"><i>${ic("M5 12.5l4.5 4.5L19 7.5",24)}</i><h3 class="popt">${d.q}주 ${d.sell?'매도':'매수'} 체결 완료</h3><span class="mut">${d.n} · 시장가 · ${d.at}</span></div><div class="orows sum">${row('체결 단가',won(d.p))+row('체결 금액',won(d.a),'tt')+(d.sell?row('실현 손익',swon(d.pl),cl(d.pl)):row('평균 매수가',won(d.avg)))+row('보유 수량',d.left+'주')+row('주문 가능 현금',won(S.cash))}</div>${btn('확인','close',o)}`,'close','ord '+o)};
V.log=()=>pg('거래 내역','go:acct',card('',S.log.length?`<div>${S.log.map(l=>ln(`${l.n} ${l.q}주`,l.t,`<b>${won(l.a)}</b>`,l.pl!=null?`<small class="${cl(l.pl)}">실현 ${swon(l.pl)}</small>`:'')).join('')}</div>`:'<span class="mut">거래 내역이 없어요</span>'));
V.conf=()=>pg('마을 이름·공개',R.first?'':'go:acct',card('마을 이름',`<div class="nmf"><input id="nm" maxlength="12" value="${esc(S.name)}" aria-label="마을 이름">${btn('다른 이름','rename','flat ff-btn--sm')}</div>`)+card('공개',`<div class="opts">${['전체 공개','친구 공개','비공개'].map(x=>`<button type="button" class="opt" data-a="scope:${x}" aria-pressed="${S.scope===x}">${x}</button>`).join('')}</div><span class="mut">종목과 비중만 보여요. 금액은 보이지 않아요</span>`),btn(R.first?'마을로 가기':'저장','confok'));
// 내 마을 스트레스 테스트
const CK=Object.keys(CARD);
const hand=(cards,sel,act,used={},say='')=>`<div class="hand">${sel?`<div class="use"><span><b>${CARD[sel][0]}</b><small>${CARD[sel][1]}</small></span>${btn('사용',act,'pri ff-btn--sm')}</div>`:say}<div class="grid6">${cards.map(c=>{const u=used[c]!=null&&dmg(-used[c]);return `<button type="button" class="ff-card${c===sel?' ff-card--sel':''}" data-a="pick:${c}" aria-pressed="${c===sel}"><span class="art">${ic(ICON[c])}</span><b>${CARD[c][0]}</b>${u?`<i class="ud ${u[2]}" aria-label="${u[0]} ${u[1]}">${u[1]}</i>`:''}</button>`}).join('')}</div></div>`;
// 공격 연출(attack-fx). 스트레스 테스트는 카드를 쓰면 정상 마을 위에서 연출이 먼저 돌고(R.fx), 끝나면 파손 그림으로 다시 그려요(R.hit).
// 학습 한 판은 playCard에서 연출과 파손 그림 준비를 함께 기다린 뒤 revealCard로 바꿔요.
let fx;
function stopFx(){fx?.stop();fx=undefined}
addEventListener('pagehide',stopFx);
const fxTargets=f=>held().map(h=>({id:h.k,loss:-impact(f,h.n,h.s)}));
V.self=()=>{const playing=R.fx&&fx;return st('내 마을 스트레스 테스트','go:acct',myVillage({layout:'self',hit:R.hit?R.f:undefined}),R.hit?`<div class="ff-storm"></div><div class="stormkm">${km('worry')}</div>`:playing?'':hand(['chip','oil','rate','crisis','virus','china'],R.f,'selfuse'),R.hit?'shake':'')};
const weigh=(f,h)=>{const m=total(f,h),L=h.map(x=>[x[0],x[2]*impact(f,x[0],x[1])/100]).filter(x=>x[1]<0).sort((a,b)=>a[1]-b[1]),top=L[0];if(!top)return {m,html:''};const row=h.find(x=>x[0]===top[0]),tw=row[2],w=R.w??Math.round(tw),ti=impact(f,top[0],row[1]),m2=tw>99.9?m*(w/100):(m-tw*ti/100)*(100-w)/(100-tw)+w*ti/100;return {m,top,share:Math.round(top[1]/L.reduce((a,x)=>a+x[1],0)*100),html:card('비중을 바꾸면',`<label>${top[0]} <b id="sw">${w}%</b><input type="range" id="selfw" min="0" max="${Math.round(tw)}" value="${w}" aria-label="${top[0]} 비중"></label>${kv([['지금',sg(m),cl(m)],['바꾼 뒤',`<span id="sm">${sg(m2)}</span>`,cl(m2)]])}<span class="mut">줄인 만큼 ${tw>99.9?'현금으로':'나머지 종목에'} 나눈 모의 계산이에요. 투자 권유가 아니에요</span>`)}};
V.selfr=()=>{const h=myHold(),f=R.f,z=weigh(f,h);return pg(CARD[f][0],'go:acct',card('얼마나',`<div class="big ${cl(z.m)}">${sg(z.m)}</div>`+bars([['코스피',kospi(f),1],['내 마을',z.m]]))+card('손실이 몰린 곳',z.top?`<div><b>${z.top[0]}</b> · 전체 손실의 <b>${z.share}%</b></div>`:'<span class="mut">내린 종목이 없어요</span>')+card('종목별 영향',hitList(f,h))+z.html+note,btn('다른 위기','go:self','flat')+btn('마을로','go:home'))};
const bars=a=>{const m=Math.max(...a.map(x=>Math.abs(x[1])),1);return `<div class="bars">${a.map(x=>`<div class="${x[2]?'o':''}"><span>${x[0]}</span><em><i class="${r1(x[1])>0?'up':''}" style="width:${Math.abs(x[1])/m*100}%"></i></em><b class="${cl(x[1])}">${sg(x[1])}</b></div>`).join('')}</div>`};
// ── 학습 지도
const open=id=>id===1||S.done[id-1]!=null, cur=()=>STAGES.find(s=>S.done[s.id]==null);
const sel=()=>S.tut!=null?PRACTICE:STAGES.find(s=>s.id===R.m)||cur()||STAGES.at(-1);
const starTxt=n=>`<span class="best" role="img" aria-label="별 ${n}개">${'★'.repeat(n)}<i>${'★'.repeat(3-n)}</i></span>`;
// 홈과 같은 자리의 마을 하나와 흰 시트. 시트의 칸, 화살표, 좌우 넘기기로 마을을 고른다
V.map=()=>{const tu=S.tut!=null,s=sel(),i=STAGES.indexOf(s),rec=S.done[s.id],ok=tu||open(s.id),
 tile=x=>{const r=S.done[x.id],lk=!open(x.id);return `<button type="button" class="lv${lk?' lock':''}" style="--c:${x.boss?'var(--ink)':secColor(x.s)}" data-a="node:${x.id}" aria-pressed="${x===s}" aria-label="${x.t}${lk?', 잠김':''}"><i>${ic(lk?I.lock:x.boss?I.boss:I[x.s],16)}</i>${r?starTxt(r):''}</button>`},
 arrow=(d,t,p)=>`<button type="button" data-a="step:${d}" aria-label="${t}" ${STAGES[i+d]?'':'disabled'}>${ic(p,18)}</button>`;
 return host('학습',tu?'':'go:home',tu?'':`<span class="r">현금 ${won(S.cash)}</span>`)+`<div class="ff-stage lrn"><div class="ff-village">${streetMarkup({holdings:learningHoldings(s),cash:0,layout:'learn'}).replace('ff-street--learn','ff-street--learn'+(ok?'':' lockv'))}</div><section class="ff-popsheet lsh">${tu?'':`<div class="lnav">${arrow(-1,'이전 마을',I.back)}${s===cur()?km('run'):''}${arrow(1,'다음 마을',I.fwd)}</div>`}<div class="hs-t"><span class="l"><b>${s.t}</b>${rec!=null?`<small>내 기록 ${starTxt(rec)}</small>`:''}</span>${btn(!ok?'잠김':rec!=null?'다시 하기':'시작','play:'+s.id,'pri',ok?'':'disabled')}</div>${tu?'':`<div class="lgrid">${CH.map((c,k)=>{const L=STAGES.filter(x=>x.c===k);return `<div role="group" aria-label="${k+1}장 ${c[0]}"><span class="lc"><b>${k+1}장</b><small>${L.filter(x=>S.done[x.id]!=null).length}/${L.length}</small></span>${L.map(tile).join('')}</div>`}).join('')}</div>`}</section></div>`};
// 마을을 옆으로 넘긴다. from: 손가락으로 끌어 놓은 거리
function slide(id,from=0){
 const index=STAGES.findIndex(s=>s.id===+id),d=index-STAGES.indexOf(sel()),old=$('.lrn .ff-street');
 if(index<0||!d)return;
 R.m=+id;draw();const v=$('.lrn .ff-street');
 if(!old||!v||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const w=Math.sign(d)*v.parentElement.clientWidth,o={duration:300,easing:'cubic-bezier(.2,.8,.2,1)'},x=n=>({transform:`translateX(${n}px)`});
 old.setAttribute('aria-hidden',true);old.style.pointerEvents='none';v.parentElement.append(old);v.animate([x(w+from),x(0)],o);old.animate([x(from),x(-w)],{...o,fill:'forwards'}).onfinish=()=>old.remove()}
// ── 학습 한 판: 마을 하나에서 카드를 마음껏 써 보고, 가장 센 피해로 별을 받는다
const dmgOf=(s,f)=>-total(f,s.hold),stars=(s,d)=>(s.tt||[10,15,20]).filter(v=>d>=v-1e-9).length;
const best=()=>Object.entries(ses.used).sort((a,b)=>b[1]-a[1])[0]||[null,0];
const starRow=n=>`<div class="stars" aria-label="별 ${n}개">${[0,1,2].map(i=>`<i style="--n:${i}" class="${i<n?'f':''}">★</i>`).join('')}</div>`;
const josa=(w,a,b)=>w+((w.charCodeAt(w.length-1)-0xAC00)%28?a:b);
const bubble=(p,t)=>`<div class="say">${km(p)}<p>${t}</p></div>`;
// 키우마 해설: 업종별 영향(IMP)과 이유(WHY)로 만든다
function talk(s,f){const w={};s.hold.forEach(h=>Object.entries(mixOf(h[0],h[1])).forEach(([k,p])=>w[k]=(w[k]||0)+h[2]*p/100));const v=k=>IMP[f][K.indexOf(k)],L=Object.keys(w).sort((a,b)=>w[a]*v(a)-w[b]*v(b)),m=L[0],d=dmgOf(s,f),why=k=>reason(f,k,v(k))+'.';
 if(L.every(k=>!v(k)))return ['이 카드는 이 마을에 거의 닿지 않아요.'];
 const a=v(m)<0?`<b>${josa(SEC[m],'이','가')} ${v(m)<=-15?'크게 맞았어요':v(m)<=-5?'맞았어요':'살짝 흔들렸어요'}(${sg(v(m))}).</b> ${why(m)}`:'';
 const o=L.filter(k=>k!==m&&w[k]>=1).sort((x,y)=>v(y)-v(x))[0],up=L.filter(k=>v(k)>0).sort((x,y)=>w[y]*v(y)-w[x]*v(x))[0];
 if(!a)return [`<b>${josa(SEC[up],'은','는')} 올랐어요(${sg(v(up))}).</b> ${why(up)}`];
 const b=f===s.best&&s.aha?s.aha:d<10&&v(m)<=-15?`그래도 비중이 ${Math.round(w[m])}%라 마을은 버텼어요.`:!o?'건물이 모두 같은 업종이라 함께 맞았어요.':v(o)>0?`${josa(SEC[o],'은','는')} 오히려 올랐어요(${sg(v(o))}). ${why(o)}`:!v(o)?`${josa(SEC[o],'은','는')} 영향이 없었어요.`:v(o)>v(m)?`${josa(SEC[o],'은','는')} 덜 맞았어요(${sg(v(o))}).`:'';
 return b?[a,b]:[a]}
function startSes(id,resuming=false){const s=id==='p'?PRACTICE:STAGES.find(x=>x.id==id);
 const rest=CK.filter(c=>c!==s.best),seed=s.id==='p'?3:s.id;let cards=[s.best];if(s.id==='p')cards=['chip','oil','rate','virus','china','ad'];else{for(let i=0;cards.length<6;i++){const c=rest[(seed*3+i)%rest.length];cards.push(c)}const at=seed%6;[cards[0],cards[at]]=[cards[at],cards[0]]}
 let line=s.tip;if(s.id!=='p'&&!S.ch.includes(s.c)){S.ch.push(s.c);line=CH[s.c][1]}
 ses={s,cards,line,sel:null,card:null,phase:'pick',used:{},holdings:learningHoldings(s),id:++battleSession,attempt:0};
 if(resuming)R={s:'ses'};
 else nav({s:'ses'});
}
V.ses=()=>{const z=ses,s=z.s,ph=z.phase,n=stars(s,best()[1]),tried=Object.keys(z.used).length,by={};s.hold.forEach(h=>by[h[1]]=(by[h[1]]||0)+h[2]);
 const head=host(s.t,'quit',`<span class="r">${tried?starTxt(n):''}${ph==='pick'&&tried&&S.tut==null?'<button type="button" class="ff-hostbtn" data-a="finish">끝내기</button>':''}</span>`);
 if(!z.street){
  const changes=new Map(z.result?.buildings.map(b=>[b.id,b.returnPercent]));
  z.street=streetVillage({holdings:z.holdings.map(h=>({...h,change:changes.get(h.id)})),cash:0,layout:'battle'});
 }
 street=z.street;
 let over='';
 if(ph==='pick')over=`<section class="scoutc" aria-label="상대 마을 업종 비중">${Object.entries(by).sort((a,b)=>b[1]-a[1]).map(([k,w])=>`<span><i style="background:${secColor(k)}"></i>${SEC[k]} <b>${w}%</b></span>`).join('')}</section>`+hand(z.cards,z.sel,'use',z.used,S.tut==null?bubble('think',z.line):'');
 if(ph==='processing')over='<p class="battle-progress" role="status">카드 영향을 반영하고 있어요</p>';
 if(ph==='show'){const d=-z.result.villageReturnPercent,x=dmg(-d),k=stars(s,d);over=`<div class="ff-popsheet res" aria-label="카드 결과"><div class="dmgb"><span><small>${CARD[z.card][0]} · ${x[0]}</small><b class="big ${x[2]}">${x[1]}</b></span>${starRow(k)}</div>${bubble('explain',talk(s,z.card).join('<br>'))}<div class="row2">${btn('다른 카드','again',n===3?'flat':'pri')}${btn(n===3?'끝내고 별 셋 받기':'끝내기','finish',n===3?'pri':'flat')}</div>${note}</div>`}
 if(ph==='end'){const [c,d]=best(),first=S.done[s.id]==null,tt=s.tt||[10,15,20];over=pop(`${starRow(n)}<h3 class="popt ctr">${n?'승리!':'마을이 버텼어요'}</h3>${kv([['최고 피해율',dmg(-Math.max(0,d))[1]],n?['보상',first?won(s.id==='p'?1e7:REWARD):'처음 한 번만']:['별 1개 기준',tt[0]+'%']])}${bubble(n?'cheer':'sad',n?`${CARD[c][0]} 카드가 제일 아팠어요.`:'다른 카드는 어떨까요?')}<div class="row2">${s.id==='p'?btn('보상 받기','prac'):n?btn(first?'보상 받기':'학습으로','claim'):btn('더 해 보기','again','flat')+btn('학습으로','claim')}</div>${note}`,'again')}
 const quit=R.quit?pop(`<h3 class="popt">그만할까요?</h3><span class="mut">이번 판의 별이 사라져요</span><div class="row2">${btn('나가기','go:map','flat')}${btn('계속하기','close')}</div>`):'';
 return {header:head,street:street.markup,overlay:over,dialog:quit,phase:ph};
};
// ── 튜토리얼: 화면, 눌러야 할 곳, 말(없으면 말풍선 없음), 키우마 자세, 아무 데나 눌러 넘기기(1)
const TUT=[
['home',null,'반가워요, 키우마예요!<br>주식으로 마을을 키워 봐요.','hello',1],
['home','[data-a="go:trade"]','첫 주식을 사 볼까요?','buy'],
['trade','[data-a="stock:gk"]'],
['stock','[data-a="order:buy"]'],
['stock','[data-a="fill"]'],
['home','.ff-vt','첫 건물이 생겼어요!<br>건물 하나가 종목 하나예요.','build',1],
['home','[data-a="go:map"]','현금은 학습에서 벌어요.','point'],
['map','[data-a="play:p"]'],
['ses','.scoutc','정보기술이 80%예요.<br>무엇에 약할까요?','think',1],
['ses','[data-a="pick:chip"]','반도체 카드를 써 봐요!','battle'],
['ses','[data-a="use"]'],
['ses','.dmgb','피해율 10% 이상이면<br>승리예요!','cheer',1],
['ses','[data-a="again"]','다른 카드도 마음껏<br>써 볼 수 있어요.','explain',1],
['ses','[data-a="finish"]'],
['ses','[data-a="prac"]'],
['home','.ff-vt','굳건주식이 10% 올랐어요!<br>팔아 볼까요?','surprise'],
['stock','[data-a="order:sell"]'],
['stock','[data-a="fill"]'],
['home','.hs','1,000원 벌었어요!<br>총자산이 늘면<br>티어가 올라요.','proud',1],
['recap','[data-a="recapok"]'],
];
V.recap=()=>pg('마을이 크는 법','',`<div class="loop">${[['learn','1. 학습에서 이겨요','카드로 마을을 흔들고 현금을 받아요'],['trade','2. 주식을 사요','건물이 늘고, 값이 오르면 팔아 차익을 얻어요'],['crown','3. 총자산을 키워요','건물과 현금이 늘면 티어가 올라요']].map(x=>`<div><i>${ic(I[x[0]])}</i><span><b>${x[1]}</b><small>${x[2]}</small></span></div>`).join('')}</div>`,btn('알겠어요','recapok'));
function tutNext(){S.tut++;const t=TUT[S.tut];if(t&&t[0]!==R.s)R={s:t[0]};save();draw()}
// 새로고침해도 튜토리얼은 하던 단계에서 이어간다
function resume(){const t=S.tut;if(!TUT[t]){S.tut=null;S.began=true;R={s:'home'};return}
 const at=q=>TUT.findIndex(x=>x[1]===`[data-a="${q}"]`),use=at('use'),buying=t<at('play:p');
 if(TUT[t][0]==='ses'){startSes('p',true);if(t===use)ses.sel='chip';if(t>use){ses.card='chip';ses.result=learningResult(`p:${ses.id}:${++ses.attempt}`,PRACTICE,'chip',ses.holdings);ses.used.chip=-ses.result.villageReturnPercent;ses.phase=t>at('finish')?'end':'show'}return}
 R={s:TUT[t][0]};if(R.s==='stock'){R.c='gk';R.from=buying?'go:trade':'go:home';if(TUT[t][1].includes('fill')){R.o=buying?'buy':'sell';R.n=1}}}
function coach(){const t=S.tut!=null&&TUT[S.tut],ph=$('.ff-phone');if(!ph)return;
 ph.querySelectorAll('.veil,.spot,.coach').forEach(el=>el.remove());
 if(!t||t[0]!==R.s||(R.s==='ses'&&ses?.phase==='processing'))return;
 const z=ph.getBoundingClientRect(),k=z.width/ph.offsetWidth,el=t[1]&&ph.querySelector(t[1]);let y=0,hh=0,o='';
 if(el){const r=el.getBoundingClientRect(),p=el.matches('.ff-vt')?-6:5;let x=(r.left-z.left)/k-ph.clientLeft-p,w=r.width/k+2*p;y=(r.top-z.top)/k-ph.clientTop-p;hh=r.height/k+2*p;if(el.matches('.hs'))hh=Math.min(hh,108);if(el.matches('.ff-vt')){y+=hh*.3;hh*=.7}const fx=Math.max(2,x);w=Math.min(w-(fx-x),ph.clientWidth-4-fx);o=`<div class="spot${t[4]?'':' do'}${t[0]==='recap'?' lite':''}" style="left:${fx}px;top:${y}px;width:${w}px;height:${hh}px"></div>`}else o='<div class="spot none" style="left:50%;top:40%;width:0;height:0"></div>';
 ph.insertAdjacentHTML('beforeend',`<div class="veil"></div>${o}`);if(!t[2])return;
 ph.insertAdjacentHTML('beforeend',`<div class="coach" aria-live="polite">${km(t[3])}<div>${t[2]}${t[4]?'<em>화면을 누르면 다음</em>':''}</div></div>`);
 const c=ph.querySelector('.coach'),ch=c.offsetHeight,ps=el?.closest('.ff-popsheet'),above=(ps?(ps.getBoundingClientRect().top-z.top)/k-ph.clientTop:y)-ch-16;c.style.top=(!el?(ph.clientHeight-ch)/2:above>44?above:Math.min(y+hh+16,ph.clientHeight-8-ch))+'px'}
// ── 진지 모드
const CU=()=>{S.ser??={acc:0,sc:'fed',edit:null,limit:20,custom:null};return S.ser};
const base=()=>{const u=CU(),a=ACCTS[u.acc].h.length?ACCTS[u.acc].h:(u.custom||[]);const t=a.reduce((x,y)=>x+y[2],0);return a.map(x=>[x[0],x[1],x[2]/t*100,x[2]])};
const sv=(sc,n,s)=>Object.entries(mixOf(n,s)).reduce((a,[k,w])=>a+sc.r[k]*w/100,0),sp=(sc,h)=>h.reduce((a,x)=>a+sv(sc,x[0],x[1])*x[2]/100,0),sc=()=>SCN.find(x=>x.id===CU().sc);
const gap=(a,k)=>{const d=Math.abs(a-k);return d<.05?'코스피와 비슷해요':`코스피보다 <b>${(r1(a)-r1(k)).toFixed(1).replace('-','').replace('−','')}%p</b> ${a<k?'더':'덜'} 하락`};
const accName=()=>ACCTS[CU().acc].n;
V.pf=()=>{const h=base(),t=h.reduce((a,x)=>a+x[3],0);return host('내 포트폴리오','',`<button type="button" class="r ff-hostbtn" data-a="accs">${accName()} ▾</button>`)+`<div class="ff-stage" style="display:flex;flex-direction:column"><div class="pg">${h.length?card('',`<span class="mut">${ACCTS[CU().acc].h.length?'총 평가금액':'체험 금액'}</span><span class="big">${won(t)}</span>`)+card(`보유 종목<small>${h.length}종목</small>`,`<div>${(W=>h.map((x,i)=>ln(x[0],`${x[1]==='etf'?'ETF':SEC[x[1]]} · 비중 ${W[i]}%`,`<b>${won(x[3])}</b>`)).join(''))(r100(h.map(x=>x[2])))}</div>`):card('','<span>보유 종목이 없어요</span><span class="mut">종목을 직접 골라 체험할 수 있어요</span>')+btn('직접 구성하기','custom')}</div>${h.length?`<div class="pf">${btn('프리셋','go:presets','flat')}${btn('스트레스 테스트','go:scn')}</div>`:''}${R.acc?pop(`<h3 class="popt">계좌 선택</h3><div class="opts">${connectedAccount?btn('연결된 계좌','livepf','flat'):''}${ACCTS.map((a,i)=>`<button type="button" class="opt" data-a="acc:${i}" aria-pressed="${i===CU().acc}">${a.n}<br><small class="mut">${a.h.length?a.h.length+'종목':'보유 종목 없음'}</small></button>`).join('')}</div>`):''}</div>`};
V.scn=()=>pg('시나리오 선택','go:pf',SCN.map(x=>`<button type="button" class="sc" data-a="scn:${x.id}"><b>${x.t}</b><span class="v">${sg(x.k)}</span><small>${x.src}</small><span class="tg">${x.tag}</span></button>`).join('')+'<span class="mut">오른쪽 숫자는 코스피 하락폭이에요</span>');
V.scd=()=>{const x=sc();return pg(x.t,'go:scn',card('이런 일이 한꺼번에 일어나요',`<div>${x.vars.map(v=>ln(v[0],'',`<b>${v[1]}</b>`)).join('')}</div>`)+card('출처',`<span class="mut">${x.src}${x.note?'<br>'+x.note:''}</span>`),btn('내 포트폴리오에 적용','apply'))};
function alloc(x,h){const w={};h.forEach(a=>Object.entries(mixOf(a[0],a[1])).forEach(([k,p])=>w[k]=(w[k]||0)+a[2]*p/100));return Object.keys(MW).map(k=>[k,(w[k]||0)-MW[k],((w[k]||0)-MW[k])/100*(x.r[k]-x.k),w[k]||0]).sort((a,b)=>Math.abs(b[2])-Math.abs(a[2]))}
V.sres=()=>{const x=sc(),h=base(),t=h.reduce((a,y)=>a+y[3],0),m=sp(x,h),al=alloc(x,h),mx=Math.max(...al.map(a=>Math.abs(a[2])),.1),top=h.map(y=>[y[0],y[1],y[2]*sv(x,y[0],y[1])/100,sv(x,y[0],y[1]),y[2]]).sort((a,b)=>a[2]-b[2]),lim=CU().limit,all=SCN.map(s=>[s,sp(s,h)]),bad=all.filter(a=>-a[1]>lim).length,worst=all.slice().sort((a,b)=>(a[1]-a[0].k)-(b[1]-b[0].k))[0],main=al[0];
return pg('스트레스 테스트 결과','go:scd',`<h3 class="sec">얼마나 떨어질까요?</h3>`+card(x.t,`<div class="big down">${sg(m)}</div>${bars([['코스피',x.k,1],['내 계좌',m]])}<div>${gap(m,x.k)}</div>${kv([['지금',won(t)],['충격 뒤',won(t*(1+m/100))]])}`)
+`<h3 class="sec">왜 시장과 다를까요?</h3>`+card('시장과의 차이를 만든 업종',`<div class="dv">${al.slice(0,4).map(a=>`<div><span>${SEC[a[0]]}</span><em><i class="${a[2]>0?'p':''}" style="width:${Math.abs(a[2])/mx*48}%;${a[2]>0?'left:50%':'right:50%'}"></i></em><b class="${cl(Math.round(a[2]*10))}">${(a[2]<0?'−':'+')+Math.abs(a[2]).toFixed(1)}%p</b></div>`).join('')}</div><span>${SEC[main[0]]} 비중이 시장보다 <b>${Math.abs(main[1]).toFixed(1)}%p ${main[1]>0?'높아서':'낮아서'}</b> ${main[2]<0?'더 떨어져요':'덜 떨어져요'}</span><span class="mut">${SEC[main[0]]} · ${x.why[main[0]]}</span>`)
+card('손실이 큰 종목',`<div>${top.slice(0,4).map(y=>ln(y[0],y[1]==='etf'?'담은 종목이 시장과 함께 하락':x.why[y[1]],`<b class="${cl(y[3])}">${sg(y[3])}</b>`,`<small>손실의 ${Math.round(y[2]/m*100)}%</small>`)).join('')}</div>`)
+`<h3 class="sec">무엇을 알 수 있을까요?</h3>`+card('지금 금액까지 회복하려면',`<div class="big up">+${(100/(1+m/100)-100).toFixed(0)}%</div><span class="mut">떨어진 뒤 올라야 하는 폭이에요</span>`)
+card('시나리오별 비교',`<table class="tbl"><tr><th>시나리오</th><th>내 계좌</th><th>코스피</th></tr>${all.map(a=>`<tr><td>${a[0].t}</td><td><b class="down">${sg(a[1])}</b></td><td>${sg(a[0].k)}</td></tr>`).join('')}</table>${worst[1]-worst[0].k<-.05?`<span>시장보다 가장 약한 때: <b>${worst[0].t}</b></span>`:'<span>네 시나리오 모두 시장만큼 버텨요</span>'}`)
+card('내가 견딜 수 있는 손실',`<label><b id="lv">−${lim}%</b><input type="range" id="limit" min="5" max="70" step="5" value="${lim}" aria-label="견딜 수 있는 손실"></label><span id="lt">${limTxt(bad,h,x,lim)}</span>`)
+note,btn('시나리오','go:scn','flat')+btn('구성 바꿔 보기','edit'))};
const limTxt=(bad,h,x,lim)=>{const m=-sp(x,h);return `네 시나리오 중 <b>${bad}개</b>에서 이 선을 넘어요.${m>lim?` 이 시나리오에서는 현금을 <b>${Math.ceil((1-lim/m)*100)}%</b> 두어야 선 안에 들어와요.`:' 이 시나리오에서는 선 안에 있어요.'}`};
V.edit=()=>{const e=CU().edit,s=e.reduce((a,x)=>a+x[2],0);return pg('가상 편집',R.custom?'go:pf':'go:sres','<span class="mut">실제 계좌에는 영향이 없어요</span>'+card(`구성<small id="sumw">합계 ${s}%</small>`,`<div>${e.map((x,i)=>`<div class="wgt"><span><b>${x[0]}</b></span><b id="w${i}">${x[2]}%</b><button type="button" data-a="rm:${i}" aria-label="${x[0]} 제외">제외</button><input type="range" data-w="${i}" min="0" max="100" value="${x[2]}" aria-label="${x[0]} 비중"></div>`).join('')||'<span class="mut">종목을 추가해 주세요</span>'}</div>${btn('종목 추가','go:add','flat')}`),btn('100%로 맞추기','norm','flat',s===100||!s?'disabled':'')+btn(R.custom?'완료':'비교하기','cmp','pri',s!==100?'disabled':''))};
V.add=()=>{const q=R.q||'',e=CU().edit.map(x=>x[0]);return pg('종목 추가','back:edit',`<label class="srch">${ic(I.search,16)}<input id="q" placeholder="종목 이름" aria-label="종목 이름" value="${esc(q)}"></label>`+card('',`<div>${Object.entries(STOCKS).filter(([c,v])=>c!=='gk'&&!e.includes(v[0])&&v[0].toLowerCase().includes(q.toLowerCase())).map(([c,v])=>ln(v[0],v[1]==='etf'?'ETF':SEC[v[1]],'<b>추가</b>','','addc:'+c)).join('')||'<span class="mut">찾는 종목이 없어요</span>'}</div>`))};
V.cmp=()=>{const x=sc(),a=base(),b=CU().edit,ma=sp(x,a),mb=sp(x,b),W=r100(a.map(y=>y[2])),names=[...new Set([...a.map(y=>y[0]),...b.map(y=>y[0])])],ch=names.map(n=>[n,W[a.findIndex(y=>y[0]===n)]||0,b.find(y=>y[0]===n)?.[2]||0]).filter(y=>y[1]!==y[2]);return pg('비교','back:edit',card(x.t,bars([['코스피',x.k,1],['실제',ma,1],['편집본',mb]])+`<div>${Math.abs(mb-ma)<.05?'실제 구성과 비슷해요':`편집본이 <b>${Math.abs(mb-ma).toFixed(1)}%p</b> ${mb>ma?'덜':'더'} 떨어져요`}</div>`)+card('다른 시나리오에서는',`<table class="tbl"><tr><th>시나리오</th><th>실제</th><th>편집본</th></tr>${SCN.map(s=>`<tr><td>${s.t}</td><td>${sg(sp(s,a))}</td><td><b class="down">${sg(sp(s,b))}</b></td></tr>`).join('')}</table>`)+card('바뀐 비중',ch.length?`<div>${ch.map(y=>ln(y[0],'',`<b>${y[1]}% → ${y[2]}%</b>`)).join('')}</div>`:'<span class="mut">바뀐 비중이 없어요</span>')+'<span class="mut ctr">교육용 모의 결과예요. 투자 권유가 아니에요</span>',btn('프리셋 저장','psave','flat')+btn('다시 편집','back:edit'))};
V.presets=()=>pg('프리셋','go:pf',card('',S.presets.length?`<div>${S.presets.map((p,i)=>ln(p.n,p.h.length+'종목',ic(I.fwd,14),'','popen:'+i)).join('')}</div>`:'<span class="mut">저장한 프리셋이 없어요</span>'));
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
 const fxScreen = (R.s === 'self' && (R.fx || R.hit)) || (R.s === 'ses' && ['processing', 'show'].includes(ses?.phase));
 if (!fxScreen) stopFx();   // 연출 중인 화면(스트레스 테스트·학습 한 판)을 떠나거나 다른 카드로 돌아가면 연출을 지워요
 const previousPageScroll = $('.pg')?.scrollTop;
 const previousSheetScroll = $('.ff-sheet-full')?.scrollTop;
 const sameScreen = draw.last === R.s;
 const home = R.s === 'home' || R.s === 'acct';
 const livePortfolio = R.s === 'pf' && connectedAccount && !samplePortfolio;

 street=undefined;
 const shell={revision:++revision,webview,toast:toastMsg};
 if(home)render({...shell,kind:'home',home:homeScreen()});
 else if(livePortfolio)render({...shell,kind:'portfolio'});
 else if(R.s==='ses')render({...shell,kind:'battle',battle:V.ses()});
 else render({...shell,kind:'markup',markup:V[R.s]()});

 if (sameScreen && $('.pg')) $('.pg').scrollTop = previousPageScroll || 0;
 if (sameScreen && $('.ff-sheet-full')) $('.ff-sheet-full').scrollTop = previousSheetScroll || 0;
 draw.last = R.s;
 mountStreet();
 coach();

 const serious = ['pf','scn','scd','sres','edit','add','cmp','presets'].includes(R.s);
 const section = serious ? 'pf' : R.s === 'ses' ? 'map' : R.s;
 $$('#side [data-j]').forEach(button => button.setAttribute('aria-pressed', button.dataset.j === section));
 const market = $('#mk');
 if (market) market.textContent = '장 시간: ' + (S.market ? '열림' : '닫힘');
}
function nav(r){toastMsg='';R=r;save();draw()}
function toast(a,b=''){toastMsg=`<div class="toast" role="status"><span>${a}</span><span>${b}</span></div>`;draw();clearTimeout(toast.t);toast.t=setTimeout(()=>{toastMsg='';$('.toast')?.remove()},2600)}
// 학습을 하나 깰 때마다 시세가 조금 움직인다(시제품)
function tick(){const k=Object.keys(S.done).length;BASE.forEach((c,i)=>{if(c==='gk'||live.has(c))return;const m=((i*7+k*5)%9-3.4)/100;S.px[c]=Math.max(100,Math.round(S.px[c]*(1+m)/100)*100)})}
const A={
go:s=>{if(s==='home'&&R.s==='home')return;if(s==='map'&&ses){const m=ses.s.id;ses=null;return nav({s,m})}if(s==='trade'&&R.s==='stock')return nav({s,k:R.k,g:R.g,q:R.q,tv:R.tv});nav({s})},back:s=>nav({s,custom:R.custom}),close:()=>{const q=R.quit;delete R.o;delete R.n;delete R.done;delete R.quit;delete R.acc;draw();if(q&&ses?.phase==='processing')revealCard(ses)},
begin:()=>{const m=S.market;S=fresh();S.market=m;S.began=true;S.tut=0;nav({s:'home'})},
soon:()=>toast('공격은 준비 중이에요'),alertd:i=>{if(S.atks?.[i])S.atks[i].seen=true;nav({s:'alertd',i:+i})},retest:f=>nav({s:'self',f}),
bld:(x,e)=>{const c=e.dataset.k||Object.keys(STOCKS).find(k=>STOCKS[k][0]===e.dataset.v);if(S.hold[c])nav({s:'stock',c,from:'go:home'})},
stock:c=>{if(!live.has(c)&&STOCKS[c][4])getPrices([STOCKS[c][4]]).then(({quotes})=>{applyQuotes(quotes);save();if(R.s==='stock'&&R.c===c&&!R.o)draw()},()=>{});nav({s:'stock',c,from:R.s==='acct'?'go:acct':'go:trade',k:R.k,g:R.g,q:R.q,tv:R.tv})},tv:t=>{R.tv=t;resetLists();draw();const p=$('.pg');if(p)p.scrollTop=0},quick:v=>{const [o,c]=v.split(':');R.c=c;A.order(o)},kind:k=>{R.k=R.k===k?'':k;R.g='';resetLists();draw()},grp:g=>{R.g=g;resetLists();draw()},more:()=>{more(listKey());draw()},order:o=>{R.o=o;R.n=1;draw()},side:o=>{if(o!==R.o)A.order(o)},
qty:v=>{const max=R.o==='sell'?S.hold[R.c].q:Math.floor(S.cash/S.px[R.c]);R.n=Math.max(1,Math.min(Math.max(1,max),v==='+max'?max:v==='+10'?(R.n===1?10:R.n+10):R.n+ +v));draw()},
fill:()=>{const c=R.c,q=R.n,p=S.px[c],sell=R.o==='sell',h=S.hold[c],a=q*p,n=STOCKS[c][0];let pl;if(!p)return;if(sell){if(!Number.isInteger(q)||q<1||!h||q>h.q)return;pl=q*(p-h.a);S.cash+=a;h.q-=q;if(!h.q)delete S.hold[c];S.real+=pl}else{if(!Number.isInteger(q)||q<1||a>S.cash)return;S.cash-=a;S.hold[c]=h?{q:h.q+q,a:(h.q*h.a+a)/(h.q+q)}:{q,a:p}}S.log.unshift({n,q,a,t:sell?'매도':'매수',...(sell?{pl}:{})});
 // 튜토리얼은 마을로 돌아가고, 그 밖에는 주문한 화면에 체결 창을 띄운다
 nav(S.tut!=null?{s:'home'}:{s:R.s,c,from:R.from,k:R.k,g:R.g,q:R.q,tv:R.tv,done:{sell,n,q,p,a,pl,left:S.hold[c]?.q||0,avg:S.hold[c]?.a,at:new Date().toTimeString().slice(0,8)}})},
rename:()=>{S.name=NAMES[(NAMES.indexOf(S.name)+1)%NAMES.length];draw()},scope:x=>{const n=$('#nm').value.trim();if(n)S.name=n;S.scope=x;draw()},confok:()=>{const n=$('#nm').value.trim();if(n)S.name=n;nav({s:R.first?'home':'acct'});toast(R.s==='home'&&S.log.length<3?`${esc(S.name)}에 온 걸 환영해요`:'저장했어요')},
pick:c=>{if(R.s==='self'){if(R.hit)return;R.f=c}else if(ses?.phase==='pick'&&ses.cards.includes(c)&&!R.quit)ses.sel=c;else return;draw()},selfuse:()=>{if(R.fx||R.hit)return;const run=R,f=R.f;clearTimeout(timer);stopFx();
 const mine=fx=playAttack({stage:()=>$('.ff-stage'),card:f,targets:fxTargets(f)});R.fx=1;draw();
 mine.done.then(()=>{if(R!==run||fx!==mine)return;delete R.fx;R.hit=1;draw();mine.aftermath();timer=setTimeout(()=>{if(R===run)nav({s:'selfr',f})},2200)})},
node:id=>{if(R.s==='map'&&S.tut==null)slide(id)},step:d=>{const s=STAGES[STAGES.indexOf(sel())+ +d];if(s)slide(s.id)},play:id=>{if(R.s==='map'&&String(sel().id)===id&&(id==='p'||open(+id)))startSes(id)},quit:()=>{if(S.tut!=null)return;if(ses.phase!=='processing'&&!Object.keys(ses.used).length)return A.go('map');R.quit=1;draw();$('[data-a="close"].ff-btn')?.focus()},
use:playCard,
again:()=>{if(!ses||!['end','show'].includes(ses.phase)||R.quit)return;mountedStreet?.resetDamage();Object.assign(ses,{phase:'pick',card:null,result:null,line:ses.s.tip});draw();$('[data-a^="pick:"]')?.focus()},
finish:()=>{if(!ses||!['pick','show'].includes(ses.phase)||!Object.keys(ses.used).length||R.quit)return;ses.phase='end';draw();$('.ses [data-a="claim"],.ses [data-a="prac"],.ses .ff-popsheet [data-a="again"]')?.focus()},
claim:()=>{if(ses?.phase!=='end'||R.quit)return;const s=ses.s,n=stars(s,best()[1]),f=S.done[s.id]==null,b=tier();if(n){S.done[s.id]=Math.max(S.done[s.id]||0,n);if(f){S.cash+=REWARD;tick()}}ses=null;nav({s:'map',m:s.id});if(f&&n)toast('보상을 받았어요',tier()!==b?`${tier()} 티어!`:'+'+won(REWARD))},
prac:()=>{if(ses?.s!==PRACTICE||ses.phase!=='end')return;S.cash+=1e7;S.px.gk=11000;ses=null;nav({s:'home'})},recapok:()=>{S.tut=null;nav({s:'conf',first:1})},
samplepf:()=>{samplePortfolio=true;CU().acc=0;nav({s:'pf'})},livepf:()=>{samplePortfolio=false;nav({s:'pf'})},accs:()=>{R.acc=1;draw()},acc:i=>{CU().acc=+i;CU().edit=null;nav({s:'pf'})},custom:()=>{CU().edit=[];nav({s:'edit',custom:1})},scn:i=>{CU().sc=i;nav({s:'scd'})},apply:()=>nav({s:'sres'}),
edit:()=>{const h=base(),w=r100(h.map(x=>x[2]));CU().edit=h.map((x,i)=>[x[0],x[1],w[i]]);nav({s:'edit'})},rm:i=>{CU().edit.splice(+i,1);draw()},addc:c=>{CU().edit.push([STOCKS[c][0],STOCKS[c][1],CU().edit.length?0:100]);nav({s:'edit',custom:!base().length})},norm:()=>{const e=CU().edit,w=r100(e.map(x=>x[2]));e.forEach((x,i)=>x[2]=w[i]);draw()},
cmp:()=>{const u=CU();u.edit=u.edit.filter(x=>x[2]>0);if(R.custom||!base().length){u.custom=u.edit.map(x=>[x[0],x[1],x[2]*1e5]);nav({s:'pf'})}else nav({s:'cmp'})},psave:()=>{S.presets.push({n:`내 구성 ${S.presets.length+1}`,h:CU().edit.map(x=>[...x])});nav({s:'presets'});toast('저장했어요')},popen:i=>{if(!base().length)return;CU().edit=S.presets[+i].h.map(x=>[...x]);nav({s:'edit'})}};
// 결과는 한 카드에 한 번 만들어요. 그림이 준비되는 동안에도 직전 건물은 그대로예요.
async function playCard(){
 const z=ses;
 if(!z?.sel||z.phase!=='pick'||R.quit)return;
 z.card=z.sel;
 z.sel=null;
 z.phase='processing';
 z.result=learningResult(`${z.s.id}:${z.id}:${++z.attempt}`,z.s,z.card,z.holdings);
 draw();
 const mount=mountedStreet;
 if(!mount)return;
 await mount.ready;
 if(ses!==z||mount!==mountedStreet)return;
 emitCard('use',z);
 // 연출과 파손 그림 준비를 함께 기다려요. 나가기 창이 떠 있으면 revealCard가 보류하고, 계속하기에서 이어가요.
 stopFx();
 const mine=fx=playAttack({stage:()=>$('.ff-stage.ses'),card:z.card,targets:z.result.buildings.map(b=>({id:b.id,loss:-b.returnPercent}))});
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
 z.phase='show';
 z.used[z.card]=-z.result.villageReturnPercent;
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
document.addEventListener('click',e=>{const j=e.target.closest('[data-j]');if(j){const k=j.dataset.j;if(k==='market'){S.market=!S.market;save();draw();return}ses=null;clearTimeout(timer);if(k==='reset'){const m=S.market;S=fresh();S.market=m;nav({s:'start'})}else if(k==='skip'){const m=S.market;S=fresh();S.market=m;S.began=true;S.cash=10011000;nav({s:'home'})}else if(k==='full'){STAGES.forEach(s=>S.done[s.id]??=1);save();nav({s:'map'})}else{if(k!=='start'&&k!=='pf'&&S.tut!=null){S.tut=null;S.hold={};S.cash=10011000;S.px.gk=10000;S.log=[]}if(k==='home'&&!S.began){S.began=true;S.cash=10011000}if(k==='map'&&!S.began){S.began=true;S.cash=10011000}nav({s:k})}return}
 if(!e.target.closest('#app'))return;const t=S.tut!=null&&R.s===TUT[S.tut]?.[0]?TUT[S.tut]:null;
 if(t){if(R.s==='ses'&&ses?.phase==='processing')return;if(t[4]){tutNext();return}const el=$('#app').querySelector(t[1]);if(!el)return;const r=el.getBoundingClientRect(),hit=e.detail===0?el.contains(e.target):(e.clientX>=r.left-6&&e.clientX<=r.right+6&&e.clientY>=r.top-6&&e.clientY<=r.bottom+6);if(!hit)return;const use=t[1].includes('"use"');if(!use)S.tut++;act(el);if(!use){save();draw()}return}
 const pick=mountedStreet?.pick;
 const el=pick&&e.detail&&e.target.closest('.ff-street')&&!e.target.closest('.vtag')?pick(e):e.target.closest('[data-a]');if(el?.dataset.a&&!el.disabled)act(el)});
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('[role=button][data-a]')){e.preventDefault();e.target.click()}if(e.key==='Escape'&&S.tut==null)A.close()});
document.addEventListener('input',e=>{const t=e.target;if(t.id==='q'){R.q=t.value;if(e.isComposing)return;const p=t.selectionStart;draw();const n=$('#q');n.focus();n.setSelectionRange(p,p)}if(t.id==='limit'){const v=CU().limit=+t.value,h=base();$('#lv').textContent='−'+v+'%';$('#lt').innerHTML=limTxt(SCN.filter(s=>-sp(s,h)>v).length,h,sc(),v);save()}if(t.dataset.w){const x=CU().edit[+t.dataset.w];x[2]=+t.value;$('#w'+t.dataset.w).textContent=t.value+'%';const s=CU().edit.reduce((a,y)=>a+y[2],0);$('#sumw').textContent=`합계 ${s}%`;$('[data-a=cmp]').disabled=s!==100;$('[data-a=norm]').disabled=s===100||!s}
 if(t.id==='selfw'){R.w=+t.value;const f=document.createElement('div');f.innerHTML=V[R.s]();$('#sw').textContent=t.value+'%';$('#sm').textContent=f.querySelector('#sm').textContent}});
document.addEventListener('compositionstart',e=>{if(e.target.id==='q')composing=true});
document.addEventListener('compositionend',e=>{if(e.target.id==='q'){composing=false;R.q=e.target.value;draw();$('#q').focus()}});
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
// 학습 마을을 좌우로 끌어 넘긴다
{let g;
 const stop=e=>{if(!g||e.pointerId!==g.id)return;const {v,x,dx,run}=g;g=null;if(run!==R||!v.isConnected)return;v.style.transform='';
  const s=e.type==='pointerup'&&Math.abs(dx)>48&&STAGES[STAGES.indexOf(sel())-Math.sign(dx)];
  if(s)slide(s.id,dx);else if(dx&&!matchMedia('(prefers-reduced-motion: reduce)').matches)v.animate([{transform:`translateX(${x}px)`},{transform:'none'}],{duration:200,easing:'ease-out'})};
 addEventListener('pointerdown',e=>{const f=e.target.closest('.lrn .ff-village');if(!f||g||S.tut!=null||e.button)return;g={id:e.pointerId,v:f.querySelector('.ff-street'),k:f.getBoundingClientRect().width/f.clientWidth,sx:e.clientX,dx:0,x:0,run:R}});
 addEventListener('pointermove',e=>{if(!g||e.pointerId!==g.id)return;const d=(e.clientX-g.sx)/g.k;if(!g.dx&&Math.abs(d)<6)return;g.dx=d;g.x=STAGES[STAGES.indexOf(sel())-Math.sign(d)]?d:d/4;g.v.style.transform=`translateX(${g.x}px)`});
 addEventListener('pointerup',stop);addEventListener('pointercancel',stop)}
function fit(){
 document.documentElement.toggleAttribute('data-tall',!webview||innerHeight>=640);
 if(!webview)zoom();
}
fit();
addEventListener('resize',()=>{fit();if(webview)coach();else draw()});
if (params.get('entry') === 'portfolio')R={s:'pf'};
else if(S.began&&S.tut==null)R={s:'home'};
else if(S.tut!=null)resume();
draw();
loadPrices(true);
document.fonts?.ready.then(coach);
}
