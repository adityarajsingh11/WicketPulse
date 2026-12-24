/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        pitch: {
          950: 'rgb(var(--wp-pitch-950) / <alpha-value>)',
          900: 'rgb(var(--wp-pitch-900) / <alpha-value>)',
          850: 'rgb(var(--wp-pitch-850) / <alpha-value>)',
          800: 'rgb(var(--wp-pitch-800) / <alpha-value>)',
          700: 'rgb(var(--wp-pitch-700) / <alpha-value>)'
        },
        pulse: {
          400: 'rgb(var(--wp-pulse-400) / <alpha-value>)',
          500: 'rgb(var(--wp-pulse-500) / <alpha-value>)',
          lime: 'rgb(var(--wp-pulse-lime) / <alpha-value>)'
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
