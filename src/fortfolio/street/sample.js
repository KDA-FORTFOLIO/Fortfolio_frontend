// 교육용 비중에 고정된 평가금액을 붙여 거리의 기존 건물 크기 기준을 공유해요.
export function sampleHoldings(scope, rows) {
  return rows.map(([name, sector, weight]) => ({
    id: `${scope}:${name}`,
    name,
    sector,
    value: weight * 100_000,
  }));
}

const SAMPLE = [
  ['삼성전자', 'it', 22],
  ['SK하이닉스', 'it', 14],
  ['현대차', 'mobility', 10],
  ['KB금융', 'finance', 9],
  ['셀트리온', 'health', 8],
  ['HD현대중공업', 'industrial', 7],
  ['NAVER', 'media', 6],
  ['POSCO홀딩스', 'materials', 6],
  ['LG화학', 'energy', 5],
  ['아모레퍼시픽', 'consumer', 5],
  ['신한지주', 'finance', 4],
  ['기아', 'mobility', 4],
];

export const exampleHoldings = sampleHoldings('example', SAMPLE);
