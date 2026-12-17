/**
 * High-contrast light theme.
 * Text stays near-black on white, body copy is 18px, and status is never color alone.
 */
export const tokens = {
  color: {
    background: '#FFFFFF',
    surface: '#F4F7FB',
    text: '#0B1220',
    textSecondary: '#1F2937',
    border: '#0B1220',
    accent: '#1D4ED8',
    accentText: '#FFFFFF',
    focus: '#1D4ED8',
  },
  font: {
    body: 18,
    title: 28,
    section: 22,
    button: 18,
    tab: 16,
    caption: 16,
    line: 28,
  },
  space: {
    xs: 8,
    sm: 12,
    md: 20,
    lg: 28,
  },
  touch: 56,
  radius: 14,
} as const;
