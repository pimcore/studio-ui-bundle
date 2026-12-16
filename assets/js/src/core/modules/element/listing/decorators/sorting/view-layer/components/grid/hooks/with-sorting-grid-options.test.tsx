/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { act, renderHook } from '@testing-library/react'
import { type AbstractDecoratorProps } from '@Pimcore/modules/element/listing/decorators/abstract-decorator'
import { type SelectedColumn } from '@Pimcore/modules/element/listing/abstract/configuration-layer/provider/selected-columns/selected-columns-provider'
import { SortingProvider } from '../../../../context-layer/provider/sorting-provider/sorting-provider'
import { withSortingGridOptions } from './with-sorting-grid-options'

type GridOptions = ReturnType<AbstractDecoratorProps['useGridOptions']>

const baseGridOptions: AbstractDecoratorProps['useGridOptions'] = () => {
  const options: Partial<GridOptions> = {
    getGridProps: () => ({ enableRowSelection: true }),
    transformGridColumn: (column) => ({ id: column.key, header: column.key }),
    transformGridColumnDefinition: (columns) => columns
  }
  return options as GridOptions
}

const renderSortingOptions = (): { current: GridOptions } =>
  renderHook(() => withSortingGridOptions(baseGridOptions)(), { wrapper: SortingProvider }).result

describe('withSortingGridOptions', () => {
  it('turns on manual sorting on top of the base grid props, starting unsorted', () => {
    const options = renderSortingOptions()

    expect(options.current.getGridProps()).toEqual({
      enableRowSelection: true,
      sorting: [],
      onSortingChange: expect.any(Function),
      enableSorting: true,
      manualSorting: true
    })
  })

  it('stores the grid sorting in the sorting context', () => {
    const options = renderSortingOptions()

    act(() => { options.current.getGridProps().onSortingChange!([{ id: 'title', desc: true }]) })

    expect(options.current.getGridProps().sorting).toEqual([{ id: 'title', desc: true }])
  })

  it.each([true, false])('enables sorting on a column only when it is sortable (%s)', (sortable) => {
    const options = renderSortingOptions()

    expect(options.current.transformGridColumn({ key: 'title', sortable } as unknown as SelectedColumn))
      .toEqual({ id: 'title', header: 'title', enableSorting: sortable })
  })

  it('keeps the other grid option methods', () => {
    const options = renderSortingOptions()

    expect(options.current.transformGridColumnDefinition([])).toEqual([])
  })
})
