// 시제품 값. 영향률·시장 비중은 데이터분석 산출 전 예시예요.
const SEC={it:'정보기술',energy:'에너지화학',mobility:'모빌리티',finance:'금융 및 부동산',consumer:'소비재',health:'헬스케어',materials:'소재',media:'미디어·콘텐츠',industrial:'산업재'};
const MW={it:38,finance:13,industrial:14,mobility:9,health:8,energy:6,materials:5,consumer:3,media:4};
// [이름, 업종, 예시 가격, 예시 등락률(%), 종목 코드]. 가격과 등락률은 시작할 때 /prices 실제 시세로 바뀌어요.
const STOCKS={gk:['굳건주식','industrial',10000,0],ss:['삼성전자','it',94200,1.2,'005930'],hy:['SK하이닉스','it',268000,1.8,'000660'],lg:['LG화학','energy',223000,-.8,'051910'],lc:['롯데케미칼','energy',68500,-.4,'011170'],hm:['현대차','mobility',217500,-1.1,'005380'],ki:['기아','mobility',104200,.6,'000270'],kb:['KB금융','finance',62000,.3,'105560'],sh:['신한지주','finance',48700,.2,'055550'],am:['아모레퍼시픽','consumer',121500,-.9,'090430'],ho:['호텔신라','consumer',51300,.7,'008770'],ce:['셀트리온','health',185000,-.5,'068270'],yu:['유한양행','health',118000,1.4,'000100'],po:['POSCO홀딩스','materials',312000,-1.3,'005490'],kz:['고려아연','materials',845000,.4,'010130'],nv:['NAVER','media',149000,.5,'035420'],kk:['카카오','media',41800,-.6,'035720'],hd:['HD현대중공업','industrial',198000,2.1,'329180'],ha:['한화에어로스페이스','industrial',310000,2.4,'012450']};
const ICON={chip:"M7 7h10v10H7z|M10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4",oil:"M12 3.5c3 4.5 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-6.500 6-11z",rate:"M3.5 17.5 9.5 11.5l3.5 3L20.500 7|M15 7h5.500v5.500",fx:"M3.5 6l3.800 12L12 8l4.700 10L20.500 6|M3 12h18",crisis:"M3 9.500 12 4l9 5.500z|M5.500 11v7M18.500 11v7M3 21h18|M12.500 11l-2 3h3l-2 4",virus:"M17 12a5 5 0 1 1-10 0a5 5 0 1 1 10 0|M12 3v4M12 17v4M3 12h4M17 12h4",china:"M3 21V10l5.500 3.500V10l5.500 3.500V4h4l2 17z",ad:"M5 8h14l-1 13H6z|M9 11V7a3 3 0 0 1 6 0v4",drug:"M9 3h6v5h5v6h-5v7H9v-7H4V8h5z",order:"M3 15h18l-2.500 5h-13z|M6 15V9h12v6|M12 9V4"};
const CARD={chip:['반도체 경기 둔화','메모리 가격 −30%'],oil:['유가 급등','국제 유가 +40%'],rate:['금리 급등','기준금리 +1.0%p'],fx:['원화 약세','달러·원 환율 +15%'],crisis:['금융위기','신용 스프레드 +3.0%p'],virus:['감염병 충격','이동·방문 −40%'],china:['중국 경기 둔화','중국 성장률 −2.0%p'],ad:['소비·광고 위축','소비 −5%, 광고비 −20%'],drug:['약값 인하','보험 약값 −10%'],order:['수주 취소','세계 발주량 −30%']};
const K=['it','energy','mobility','finance','consumer','health','materials','media','industrial'];
const IMP={chip:[-28,-3,-3,-2,-2,-1,-8,-3,-5],oil:[-3,-26,-8,-2,-5,-2,-6,-1,-9],rate:[-6,-7,-22,4,-5,-14,-6,-9,-7],fx:[6,-9,7,-4,-10,0,-5,-1,2],crisis:[-18,-15,-18,-30,-9,-9,-17,-14,-19],virus:[-6,-10,-14,-8,-25,8,-8,3,-10],china:[-8,-12,-9,-4,-14,-2,-26,-3,-10],ad:[-6,-3,-10,-4,-16,-1,-4,-24,-4],drug:[0,0,0,0,0,-24,0,0,0],order:[-3,-3,-4,-2,0,0,-9,0,-26]};
const WHY={chip:{it:'메모리값이 내려 매출이 줄어요',materials:'반도체 소재 주문이 줄어요',industrial:'공장 설비 주문이 줄어요'},oil:{energy:'원료비가 올라 이익이 줄어요',mobility:'차를 모는 비용이 늘어요',consumer:'운송비가 올라요',materials:'공장 연료비가 올라요',industrial:'연료비가 올라요'},rate:{it:'미래 이익의 값이 깎여요',energy:'빌린 돈의 이자가 늘어요',mobility:'할부 이자가 올라 차가 덜 팔려요',finance:'대출로 버는 이자가 늘어요',consumer:'쓸 돈이 줄어요',health:'연구비를 빌리기 어려워요',materials:'투자 비용이 늘어요',media:'미래 이익의 값이 깎여요',industrial:'투자 비용이 늘어요'},fx:{it:'달러로 번 돈의 값이 올라요',mobility:'수출로 번 돈의 값이 올라요',energy:'수입 원료가 비싸져요',consumer:'수입 물건이 비싸져요',materials:'수입 원료가 비싸져요'},crisis:{it:'전자제품 수요가 줄어요',energy:'공장이 덜 돌아가요',mobility:'새 차 구매를 미뤄요',finance:'못 갚는 대출이 늘어요',consumer:'소비가 줄어요',health:'자금을 구하기 어려워요',materials:'건설·제조 수요가 줄어요',media:'광고가 줄어요',industrial:'투자와 주문이 멈춰요'},virus:{it:'공장과 물류가 늦어져요',energy:'이동이 줄어 수요가 줄어요',mobility:'공장이 멈추고 차가 덜 팔려요',finance:'못 갚는 대출이 늘어요',consumer:'가게와 여행객이 줄어요',health:'진단·치료 수요가 늘어요',materials:'공장이 덜 돌아가요',industrial:'주문과 운송이 늦어져요',media:'집에서 보는 시간이 늘어요'},china:{it:'중국의 부품 주문이 줄어요',energy:'화학제품 수출이 줄어요',mobility:'중국 판매가 줄어요',consumer:'중국 소비가 줄어요',materials:'철강·금속값이 내려요',industrial:'장비 수출이 줄어요'},ad:{it:'전자제품이 덜 팔려요',mobility:'새 차 구매를 미뤄요',consumer:'물건이 덜 팔려요',media:'기업이 광고비를 줄여요'},drug:{health:'같은 약을 팔아도 덜 벌어요'},order:{industrial:'배와 장비 주문이 취소돼요',materials:'철판 주문이 줄어요'}};
const mixOf=(name,sec)=>({[sec]:100});
const impact=(f,name,sec)=>Object.entries(mixOf(name,sec)).reduce((a,[s,w])=>a+IMP[f][K.indexOf(s)]*w/100,0);
const reason=(f,sec,v)=>WHY[f]?.[sec]||(Math.abs(v)<.05?'직접 영향이 없어요':'직접 영향이 작아요');
const total=(f,hold)=>hold.reduce((a,h)=>a+impact(f,h[0],h[1])*h[2]/100,0);
const kospi=f=>Object.entries(MW).reduce((a,[s,w])=>a+IMP[f][K.indexOf(s)]*w/100,0);

