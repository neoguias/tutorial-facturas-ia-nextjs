'use client'

import { useRef, useState, useTransition } from 'react'
import { discardInvoice, saveReview } from '@/app/actions'
import { Field } from '@/components/field'
import { checkInvoice, type InvoiceFields, type InvoiceLineFields, type Issues } from '@/lib/validator'

type ReviewFormProps = {
  invoiceId: number
  saved: boolean
  initialFields: InvoiceFields
  initialIssues: Issues
  today: string
}

const EMPTY_LINE: InvoiceLineFields = { description: '', quantity: '1', unitPrice: '', amount: '' }

/**
 * El formulario de revisión. Las comprobaciones se ejecutan en el navegador con cada cambio, y
 * el servidor las repite al guardar y añade la de los duplicados, que necesita la base de datos.
 */
export function ReviewForm({ invoiceId, saved, initialFields, initialIssues, today }: ReviewFormProps) {
  const [fields, setFields] = useState(initialFields)
  const [serverIssues, setServerIssues] = useState(initialIssues)
  const [pending, startTransition] = useTransition()
  const discardDialog = useRef<HTMLDialogElement>(null)

  const issues = { ...checkInvoice(fields, today), ...serverIssues }
  const count = Object.keys(issues).length

  // Lo que dijo el servidor deja de valer en cuanto cambia algo. Se vuelve a preguntar al guardar.
  function update(changes: Partial<InvoiceFields>) {
    setFields((current) => ({ ...current, ...changes }))
    setServerIssues({})
  }

  function updateLine(index: number, changes: Partial<InvoiceLineFields>) {
    update({ lines: fields.lines.map((line, i) => (i === index ? { ...line, ...changes } : line)) })
  }

  function save(event: React.FormEvent) {
    event.preventDefault()
    startTransition(async () => {
      const result = await saveReview(invoiceId, fields)
      setServerIssues(result.issues)
    })
  }

  const field = (name: keyof Omit<InvoiceFields, 'lines'>, label: string, props: { type?: string; className?: string } = {}) => (
    <Field label={label} value={fields[name]} onChange={(value) => update({ [name]: value })} error={issues[name]} {...props} />
  )

  return (
    <form onSubmit={save} className="space-y-6">
      {count === 0 ? (
        <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          Los NIF son válidos y las cuentas cuadran. Compara los datos con el documento antes de guardar.
        </p>
      ) : (
        <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {count === 1 ? 'Hay un dato que no cuadra.' : `Hay ${count} datos que no cuadran.`} Compáralo con el documento y corrígelo, o descarta la factura si el error es suyo.
        </p>
      )}

      <fieldset className="grid gap-4 sm:grid-cols-3">
        {field('number', 'Número')}
        {field('issueDate', 'Fecha', { type: 'date' })}
        {field('operationDate', 'Fecha de la operación', { type: 'date' })}
      </fieldset>

      {(['issuer', 'customer'] as const).map((party) => (
        <fieldset key={party} className="grid gap-4 sm:grid-cols-3">
          <legend className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500">{party === 'issuer' ? 'Emisor' : 'Cliente'}</legend>
          {field(`${party}Name`, 'Nombre o razón social', { className: 'sm:col-span-2' })}
          {field(`${party}TaxId`, 'NIF')}
          {field(`${party}Address`, 'Domicilio', { className: 'sm:col-span-3' })}
        </fieldset>
      ))}

      <fieldset>
        <legend className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500">Líneas</legend>
        <div className="hidden grid-cols-[minmax(0,1fr)_5rem_6rem_7rem_1.5rem] gap-2 pb-1 text-sm text-stone-600 sm:grid">
          <span>Descripción</span>
          <span>Cantidad</span>
          <span>Precio</span>
          <span>Importe</span>
        </div>
        <div className="space-y-3 sm:space-y-2">
          {fields.lines.map((line, index) => (
            <div key={index} className="grid grid-cols-3 items-start gap-2 sm:grid-cols-[minmax(0,1fr)_5rem_6rem_7rem_1.5rem]">
              <Field label="Descripción" compact className="col-span-3 sm:col-span-1" value={line.description} onChange={(description) => updateLine(index, { description })} error={issues[`lines.${index}.description`]} />
              <Field label="Cantidad" compact value={line.quantity} onChange={(quantity) => updateLine(index, { quantity })} error={issues[`lines.${index}.quantity`]} />
              <Field label="Precio" compact value={line.unitPrice} onChange={(unitPrice) => updateLine(index, { unitPrice })} error={issues[`lines.${index}.unitPrice`]} />
              <Field label="Importe" compact value={line.amount} onChange={(amount) => updateLine(index, { amount })} error={issues[`lines.${index}.amount`]} />
              <button type="button" onClick={() => update({ lines: fields.lines.filter((_, i) => i !== index) })} aria-label="Quitar la línea" className="py-1.5 text-lg leading-none text-stone-400 hover:text-red-700">
                ×
              </button>
            </div>
          ))}
        </div>
        {issues.lines && <p className="mt-1 text-xs text-red-700">{issues.lines}</p>}
        <button type="button" onClick={() => update({ lines: [...fields.lines, EMPTY_LINE] })} className="mt-3 text-sm text-amber-800 hover:underline">
          Añadir línea
        </button>
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-4">
        <legend className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500">Totales</legend>
        {field('taxBase', 'Base imponible')}
        {field('vatRate', 'Tipo de IVA (%)')}
        {field('vatAmount', 'Cuota de IVA')}
        {field('total', 'Total')}
      </fieldset>

      <div className="flex items-center gap-3 border-t border-stone-200 pt-6">
        <button type="submit" disabled={count > 0 || pending} className="rounded bg-amber-800 px-4 py-2 text-sm font-medium text-white hover:bg-amber-900 disabled:cursor-not-allowed disabled:opacity-50">
          {pending ? 'Guardando…' : saved ? 'Guardar cambios' : 'Guardar factura'}
        </button>
        <button type="button" onClick={() => discardDialog.current?.showModal()} className="rounded border border-stone-300 px-4 py-2 text-sm hover:bg-stone-100">
          Descartar
        </button>
      </div>

      <dialog ref={discardDialog} className="m-auto max-w-sm rounded-lg p-0 shadow-xl backdrop:bg-black/40">
        <div className="space-y-2 p-5">
          <h2 className="font-semibold">¿Descartar esta factura?</h2>
          <p className="text-sm text-stone-600">Se borrarán el documento y los datos leídos. Si el error está en la propia factura, pide al proveedor que te mande una corregida.</p>
        </div>
        <div className="flex justify-end gap-2 border-t border-stone-200 px-5 py-3">
          <button type="button" onClick={() => discardDialog.current?.close()} className="rounded border border-stone-300 px-4 py-2 text-sm hover:bg-stone-50">
            Cancelar
          </button>
          <button type="button" onClick={() => startTransition(() => discardInvoice(invoiceId))} className="rounded bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-800">
            Descartar
          </button>
        </div>
      </dialog>
    </form>
  )
}
