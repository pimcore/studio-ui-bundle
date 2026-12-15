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
import { CheckboxCell } from './checkbox-cell'

const renderCheckboxCell = (value: unknown, meta: Record<string, unknown> = {}, onUpdateCellData = jest.fn()): ReturnType<typeof renderGridCell> =>
  renderGridCell(<CheckboxCell { ...buildGridCellProps({ value, meta, onUpdateCellData }) } />)

describe('CheckboxCell', () => {
  it.each([
    [true, true],
    [false, false]
  ])('renders %s as a checkbox that is checked: %s', (value, checked) => {
    renderCheckboxCell(value)

    if (checked) {
      expect(screen.getByRole('checkbox')).toBeChecked()
    } else {
      expect(screen.getByRole('checkbox')).not.toBeChecked()
    }
  })

  it('saves the toggled state directly, without entering edit mode', () => {
    const onUpdateCellData = jest.fn()
    const { editModeChanges } = renderCheckboxCell(false, {}, onUpdateCellData)

    fireEvent.click(screen.getByRole('checkbox'))

    expect(onUpdateCellData).toHaveBeenCalledWith(expect.objectContaining({ value: true }))
    expect(editModeChanges).not.toHaveBeenCalled()
  })

  it('saves false when a checked box is unticked', () => {
    const onUpdateCellData = jest.fn()
    renderCheckboxCell(true, {}, onUpdateCellData)

    fireEvent.click(screen.getByRole('checkbox'))

    expect(onUpdateCellData).toHaveBeenCalledWith(expect.objectContaining({ value: false }))
  })

  it('is disabled only when the column is explicitly not editable', () => {
    renderCheckboxCell(true, { editable: false })
    expect(screen.getByRole('checkbox')).toBeDisabled()
  })

  it('stays enabled when the column does not say', () => {
    renderCheckboxCell(true)
    expect(screen.getByRole('checkbox')).toBeEnabled()
  })

  it.each([
    [undefined, null],
    [{ align: 'left' }, null],
    [{ align: 'center' }, 'style-align-center'],
    [{ align: 'right' }, 'style-align-right']
  ])('aligns per column config %j', (config, alignClass) => {
    const { container } = renderCheckboxCell(true, { config })
    const content = container.querySelector('.default-cell__content')!

    expect(content.className.split(' ').filter((name) => name.startsWith('style-align'))).toEqual(alignClass === null ? [] : [alignClass])
  })
})
