import { db } from '@/lib/db'
import { readDocument } from '@/lib/storage'

/** Sirve el documento de una factura para verlo en la revisión, sin descargarlo. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const invoice = await db.invoice.findUnique({ where: { id: Number((await params).id) } })
  if (!invoice) {
    return new Response('No existe esa factura.', { status: 404 })
  }

  const data = await readDocument(invoice.storedName)

  return new Response(new Uint8Array(data), {
    headers: {
      'Content-Type': invoice.mimeType,
      'Content-Disposition': `inline; filename="${encodeURIComponent(invoice.fileName)}"`,
    },
  })
}
