import Anthropic from '@anthropic-ai/sdk'
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod'
import { invoiceSchema, type ExtractedInvoice } from './schema'

/** Haiku basta para leer una factura de una página y es el modelo más barato de Claude. */
export const MODEL = process.env.INVOICES_MODEL ?? 'claude-haiku-5-5'

/** Precio en dólares por millón de tokens, de https://platform.claude.com/docs/en/about-claude/pricing */
export const PRICES: Record<string, { input: number; output: number }> = {
  'claude-haiku-5-5': { input: 0.1, output: 0.5 },
  'claude-sonnet-5-5': { input: 2, output: 10 },
}

/** Los formatos que Claude sabe leer: el PDF como documento y el resto como imagen. */
export const MEDIA_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'] as const

export type MediaType = (typeof MEDIA_TYPES)[number]

export type Extraction = {
  data: ExtractedInvoice
  model: string
  inputTokens: number
  outputTokens: number
  milliseconds: number
}

/** Claude no ha podido leer la factura. El mensaje se enseña tal cual a quien la subió. */
export class ExtractionFailed extends Error {}

const PROMPT = `Lees facturas españolas, en PDF o en foto, y devuelves sus datos para registrarlas en la contabilidad.

- Copia cada dato tal como aparece en la factura. No corrijas ni completes nada: si un NIF, un importe o una suma te parecen mal, devuélvelos igual, porque la aplicación los comprueba después.
- Si un dato no aparece o no se puede leer, devuelve null en lugar de suponerlo.
- El emisor es quien expide la factura y el cliente quien la recibe.
- Las fechas van en formato AAAA-MM-DD. En las facturas españolas el día va antes que el mes.
- Los importes y las cantidades van como números, con punto decimal y sin el símbolo del euro. En las facturas españolas el punto separa los miles y la coma los decimales.`

/** Lee una factura con Claude y devuelve sus datos con la forma de invoiceSchema. */
export async function extractInvoice(file: Buffer, mediaType: MediaType): Promise<Extraction> {
  const started = performance.now()

  try {
    const message = await new Anthropic().messages.parse({
      model: MODEL,
      max_tokens: 8000,
      system: PROMPT,
      messages: [
        {
          role: 'user',
          content: [document(file, mediaType), { type: 'text', text: 'Extrae los datos de esta factura.' }],
        },
      ],
      output_config: { effort: 'low', format: zodOutputFormat(invoiceSchema) },
    })

    if (message.stop_reason !== 'end_turn' || !message.parsed_output) {
      throw new ExtractionFailed(`Claude no ha terminado de leer la factura (${message.stop_reason}).`)
    }

    return {
      data: message.parsed_output,
      model: message.model,
      inputTokens: message.usage.input_tokens,
      outputTokens: message.usage.output_tokens,
      milliseconds: Math.round(performance.now() - started),
    }
  } catch (error) {
    if (error instanceof Anthropic.APIConnectionError) {
      throw new ExtractionFailed('No se ha podido conectar con Claude. Inténtalo de nuevo en un momento.')
    }
    if (error instanceof Anthropic.APIError) {
      throw new ExtractionFailed(`Claude ha respondido con un error ${error.status}. Inténtalo de nuevo en un momento.`)
    }

    throw error
  }
}

/** Un PDF va como documento y una foto como imagen, los dos en base64. */
function document(file: Buffer, mediaType: MediaType): Anthropic.DocumentBlockParam | Anthropic.ImageBlockParam {
  const data = file.toString('base64')

  if (mediaType === 'application/pdf') {
    return { type: 'document', source: { type: 'base64', media_type: mediaType, data } }
  }

  return { type: 'image', source: { type: 'base64', media_type: mediaType, data } }
}

/** Lo que costó leer una factura, en dólares. */
export function cost(model: string, inputTokens: number, outputTokens: number): number | null {
  const price = PRICES[model]

  return price ? (inputTokens * price.input + outputTokens * price.output) / 1_000_000 : null
}
