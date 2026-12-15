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
import { NumberCell } from './number-cell'

describe('NumberCell', () => {
  describe('display mode', () => {
    it.each([
      ['a number', 12.5, '12.5'],
      ['zero', 0, '0'],
      ['a numeric string as text', '7', '7'],
      ['nothing for null', null, '']
    ])('shows %s', (_label, value, expected) => {
      const { container } = renderGridCell(<NumberCell { ...buildGridCellProps({ value }) } />)

      expect(container.querySelector('.default-cell__content')?.textContent).toBe(expected)
      expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument()
    })
  })

  describe('edit mode', () => {
    it('offers a number input prefilled with the current value and focuses it', () => {
      renderGridCell(<NumberCell { ...buildGridCellProps({ value: 12 }) } />, { editMode: true })

      expect(screen.getByRole('spinbutton')).toHaveValue('12')
      expect(screen.getByRole('spinbutton')).toHaveFocus()
    })

    it('saves the changed number on Enter and leaves edit mode', () => {
      const onUpdateCellData = jest.fn()
      const { editModeChanges } = renderGridCell(
        <NumberCell { ...buildGridCellProps({ value: 12, columnId: 'price', onUpdateCellData }) } />,
        { editMode: true }
      )

      fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '15' } })
      fireEvent.keyDown(screen.getByRole('spinbutton'), { key: 'Enter' })

      expect(onUpdateCellData).toHaveBeenCalledWith(expect.objectContaining({ columnId: 'price', value: 15 }))
      expect(editModeChanges).toHaveBeenLastCalledWith(false)
    })

    it('saves the unchanged value on blur', () => {
      const onUpdateCellData = jest.fn()
      renderGridCell(<NumberCell { ...buildGridCellProps({ value: 12, onUpdateCellData }) } />, { editMode: true })

      fireEvent.blur(screen.getByRole('spinbutton'))

      expect(onUpdateCellData).toHaveBeenCalledWith(expect.objectContaining({ value: 12 }))
    })

    it('saves null once the input was cleared', () => {
      const onUpdateCellData = jest.fn()
      renderGridCell(<NumberCell { ...buildGridCellProps({ value: 12, onUpdateCellData }) } />, { editMode: true })

      fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '' } })
      fireEvent.blur(screen.getByRole('spinbutton'))

      expect(onUpdateCellData).toHaveBeenCalledWith(expect.objectContaining({ value: null }))
    })

    // The defaultValue guard against non-numeric values is shadowed by the controlled `value`
    // (seeded from the raw cell value), so a non-numeric value reaches the input and is written
    // back unchanged on blur.
    it('passes a non-numeric value through unchanged when left without editing', () => {
      const onUpdateCellData = jest.fn()
      renderGridCell(<NumberCell { ...buildGridCellProps({ value: 'n/a', onUpdateCellData }) } />, { editMode: true })

      expect(screen.getByRole('spinbutton')).toHaveValue('n/a')

      fireEvent.blur(screen.getByRole('spinbutton'))

      expect(onUpdateCellData).toHaveBeenCalledWith(expect.objectContaining({ value: 'n/a' }))
    })
  })
})
