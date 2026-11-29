import { readFile, readdir } from 'node:fs/promises'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '@/lib/db'
import { checkForSaving, fieldsFromExtraction, fieldsFromInvoice, saveInvoice } from '@/lib/invoices'
import { printerFields, printerInvoice } from './fixtures'

const parse = vi.hoisted(() => vi.fn())
vi.mock('@anthropic-ai/sdk', async (importOriginal) => {
  const { default: Anthropic } = await importOriginal<typeof import('@anthropic-ai/sdk')>()

  return {
    default: Object.assign(class { messages = { parse } }, { APIError: Anthropic.APIError, APIConnectionError: Anthropic.APIConnectionError }),
  }
})

const { readInvoice } = await import('@/app/actions')

/** Una factura recién leída, esperando revisión. */
function readInvoiceRow() {
  return db.invoice.create({
    data: { fileName: 'imprenta-lumbre.pdf', storedName: 'x.pdf', mimeType: 'application/pdf', model: 'claude-haiku-5-5', inputTokens: 3741, outputTokens: 355, durationMs: 1900, extraction: printerInvoice() },
  })
}

async function sample(name: string, type: string) {
  const form = new FormData()
  form.set('document', new File([await readFile(`samples/${name}`)], name, { type }))

  return form
}

const storedFiles = () => readdir('storage/invoices').catch(() => [])

describe('las facturas', () => {
  beforeEach(async () => {
    parse.mockReset()
    await db.invoice.deleteMany()
  })

  it('pasan lo que leyó Claude al formulario con la coma española', () => {
    const fields = fieldsFromExtraction(printerInvoice())

    expect(fields.lines[2]).toEqual({ description: 'Flyers A5 temporada de castañas', quantity: '1000', unitPrice: '0,068', amount: '68,00' })
    expect(fields.total).toBe('294,03')
    expect(fields.operationDate).toBe('')
  })

  it('se guardan en céntimos, con sus líneas y los campos que se corrigieron', async () => {
    const invoice = await readInvoiceRow()

    await saveInvoice(invoice, printerFields({ issuerTaxId: 'b-00682153', issuerName: 'IMPRENTA LUMBRE S.L.' }))

    const saved = await db.invoice.findUniqueOrThrow({ where: { id: invoice.id }, include: { lines: true } })
    expect(saved.status).toBe('saved')
    expect(saved.issuerTaxId).toBe('B00682153')
    expect(saved.total).toBe(29403)
    expect(saved.lines.map((line) => line.amount)).toEqual([13000, 4500, 6800])
    expect(saved.corrections).toEqual(['issuerName', 'issuerTaxId'])
    expect(fieldsFromInvoice(saved).lines[2].unitPrice).toBe('0,068')
  })

  it('no se pueden guardar dos veces', async () => {
    await saveInvoice(await readInvoiceRow(), printerFields())
    const again = await readInvoiceRow()

    expect((await checkForSaving(again.id, printerFields())).number).toBe('La factura IL-2026/0412 de este emisor ya está guardada.')
  })

  it('se leen al subirlas y esperan revisión', async () => {
    parse.mockResolvedValue({ model: 'claude-haiku-5-5', stop_reason: 'end_turn', parsed_output: printerInvoice(), usage: { input_tokens: 3741, output_tokens: 355 } })

    await expect(readInvoice({}, await sample('imprenta-lumbre.pdf', 'application/pdf'))).rejects.toThrow('NEXT_REDIRECT')

    const invoice = await db.invoice.findFirstOrThrow()
    expect(invoice.status).toBe('review')
    expect(invoice.inputTokens).toBe(3741)
    expect(await storedFiles()).toContain(invoice.storedName)
  })

  it('solo admiten PDF e imágenes', async () => {
    const form = new FormData()
    form.set('document', new File(['Total 100 €'], 'factura.txt', { type: 'text/plain' }))

    expect(await readInvoice({}, form)).toEqual({ error: 'La factura tiene que ser un PDF o una imagen JPG, PNG o WebP.' })
    expect(parse).not.toHaveBeenCalled()
  })

  it('no guardan nada si Claude falla', async () => {
    const { APIError } = (await import('@anthropic-ai/sdk')).default
    parse.mockRejectedValue(new APIError(500, undefined, 'Internal error', new Headers()))
    const before = await storedFiles()

    expect(await readInvoice({}, await sample('froitas-rosende.jpg', 'image/jpeg'))).toEqual({ error: 'Claude ha respondido con un error 500. Inténtalo de nuevo en un momento.' })
    expect(await db.invoice.count()).toBe(0)
    expect(await storedFiles()).toEqual(before)
  })
})
