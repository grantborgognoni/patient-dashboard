import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'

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
    <nav aria-label="Pagination" className="flex items-center justify-between gap-3">
      <p className="tabular text-sm text-muted-foreground" aria-live="polite">
        {first} to {last} of {total.toLocaleString('en-US')}
      </p>
      {/* With one page there is nowhere to go, so the controls are left out. */}
      {pages > 1 && (
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="lg"
            className="bg-card"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
          >
            <ChevronLeftIcon aria-hidden="true" />
            Previous
          </Button>
          <span className="tabular text-sm text-muted-foreground">
            Page {page} of {pages}
          </span>
          <Button
            variant="outline"
            size="lg"
            className="bg-card"
            disabled={page >= pages}
            onClick={() => onPageChange(page + 1)}
          >
            Next
            <ChevronRightIcon aria-hidden="true" />
          </Button>
        </div>
      )}
    </nav>
  )
}
