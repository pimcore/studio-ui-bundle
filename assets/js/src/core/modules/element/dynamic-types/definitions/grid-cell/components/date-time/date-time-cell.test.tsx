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
import { fireEvent, screen } from '@testing-library/react'
import dayjs from 'dayjs'
import { buildGridCellProps, renderGridCell } from '@test-utils/grid-cell'
import { DateTimeCell } from './date-time-cell'

// The date-time utils read the user's locale from the store; an empty state falls through to Intl.
jest.mock('@Pimcore/app/store', () => ({ store: { getState: () => ({}) } }))
jest.mock('@Pimcore/modules/auth/user/user-slice', () => ({ selectCurrentUser: () => ({}) }))
jest.mock('@Pimcore/modules/app/error-handler', () => ({
  __esModule: true,
  default: jest.fn(),
  GeneralError: class GeneralError extends Error {}
}))

// i18next's datetime formatter is not initialised in tests; echo the instant and the style instead.
jest.mock('i18next', () => ({
  __esModule: true,
  default: {
    language: 'en',
    format: (date: Date, _format: string, _lng: string, options: { timeStyle?: string }) =>
      `${date.toISOString()} (${options.timeStyle})`
  }
}))

const timestamp = dayjs('2026-05-01T10:30:00Z').unix()

const renderDateTimeCell = (value: unknown, editMode = false, onUpdateCellData = jest.fn()): ReturnType<typeof renderGridCell> =>
  renderGridCell(<DateTimeCell { ...buildGridCellProps({ value, onUpdateCellData }) } />, { editMode })

describe('DateTimeCell', () => {
  describe('display mode', () => {
    it('shows the timestamp as a date with medium-precision time', () => {
      renderDateTimeCell(timestamp)

      expect(screen.getByText('2026-05-01T10:30:00.000Z (medium)')).toBeInTheDocument()
    })

    it('accepts the timestamp as a numeric string', () => {
      renderDateTimeCell(String(timestamp))

      expect(screen.getByText('2026-05-01T10:30:00.000Z (medium)')).toBeInTheDocument()
    })

    it.each([
      ['0', 0],
      ['null', null],
      ['an empty string', ''],
      ['a non-numeric value', 'soon']
    ])('stays empty for %s', (_label, value) => {
      const { container } = renderDateTimeCell(value)

      expect(container.querySelector('.default-cell__content')).toBeEmptyDOMElement()
    })
  })

  describe('edit mode', () => {
    it('opens the picker on the current value', () => {
      renderDateTimeCell(timestamp, true)

      expect(screen.getByRole('textbox')).toHaveValue(dayjs.unix(timestamp).format('YYYY-MM-DD HH:mm:ss'))
      expect(document.querySelector('.ant-picker-dropdown')).toBeInTheDocument()
    })

    it.each(['Enter', 'Escape'])('leaves edit mode on %s', (key) => {
      const { editModeChanges } = renderDateTimeCell(timestamp, true)

      fireEvent.keyDown(screen.getByRole('textbox'), { key })

      expect(editModeChanges).toHaveBeenLastCalledWith(false)
    })

    it('saves a confirmed date and time as a unix timestamp and leaves edit mode', () => {
      const onUpdateCellData = jest.fn()
      const { editModeChanges } = renderDateTimeCell(timestamp, true, onUpdateCellData)
      const input = screen.getByRole('textbox')

      fireEvent.mouseDown(input)
      fireEvent.focus(input)
      fireEvent.change(input, { target: { value: '2026-12-20 14:15:00' } })
      fireEvent.keyDown(input, { key: 'Enter', code: 'Enter', keyCode: 13 })

      expect(onUpdateCellData).toHaveBeenCalledWith(expect.objectContaining({
        value: dayjs('2026-12-20T14:15:00').unix()
      }))
      expect(editModeChanges).toHaveBeenLastCalledWith(false)
    })

    it('saves 0 when the picker is cleared', () => {
      const onUpdateCellData = jest.fn()
      const { container } = renderDateTimeCell(timestamp, true, onUpdateCellData)
      const clear = container.querySelector('.ant-picker-clear')!

      fireEvent.mouseDown(clear)
      fireEvent.mouseUp(clear)
      fireEvent.click(clear)

      expect(onUpdateCellData).toHaveBeenCalledWith(expect.objectContaining({ value: 0 }))
    })
  })
})
