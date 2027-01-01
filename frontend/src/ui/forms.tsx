import { useId, type ComponentProps } from 'react'
import './ui.css'

/**
 * `main` is the one thing most people came to do, `plain` is for other choices,
 * and `quiet` sits directly on the course photo, such as Undo.
 */
export function Button({
  look = 'plain',
  ...props
}: Omit<ComponentProps<'button'>, 'className'> & {
  look?: 'main' | 'plain' | 'quiet'
}) {
  return <button type="button" {...props} className={`button button-${look}`} />
}

/** A labelled input for use in a Card. `error` says what is wrong and how to fix it. */
export function Field({
  label,
  error,
  ...input
}: Omit<ComponentProps<'input'>, 'className' | 'id'> & {
  label: string
  error?: string
}) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        {...input}
        id={id}
        aria-invalid={error !== undefined}
        aria-describedby={error && `${id}-error`}
      />
      {error && (
        <p className="error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  )
}

/** Something went wrong with the whole screen rather than one field. */
export function ErrorAlert({ children }: { children: string }) {
  return (
    <p role="alert" className="error error-alert">
      {children}
    </p>
  )
}
