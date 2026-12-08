// KRX 증시일정과 우주항공청 2027년 월력요항 기준. 날짜가 달라지는 휴장일을 연도별로 적어요.
const annualHolidays = new Set(['01-01', '03-01', '05-01', '05-05', '06-06', '07-17', '08-15', '10-03', '10-09', '12-25']);
const otherHolidays = new Set([
  '2026-02-16', '2026-02-17', '2026-02-18', '2026-03-02', '2026-05-25', '2026-06-03',
  '2026-08-17', '2026-09-24', '2026-09-25', '2026-10-05',
  '2027-02-08', '2027-02-09', '2027-05-03', '2027-05-13', '2027-07-19', '2027-08-16',
  '2027-09-14', '2027-09-15', '2027-09-16', '2027-10-04', '2027-10-11', '2027-12-27',
]);
const regularHours = [9 * 60, 15 * 60 + 30];
const specialHours = {
  '2026-01-02': [10 * 60, 15 * 60 + 30],
  '2026-11-19': [10 * 60, 16 * 60 + 30],
  '2027-01-04': [10 * 60, 15 * 60 + 30],
};

export function isKrxSessionOpen(now = new Date()) {
  const seoul = new Date(now.getTime() + 9 * 60 * 60_000);
  const weekday = seoul.getUTCDay();
  if (weekday === 0 || weekday === 6) return false;

  const date = seoul.toISOString().slice(0, 10);
  if (annualHolidays.has(date.slice(5)) || otherHolidays.has(date)) return false;

  const lastDayWeekday = new Date(Date.UTC(seoul.getUTCFullYear(), 11, 31)).getUTCDay();
  const yearEnd = lastDayWeekday === 6 ? 30 : lastDayWeekday === 0 ? 29 : 31;
  if (seoul.getUTCMonth() === 11 && seoul.getUTCDate() === yearEnd) return false;

  const minutes = seoul.getUTCHours() * 60 + seoul.getUTCMinutes();
  const [open, close] = specialHours[date] ?? regularHours;
  return minutes >= open && minutes < close;
}
