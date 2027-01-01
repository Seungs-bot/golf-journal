import { useState, type ReactNode } from 'react'
import { Button, ErrorAlert } from './forms'
import { Page } from './layout'

/** Asks before doing something that matters, does it, and says so if it did not work. */
export function ConfirmPage({
  title,
  action,
  disabled = false,
  onConfirm,
  onCancel,
  children,
}: {
  title: string
  /** What the main button says, such as "Delete for good". */
  action: string
  /** Something else has to be fixed first, which the page explains. */
  disabled?: boolean
  /** Does it and leaves this page. Returns or throws to say whether it worked. */
  onConfirm: () => Promise<boolean>
  onCancel: () => void
  /** What will happen, usually in a Card. */
  children: ReactNode
}) {
  const [working, setWorking] = useState(false)
  const [failed, setFailed] = useState(false)

  const confirm = async () => {
    setWorking(true)
    setFailed(false)
    const worked = await onConfirm().catch(() => false)
    setFailed(!worked)
    setWorking(false)
  }

  return (
    <Page title={title} onBack={onCancel}>
      {children}
      {failed && (
        <ErrorAlert>That did not work. Please try again.</ErrorAlert>
      )}
      <Button look="main" disabled={working || disabled} onClick={confirm}>
        {action}
      </Button>
      <Button onClick={onCancel}>Cancel</Button>
    </Page>
  )
}
