import type { Metadata } from 'next'
import Link from 'next/link'
import { connection } from 'next/server'
import { Suspense } from 'react'
import { euros } from '@/lib/amount'
import { db } from '@/lib/db'

export const metadata: Metadata = { title: 'Facturas' }

type SearchParams = Promise<{ guardada?: string; descartada?: string }>

/**
 * Las facturas recibidas: primero las que esperan revisión y después las guardadas, de la más
 * reciente a la más antigua.
 */
export default function InvoicesPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-2xl font-semibold">Facturas recibidas</h1>
        <Link href="/facturas/subir" className="rounded bg-amber-800 px-3 py-2 text-sm font-medium text-white hover:bg-amber-900">Subir factura</Link>
      </div>

      <Suspense fallback={<p className="text-stone-500">Cargando facturas…</p>}>
        <Invoices searchParams={searchParams} />
      </Suspense>
    </div>
  )
}

async function Invoices({ searchParams }: { searchParams: SearchParams }) {
  // SQLite responde al momento y Next.js daría la lista por estática, así que se lee en cada petición.
  await connection()

  const { guardada, descartada } = await searchParams
  const invoices = await db.invoice.findMany({ orderBy: [{ status: 'asc' }, { issueDate: 'desc' }, { id: 'desc' }] })
  const saved = invoices.filter((invoice) => invoice.status === 'saved')
  const justSaved = saved.find((invoice) => invoice.id === Number(guardada))

  return (
    <>
      {justSaved && <Notice>Factura {justSaved.number} de {justSaved.issuerName} guardada.</Notice>}
      {descartada && <Notice>Factura descartada.</Notice>}

      <p className="mb-4 text-sm text-stone-500">
        {saved.length} guardadas por un total de {euros(saved.reduce((sum, invoice) => sum + invoice.total!, 0))}.
      </p>

      <div className="overflow-x-auto rounded-lg border border-stone-200 bg-white">
        <table className="w-full text-sm">
          <thead className="border-b border-stone-200 bg-stone-50 text-left text-stone-600">
            <tr>
              <th className="px-4 py-3 font-medium">Factura</th>
              <th className="hidden px-4 py-3 font-medium md:table-cell">Fecha</th>
              <th className="hidden px-4 py-3 text-right font-medium lg:table-cell">Base</th>
              <th className="hidden px-4 py-3 text-right font-medium lg:table-cell">IVA</th>
              <th className="px-4 py-3 text-right font-medium">Total</th>
              <th className="hidden px-4 py-3 font-medium md:table-cell">Estado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {invoices.map((invoice) => {
              const corrections = (invoice.corrections as string[] | null)?.length ?? 0

              return (
                <tr key={invoice.id} className="hover:bg-stone-50">
                  <td className="px-4 py-3">
                    <Link href={`/facturas/${invoice.id}`} className="font-medium hover:underline">
                      {invoice.status === 'review' ? invoice.fileName : invoice.issuerName}
                    </Link>
                    <div className="text-stone-500">{invoice.status === 'review' ? 'Leída, falta revisarla' : `${invoice.number} · ${invoice.issuerTaxId}`}</div>
                  </td>
                  <td className="hidden px-4 py-3 md:table-cell">{invoice.issueDate ? invoice.issueDate.split('-').reverse().join('/') : '—'}</td>
                  <td className="hidden px-4 py-3 text-right lg:table-cell">{invoice.taxBase !== null ? euros(invoice.taxBase) : '—'}</td>
                  <td className="hidden px-4 py-3 text-right lg:table-cell">
                    {invoice.vatAmount !== null ? <>{euros(invoice.vatAmount)} <span className="text-xs text-stone-500">({invoice.vatRate} %)</span></> : '—'}
                  </td>
                  <td className="px-4 py-3 text-right font-medium">{invoice.total !== null ? euros(invoice.total) : '—'}</td>
                  <td className="hidden px-4 py-3 md:table-cell">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${invoice.status === 'review' ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-800'}`}>
                      {invoice.status === 'review' ? 'Por revisar' : 'Guardada'}
                    </span>
                    {corrections > 0 && <div className="mt-1 text-xs text-stone-500">{corrections === 1 ? '1 dato corregido' : `${corrections} datos corregidos`}</div>}
                  </td>
                </tr>
              )
            })}
            {invoices.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-stone-500">Todavía no has subido ninguna factura.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}

function Notice({ children }: { children: React.ReactNode }) {
  return <p className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{children}</p>
}
