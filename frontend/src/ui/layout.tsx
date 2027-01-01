import { Children, useEffect, type ReactNode } from 'react'
import { Button } from './forms'
import './ui.css'

/** An ordinary page: a header, then its content, over the course photo. */
export function Page({
  title,
  onBack,
  children,
}: {
  title: string
  /** Shows a back button. Leave out on the home screen. */
  onBack?: () => void
  children: ReactNode
}) {
  // A new page starts at its top, however far down the last one was.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [title])
  return (
    <div className="screen">
      <header className="page-header">
        {onBack && (
          <Button look="quiet" aria-label="Back" onClick={onBack}>
            ‹
          </Button>
        )}
        <h1>{title}</h1>
      </header>
      <main className="page-body">{children}</main>
    </div>
  )
}

/** A first impression: the course photo in full, with the content at the bottom. */
export function WelcomeScreen({ children }: { children: ReactNode }) {
  return <main className="screen screen-welcome">{children}</main>
}

export function Card({
  title,
  children,
}: {
  title?: string
  children: ReactNode
}) {
  return (
    <section className="card">
      {title && <h2>{title}</h2>}
      {children}
    </section>
  )
}

/** Short details side by side, for use in a Card. Its children are TableRows. */
export function Table({
  columns,
  children,
}: {
  /** The first is the heading above the rows' names. */
  columns: string[]
  children: ReactNode
}) {
  return (
    <table className="table">
      <thead>
        <tr>
          {columns.map((column) => (
            <th key={column} scope="col">
              {column}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  )
}

/** Each child is one cell. It can be a Button, or a Field with `labelHidden`. */
export function TableRow({
  name,
  children,
}: {
  name: string
  children: ReactNode
}) {
  return (
    <tr>
      <th scope="row">{name}</th>
      {Children.map(children, (cell) => (
        <td>{cell}</td>
      ))}
    </tr>
  )
}

export function List({ children }: { children: ReactNode }) {
  return <ul className="list">{children}</ul>
}

export function ListItem({
  title,
  detail,
  photo,
  onClick,
}: {
  title: string
  detail?: string
  photo?: string
  onClick: () => void
}) {
  return (
    <li>
      <button type="button" className="list-item" onClick={onClick}>
        {photo && <img src={photo} alt="" />}
        <span>
          <strong>{title}</strong>
          {detail}
        </span>
      </button>
    </li>
  )
}
