// Shared by the Gudgun review and the Vite learning and stress-test screens.
globalThis.renderLearningHand = function(cards,sel,act,used,{describe,esc,btn,ic,status=''}){
 const label=act==='selfuse'?'스트레스 테스트 카드':'공격 카드';
 const lifted=cards.includes(sel)&&describe(sel).face?sel:null;
 const handOrder=[...cards.filter(c=>!Object.hasOwn(used,c)),...Object.keys(used)];
 return `<div class="hand battle-hand">${status}<div class="ff-hand battle-hand-row${sel&&!lifted?' has-selection':''}" role="group" aria-label="${label}">${handOrder.map(c=>{
  if(c===lifted)return `<div class="battle-card-slot battle-card-slot--empty" data-lifted-card="${esc(c)}" aria-hidden="true"></div>`;
  const spent=Object.hasOwn(used,c);
  const selected=!spent&&c===sel;
  const {title,conditions,icon,type,color,face}=describe(c);
  const actionAttr=spent?`disabled aria-label="${esc(title)}, 사용한 카드"`:`data-a="pick:${esc(c)}"`;
  if(face){
   return `<div class="battle-card-slot">
    <button type="button" class="ff-card attack-card-button" ${actionAttr} data-card="${esc(c)}" aria-label="${esc(title)}${spent?', 사용한 카드':''}" aria-pressed="false">
     <span class="attack-card-skin"><span class="holder">${face}</span></span>
    </button>
   </div>`;
  }
  const symbol=icon?ic(c==='chip'?icon+'|M12 9.5v5m-2-2 2 2 2-2':icon,32):esc(type);
  const detail=selected?' aria-describedby="battle-cond"':'';
  const use=selected?btn('사용',act,'pri ff-btn--sm battle-use',`aria-label="${esc(title)} 사용"${detail}`):'';
  const effect=selected?`<small class="battle-card-effect" id="battle-cond">${conditions.map(line=>`<span>${esc(line)}</span>`).join(' ')}</small>`:'';
  return `<div class="battle-card-slot${selected?' is-selected':''}">
   <button type="button" class="ff-card${selected?' ff-card--sel':''}" ${actionAttr} data-card="${esc(c)}" aria-pressed="${selected}" style="--card-sector:${color}"${detail}>
    <b class="battle-card-title">${esc(title)}</b>
    <span class="battle-card-symbol">${symbol}${selected?'<span class="battle-card-check" aria-hidden="true"></span>':''}</span>
   </button>${use}${effect}
  </div>`;
 }).join('')}</div></div>`;
}
