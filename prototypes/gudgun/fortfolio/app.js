const $=q=>document.querySelector(q),$$=q=>[...document.querySelectorAll(q)];
const ic=(d,s=20)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d.split('|').map(p=>`<path d="${p}"/>`).join('')}</svg>`;
const I={store:"M4 11v9h16v-9|M3 9l2-5h14l2 5|M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0|M10 20v-5h4v5",unzoom:"M9 4v5H4|M15 4v5h5|M9 20v-5H4|M15 20v-5h5",back:"M15 5l-7 7 7 7",fwd:"M9 5l7 7-7 7",x:"M6 6l12 12M18 6 6 18",attack:"M5 21V4|M5 4.5h13l-2.5 4 2.5 4H5",trade:"M8 20V4M4 8l4-4 4 4|M16 4v16M12 16l4 4 4-4",learn:"M12 6.5C10 5 7 4.5 3.5 4.5v13.5c3.5 0 6.5.5 8.5 2 2-1.5 5-2 8.5-2v-13.5c-3.5 0-6.5.5-8.5 2z|M12 6.5V20",bell:"M6 17V11a6 6 0 0 1 12 0v6l1.5 2h-15z|M10 21.5h4",search:"M16.5 10.5a6 6 0 1 1-12 0a6 6 0 1 1 12 0|M15 15l5 5",lock:"M5.500 11h13v10h-13z|M8.500 11V8a3.500 3.500 0 0 1 7 0v3",stress:"M13 3 5 13.500h6L10 21l8-10.500h-6z",boss:"M4 20V8l3 2 2-5 3 4 3-4 2 5 3-2v12z|M10 20v-5h4v5",crown:"M4 18 3 8l5 4 4-7 4 7 5-4-1 10z",build:"M3 11 12 4l9 7|M5.500 10v10h13V10|M10 20v-5.500h4V20",list:"M9 6h11M9 12h11M9 18h11|M4.500 6h.1M4.500 12h.1M4.500 18h.1",etf:"M4 4h7v7H4z|M13 4h7v7h-7z|M4 13h7v7H4z|M13 13h7v7h-7z",
it:ICON.chip,energy:"M9 3h6M10 3v6l-5.2 8.8A2.1 2.1 0 0 0 6.6 21h10.8a2.1 2.1 0 0 0 1.8-3.2L14 9V3|M7.3 15h9.4",materials:"M12 3 21 7.500 12 12 3 7.500z|M3 12l9 4.500 9-4.500|M3 16.500 12 21l9-4.500",industrial:ICON.china,mobility:"M4 17v-5l2.200-5h11.600L20 12v5z|M4 12h16|M6.500 17v2.500M17.500 17v2.500",finance:"M3 9.500 12 4l9 5.500z|M5.500 11v7M10 11v7M14 11v7M18.500 11v7|M3 21h18",consumer:ICON.ad,health:"M12 20s-8.500-4.800-8.500-11A4.600 4.600 0 0 1 12 6.500 4.600 4.600 0 0 1 20.500 9c0 6.200-8.500 11-8.500 11z",media:"M3 5h18v14H3z|M10 9l5.500 3-5.500 3z"};
const won=n=>(n<0?'−':'')+Math.abs(Math.round(n)).toLocaleString()+'원',swon=n=>(Math.round(n)===0?'':n<0?'−':'+')+won(Math.abs(n)),r1=n=>Math.sign(n)*Math.round(Math.abs(n)*10+1e-9)/10,sg=n=>{n=r1(n);return n===0?'0.0%':(n<0?'−':'+')+Math.abs(n).toFixed(1)+'%'},cl=n=>n<0?'down':n>0?'up':'';
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
const REWARD=100000,KEY='ff1203',NAMES=['하늘 마을 12','노을 마을 34','바다 마을 08','별빛 마을 57'];
const params=new URLSearchParams(location.search),webview=params.get('webview')==='1';
const VILLAGE_LIGHT_KEY='ff-village-light',VILLAGE_LIGHT={auto:'자동',day:'낮',night:'밤'};
let villageLight='auto',previewLight=params.get('time');
try{
 const saved=localStorage.getItem(VILLAGE_LIGHT_KEY);
 if(Object.hasOwn(VILLAGE_LIGHT,saved))villageLight=saved;
}catch{}
function syncVillageLight(){
 const hour=new Date().getHours();
 const theme=['day','night'].includes(previewLight)?previewLight:villageLight==='auto'?(hour<6||hour>=18?'night':'day'):villageLight;
 const root=document.documentElement;
 if(root.dataset.ffTime===theme)return;
 root.dataset.ffTime=theme;
 for(const village of $$('.hom .ff-vlg'))if(village.view)render(village);
}
const reviewCount=location.hostname==='127.0.0.1'&&location.pathname.endsWith('/fortfolio/village.html')
 && /^(0|1|2|12|13|16|20)$/.test(params.get('review')??'')?Number(params.get('review')):null;
const fresh=()=>({name:NAMES[0],scope:'전체 공개',cash:10000,hold:{},px:Object.fromEntries(Object.entries(STOCKS).map(([k,v])=>[k,v[2]])),done:{},log:[],atks:null,atk:null,ch:[],v:3,tut:null,began:false,real:0,market:true,presets:[],ser:null});
let S=fresh();try{const o=JSON.parse(localStorage.getItem(KEY)||'{}');S={...fresh(),...o,v:3};
 // 튜토리얼 단계가 23개에서 20개로 줄었다(v3). 하던 단계는 같은 자리로 옮긴다
 if(o.tut>=10&&!(o.v>=2))S={...fresh(),began:true,tut:0};else if(o.tut!=null&&o.v!==3)S.tut=[0,1,1,2,3,4,5,6,7,7,8,9,10,11,12,13,14,15,16,17,18,19,19][o.tut]??0}catch{}
if(reviewCount!==null){
 S={...fresh(),began:true,cash:10011000};
 S.hold=Object.fromEntries(Object.keys(STOCKS).filter(k=>S.px[k]>0).slice(0,reviewCount)
  .map(k=>[k,{q:Math.ceil(500000/S.px[k]),a:S.px[k]}]));
 // fountain=0·1·2·3은 광장 검수용 잔액이에요.
 const sampleCash={0:0,1:100_000,2:1_000_000,3:3_000_000}[params.get('clock')??params.get('piggy')??params.get('fountain')];
 if(typeof sampleCash==='number')S.cash=sampleCash;
 document.title+=' · 모의 검수';
}
const save=()=>{if(reviewCount===null)try{localStorage.setItem(KEY,JSON.stringify(S))}catch{}};
let R={s:'start'},T=null,ses=null,toastMsg='',timer=0;
// ── 계산
const ownedStocks=()=>Object.entries(S.hold).map(([k,h])=>({k,n:STOCKS[k][0],s:STOCKS[k][1],q:h.q,a:h.a,p:S.px[k],v:h.q*S.px[k]}));
const held=()=>ownedStocks().sort((a,b)=>b.v-a.v);
const bld=()=>held().reduce((a,h)=>a+h.v,0),cost=()=>held().reduce((a,h)=>a+h.q*h.a,0),tot=()=>bld()+S.cash;
const TIERS=['브론즈','실버','골드','플래티넘','다이아몬드','영웅'],TCUT=[0,10500000,13000000,17000000,25000000,50000000]; // 임시 구간
const tier=()=>TIERS[TCUT.filter(c=>tot()>=c).length-1];
const myHold=(ordered=held())=>{const b=bld();return ordered.map(h=>[h.n,h.s,h.v/b*100])};
// 내 마을의 업종 자리. 앞 자리일수록 가운데 광장에 가깝고, 처음 산 순서로 앉는다.
// 업종을 모두 팔아 자리가 비면 가장 먼 업종만 그 자리로 옮겨, 가까운 자리부터 빈틈없이 채운다
function seats(){const own=[...new Set(ownedStocks().map(h=>hasTile(h.s)?h.s:'etf'))],list=(S.seats||[]).map(s=>own.includes(s)?s:null);
 for(const s of own)if(!list.includes(s)){const i=list.indexOf(null);i<0?list.push(s):list[i]=s}
 while(list.includes(null)){const far=list.pop();if(far)list[list.indexOf(null)]=far}
 if(String(list)!==String(S.seats)){S.seats=list;save()}return list}
const r100=a=>{const s=a.reduce((x,y)=>x+y,0)||1,e=a.map(v=>v/s*100),f=e.map(Math.floor);let r=100-f.reduce((x,y)=>x+y,0);e.map((v,i)=>[v-f[i],i]).sort((x,y)=>y[0]-x[0]).slice(0,r).forEach(x=>f[x[1]]++);return f};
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
// 키우마 그림은 여기서만 고른다(img/pose-이름.png, 512px 정사각형)
const km=(p='hello')=>`<img src="img/pose-${p}.png" data-pose="${p}" alt="키우마">`;
// 그림은 건물 모델을 받는 데 방해되지 않게 화면이 뜬 뒤 하나씩 미리 받는다
{const L=['hello','point','cheer','worry','think','build','buy','battle','surprise','proud','sad','explain','run','wait'],next=()=>{const p=L.shift();if(!p)return;const i=new Image();i.onload=i.onerror=next;i.src=`img/pose-${p}.png`};addEventListener('load',next)}
const holdList=h=>`<div class="hold">${h.map(x=>`<div><i style="background:${secColor(x[1])}"></i><span>${x[0]}<small>${SEC[x[1]]}</small></span><b>${x[2]}%</b></div>`).join('')}</div>`;
const hitList=(f,h)=>{const W=r100(h.map(x=>x[2]));return `<div>${h.map((x,i)=>[...x,W[i],impact(f,x[0],x[1])]).sort((a,b)=>a[2]*a[4]-b[2]*b[4]).map(x=>ln(x[0],reason(f,x[1],x[4]),`<b class="${cl(x[4])}">${sg(x[4])}</b>`,`<small>비중 ${x[3]}%</small>`)).join('')}</div>`};
// ── 게임 화면
const V={};
V.start=()=>host('FortFolio','')+`<div class="ff-stage ff-hero"><div class="ff-village">${village([["삼성전자","it",22],["SK하이닉스","it",14],["현대차","mobility",10],["KB금융","finance",9],["셀트리온","health",8],["HD현대중공업","industrial",7],["NAVER","media",6],["POSCO홀딩스","materials",6],["LG화학","energy",5],["아모레퍼시픽","consumer",5],["신한지주","finance",4],["기아","mobility",4]],{top:40,home:true})}<span class="ff-vtag">예시 마을</span></div><div class="foot"><h2>위기를 공략하며<br>내 마을을 키워요</h2>${btn('시작하기','begin')}</div></div>`;
V.home=()=>{const h=myHold(ownedStocks()),b=bld(),n=S.tut==null?(S.atks||[]).filter(a=>!a.seen).length:0;return host('FortFolio','',`<button type="button" class="bell" data-a="go:alerts" aria-label="알림${n?`, 새 공격 ${n}건`:''}">${ic(I.bell)}${n?`<i>${n}</i>`:''}</button>`)+`<div class="ff-stage hom"><div class="ff-village">`+village(h,{top:84,width:108,act:'bld',cash:S.cash/(tot()||1),cashAmount:S.cash,seats:seats()})+`</div><button type="button" class="zfit" data-a="zfit" aria-label="마을 원래 크기" hidden>${ic(I.unzoom)}</button><div class="acts"><button type="button" data-a="go:map">${ic(I.learn)}학습</button><button type="button" data-a="go:trade">${ic(I.store)}상점</button><button type="button" class="off" data-a="soon">${ic(I.attack)}공격<small>준비 중</small></button></div>${sheet(0)}</div>`};
const sheet=open=>{const b=bld(),c=S.cash,t=tot(),pl=b-cost(),hs=held(),w=r100(hs.map(h=>h.v));return `<div class="ff-sheet hs${open?' ff-sheet--open':''}"><div class="ff-sheet-grab" data-a="${open?'go:home':'go:acct'}" role="button" tabindex="0" aria-expanded="${!!open}" aria-label="내 자산"><span class="hd"></span><div class="ff-sheet-peek"><div class="hs-t"><span class="l"><small>총자산</small><b>${won(t)}</b></span><span class="tier">${tier()}</span></div><div class="mix" style="--b:${t?b/t*100:0}%"><i></i><i></i></div><div class="mixl"><span>건물 <b>${won(b)}</b></span><span>현금 <b>${won(c)}</b></span></div></div></div><div class="ff-sheet-full">${hs.length?card('',`<div><span class="mut">평가손익</span><div class="big ${cl(pl)}">${swon(pl)}</div><b class="${cl(pl)}">${sg(pl/cost()*100)}</b></div>`):''}${hs.length?`<button type="button" class="row1" data-a="go:self">${ic(I.stress,18)}내 마을 스트레스 테스트${ic(I.fwd,14)}</button>`:''}${card(`보유 종목<small>${hs.length}종목</small>`,hs.length?`<div class="ff-acct">${hs.map((h,i)=>{const r=(h.p/h.a-1)*100;return `<div class="ff-acct-row" data-a="stock:${h.k}" role="button" tabindex="0"><span class="bar" style="background:${secColor(h.s)}"></span><span class="nm">${h.n}</span><span class="amt num">${won(h.v)}</span><span class="meta">${SEC[h.s]} · 비중 <b>${w[i]}%</b></span><span class="ret num ${cl(r)}">${sg(r)}</span><span class="cells">${Array.from({length:16},(_,k)=>`<i${k<Math.max(1,Math.round(w[i]*.16))?` style="background:${secColor(h.s)}"`:''}></i>`).join('')}</span></div>`}).join('')}</div>`:'<span class="mut">보유 종목이 없어요</span>')}<button type="button" class="row1" data-a="go:log">${ic(I.list,18)}거래 내역${ic(I.fwd,14)}</button><button type="button" class="row1" data-a="go:conf">${ic(I.build,18)}마을 설정<small>${S.scope}</small>${ic(I.fwd,14)}</button></div></div>`};
V.acct=()=>st('FortFolio','',village(myHold(ownedStocks()),{cash:S.cash/(tot()||1),cashAmount:S.cash,seats:seats()}),sheet(1),'hom');
// 받은 공격. 시제품은 튜토리얼 뒤 첫 매수 때 예시 기록을 만들고, 피해는 그때 구성으로 고정해 계산한다
const attack=()=>{if(S.atk){S.atks??=[{who:'노란 마을 14',f:S.atk.f,h:S.atk.h,t:Date.now(),seen:!!S.seen}];S.atk=null;save()}if(S.atks||S.tut!=null||!held().length)return;const h=myHold();S.atks=[['노란 마을 14','rate',0],['바다 마을 08','oil',1],['별빛 마을 57','chip',3]].map(([who,f,ago])=>({who,f,h,t:Date.now()-ago*864e5,seen:ago>0}));save()};
const when=t=>{const d=new Date(t),n=new Date(),k=Math.round((new Date(n.getFullYear(),n.getMonth(),n.getDate())-new Date(d.getFullYear(),d.getMonth(),d.getDate()))/864e5);return k<1?'오늘':k===1?'어제':`${d.getMonth()+1}월 ${d.getDate()}일`};
V.alerts=()=>pg('받은 공격','go:home',S.atks?.length?card('',`<div>${S.atks.map((a,i)=>{const x=dmg(total(a.f,a.h));return `<div class="ln al"><span><b>${a.who}${a.seen?'':'<i role="img" aria-label="안 읽음"></i>'}</b></span><span>${x[0]} <b class="${x[2]}">${x[1]}</b></span>${btn('상세보기','alertd:'+i,'flat ff-btn--sm',`aria-label="${a.who} 상세보기"`)}</div>`}).join('')}</div>`):card('',`<div class="none">${km('wait')}<span class="mut">받은 공격이 없어요</span></div>`));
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
// 매매. 전일 종가와 대비는 현재가와 등락률에 맞춘 예시값이에요
const unit=(c,p)=>STOCKS[c][1]==='etf'?(p<2000?1:5):p<2000?1:p<5000?5:p<20000?10:p<50000?50:p<200000?100:p<500000?500:1000;
const quote=c=>{const p=S.px[c],b=c==='gk'?STOCKS[c][2]:p/(1+STOCKS[c][3]/100),t=unit(c,b),prev=Math.round(b/t)*t;return {p,prev,d:p-prev,r:(p-prev)/prev*100}};
// 건물 상점. 업종마다 건물이 하나라서 상점에는 업종 건물을 진열하고, 회사는 건물 안에서 고른다
const SK=['it','mobility','finance','health','industrial','materials','energy','consumer','media','etf'],SN={...SEC,finance:'금융·부동산'};
// 연습 종목(굳건주식)은 튜토리얼과 보유 중일 때만 혼자 보인다
const firms=k=>Object.keys(STOCKS).filter(c=>c!=='gk'&&STOCKS[c][1]===k);
const secTile=k=>`<i class="sic" style="--c:${secColor(k)}">${ic(I[k],13)}</i>`;
// 키움 거리 원본 건물(2단계)을 업종 색 필지 위에 올린다. 아틀라스 칸의 바닥 중심은 (171,518)
const plot=(k,h,w)=>{const t=TILE[k],[l,y,r,b]=KiwoomStreet.BOUNDS[t][1],sw=r-l,sh=b-y,n=Math.min(h/Math.max(sh,330),w/Math.max(sw,262)),px=v=>(v*n).toFixed(1)+'px';
 return `<span class="plot" style="--c:${k==='etf'?'var(--brand)':secColor(k)};--ax:${px(171-l)};--ay:${px(518-y)};--pw:${px(284)}"><i class="bart" aria-hidden="true" style="width:${px(sw)};height:${px(sh)};background-size:${px(3420)} ${px(1908)};background-position:${px(-(t*342+l))} ${px(-(636+y))}"></i></span>`};
const cashTag=()=>`<span class="r cash"><i aria-hidden="true">₩</i><span class="sr">현금 </span><b>${won(S.cash)}</b></span>`;
const shopTitle=t=>`<span class="shop-title">${esc(t)}</span>`;
const building=(act,k,name)=>`<button type="button" class="bd" data-a="${act}">${plot(k,74,100)}<span class="cap">${secTile(k)}<b>${name}</b></span></button>`;
const firm=(c,act,x)=>{const v=STOCKS[c],h=S.hold[c],t=quote(c);return `<button type="button" class="firm" data-a="${act}" ${x}><span><b>${v[0]}</b><small>${h?`${h.q}주 보유`:'아직 없어요'}</small></span><span class="pr"><b>1주 ${won(t.p)}</b><small class="${cl(t.d)}">${sg(t.r)}</small></span></button>`};
const tradeList=()=>S.tut!=null?`<div class="shelf">${building('stock:gk','industrial','굳건주식')}</div>`:`<div class="shelf">${SK.map(k=>building('sector:'+k,k,SN[k])).join('')}</div>`;
const mine=()=>{const hs=held(),b=bld(),c=cost(),pl=b-c;
 if(!hs.length)return `<div class="noitem">${km('build')}<b>보유 종목이 없어요</b><span class="mut">상점에서 첫 건물을 지어 보세요</span>${btn('건물 둘러보기','tv:buy')}</div>`;
 const g={};hs.forEach(h=>(g[h.s]??=[]).push(h));
 return `<div class="worth"><span><small>건물 평가액</small><b>${won(b)}</b></span><span><small>평가손익</small><b class="${cl(pl)}">${swon(pl)}${r1(pl)?` <small>${sg(c?pl/c*100:0)}</small>`:''}</b></span></div>`
 +Object.entries(g).map(([k,L])=>`<section class="grp">
  ${plot(k,98,96)}
  <div class="grp-body">
   <h3 class="grp-h cap">${secTile(k)}<b>${SN[k]}</b></h3>
   ${L.map(h=>{const d=h.q*(h.p-h.a);return `<div class="own">
    <button type="button" class="own-i" data-a="stock:${h.k}">
     <b>${h.n}</b><b>${won(h.v)}</b>
     <small>${h.q}주 보유</small><small>평균 ${won(h.a)}</small>
     ${r1(d)?`<small class="own-change ${cl(d)}">${swon(d)} (${sg((h.p/h.a-1)*100)})</small>`:''}
    </button>
    <div class="own-b">${btn('더 짓기','quick:buy:'+h.k,'buy',`aria-label="${h.n} 더 짓기"`)}${btn('팔기','quick:sell:'+h.k,'flat',`aria-label="${h.n} 팔기"`)}</div>
   </div>`}).join('')}
  </div>
 </section>`).join('')};
V.trade=()=>{const tu=S.tut!=null,own=!tu&&R.tv==='acct';
 return host(shopTitle(own?'내 건물':'건물 상점'),'go:home',cashTag())
 +`<div class="pg shop${own?' shop-mine':''}">${own?mine():tradeList()}</div>`
 +(tu?'':`<div class="pf shopnav"><div class="seg">${[['acct','build','내 건물'],['buy','store','상점']].map(([t,i,n])=>`<button type="button" data-a="tv:${t}" aria-pressed="${(t==='acct')===own}">${ic(I[i],17)}${n}</button>`).join('')}</div></div>`)};
const orow=(k,v,z='')=>`<div class="${z}"><span>${k}</span><b>${v}</b></div>`;
// 건물 안: 처음에는 그 업종의 회사 목록만, 회사를 고르면 수량과 주문 버튼이 따라 나온다
// 튜토리얼은 아직 없는 회사를 직접 눌러야 고른 것이 된다
const picked=()=>!!R.c&&(S.tut==null||!!R.o||!!S.hold[R.c]);
const deal=k=>{const tu=S.tut!=null,on=picked(),rows=`<div class="firms" role="group" aria-label="회사 선택">${(R.c==='gk'?['gk']:firms(k)).map(f=>firm(f,tu?'order:buy':'co:'+f,`aria-pressed="${on&&f===R.c}"`)).join('')}</div>`;
 if(!on)return `<div class="ff-popsheet shopsheet">${rows}</div>`;
 const c=R.c,v=STOCKS[c],h=S.hold[c],sell=R.o==='sell'&&!!h,p=S.px[c],max=sell?h.q:Math.floor(S.cash/p),q=R.n||1,a=q*p,err=!(S.market||c==='gk')?'지금은 주문 시간이 아니에요':!sell&&a>S.cash?`현금이 ${won(a-S.cash)} 부족해요`:'';
 const mix=MIX[v[0]]?`<p class="mixline">담은 업종 ${Object.entries(MIX[v[0]]).sort((x,y)=>y[1]-x[1]).slice(0,3).map(([s,w])=>`<span>${SN[s]} ${w}%</span>`).join(' · ')}</p>`:'';
 return `<div class="ff-popsheet shopsheet">${rows}${mix}${h?`<div class="seg">${[['buy','더 짓기'],['sell','팔기']].map(([o,n])=>`<button type="button" data-a="order:${o}" aria-pressed="${sell===(o==='sell')}">${n}</button>`).join('')}</div>`:''}<div class="qty"><div class="step"><button type="button" data-a="qty:-1" aria-label="줄이기">−</button><span class="num" aria-live="polite">${q}주</span><button type="button" data-a="qty:1" aria-label="늘리기">+</button></div><button type="button" class="word" data-a="qty:+10">10주</button><button type="button" class="word" data-a="qty:+max">${sell?'전량':'최대'}</button></div>${btn(err?`<span role="alert">${err}</span>`:`${sell?`${q}주 팔기`:h?`${q}주 더 짓기`:'내 마을에 짓기'} · ${won(a)}`,'fill',sell?'sell':'buy',err||q<1||q>max?'disabled':'')}</div>`};
const built=()=>{const d=R.done,first=!d.sell&&d.left===d.q;return `<div class="ff-popsheet shopsheet" role="status"><div class="say">${km(d.sell?'wait':'cheer')}<p><b class="head">${d.sell?'팔았어요':first?'건설 완료!':'증축 완료!'}</b>${d.n} ${d.q}주${d.sell?'를 팔았어요':first?'로 건물을 지었어요':'를 더 지었어요'}</p></div><div class="orows">${orow(d.sell?'받은 금액':'건설 비용',won(d.a),'tt')}${orow('1주 체결가',won(d.p))}${d.sell?orow('실현 손익',swon(d.pl),cl(d.pl)):orow('평균 매수가',won(d.avg))}${orow('보유 수량',d.left+'주')}</div><div class="row2">${btn('내 마을 보기','go:home','flat')}${btn('확인','close')}</div></div>`};
V.stock=()=>{const c=R.c,k=c?STOCKS[c][1]:R.sec,on=picked(),h=on&&S.hold[c],own=held().filter(x=>x.s===k&&x.k!=='gk');
 // 거리의 건물 단계는 내 마을과 같은 비중 규칙을 따른다. 아직 없는 건물은 2단계로 미리 보여준다
 const street=on?[[STOCKS[c][0],k,h?h.q*S.px[c]/bld()*100:18]]:own.length?own.map(x=>[x.n,k,x.v/bld()*100]):[[SN[k],k,18]],tag=on?`${STOCKS[c][0]}${h?` ${h.q}주`:' 미리보기'}`:own.length?`보유 ${own.length}채`:'';
 return host(shopTitle(c==='gk'?STOCKS[c][0]:SN[k]+' 건물'),R.from||'go:trade',cashTag())+`<div class="ff-stage"><div class="ff-village">${village(street)}</div>${tag?`<span class="ff-vtag">${tag}</span>`:''}${R.done?built():deal(k)}</div>`};
V.log=()=>pg('거래 내역','go:acct',card('',S.log.length?`<div>${S.log.map(l=>ln(`${l.n} ${l.q}주`,l.t,`<b>${won(l.a)}</b>`,l.pl!=null?`<small class="${cl(l.pl)}">실현 ${swon(l.pl)}</small>`:'')).join('')}</div>`:'<span class="mut">거래 내역이 없어요</span>'));
V.conf=()=>pg('마을 설정',R.first?'':'go:acct',card('마을 이름',`<div class="nmf"><input id="nm" maxlength="12" value="${esc(S.name)}" aria-label="마을 이름">${btn('다른 이름','rename','flat ff-btn--sm')}</div>`)+card('공개',`<div class="opts">${['전체 공개','친구 공개','비공개'].map(x=>`<button type="button" class="opt" data-a="scope:${x}" aria-pressed="${S.scope===x}">${x}</button>`).join('')}</div><span class="mut">종목과 비중만 보여요. 금액은 보이지 않아요</span>`)+card('마을 낮·밤',`<div class="opts">${Object.entries(VILLAGE_LIGHT).map(([key,label])=>`<button type="button" class="opt" data-a="vlight:${key}" aria-pressed="${villageLight===key}">${label}</button>`).join('')}</div><span class="mut">자동은 기기 시간 기준 오전 6시에 낮, 오후 6시에 밤으로 바뀌어요</span>`),btn(R.first?'마을로 가기':'저장','confok'));
// 내 마을 스트레스 테스트
const CK=Object.keys(CARD);
// 공격 카드의 기호에 마을의 섹터 팔레트를 쓴다.
const battleCardSector={
 chip:'it',oil:'energy',rate:'finance',fx:'finance',crisis:'finance',
 virus:'health',china:'materials',ad:'media',drug:'health',order:'industrial'
};
function hand(cards,sel,act,used={}){
 const battle=act==='use';
 const action=sel?(battle?'':`<div class="use"><span><b>${CARD[sel][0]}</b><small>${CARD[sel][1]}</small></span>${btn('사용',act,'pri ff-btn--sm')}</div>`):'';
 const row=battle?`class="ff-hand battle-hand-row${sel?' has-selection':''}" role="group" aria-label="공격 카드"`:'class="grid6"';
 const handOrder=battle?[...cards.filter(c=>!Object.hasOwn(used,c)),...Object.keys(used)]:cards;
 return `<div class="hand${battle?' battle-hand':''}">${action}<div ${row}>${handOrder.map(c=>{
  const spent=battle&&Object.hasOwn(used,c);
  const selected=!spent&&c===sel;
  const content=battle?`
   <b class="battle-card-title">${CARD[c][0]}</b>
   <span class="battle-card-symbol"><img src="img/cards/${c}.png" alt="">
    ${selected?'<span class="battle-card-check" aria-hidden="true"></span>':''}
   </span>`
   :`<span class="art">${ic(ICON[c])}</span><b>${CARD[c][0]}</b>`;
  const detail=selected?' aria-describedby="battle-cond"':'';
  const style=battle?` style="--card-sector:${secColor(battleCardSector[c])}"${detail}`:'';
  const actionAttr=spent?`disabled aria-label="${esc(CARD[c][0])}, 사용한 카드"`:`data-a="pick:${c}"`;
  const face=`<button type="button" class="ff-card${selected?' ff-card--sel':''}" ${actionAttr} data-card="${c}" aria-pressed="${selected}"${style}>${content}</button>`;
  if(!battle)return face;
  const use=selected?btn('사용',act,'pri ff-btn--sm battle-use',`aria-label="${esc(CARD[c][0])} 사용"${detail}`):'';
  const effect=selected?`<small class="battle-card-effect" id="battle-cond">${CARD[c][1].split(', ').map(line=>`<span>${esc(line)}</span>`).join(' ')}</small>`:'';
  return `<div class="battle-card-slot${selected?' is-selected':''}">${face}${use}${effect}</div>`;
 }).join('')}</div></div>`;
}
V.self=()=>st('내 마을 스트레스 테스트','go:acct',village(R.hit?myHold().map(h=>[...h,impact(R.f,h[0],h[1])]):myHold(),{cash:S.cash/(tot()||1)}),R.hit?`<div class="ff-storm"></div><div class="stormkm">${km('worry')}</div>`:hand(['chip','oil','rate','crisis','virus','china'],R.f,'selfuse'),'tst'+(R.hit?' shake':''));
const weigh=(f,h)=>{const m=total(f,h),L=h.map(x=>[x[0],x[2]*impact(f,x[0],x[1])/100]).filter(x=>x[1]<0).sort((a,b)=>a[1]-b[1]),top=L[0];if(!top)return {m,html:''};const row=h.find(x=>x[0]===top[0]),tw=row[2],w=R.w??Math.round(tw),ti=impact(f,top[0],row[1]),m2=tw>99.9?m*(w/100):(m-tw*ti/100)*(100-w)/(100-tw)+w*ti/100;return {m,top,share:Math.round(top[1]/L.reduce((a,x)=>a+x[1],0)*100),html:card('비중을 바꾸면',`<label>${top[0]} <b id="sw">${w}%</b><input type="range" id="selfw" min="0" max="${Math.round(tw)}" value="${w}" aria-label="${top[0]} 비중"></label>${kv([['지금',sg(m),cl(m)],['바꾼 뒤',`<span id="sm">${sg(m2)}</span>`,cl(m2)]])}<span class="mut">줄인 만큼 ${tw>99.9?'현금으로':'나머지 종목에'} 나눈 모의 계산이에요. 투자 권유가 아니에요</span>`)}};
V.selfr=()=>{const h=myHold(),f=R.f,z=weigh(f,h);return pg(CARD[f][0],'go:acct',card('얼마나',`<div class="big ${cl(z.m)}">${sg(z.m)}</div>`+bars([['코스피',kospi(f),1],['내 마을',z.m]]))+card('손실이 몰린 곳',z.top?`<div><b>${z.top[0]}</b> · 전체 손실의 <b>${z.share}%</b></div>`:'<span class="mut">내린 종목이 없어요</span>')+card('종목별 영향',hitList(f,h))+z.html+note,btn('다른 위기','go:self','flat')+btn('마을로','go:home'))};
const bars=a=>{const m=Math.max(...a.map(x=>Math.abs(x[1])),1);return `<div class="bars">${a.map(x=>`<div class="${x[2]?'o':''}"><span>${x[0]}</span><em><i class="${r1(x[1])>0?'up':''}" style="width:${Math.abs(x[1])/m*100}%"></i></em><b class="${cl(x[1])}">${sg(x[1])}</b></div>`).join('')}</div>`};
// ── 학습 지도
const open=id=>id===1||S.done[id-1]!=null, cur=()=>STAGES.find(s=>S.done[s.id]==null);
const sel=()=>S.tut!=null?PRACTICE:STAGES.find(s=>s.id==R.m)||cur()||STAGES.at(-1);
const starTxt=n=>`<span class="best" role="img" aria-label="별 ${n}개">${'★'.repeat(n)}<i>${'★'.repeat(3-n)}</i></span>`;
// 홈과 같은 자리의 마을 하나와 흰 시트. 시트의 칸, 화살표, 좌우 넘기기로 마을을 고른다
V.map=()=>{const tu=S.tut!=null,s=sel(),i=STAGES.indexOf(s),rec=S.done[s.id],ok=tu||open(s.id),
 tile=x=>{const r=S.done[x.id],lk=!open(x.id);return `<button type="button" class="lv${lk?' lock':''}" style="--c:${x.boss?'var(--ink)':secColor(x.s)}" data-a="node:${x.id}" aria-pressed="${x===s}" aria-label="${x.t}${lk?', 잠김':''}"><i>${ic(lk?I.lock:x.boss?I.boss:I[x.s],16)}</i>${r?starTxt(r):''}</button>`},
 arrow=(d,t,p)=>`<button type="button" data-a="step:${d}" aria-label="${t}" ${STAGES[i+d]?'':'disabled'}>${ic(p,18)}</button>`;
 return host('학습',tu?'':'go:home',tu?'':`<span class="r">현금 ${won(S.cash)}</span>`)+`<div class="ff-stage lrn"><div class="ff-village">${village(s.hold,{}).replace('class="ff-vlg"',`class="ff-vlg${ok?'':' lockv'}"`)}</div><section class="ff-popsheet lsh">${tu?'':`<div class="lnav">${arrow(-1,'이전 마을',I.back)}${s===cur()?km('run'):''}${arrow(1,'다음 마을',I.fwd)}</div>`}<div class="hs-t"><span class="l"><b>${s.t}</b>${rec!=null?`<small>내 기록 ${starTxt(rec)}</small>`:''}</span>${btn(!ok?'잠김':rec!=null?'다시 하기':'시작','play:'+s.id,'pri',ok?'':'disabled')}</div>${tu?'':`<div class="lgrid">${CH.map((c,k)=>{const L=STAGES.filter(x=>x.c===k);return `<div role="group" aria-label="${k+1}장 ${c[0]}"><span class="lc"><b>${k+1}장</b><small>${L.filter(x=>S.done[x.id]!=null).length}/${L.length}</small></span>${L.map(tile).join('')}</div>`}).join('')}</div>`}</section></div>`};
// 마을을 옆으로 넘긴다. from: 손가락으로 끌어 놓은 거리
function slide(id,from=0){const d=STAGES.findIndex(s=>s.id==id)-STAGES.indexOf(sel()),old=$('.lrn .ff-vlg');if(!d)return;R.m=+id;draw();const v=$('.lrn .ff-vlg');
 if(!old||!v||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const w=Math.sign(d)*v.parentElement.clientWidth,o={duration:300,easing:'cubic-bezier(.2,.8,.2,1)'},x=n=>({transform:`translateX(${n}px)`});
 old.setAttribute('aria-hidden',true);v.parentElement.append(old);v.animate([x(w+from),x(0)],o);old.animate([x(from),x(-w)],{...o,fill:'forwards'}).onfinish=()=>old.remove()}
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
function startSes(id){const s=id==='p'?PRACTICE:STAGES.find(x=>x.id==id);
 const rest=CK.filter(c=>c!==s.best),seed=s.id==='p'?3:s.id;let cards=[s.best];if(s.id==='p')cards=['chip','oil','rate','virus','china','ad'];else{for(let i=0;cards.length<6;i++){const c=rest[(seed*3+i)%rest.length];cards.push(c)}const at=seed%6;[cards[0],cards[at]]=[cards[at],cards[0]]}
 ses={s,cards,sel:null,card:null,phase:'pick',used:{}};clearTimeout(timer);nav({s:'ses'})}
V.ses=()=>{const z=ses,s=z.s,ph=z.phase,hit=ph==='storm'||ph==='show'||ph==='end',n=stars(s,best()[1]),tried=Object.keys(z.used).length,hasMore=tried<z.cards.length,by={};s.hold.forEach(h=>by[h[1]]=(by[h[1]]||0)+h[2]);
 const head=host(s.t,'quit',`<span class="r">${tried?starTxt(n):''}${ph==='pick'&&tried&&S.tut==null?'<button type="button" class="ff-hostbtn" data-a="finish">끝내기</button>':''}</span>`);
 const town=village(hit?s.hold.map(v=>[...v,impact(ph==='end'?best()[0]:z.card,v[0],v[1])]):s.hold,{});
 let over='';
 if(ph==='pick')over=`<section class="scoutc">${Object.entries(by).sort((a,b)=>b[1]-a[1]).map(([k,w])=>`<span><i style="background:${secColor(k)}"></i>${SEC[k]} <b>${w}%</b></span>`).join('')}</section>`+hand(z.cards,z.sel,'use',z.used);
 if(ph==='storm')over=`<div class="ff-storm"></div><div class="stormkm">${km('worry')}</div>`;
 if(ph==='show'){const d=z.used[z.card],x=dmg(-d),k=stars(s,d);over=`<div class="ff-popsheet res"><div class="dmgb">${km('explain')}<span><small>${CARD[z.card][0]} · ${x[0]}</small><b class="big ${x[2]}">${x[1]}</b></span>${starRow(k)}</div><p class="why">${talk(s,z.card).slice(0,z.card===s.best&&s.aha?2:1).join('<br>')}</p><div class="row2">${hasMore?btn('다른 카드','again',n===3?'flat':'pri'):''}${btn(n===3?'끝내고 별 셋 받기':'끝내기','finish',n===3||!hasMore?'pri':'flat')}</div>${note}</div>`}
 if(ph==='end'){const [c,d]=best(),first=S.done[s.id]==null,tt=s.tt||[10,15,20];over=pop(`${starRow(n)}<h3 class="popt ctr">${n?'승리!':'마을이 버텼어요'}</h3>${kv([['최고 피해율',dmg(-Math.max(0,d))[1]],n?['보상',first?won(s.id==='p'?1e7:REWARD):'처음 한 번만']:['별 1개 기준',tt[0]+'%']])}${bubble(n?'cheer':'sad',n?`${CARD[c][0]} 카드가 제일 아팠어요.`:hasMore?'다른 카드는 어떨까요?':'이번 판의 카드를 모두 써 봤어요.')}<div class="row2">${s.id==='p'?btn('보상 받기','prac'):n?btn(first?'보상 받기':'학습으로','claim'):btn('더 해 보기',hasMore?'again':'play:'+s.id,'flat')+btn('학습으로','claim')}</div>${note}`,hasMore?'again':'close')}
 const quit=R.quit?pop(`<h3 class="popt">그만할까요?</h3><span class="mut">이번 판의 별이 사라져요</span><div class="row2">${btn('나가기','go:map','flat')}${btn('계속하기','close')}</div>`):'';
 return `${head}<div class="ff-stage tst ${ph==='storm'?'shake':''}"><div class="ff-village">${town}</div>${over}</div>${quit}`};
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
 if(TUT[t][0]==='ses'){startSes('p');if(t===use)ses.sel='chip';if(t>use){ses.card='chip';ses.used.chip=dmgOf(PRACTICE,'chip');ses.phase=t>at('finish')?'end':'show'}return}
 R={s:TUT[t][0]};if(R.s==='stock'){R.c='gk';R.from=buying?'go:trade':'go:home';if(TUT[t][1].includes('fill')){R.o=buying?'buy':'sell';R.n=1}}}
function coach(){const t=S.tut!=null&&TUT[S.tut],ph=$('.ff-phone');if(!t||t[0]!==R.s||(R.s==='ses'&&ses?.phase==='storm'))return;
 ph.querySelectorAll('.veil,.spot,.coach').forEach(el=>el.remove());
 const z=ph.getBoundingClientRect(),k=z.width/ph.offsetWidth,el=t[1]&&ph.querySelector(t[1]);let y=0,hh=0,o='';
 if(el){const r=el.getBoundingClientRect(),p=5;let x=(r.left-z.left)/k-ph.clientLeft-p,w=r.width/k+2*p;y=(r.top-z.top)/k-ph.clientTop-p;hh=r.height/k+2*p;if(el.matches('.hs'))hh=Math.min(hh,108);const fx=Math.max(2,x);w=Math.min(w-(fx-x),ph.clientWidth-4-fx);o=`<div class="spot${t[4]?'':' do'}${t[0]==='recap'?' lite':''}" style="left:${fx}px;top:${y}px;width:${w}px;height:${hh}px"></div>`}else o='<div class="spot none" style="left:50%;top:40%;width:0;height:0"></div>';
 ph.insertAdjacentHTML('beforeend',`<div class="veil"></div>${o}`);if(!t[2])return;
 ph.insertAdjacentHTML('beforeend',`<div class="coach" aria-live="polite">${km(t[3])}<div>${t[2]}${t[4]?'<em>화면을 누르면 다음</em>':''}</div></div>`);
 const c=ph.querySelector('.coach'),ch=c.offsetHeight,ps=el?.closest('.ff-popsheet'),above=(ps?(ps.getBoundingClientRect().top-z.top)/k-ph.clientTop:y)-ch-16;c.style.top=(!el?(ph.clientHeight-ch)/2:above>44?above:Math.min(y+hh+16,ph.clientHeight-8-ch))+'px'}
// ── 진지 모드
const CU=()=>{S.ser??={acc:0,sc:'fed',edit:null,limit:20,custom:null};return S.ser};
const base=()=>{const u=CU(),a=ACCTS[u.acc].h.length?ACCTS[u.acc].h:(u.custom||[]);const t=a.reduce((x,y)=>x+y[2],0);return a.map(x=>[x[0],x[1],x[2]/t*100,x[2]])};
const sv=(sc,n,s)=>Object.entries(mixOf(n,s)).reduce((a,[k,w])=>a+sc.r[k]*w/100,0),sp=(sc,h)=>h.reduce((a,x)=>a+sv(sc,x[0],x[1])*x[2]/100,0),sc=()=>SCN.find(x=>x.id===CU().sc);
const gap=(a,k)=>{const d=Math.abs(a-k);return d<.05?'코스피와 비슷해요':`코스피보다 <b>${(r1(a)-r1(k)).toFixed(1).replace('-','').replace('−','')}%p</b> ${a<k?'더':'덜'} 하락`};
const accName=()=>ACCTS[CU().acc].n;
V.pf=()=>{const h=base(),t=h.reduce((a,x)=>a+x[3],0);return host('내 포트폴리오','',`<button type="button" class="r ff-hostbtn" data-a="accs">${accName()} ▾</button>`)+`<div class="ff-stage" style="display:flex;flex-direction:column"><div class="pg">${h.length?card('',`<span class="mut">${ACCTS[CU().acc].h.length?'총 평가금액':'체험 금액'}</span><span class="big">${won(t)}</span>`)+card(`보유 종목<small>${h.length}종목</small>`,`<div>${(W=>h.map((x,i)=>ln(x[0],`${x[1]==='etf'?'ETF':SEC[x[1]]} · 비중 ${W[i]}%`,`<b>${won(x[3])}</b>`)).join(''))(r100(h.map(x=>x[2])))}</div>`):card('','<span>보유 종목이 없어요</span><span class="mut">종목을 직접 골라 체험할 수 있어요</span>')+btn('직접 구성하기','custom')}</div>${h.length?`<div class="pf">${btn('프리셋','go:presets','flat')}${btn('스트레스 테스트','go:scn')}</div>`:''}${R.acc?pop(`<h3 class="popt">계좌 선택</h3><div class="opts">${ACCTS.map((a,i)=>`<button type="button" class="opt" data-a="acc:${i}" aria-pressed="${i===CU().acc}">${a.n}<br><small class="mut">${a.h.length?a.h.length+'종목':'보유 종목 없음'}</small></button>`).join('')}</div>`):''}</div>`};
V.scn=()=>pg('시나리오 선택','go:pf',SCN.map(x=>`<button type="button" class="sc" data-a="scn:${x.id}"><b>${x.t}</b><span class="v">${sg(x.k)}</span><small>${x.src}</small><span class="tg">${x.tag}</span></button>`).join('')+'<span class="mut">오른쪽 숫자는 코스피 하락폭이에요</span>');
V.scd=()=>{const x=sc();return pg(x.t,'go:scn',card('이런 일이 한꺼번에 일어나요',`<div>${x.vars.map(v=>ln(v[0],'',`<b>${v[1]}</b>`)).join('')}</div>`)+card('출처',`<span class="mut">${x.src}${x.note?'<br>'+x.note:''}</span>`),btn('내 포트폴리오에 적용','apply'))};
const active=()=>CU().edit||base();
function alloc(x,h){const w={};h.forEach(a=>Object.entries(mixOf(a[0],a[1])).forEach(([k,p])=>w[k]=(w[k]||0)+a[2]*p/100));return Object.keys(MW).map(k=>[k,(w[k]||0)-MW[k],((w[k]||0)-MW[k])/100*(x.r[k]-x.k),w[k]||0]).sort((a,b)=>Math.abs(b[2])-Math.abs(a[2]))}
V.sres=()=>{const x=sc(),h=base(),t=h.reduce((a,y)=>a+y[3],0),m=sp(x,h),al=alloc(x,h),d=m-x.k,mx=Math.max(...al.map(a=>Math.abs(a[2])),.1),top=h.map(y=>[y[0],y[1],y[2]*sv(x,y[0],y[1])/100,sv(x,y[0],y[1]),y[2]]).sort((a,b)=>a[2]-b[2]),lim=CU().limit,all=SCN.map(s=>[s,sp(s,h)]),bad=all.filter(a=>-a[1]>lim).length,worst=all.slice().sort((a,b)=>(a[1]-a[0].k)-(b[1]-b[0].k))[0],main=al[0];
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
function draw(){attack();scale();const a=$('#app'),old=$('.pg')?.scrollTop,same=draw.last===R.s,keep=$('.ff-sheet-full')?.scrollTop;
 const previousHand=$('.battle-hand-row'),handScroll=previousHand?.scrollLeft;
 const focusedCard=previousHand?.contains(document.activeElement)?document.activeElement.dataset.card:null;
 a.innerHTML=`<div class="ff"><div class="ff-phone"><div class="sb"><span>9:41</span><span>키움</span></div>${V[R.s]()}${toastMsg}</div></div>`;
 const nextHand=$('.battle-hand-row');
 if(nextHand&&previousHand){nextHand.scrollLeft=handScroll;if(focusedCard)nextHand.querySelector(`[data-card="${focusedCard}"]`)?.focus({preventScroll:true})}
 // 결과에서 돌아오면 아직 쓸 수 있는 카드부터 보여 준다.
 if(nextHand&&R.s==='ses'&&(!previousHand||S.tut!=null))center(ses.sel||ses.cards.find(c=>!Object.hasOwn(ses.used,c)));
 if(same&&old&&$('.pg'))$('.pg').scrollTop=old;if(same&&keep&&$('.ff-sheet-full'))$('.ff-sheet-full').scrollTop=keep;draw.last=R.s;toastMsg=toastMsg.replace('class="toast"','class="toast on"');mountVillages(R.s==='home'&&S.tut==null?R.sel||'':undefined);coach();look();
 $$('#side [data-j]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.j===(['pf','scn','scd','sres','edit','add','cmp','presets'].includes(R.s)?'pf':['map','ses'].includes(R.s)?'map':R.s)));const m=$('#mk');if(m)m.textContent='장 시간: '+(S.market?'열림':'닫힘')}
// 손패에서 카드 한 장을 가운데에 세운다. 양끝 카드는 빈 곳이 생기지 않게 끝에 붙는다
function center(card,smooth){const row=$('.battle-hand-row'),el=row?.querySelector(`[data-card="${card}"]`)?.parentElement;if(!el)return;
 const a=row.getBoundingClientRect(),b=el.getBoundingClientRect(),k=a.width/row.offsetWidth;
 row.scrollTo({left:row.scrollLeft+(b.left+b.width/2-a.left-a.width/2)/k,behavior:smooth&&!matchMedia('(prefers-reduced-motion: reduce)').matches?'smooth':'auto'})}
function nav(r){toastMsg='';R=r;save();draw()}
function toast(a,b=''){toastMsg=`<div class="toast" role="status"><span>${a}</span><span>${b}</span></div>`;draw();clearTimeout(toast.t);toast.t=setTimeout(()=>{toastMsg='';$('.toast')?.remove()},2600)}
// 학습을 하나 깰 때마다 시세가 조금 움직인다(시제품)
function tick(){const k=Object.keys(S.done).length;Object.keys(S.px).forEach((c,i)=>{if(c==='gk')return;const m=((i*7+k*5)%9-3.4)/100;S.px[c]=Math.max(100,Math.round(S.px[c]*(1+m)/100)*100)})}
const A={
go:s=>{if(s==='home'&&R.s==='home')return;if(s==='map'){const m=ses?.s.id;ses=null;return nav({s,m})}if(s==='trade'&&R.s==='stock')return nav({s,tv:R.tv});nav({s})},back:s=>nav({s,custom:R.custom}),close:()=>{const q=R.quit;delete R.o;delete R.n;delete R.done;delete R.quit;delete R.acc;draw();if(q&&ses?.phase==='storm')storm()},
begin:()=>{const m=S.market;S=fresh();S.market=m;S.began=true;S.tut=0;nav({s:'home'})},
soon:()=>toast('공격은 준비 중이에요'),zfit:()=>{Object.assign(cam,{s:1,x:0,y:0});look(true)},alertd:i=>{if(S.atks?.[i])S.atks[i].seen=true;nav({s:'alertd',i:+i})},retest:f=>nav({s:'self',f}),
bld:(x,e)=>{if(R.s==='home'&&S.tut==null&&!e.hasAttribute('data-go')&&R.sel!==e.dataset.v){R.sel=e.dataset.v;return focusVillage(e.closest('.ff-vlg'),R.sel)}const c=Object.keys(STOCKS).find(k=>STOCKS[k][0]===e.dataset.v);if(S.hold[c])nav({s:'stock',c,from:'go:home'})},
stock:c=>nav({s:'stock',c,from:R.s==='acct'?'go:acct':'go:trade',tv:R.tv}),tv:t=>{R.tv=t;draw();const p=$('.pg');if(p)p.scrollTop=0},quick:v=>{const [o,c]=v.split(':');nav({s:'stock',c,o,n:1,from:'go:trade',tv:'acct'})},sector:k=>nav({s:'stock',sec:k,from:'go:trade',tv:R.tv}),co:c=>{R.c=c;R.o='buy';R.n=1;delete R.done;draw()},order:o=>{R.o=o;R.n=1;draw()},
qty:v=>{const max=R.o==='sell'?S.hold[R.c].q:Math.floor(S.cash/S.px[R.c]),n=R.n||1;R.n=Math.max(1,Math.min(Math.max(1,max),v==='+max'?max:v==='+10'?(n===1?10:n+10):n+ +v));draw()},
fill:()=>{const c=R.c,q=R.n||1,p=S.px[c],sell=R.o==='sell',h=S.hold[c],a=q*p,n=STOCKS[c][0];let pl;if(sell){if(!h||q>h.q)return;pl=q*(p-h.a);S.cash+=a;h.q-=q;if(!h.q)delete S.hold[c];S.real+=pl}else{if(a>S.cash)return;S.cash-=a;S.hold[c]=h?{q:h.q+q,a:(h.q*h.a+a)/(h.q+q)}:{q,a:p}}S.log.unshift({n,q,a,t:sell?'매도':'매수',...(sell?{pl}:{})});
 // 튜토리얼은 마을로 돌아가고, 그 밖에는 주문한 화면에 체결 창을 띄운다
 nav(S.tut!=null?{s:'home'}:{s:R.s,c,from:R.from,k:R.k,q:R.q,tv:R.tv,tab:R.tab,done:{sell,n,q,p,a,pl,left:S.hold[c]?.q||0,avg:S.hold[c]?.a,at:new Date().toTimeString().slice(0,8)}})},
vlight:(value,button)=>{
 if(!Object.hasOwn(VILLAGE_LIGHT,value))return;
 villageLight=value;
 try{localStorage.setItem(VILLAGE_LIGHT_KEY,value)}catch{}
 if(previewLight!==null){
  previewLight=null;
  const url=new URL(location.href);
  url.searchParams.delete('time');
  history.replaceState(history.state,'',url);
 }
 for(const option of button.parentElement.children)option.setAttribute('aria-pressed',option===button);
 syncVillageLight();
},
rename:()=>{S.name=NAMES[(NAMES.indexOf(S.name)+1)%NAMES.length];draw()},scope:x=>{const n=$('#nm').value.trim();if(n)S.name=n;S.scope=x;draw()},confok:()=>{const n=$('#nm').value.trim();if(n)S.name=n;nav({s:R.first?'home':'acct'});toast(R.s==='home'&&S.log.length<3?`${esc(S.name)}에 온 걸 환영해요`:'저장했어요')},
pick:c=>{
 if(R.s==='self')R.f=c;
 else{
  if(Object.hasOwn(ses.used,c))return;
  ses.sel=c;
 }
 draw();center(c,true)
},selfuse:()=>{R.hit=1;draw();const run=R;clearTimeout(timer);timer=setTimeout(()=>{if(R===run)nav({s:'selfr',f:run.f})},2000)},
node:id=>slide(id),step:d=>{const s=STAGES[STAGES.indexOf(sel())+ +d];if(s)slide(s.id)},play:id=>startSes(id),quit:()=>{if(S.tut!=null)return;if(!Object.keys(ses.used).length)return A.go('map');R.quit=1;draw()},
use:()=>{if(!ses.sel||Object.hasOwn(ses.used,ses.sel))return;ses.card=ses.sel;ses.sel=null;ses.phase='storm';draw();storm()},
again:()=>{ses.phase='pick';ses.card=null;draw()},finish:()=>{ses.phase='end';draw()},
claim:()=>{const s=ses.s,n=stars(s,best()[1]),f=S.done[s.id]==null,b=tier();if(n){S.done[s.id]=Math.max(S.done[s.id]||0,n);if(f){S.cash+=REWARD;tick()}}ses=null;nav({s:'map',m:s.id});if(f&&n){toast('보상을 받았어요',tier()!==b?`${tier()} 티어!`:'+'+won(REWARD));const run=R,c=cur();if(c)setTimeout(()=>{if(R===run&&R.m===s.id)slide(c.id)},1100)}},
prac:()=>{S.cash+=1e7;S.px.gk=11000;ses=null;nav({s:'home'})},recapok:()=>{S.tut=null;nav({s:'conf',first:1})},
accs:()=>{R.acc=1;draw()},acc:i=>{CU().acc=+i;CU().edit=null;nav({s:'pf'})},custom:()=>{CU().edit=[];nav({s:'edit',custom:1})},scn:i=>{CU().sc=i;nav({s:'scd'})},apply:()=>nav({s:'sres'}),
edit:()=>{const h=base(),w=r100(h.map(x=>x[2]));CU().edit=h.map((x,i)=>[x[0],x[1],w[i]]);nav({s:'edit'})},rm:i=>{CU().edit.splice(+i,1);draw()},addc:c=>{CU().edit.push([STOCKS[c][0],STOCKS[c][1],CU().edit.length?0:100]);nav({s:'edit',custom:!base().length})},norm:()=>{const e=CU().edit,w=r100(e.map(x=>x[2]));e.forEach((x,i)=>x[2]=w[i]);draw()},
cmp:()=>{const u=CU();u.edit=u.edit.filter(x=>x[2]>0);if(R.custom||!base().length){u.custom=u.edit.map(x=>[x[0],x[1],x[2]*1e5]);nav({s:'pf'})}else nav({s:'cmp'})},psave:()=>{S.presets.push({n:`내 구성 ${S.presets.length+1}`,h:CU().edit.map(x=>[...x])});nav({s:'presets'});toast('저장했어요')},popen:i=>{if(!base().length)return;CU().edit=S.presets[+i].h.map(x=>[...x]);nav({s:'edit'})}};
// 먹구름이 지나면 결과로. 그만할지 묻는 동안에는 멈춘다
function storm(){const me=ses;clearTimeout(timer);timer=setTimeout(()=>{if(ses!==me||R.s!=='ses'||R.quit)return;ses.phase='show';ses.used[ses.card]=dmgOf(ses.s,ses.card);if(S.tut!=null){S.tut++;save()}draw()},2200)}
function act(el){const [k,...v]=el.dataset.a.split(':');A[k]?.(v.join(':'),el)}
document.addEventListener('click',e=>{const j=e.target.closest('[data-j]');if(j){const k=j.dataset.j;ses=null;clearTimeout(timer);if(k==='reset'){const m=S.market;S=fresh();S.market=m;nav({s:'start'})}else if(k==='market'){S.market=!S.market;save();draw()}else if(k==='skip'){const m=S.market;S=fresh();S.market=m;S.began=true;S.cash=10011000;nav({s:'home'})}else if(k==='full'){STAGES.forEach(s=>S.done[s.id]??=1);save();nav({s:'map'})}else{if(k!=='start'&&k!=='pf'&&S.tut!=null){S.tut=null;S.hold={};S.cash=10011000;S.px.gk=10000;S.log=[]}if(k==='home'&&!S.began){S.began=true;S.cash=10011000}if((k==='map'||k==='trade')&&!S.began){S.began=true;S.cash=10011000}nav({s:k})}return}
 if(!e.target.closest('#app'))return;const t=S.tut!=null&&R.s===TUT[S.tut]?.[0]?TUT[S.tut]:null;
 if(t){if(R.s==='ses'&&ses?.phase==='storm')return;if(t[4]){tutNext();return}const el=$('#app').querySelector(t[1]);if(!el)return;const r=el.getBoundingClientRect(),hit=e.detail===0?el.contains(e.target):(e.clientX>=r.left-6&&e.clientX<=r.right+6&&e.clientY>=r.top-6&&e.clientY<=r.bottom+6);if(!hit)return;const use=t[1].includes('"use"');if(!use)S.tut++;act(el);if(!use){save();draw()}return}
 const el=e.detail&&e.target.closest('.ff-vlg')&&!e.target.closest('.vtag')?pickBuilding(e):e.target.closest('[data-a]');
 // 마을의 빈 곳을 누르면 고른 것을 푼다
 if(!el&&R.s==='home'&&R.sel&&e.target.closest('.ff-vlg')){delete R.sel;return focusVillage(e.target.closest('.ff-vlg'))}if(el?.dataset.a&&!el.disabled)act(el)});
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('[role=button][data-a]')){e.preventDefault();e.target.click()}if(e.key==='Escape'&&S.tut==null)A.close()});
document.addEventListener('input',e=>{const t=e.target;if(t.id==='q'){R.q=t.value;if(e.isComposing)return;const p=t.selectionStart;draw();const n=$('#q');n.focus();n.setSelectionRange(p,p)}if(t.id==='limit'){const v=CU().limit=+t.value,h=base();$('#lv').textContent='−'+v+'%';$('#lt').innerHTML=limTxt(SCN.filter(s=>-sp(s,h)>v).length,h,sc(),v);save()}if(t.dataset.w){const x=CU().edit[+t.dataset.w];x[2]=+t.value;$('#w'+t.dataset.w).textContent=t.value+'%';const s=CU().edit.reduce((a,y)=>a+y[2],0);$('#sumw').textContent=`합계 ${s}%`;$('[data-a=cmp]').disabled=s!==100;$('[data-a=norm]').disabled=s===100||!s}
 if(t.id==='selfw'){R.w=+t.value;const f=document.createElement('div');f.innerHTML=V[R.s]();$('#sw').textContent=t.value+'%';$('#sm').textContent=f.querySelector('#sm').textContent}});
document.addEventListener('compositionend',e=>{if(e.target.id==='q'){R.q=e.target.value;draw();$('#q').focus()}});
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
// 웹뷰 자산 시트는 손잡이에서만 끌고, 상세 영역은 기본 스크롤을 쓴다.
if(webview){
 let drag;
 const app=$('#app');
 app.addEventListener('touchstart',e=>{
  const grab=e.target.closest('.ff-sheet-grab');
  if(!grab||S.tut!=null||e.touches.length!==1)return;
  const {identifier,clientX,clientY}=e.touches[0],sheet=grab.parentElement;
  if(sheet!==$('.hs'))return;
  const k=sheet.getBoundingClientRect().width/sheet.offsetWidth,offset=(sheet.getBoundingClientRect().bottom-sheet.parentElement.getBoundingClientRect().bottom)/k;
  const limit=sheet.offsetHeight-parseFloat(getComputedStyle(sheet).getPropertyValue('--sheet-peek'));
  drag={grab,sheet,identifier,clientX,clientY,offset,limit,k,route:R,position:offset};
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
  drag.position=Math.max(0,Math.min(limit,offset+dy/drag.k));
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
 addEventListener('pointerdown',e=>{const f=e.target.closest('.lrn .ff-village');if(!f||g||S.tut!=null||e.button)return;g={id:e.pointerId,v:f.querySelector('.ff-vlg'),k:f.getBoundingClientRect().width/f.clientWidth,sx:e.clientX,dx:0,x:0,run:R}});
 addEventListener('pointermove',e=>{if(!g||e.pointerId!==g.id)return;const d=(e.clientX-g.sx)/g.k;if(!g.dx&&Math.abs(d)<6)return;g.dx=d;g.x=STAGES[STAGES.indexOf(sel())-Math.sign(d)]?d:d/4;g.v.style.transform=`translateX(${g.x}px)`});
 addEventListener('pointerup',stop);addEventListener('pointercancel',stop)}
// 내 마을은 두 손가락이나 휠로 확대하고 끌어서 옮긴다. 튜토리얼 중에는 원래 크기
const cam={s:1,x:0,y:0},ZMAX=2.6;
function look(ease){const v=$('.hom .ff-vlg');if(!v||R.s!=='home')return;if(S.tut!=null)Object.assign(cam,{s:1,x:0,y:0});
 const mx=v.offsetWidth*(cam.s-1)/2,my=v.offsetHeight*(cam.s-1)/2;cam.x=Math.max(-mx,Math.min(mx,cam.x));cam.y=Math.max(-my,Math.min(my,cam.y));
 v.style.transition=ease&&!matchMedia('(prefers-reduced-motion: reduce)').matches?'transform .25s ease-out':'';
 v.style.transform=cam.s>1?`translate(${cam.x}px,${cam.y}px) scale(${cam.s})`:'';const b=$('.zfit');if(b)b.hidden=cam.s<=1}
{const pts=new Map();let moved=false,start;
 const area=()=>R.s==='home'&&S.tut==null?$('.hom .ff-village'):null;
 // 화면 좌표를 마을 중심 기준의 그림 좌표로 바꾼다
 const rel=(x,y)=>{const v=$('.hom .ff-vlg'),p=v.offsetParent,r=p.getBoundingClientRect(),k=r.width/p.offsetWidth;return [(x-r.left)/k-v.offsetLeft-v.offsetWidth/2,(y-r.top)/k-v.offsetTop-v.offsetHeight/2,k]};
 const zoom=(s,from,to=from)=>{s=Math.max(1,Math.min(ZMAX,s));const f=s/cam.s;cam.x=to[0]-f*(from[0]-cam.x);cam.y=to[1]-f*(from[1]-cam.y);cam.s=s;look()};
 const mid=()=>{const [a,b]=[...pts.values()];return {p:rel((a.x+b.x)/2,(a.y+b.y)/2),d:Math.hypot(a.x-b.x,a.y-b.y)}};
 addEventListener('pointerdown',e=>{const f=area();if(!f||e.button||!f.contains(e.target))return;if(!pts.size){moved=false;start={x:e.clientX,y:e.clientY}}pts.set(e.pointerId,{x:e.clientX,y:e.clientY})});
 addEventListener('pointermove',e=>{const o=pts.get(e.pointerId);if(!o)return;if(!area())return pts.clear();
  if(pts.size>1){const was=mid();pts.set(e.pointerId,{x:e.clientX,y:e.clientY});const now=mid();moved=true;if(was.d)zoom(cam.s*now.d/was.d,was.p,now.p);return}
  if(!moved&&Math.hypot(e.clientX-start.x,e.clientY-start.y)<8)return;
  const first=!moved;moved=true;pts.set(e.pointerId,{x:e.clientX,y:e.clientY});if(cam.s<=1)return;const k=rel(0,0)[2],p=first?start:o;cam.x+=(e.clientX-p.x)/k;cam.y+=(e.clientY-p.y)/k;look()});
 const up=e=>pts.delete(e.pointerId);addEventListener('pointerup',up);addEventListener('pointercancel',up);
 // 끌거나 확대한 손을 뗄 때는 건물이 눌리지 않게 한다
 addEventListener('click',e=>{if(moved&&area()?.contains(e.target)){e.stopPropagation();e.preventDefault()}moved=false},true);
 addEventListener('wheel',e=>{const f=area();if(!f||!f.contains(e.target))return;e.preventDefault();zoom(cam.s*Math.exp(-e.deltaY*(e.ctrlKey?.012:.0018)),rel(e.clientX,e.clientY))},{passive:false})}
// 화면은 폭 약 325px 기준. 웹뷰는 기기 폭에 맞춰 키우고, 미리보기 틀은 320×692를 창 높이에 맞춘다
function scale(){const d=document.documentElement,k=Math.max(1,Math.min(1.2,innerWidth/325));d.toggleAttribute('data-tall',!webview||innerHeight/k>=640);
 if(webview)return d.style.setProperty('--wz',k);
 d.style.setProperty('--z',innerWidth<=560?Math.min(1.4,(innerWidth-16)/332):Math.max(.7,Math.min(1.5,(innerHeight-24)/704,(innerWidth-200)/332)))}
if(webview)document.documentElement.dataset.webview='';
addEventListener('resize',()=>webview||document.activeElement?.matches('input')?(scale(),coach()):draw());
syncVillageLight();
setInterval(syncVillageLight,30_000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncVillageLight()});
if(webview&&params.get('entry')==='portfolio')R={s:'pf'};
else if(S.began&&S.tut==null)R={s:'home'};
else if(S.tut!=null)resume();
draw();
document.fonts?.ready.then(webview?coach:draw);
