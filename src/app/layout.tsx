// src/app/layout.tsx
import type { Metadata } from 'next'
import { DM_Serif_Display, DM_Mono, Outfit } from 'next/font/google'
import './globals.css'

const outfit = Outfit({ subsets: ['latin'], variable: '--font-sans' })
const dmSerif = DM_Serif_Display({
  subsets: ['latin'], weight: '400', variable: '--font-serif'
})
const dmMono = DM_Mono({
  subsets: ['latin'], weight: ['400', '500'], variable: '--font-mono'
})

export const metadata: Metadata = {
  title: 'NightGuard — Bruxism Sleep Monitor',
  description: 'ESP32-powered dental bruxism monitoring and analytics',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${outfit.variable} ${dmSerif.variable} ${dmMono.variable} font-sans`}>
        {children}
      </body>
    </html>
  )
}
