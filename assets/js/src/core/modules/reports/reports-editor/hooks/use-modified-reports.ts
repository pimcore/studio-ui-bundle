/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { useCallback, useState } from 'react'

export interface ModifiedReports {
  modifiedReports: string[]
  setReportModified: (id: string, isModified: boolean) => void
}

/**
 * The reports with unsaved changes. `setReportModified` is stable and keeps the same list when a report's state does
 * not change, so the report tabs can report their state without re-rendering the editor, the tree and the other tabs.
 */
export const useModifiedReports = (): ModifiedReports => {
  const [modifiedReports, setModifiedReports] = useState<string[]>([])

  const setReportModified = useCallback((id: string, isModified: boolean): void => {
    setModifiedReports((prev) => {
      if (prev.includes(id) === isModified) {
        return prev
      }

      return isModified ? [...prev, id] : prev.filter((item) => item !== id)
    })
  }, [])

  return { modifiedReports, setReportModified }
}
