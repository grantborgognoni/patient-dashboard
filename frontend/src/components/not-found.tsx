import { Link } from '@tanstack/react-router'

import { buttonLinkClass } from '@/lib/button-link'

interface NotFoundProps {
  title?: string
  message?: string
}

export function NotFound({
  title = 'Page not found',
  message = "This address doesn't match a page. The link may be out of date.",
}: NotFoundProps) {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <p className="tabular text-sm font-semibold text-muted-foreground">404</p>
      <h1 className="mt-1 text-2xl font-bold tracking-tight">{title}</h1>
      <p className="mt-2 text-balance text-muted-foreground">{message}</p>
      <div className="mt-6 flex justify-center gap-2">
        <Link to="/patients" className={buttonLinkClass()}>
          View all patients
        </Link>
        <Link to="/" className={buttonLinkClass({ variant: 'outline' })}>
          Go to the dashboard
        </Link>
      </div>
    </div>
  )
}
