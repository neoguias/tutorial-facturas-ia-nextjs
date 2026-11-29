'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { COMPANY } from '@/lib/company'

const links = [
  { href: '/', label: 'Facturas' },
  { href: '/facturas/subir', label: 'Subir factura' },
]

/** El menú con la sección actual marcada. La ruta solo se conoce al recibir la petición. */
export function Nav() {
  return <NavLinks pathname={usePathname()} />
}

/** El mismo menú sin marcar, para mostrarlo mientras llega la ruta. */
export function NavLinks({ pathname }: { pathname?: string }) {
  return (
    <nav className="mx-auto flex max-w-7xl items-center gap-6 px-4 py-3">
      <span className="font-semibold text-amber-800">{COMPANY.name}</span>
      {links.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          className={`text-sm hover:text-amber-800 ${pathname === link.href ? 'font-semibold text-amber-800' : ''}`}
        >
          {link.label}
        </Link>
      ))}
    </nav>
  )
}