// CH: [장 이름, 장을 처음 열 때 키우마 한마디]   tip: 정찰할 때 한마디   aha: 가장 아픈 카드를 썼을 때 덧붙이는 말
const CH=[['위기와 업종','마을들이 위기에 얼마나 버티는지 보러 가요!'],['더 많은 업종','먼 마을까지 왔어요. 처음 보는 업종이 많아요!'],['포트폴리오로 보기','이제 만만치 않은 마을들이에요. 마음껏 흔들어 봐요!']];
const PRACTICE={id:'p',t:'연습 마을',tip:'정보기술 건물이 제일 커요!',hold:[['삼성전자','it',80],['KB금융','finance',20]],best:'chip'};
const LEGACY_STAGES=[
{id:1,c:0,s:'it',t:'반도체 골짜기',hold:[['삼성전자','it',50],['SK하이닉스','it',35],['KB금융','finance',15]],best:'chip',tip:'반도체 값이 흔들리면 누가 가장 아플까요?'},
{id:2,c:0,s:'energy',t:'화학 항구',hold:[['LG화학','energy',45],['롯데케미칼','energy',40],['신한지주','finance',15]],best:'oil',tip:'화학 회사는 기름으로 만든 원료를 써요.'},
{id:3,c:0,s:'mobility',t:'바퀴 언덕',hold:[['현대차','mobility',50],['기아','mobility',35],['NAVER','media',15]],best:'rate',tip:'차는 할부로 사는 사람이 많아요.'},
{id:4,c:0,s:'finance',t:'금고 광장',hold:[['KB금융','finance',45],['신한지주','finance',40],['삼성전자','it',15]],best:'crisis',tip:'은행은 빌려준 돈을 돌려받아야 해요.'},
{id:5,c:0,s:'boss',t:'네 갈래 요새',boss:1,tt:[10,14,18],hold:[['삼성전자','it',40],['LG화학','energy',25],['현대차','mobility',20],['KB금융','finance',15]],best:'crisis',tip:'대장 마을이에요! 업종이 넷이라 만만치 않아요.',aha:'네 업종이 한꺼번에 내려서 크게 흔들렸어요.'},
{id:6,c:1,s:'consumer',t:'상점 거리',hold:[['아모레퍼시픽','consumer',45],['호텔신라','consumer',40],['셀트리온','health',15]],best:'virus',tip:'손님이 와야 장사가 돼요.'},
{id:7,c:1,s:'health',t:'약초 마을',hold:[['셀트리온','health',50],['유한양행','health',35],['삼성전자','it',15]],best:'drug',tip:'약값은 나라의 정책에도 영향을 받아요.'},
{id:8,c:1,s:'materials',t:'쇳물 마을',hold:[['POSCO홀딩스','materials',45],['고려아연','materials',40],['카카오','media',15]],best:'china',tip:'철과 금속은 중국이 많이 써요.'},
{id:9,c:1,s:'media',t:'방송탑 마을',hold:[['NAVER','media',50],['카카오','media',35],['신한지주','finance',15]],best:'ad',tip:'보는 건 공짜인데 돈은 어디서 벌까요?'},
{id:10,c:1,s:'industrial',t:'조선소 포구',hold:[['HD현대중공업','industrial',50],['한화에어로스페이스','industrial',35],['KB금융','finance',15]],best:'order',tip:'배는 주문을 받아서 만들어요.'},
{id:11,c:1,s:'boss',t:'무역 성',boss:1,tt:[10,14,17],hold:[['POSCO홀딩스','materials',45],['삼성전자','it',25],['아모레퍼시픽','consumer',20],['현대차','mobility',10]],best:'china',tip:'대장 마을이에요! 업종은 달라도 닮은 데가 있대요.',aha:'업종은 달라도 중국에서 버는 돈이 있어 같이 흔들려요.'},
{id:12,c:2,s:'it',t:'쌍둥이 마을',hold:[['삼성전자','it',40],['SK하이닉스','it',35],['삼성전기','it',25]],best:'chip',tip:'종목은 셋인데 업종은 하나예요.',aha:'건물이 셋이어도 업종이 같으면 함께 흔들려요.'},
{id:13,c:2,s:'finance',t:'방패 마을',tt:[10,14,17],hold:[['삼성전자','it',20],['KB금융','finance',20],['셀트리온','health',20],['현대차','mobility',20],['NAVER','media',20]],best:'crisis',tip:'골고루 나눈 마을이에요. 쉽지 않을걸요?',aha:'골고루 나눠도 시장 전체가 흔들리면 함께 내려요.'},
{id:14,c:2,s:'health',t:'시소 마을',tt:[10,13,16],hold:[['카카오','media',65],['셀트리온','health',25],['신한지주','finance',10]],best:'ad',tip:'어떤 위기에는 오히려 커지는 마을이래요.',aha:'비중이 큰 건물 하나가 마을을 끌고 갔어요.'},
{id:15,c:2,s:'boss',t:'마지막 성',boss:1,tt:[10,14,18],hold:[['삼성전자','it',35],['SK하이닉스','it',20],['KB금융','finance',15],['현대차','mobility',15],['HD현대중공업','industrial',15]],best:'crisis',tip:'마지막 성이에요! 시장을 대표하는 큰 종목이 다 모였어요.',aha:'시장을 대표하는 종목을 모으면 시장 전체와 함께 흔들려요.'}];

