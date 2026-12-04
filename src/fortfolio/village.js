import { ROOFS } from './roofs.js';
import { cl, esc, r1, sg } from './display.ts';
import { GRID, CELL, ROAD, PAD, TILE, hasTile, bounds, planVillage, roadNetwork } from './village-layout.js';

// design-system/scripts/village.py 와 같은 규칙으로 구성에 맞춰 바로 그린다.
const secColor=s=>s==='etf'||!hasTile(s)?'var(--ash)':`var(--sector-${s})`;
// hold: [이름, 업종, 비중, 하락률?]
function village(hold,{top=96,width=96,act,home=false}={}){
 const A=45,HD=330,P=(x,y,z=0)=>[500+(x-y)*A,HD+(x+y)*A/2+z],f=p=>p.map(n=>n.toFixed(1)).join(),poly=(a,c)=>`<polygon class="${c}" points="${a.map(f).join(' ')}"/>`;
 const slab=(a,b,c,d,z,st)=>{const r=Math.min(.28,(c-a)/3,(d-b)/3),p=(x,y)=>f(P(x,y,z));return `<path d="M${p(a+r,b)}L${p(c-r,b)}Q${p(c,b)} ${p(c,b+r)}L${p(c,d-r)}Q${p(c,d)} ${p(c-r,d)}L${p(a+r,d)}Q${p(a,d)} ${p(a,d-r)}L${p(a,b+r)}Q${p(a,b)} ${p(a+r,b)}Z" style="${st}"/>`};
 const S=10,E=.34,U=S/(GRID*CELL),B=S/GRID,at=n=>n*U+S/2,zones=planVillage(hold),bs=[];
 let g=poly([P(-E,S+E),P(S+E,S+E),P(S+E,S+E,30),P(-E,S+E,30)],'l')+poly([P(S+E,-E),P(S+E,S+E),P(S+E,S+E,30),P(S+E,-E,30)],'r')+poly([P(-E,-E),P(S+E,-E),P(S+E,S+E),P(-E,S+E)],'road');
 // 도로: 구역 경계마다 점선, 세 갈래 이상 만나는 곳에 횡단보도
 const bar=(x,y,dx,dy,l,w)=>poly([P(x+dx*-l-dy*w,y+dy*-l+dx*w),P(x+dx*l-dy*w,y+dy*l+dx*w),P(x+dx*l+dy*w,y+dy*l-dx*w),P(x-dx*l+dy*w,y-dy*l-dx*w)],'mark'),{edges,nodes}=roadNetwork(zones),cross=nodes.filter(n=>n.dirs.length>2);
 for(const e of edges)for(const t of [.25,.75]){const x=(e.axis==='x'?e.x+t:e.x)*B,y=(e.axis==='z'?e.z+t:e.z)*B;if(!cross.some(n=>Math.hypot(n.x*B-x,n.z*B-y)<.6))g+=bar(x,y,e.axis==='x'?1:0,e.axis==='z'?1:0,.17,.022)}
 for(const n of cross)for(const [dx,dy] of n.dirs)for(const t of [-.15,-.05,.05,.15])g+=bar(n.x*B+dx*.42-dy*t,n.z*B+dy*.42+dx*t,dx,dy,.1,.026);
 const tree=(x,y)=>{const [a,b]=P(x,y);return `<ellipse class="tsh" cx="${a+4}" cy="${b+1}" rx="11" ry="5"/><circle class="tr1" cx="${a}" cy="${b-12}" r="11"/><circle class="tr2" cx="${a-3}" cy="${b-15}" r="6.5"/>`};
 for(const z of zones){
  const [a,b,c,e]=bounds(z,ROAD/2).map(at),p=(PAD-ROAD/2)*U,col=z.plaza?'#b9bfcc':secColor(z.sector);
  g+=slab(a,b,c,e,0,'fill:#e8eaf0')+slab(a+p,b+p,c-p,e-p,0,z.plaza?'fill:#d5d9e3':`fill:color-mix(in srgb,${col} 56%,#fff)`);
  // 빈 자리에는 나무
  const own=z.buildings.map(k=>[at(k.x),at(k.z),k.s*U/2+.3]);
  for(let x=a+.5,i=0;x<c-.35;x+=.8,i++)for(let y=b+.5,k=0;y<e-.35;y+=.8,k++)if((i*7+k*5)%3<(z.plaza?2:1)&&!own.some(o=>Math.abs(x-o[0])<o[2]&&Math.abs(y-o[1])<o[2]))g+=tree(x,y);
  for(const k of z.buildings){const t=TILE[z.sector],r=k.size,roof=ROOFS[t][r],[cx,cy]=P(at(k.x),at(k.z)),n=Math.min(k.s*U*.88*A/86,(cy-4)/(348-roof));bs.push({h:[k.name,z.sector,k.weight,...(k.change==null?[]:[k.change])],merged:k.merged,t,r,cx,cy,k:n,roof})}
 }
 bs.sort((p,q)=>p.cy-q.cy).forEach((b,i)=>b.i=i);
 const bh=bs.map(b=>{
  const [name,sector]=b.h,v=-(b.h[3]||0),d=v>=40?3:v>=20?2:v>=2?1:0;
  const model=home&&hasTile(sector)&&sector!=='etf'?` data-model="${sector}-${b.r+1}"`:'';
  const sprite=home?` data-sprite="${b.t},${b.r}" data-i="${b.i}"`:'';
  const action=b.merged&&act?'go:acct':act;
  return `<i class="ff-vt dmg${d}${model?' ff-vt--wait':''}"${model}${sprite}${action?` data-a="${action}" data-v="${esc(name)}" role="button" tabindex="0"`:''} aria-label="${esc(name)}" style="left:${(b.cx-114*b.k)/10}%;top:${(b.cy-348*b.k)/8.4}%;width:${22.8*b.k}%;height:${424*b.k/8.4}%;background-position:${b.t*12.5}% ${b.r*50}%"></i>`;
 }).join('');
 const tags=bs.filter(b=>b.h[3]!=null).map(b=>`<span class="vtag ${cl(r1(b.h[3]))}" data-i="${b.i}" style="--n:${b.i};left:${b.cx/10}%;top:${Math.max(4,(b.cy-(348-b.roof)*b.k)/8.4)}%">${sg(b.h[3])}</span>`).join('');
 return `<div class="ff-vlg" role="img" aria-label="건물 ${bs.length}채" style="top:${top}px;left:${(100-width)/2}%;width:${width}%;aspect-ratio:1000/840"><svg viewBox="0 0 1000 840" aria-hidden="true">${g}</svg>${bh}${tags}</div>`}

const SAMPLE=[["삼성전자","it",22],["SK하이닉스","it",14],["현대차","mobility",10],["KB금융","finance",9],["셀트리온","health",8],["HD현대중공업","industrial",7],["NAVER","media",6],["POSCO홀딩스","materials",6],["LG화학","energy",5],["아모레퍼시픽","consumer",5],["신한지주","finance",4],["기아","mobility",4]];

export { SAMPLE, secColor, village };
