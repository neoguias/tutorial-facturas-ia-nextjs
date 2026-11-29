type FieldProps = {
  label: string
  value: string
  onChange: (value: string) => void
  error?: string
  type?: string
  compact?: boolean
  className?: string
}

/** Una etiqueta, su campo y el mensaje de error debajo, con el borde rojo si lo hay. */
export function Field({ label, value, onChange, error, type = 'text', compact = false, className = '' }: FieldProps) {
  return (
    <label className={`block text-sm ${className}`}>
      <span className={`text-stone-600 ${compact ? 'sm:sr-only' : ''}`}>{label}</span>
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error ? true : undefined}
        className={`mt-1 w-full rounded border px-2 py-1.5 ${compact ? 'sm:mt-0' : ''} ${error ? 'border-red-400 bg-red-50' : 'border-stone-300 bg-white'}`}
      />
      {error && <span className="mt-1 block text-xs text-red-700">{error}</span>}
    </label>
  )
}
