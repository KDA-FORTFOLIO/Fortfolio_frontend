// 입장·오류 화면은 전면 안내를, 앱 안 대기는 작은 상태 표시를 써요.
const run = new URL('./img/pose-run.png', import.meta.url).href;
const worry = new URL('./img/pose-worry.png', import.meta.url).href;

export const loadingMarkup = (title, action = '', compact = false) => compact && !action
 ? `<div class="ff-wait" role="status"><i aria-hidden="true"></i><span>${title}</span></div>`
 : `<div class="ff-loading" role="${action ? 'alert' : 'status'}">
 <img src="${action ? worry : run}" data-pose="${action ? 'worry' : 'run'}" alt="">
 <b>${title}</b>
 ${action || '<span class="ff-loading-bar" aria-hidden="true"><i></i></span><small>잠시만 기다려 주세요</small>'}
</div>`;