// ── 모험 1~8단계(체험 모드): 업종 하나로만 된 마을 + 카드 4장(정답 1장·오답 3장) ──
// 정답 카드는 그 업종에 크게 닿는 업종 특화 사건이고, 오답 카드는 다른 업종 사건이라 이 마을에는 거의 영향이 없어요.
// (업종 특화 카드에 정답이 없는 소비재는 1~8단계에서 뺐어요.)
const CARD_SECTOR={memory_winter_2024:'it',deepseek_2025:'it',us_fdpr_2024:'it',us_232_autos_2018:'mobility',apple_car_2021:'mobility',ex_dividend_2021:'finance',sillajen_trial_2019:'health',hlb_trial_2019:'health',samsung_bio_audit_2018:'health',china_commodity_crackdown_2021:'materials',china_hallyu_ban_2016:'media',china_game_rule_2023:'media',nk_summit_cancel_2018:'industrial',trump_ira_2024:'industrial',oil_recession_2022:'energy'};
// 교육용 영향표: 자기 업종은 크게(−28~−32%), 나머지 업종은 거의 안 움직이게(−0.6~−1.6%) 해요.
Object.entries(CARD_SECTOR).forEach(([code,own],n)=>{IMP[code]=K.map((k,i)=>k===own?-(28+n%5):-(((n*7+i*5)%6)+3)/5)});
const LESSON={
 it:{right:'memory_winter_2024',wrong:['ex_dividend_2021','china_hallyu_ban_2016','hlb_trial_2019'],head:'메모리 반도체 호황이 꺾이면 정보기술 회사의 매출이 크게 줄어요',points:['삼성전자·SK하이닉스는 메모리 반도체를 팔아 번 돈이 커요','메모리 값이 내려갈 거란 전망만 나와도 실적 기대가 한꺼번에 꺼져요'],why:'메모리값이 내려 매출이 줄어요'},
 energy:{right:'oil_recession_2022',wrong:['apple_car_2021','hlb_trial_2019','china_game_rule_2023'],head:'유가가 급락하면 정유 회사가 재고 손실을 입어요',points:['정유·화학 회사는 원유를 미리 사서 쌓아 둬요','유가가 급락하면 비싸게 산 재고의 가치가 떨어져 이익이 줄어요'],why:'재고 가치가 떨어져 이익이 줄어요'},
 mobility:{right:'us_232_autos_2018',wrong:['sillajen_trial_2019','china_game_rule_2023','memory_winter_2024'],head:'수입차에 관세가 붙을 수 있다는 소식에 자동차 회사가 흔들려요',points:['현대차·기아는 미국 같은 해외에 차를 많이 팔아요','관세가 붙으면 차 값이 올라 팔기 어려워져요'],why:'관세 우려로 해외 판매가 줄어요'},
 finance:{right:'ex_dividend_2021',wrong:['apple_car_2021','nk_summit_cancel_2018','deepseek_2025'],head:'배당을 받을 마지막 날이 지나면 금융주가 내려요',points:['은행·금융지주는 배당을 많이 주는 걸로 유명해요','배당을 받을 수 없게 되면 그 몫만큼 주가가 빠져요'],why:'배당 몫만큼 주가가 빠져요'},
 health:{right:'sillajen_trial_2019',wrong:['china_commodity_crackdown_2021','us_232_autos_2018','ex_dividend_2021'],head:'신약 임상 실패 소식은 제약·바이오 회사 전체의 기대를 꺾어요',points:['바이오 회사는 아직 팔지 않은 신약의 성공 기대로 주가가 움직여요','한 곳이 실패하면 다른 회사도 믿기 어렵다는 불안이 번져요'],why:'신약 성공 기대가 꺾여요'},
 materials:{right:'china_commodity_crackdown_2021',wrong:['hlb_trial_2019','apple_car_2021','china_hallyu_ban_2016'],head:'중국이 원자재 단속에 나서면 철강·금속 값이 꺾여요',points:['철과 금속은 중국이 가장 많이 써서 중국 정책에 크게 좌우돼요','값이 내리면 POSCO홀딩스·고려아연 같은 소재 회사의 이익이 줄어요'],why:'철강·금속 값이 내려 이익이 줄어요'},
 media:{right:'china_hallyu_ban_2016',wrong:['trump_ira_2024','us_232_autos_2018','memory_winter_2024'],head:'중국에서 한국 콘텐츠를 막으면 콘텐츠 회사의 매출이 줄어요',points:['드라마·게임·음악은 중국 시장에서 버는 돈이 커요','중국 매출 기대가 꺼지면 미디어·콘텐츠 회사가 먼저 흔들려요'],why:'중국 매출 기대가 꺼져요'},
 industrial:{right:'nk_summit_cancel_2018',wrong:['deepseek_2025','samsung_bio_audit_2018','china_game_rule_2023'],head:'남북 협력 기대가 꺼지면 건설·철도 장비 회사가 내려요',points:['산업재는 공장·철도 같은 큰 공사에 쓰는 기계와 장비를 만들어요','큰 공사 기대가 사라지면 앞으로의 주문 전망이 줄어요'],why:'큰 공사 주문 기대가 꺼져요'},
};
for(const [sec,l] of Object.entries(LESSON))(WHY[l.right]??={})[sec]=l.why;
const lesson=(id,c,s,t,hold,tip)=>({id,c,s,t,hold,best:LESSON[s].right,lesson:{...LESSON[s],sector:s},tip});
const STAGES=[
lesson(1,0,'it','반도체 골짜기',[['삼성전자','it',50],['SK하이닉스','it',35],['삼성전기','it',15]],'정보기술 회사만 모인 마을이에요. 어떤 카드가 가장 크게 흔들까요?'),
lesson(2,0,'energy','화학 항구',[['LG화학','energy',45],['롯데케미칼','energy',40],['SK이노베이션','energy',15]],'정유·화학 회사만 모인 마을이에요. 어떤 카드가 가장 크게 흔들까요?'),
lesson(3,0,'mobility','바퀴 언덕',[['현대차','mobility',50],['기아','mobility',35],['현대모비스','mobility',15]],'자동차 회사만 모인 마을이에요. 어떤 카드가 가장 크게 흔들까요?'),
lesson(4,0,'finance','금고 광장',[['KB금융','finance',45],['신한지주','finance',40],['하나금융지주','finance',15]],'은행과 금융지주만 모인 마을이에요. 어떤 카드가 가장 크게 흔들까요?'),
lesson(5,1,'health','약초 마을',[['셀트리온','health',50],['유한양행','health',35],['삼성바이오로직스','health',15]],'제약·바이오 회사만 모인 마을이에요. 어떤 카드가 가장 크게 흔들까요?'),
lesson(6,1,'materials','쇳물 마을',[['POSCO홀딩스','materials',45],['고려아연','materials',40],['현대제철','materials',15]],'철강·소재 회사만 모인 마을이에요. 어떤 카드가 가장 크게 흔들까요?'),
lesson(7,1,'media','한류 거리',[['NAVER','media',45],['카카오','media',35],['엔씨소프트','media',20]],'콘텐츠·게임 회사만 모인 마을이에요. 어떤 카드가 가장 크게 흔들까요?'),
lesson(8,1,'industrial','기계 공단',[['HD현대중공업','industrial',50],['한화에어로스페이스','industrial',35],['두산에너빌리티','industrial',15]],'기계·장비 회사만 모인 마을이에요. 어떤 카드가 가장 크게 흔들까요?'),
// 9단계부터는 예전 그대로예요. 1장·2장에 업종 마을이 4개씩 들어가서, 나머지는 모두 3장(포트폴리오)에 모아요.
...LEGACY_STAGES.filter(stage=>stage.id>8).map(stage=>({...stage,c:2})),
];


