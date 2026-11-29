import { describe, expect, it } from 'vitest'
import { expectedControl, isValidTaxId, normalizeTaxId } from '@/lib/tax-id'

describe('los NIF', () => {
  it('comprueban la letra de un DNI', () => {
    expect(isValidTaxId('12345678Z')).toBe(true)
    expect(isValidTaxId('00456123-x')).toBe(true)
    expect(isValidTaxId('12345678A')).toBe(false)
    expect(expectedControl('12345678A')).toBe('Z')
  })

  it('comprueban la letra de un NIE', () => {
    expect(isValidTaxId('X1234567L')).toBe(true)
    expect(expectedControl('Y1234567L')).toBe('X')
  })

  it('comprueban el carácter de control de una sociedad', () => {
    expect(isValidTaxId('B00418723')).toBe(true)
    expect(normalizeTaxId('b-00.418.723')).toBe('B00418723')
    expect(isValidTaxId('B00793045')).toBe(false)
    expect(expectedControl('B00793045')).toBe('2')
    expect(isValidTaxId('P0000000J')).toBe(true)
    expect(isValidTaxId('P00000000')).toBe(false)
  })

  it('no reconocen nada más', () => {
    expect(expectedControl('ESB00418723X')).toBeNull()
    expect(expectedControl('1234')).toBeNull()
  })
})
