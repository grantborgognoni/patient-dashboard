import { ListIcon, PlusIcon } from '@phosphor-icons/react'
import { Link, Outlet, useRouterState } from '@tanstack/react-router'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { buttonLinkClass } from '@/lib/button-link'

import { Breadcrumbs } from './breadcrumbs'
import { CommandPalette } from './command-palette'
import { SidebarNav } from './sidebar-nav'
import { ThemeToggle } from './theme-toggle'

/** The mark: four tiles arranged as a cross. The tiles are a dashboard, and their shape is the medical cross. */
function Logo() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-6 shrink-0 text-primary"
      fill="currentColor"
    >
      <rect x="8.5" y="1.5" width="7" height="7" rx="2" />
      <rect x="1.5" y="8.5" width="7" height="7" rx="2" opacity="0.7" />
      <rect x="15.5" y="8.5" width="7" height="7" rx="2" opacity="0.7" />
      <rect x="8.5" y="15.5" width="7" height="7" rx="2" opacity="0.45" />
    </svg>
  )
}

function Brand({ onClick }: { onClick?: () => void }) {
  return (
    <Link
      to="/"
      onClick={onClick}
      className="flex items-center gap-2.5 rounded-md text-base font-bold tracking-tight outline-none focus-visible:ring-2 focus-visible:ring-ring/80"
    >
      <Logo />
      Patient Dashboard
    </Link>
  )
}

/**
 * The frame around every page: a sidebar with the brand and the sections, a
 * header with the breadcrumb trail and the global actions, and the page itself.
 * Below the `lg` breakpoint the sidebar becomes a drawer.
 */
export function AppShell() {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  // A form page has its own primary button. A second one in the header would compete with it.
  const onFormPage = pathname === '/patients/new' || pathname.endsWith('/edit')

  return (
    <div className="flex min-h-svh">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-card focus:px-3 focus:py-2 focus:text-sm"
      >
        Skip to content
      </a>

      <aside className="sticky top-0 hidden h-svh w-60 shrink-0 flex-col border-r bg-card lg:flex">
        {/* The logo's center lines up with the icons in the list below. */}
        <div className="flex h-14 items-center pl-[1.1875rem]">
          <Brand />
        </div>
        <div className="flex-1 overflow-y-auto p-3">
          <SidebarNav />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background px-3 sm:px-6">
          <Button
            variant="ghost"
            size="icon"
            className="-ml-1.5 lg:hidden"
            aria-label="Open menu"
            onClick={() => setDrawerOpen(true)}
          >
            <ListIcon />
          </Button>

          <Breadcrumbs />

          <div className="ml-auto flex shrink-0 items-center gap-1.5">
            <CommandPalette />
            <ThemeToggle />
            {!onFormPage && (
              <Link to="/patients/new" className={buttonLinkClass()}>
                <PlusIcon weight="bold" aria-hidden="true" />
                <span className="max-sm:sr-only">Add patient</span>
              </Link>
            )}
          </div>
        </header>

        <main id="main" className="flex-1 px-3 py-6 sm:px-6 sm:py-7">
          {/* Left-aligned under the header, so the two share an edge at every width. */}
          <div className="w-full max-w-6xl">
            <Outlet />
          </div>
        </main>
      </div>

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent side="left" className="w-64 gap-0 p-0">
          <SheetHeader className="h-14 justify-center py-0 pl-[1.1875rem]">
            <SheetTitle className="sr-only">Menu</SheetTitle>
            <Brand onClick={() => setDrawerOpen(false)} />
          </SheetHeader>
          <div className="p-3">
            <SidebarNav onNavigate={() => setDrawerOpen(false)} />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}
