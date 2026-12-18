/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import type { SortingState } from '@tanstack/react-table'
import type { RowSelectionState, AccessorFnColumnDef, ColumnDef, TableOptions } from '@Pimcore/components/grid/grid-table'
import { type GridCellReference, type GridContextMenuProps } from '@Pimcore/components/grid/grid'
import { type ElementType } from 'react'
import type React from 'react'
import type { DragEndEvent } from '@dnd-kit/core'

type GapStringType = 'mini' | 'extra-small' | 'small' | 'normal' | 'medium' | 'large' | 'extra-large' | 'maxi'
export interface GapRowColGroupType { x: GapStringType | number, y: GapStringType | number }

export type GapType = number | GapStringType | GapRowColGroupType

export interface OnUpdateCellDataEvent {
  rowIndex: number
  columnId: string
  value: any
  rowData: any
  meta?: Record<string, any>
}

export interface ListGridContextMenuProps {
  row: {
    id: GridContextMenuProps['id']
    [x: string]: any
  }
  children: React.ReactNode
}

export type ListGridContextMenuComponents = ElementType<ListGridContextMenuProps>

export interface ColumnResizeEndEvent {
  columnId: string
  width: number
  columnSizing: Record<string, number>
}

export interface GridProps {
  data: any[]
  columns: Array<ColumnDef<any> | AccessorFnColumnDef<any>>
  resizable?: boolean
  onColumnResizeEnd?: (event: ColumnResizeEndEvent) => void
  docked?: boolean
  onUpdateCellData?: (event: OnUpdateCellDataEvent) => void
  modifiedCells?: Array<{ rowIndex: number | string, columnId: string }>
  isLoading?: boolean
  initialState?: TableOptions<any>['initialState']
  enableRowSelection?: boolean
  enableMultipleRowSelection?: boolean
  selectedRows?: RowSelectionState
  enableSorting?: boolean
  manualSorting?: boolean
  onSelectedRowsChange?: (selectedRows: RowSelectionState) => void
  sorting?: SortingState
  onSortingChange?: (sorting: SortingState) => void
  setRowId?: (originalRow: any, index: number, parent: any) => string
  autoWidth?: boolean
  allowMultipleAutoWidthColumns?: boolean
  hideColumnHeaders?: boolean
  highlightActiveCell?: boolean
  onActiveCellChange?: (activeCell?: GridCellReference) => void
  contextMenu?: ListGridContextMenuComponents
  disabled?: boolean
  className?: string
  dataTestId?: string
  onRowDoubleClick?: (row: any) => void
  onRowClick?: (row: any) => void
  /** Extra class name for a row's table row, resolved from the row's original data */
  getRowClassName?: (rowData: any) => string | undefined
  /** UI of the built-in selection column; selection capability itself is controlled by enableRowSelection/enableMultipleRowSelection and stays functional with 'none' */
  rowSelectionColumn?: 'checkbox' | 'none'
  enableRowDrag?: boolean
  handleDragEnd?: (event: DragEndEvent) => void
  enableRowVirtualizer?: boolean
  enableColumnVirtualizer?: boolean
  size?: 'normal' | 'small'
}
