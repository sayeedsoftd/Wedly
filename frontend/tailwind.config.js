/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ivory: {
          DEFAULT: '#FFF9F1',
          warm: '#FBF2E4',
          card: '#FFFCF7',
        },
        champagne: {
          DEFAULT: '#F3E5C9',
          soft: '#F8EFE0',
          gold: '#C6A15B',
        },
        burgundy: {
          DEFAULT: '#782B3A',
          deep: '#5C1F30',
          soft: '#944352',
        },
        blush: {
          DEFAULT: '#F4DFDF',
          soft: '#FAF0F0',
        },
        ink: {
          DEFAULT: '#352A29',
          muted: '#6E5B58',
        },
        gold: {
          DEFAULT: '#C6A15B',
          light: '#DEC38B',
          dark: '#9F7C3B',
        },
      },
      fontFamily: {
        serif: ['"Playfair Display"', '"Cormorant Garamond"', '"Noto Serif Bengali"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', '"Hind Siliguri"', 'Inter', 'system-ui', 'sans-serif'],
        bengali: ['"Noto Serif Bengali"', '"Hind Siliguri"', 'serif'],
        script: ['"Great Vibes"', '"Alex Brush"', 'cursive'],
      },
      boxShadow: {
        editorial: '0 16px 42px -18px rgba(53, 42, 41, 0.14)',
        card: '0 8px 24px -12px rgba(53, 42, 41, 0.10)',
      },
    },
  },
  plugins: [],
}
