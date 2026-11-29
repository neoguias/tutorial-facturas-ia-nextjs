import type { Metadata } from 'next'
import { UploadForm } from './upload-form'

export const metadata: Metadata = { title: 'Subir factura' }

export default function UploadPage() {
  return (
    <div className="mx-auto max-w-xl">
      <h1 className="text-2xl font-semibold">Subir factura</h1>
      <p className="mt-1 text-sm text-stone-500">Sube el PDF o una foto de la factura. Claude leerá sus datos y después los revisarás antes de guardarla.</p>
      <UploadForm />
    </div>
  )
}
