// QURTOP / OFTOB QURT — Asia/Tashkent vaqt zonasiga mos 12 oylik va 4 faslli header mavzu tizimi

export const SEASONAL_TIMEZONE = 'Asia/Tashkent';

const VALID_SEASONS = new Set(['spring', 'summer', 'autumn', 'winter']);

const SEASON_DEFAULT_MONTH = {
  winter: 12,
  spring: 3,
  summer: 7,
  autumn: 10,
};

const MONTH_MICRO_CONFIG = {
  1: {
    season: 'winter',
    label: 'Yanvar (Qish)',
    accentColor: '#bae6fd',
    borderAccent: 'rgba(186, 230, 253, 0.34)',
    gradientOverlay: 'linear-gradient(90deg, rgba(56, 189, 248, 0.12) 0%, rgba(186, 230, 253, 0.05) 50%, rgba(56, 189, 248, 0.12) 100%)',
    particleCount: 12,
    particleTone: '#e0f2fe',
    snowOpacity: 0.24,
    showGarland: true,
  },
  2: {
    season: 'winter',
    label: 'Fevral (Qish)',
    accentColor: '#93c5fd',
    borderAccent: 'rgba(147, 197, 253, 0.28)',
    gradientOverlay: 'linear-gradient(90deg, rgba(59, 130, 246, 0.09) 0%, rgba(147, 197, 253, 0.04) 50%, rgba(59, 130, 246, 0.09) 100%)',
    particleCount: 8,
    particleTone: '#dbeafe',
    snowOpacity: 0.18,
    showGarland: false,
  },
  3: {
    season: 'spring',
    label: 'Mart (Bahor)',
    accentColor: '#34d399',
    borderAccent: 'rgba(52, 211, 153, 0.34)',
    gradientOverlay: 'linear-gradient(90deg, rgba(16, 185, 129, 0.12) 0%, rgba(52, 211, 153, 0.05) 50%, rgba(16, 185, 129, 0.11) 100%)',
    particleCount: 5,
    particleTone: '#fbcfe8',
    leafTone: '#34d399',
    budAccent: true,
  },
  4: {
    season: 'spring',
    label: 'Aprel (Bahor)',
    accentColor: '#6ee7b7',
    borderAccent: 'rgba(110, 231, 183, 0.32)',
    gradientOverlay: 'linear-gradient(90deg, rgba(16, 185, 129, 0.10) 0%, rgba(244, 114, 182, 0.05) 50%, rgba(16, 185, 129, 0.10) 100%)',
    particleCount: 6,
    particleTone: '#f9a8d4',
    leafTone: '#4ade80',
    budAccent: false,
  },
  5: {
    season: 'spring',
    label: 'May (Bahor)',
    accentColor: '#10b981',
    borderAccent: 'rgba(16, 185, 129, 0.32)',
    gradientOverlay: 'linear-gradient(90deg, rgba(5, 150, 105, 0.12) 0%, rgba(52, 211, 153, 0.06) 50%, rgba(5, 150, 105, 0.12) 100%)',
    particleCount: 4,
    particleTone: '#fde68a',
    leafTone: '#22c55e',
    budAccent: false,
  },
  6: {
    season: 'summer',
    label: 'Iyun (Yoz)',
    accentColor: '#fde047',
    borderAccent: 'rgba(253, 224, 71, 0.30)',
    gradientOverlay: 'linear-gradient(90deg, rgba(245, 158, 11, 0.11) 0%, rgba(253, 224, 71, 0.08) 50%, rgba(245, 158, 11, 0.10) 100%)',
    particleCount: 0,
    sunIntensity: 0.78,
    sunGlow: 'rgba(253, 224, 71, 0.24)',
  },
  7: {
    season: 'summer',
    label: 'Iyul (Yoz)',
    accentColor: '#fbbf24',
    borderAccent: 'rgba(251, 191, 36, 0.38)',
    gradientOverlay: 'linear-gradient(90deg, rgba(245, 158, 11, 0.15) 0%, rgba(251, 191, 36, 0.10) 50%, rgba(234, 88, 12, 0.12) 100%)',
    particleCount: 0,
    sunIntensity: 1.0,
    sunGlow: 'rgba(251, 191, 36, 0.32)',
  },
  8: {
    season: 'summer',
    label: 'Avgust (Yoz)',
    accentColor: '#f59e0b',
    borderAccent: 'rgba(245, 158, 11, 0.34)',
    gradientOverlay: 'linear-gradient(90deg, rgba(217, 119, 6, 0.13) 0%, rgba(251, 191, 36, 0.08) 50%, rgba(217, 119, 6, 0.12) 100%)',
    particleCount: 0,
    sunIntensity: 0.88,
    sunGlow: 'rgba(245, 158, 11, 0.28)',
  },
  9: {
    season: 'autumn',
    label: 'Sentabr (Kuz)',
    accentColor: '#fbbf24',
    borderAccent: 'rgba(251, 191, 36, 0.32)',
    gradientOverlay: 'linear-gradient(90deg, rgba(217, 119, 6, 0.11) 0%, rgba(245, 158, 11, 0.05) 50%, rgba(217, 119, 6, 0.11) 100%)',
    particleCount: 4,
    particleTone: '#fbbf24',
    secondaryTone: '#f59e0b',
    richFoliage: false,
  },
  10: {
    season: 'autumn',
    label: 'Oktabr (Kuz)',
    accentColor: '#f97316',
    borderAccent: 'rgba(249, 115, 22, 0.36)',
    gradientOverlay: 'linear-gradient(90deg, rgba(234, 88, 12, 0.14) 0%, rgba(217, 119, 6, 0.06) 50%, rgba(194, 65, 12, 0.14) 100%)',
    particleCount: 6,
    particleTone: '#f97316',
    secondaryTone: '#dc2626',
    richFoliage: true,
  },
  11: {
    season: 'autumn',
    label: 'Noyabr (Kuz)',
    accentColor: '#ea580c',
    borderAccent: 'rgba(234, 88, 12, 0.30)',
    gradientOverlay: 'linear-gradient(90deg, rgba(180, 83, 9, 0.12) 0%, rgba(154, 52, 18, 0.05) 50%, rgba(180, 83, 9, 0.12) 100%)',
    particleCount: 5,
    particleTone: '#d97706',
    secondaryTone: '#b45309',
    richFoliage: false,
  },
  12: {
    season: 'winter',
    label: 'Dekabr (Qish)',
    accentColor: '#7dd3fc',
    borderAccent: 'rgba(125, 211, 252, 0.36)',
    gradientOverlay: 'linear-gradient(90deg, rgba(14, 165, 233, 0.12) 0%, rgba(125, 211, 252, 0.05) 50%, rgba(14, 165, 233, 0.12) 100%)',
    particleCount: 11,
    particleTone: '#f0f9ff',
    snowOpacity: 0.22,
    showGarland: true,
  },
};

