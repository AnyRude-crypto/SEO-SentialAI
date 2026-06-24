/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: '#001151',
        'navy-light': '#001e8d',
        gold: '#b8860b',
        forest: '#2d6a4f',
        amber: '#d4740e',
        crimson: '#c53030',
        cream: '#faf9f7',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
      animation: {
        'mac-open': 'macFolderOpen 0.8s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'bounce-nav': 'bounceNav 0.8s ease-in-out infinite alternate',
      },
      keyframes: {
        macFolderOpen: {
          '0%': { opacity: '0', transform: 'scale(0.85)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        bounceNav: {
          '0%': { transform: 'translateY(0)' },
          '100%': { transform: 'translateY(-5px)' },
        },
      },
    },
  },
  plugins: [],
}
