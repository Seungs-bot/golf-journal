import { useId, type ComponentProps, type ReactNode } from 'react'
import { ClubPicture, type ClubType } from './ClubPicture'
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

interface HiddenLabelProps {
  /** Only read the label aloud, because a Table's headings show it. */
  labelHidden?: boolean
}

/** A labelled input, for use in a Card. */
export function Field({
  label,
  labelHidden,
  error,
  ...input
}: FieldProps &
  HiddenLabelProps &
  Omit<ComponentProps<'input'>, 'className' | 'id'>) {
  return (
    <LabelledField label={label} labelHidden={labelHidden} error={error}>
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

/** Keys that stay selected, to choose any number of clubs. For use in a Card. */
export function ClubSetField<Name extends string>({
  label,
  clubs,
  chosen,
  onToggle,
  error,
}: FieldProps & {
  /** All there are to choose from. */
  clubs: { name: Name; type: ClubType }[]
  chosen: Name[]
  onToggle: (name: Name) => void
}) {
  const id = useId()
  return (
    <div className="field" role="group" aria-labelledby={id}>
      <p id={id}>{label}</p>
      {/* Above the keys, as the last ones can be below the edge of the screen. */}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div className="club-set">
        {clubs.map(({ name, type }) => (
          <button
            type="button"
            key={name}
            className={`key key-club ${name.length > 3 ? 'long-name' : ''}`}
            aria-pressed={chosen.includes(name)}
            onClick={() => onToggle(name)}
          >
            <ClubPicture type={type} />
            <span>{name}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

function LabelledField({
  label,
  labelHidden,
  error,
  children,
}: FieldProps &
  HiddenLabelProps & {
  children: (
    attributes: Pick<
      ComponentProps<'input'>,
      'id' | 'aria-label' | 'aria-invalid' | 'aria-describedby'
    >,
  ) => ReactNode
}) {
  const id = useId()
  const errorId = error ? `${id}-error` : undefined
  return (
    <div className="field">
      {!labelHidden && <label htmlFor={id}>{label}</label>}
      {children({
        id,
        'aria-label': labelHidden ? label : undefined,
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
export function ErrorAlert({
  action,
  children,
}: {
  /** A Button that may fix it, or two. */
  action?: ReactNode
  children: string
}) {
  return (
    <div className="error-alert">
      <p role="alert" className="error">
        {children}
      </p>
      {action}
    </div>
  )
}
