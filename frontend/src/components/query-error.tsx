import { TriangleAlertIcon } from 'lucide-react'

import { ApiError, errorMessage } from '@/api/client'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'

interface QueryErrorProps {
  title: string
  error: unknown
  onRetry: () => void
}

/**
 * The failed state of a query. A failed load is never shown as an empty list:
 * "we couldn't load your patients" and "you have no patients" are different facts.
 */
export function QueryError({ title, error, onRetry }: QueryErrorProps) {
  const requestId = error instanceof ApiError ? error.requestId : null
  return (
    <Alert variant="destructive">
      <TriangleAlertIcon />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>
        <p>{errorMessage(error)}</p>
        {requestId && <p className="tabular text-xs opacity-80">Reference: {requestId}</p>}
        <Button variant="outline" size="sm" className="mt-2 w-fit" onClick={onRetry}>
          Try again
        </Button>
      </AlertDescription>
    </Alert>
  )
}
