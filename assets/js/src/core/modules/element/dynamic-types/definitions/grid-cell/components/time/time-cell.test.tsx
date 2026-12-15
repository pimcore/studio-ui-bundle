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
import { TimeCell } from './time-cell'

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

const renderTimeCell = (value: unknown, editMode = false, onUpdateCellData = jest.fn()): ReturnType<typeof renderGridCell> =>
  renderGridCell(<TimeCell { ...buildGridCellProps({ value, onUpdateCellData }) } />, { editMode })

describe('TimeCell', () => {
  describe('display mode', () => {
    it('shows the timestamp as a short time', () => {
      renderTimeCell(timestamp)

      expect(screen.getByText('2026-05-01T10:30:00.000Z (short)')).toBeInTheDocument()
    })

    it('shows the unix epoch for an empty value (no empty-state handling, unlike the date-time cell)', () => {
      renderTimeCell(null)

      expect(screen.getByText('1970-01-01T00:00:00.000Z (short)')).toBeInTheDocument()
    })
  })

  describe('edit mode', () => {
    it('opens the picker on the current value as hours and minutes', () => {
      renderTimeCell(timestamp, true)

      expect(screen.getByRole('textbox')).toHaveValue(dayjs.unix(timestamp).format('HH:mm'))
      expect(document.querySelector('.ant-picker-dropdown')).toBeInTheDocument()
    })

    it.each(['Enter', 'Escape'])('leaves edit mode on %s', (key) => {
      const { editModeChanges } = renderTimeCell(timestamp, true)

      fireEvent.keyDown(screen.getByRole('textbox'), { key })

      expect(editModeChanges).toHaveBeenLastCalledWith(false)
    })

    it('leaves edit mode on a click outside the picker', () => {
      const { editModeChanges } = renderTimeCell(timestamp, true)

      fireEvent.mouseDown(document.body)

      expect(editModeChanges).toHaveBeenLastCalledWith(false)
    })

    it('stays in edit mode on a click inside the picker dropdown', () => {
      const { editModeChanges } = renderTimeCell(timestamp, true)

      fireEvent.mouseDown(document.querySelector('.ant-picker-dropdown')!)

      expect(editModeChanges).not.toHaveBeenCalled()
    })

    it('saves a confirmed time as a unix timestamp and leaves edit mode', () => {
      const onUpdateCellData = jest.fn()
      const { editModeChanges } = renderTimeCell(timestamp, true, onUpdateCellData)
      const input = screen.getByRole('textbox')

      fireEvent.mouseDown(input)
      fireEvent.focus(input)
      fireEvent.change(input, { target: { value: '14:15' } })
      fireEvent.keyDown(input, { key: 'Enter', code: 'Enter', keyCode: 13 })

      expect(onUpdateCellData).toHaveBeenCalledTimes(1)
      expect(dayjs.unix(Number(onUpdateCellData.mock.calls[0][0].value)).format('HH:mm')).toBe('14:15')
      expect(editModeChanges).toHaveBeenLastCalledWith(false)
    })

    // Characterization of a defect: the picker reports a cleared value as null, and the cell
    // calls null.unix(). Nothing is saved and the cell stays in edit mode.
    it('throws instead of saving when the picker is cleared', () => {
      const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
      const uncaught: unknown[] = []
      const captureUncaught = (event: ErrorEvent): void => {
        uncaught.push(event.error)
        event.preventDefault()
      }
      window.addEventListener('error', captureUncaught)

      const onUpdateCellData = jest.fn()
      const { container, editModeChanges } = renderTimeCell(timestamp, true, onUpdateCellData)
      const clear = container.querySelector('.ant-picker-clear')!

      fireEvent.mouseDown(clear)
      fireEvent.mouseUp(clear)
      fireEvent.click(clear)

      window.removeEventListener('error', captureUncaught)
      consoleError.mockRestore()

      // React's development build reports an event-handler error once more when it replays it.
      expect(uncaught.length).toBeGreaterThan(0)
      expect(uncaught).toEqual(uncaught.map(() => expect.objectContaining({
        name: 'TypeError',
        message: expect.stringContaining("reading 'unix'")
      })))
      expect(onUpdateCellData).not.toHaveBeenCalled()
      expect(editModeChanges).not.toHaveBeenCalled()
    })
  })
})
