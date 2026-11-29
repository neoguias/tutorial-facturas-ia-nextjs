'use client'

import { useActionState, useState } from 'react'
import { readInvoice, type UploadState } from '@/app/actions'

export function UploadForm() {
  const [file, setFile] = useState<File | null>(null)

  // React vacía el formulario al terminar la acción, así que el nombre del archivo también se borra.
  const [state, action, pending] = useActionState(async (previous: UploadState, formData: FormData) => {
    const result = await readInvoice(previous, formData)
    setFile(null)

    return result
  }, {})

  return (
    <form action={action} className="mt-6 space-y-4">
      <label className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed border-stone-300 bg-white px-6 py-10 text-center hover:border-amber-700">
        <input
          type="file"
          name="document"
          accept="application/pdf,image/jpeg,image/png,image/webp"
          className="sr-only"
          onChange={(event) => setFile(event.target.files?.[0] ?? null)}
        />
        {file ? (
          <>
            <span className="font-medium">{file.name}</span>
            <span className="text-xs text-stone-500">{Math.round(file.size / 1024).toLocaleString('es-ES')} KB · pulsa para cambiarla</span>
          </>
        ) : (
          <>
            <span className="font-medium">Elige la factura</span>
            <span className="text-xs text-stone-500">PDF, JPG, PNG o WebP de hasta 8 MB</span>
          </>
        )}
      </label>
      {state.error && <p className="text-sm text-red-700">{state.error}</p>}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded bg-amber-800 px-4 py-2.5 text-sm font-medium text-white hover:bg-amber-900 disabled:opacity-50"
      >
        {pending ? 'Leyendo la factura…' : 'Leer la factura'}
      </button>
    </form>
  )
}
