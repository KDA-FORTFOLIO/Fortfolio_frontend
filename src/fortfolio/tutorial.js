// The server's tutorial opponent is fixed in app/services/tutorial.py.
// Only the presentation needs this roster. The attack response supplies damage.
export const tutorialVillage = {
  id: 'p',
  t: '연습 마을',
  holdings: [
    {id:'003490', name:'대한항공', sector:'industrial', value:2_500_000},
    {id:'035720', name:'카카오', sector:'media', value:2_500_000},
    {id:'005490', name:'POSCO홀딩스', sector:'materials', value:2_500_000},
    {id:'090430', name:'아모레퍼시픽', sector:'consumer', value:2_500_000},
  ],
};

export const tutorialCheckpoint = {
  start: {guide:0, route:'home'},
  buy: {guide:2, route:'trade'},
  attack: {guide:5, route:'home'},
  sell: {guide:15, route:'home'},
  done: {guide:null, route:'home'},
};
