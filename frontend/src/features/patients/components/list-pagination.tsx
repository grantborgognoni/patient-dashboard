import { CaretLeftIcon, CaretRightIcon } from '@phosphor-icons/react'

import { Button } from '@/components/ui/button'

interface ListPaginationProps {
  page: number
  pages: number
  total: number
  pageSize: number
  onPageChange: (page: number) => void
}

export function ListPagination({
  page,
  pages,
  total,
  pageSize,
  onPageChange,
}: ListPaginationProps) {
  const first = (page - 1) * pageSize + 1
  const last = Math.min(page * pageSize, total)
  return (
    <nav aria-label="Pagination" className="flex min-h-9 items-center justify-between gap-3">
      <p className="tabular text-sm text-muted-foreground" aria-live="polite">
        {first} to {last} of {total.toLocaleString('en-US')}
      </p>
      {/* With one page there is nowhere to go, so the controls are left out. */}
      {pages > 1 && (
        <div className="flex items-center gap-2">
          <Button variant="outline" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
            <CaretLeftIcon aria-hidden="true" />
            Previous
          </Button>
          <span className="tabular px-1 text-sm text-muted-foreground max-sm:hidden">
            Page {page} of {pages}
          </span>
          <Button variant="outline" disabled={page >= pages} onClick={() => onPageChange(page + 1)}>
            Next
            <CaretRightIcon aria-hidden="true" />
          </Button>
        </div>
      )}
    </nav>
  )
}
