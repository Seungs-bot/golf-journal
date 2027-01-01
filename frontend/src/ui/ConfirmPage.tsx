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
  /**
   * Does it and leaves this page. Returns whether it worked, or throws if no answer came.
   * It can be tried again after either.
   */
  onConfirm: () => Promise<boolean>
  onCancel: () => void
  /** What will happen, usually in a Card. */
  children: ReactNode
}) {
  const [working, setWorking] = useState(false)
  const [failure, setFailure] = useState<string>()

  const confirm = async () => {
    setWorking(true)
    setFailure(undefined)
    try {
      if (!(await onConfirm())) {
        setFailure('That did not work. Please try again.')
      }
    } catch {
      setFailure(
        'The connection failed, so it may or may not have worked. Please try again.',
      )
    }
    setWorking(false)
  }

  return (
    // Once it is on its way, leaving would not stop it.
    <Page title={title} onBack={working ? undefined : onCancel}>
      {children}
      {failure && <ErrorAlert>{failure}</ErrorAlert>}
      <Button look="main" disabled={working || disabled} onClick={confirm}>
        {action}
      </Button>
      <Button disabled={working} onClick={onCancel}>
        Cancel
      </Button>
    </Page>
  )
}
