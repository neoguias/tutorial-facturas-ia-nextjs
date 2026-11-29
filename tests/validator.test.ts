import { describe, expect, it } from 'vitest'
import { checkInvoice } from '@/lib/validator'
import { printerFields } from './fixtures'

const TODAY = '2026-11-29'

describe('las comprobaciones', () => {
  it('no encuentran nada en una factura que cuadra', () => {
    expect(checkInvoice(printerFields(), TODAY)).toEqual({})
  })

  it('dicen qué carácter de control debería tener un NIF', () => {
    expect(checkInvoice(printerFields({ issuerTaxId: 'B-00682154' }), TODAY)).toEqual({
      issuerTaxId: 'El carácter de control no cuadra: con estos números debería ser «3».',
    })
  })

  it('exigen que la factura vaya a nombre de la empresa', () => {
    expect(checkInvoice(printerFields({ customerTaxId: '12345678Z' }), TODAY).customerTaxId).toBe('La factura no va a nombre de Café Lontra S.L. (B00418723).')
  })

  it('comprueban que cada línea sea la cantidad por el precio', () => {
    const lines = printerFields().lines.map((line, index) => (index === 2 ? { ...line, amount: '86,00' } : line))

    expect(checkInvoice(printerFields({ lines, taxBase: '261,00', vatAmount: '54,81', total: '315,81' }), TODAY)).toEqual({
      'lines.2.amount': '1.000 × 0,068 € son 68,00 €, no 86,00 €.',
    })
  })

  it('comprueban que las líneas sumen la base', () => {
    expect(checkInvoice(printerFields({ taxBase: '234,00', vatAmount: '49,14', total: '283,14' }), TODAY)).toEqual({
      taxBase: 'Las líneas suman 243,00 €, no 234,00 €.',
    })
  })

  it('aceptan solo los tipos de IVA españoles y comprueban la cuota', () => {
    expect(checkInvoice(printerFields({ vatRate: '7' }), TODAY).vatRate).toBe('El IVA tiene que ser del 21 %, del 10 % o del 4 %.')
    expect(checkInvoice(printerFields({ vatAmount: '24,30' }), TODAY)).toEqual({
      vatAmount: 'El 21 % de 243,00 € son 51,03 €, no 24,30 €.',
      total: 'Base imponible más IVA son 267,30 €, no 294,03 €.',
    })
    expect(checkInvoice(printerFields({ vatAmount: '51,04', total: '294,04' }), TODAY)).toEqual({})
  })

  it('comprueban que la base más el IVA sea el total', () => {
    expect(checkInvoice(printerFields({ total: '249,03' }), TODAY)).toEqual({ total: 'Base imponible más IVA son 294,03 €, no 249,03 €.' })
  })

  it('rechazan fechas que no existen o que aún no han llegado', () => {
    expect(checkInvoice(printerFields({ issueDate: '2026-11-31' }), TODAY)).toEqual({ issueDate: 'No es una fecha válida.' })
    expect(checkInvoice(printerFields({ issueDate: '2026-12-01' }), TODAY)).toEqual({ issueDate: 'Es posterior a hoy.' })
    expect(checkInvoice(printerFields({ operationDate: '2027-01-03' }), TODAY)).toEqual({ operationDate: 'Es posterior a hoy.' })
  })

  it('dicen qué falta, campo por campo', () => {
    const issues = checkInvoice(printerFields({ number: '', issuerAddress: ' ', lines: [], taxBase: '', vatAmount: '0', total: '0' }), TODAY)

    expect(issues.number).toBe('Falta el número de factura.')
    expect(issues.issuerAddress).toBe('Falta el domicilio del emisor.')
    expect(issues.lines).toBe('La factura no tiene líneas.')
    expect(issues.taxBase).toBe('Falta la base imponible.')
  })
})
