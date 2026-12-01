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
import { fireEvent, render } from '@testing-library/react'
import { DateCell } from './date-cell'

const mockFire = jest.fn()

jest.mock('@Pimcore/components/grid/edit-mode/use-edit-mode', () => ({
  useEditMode: () => ({ isInEditMode: true, disableEditMode: jest.fn(), fireOnUpdateCellDataEvent: mockFire })
}))

jest.mock('@Pimcore/components/formatted-date/formatted-date', () => ({ FormattedDate: () => null }))
jest.mock('@Pimcore/components/formatted-date-time/formatted-date-time', () => ({ FormattedDateTime: () => null }))
jest.mock('@Pimcore/utils/date-time', () => ({ pickerValueToUnix: (value: any) => value === null ? 0 : value.unix() }))

const clearPicker = (config?: object): void => {
  const props: any = { column: { columnDef: { meta: { config } } }, getValue: () => 1777629600 }
  const { container } = render(<DateCell { ...props } />)
  const clear = container.querySelector('.ant-picker-clear')!

  fireEvent.mouseDown(clear)
  fireEvent.mouseUp(clear)
  fireEvent.click(clear)
}

describe('date cell', () => {
  beforeEach(() => { mockFire.mockClear() })

  it('reports null for a cleared picker when asked to', () => {
    clearPicker({ showTime: true, nullWhenCleared: true })

    expect(mockFire).toHaveBeenCalledWith(null)
  })

  it('keeps reporting 0 for a cleared picker otherwise', () => {
    clearPicker({ showTime: true })

    expect(mockFire).toHaveBeenCalledWith(0)
  })
})
