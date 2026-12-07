// 계좌·카드처럼 서버를 기다릴 때 쓰는 로딩창 하나. 실패하면 같은 창에 action 버튼을 넣어요.
const run = new URL('./img/pose-run.png', import.meta.url).href;
const worry = new URL('./img/pose-worry.png', import.meta.url).href;

export const loadingMarkup = (title, action = '') => `<div class="ff-loading" role="${action ? 'alert' : 'status'}">
 <img src="${action ? worry : run}" data-pose="${action ? 'worry' : 'run'}" alt="">
 <b>${title}</b>
 ${action || '<span class="ff-loading-bar" aria-hidden="true"><i></i></span><small>잠시만 기다려 주세요</small>'}
</div>`;
