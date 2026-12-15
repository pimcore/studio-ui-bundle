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
import { RadioCell } from './radio-cell'

const renderRadioCell = (value: unknown, meta: Record<string, unknown> = {}, onUpdateCellData = jest.fn()): ReturnType<typeof renderGridCell> =>
  renderGridCell(<RadioCell { ...buildGridCellProps({ value, meta, onUpdateCellData }) } />)

describe('RadioCell', () => {
  it('renders a true value as a selected radio', () => {
    renderRadioCell(true)
    expect(screen.getByRole('radio')).toBeChecked()
  })

  it('renders a false value as an unselected radio', () => {
    renderRadioCell(false)
    expect(screen.getByRole('radio')).not.toBeChecked()
  })

  it('saves true when an unselected radio is picked, without entering edit mode', () => {
    const onUpdateCellData = jest.fn()
    const { editModeChanges } = renderRadioCell(false, {}, onUpdateCellData)

    fireEvent.click(screen.getByRole('radio'))

    expect(onUpdateCellData).toHaveBeenCalledWith(expect.objectContaining({ value: true }))
    expect(editModeChanges).not.toHaveBeenCalled()
  })

  // Radio semantics: a selected radio cannot be unselected by clicking it again; the grid owner
  // has to clear the other rows itself.
  it('saves nothing when the selected radio is clicked again', () => {
    const onUpdateCellData = jest.fn()
    renderRadioCell(true, {}, onUpdateCellData)

    fireEvent.click(screen.getByRole('radio'))

    expect(onUpdateCellData).not.toHaveBeenCalled()
  })

  it('is disabled only when the column is explicitly not editable', () => {
    renderRadioCell(false, { editable: false })
    expect(screen.getByRole('radio')).toBeDisabled()
  })

  it('stays enabled when the column does not say', () => {
    renderRadioCell(false)
    expect(screen.getByRole('radio')).toBeEnabled()
  })

  it.each([
    [undefined, null],
    [{ align: 'left' }, null],
    [{ align: 'center' }, 'style-align-center'],
    [{ align: 'right' }, 'style-align-right']
  ])('aligns per column config %j', (config, alignClass) => {
    const { container } = renderRadioCell(true, { config })
    const content = container.querySelector('.default-cell__content')!

    expect(content.className.split(' ').filter((name) => name.startsWith('style-align'))).toEqual(alignClass === null ? [] : [alignClass])
  })
})
