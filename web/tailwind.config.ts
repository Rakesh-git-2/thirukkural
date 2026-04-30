import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './lib/**/*.{ts,tsx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // ── Deep Maroon (primary) ──────────────────────────────────────────
        maroon: {
          50:  '#FDF0F3',
          100: '#F5D5DC',
          500: '#B82E48',
          600: '#9C1E36',
          700: '#7A1428',
          800: '#5B0A1A',
          900: '#3A0A12',
        },
        // ── Temple Gold (accent) ──────────────────────────────────────────
        gold: {
          50:  '#FDF8EC',
          100: '#F7EDCF',
          300: '#E8CC7A',
          500: '#D4A843',
          700: '#8B6914',
          900: '#4A3200',
        },
        // ── Gopuram Teal (secondary) ──────────────────────────────────────
        teal: {
          50:  '#E8F5F0',
          100: '#C5E4DC',
          300: '#6BB5A5',
          500: '#2A8B7A',
          700: '#0F6E56',
          900: '#04342C',
        },
        // ── Sandstone (warm neutral) ──────────────────────────────────────
        sand: {
          50:  '#FAF5EA',
          100: '#F0E4CE',
          300: '#E0C99A',
          500: '#C4A06A',
          700: '#7A5E3A',
          900: '#3D2E1A',
        },
        // ── Saffron (highlight) ───────────────────────────────────────────
        saffron: {
          100: '#FCDDC4',
          300: '#F2A76A',
          500: '#E87A2F',
          700: '#A85A1A',
        },
        // ── Temple Stone (neutral) ────────────────────────────────────────
        stone: {
          50:  '#F5F3EF',
          100: '#E0DDD6',
          300: '#A8A49C',
          500: '#6B6760',
          700: '#3D3A34',
          900: '#1A1814',
        },
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        tamil: ['var(--font-noto-tamil)', 'serif'],
      },
      backgroundImage: {
        'kolam-pattern': "url('/images/patterns/kolam-subtle.svg')",
      },
      animation: {
        'kolam-spin': 'spin 3s linear infinite',
        'fade-in': 'fadeIn 0.5s ease-in-out',
        'slide-up': 'slideUp 0.4s ease-out',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { transform: 'translateY(16px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
      },
    },
  },
  plugins: [],
};

export default config;
