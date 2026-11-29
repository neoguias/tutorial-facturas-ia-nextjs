'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { db } from '@/lib/db'
import { ExtractionFailed, MEDIA_TYPES, extractInvoice, type MediaType } from '@/lib/extractor'
import { checkForSaving, saveInvoice } from '@/lib/invoices'
import { deleteDocument, storeDocument } from '@/lib/storage'
import type { InvoiceFields, Issues } from '@/lib/validator'

export type UploadState = { error?: string }

const documentSchema = z
  .file({ error: 'Elige la factura.' })
  .min(1, 'Elige la factura.')
  .max(8 * 1024 * 1024, 'La factura no puede pasar de 8 MB.')
  .mime([...MEDIA_TYPES], 'La factura tiene que ser un PDF o una imagen JPG, PNG o WebP.')

/** Guarda el documento, se lo pasa a Claude y lleva a la revisión con lo que ha leído. */
export async function readInvoice(_state: UploadState, formData: FormData): Promise<UploadState> {
  const parsed = documentSchema.safeParse(formData.get('document'))
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message }
  }

  const file = parsed.data
  const data = Buffer.from(await file.arrayBuffer())
  const storedName = await storeDocument(data, file.type)

  let invoiceId: number
  try {
    const extraction = await extractInvoice(data, file.type as MediaType)

    const invoice = await db.invoice.create({
      data: {
        fileName: file.name,
        storedName,
        mimeType: file.type,
        model: extraction.model,
        inputTokens: extraction.inputTokens,
        outputTokens: extraction.outputTokens,
        durationMs: extraction.milliseconds,
        extraction: extraction.data,
      },
    })
    invoiceId = invoice.id
  } catch (error) {
    await deleteDocument(storedName)
    if (error instanceof ExtractionFailed) {
      return { error: error.message }
    }
    throw error
  }

  redirect(`/facturas/${invoiceId}`)
}

/**
 * Vuelve a pasar las comprobaciones en el servidor, porque lo que llega del navegador no es de
 * fiar, y guarda la factura solo si todo cuadra.
 */
export async function saveReview(id: number, fields: InvoiceFields): Promise<{ issues: Issues }> {
  const invoice = await db.invoice.findUniqueOrThrow({ where: { id } })
  const issues = await checkForSaving(id, fields)

  if (Object.keys(issues).length > 0) {
    return { issues }
  }

  await saveInvoice(invoice, fields)

  redirect(`/?guardada=${id}`)
}

/** Borra la factura y su documento. */
export async function discardInvoice(id: number) {
  const invoice = await db.invoice.delete({ where: { id } })
  await deleteDocument(invoice.storedName)

  redirect('/?descartada=1')
}
