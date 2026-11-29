/** La empresa que recibe las facturas. Una factura a nombre de otro no se puede guardar. */
export const COMPANY = { name: 'Café Lontra S.L.', taxId: 'B00418723' }

/** Los tipos de IVA vigentes: el general del artículo 90 de la Ley 37/1992 y los reducidos del 91. */
export const VAT_RATES = [21, 10, 4]

/** El día de hoy en Madrid, como AAAA-MM-DD, para que no dependa de la zona horaria del servidor. */
export function today(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date())
}
