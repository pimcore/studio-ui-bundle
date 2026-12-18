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
import { fireEvent, render, screen } from '@testing-library/react'
import dayjs from 'dayjs'
import { DateCell } from './date-cell'

const onUpdate = jest.fn()

jest.mock('@Pimcore/components/grid/edit-mode/use-edit-mode', () => ({
  useEditMode: () => ({ isInEditMode: true, disableEditMode: jest.fn(), fireOnUpdateCellDataEvent: onUpdate })
}))
jest.mock('@Pimcore/components/formatted-date/formatted-date', () => ({ FormattedDate: () => null }))
jest.mock('@Pimcore/components/formatted-date-time/formatted-date-time', () => ({ FormattedDateTime: () => null }))
jest.mock('@Pimcore/utils/date-time', () => ({
  pickerValueToUnix: (value: { unix: () => number } | null) => value === null ? 0 : value.unix()
}))

const renderCell = (showTime: boolean): HTMLInputElement => {
  render(
    <DateCell
      { ...({ column: { columnDef: { meta: { config: { showTime } } } }, getValue: () => 0 } as any) }
    />
  )

  return screen.getByRole('textbox')
}

const type = (input: HTMLInputElement, text: string): void => {
  fireEvent.mouseDown(input)
  fireEvent.focus(input)
  fireEvent.change(input, { target: { value: text } })
  fireEvent.keyDown(input, { key: 'Enter', code: 'Enter', keyCode: 13 })
}

describe('DateCell typed input', () => {
  beforeEach(() => { jest.clearAllMocks() })

  // the picker offers hours and minutes only; seconds stay accepted as before
  it.each(['2026-12-20 14:15', '2026-12-20 14:15:00'])('takes "%s" in a date and time cell', (text) => {
    type(renderCell(true), text)

    expect(onUpdate).toHaveBeenCalledWith(dayjs('2026-12-20T14:15:00').unix())
  })

  it('takes a typed day in a date cell', () => {
    type(renderCell(false), '2026-12-20')

    expect(onUpdate).toHaveBeenCalledTimes(1)
    expect(dayjs.unix(Number(onUpdate.mock.calls[0][0])).format('YYYY-MM-DD')).toBe('2026-12-20')
  })
})

const clearPicker = (config?: object): void => {
  const props: any = { column: { columnDef: { meta: { config } } }, getValue: () => 1777629600 }
  const { container } = render(<DateCell { ...props } />)
  const clear = container.querySelector('.ant-picker-clear')!

  fireEvent.mouseDown(clear)
  fireEvent.mouseUp(clear)
  fireEvent.click(clear)
}

describe('DateCell cleared picker', () => {
  beforeEach(() => { jest.clearAllMocks() })

  it('reports null for a cleared picker when asked to', () => {
    clearPicker({ showTime: true, nullWhenCleared: true })

    expect(onUpdate).toHaveBeenCalledWith(null)
  })

  it('keeps reporting 0 for a cleared picker otherwise', () => {
    clearPicker({ showTime: true })

    expect(onUpdate).toHaveBeenCalledWith(0)
  })
})
