import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'

// Los documentos se guardan fuera de public, así que solo se pueden ver a través de su ruta.
const DIRECTORY = path.join(process.cwd(), 'storage', 'invoices')

const EXTENSIONS: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

/** Guarda el documento con un nombre aleatorio y devuelve ese nombre. */
export async function storeDocument(data: Buffer, mediaType: string): Promise<string> {
  const name = `${randomUUID()}.${EXTENSIONS[mediaType]}`

  await mkdir(DIRECTORY, { recursive: true })
  await writeFile(path.join(DIRECTORY, name), data)

  return name
}

export function readDocument(name: string): Promise<Buffer> {
  return readFile(path.join(DIRECTORY, path.basename(name)))
}

export function deleteDocument(name: string): Promise<void> {
  return rm(path.join(DIRECTORY, path.basename(name)), { force: true })
}
