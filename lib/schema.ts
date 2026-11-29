import { z } from 'zod'

/*
 * La forma de la respuesta de Claude. Todos los campos son obligatorios y los que pueden
 * faltar admiten null, que es lo que pide el modo estricto de las salidas estructuradas.
 */

const party = (description: string) =>
  z
    .object({
      name: z.string().nullable().describe('Nombre y apellidos o razón social del titular, no el nombre comercial.'),
      taxId: z.string().nullable().describe('NIF, NIE o CIF tal como aparece impreso.'),
      address: z.string().nullable().describe('Domicilio completo en una línea.'),
    })
    .describe(description)

export const invoiceSchema = z.object({
  issuer: party('Quien expide la factura.'),
  customer: party('Quien recibe la factura.'),
  number: z.string().nullable().describe('Número de factura, con su serie si la tiene.'),
  issueDate: z.string().nullable().describe('Fecha de expedición, AAAA-MM-DD.'),
  operationDate: z.string().nullable().describe('Fecha de la operación o de la entrega, AAAA-MM-DD, solo si la factura indica una distinta de la de expedición.'),
  lines: z.array(
    z.object({
      description: z.string(),
      quantity: z.number().nullable(),
      unitPrice: z.number().nullable().describe('Precio por unidad sin IVA.'),
      amount: z.number().nullable().describe('Importe de la línea sin IVA.'),
    }),
  ),
  taxBase: z.number().nullable().describe('Base imponible.'),
  vatRate: z.number().nullable().describe('Tipo de IVA en tanto por ciento, por ejemplo 21.'),
  vatAmount: z.number().nullable().describe('Cuota de IVA.'),
  total: z.number().nullable().describe('Total de la factura.'),
})

export type ExtractedInvoice = z.infer<typeof invoiceSchema>
