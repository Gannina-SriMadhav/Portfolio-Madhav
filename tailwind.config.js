/**
 * Tailwind is used ONLY by the MediaBridge admin tool (src/admin). It is scoped to #mb-root and ships without
 * Tailwind's global reset, so it can never alter the portfolio's own styles.
 * The default blue/slate palette is remapped to the portfolio's noir theme (black, silver, crimson).
 */
export default {
  content: ['./src/admin/**/*.{js,jsx,ts,tsx}'],
  important: '#mb-root',
  corePlugins: { preflight: false },
  theme: {
    extend: {
      fontFamily: { sans: ['Space Grotesk', 'system-ui', 'sans-serif'] },
      colors: {
        brand: {
          50: '#fff1f0', 100: '#ffe0dd', 200: '#ffc2bd', 300: '#ff968d', 400: '#ff5a4d',
          500: '#e10600', 600: '#c20500', 700: '#9c0400', 800: '#7a0300', 900: '#5a0200', 950: '#2d0100',
        },
        sky: {
          50: '#fff1f0', 100: '#ffe0dd', 200: '#ffc2bd', 300: '#ff968d', 400: '#ff5a4d',
          500: '#e10600', 600: '#c20500', 700: '#9c0400', 800: '#7a0300', 900: '#5a0200', 950: '#2d0100',
        },
        slate: {
          50: '#f5f5f5', 100: '#ececec', 200: '#d9d9d9', 300: '#bdbdbd', 400: '#8b8b8b', 500: '#6a6a6a',
          600: '#4b4b4b', 700: '#2e2e2e', 800: '#1c1c1c', 900: '#0e0e0e', 950: '#050505',
        },
        indigo: {
          50: '#f5f5f5', 100: '#ececec', 200: '#d9d9d9', 300: '#bdbdbd', 400: '#a3a3a3', 500: '#8b8b8b',
          600: '#6a6a6a', 700: '#4b4b4b', 800: '#2e2e2e', 900: '#1c1c1c', 950: '#0e0e0e',
        },
        blue: {
          50: '#f5f5f5', 100: '#ececec', 200: '#d9d9d9', 300: '#bdbdbd', 400: '#a3a3a3', 500: '#8b8b8b',
          600: '#6a6a6a', 700: '#4b4b4b', 800: '#2e2e2e', 900: '#1c1c1c', 950: '#0e0e0e',
        },
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'fade-in': 'fadeIn 0.5s ease-out forwards',
        'slide-up': 'slideUp 0.4s ease-out forwards',
      },
      keyframes: {
        fadeIn: { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        slideUp: { '0%': { transform: 'translateY(10px)', opacity: '0' }, '100%': { transform: 'translateY(0)', opacity: '1' } },
      },
    },
  },
  plugins: [],
};
