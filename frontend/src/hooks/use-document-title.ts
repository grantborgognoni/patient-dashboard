import { useEffect } from 'react'

const APP_NAME = 'Patient Dashboard'

/** Name the page in the browser tab, so a patient's tab can be found among others. */
export function useDocumentTitle(title: string | undefined) {
  useEffect(() => {
    document.title = title ? `${title} | ${APP_NAME}` : APP_NAME
    return () => {
      document.title = APP_NAME
    }
  }, [title])
}
