import { useQuery } from '@tanstack/react-query'
import { Link, useRouterState } from '@tanstack/react-router'
import { Fragment, type ReactElement } from 'react'

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import { patientQuery } from '@/features/patients/queries'

interface Crumb {
  label: string
  /** The link for a crumb that is not the current page. */
  link?: ReactElement
}

const PATIENT_PATH = /^\/patients\/([^/]+)(\/edit)?$/

/**
 * The header's navigation: where this page sits, with a link to each level
 * above it, starting from the dashboard.
 *
 * The trail is read from the path itself, not from the matched route, so it is
 * right from the first frame of a navigation. A patient's crumb shows their name
 * once the record has loaded. It reads the same cached query the page uses, so
 * it makes no request of its own.
 */
export function Breadcrumbs() {
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const [, patientId, isEdit] = PATIENT_PATH.exec(pathname) ?? []
  const isPatientPage = Boolean(patientId) && patientId !== 'new'
  const patient = useQuery({ ...patientQuery(patientId ?? ''), enabled: isPatientPage })

  const dashboard: Crumb = { label: 'Dashboard', link: <Link to="/" /> }
  const patients: Crumb = { label: 'Patients', link: <Link to="/patients" /> }

  let crumbs: Crumb[] = []
  if (pathname === '/') {
    crumbs = [{ label: 'Dashboard' }]
  } else if (pathname === '/patients') {
    crumbs = [dashboard, { label: 'Patients' }]
  } else if (pathname === '/patients/new') {
    crumbs = [dashboard, patients, { label: 'Add patient' }]
  } else if (isPatientPage && patientId) {
    const name = patient.data?.name ?? 'Patient'
    crumbs = isEdit
      ? [
          dashboard,
          patients,
          { label: name, link: <Link to="/patients/$patientId" params={{ patientId }} /> },
          { label: 'Edit' },
        ]
      : [dashboard, patients, { label: name }]
  } else {
    // An unknown address. The trail names it the way the page does, with home above it.
    crumbs = [dashboard, { label: 'Page not found' }]
  }

  return (
    <Breadcrumb className="min-w-0">
      <BreadcrumbList className="flex-nowrap">
        {crumbs.map((crumb, index) => (
          <Fragment key={crumb.label}>
            {index > 0 && <BreadcrumbSeparator className="max-sm:hidden" />}
            <BreadcrumbItem
              className={index < crumbs.length - 1 ? 'min-w-0 max-sm:hidden' : 'min-w-0'}
            >
              {crumb.link ? (
                <BreadcrumbLink render={crumb.link} className="truncate">
                  {crumb.label}
                </BreadcrumbLink>
              ) : (
                <BreadcrumbPage className="truncate font-semibold">{crumb.label}</BreadcrumbPage>
              )}
            </BreadcrumbItem>
          </Fragment>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  )
}
