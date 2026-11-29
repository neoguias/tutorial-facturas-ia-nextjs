/*
 * Los números de identificación fiscal españoles: el NIF de las personas, que es el DNI con
 * su letra, el NIE de los extranjeros y el de las sociedades y demás entidades, que se sigue
 * llamando CIF aunque oficialmente también es un NIF.
 */

const DNI_LETTERS = 'TRWAGMYFPDXBNJZSQVHLCKE'
const CONTROL_LETTERS = 'JABCDEFGHI'

/** Quita espacios, puntos y guiones, y pasa las letras a mayúsculas: «b-00.418.723» es «B00418723». */
export function normalizeTaxId(value: string): string {
  return value.replace(/[^0-9A-Za-z]/g, '').toUpperCase()
}

/** El carácter de control que corresponde a ese número, o null si no tiene la forma de ninguno. */
export function expectedControl(value: string): string | null {
  const id = normalizeTaxId(value)

  // DNI: ocho cifras y la letra que sale del resto de dividirlas entre 23.
  const dni = id.match(/^(\d{8})[A-Z]$/)
  if (dni) {
    return DNI_LETTERS[Number(dni[1]) % 23]
  }

  // NIE: la X, la Y y la Z valen 0, 1 y 2, y después se calcula como un DNI.
  const nie = id.match(/^([XYZ])(\d{7})[A-Z]$/)
  if (nie) {
    return DNI_LETTERS[Number('XYZ'.indexOf(nie[1]) + nie[2]) % 23]
  }

  // Entidades: la letra de la forma jurídica, siete cifras y un carácter de control.
  const entity = id.match(/^([ABCDEFGHJNPQRSUVW])(\d{7})([0-9A-J])$/)
  if (entity) {
    const digit = entityDigit(entity[2])

    if ('NPQRSW'.includes(entity[1])) return CONTROL_LETTERS[digit]
    if ('ABEH'.includes(entity[1])) return String(digit)

    return /\d/.test(entity[3]) ? String(digit) : CONTROL_LETTERS[digit]
  }

  return null
}

export function isValidTaxId(value: string): boolean {
  const control = expectedControl(value)

  return control !== null && normalizeTaxId(value).endsWith(control)
}

/**
 * Las cifras de las posiciones pares se suman tal cual, las impares se doblan sumando sus
 * dígitos, y el control es lo que falta hasta la siguiente decena.
 */
function entityDigit(digits: string): number {
  const sum = [...digits].reduce((total, digit, index) => {
    const value = Number(digit) * (index % 2 === 0 ? 2 : 1)

    return total + Math.floor(value / 10) + (value % 10)
  }, 0)

  return (10 - (sum % 10)) % 10
}
