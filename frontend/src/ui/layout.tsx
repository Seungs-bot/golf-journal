import type { ReactNode } from 'react'
import './ui.css'

/** An ordinary page: a header, then its content, over the course photo. */
export function Page({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
  return (
    <div className="screen">
      <header className="page-header">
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

export function Card({ children }: { children: ReactNode }) {
  return <div className="card">{children}</div>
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
