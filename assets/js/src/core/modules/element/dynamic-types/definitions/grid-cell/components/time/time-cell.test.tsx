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
import { EditableCellContext } from '@Pimcore/components/grid/edit-mode/editable-cell-context'
import { TimeCell } from './time-cell'

// The date-time utils read the user's locale from the store; an empty state falls through to Intl.
jest.mock('@Pimcore/app/store', () => ({ store: { getState: () => ({}) } }))
jest.mock('@Pimcore/modules/auth/user/user-slice', () => ({ selectCurrentUser: () => ({}) }))
jest.mock('@Pimcore/modules/app/error-handler', () => ({
  __esModule: true,
  default: jest.fn(),
  GeneralError: class GeneralError extends Error {}
}))
jest.mock('@Pimcore/components/formatted-time/formatted-time', () => ({
  FormattedTime: ({ timestamp }: { timestamp: number }) => <span data-testid="time">{timestamp}</span>
}))

const timestamp = dayjs('2026-05-01T10:30:00').unix()
const onUpdateCellData = jest.fn()
const setIsInEditMode = jest.fn()

const renderCell = (value: unknown, isInEditMode: boolean): HTMLElement => {
  const props: any = {
    getValue: () => value,
    row: { index: 0, original: {} },
    column: { id: 'time' },
    table: { options: { meta: { onUpdateCellData } } }
  }

  return render(
    <EditableCellContext.Provider value={ { isInEditMode, setIsInEditMode } }>
      <TimeCell { ...props } />
    </EditableCellContext.Provider>
  ).container
}

describe('TimeCell', () => {
  beforeEach(() => { jest.clearAllMocks() })

  it('saves 0 and leaves edit mode when the picker is cleared', () => {
    const clear = renderCell(timestamp, true).querySelector('.ant-picker-clear')!

    fireEvent.mouseDown(clear)
    fireEvent.mouseUp(clear)
    fireEvent.click(clear)

    expect(onUpdateCellData).toHaveBeenCalledTimes(1)
    expect(onUpdateCellData).toHaveBeenCalledWith(expect.objectContaining({ columnId: 'time', value: 0 }))
    expect(setIsInEditMode).toHaveBeenLastCalledWith(false)
  })

  it('saves a typed time and leaves edit mode', () => {
    renderCell(timestamp, true)
    const input = screen.getByRole('textbox')

    fireEvent.mouseDown(input)
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: '14:15' } })
    fireEvent.keyDown(input, { key: 'Enter', code: 'Enter', keyCode: 13 })

    expect(onUpdateCellData).toHaveBeenCalledTimes(1)
    expect(dayjs.unix(Number(onUpdateCellData.mock.calls[0][0].value)).format('HH:mm')).toBe('14:15')
    expect(setIsInEditMode).toHaveBeenLastCalledWith(false)
  })

  it('shows the time of a set value', () => {
    renderCell(timestamp, false)

    expect(screen.getByTestId('time')).toHaveTextContent(String(timestamp))
  })

  it.each([0, null, undefined, 'invalid'])('shows nothing for the empty value %p', (value) => {
    renderCell(value, false)

    expect(screen.queryByTestId('time')).not.toBeInTheDocument()
  })

  it.each([0, null])('opens an empty picker for the empty value %p', (value) => {
    renderCell(value, true)

    expect(screen.getByRole('textbox')).toHaveValue('')
  })
})
