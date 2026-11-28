export const colors = {
  primary: '#0D1B2A',
  primaryLight: '#1A3A5C',
  accent: '#E8FF47',
  accentDim: '#cdd400',
  surface: '#F4F4F0',
  white: '#FFFFFF',
  textPrimary: '#0D1B2A',
  textMuted: '#6B7280',
  textSubtle: '#9CA3AF',
  border: '#E5E7EB',
  success: '#22C55E',
  successBg: 'rgba(34,197,94,0.16)',
  successText: '#4ade80',
  warning: '#F59E0B',
  danger: '#EF4444',
  overlay: {
    heroLeft: 'rgba(13,27,42,0.82)',
    heroRight: 'rgba(13,27,42,0.15)',
    navBg: 'rgba(13,27,42,0.92)',
    glass: 'rgba(255,255,255,0.10)',
    glassBorder: 'rgba(255,255,255,0.18)',
    darkCard: 'rgba(255,255,255,0.05)',
    darkCardBorder: 'rgba(255,255,255,0.12)',
  },
} as const

export const fonts = {
  display: "'Clash Display', 'DM Sans', sans-serif",
  body: "'DM Sans', system-ui, sans-serif",
  arabic: "'Noto Naskh Arabic', serif",
  mono: "'DM Mono', monospace",
} as const

export const fontSizes = {
  xs: '10px',
  sm: '12px',
  base: '14px',
  md: '15px',
  lg: '16px',
  xl: '18px',
  '2xl': '20px',
  '3xl': '24px',
  '4xl': '34px',
  '5xl': '40px',
  '6xl': '48px',
  '7xl': '52px',
  '8xl': '56px',
  hero: '84px',
} as const

export const spacing = {
  1: '4px',
  2: '8px',
  3: '12px',
  4: '16px',
  5: '20px',
  6: '24px',
  7: '28px',
  8: '32px',
  10: '40px',
  12: '48px',
  14: '56px',
  16: '64px',
  20: '80px',
  24: '96px',
  25: '100px',
} as const

export const radii = {
  sm: '3px',
  DEFAULT: '4px',
  md: '6px',
  full: '9999px',
} as const

export const shadows = {
  card: '0 1px 3px rgba(13,27,42,0.08)',
  cardHover: '0 12px 30px rgba(13,27,42,0.14)',
  glass: '0 8px 32px rgba(13,27,42,0.2)',
} as const

export const transitions = {
  fast: '0.15s ease',
  base: '0.2s ease',
  slow: '0.3s ease',
} as const

// Animation keyframes (for CSS-in-JS or global styles)
export const animations = {
  fadeUp: 'fadeUp 0.7s ease forwards',
  drawLine: 'drawLine 0.6s ease 0.85s both',
  cardIn: 'cardIn 0.7s ease 0.8s forwards',
  pulse: 'pulse 2s infinite',
  glow: 'glow 5s ease-in-out infinite',
  scrollDot: 'scrollDot 1.6s ease-in-out infinite',
  toastIn: 'toastIn 0.3s ease forwards',
} as const

// Tailwind-compatible CSS variables (used in globals.css)
export const cssVars = `
  --color-primary: ${colors.primary};
  --color-primary-light: ${colors.primaryLight};
  --color-accent: ${colors.accent};
  --color-accent-dim: ${colors.accentDim};
  --color-surface: ${colors.surface};
  --color-text-primary: ${colors.textPrimary};
  --color-text-muted: ${colors.textMuted};
  --color-border: ${colors.border};
  --color-success: ${colors.success};
  --color-warning: ${colors.warning};
  --color-danger: ${colors.danger};
  --font-display: ${fonts.display};
  --font-body: ${fonts.body};
  --font-arabic: ${fonts.arabic};
  --font-mono: ${fonts.mono};
`
