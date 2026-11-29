import { euros, forInput, parseAmount, quantityLabel, toCents } from './amount'
import { COMPANY, VAT_RATES } from './company'
import { expectedControl, isValidTaxId, normalizeTaxId } from './tax-id'

/*
 * Las comprobaciones que no se dejan al modelo: los NIF, las fechas y las cuentas. Son
 * funciones puras, así que se ejecutan igual en el navegador, mientras alguien corrige un
 * campo, que en el servidor, antes de guardar.
 */

export type InvoiceLineFields = { description: string; quantity: string; unitPrice: string; amount: string }

/** Los campos del formulario de revisión, todos como texto, igual que los escribe una persona. */
export type InvoiceFields = {
  number: string
  issueDate: string
  operationDate: string
  issuerName: string
  issuerTaxId: string
  issuerAddress: string
  customerName: string
  customerTaxId: string
  customerAddress: string
  lines: InvoiceLineFields[]
  taxBase: string
  vatRate: string
  vatAmount: string
  total: string
}

/** Un mensaje por campo, con claves como «issuerTaxId» o «lines.2.amount». */
export type Issues = Record<string, string>

export function checkInvoice(invoice: InvoiceFields, today: string): Issues {
  const issues: Issues = {}
  const fail = (field: string, message: string) => {
    issues[field] ??= message
  }

  if (!invoice.number.trim()) fail('number', 'Falta el número de factura.')

  checkParty(invoice, 'issuer', 'del emisor', fail)
  checkParty(invoice, 'customer', 'del cliente', fail)

  if (isValidTaxId(invoice.customerTaxId) && normalizeTaxId(invoice.customerTaxId) !== COMPANY.taxId) {
    fail('customerTaxId', `La factura no va a nombre de ${COMPANY.name} (${COMPANY.taxId}).`)
  }

  if (!invoice.issueDate) fail('issueDate', 'Falta la fecha de la factura.')
  for (const field of ['issueDate', 'operationDate'] as const) {
    const problem = invoice[field] && checkDate(invoice[field], today)
    if (problem) fail(field, problem)
  }

  checkAmounts(invoice, fail)

  return issues
}

type Fail = (field: string, message: string) => void

function checkParty(invoice: InvoiceFields, party: 'issuer' | 'customer', whose: string, fail: Fail) {
  if (!invoice[`${party}Name`].trim()) fail(`${party}Name`, `Falta el nombre ${whose}.`)
  if (!invoice[`${party}Address`].trim()) fail(`${party}Address`, `Falta el domicilio ${whose}.`)

  const taxId = invoice[`${party}TaxId`]
  const control = expectedControl(taxId)

  if (!taxId.trim()) {
    fail(`${party}TaxId`, `Falta el NIF ${whose}.`)
  } else if (control === null) {
    fail(`${party}TaxId`, 'No tiene la forma de un NIF, un NIE ni un CIF español.')
  } else if (!isValidTaxId(taxId)) {
    fail(`${party}TaxId`, `El carácter de control no cuadra: con estos números debería ser «${control}».`)
  }
}

/** Devuelve el problema de una fecha AAAA-MM-DD, o null si es correcta. */
function checkDate(value: string, today: string): string | null {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  const date = match && new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))

  // El 31 de noviembre se convierte en el 1 de diciembre, así que no vuelve igual.
  if (!date || date.toISOString().slice(0, 10) !== value) return 'No es una fecha válida.'
  if (value > today) return 'Es posterior a hoy.'

  return null
}

function checkAmounts(invoice: InvoiceFields, fail: Fail) {
  if (invoice.lines.length === 0) fail('lines', 'La factura no tiene líneas.')

  // Si alguna línea no se puede leer, la suma queda en null y no se compara con la base.
  let sum: number | null = 0

  invoice.lines.forEach((line, index) => {
    const amount = checkLine(line, `lines.${index}`, fail)
    sum = amount === null || sum === null ? null : sum + amount
  })

  const cents = (field: 'taxBase' | 'vatAmount' | 'total', name: string) => {
    const value = toCents(invoice[field])
    if (value === null) fail(field, invoice[field].trim() ? 'No es un número.' : `Falta ${name}.`)

    return value
  }

  const base = cents('taxBase', 'la base imponible')
  const vat = cents('vatAmount', 'la cuota de IVA')
  const total = cents('total', 'el total')
  const rate = parseAmount(invoice.vatRate)

  if (sum !== null && base !== null && sum !== base) {
    fail('taxBase', `Las líneas suman ${euros(sum)}, no ${euros(base)}.`)
  }

  if (rate === null) {
    fail('vatRate', 'Falta el tipo de IVA.')
  } else if (!VAT_RATES.includes(rate)) {
    fail('vatRate', `El IVA tiene que ser ${new Intl.ListFormat('es', { type: 'disjunction' }).format(VAT_RATES.map((r) => `del ${r} %`))}.`)
  } else if (base !== null && vat !== null) {
    // Un céntimo de margen: hay programas que redondean el IVA de cada línea y luego lo suman.
    const expected = Math.round((base * rate) / 100)
    if (Math.abs(expected - vat) > 1) fail('vatAmount', `El ${rate} % de ${euros(base)} son ${euros(expected)}, no ${euros(vat)}.`)
  }

  if (base !== null && vat !== null && total !== null && base + vat !== total) {
    fail('total', `Base imponible más IVA son ${euros(base + vat)}, no ${euros(total)}.`)
  }
}

/** Comprueba una línea y devuelve su importe en céntimos, o null si no se puede leer. */
function checkLine(line: InvoiceLineFields, key: string, fail: Fail): number | null {
  if (!line.description.trim()) fail(`${key}.description`, 'Falta la descripción.')

  const quantity = parseAmount(line.quantity)
  const price = parseAmount(line.unitPrice)
  const amount = toCents(line.amount)

  if (quantity === null) fail(`${key}.quantity`, 'No es un número.')
  if (price === null) fail(`${key}.unitPrice`, 'No es un número.')
  if (amount === null) fail(`${key}.amount`, 'No es un número.')

  if (quantity !== null && price !== null && amount !== null) {
    const expected = Math.round(quantity * price * 100)
    if (Math.abs(expected - amount) > 1) {
      fail(`${key}.amount`, `${quantityLabel(quantity)} × ${forInput(price, 2)} € son ${euros(expected)}, no ${euros(amount)}.`)
    }
  }

  return amount
}
