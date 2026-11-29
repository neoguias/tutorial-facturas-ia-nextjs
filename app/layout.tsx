import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Nav, NavLinks } from '@/components/nav'
import { COMPANY } from '@/lib/company'
import './globals.css'

export const metadata: Metadata = {
  title: { template: `%s · ${COMPANY.name}`, default: COMPANY.name },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className="min-h-screen bg-stone-50 text-stone-800 antialiased">
        <header className="border-b border-stone-200 bg-white">
          <Suspense fallback={<NavLinks />}>
            <Nav />
          </Suspense>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-8">{children}</main>
      </body>
    </html>
  )
}
