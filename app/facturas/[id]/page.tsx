import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { connection } from 'next/server'
import { Suspense } from 'react'
import { quantityLabel } from '@/lib/amount'
import { today } from '@/lib/company'
import { db } from '@/lib/db'
import { cost } from '@/lib/extractor'
import { checkForSaving, fieldsFromInvoice } from '@/lib/invoices'
import { ReviewForm } from './review-form'

type Params = Promise<{ id: string }>

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const invoice = await db.invoice.findUnique({ where: { id: Number((await params).id) } })

  return { title: invoice?.number ? `Factura ${invoice.number}` : 'Revisar factura' }
}

/**
 * La revisión de una factura: el documento a un lado y, al otro, lo que ha leído Claude con
 * las comprobaciones que han fallado marcadas en rojo.
 */
export default function InvoicePage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<p className="text-stone-500">Cargando factura…</p>}>
      <Review params={params} />
    </Suspense>
  )
}

async function Review({ params }: { params: Params }) {
  await connection()

  const invoice = await db.invoice.findUnique({
    where: { id: Number((await params).id) },
    include: { lines: { orderBy: { position: 'asc' } } },
  })
  if (!invoice) notFound()

  const fields = fieldsFromInvoice(invoice)
  const price = cost(invoice.model, invoice.inputTokens, invoice.outputTokens)
  const document = `/facturas/${invoice.id}/documento`

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <section className="lg:sticky lg:top-6 lg:self-start">
        <Link href="/" className="text-sm text-stone-500 hover:text-amber-800">← Facturas</Link>
        <div className="mt-3 overflow-hidden rounded-lg border border-stone-200 bg-white">
          {invoice.mimeType.startsWith('image/') ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={document} alt={invoice.fileName} className="w-full" />
          ) : (
            <iframe src={`${document}#navpanes=0&view=FitH`} title={invoice.fileName} className="h-[80vh] w-full" />
          )}
        </div>
        <p className="mt-2 text-xs text-stone-500">
          Leída por {invoice.model} en {(invoice.durationMs / 1000).toLocaleString('es-ES', { maximumFractionDigits: 1 })} s,
          con {quantityLabel(invoice.inputTokens)} tokens de entrada y {quantityLabel(invoice.outputTokens)} de salida
          {price !== null && ` (${price.toLocaleString('es-ES', { minimumFractionDigits: 4, maximumFractionDigits: 4 })} $)`}.
        </p>
      </section>

      <div>
        <h1 className="text-2xl font-semibold">{invoice.status === 'review' ? 'Revisa la factura' : 'Factura guardada'}</h1>
        <p className="mb-6 text-sm text-stone-500">{invoice.fileName}</p>
        <ReviewForm
          invoiceId={invoice.id}
          saved={invoice.status === 'saved'}
          initialFields={fields}
          initialIssues={await checkForSaving(invoice.id, fields)}
          today={today()}
        />
      </div>
    </div>
  )
}