export function getTashkentDateParts(date = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: SEASONAL_TIMEZONE,
      month: 'numeric',
      day: 'numeric',
    }).formatToParts(date);

    const month = Number(parts.find((p) => p.type === 'month')?.value);
    const day = Number(parts.find((p) => p.type === 'day')?.value);
    if (month >= 1 && month <= 12) {
      return { month, day: day >= 1 && day <= 31 ? day : 15 };
    }
  } catch {
    // Fallback if Intl timeZone is unavailable
  }
  const utcPlus5 = new Date(date.getTime() + 5 * 60 * 60 * 1000);
  return {
    month: utcPlus5.getUTCMonth() + 1,
    day: utcPlus5.getUTCDate(),
  };
}

export function getSeasonFromMonth(month) {
  const m = Number(month);
  if (m === 12 || m === 1 || m === 2) return 'winter';
  if (m >= 3 && m <= 5) return 'spring';
  if (m >= 6 && m <= 8) return 'summer';
  return 'autumn';
}

function normalizeMonthOverride(overrideMonth) {
  if (overrideMonth === undefined || overrideMonth === null || overrideMonth === 'auto' || overrideMonth === '') {
    return null;
  }
  const num = Number(overrideMonth);
  if (Number.isInteger(num) && num >= 1 && num <= 12) {
    return num;
  }
  return null;
}

export function getSeasonalTheme({
  overrideTheme = 'auto',
  overrideMonth = 'auto',
  effectsEnabled = true,
  date,
} = {}) {
  const { month: tashkentMonth, day: tashkentDay } = getTashkentDateParts(date);
  const forcedMonth = normalizeMonthOverride(overrideMonth);
  const forcedSeason = VALID_SEASONS.has(overrideTheme) ? overrideTheme : null;

  let effectiveMonth = forcedMonth ?? tashkentMonth;
  let effectiveSeason = forcedSeason ?? getSeasonFromMonth(effectiveMonth);

  // Agar fasl qo'lda tanlangan bo'lsa-yu, oy auto qoldirilgan bo'lsa — shu faslga mos oyni olamiz
  if (forcedSeason && !forcedMonth && getSeasonFromMonth(effectiveMonth) !== forcedSeason) {
    effectiveMonth = SEASON_DEFAULT_MONTH[forcedSeason];
  }

  const base = MONTH_MICRO_CONFIG[effectiveMonth] || MONTH_MICRO_CONFIG[12];
  const seasonBase =
    effectiveSeason === base.season
      ? base
      : MONTH_MICRO_CONFIG[SEASON_DEFAULT_MONTH[effectiveSeason]];

  // Dekabr oxiri (15-31) va yanvar boshi (1-14) da mayin chiroqchalar; boshqa payt o'chiriladi
  let showGarland = Boolean(seasonBase.showGarland);
  if (!forcedMonth && effectiveMonth === 1 && tashkentDay > 14) {
    showGarland = false;
  }
  if (!forcedMonth && effectiveMonth === 12 && tashkentDay < 15) {
    showGarland = true;
  }

  return {
    ...seasonBase,
    season: effectiveSeason,
    month: effectiveMonth,
    day: forcedMonth ? 15 : tashkentDay,
    showGarland,
    effectsEnabled: Boolean(effectsEnabled),
  };
}
