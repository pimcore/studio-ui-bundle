/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { useMemo, useState } from 'react'
import { render, type RenderResult } from '@testing-library/react'
import { EditableCellContext } from '@Pimcore/components/grid/edit-mode/editable-cell-context'
import { type DefaultCellProps } from '@Pimcore/components/grid/columns/default-cell'

export interface GridCellPropsOptions {
  value?: unknown
  columnId?: string
  meta?: Record<string, unknown>
  rowOriginal?: Record<string, any>
  rowIndex?: number
  onUpdateCellData?: jest.Mock
}

/**
 * The cell props a grid cell renderer receives from the grid. Only the parts cell renderers
 * actually read are populated; `onUpdateCellData` is where edits surface.
 */
export const buildGridCellProps = ({
  value,
  columnId = 'field',
  meta = {},
  rowOriginal = {},
  rowIndex = 0,
  onUpdateCellData = jest.fn()
}: GridCellPropsOptions = {}): DefaultCellProps => ({
  column: { id: columnId, getIndex: () => 0, columnDef: { meta } },
  row: { index: rowIndex, original: rowOriginal, getIsSelected: () => false },
  table: { options: { meta: { onUpdateCellData } } },
  getValue: () => value
} as unknown as DefaultCellProps)

export interface RenderGridCellOptions {
  /** Start the cell in edit mode, as the grid does after a double click or Enter. */
  editMode?: boolean
}

export interface RenderGridCellResult extends RenderResult {
  /** Records every edit-mode change the cell requests, e.g. `disableEditMode()` after a save. */
  editModeChanges: jest.Mock<undefined, [boolean]>
}

/**
 * Renders a grid cell inside a live `EditableCellContext`, the way `DefaultCell` hosts it:
 * `useEditMode()` reads the real context, and a cell that leaves edit mode actually re-renders
 * in display mode.
 */
export const renderGridCell = (ui: React.ReactElement, { editMode = false }: RenderGridCellOptions = {}): RenderGridCellResult => {
  const editModeChanges = jest.fn<undefined, [boolean]>()

  const EditModeHost = ({ children }: { children: React.ReactNode }): React.JSX.Element => {
    const [isInEditMode, setIsInEditMode] = useState(editMode)

    const value = useMemo(() => ({
      isInEditMode,
      setIsInEditMode: (next: boolean) => {
        editModeChanges(next)
        setIsInEditMode(next)
      }
    }), [isInEditMode])

    return (
      <EditableCellContext.Provider value={ value }>
        {children}
      </EditableCellContext.Provider>
    )
  }

  const result: RenderResult = render(ui, { wrapper: EditModeHost })

  return Object.assign(result, { editModeChanges })
}
