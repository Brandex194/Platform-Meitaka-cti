/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Dark theme palette — mirrors SENTINEL AI design tokens
        bg:    { DEFAULT: '#0b0e14', 2: '#0f1420', 3: '#131928', 4: '#182030', 5: '#1d2640' },
        accent:{ DEFAULT: '#52b6ff', 2: '#2f6fed' },
        crit:  '#f43f5e',
        high:  '#f97316',
        med:   '#eab308',
        ok:    '#22c55e',
        t1:    '#e2e8f0',
        t2:    '#94a3b8',
        t3:    '#64748b',
        t4:    '#475569',
        // keep brand alias so existing tests still compile
        brand: { 50:'#eff6ff', 100:'#dbeafe', 500:'#3b82f6', 600:'#2563eb', 700:'#1d4ed8', 900:'#1e3a5f' },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Courier New', 'monospace'],
      },
    },
  },
  plugins: [],
}
