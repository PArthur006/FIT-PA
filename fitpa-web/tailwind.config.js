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
          dark: '#0E0E11',
          card: '#18181D',
          elevated: '#24242C',
          border: '#2E2E38',
          purple: '#9333EA',
          orange: '#ff6b00',
          green: '#00e676',
        },
        surface: {
          page: 'var(--surface-page)',
          card: 'var(--surface-card)',
          elevated: 'var(--surface-elevated)',
        },
        line: {
          subtle: 'var(--border-subtle)',
        },
        ink: {
          primary: 'var(--text-primary)',
          secondary: 'var(--text-secondary)',
        },
        accent: {
          purple: 'var(--accent-purple)',
          'purple-soft': 'var(--accent-purple-soft)',
          'purple-solid': 'var(--accent-purple-solid)',
          orange: 'var(--accent-orange)',
          green: 'var(--accent-green)',
        },
      },
    },
  },
  plugins: [],
};
