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
import { act, fireEvent, screen } from '@testing-library/react'
import { buildGridCellProps, renderGridCell } from '@test-utils/grid-cell'
import { TextareaCell } from './textarea-cell'

jest.mock('@sdk/components', () => ({
  IconButton: ({ onClick, 'aria-label': ariaLabel }: { onClick: () => Promise<void>, 'aria-label': string }) => (
    <button
      aria-label={ ariaLabel }
      onClick={ () => { void onClick() } }
      type="button"
    />
  )
}))

const mockTrackError = jest.fn()
jest.mock('@Pimcore/modules/app/error-handler', () => ({
  __esModule: true,
  default: (...args: unknown[]) => mockTrackError(...args),
  GeneralError: class {
    readonly message: string
    constructor (message: string) {
      this.message = message
    }
  }
}))

describe('TextareaCell', () => {
  beforeEach(() => {
    mockTrackError.mockClear()
  })

  describe('display mode', () => {
    it('keeps the line breaks of multi-line text', () => {
      const { container } = renderGridCell(<TextareaCell { ...buildGridCellProps({ value: 'first\nsecond' }) } />)

      expect(container.querySelectorAll('br')).toHaveLength(1)
      expect(container).toHaveTextContent('firstsecond')
    })

    it('shows html as text unless html detection is on', () => {
      const { container } = renderGridCell(<TextareaCell { ...buildGridCellProps({ value: '<b>bold</b>' }) } />)

      expect(container.querySelector('b')).toBeNull()
      expect(container).toHaveTextContent('<b>bold</b>')
    })

    it('renders detected html sanitized', () => {
      const { container } = renderGridCell(
        <TextareaCell { ...buildGridCellProps({ value: '<b>bold</b><img src=x onerror=alert(1)>', meta: { htmlDetection: true } }) } />
      )

      expect(container.querySelector('b')).toHaveTextContent('bold')
      expect(container.querySelector('img')?.getAttribute('onerror')).toBeNull()
    })

    it('keeps plain text as text even with html detection on', () => {
      const { container } = renderGridCell(
        <TextareaCell { ...buildGridCellProps({ value: 'a < b', meta: { htmlDetection: true } }) } />
      )

      expect(container).toHaveTextContent('a < b')
    })

    it('shows nothing for a missing value', () => {
      const { container } = renderGridCell(<TextareaCell { ...buildGridCellProps({ value: null }) } />)

      expect(container.querySelector('.default-cell__content')?.textContent).toBe('')
    })
  })

  describe('edit mode', () => {
    it('edits the text in a focused textarea and saves it on blur', () => {
      const onUpdateCellData = jest.fn()
      const { editModeChanges } = renderGridCell(
        <TextareaCell { ...buildGridCellProps({ value: 'first', onUpdateCellData }) } />,
        { editMode: true }
      )

      const textarea = screen.getByRole('textbox')
      expect(textarea).toHaveValue('first')
      expect(textarea).toHaveFocus()

      fireEvent.change(textarea, { target: { value: 'first\nsecond' } })
      fireEvent.blur(textarea)

      expect(onUpdateCellData).toHaveBeenCalledWith(expect.objectContaining({ value: 'first\nsecond' }))
      expect(editModeChanges).toHaveBeenLastCalledWith(false)
    })

    it('keeps Enter for new lines instead of saving', () => {
      const onUpdateCellData = jest.fn()
      renderGridCell(<TextareaCell { ...buildGridCellProps({ value: 'first', onUpdateCellData }) } />, { editMode: true })

      fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter' })

      expect(onUpdateCellData).not.toHaveBeenCalled()
    })

    it('offers the edit callback button only when the column has a callback', () => {
      const { unmount } = renderGridCell(<TextareaCell { ...buildGridCellProps({ value: 'x' }) } />, { editMode: true })
      expect(screen.queryByRole('button', { name: 'edit' })).not.toBeInTheDocument()
      unmount()

      renderGridCell(<TextareaCell { ...buildGridCellProps({ value: 'x', meta: { callback: true } }) } />, { editMode: true })
      expect(screen.getByRole('button', { name: 'edit' })).toBeInTheDocument()
    })

    it('replaces the text with the result of the edit callback and saves it', async () => {
      const onUpdateCellData = jest.fn()
      const editCallback = jest.fn(async () => 'from the dialog')
      renderGridCell(
        <TextareaCell { ...buildGridCellProps({
          value: 'before',
          columnId: 'description',
          rowOriginal: { id: 4 },
          meta: { callback: true, editCallback },
          onUpdateCellData
        }) }
        />,
        { editMode: true }
      )

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'edit' }))
      })

      expect(editCallback).toHaveBeenCalledWith({ id: 4 }, 'description', 'before')
      expect(onUpdateCellData).toHaveBeenCalledWith(expect.objectContaining({ value: 'from the dialog' }))
      expect(screen.getByRole('textbox')).toHaveValue('from the dialog')
    })

    it('reports a failing edit callback and keeps the text', async () => {
      const onUpdateCellData = jest.fn()
      const editCallback = jest.fn(async () => { throw new Error('dialog closed') })
      renderGridCell(
        <TextareaCell { ...buildGridCellProps({ value: 'before', meta: { callback: true, editCallback }, onUpdateCellData }) } />,
        { editMode: true }
      )

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'edit' }))
      })

      expect(mockTrackError).toHaveBeenCalledWith(expect.objectContaining({ message: 'Edit callback failed' }))
      expect(onUpdateCellData).not.toHaveBeenCalled()
      expect(screen.getByRole('textbox')).toHaveValue('before')
    })

    it('reports a callback column without an edit callback', async () => {
      renderGridCell(<TextareaCell { ...buildGridCellProps({ value: 'x', meta: { callback: true } }) } />, { editMode: true })

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'edit' }))
      })

      expect(mockTrackError).toHaveBeenCalledWith(expect.objectContaining({ message: 'No edit callback available' }))
    })
  })
})
