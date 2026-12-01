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
import { ValueCell } from './value-cell'
import { TypeIconCell } from '../type-icon-cell/type-icon-cell'

const mockGetGridCellComponent = jest.fn((props: any) => <></>)

jest.mock('@Pimcore/app/depency-injection', () => ({
  useInjection: () => ({
    hasDynamicType: () => true,
    getDynamicType: () => ({ getGridCellComponent: mockGetGridCellComponent })
  })
}))

jest.mock('@Pimcore/components/grid/columns/views/icon/icon-view', () => ({
  IconView: ({ value }: { value: string }) => <span data-testid="icon">{value}</span>
}))

const cellProps = (type: string, value: unknown): any => ({
  row: { original: { type } },
  column: { columnDef: { meta: {} } },
  getValue: () => value
})

const renderedCell = (type: string, value: unknown): any => {
  render(<ValueCell { ...cellProps(type, value) } />)

  return mockGetGridCellComponent.mock.calls.at(-1)![0]
}

describe('properties value cell', () => {
  beforeEach(() => { mockGetGridCellComponent.mockClear() })

  it.each([
    ['ISO text from the API', '2026-05-01T10:00:00+00:00', 1777629600],
    ['ISO text with another offset', '2026-05-01T12:00:00+02:00', 1777629600],
    ['an edited timestamp', 1777629600, 1777629600],
    ['no value', null, null],
    ['an unset value', undefined, null],
    ['empty text', '', null],
    ['unreadable text', 'not a date', null]
  ])('hands the date cell a Unix timestamp for %s', (_, value, expected) => {
    const props = renderedCell('date', value)

    expect(props.getValue()).toBe(expected)
    expect(props.column.columnDef.meta.config).toEqual({ showTime: true, nullWhenCleared: true })
  })

  it('leaves the value of other types untouched', () => {
    const props = renderedCell('text', '2026-05-01T10:00:00+00:00')

    expect(props.getValue()).toBe('2026-05-01T10:00:00+00:00')
    expect(props.column.columnDef.meta.config).toBeUndefined()
  })

  it('shows a calendar icon for a date property', () => {
    const { getByTestId } = render(<TypeIconCell { ...cellProps('date', null) } />)

    expect(getByTestId('icon')).toHaveTextContent('calendar')
  })
})
