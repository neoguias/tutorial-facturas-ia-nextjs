import { describe, expect, it } from 'vitest'
import { euros, forInput, parseAmount, quantityLabel, toCents } from '@/lib/amount'

describe('los importes', () => {
  it('se leen con coma decimal o con punto', () => {
    expect(toCents('1.234,56')).toBe(123456)
    expect(toCents('1234,56')).toBe(123456)
    expect(toCents('1234.56 €')).toBe(123456)
    expect(toCents('294,03')).toBe(29403)
    expect(parseAmount('1.000')).toBe(1000)
    expect(parseAmount('0,068')).toBe(0.068)
    expect(parseAmount('12,3x')).toBeNull()
    expect(parseAmount('')).toBeNull()
  })

  it('se escriben para el formulario y para leerlos', () => {
    expect(forInput(130, 2)).toBe('130,00')
    expect(forInput(0.068, 2)).toBe('0,068')
    expect(forInput(1000)).toBe('1000')
    expect(forInput(null)).toBe('')
    expect(euros(123456)).toBe('1.234,56 €')
    expect(quantityLabel(1000)).toBe('1.000')
  })
})