// KRICS 2단계 업종 24개, 1단계 코드별
const GROUPS={'10':[['1010','에너지'],['1020','기초 화학'],['1030','유틸리티']],'20':[['2010','소재']],'30':[['3010','자본재'],['3020','배터리 및 전기 장비'],['3030','기업 서비스'],['3040','무역 및 물류 서비스'],['3050','복합 기업']],'40':[['4010','자동차 및 부품'],['4020','모빌리티 서비스']],'50':[['5010','IT 소프트웨어'],['5020','IT 하드웨어'],['5030','반도체 및 디스플레이'],['5040','IT 서비스']],'60':[['6010','금융'],['6020','부동산']],'70':[['7010','필수소비재'],['7020','자유소비재']],'80':[['8010','헬스케어 제품 및 서비스'],['8020','제약 및 바이오']],'90':[['9010','통신 서비스'],['9020','미디어'],['9030','콘텐츠']]};

// 건물 말풍선에 업종 옆으로 산업그룹(KRICS 2단계)을 보여 줘요. 시제품 종목은 KRICS 분류(백엔드 krics_stocks.csv)를 넣어 두고,
// 서버에서 받은 종목은 받을 때 noteGroup으로 더해요.
const GROUP_CODE={'삼성전자':'5030','SK하이닉스':'5030','삼성전기':'5020','LG화학':'1020','롯데케미칼':'1020','현대차':'4010','기아':'4010','KB금융':'6010','신한지주':'6010','아모레퍼시픽':'7010','호텔신라':'7020','셀트리온':'8020','유한양행':'8020','POSCO홀딩스':'2010','고려아연':'2010','NAVER':'9020','카카오':'9020','HD현대중공업':'3010','한화에어로스페이스':'3010'};
const GROUP_NAME=Object.fromEntries(Object.values(GROUPS).flat());
const groupByName=new Map(Object.entries(GROUP_CODE).map(([name,code])=>[name,GROUP_NAME[code]]));
const noteGroup=(name,group)=>{if(name&&group)groupByName.set(name,group)};
const groupOf=name=>groupByName.get(name);

export { CARD, CARD_SECTOR, CH, GROUPS, ICON, IMP, K, LEGACY_STAGES, MW, groupOf, noteGroup, PRACTICE, SEC, STAGES, STOCKS, impact, kospi, mixOf, reason, total };
