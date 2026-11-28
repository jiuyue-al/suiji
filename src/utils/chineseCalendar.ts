/**
 * Chinese Lunar Calendar, Traditional Festivals, Gregorian Holidays & 24 Solar Terms
 * Accurate for 1900 - 2100, zero external dependencies.
 */

const LUNAR_INFO = [
  0x04bd8, 0x04ae0, 0x0a570, 0x054d5, 0x0d260, 0x0d950, 0x16554, 0x056a0, 0x09ad0, 0x055d2,
  0x04ae0, 0x0a5b6, 0x0a4d0, 0x0d250, 0x1d255, 0x0b540, 0x0d6a0, 0x0ada2, 0x095b0, 0x14977,
  0x04970, 0x0a4b0, 0x0b4b5, 0x06a50, 0x06d40, 0x1ab54, 0x02b60, 0x09570, 0x052f2, 0x04970,
  0x06566, 0x0d4a0, 0x0ea50, 0x06e95, 0x05ad0, 0x02b60, 0x186e3, 0x092e0, 0x1c8d7, 0x0c950,
  0x0d4a0, 0x1d8a6, 0x0b550, 0x056a0, 0x1a5b4, 0x025d0, 0x092d0, 0x0d2b2, 0x0a950, 0x0b557,
  0x06ca0, 0x0b550, 0x15355, 0x04da0, 0x0a5b0, 0x14573, 0x052b0, 0x0a9a8, 0x0e950, 0x06aa0,
  0x0aea6, 0x0ab50, 0x04b60, 0x0aae4, 0x0a570, 0x05260, 0x0f263, 0x0d950, 0x05b57, 0x056a0,
  0x096d0, 0x04dd5, 0x04ad0, 0x0a4d0, 0x0d4d4, 0x0d250, 0x0d558, 0x0b540, 0x0b6a0, 0x195a6,
  0x095b0, 0x049b0, 0x0a974, 0x0a4b0, 0x0b27a, 0x06a50, 0x06d40, 0x0af46, 0x0ab60, 0x09570,
  0x04af5, 0x04970, 0x064b0, 0x074a3, 0x0ea50, 0x06b58, 0x055c0, 0x0ab60, 0x096d5, 0x092e0,
  0x0c960, 0x0d954, 0x0d4a0, 0x0da50, 0x07552, 0x056a0, 0x0abb7, 0x025d0, 0x092d0, 0x0cab5,
  0x0a950, 0x0b4a0, 0x0baa4, 0x0ad50, 0x055d9, 0x04ba0, 0x0a5b0, 0x15176, 0x052b0, 0x0a930,
  0x07954, 0x06aa0, 0x0ad50, 0x05b52, 0x04b60, 0x0a6e6, 0x0a4e0, 0x0d260, 0x0ea65, 0x0d530,
  0x05aa0, 0x076a3, 0x096d0, 0x04afb, 0x04ad0, 0x0a4d0, 0x1d0b6, 0x0d250, 0x0d520, 0x0dd45,
  0x0b5a0, 0x056d0, 0x055b2, 0x049b0, 0x0a577, 0x0a4b0, 0x0aa50, 0x1b255, 0x06d20, 0x0ada0,
  0x14b63, 0x09370, 0x049f8, 0x04970, 0x064b0, 0x168a6, 0x0ea50, 0x06b20, 0x1a6c4, 0x0aae0,
  0x0a2e0, 0x0d2e3, 0x0c960, 0x0d557, 0x0d4a0, 0x0da50, 0x05d55, 0x056a0, 0x0a6d0, 0x055d4,
  0x052d0, 0x0a9b8, 0x0a950, 0x0b4a0, 0x0b6a6, 0x0ad50, 0x055a0, 0x0aba4, 0x0a5b0, 0x052b0,
  0x0b273, 0x06930, 0x07337, 0x06aa0, 0x0ad50, 0x14b55, 0x04b60, 0x0a570, 0x054e4, 0x0d160,
  0x0e968, 0x0d520, 0x0daa0, 0x16aa6, 0x056d0, 0x04ae0, 0x0a9d4, 0x0a2d0, 0x0d150, 0x0f252,
  0x0d520,
];

const SOLAR_TERMS = [
  '小寒', '大寒', '立春', '雨水', '惊蛰', '春分',
  '清明', '谷雨', '立夏', '小满', '芒种', '夏至',
  '小暑', '大暑', '立秋', '处暑', '白露', '秋分',
  '寒露', '霜降', '立冬', '小雪', '大雪', '冬至',
];

const SOLAR_TERM_INFO = [
  0, 21208, 42467, 63836, 85337, 107014,
  128867, 150921, 173149, 195551, 218072, 240693,
  263343, 285989, 308563, 331033, 353350, 375494,
  397447, 419210, 440795, 462224, 483532, 504758,
];

