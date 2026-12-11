/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'

interface IReportToolbarControlsContext {
  target: HTMLElement | null
  setTarget: (target: HTMLElement | null) => void
}

const ReportToolbarControlsContext = createContext<IReportToolbarControlsContext>({ target: null, setTarget: () => {} })

/** Holds the place of the report toolbar where a custom report view shows its own controls */
export const ReportToolbarControlsProvider = ({ children }: { children: ReactNode }): React.JSX.Element => {
  const [target, setTarget] = useState<HTMLElement | null>(null)
  const value = useMemo(() => ({ target, setTarget }), [target])

  return <ReportToolbarControlsContext.Provider value={ value }>{children}</ReportToolbarControlsContext.Provider>
}

/** The report toolbar registers its place for the controls with this setter (a ref callback) */
export const useReportToolbarControlsTarget = (): ((target: HTMLElement | null) => void) =>
  useContext(ReportToolbarControlsContext).setTarget

/**
 * For a custom report view (getCustomReportView): returns a function that shows the given controls in the report
 * toolbar, left of the export, and returns what the view renders for them (nothing in its own content). The controls
 * stay part of the view: they keep its state and its contexts. Outside a report tab the function returns null.
 *
 * @example
 * const renderToolbarControls = useReportToolbarControls()
 * return <>{renderToolbarControls(<LanguageSelection />)}<MyReport /></>
 */
export const useReportToolbarControls = (): ((controls: ReactNode) => ReactNode) => {
  const { target } = useContext(ReportToolbarControlsContext)

  return useCallback((controls: ReactNode) => target === null ? null : createPortal(controls, target), [target])
}
