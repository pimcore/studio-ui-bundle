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
import { render } from '@testing-library/react'
import { MultiSelectCell } from './multi-select-cell'
import { type DefaultCellProps } from '@Pimcore/components/grid/columns/default-cell'

const selectProps: Array<Record<string, unknown>> = []
const selectFocus = jest.fn()
let isLoading = false

jest.mock('@Pimcore/components/select/select', () => {
  const { forwardRef, useImperativeHandle } = jest.requireActual('react')
  return {
    Select: forwardRef((props: Record<string, unknown>, ref: unknown) => {
      selectProps.push(props)
      useImperativeHandle(ref, () => ({ focus: selectFocus }), [])
      return null
    })
  }
})

jest.mock('@Pimcore/components/tag/tag', () => ({ Tag: () => null }))
jest.mock('@Pimcore/components/spin/spin', () => ({ Spin: () => null }))
jest.mock('./multi-select-cell.styles', () => ({ useStyles: () => ({ styles: {} }) }))
// The real select-options utils pull in the i18n/store graph (untranspiled ESM deps).
jest.mock('../../utils/select-options', () => ({
  resolveOptions: (config: { options?: unknown[] }) => ({ isLoading, options: config.options ?? [] }),
  stringifyOptionValue: (value: unknown) => (value === null || value === undefined ? undefined : String(value))
}))
jest.mock('@Pimcore/modules/data-object/listing/batch-actions/batch-append-mode/batch-append-mode', () => ({
  META_SUPPORTS_BATCH_APPEND_MODE: 'supportsBatchAppendMode'
}))
jest.mock('@Pimcore/components/grid/edit-mode/use-edit-mode', () => ({
  useEditMode: () => ({ isInEditMode: true, disableEditMode: jest.fn(), fireOnUpdateCellDataEvent: jest.fn() })
}))

const cellProps = (config: Record<string, unknown>): DefaultCellProps => ({
  column: { columnDef: { meta: { config, columnKey: 'colors' } } },
  getValue: () => ['red'],
  row: { original: { id: 1 } }
} as unknown as DefaultCellProps)

const renderCell = (config: Record<string, unknown>): Record<string, unknown> => {
  selectProps.length = 0
  render(<MultiSelectCell { ...cellProps(config) } />)
  return selectProps[selectProps.length - 1]
}

const options = [{ label: 'Red', value: 'red' }, { label: 'Blue', value: 'blue' }]

describe('MultiSelectCell', () => {
  beforeEach(() => {
    selectProps.length = 0
    selectFocus.mockClear()
    isLoading = false
  })

  // Entering edit mode is what starts the options request of a dynamic column, and the spinner stands
  // in for the select until it is answered: focusing on the edit-mode transition alone leaves the
  // select that mounts after the spinner unfocused, and the edit action looks inert.
  it('focuses and opens the select that mounts once the options request is answered', () => {
    isLoading = true
    const { rerender } = render(<MultiSelectCell { ...cellProps({ options }) } />)

    expect(selectProps).toHaveLength(0)
    expect(selectFocus).not.toHaveBeenCalled()

    isLoading = false
    rerender(<MultiSelectCell { ...cellProps({ options }) } />)

    expect(selectFocus).toHaveBeenCalledTimes(1)
    expect(selectProps.at(-1)?.open).toBe(true)
  })

  it('limits the selection to the configured maxItems', () => {
    expect(renderCell({ options, maxItems: 2 }).maxCount).toBe(2)
  })

  it('does not limit the selection without maxItems', () => {
    expect(renderCell({ options }).maxCount).toBeUndefined()
  })
})
