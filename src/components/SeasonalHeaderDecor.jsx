import React, { useMemo } from 'react';
import { getSeasonalTheme } from '../utils/seasonalTheme';

const SNOW_PARTICLES = [
  { left: '6%', size: 6, delay: '0s', duration: '6.8s', opacity: 0.72 },
  { left: '14%', size: 4, delay: '1.3s', duration: '5.4s', opacity: 0.55 },
  { left: '23%', size: 7, delay: '2.6s', duration: '7.6s', opacity: 0.68 },
  { left: '33%', size: 5, delay: '0.8s', duration: '6.1s', opacity: 0.6 },
  { left: '44%', size: 4, delay: '3.1s', duration: '5.8s', opacity: 0.52 },
  { left: '53%', size: 6, delay: '1.9s', duration: '7.1s', opacity: 0.7 },
  { left: '62%', size: 5, delay: '0.4s', duration: '6.3s', opacity: 0.58 },
  { left: '71%', size: 7, delay: '2.2s', duration: '7.8s', opacity: 0.66 },
  { left: '80%', size: 4, delay: '3.7s', duration: '5.5s', opacity: 0.55 },
  { left: '88%', size: 6, delay: '1.1s', duration: '6.9s', opacity: 0.7 },
  { left: '94%', size: 5, delay: '2.9s', duration: '6.4s', opacity: 0.56 },
  { left: '39%', size: 5, delay: '4.1s', duration: '7.2s', opacity: 0.62 },
];

const PETAL_PARTICLES = [
  { left: '10%', size: 10, delay: '0s', duration: '7.2s' },
  { left: '28%', size: 9, delay: '1.6s', duration: '6.4s' },
  { left: '49%', size: 11, delay: '3.0s', duration: '7.8s' },
  { left: '68%', size: 9, delay: '0.9s', duration: '6.8s' },
  { left: '84%', size: 10, delay: '2.4s', duration: '7.4s' },
  { left: '93%', size: 8, delay: '3.9s', duration: '6.5s' },
];

const LEAF_PARTICLES = [
  { left: '9%', size: 13, delay: '0s', duration: '7.4s' },
  { left: '26%', size: 11, delay: '1.8s', duration: '6.6s' },
  { left: '46%', size: 14, delay: '3.2s', duration: '8.0s' },
  { left: '65%', size: 12, delay: '1.1s', duration: '7.1s' },
  { left: '81%', size: 13, delay: '2.5s', duration: '7.6s' },
  { left: '92%', size: 11, delay: '3.8s', duration: '6.8s' },
];

const GARLAND_BULBS = [
  { x: '7%', color: '#7dd3fc', delay: '0s' },
  { x: '16%', color: '#fde047', delay: '0.6s' },
  { x: '25%', color: '#bae6fd', delay: '1.2s' },
  { x: '35%', color: '#fca5a5', delay: '0.3s' },
  { x: '45%', color: '#7dd3fc', delay: '0.9s' },
  { x: '55%', color: '#fde047', delay: '1.5s' },
  { x: '65%', color: '#bae6fd', delay: '0.4s' },
  { x: '75%', color: '#86efac', delay: '1.0s' },
  { x: '85%', color: '#fde047', delay: '0.7s' },
  { x: '93%', color: '#7dd3fc', delay: '1.3s' },
];

function getUrlSeasonalPreview() {
  if (typeof window === 'undefined' || !window.location?.search) return {};
  try {
    const params = new URLSearchParams(window.location.search);
    const seasonParam = params.get('season');
    const monthParam = params.get('month');
    const effectsParam = params.get('seasonalEffects');
    return {
      urlTheme: seasonParam || undefined,
      urlMonth: monthParam || undefined,
      urlEffects: effectsParam === '0' || effectsParam === 'false' ? false : undefined,
    };
  } catch {
    return {};
  }
}

