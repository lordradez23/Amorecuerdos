/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        page:  '#F5F4F7',
        ink:   '#2D2938',
        plum:  'rgb(var(--plum) / <alpha-value>)' /* follows the cover: ClothTheme */,
        blush: '#E8CBD2',
        sage:  '#A8B7A5',
        fold:  '#D6D3DC',
        // dark mode surfaces
        'dark-surface': '#1C1820',
        'dark-card':    '#26222C',
      },
      fontFamily: {
        newsreader: ['Newsreader', '"Newsreader Fallback"', 'Georgia', 'serif'],
        nunito:     ['"Nunito Sans"', '"Nunito Sans Fallback"', 'system-ui', 'sans-serif'],
        caveat:     ['Caveat', '"Caveat Fallback"', 'cursive'],
      },
      boxShadow: {
        print: '0 1px 4px rgba(45,41,56,0.12), 0 0 0 6px #fff, 0 2px 8px rgba(45,41,56,0.10)',
        fold:  'inset -4px 0 12px rgba(45,41,56,0.08), inset 4px 0 12px rgba(45,41,56,0.08)',
      },
      keyframes: {
        'page-turn': {
          '0%':   { transform: 'rotateY(0deg)', opacity: '1' },
          '50%':  { transform: 'rotateY(-90deg)', opacity: '0.4' },
          '100%': { transform: 'rotateY(0deg)', opacity: '1' },
        },
        'fade-in': {
          from: { opacity: '0', transform: 'translateY(6px)' },
          to:   { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'page-turn': 'page-turn 0.5s ease-in-out',
        'fade-in':   'fade-in 0.3s ease-out',
      },
    },
  },
  plugins: [],
}
