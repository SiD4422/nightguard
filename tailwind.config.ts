import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        serif: ['DM Serif Display', 'serif'],
        mono: ['DM Mono', 'monospace'],
        sans: ['Outfit', 'sans-serif'],
      },
      colors: {
        bg: {
          DEFAULT: '#0b0f1a',
          surface: '#111827',
          surface2: '#1a2235',
          surface3: '#1f2d44',
        },
        brand: {
          teal: '#00d4b4',
          amber: '#f5a623',
          coral: '#ff6b6b',
          blue: '#4f8ef7',
          green: '#52c87a',
        },
      },
      borderColor: {
        subtle: 'rgba(255,255,255,0.07)',
        DEFAULT: 'rgba(255,255,255,0.13)',
      },
    },
  },
  plugins: [],
}
export default config
