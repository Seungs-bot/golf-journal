export type ClubType =
  | 'driver'
  | 'wood'
  | 'hybrid'
  | 'iron'
  | 'wedge'
  | 'putter'

const LINES = { stroke: '#56636a', strokeWidth: 1.4 }
const CARBON = { fill: 'url(#club-carbon)', stroke: '#aab4b8' }
const STEEL = { fill: 'url(#club-steel)', stroke: '#5f6c72', strokeWidth: 1.2 }

const PICTURES = {
  driver: (
    <>
      <path d="M60 0L46 27" stroke="#3a464b" strokeWidth="4" />
      <path
        d="M4 36C4 20 20 12 35 15C47 17 52 26 50 36C48 47 34 53 20 51C9 50 4 45 4 36Z"
        {...CARBON}
      />
      <path
        d="M7 38C8 30 18 27 28 28C38 29 45 32 46 37C43 45 32 49 21 48C12 47 7 44 7 38Z"
        fill="url(#club-steel)"
      />
      <path d="M14 35H40M13 39H41M16 43H36" {...LINES} />
    </>
  ),
  wood: (
    <>
      <path d="M60 0L45 32" stroke="#3a464b" strokeWidth="4" />
      <path
        d="M8 41C8 29 21 23 34 25C44 26 50 32 48 40C46 48 34 52 22 51C13 50 8 47 8 41Z"
        {...CARBON}
      />
      <path
        d="M11 43C12 37 20 35 29 36C38 36 43 38 44 42C41 47 32 50 23 49C15 48 11 47 11 43Z"
        fill="url(#club-steel)"
      />
      <path d="M17 41H39M17 45H36" {...LINES} />
    </>
  ),
  hybrid: (
    <>
      <path d="M60 0L45 33" stroke="#3a464b" strokeWidth="4" />
      <path
        d="M13 40C13 31 23 28 34 29C45 30 50 35 48 42C46 49 36 52 26 51C17 50 13 46 13 40Z"
        {...CARBON}
      />
      <path
        d="M14 37L44 39C46 45 42 50 33 50L22 50C15 49 13 44 14 37Z"
        fill="url(#club-steel)"
      />
      <path d="M19 42H41M20 46H38" {...LINES} />
    </>
  ),
  iron: (
    <>
      <path d="M61 0L49 33" stroke="#9aa6ab" strokeWidth="4" />
      <path
        d="M52 30L46 33L24 18C15 12 7 17 8 27L10 43C11 49 14 51 19 51L44 51C50 51 52 47 53 41L56 31Z"
        {...STEEL}
      />
      <path d="M14 30H35M14 35H41M15 40H44M16 45H44" {...LINES} />
    </>
  ),
  wedge: (
    <>
      <path d="M61 0L50 32" stroke="#9aa6ab" strokeWidth="4" />
      <path
        d="M53 29L47 32C38 24 30 12 19 11C8 10 3 20 5 31C7 44 13 52 24 52L42 52C50 52 53 47 54 40L57 30Z"
        {...STEEL}
      />
      <path d="M11 25H31M11 30H37M12 35H43M14 40H46M17 45H45" {...LINES} />
    </>
  ),
  putter: (
    <>
      <path d="M58 0L44 36" stroke="#9aa6ab" strokeWidth="4" />
      <path
        d="M6 35H50C53 35 54 37 54 39V47C54 50 52 51 50 51H8C4 51 3 49 3 46V39C3 36 4 35 6 35Z"
        {...STEEL}
      />
      <path d="M28 35V43" stroke="#c9201a" strokeWidth="3" />
      <path d="M8 47H49" {...LINES} />
    </>
  ),
} satisfies Record<ClubType, unknown>

export function ClubPicture({ type }: { type: ClubType }) {
  return (
    <svg viewBox="0 0 64 56" aria-hidden="true">
      {/* Every picture defines the same two gradients, so sharing their ids is harmless. */}
      <defs>
        <linearGradient id="club-steel" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f4f7f8" />
          <stop offset=".45" stopColor="#b4bfc4" />
          <stop offset=".7" stopColor="#dde4e7" />
          <stop offset="1" stopColor="#7d8a90" />
        </linearGradient>
        <linearGradient id="club-carbon" x1="0" y1="0" x2=".6" y2="1">
          <stop offset="0" stopColor="#6b7a80" />
          <stop offset=".35" stopColor="#2b3539" />
          <stop offset="1" stopColor="#0d1214" />
        </linearGradient>
      </defs>
      {PICTURES[type]}
    </svg>
  )
}
