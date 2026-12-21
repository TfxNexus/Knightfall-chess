import { useId, useState } from 'react'

export function MoveInput({ onSubmit, inputRef }) {
  const id = useId()
  const [value, setValue] = useState('')
  const [error, setError] = useState('')

  const submit = e => {
    e.preventDefault()
    const r = onSubmit(value)
    if (r.ok) { setValue(''); setError('') } else setError(r.message)
  }

  return (
    <form className="kf-moveinput" onSubmit={submit}>
      <label htmlFor={id}>Type a move</label>
      <div className="kf-row nowrap">
        <input
          id={id} ref={inputRef} type="text" value={value} placeholder="e4, Nf3, O-O, e7e8q"
          onChange={e => { setValue(e.target.value); setError('') }}
          autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck="false" enterKeyHint="go"
          aria-invalid={error ? 'true' : undefined} aria-describedby={error ? `${id}-err` : undefined}
        />
        <button type="submit" disabled={!value.trim()}>Move</button>
      </div>
      {error && <p className="kf-error" id={`${id}-err`} role="alert">{error}</p>}
    </form>
  )
}
