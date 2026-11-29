import type { Invoice, InvoiceLine } from '@/app/generated/prisma/client'
import { forInput, parseAmount, toCents } from './amount'
import { today } from './company'
import { db } from './db'
import type { ExtractedInvoice } from './schema'
import { normalizeTaxId } from './tax-id'
import { checkInvoice, type InvoiceFields, type Issues } from './validator'

/** Los campos del formulario con lo que ha leído Claude. Los importes, con dos decimales. */
export function fieldsFromExtraction(data: ExtractedInvoice): InvoiceFields {
  return {
    number: data.number ?? '',
    issueDate: data.issueDate ?? '',
    operationDate: data.operationDate ?? '',
    issuerName: data.issuer.name ?? '',
    issuerTaxId: data.issuer.taxId ?? '',
    issuerAddress: data.issuer.address ?? '',
    customerName: data.customer.name ?? '',
    customerTaxId: data.customer.taxId ?? '',
    customerAddress: data.customer.address ?? '',
    lines: data.lines.map((line) => ({
      description: line.description,
      quantity: forInput(line.quantity),
      unitPrice: forInput(line.unitPrice, 2),
      amount: forInput(line.amount, 2),
    })),
    taxBase: forInput(data.taxBase, 2),
    vatRate: forInput(data.vatRate),
    vatAmount: forInput(data.vatAmount, 2),
    total: forInput(data.total, 2),
  }
}

/** Una factura por revisar se rellena con lo que leyó Claude, y una guardada con sus datos. */
export function fieldsFromInvoice(invoice: Invoice & { lines: InvoiceLine[] }): InvoiceFields {
  if (invoice.status === 'review') {
    return fieldsFromExtraction(invoice.extraction as ExtractedInvoice)
  }

  return {
    number: invoice.number ?? '',
    issueDate: invoice.issueDate ?? '',
    operationDate: invoice.operationDate ?? '',
    issuerName: invoice.issuerName ?? '',
    issuerTaxId: invoice.issuerTaxId ?? '',
    issuerAddress: invoice.issuerAddress ?? '',
    customerName: invoice.customerName ?? '',
    customerTaxId: invoice.customerTaxId ?? '',
    customerAddress: invoice.customerAddress ?? '',
    lines: invoice.lines.map((line) => ({
      description: line.description,
      quantity: forInput(line.quantity),
      unitPrice: forInput(line.unitPrice, 2),
      amount: forInput(line.amount / 100, 2),
    })),
    taxBase: forInput(invoice.taxBase! / 100, 2),
    vatRate: String(invoice.vatRate),
    vatAmount: forInput(invoice.vatAmount! / 100, 2),
    total: forInput(invoice.total! / 100, 2),
  }
}

/** Las comprobaciones de la factura más la única que necesita la base de datos: los duplicados. */
export async function checkForSaving(id: number, fields: InvoiceFields): Promise<Issues> {
  const issues = checkInvoice(fields, today())

  const duplicate = fields.number.trim() && await db.invoice.findFirst({
    where: { id: { not: id }, status: 'saved', issuerTaxId: normalizeTaxId(fields.issuerTaxId), number: fields.number.trim() },
  })

  if (duplicate && !issues.number) {
    issues.number = `La factura ${fields.number.trim()} de este emisor ya está guardada.`
  }

  return issues
}

/** Guarda los datos revisados, con los NIF normalizados y los importes en céntimos. */
export async function saveInvoice(invoice: Invoice, fields: InvoiceFields) {
  await db.$transaction([
    db.invoiceLine.deleteMany({ where: { invoiceId: invoice.id } }),
    db.invoice.update({
      where: { id: invoice.id },
      data: {
        status: 'saved',
        number: fields.number.trim(),
        issueDate: fields.issueDate,
        operationDate: fields.operationDate || null,
        issuerName: fields.issuerName.trim(),
        issuerTaxId: normalizeTaxId(fields.issuerTaxId),
        issuerAddress: fields.issuerAddress.trim(),
        customerName: fields.customerName.trim(),
        customerTaxId: normalizeTaxId(fields.customerTaxId),
        customerAddress: fields.customerAddress.trim(),
        taxBase: toCents(fields.taxBase),
        vatRate: parseAmount(fields.vatRate),
        vatAmount: toCents(fields.vatAmount),
        total: toCents(fields.total),
        corrections: corrections(invoice.extraction as ExtractedInvoice, fields),
        reviewedAt: new Date(),
        lines: {
          create: fields.lines.map((line, index) => ({
            position: index + 1,
            description: line.description.trim(),
            quantity: parseAmount(line.quantity)!,
            unitPrice: parseAmount(line.unitPrice)!,
            amount: toCents(line.amount)!,
          })),
        },
      },
    }),
  ])
}

/** Los campos que una persona ha cambiado respecto a lo que leyó Claude, como «lines.2.amount». */
export function corrections(extraction: ExtractedInvoice, fields: InvoiceFields): string[] {
  const read = flatten(fieldsFromExtraction(extraction))
  const reviewed = flatten(fields)

  return [...new Set([...Object.keys(read), ...Object.keys(reviewed)])].filter((field) => read[field] !== reviewed[field])
}

function flatten(fields: InvoiceFields): Record<string, string> {
  const { lines, ...rest } = fields

  return {
    ...rest,
    ...Object.fromEntries(lines.flatMap((line, index) => Object.entries(line).map(([key, value]) => [`lines.${index}.${key}`, value]))),
  }
}
