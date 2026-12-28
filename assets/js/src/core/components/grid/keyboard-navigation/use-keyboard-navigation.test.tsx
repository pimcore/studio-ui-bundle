/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React from 'react'
import { renderHook } from '@testing-library/react'
import { GRID_CELL_ENTER_EDIT_MODE_EVENT, useKeyboardNavigation } from './use-keyboard-navigation'
import { GridContextProvider } from '../grid-context'

const column = (editable: boolean): { columnDef: { meta: { editable: boolean } } } => ({ columnDef: { meta: { editable } } })

//            0              1              2
const columns = [column(true), column(false), column(true)]

const buildTable = (): HTMLTableElement => {
  const table = document.createElement('table')

  for (let columnIndex = 0; columnIndex < columns.length; columnIndex++) {
    const cell = document.createElement('div')
    cell.setAttribute('data-grid-row', '0')
    cell.setAttribute('data-grid-column', String(columnIndex))
    cell.tabIndex = 0

    const input = document.createElement('input')
    cell.appendChild(input)
    table.appendChild(cell)
  }

  document.body.appendChild(table)

  return table
}

const renderNavigation = (table: HTMLTableElement, columnIndex: number): ReturnType<typeof useKeyboardNavigation> => {
  const props = {
    table: { getAllColumns: () => columns, getRowCount: () => 1 },
    row: { index: 0, original: {} },
    column: { getIndex: () => columnIndex }
  } as unknown as Parameters<typeof useKeyboardNavigation>[0]

  const wrapper = ({ children }: { children: React.ReactNode }): React.JSX.Element => (
    <GridContextProvider table={ { current: table } }>
      { children }
    </GridContextProvider>
  )

  return renderHook(() => useKeyboardNavigation(props), { wrapper }).result.current
}

interface FakeTabEvent {
  key: string
  shiftKey: boolean
  preventDefault: jest.Mock
}

const tabEvent = (shiftKey: boolean): FakeTabEvent => ({ key: 'Tab', shiftKey, preventDefault: jest.fn() })

const asKeyboardEvent = (event: FakeTabEvent): React.KeyboardEvent => event as unknown as React.KeyboardEvent

describe('handleEditModeTabNavigation', () => {
  let table: HTMLTableElement

  beforeEach(() => {
    table = buildTable()
  })

  afterEach(() => {
    table.remove()
  })

  const cell = (columnIndex: number): HTMLElement => table.querySelector(`[data-grid-column="${columnIndex}"]`)!

  it('commits the editor and puts the next editable cell into edit mode, skipping non-editable columns', () => {
    const editorInput = cell(0).querySelector('input')!
    editorInput.focus()

    const enterEditMode = jest.fn()
    cell(2).addEventListener(GRID_CELL_ENTER_EDIT_MODE_EVENT, enterEditMode)

    const event = tabEvent(false)
    const handled = renderNavigation(table, 0).handleEditModeTabNavigation(asKeyboardEvent(event))

    expect(handled).toBe(true)
    expect(event.preventDefault).toHaveBeenCalled()
    // the editor was committed by blurring it, and the target cell received the focus
    expect(document.activeElement).toBe(cell(2))
    expect(enterEditMode).toHaveBeenCalledTimes(1)
  })

  it('moves to the previous editable cell with Shift+Tab', () => {
    const enterEditMode = jest.fn()
    cell(0).addEventListener(GRID_CELL_ENTER_EDIT_MODE_EVENT, enterEditMode)

    const event = tabEvent(true)
    const handled = renderNavigation(table, 2).handleEditModeTabNavigation(asKeyboardEvent(event))

    expect(handled).toBe(true)
    expect(document.activeElement).toBe(cell(0))
    expect(enterEditMode).toHaveBeenCalledTimes(1)
  })

  it('keeps the default Tab behavior at the end of the row', () => {
    const event = tabEvent(false)
    const handled = renderNavigation(table, 2).handleEditModeTabNavigation(asKeyboardEvent(event))

    expect(handled).toBe(false)
    expect(event.preventDefault).not.toHaveBeenCalled()
  })

  it('ignores Tab from an editor rendered outside the cell (e.g. an edit modal portal)', () => {
    // React bubbles the keydown of a portaled modal input through the cell, but the
    // DOM target is outside it: native Tab must move between the modal's fields
    const portal = document.createElement('div')
    const modalInput = document.createElement('input')
    portal.appendChild(modalInput)
    document.body.appendChild(portal)
    modalInput.focus()

    const enterEditMode = jest.fn()
    cell(2).addEventListener(GRID_CELL_ENTER_EDIT_MODE_EVENT, enterEditMode)

    const event = { ...tabEvent(false), target: modalInput }
    const handled = renderNavigation(table, 0).handleEditModeTabNavigation(asKeyboardEvent(event))

    expect(handled).toBe(false)
    expect(event.preventDefault).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(modalInput)
    expect(enterEditMode).not.toHaveBeenCalled()

    portal.remove()
  })

  it('handles Tab from an editor inside the cell', () => {
    const editorInput = cell(0).querySelector('input')!
    editorInput.focus()

    const event = { ...tabEvent(false), target: editorInput }
    const handled = renderNavigation(table, 0).handleEditModeTabNavigation(asKeyboardEvent(event))

    expect(handled).toBe(true)
    expect(document.activeElement).toBe(cell(2))
  })

  it('keeps the default Tab behavior when the target cell is not in the DOM (virtualized out)', () => {
    cell(2).remove()

    const event = tabEvent(false)
    const handled = renderNavigation(table, 0).handleEditModeTabNavigation(asKeyboardEvent(event))

    expect(handled).toBe(false)
    expect(event.preventDefault).not.toHaveBeenCalled()
  })
})
