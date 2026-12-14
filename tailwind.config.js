/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        navy: { DEFAULT: '#14284B', 2: '#203C68' },
        brand: { DEFAULT: '#3767C8', light: '#EAF0FF' },
        bg: 'rgb(var(--bg) / <alpha-value>)', card: 'rgb(var(--card) / <alpha-value>)', line: 'rgb(var(--line) / <alpha-value>)', tint: 'rgb(var(--tint) / <alpha-value>)',
        ok: '#159B68', warn: '#E99A32', bad: '#D94C4C',
        ink: 'rgb(var(--ink) / <alpha-value>)', mute: 'rgb(var(--mute) / <alpha-value>)',
      },
      fontFamily: { sans: ['Inter', 'Noto Sans Devanagari', 'system-ui', 'sans-serif'], mr: ['Noto Sans Devanagari', 'Inter', 'sans-serif'], display: ['Playfair Display', 'Tiro Devanagari Marathi', 'Georgia', 'serif'], mrd: ['Tiro Devanagari Marathi', 'Playfair Display', 'serif'] },
      boxShadow: { card: '0 1px 2px rgba(20,40,75,.05), 0 4px 16px rgba(20,40,75,.06)' },
    },
  },
  plugins: [],
};
