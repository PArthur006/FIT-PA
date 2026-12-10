/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    "./src/**/*.{html,ts}",
  ],
  theme: {
    extend: {
      colors: {
        ultra: {
          dark: '#0A0A0A',
          card: '#141414',
          purple: '#9d00ff',
          orange: '#ff6b00',
          green: '#00e676',
        }
      }
    },
  },
  plugins: [],
}
