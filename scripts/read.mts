/*
 * Lee una factura desde la consola, sin pasar por la aplicación, y enseña lo que devuelve Claude
 * y lo que ha costado. Uso: npm run read samples/limpezas-ria.pdf
 */
import { readFile } from 'node:fs/promises'
import { cost, extractInvoice, type MediaType } from '../lib/extractor'

const file = process.argv[2]
const mediaType: MediaType = file.endsWith('.pdf') ? 'application/pdf' : file.endsWith('.png') ? 'image/png' : file.endsWith('.webp') ? 'image/webp' : 'image/jpeg'

const extraction = await extractInvoice(await readFile(file), mediaType)

console.log(extraction.data)
console.log(`${extraction.inputTokens} tokens de entrada, ${extraction.outputTokens} de salida, ${extraction.milliseconds} ms, ${cost(extraction.model, extraction.inputTokens, extraction.outputTokens)} $`)