const LUNAR_MONTHS = ['正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '冬', '腊'];
const LUNAR_DAYS = [
  '初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十',
  '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十',
  '廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十',
];

const SOLAR_FESTIVALS: Record<string, string> = {
  '01-01': '元旦',
  '02-14': '情人节',
  '03-08': '妇女节',
  '03-12': '植树节',
  '04-01': '愚人节',
  '05-01': '劳动节',
  '05-04': '青年节',
  '06-01': '儿童节',
  '07-01': '建党节',
  '08-01': '建军节',
  '09-10': '教师节',
  '10-01': '国庆节',
  '10-31': '万圣夜',
  '12-24': '平安夜',
  '12-25': '圣诞节',
};

const LUNAR_FESTIVALS: Record<string, string> = {
  '1-1': '春节',
  '1-15': '元宵节',
  '2-2': '龙抬头',
  '5-5': '端午节',
  '7-7': '七夕',
  '7-15': '中元节',
  '8-15': '中秋节',
  '9-9': '重阳节',
  '12-8': '腊八节',
  '12-23': '小年',
};

function lYearDays(y: number): number {
  let sum = 348;
  const info = LUNAR_INFO[y - 1900] ?? 0;
  for (let i = 0x8000; i > 0x8; i >>= 1) {
    sum += info & i ? 1 : 0;
  }
  return sum + leapDays(y);
}

function leapMonth(y: number): number {
  return (LUNAR_INFO[y - 1900] ?? 0) & 0xf;
}

function leapDays(y: number): number {
  if (leapMonth(y)) {
    return (LUNAR_INFO[y - 1900] ?? 0) & 0x10000 ? 30 : 29;
  }
  return 0;
}

function monthDays(y: number, m: number): number {
  return (LUNAR_INFO[y - 1900] ?? 0) & (0x10000 >> m) ? 30 : 29;
}

function getSolarTermDay(year: number, n: number): number {
  const baseUtc = Date.UTC(1900, 0, 6, 2, 5);
  const offDate = new Date(31556925974.7 * (year - 1900) + SOLAR_TERM_INFO[n] * 60000 + baseUtc);
  return offDate.getUTCDate();
}

export interface DayChineseMeta {
  lunarText: string; // e.g. '初八' or '冬月'
  festival?: string; // e.g. '春节' | '国庆节'
  solarTerm?: string; // e.g. '冬至' | '大雪'
  displayBadge: string;
  badgeType: 'festival' | 'term' | 'lunar';
}

const cache = new Map<string, DayChineseMeta>();

export function getChineseDayMeta(year: number, month: number, day: number): DayChineseMeta {
  const key = `${year}-${month}-${day}`;
  const hit = cache.get(key);
  if (hit) return hit;

  // 1. Solar term check (2 solar terms per Gregorian month)
  let solarTerm: string | undefined;
  const termIdx1 = (month - 1) * 2;
  const termIdx2 = termIdx1 + 1;
  if (year >= 1900 && year <= 2100) {
    if (getSolarTermDay(year, termIdx1) === day) solarTerm = SOLAR_TERMS[termIdx1];
    else if (getSolarTermDay(year, termIdx2) === day) solarTerm = SOLAR_TERMS[termIdx2];
  }

  // 2. Solar festival check
  const mmdd = `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  let festival: string | undefined = SOLAR_FESTIVALS[mmdd];

  // 3. Lunar calculation
  let lunarText = '';
  if (year >= 1900 && year <= 2100) {
    const baseDate = Date.UTC(1900, 0, 31);
    const targetDate = Date.UTC(year, month - 1, day);
    let offset = Math.floor((targetDate - baseDate) / 86400000);

    let lYear = 1900;
    let daysOfYear = 0;
    while (lYear < 2100 && offset > 0) {
      daysOfYear = lYearDays(lYear);
      if (offset < daysOfYear) break;
      offset -= daysOfYear;
      lYear += 1;
    }
    if (offset < 0) offset = 0;

    const leap = leapMonth(lYear);
    let isLeap = false;
    let lMonth = 1;
    let daysOfMonth = 0;

    while (lMonth < 13 && offset > 0) {
      if (leap > 0 && lMonth === leap + 1 && !isLeap) {
        lMonth -= 1;
        isLeap = true;
        daysOfMonth = leapDays(lYear);
      } else {
        daysOfMonth = monthDays(lYear, lMonth);
      }
      if (offset < daysOfMonth) break;
      offset -= daysOfMonth;
      if (isLeap && lMonth === leap) isLeap = false;
      lMonth += 1;
    }

    const lDay = offset + 1;
    if (lDay === 1) {
      lunarText = `${isLeap ? '闰' : ''}${LUNAR_MONTHS[lMonth - 1] ?? ''}月`;
    } else {
      lunarText = LUNAR_DAYS[lDay - 1] ?? '';
    }

    if (!isLeap) {
      const lf = LUNAR_FESTIVALS[`${lMonth}-${lDay}`];
      if (lf) festival = lf;
      // Check Chinese New Year's Eve (除夕)
      if (lMonth === 12 && lDay === monthDays(lYear, 12)) {
        festival = '除夕';
      }
    }
  }

  const displayBadge = festival || solarTerm || lunarText;
  const badgeType: DayChineseMeta['badgeType'] = festival ? 'festival' : solarTerm ? 'term' : 'lunar';

  const result: DayChineseMeta = { lunarText, festival, solarTerm, displayBadge, badgeType };
  cache.set(key, result);
  return result;
}
