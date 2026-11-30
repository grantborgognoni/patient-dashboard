import { Link, Outlet } from '@tanstack/react-router'
import { MenuIcon, PlusIcon } from 'lucide-react'
import { useState } from 'react'

import { Button, buttonVariants } from '@/components/ui/button'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'

import { SidebarNav } from './sidebar-nav'
import { ThemeToggle } from './theme-toggle'

const headerLinkClass =
  'rounded-md px-2.5 py-1.5 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 data-[status=active]:font-semibold data-[status=active]:text-foreground'

/** Header, sidebar and main content. Below the `lg` breakpoint the sidebar is a drawer. */
export function AppShell() {
  const [drawerOpen, setDrawerOpen] = useState(false)

  return (
    <div className="flex min-h-svh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-card focus:px-3 focus:py-2 focus:text-sm"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-30 border-b bg-card">
        <div className="flex h-14 items-center gap-2 px-3 sm:px-5">
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            aria-label="Open menu"
            onClick={() => setDrawerOpen(true)}
          >
            <MenuIcon />
          </Button>

          <Link to="/" className="mr-4 flex items-center gap-2 text-base font-bold tracking-tight">
            <span
              aria-hidden="true"
              className="grid size-6 place-items-center rounded-sm bg-primary text-xs font-bold text-primary-foreground"
            >
              +
            </span>
            Patient Dashboard
          </Link>

          <nav aria-label="Sections" className="hidden items-center gap-1 sm:flex">
            <Link to="/" className={headerLinkClass} activeOptions={{ exact: true }}>
              Dashboard
            </Link>
            <Link
              to="/patients"
              className={headerLinkClass}
              activeOptions={{ includeSearch: false }}
            >
              Patients
            </Link>
          </nav>

          <div className="ml-auto flex items-center gap-1.5">
            <ThemeToggle />
            <Link to="/patients/new" className={buttonVariants({ size: 'lg' })}>
              <PlusIcon aria-hidden="true" />
              Add patient
            </Link>
          </div>
        </div>
      </header>

      <div className="flex flex-1">
        <aside className="hidden w-56 shrink-0 border-r bg-card/50 p-3 lg:block">
          <div className="sticky top-[4.25rem]">
            <SidebarNav />
          </div>
        </aside>

        <main id="main" className="min-w-0 flex-1 px-3 py-5 sm:px-6 sm:py-7">
          <div className="mx-auto w-full max-w-6xl">
            <Outlet />
          </div>
        </main>
      </div>

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent side="left" className="w-64 p-3">
          <SheetHeader className="p-0 pb-2 pl-2.5">
            <SheetTitle>Menu</SheetTitle>
          </SheetHeader>
          <SidebarNav onNavigate={() => setDrawerOpen(false)} />
        </SheetContent>
      </Sheet>
    </div>
  )
}
