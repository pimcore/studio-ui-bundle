/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { type KeyboardEvent } from 'react'
import { type DefaultCellProps } from '../columns/default-cell'
import { useGrid } from '../use-grid'
import { findEditableColumnIndex } from './editable-column'

/** Dispatched on a cell element to put it into edit mode (used by Tab navigation between cell editors). */
export const GRID_CELL_ENTER_EDIT_MODE_EVENT = 'pimcore:grid-cell:enter-edit-mode'

interface KeyboardNavigationHookReturn {
  handleArrowNavigation: (event: KeyboardEvent) => void
  /** Returns whether the event was handled — the caller then leaves its own edit mode. */
  handleEditModeTabNavigation: (event: KeyboardEvent) => boolean
}

export const useKeyboardNavigation = (props: DefaultCellProps): KeyboardNavigationHookReturn => {
  const { tableElement } = useGrid()

  /**
   * Tab / Shift+Tab while a cell is edited: commit the current editor (editors save on blur)
   * and put the next / previous editable cell of the row straight into edit mode.
   */
  function handleEditModeTabNavigation (event: KeyboardEvent): boolean {
    const sourceCell = findCellElement(props.row.index, props.column.getIndex())

    if (event.target instanceof Node && sourceCell !== null && !sourceCell.contains(event.target)) {
      // the keydown bubbled through React from an editor rendered outside the cell
      // (e.g. the edit modal portal): keep the native Tab between its fields
      return false
    }

    const targetColumn = findEditableColumnIndex(
      props.table.getAllColumns(),
      props.row.original,
      props.column.getIndex(),
      event.shiftKey ? -1 : 1
    )

    if (targetColumn === undefined) {
      // end of the row — keep the default Tab behavior
      return false
    }

    const cellElement = findCellElement(props.row.index, targetColumn)

    if (cellElement === null) {
      // e.g. the column is virtualized out of the DOM — like the arrow
      // navigation, fall back to the default Tab behavior
      return false
    }

    event.preventDefault()

    // editors that save on blur commit here; editors with an explicit confirm
    // step (date/time) keep their semantics and discard unconfirmed input
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur()
    }

    cellElement.focus()
    cellElement.dispatchEvent(new CustomEvent(GRID_CELL_ENTER_EDIT_MODE_EVENT))

    return true
  }

  function handleArrowNavigation (event: KeyboardEvent): void {
    const target = resolveTarget(event)
    if (target === undefined) return
    focusCell(target.row, target.column)
  }

  function resolveTarget (event: KeyboardEvent): { row: number, column: number } | undefined {
    const row = props.row.index
    const col = props.column.getIndex()

    switch (event.key) {
      case 'ArrowDown': event.preventDefault(); return { row: row + 1, column: col }
      case 'ArrowUp': event.preventDefault(); return { row: row - 1, column: col }
      case 'ArrowLeft': event.preventDefault(); return { row, column: findPrevColumn(col) ?? col }
      case 'ArrowRight': event.preventDefault(); return { row, column: findNextColumn(col) ?? col }
      case 'Tab': return resolveTabTarget(event, row, col)
      default: return undefined
    }
  }

  function resolveTabTarget (event: KeyboardEvent, row: number, col: number): { row: number, column: number } | undefined {
    const next = event.shiftKey ? findPrevCell(row, col) : findNextCell(row, col)
    // Let Tab exit the grid at boundaries or reach custom cells (e.g. selection) natively
    if (next === undefined || findCellElement(next.row, next.column) === null) return undefined
    event.preventDefault()
    return next
  }

  function findCellElement (rowId: number, columnId: number): HTMLDivElement | null {
    const tableNode = tableElement?.current
    if (tableNode === null || tableNode === undefined) return null
    return tableNode.querySelector<HTMLDivElement>(`[data-grid-row="${rowId}"][data-grid-column="${columnId}"]`)
  }

  function focusCell (rowId: number, columnId: number): void {
    const cellElement = findCellElement(rowId, columnId)
    if (cellElement === null) return
    cellElement.focus()
    const range = document.createRange()
    const selection = window.getSelection()
    range.setStart(cellElement, 0)
    selection?.removeAllRanges()
    selection?.addRange(range)
  }

  function findNextCell (row: number, col: number): { row: number, column: number } | undefined {
    const nextCol = findNextColumn(col)
    if (nextCol !== undefined) return { row, column: nextCol }
    const totalRows = props.table.getRowCount()
    if (row + 1 < totalRows) return { row: row + 1, column: 0 }
    return undefined
  }

  function findPrevCell (row: number, col: number): { row: number, column: number } | undefined {
    const prevCol = findPrevColumn(col)
    if (prevCol !== undefined) return { row, column: prevCol }
    if (row - 1 >= 0) return { row: row - 1, column: props.table.getAllColumns().length - 1 }
    return undefined
  }

  function findNextColumn (columnId: number): number | undefined {
    const columns = props.table.getAllColumns()

    if (columnId === columns.length - 1) {
      return undefined
    }

    return columnId + 1
  }

  function findPrevColumn (columnId: number): number | undefined {
    if (columnId === 0) {
      return undefined
    }

    return columnId - 1
  }

  return { handleArrowNavigation, handleEditModeTabNavigation }
}
