/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        iosBg: '#F4F1EA',
        iosSurface: '#FFFFFF',
        iosBlue: '#14559A',
        iosRed: '#B42318',
        iosOrange: '#A15C07',
        ink: '#1B1D21',
        muted: '#5F646B',
        line: '#E5DFD2',
      },
      boxShadow: {
        card: '0 1px 2px rgba(27,29,33,0.04), 0 12px 28px -22px rgba(27,29,33,0.35)',
        float: '0 10px 24px -8px rgba(20,85,154,0.45)',
      },
      padding: {
        safe: 'env(safe-area-inset-bottom)',
      },
    },
  },
  plugins: [],
}
