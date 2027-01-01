import { useId, type ComponentProps, type ReactNode } from 'react'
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

interface FieldProps {
  label: string
  /** What is wrong and how to fix it. */
  error?: string
}

/** A labelled input, for use in a Card. */
export function Field({
  label,
  error,
  ...input
}: FieldProps & Omit<ComponentProps<'input'>, 'className' | 'id'>) {
  return (
    <LabelledField label={label} error={error}>
      {(attributes) => <input {...input} {...attributes} />}
    </LabelledField>
  )
}

/** A labelled drop-down, for use in a Card. Its children are `<option>`s. */
export function SelectField({
  label,
  error,
  ...select
}: FieldProps & Omit<ComponentProps<'select'>, 'className' | 'id'>) {
  return (
    <LabelledField label={label} error={error}>
      {(attributes) => <select {...select} {...attributes} />}
    </LabelledField>
  )
}

function LabelledField({
  label,
  error,
  children,
}: FieldProps & {
  children: (
    attributes: Pick<
      ComponentProps<'input'>,
      'id' | 'aria-invalid' | 'aria-describedby'
    >,
  ) => ReactNode
}) {
  const id = useId()
  const errorId = error ? `${id}-error` : undefined
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children({
        id,
        'aria-invalid': Boolean(error),
        'aria-describedby': errorId,
      })}
      {error && (
        <p className="error" id={errorId}>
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
