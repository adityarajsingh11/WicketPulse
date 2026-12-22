/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        pitch: {
          950: '#070a09',
          900: '#0b100e',
          850: '#101714',
          800: '#151f1b',
          700: '#1e2b26'
        },
        pulse: {
          400: '#4ade80',
          500: '#22c55e',
          lime: '#a3e635'
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        display: ['Space Grotesk', 'Inter', 'system-ui', 'sans-serif']
      }
    }
  },
  plugins: []
};
