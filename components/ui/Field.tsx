'use client'

interface Props {
  label: string
  id: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  multiline?: boolean
  rows?: number
  type?: string
  maxLength?: number
}

export default function Field({ label, id, value, onChange, placeholder, multiline, rows = 3, type = 'text', maxLength }: Props) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="font-nunito text-sm text-ink/70">{label}</label>
      {multiline ? (
        <textarea
          id={id}
          rows={rows}
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          className="input-field resize-none"
        />
      ) : (
        <input
          id={id}
          type={type}
          maxLength={maxLength}
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          className="input-field"
        />
      )}
    </div>
  )
}
