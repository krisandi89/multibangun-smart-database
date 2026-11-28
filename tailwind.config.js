/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  safelist: [
    'bg-slate-600',
    'bg-blue-600',
    'bg-emerald-600',
    'bg-purple-600',
    'bg-amber-600',
    'bg-green-600',
    'bg-orange-600',
    'bg-cyan-600',
    'bg-rose-600',
    'bg-indigo-600',
    'bg-pink-600',
    'bg-teal-600',
    'bg-gray-600',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
