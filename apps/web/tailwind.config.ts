import type { Config } from 'tailwindcss';
const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        paper: '#F6F4EF', surface: '#FFFFFF', stoneLine: '#E3DFD6',
        pine: { DEFAULT: '#17332C', light: '#244A40', tint: '#EAF0EE' },
        copper: { DEFAULT: '#A8532E', tint: '#F9ECE6' },
        ink: { DEFAULT: '#181A1F', muted: '#5A6067' }
      },
      fontFamily: {
        serif: ['Georgia', '"Iowan Old Style"', '"Palatino Linotype"', '"Times New Roman"', 'serif'],
        sans: ['"Segoe UI"', '-apple-system', 'BlinkMacSystemFont', '"Helvetica Neue"', 'Arial', 'sans-serif'],
        mono: ['"SFMono-Regular"', 'Consolas', '"Liberation Mono"', 'Menlo', 'monospace']
      }
    }
  },
  plugins: []
};
export default config;
