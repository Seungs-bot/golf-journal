import { ClubPicture, type ClubType } from './ClubPicture'
import './ui.css'

/** A key with a club's picture and name, that stays selected. */
export function ClubKey({
  name,
  type,
  selected,
  onClick,
}: {
  name: string
  type: ClubType
  selected: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      className={`key key-club ${name.length > 3 ? 'long-name' : ''}`}
      aria-pressed={selected}
      onClick={onClick}
    >
      <ClubPicture type={type} />
      <span>{name}</span>
    </button>
  )
}
