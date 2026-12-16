/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import type React from 'react'
import { useContext } from 'react'
import { act, renderHook } from '@testing-library/react'
import { eventBus, eventTypes } from '@Pimcore/lib/event-bus'
import { type AbstractDecoratorProps } from '@Pimcore/modules/element/listing/decorators/abstract-decorator'
import { RowSelectionContext, RowSelectionProvider } from '../../../../../context-layer/provider/row-selection-provider'
import { type IRowSelectionDecoratorConfig } from '../../../../../row-selection-decorator'
import { WithRowSelection } from './with-row-selection'

let mockItems: Array<{ columns: Array<{ key: string, value: unknown }>, permissions: unknown, isLocked: boolean }>
jest.mock('@Pimcore/modules/element/listing/abstract/data-layer/provider/data/use-data', () => ({
  useData: () => ({ data: { items: mockItems } })
}))

jest.mock('@Pimcore/modules/element/listing/decorators/utils/column-configuration/context-layer/provider/available-columns/use-available-columns', () => ({
  useAvailableColumns: () => ({
    availableColumns: [
      { key: 'id', group: ['system'] },
      { key: 'filename', group: ['system'] },
      { key: 'title', group: ['metadata'] }
    ]
  })
}))

type GridOptions = ReturnType<AbstractDecoratorProps['useGridOptions']>

const baseGridOptions: AbstractDecoratorProps['useGridOptions'] = () => {
  const options: Partial<GridOptions> = { getGridProps: () => ({ enableSorting: true }) }
  return options as GridOptions
}

const row = (id: number, filename: string): typeof mockItems[number] => ({
  columns: [{ key: 'id', value: id }, { key: 'filename', value: filename }, { key: 'title', value: `Title ${id}` }],
  permissions: { delete: true },
  isLocked: id === 8
})

const renderRowSelection = (config: IRowSelectionDecoratorConfig): { current: { options: GridOptions, selection: NonNullable<React.ContextType<typeof RowSelectionContext>> } } =>
  renderHook(() => ({
    options: WithRowSelection(baseGridOptions, config)(),
    selection: useContext(RowSelectionContext)!
  }), { wrapper: RowSelectionProvider }).result

const publishDeleted = (payload: Record<string, unknown>): void => {
  act(() => { eventBus.publish({ identifier: { type: eventTypes['element:item:deleted'] }, payload }) })
}

describe('WithRowSelection', () => {
  beforeEach(() => {
    mockItems = [row(7, 'a.jpg'), row(8, 'b.jpg')]
  })

  describe('grid props', () => {
    it.each([
      ['single', true, false],
      ['multiple', false, true]
    ] as const)('enables %s row selection', (mode, single, multiple) => {
      const result = renderRowSelection({ rowSelectionMode: mode })

      expect(result.current.options.getGridProps()).toEqual({
        enableSorting: true,
        enableRowSelection: single,
        enableMultipleRowSelection: multiple,
        selectedRows: {},
        onSelectedRowsChange: expect.any(Function)
      })
    })

    it('stores the grid selection in the row-selection context', () => {
      const result = renderRowSelection({ rowSelectionMode: 'multiple' })

      act(() => { result.current.options.getGridProps().onSelectedRowsChange!({ 7: true }) })

      expect(result.current.selection.selectedRows).toEqual({ 7: true })
    })
  })

  describe('selected rows data', () => {
    it('collects permissions, lock state and system column values of each selected row', () => {
      const result = renderRowSelection({ rowSelectionMode: 'multiple' })

      act(() => { result.current.selection.setSelectedRows({ 7: true, 8: true }) })

      expect(result.current.selection.selectedRowsData).toEqual({
        7: { permissions: { delete: true }, isLocked: false, id: 7, filename: 'a.jpg' },
        8: { permissions: { delete: true }, isLocked: true, id: 8, filename: 'b.jpg' }
      })
    })

    it('skips a selected id that is not on the current page', () => {
      const result = renderRowSelection({ rowSelectionMode: 'multiple' })

      act(() => { result.current.selection.setSelectedRows({ 99: true }) })

      expect(result.current.selection.selectedRowsData).toEqual({})
    })

    it('keeps the data of rows selected on another page', () => {
      const result = renderRowSelection({ rowSelectionMode: 'multiple' })
      act(() => { result.current.selection.setSelectedRows({ 7: true }) })

      mockItems = [row(8, 'b.jpg')]
      act(() => { result.current.selection.setSelectedRows({ 7: true, 8: true }) })

      expect(Object.keys(result.current.selection.selectedRowsData)).toEqual(['7', '8'])
    })

    // The data is only ever merged, never pruned: a deselected row keeps its entry.
    it('keeps the data of a row after it is deselected', () => {
      const result = renderRowSelection({ rowSelectionMode: 'multiple' })
      act(() => { result.current.selection.setSelectedRows({ 7: true }) })

      act(() => { result.current.selection.setSelectedRows({}) })

      expect(Object.keys(result.current.selection.selectedRowsData)).toEqual(['7'])
    })
  })

  describe('when an element is deleted', () => {
    const selectBoth = (result: ReturnType<typeof renderRowSelection>): void => {
      act(() => { result.current.selection.setSelectedRows({ 7: true, 8: true }) })
    }

    it('drops it from the selection and the selected rows data', () => {
      const result = renderRowSelection({ rowSelectionMode: 'multiple', elementType: 'asset' })
      selectBoth(result)

      publishDeleted({ id: 7, elementType: 'asset' })

      expect(result.current.selection.selectedRows).toEqual({ 8: true })
      expect(Object.keys(result.current.selection.selectedRowsData)).toEqual(['8'])
    })

    it('ignores a deletion of another element type', () => {
      const result = renderRowSelection({ rowSelectionMode: 'multiple', elementType: 'asset' })
      selectBoth(result)

      publishDeleted({ id: 7, elementType: 'data-object' })

      expect(result.current.selection.selectedRows).toEqual({ 7: true, 8: true })
    })

    it('reacts to any element type when the listing has none configured', () => {
      const result = renderRowSelection({ rowSelectionMode: 'multiple' })
      selectBoth(result)

      publishDeleted({ id: 7, elementType: 'document' })

      expect(result.current.selection.selectedRows).toEqual({ 8: true })
    })

    it('ignores a deletion without an id, or of an element that is not selected', () => {
      const result = renderRowSelection({ rowSelectionMode: 'multiple', elementType: 'asset' })
      selectBoth(result)

      publishDeleted({ elementType: 'asset' })
      publishDeleted({ id: 42, elementType: 'asset' })

      expect(result.current.selection.selectedRows).toEqual({ 7: true, 8: true })
    })

    it('still cleans up the data of a deselected row', () => {
      const result = renderRowSelection({ rowSelectionMode: 'multiple', elementType: 'asset' })
      act(() => { result.current.selection.setSelectedRows({ 7: true }) })
      act(() => { result.current.selection.setSelectedRows({}) })

      publishDeleted({ id: 7, elementType: 'asset' })

      expect(result.current.selection.selectedRowsData).toEqual({})
    })
  })
})
