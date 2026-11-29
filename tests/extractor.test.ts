import { beforeEach, describe, expect, it, vi } from 'vitest'
import { printerInvoice } from './fixtures'

// Claude no se llama en los tests: el cliente falso devuelve lo que le digamos y guarda lo
// que le llega. Las clases de error son las de verdad, para poder distinguirlas.
const parse = vi.hoisted(() => vi.fn())
vi.mock('@anthropic-ai/sdk', async (importOriginal) => {
  const { default: Anthropic } = await importOriginal<typeof import('@anthropic-ai/sdk')>()

  return {
    default: Object.assign(class { messages = { parse } }, { APIError: Anthropic.APIError, APIConnectionError: Anthropic.APIConnectionError }),
  }
})

const { ExtractionFailed, extractInvoice } = await import('@/lib/extractor')

/** La respuesta de la API con los datos ya validados contra el esquema. */
function reply(changes = {}) {
  return {
    model: 'claude-haiku-5-5',
    stop_reason: 'end_turn',
    parsed_output: printerInvoice(),
    usage: { input_tokens: 3741, output_tokens: 355 },
    ...changes,
  }
}

describe('el lector de facturas', () => {
  beforeEach(() => {
    parse.mockReset()
  })

  it('manda el PDF como documento, con el esquema, y devuelve lo que ha leído', async () => {
    parse.mockResolvedValue(reply())

    const extraction = await extractInvoice(Buffer.from('%PDF-1.7'), 'application/pdf')

    const request = parse.mock.calls[0][0]
    expect(request.model).toBe('claude-haiku-5-5')
    expect(request.messages[0].content[0]).toMatchObject({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: 'JVBERi0xLjc=' } })
    expect(request.output_config.effort).toBe('low')
    expect(request.output_config.format.type).toBe('json_schema')
    expect(extraction.data.total).toBe(294.03)
    expect(extraction.inputTokens).toBe(3741)
  })

  it('manda una foto como imagen', async () => {
    parse.mockResolvedValue(reply())

    await extractInvoice(Buffer.from('jpeg'), 'image/jpeg')

    expect(parse.mock.calls[0][0].messages[0].content[0]).toMatchObject({ type: 'image', source: { media_type: 'image/jpeg' } })
  })

  it('no da por buena una respuesta cortada', async () => {
    parse.mockResolvedValue(reply({ stop_reason: 'max_tokens', parsed_output: null }))

    await expect(extractInvoice(Buffer.from('%PDF'), 'application/pdf')).rejects.toThrow(new ExtractionFailed('Claude no ha terminado de leer la factura (max_tokens).'))
  })

  it('convierte los errores de la API en un mensaje para quien subió la factura', async () => {
    const { APIError } = (await import('@anthropic-ai/sdk')).default
    parse.mockImplementation(async () => {
      throw new APIError(529, undefined, 'Overloaded', new Headers())
    })

    await expect(extractInvoice(Buffer.from('%PDF'), 'application/pdf')).rejects.toThrow('Claude ha respondido con un error 529. Inténtalo de nuevo en un momento.')
  })
})
