/*
 * Importes y cantidades como los escribe una persona en España, con coma decimal y punto de
 * miles, y como los guarda la base de datos, en céntimos.
 */

/** «1.234,56», «1234,56» y «1234.56» son el mismo número. Devuelve null si no es un número. */
export function parseAmount(value: string): number | null {
  let text = value.replace(/[\s€]/g, '')

  if (text.includes(',')) {
    text = text.replace(/\./g, '').replace(',', '.')
  } else if (/^-?\d{1,3}(\.\d{3})+$/.test(text)) {
    text = text.replace(/\./g, '')
  }

  return /^-?\d+(\.\d+)?$/.test(text) ? Number(text) : null
}

export function toCents(value: string): number | null {
  const number = parseAmount(value)

  return number === null ? null : Math.round(number * 100)
}

/** Un número para un campo del formulario: «0,068», «40» o, con dos decimales, «130,00». */
export function forInput(value: number | null, decimals = 0): string {
  if (value === null) {
    return ''
  }

  return new Intl.NumberFormat('es-ES', { minimumFractionDigits: decimals, maximumFractionDigits: 4, useGrouping: false }).format(value)
}

/** Un importe en céntimos para leerlo: «1.234,56 €». */
export function euros(cents: number): string {
  return new Intl.NumberFormat('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' }).format(cents / 100) + ' €'
}

/** Una cantidad para leerla: «1.000» o «2,5». */
export function quantityLabel(value: number): string {
  return new Intl.NumberFormat('es-ES', { maximumFractionDigits: 3, useGrouping: 'always' }).format(value)
}
