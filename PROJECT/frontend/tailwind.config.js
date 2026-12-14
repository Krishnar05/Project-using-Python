/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        navy: {
          950: '#071122',
          900: '#0B1A33',
          800: '#13284A',
          700: '#1C3966',
        },
        brand: {
          blue: '#2563EB',
          green: '#2E9E5B',
          yellow: '#EAB308',
          orange: '#E8871E',
          red: '#DC2626',
          bg: '#F4F6FA',
        },
      },
      boxShadow: {
        card: '0 2px 10px rgba(11, 26, 51, 0.05), 0 1px 3px rgba(11, 26, 51, 0.04)',
      },
      borderRadius: {
        card: '16px',
      },
    },
  },
  plugins: [],
}
