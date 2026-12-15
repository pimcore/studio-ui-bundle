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
import { buildGridCellProps, renderGridCell } from '@test-utils/grid-cell'
import { TextCell } from './text-cell'

describe('TextCell', () => {
  describe('display mode', () => {
    it.each([
      ['a string as is', 'Hello', 'Hello'],
      ['a number as text', 42, '42'],
      ['an object as JSON', { a: 1 }, '{"a":1}'],
      ['nothing for null', null, '']
    ])('shows %s', (_label, value, expected) => {
      const { container } = renderGridCell(<TextCell { ...buildGridCellProps({ value }) } />)

      expect(container.querySelector('.default-cell__content')).toHaveTextContent(expected === '' ? /^$/ : expected)
      expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    })

    it('renders sanitized html when the column asks for it', () => {
      const { container } = renderGridCell(
        <TextCell { ...buildGridCellProps({
          value: '<b>bold</b><script>alert(1)</script>',
          meta: { config: { renderAsHtml: true } }
        }) }
        />
      )

      expect(container.querySelector('b')).toHaveTextContent('bold')
      expect(container.querySelector('script')).toBeNull()
    })

    it('shows html markup as plain text by default', () => {
      const { container } = renderGridCell(<TextCell { ...buildGridCellProps({ value: '<b>bold</b>' }) } />)

      expect(container.querySelector('b')).toBeNull()
      expect(container).toHaveTextContent('<b>bold</b>')
    })
  })

  describe('edit mode', () => {
    it('offers an input prefilled with the current value', () => {
      renderGridCell(<TextCell { ...buildGridCellProps({ value: 'Hello' }) } />, { editMode: true })

      expect(screen.getByRole('textbox')).toHaveValue('Hello')
    })

    it('saves the typed value on Enter and leaves edit mode', () => {
      const onUpdateCellData = jest.fn()
      const { editModeChanges } = renderGridCell(
        <TextCell { ...buildGridCellProps({ value: 'Hello', columnId: 'title', rowIndex: 3, rowOriginal: { id: 9 }, onUpdateCellData }) } />,
        { editMode: true }
      )

      fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Hello world' } })
      fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter' })

      expect(onUpdateCellData).toHaveBeenCalledWith({
        rowIndex: 3,
        columnId: 'title',
        value: 'Hello world',
        rowData: { id: 9 },
        meta: undefined
      })
      expect(editModeChanges).toHaveBeenLastCalledWith(false)
      expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    })

    it('saves on blur as well', () => {
      const onUpdateCellData = jest.fn()
      renderGridCell(<TextCell { ...buildGridCellProps({ value: 'Hello', onUpdateCellData }) } />, { editMode: true })

      fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Bye' } })
      fireEvent.blur(screen.getByRole('textbox'))

      expect(onUpdateCellData).toHaveBeenCalledWith(expect.objectContaining({ value: 'Bye' }))
    })

    it('does not save on other keys', () => {
      const onUpdateCellData = jest.fn()
      renderGridCell(<TextCell { ...buildGridCellProps({ value: 'Hello', onUpdateCellData }) } />, { editMode: true })

      fireEvent.keyDown(screen.getByRole('textbox'), { key: 'a' })

      expect(onUpdateCellData).not.toHaveBeenCalled()
    })

    it('focuses the input when edit mode starts', () => {
      renderGridCell(<TextCell { ...buildGridCellProps({ value: 'Hello' }) } />, { editMode: true })

      expect(screen.getByRole('textbox')).toHaveFocus()
    })
  })
})
