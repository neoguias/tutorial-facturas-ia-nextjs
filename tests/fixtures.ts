import type { ExtractedInvoice } from '@/lib/schema'
import type { InvoiceFields } from '@/lib/validator'

/** Lo que habría leído Claude de la factura de la imprenta de los ejemplos. */
export function printerInvoice(): ExtractedInvoice {
  return {
    issuer: { name: 'Imprenta Lumbre S.L.', taxId: 'B00682153', address: 'Rúa dos Tipógrafos 8, 36201 Vigo (Pontevedra)' },
    customer: { name: 'Café Lontra S.L.', taxId: 'B00418723', address: 'Rúa da Gaivota 14, 36202 Vigo (Pontevedra)' },
    number: 'IL-2026/0412',
    issueDate: '2026-11-03',
    operationDate: null,
    lines: [
      { description: 'Cartas de menú plastificadas A4', quantity: 40, unitPrice: 3.25, amount: 130 },
      { description: 'Tarjetas de visita 350 g, a dos caras', quantity: 500, unitPrice: 0.09, amount: 45 },
      { description: 'Flyers A5 temporada de castañas', quantity: 1000, unitPrice: 0.068, amount: 68 },
    ],
    taxBase: 243,
    vatRate: 21,
    vatAmount: 51.03,
    total: 294.03,
  }
}

/** La misma factura como la escribe el formulario de revisión. */
export function printerFields(changes: Partial<InvoiceFields> = {}): InvoiceFields {
  return {
    number: 'IL-2026/0412',
    issueDate: '2026-11-03',
    operationDate: '',
    issuerName: 'Imprenta Lumbre S.L.',
    issuerTaxId: 'B00682153',
    issuerAddress: 'Rúa dos Tipógrafos 8, 36201 Vigo (Pontevedra)',
    customerName: 'Café Lontra S.L.',
    customerTaxId: 'B00418723',
    customerAddress: 'Rúa da Gaivota 14, 36202 Vigo (Pontevedra)',
    lines: [
      { description: 'Cartas de menú plastificadas A4', quantity: '40', unitPrice: '3,25', amount: '130,00' },
      { description: 'Tarjetas de visita 350 g, a dos caras', quantity: '500', unitPrice: '0,09', amount: '45,00' },
      { description: 'Flyers A5 temporada de castañas', quantity: '1000', unitPrice: '0,068', amount: '68,00' },
    ],
    taxBase: '243,00',
    vatRate: '21',
    vatAmount: '51,03',
    total: '294,03',
    ...changes,
  }
}
