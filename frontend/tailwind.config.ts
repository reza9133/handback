import type { Config } from 'tailwindcss';

const channel = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: { DEFAULT: channel('paper'), 2: channel('paper-2'), 3: channel('paper-3') },
        surface: channel('surface'),
        ink: { DEFAULT: channel('ink'), 2: channel('ink-2') },
        muted: channel('muted'),
        line: { DEFAULT: channel('line'), strong: channel('line-strong') },
        cobalt: { DEFAULT: channel('cobalt'), 600: channel('cobalt-600'), 50: channel('cobalt-50'), 100: channel('cobalt-100') },
        brass: { DEFAULT: channel('brass'), 50: channel('brass-50'), 600: channel('brass-600') },
        ok: { DEFAULT: channel('ok'), 50: channel('ok-50') },
        bad: { DEFAULT: channel('bad'), 50: channel('bad-50') },
        warn: { DEFAULT: channel('warn'), 50: channel('warn-50') },
      },
      fontFamily: {
        display: ['"Fraunces Variable"', 'Georgia', 'serif'],
        sans: ['"Inter Variable"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono Variable"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 0 rgb(var(--line-strong) / 0.5), 0 10px 30px -18px rgb(var(--ink) / 0.25)',
        lift: '0 2px 0 rgb(var(--line-strong) / 0.6), 0 24px 50px -24px rgb(var(--cobalt) / 0.35)',
      },
      keyframes: {
        'fade-up': { from: { opacity: '0', transform: 'translateY(10px)' }, to: { opacity: '1', transform: 'none' } },
      },
      animation: { 'fade-up': 'fade-up .5s ease both' },
    },
  },
  plugins: [],
} satisfies Config;
