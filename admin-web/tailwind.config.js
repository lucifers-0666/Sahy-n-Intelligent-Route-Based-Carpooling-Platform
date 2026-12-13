/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        forest: {
          DEFAULT: '#124D40',
          dark: '#0E3D32',
          deep: '#0A2E26',
          mint: '#D1E7E0',
          light: '#EBF3F0',
          soft: '#DCEBE6',
        },
        surface: {
          DEFAULT: '#F7F8FA',
          subtle: '#EDEFF2',
          card: '#FFFFFF',
        },
        border: {
          DEFAULT: '#DDE1E5',
          strong: '#C9CFD6',
        },
        textMain: '#18232B',
        textMuted: '#667085',
        textLight: '#98A2B3',
        statusGreen: '#0F766E',
        statusRed: '#DC2626',
        statusAmber: '#B45309',
        statusBlue: '#1D4ED8',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'Menlo', 'Monaco', 'monospace'],
      },
    },
  },
  plugins: [],
};