export default function SeasonalHeaderDecor({
  overrideTheme = 'auto',
  overrideMonth = 'auto',
  effectsEnabled = true,
  compact = false,
}) {
  const theme = useMemo(() => {
    const { urlTheme, urlMonth, urlEffects } = getUrlSeasonalPreview();
    return getSeasonalTheme({
      overrideTheme: overrideTheme === 'auto' && urlTheme ? urlTheme : overrideTheme,
      overrideMonth: overrideMonth === 'auto' && urlMonth ? urlMonth : overrideMonth,
      effectsEnabled: urlEffects !== undefined ? urlEffects : effectsEnabled,
    });
  }, [overrideTheme, overrideMonth, effectsEnabled]);

  if (!theme.effectsEnabled) return null;

  const snowList = SNOW_PARTICLES.slice(0, compact ? Math.min(8, theme.particleCount) : theme.particleCount);
  const petalList = PETAL_PARTICLES.slice(0, compact ? Math.min(4, theme.particleCount) : theme.particleCount);
  const leafList = LEAF_PARTICLES.slice(0, compact ? Math.min(4, theme.particleCount) : theme.particleCount);

  return (
    <div
      className={`seasonal-header-decor seasonal-theme-${theme.season} seasonal-month-${theme.month}`}
      aria-hidden="true"
      data-season={theme.season}
      data-month={theme.month}
      style={{
        background: theme.gradientOverlay,
        borderBottom: `1px solid ${theme.borderAccent}`,
      }}
    >
      {/* Tepada ingichka mavsumiy aksent chizig'i */}
      <div
        className="seasonal-top-hairline"
        style={{
          background: `linear-gradient(90deg, transparent 0%, ${theme.accentColor}55 30%, ${theme.accentColor}88 50%, ${theme.accentColor}55 70%, transparent 100%)`,
        }}
      />

      {/* ❄️ QISH (12, 1, 2) */}
      {theme.season === 'winter' && (
        <>
          {/* Dekabr / Yanvar boshi mayin chiroqchalari */}
          {theme.showGarland && (
            <div className="seasonal-garland">
              {GARLAND_BULBS.map((b, i) => (
                <span
                  key={i}
                  className="seasonal-bulb"
                  style={{
                    left: b.x,
                    backgroundColor: b.color,
                    boxShadow: `0 0 8px ${b.color}`,
                    animationDelay: b.delay,
                  }}
                />
              ))}
            </div>
          )}

          {/* Tushayotgan qor parchalari */}
          {snowList.map((p, idx) => (
            <span
              key={idx}
              className="seasonal-snowflake"
              style={{
                left: p.left,
                width: `${p.size}px`,
                height: `${p.size}px`,
                backgroundColor: theme.particleTone || '#f0f9ff',
                opacity: p.opacity,
                animationDelay: p.delay,
                animationDuration: p.duration,
              }}
            />
          ))}

          {/* Pastki chetdagi yumshoq qor uyumi SVG */}
          <svg
            className="seasonal-bottom-svg"
            viewBox="0 0 1200 22"
            preserveAspectRatio="none"
          >
            <path
              d="M0,22 L0,14 C110,6 190,18 320,12 C450,6 540,18 680,11 C820,4 930,17 1070,11 C1130,8 1170,13 1200,14 L1200,22 Z"
              fill={theme.particleTone || '#e0f2fe'}
              fillOpacity={theme.snowOpacity || 0.22}
            />
          </svg>
        </>
      )}

      {/* 🌸 BAHOR (3, 4, 5) */}
      {theme.season === 'spring' && (
        <>
          {/* Chap burchakdagi kurtak / gul shoxchasi */}
          <svg className="seasonal-corner-svg seasonal-corner-left" viewBox="0 0 120 56" fill="none">
            <path
              d="M2,48 C28,34 54,24 94,10"
              stroke={theme.leafTone || '#34d399'}
              strokeOpacity="0.45"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <ellipse cx="38" cy="28" rx="9" ry="4.5" transform="rotate(-24 38 28)" fill={theme.leafTone || '#34d399'} fillOpacity="0.38" />
            <ellipse cx="66" cy="22" rx="8" ry="4" transform="rotate(18 66 22)" fill={theme.leafTone || '#34d399'} fillOpacity="0.34" />
            <circle cx="88" cy="12" r="5" fill={theme.budAccent ? '#34d399' : (theme.particleTone || '#f9a8d4')} fillOpacity="0.52" />
            <circle cx="52" cy="20" r="4" fill={theme.particleTone || '#fbcfe8'} fillOpacity="0.5" />
          </svg>

          {/* O'ng burchakdagi shoxcha */}
          <svg className="seasonal-corner-svg seasonal-corner-right" viewBox="0 0 120 56" fill="none">
            <path
              d="M118,48 C92,34 66,24 26,10"
              stroke={theme.leafTone || '#34d399'}
              strokeOpacity="0.42"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <ellipse cx="82" cy="28" rx="9" ry="4.5" transform="rotate(24 82 28)" fill={theme.leafTone || '#34d399'} fillOpacity="0.36" />
            <ellipse cx="54" cy="22" rx="8" ry="4" transform="rotate(-18 54 22)" fill={theme.leafTone || '#34d399'} fillOpacity="0.32" />
            <circle cx="32" cy="12" r="4.5" fill={theme.particleTone || '#f9a8d4'} fillOpacity="0.5" />
          </svg>

          {/* Silkinib tushuvchi gulbarglar */}
          {petalList.map((p, idx) => (
            <svg
              key={idx}
              className="seasonal-petal"
              viewBox="0 0 16 16"
              style={{
                left: p.left,
                width: `${p.size}px`,
                height: `${p.size}px`,
                animationDelay: p.delay,
                animationDuration: p.duration,
              }}
            >
              <path
                d="M8,1 C12,4 13,10 8,15 C3,10 4,4 8,1 Z"
                fill={idx % 2 === 0 ? (theme.particleTone || '#f9a8d4') : (theme.leafTone || '#34d399')}
                fillOpacity="0.65"
              />
            </svg>
          ))}
        </>
      )}

      {/* ☀️ YOZ (6, 7, 8) */}
      {theme.season === 'summer' && (
        <>
          <div
            className="seasonal-sun-orb"
            style={{
              opacity: theme.sunIntensity || 0.85,
              background: `radial-gradient(circle, ${theme.sunGlow || 'rgba(251, 191, 36, 0.30)'} 0%, transparent 72%)`,
            }}
          />
          <div
            className="seasonal-sun-shimmer"
            style={{
              opacity: (theme.sunIntensity || 0.85) * 0.65,
              background: `linear-gradient(105deg, transparent 20%, ${theme.accentColor}26 50%, transparent 80%)`,
            }}
          />
        </>
      )}

      {/* 🍂 KUZ (9, 10, 11) */}
      {theme.season === 'autumn' && (
        <>
          {/* Chetlarga yig'ilgan xazon SVG */}
          <svg
            className="seasonal-bottom-svg"
            viewBox="0 0 1200 24"
            preserveAspectRatio="none"
          >
            <path
              d="M0,24 L0,16 C85,10 155,20 240,18 L340,24 Z"
              fill={theme.particleTone || '#f59e0b'}
              fillOpacity={theme.richFoliage ? 0.30 : 0.22}
            />
            <path
              d="M860,24 C950,18 1060,9 1200,16 L1200,24 Z"
              fill={theme.secondaryTone || '#ea580c'}
              fillOpacity={theme.richFoliage ? 0.30 : 0.22}
            />
          </svg>

          {/* Aylanib tushuvchi xazon barglar */}
          {leafList.map((p, idx) => (
            <svg
              key={idx}
              className="seasonal-leaf"
              viewBox="0 0 18 18"
              style={{
                left: p.left,
                width: `${p.size}px`,
                height: `${p.size}px`,
                animationDelay: p.delay,
                animationDuration: p.duration,
              }}
            >
              <path
                d="M9,1 C14,5 15,11 9,16 C3,11 4,5 9,1 Z"
                fill={idx % 2 === 0 ? (theme.particleTone || '#f97316') : (theme.secondaryTone || '#fbbf24')}
                fillOpacity={theme.richFoliage ? 0.78 : 0.65}
              />
            </svg>
          ))}
        </>
      )}
    </div>
  );
}
