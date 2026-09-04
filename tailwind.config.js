/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        iosBg: '#f2f2f7',
        iosBlue: '#0062cc',
        iosRed: '#ff3b30',
        iosOrange: '#ff9500',
      },
      padding: {
        safe: 'env(safe-area-inset-bottom)',
      },
    },
  },
  plugins: [],
}
