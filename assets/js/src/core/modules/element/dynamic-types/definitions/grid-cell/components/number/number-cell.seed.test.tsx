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
import { NumberCell } from './number-cell'

const onUpdate = jest.fn()
const disableEditMode = jest.fn()
let editModeInitialValue: string | null = null
let decimalSeparator = '.'

jest.mock('@Pimcore/components/grid/edit-mode/use-edit-mode', () => ({
  useEditMode: () => ({ isInEditMode: true, editModeInitialValue, disableEditMode, fireOnUpdateCellDataEvent: onUpdate })
}))
jest.mock('@Pimcore/utils/number', () => ({
  getDecimalSeparator: () => decimalSeparator
}))

const renderCell = (cellValue: unknown): HTMLInputElement => {
  const { container } = render(
    <NumberCell
      { ...({ column: { columnDef: { meta: {} } }, getValue: () => cellValue } as any) }
    />
  )

  return container.querySelector('input')!
}

describe('NumberCell type-to-edit seeding', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    editModeInitialValue = null
    decimalSeparator = '.'
  })

  it('replaces the value with a typed digit', () => {
    editModeInitialValue = '5'
    const input = renderCell(1961)

    expect(input.value).toBe('5')

    fireEvent.keyDown(input, { key: 'Enter', code: 'Enter', keyCode: 13 })

    expect(onUpdate).toHaveBeenCalledWith(5)
  })

  it('starts a negative number from a typed minus', () => {
    editModeInitialValue = '-'
    const input = renderCell(1961)

    fireEvent.change(input, { target: { value: '-4' } })
    fireEvent.keyDown(input, { key: 'Enter', code: 'Enter', keyCode: 13 })

    expect(onUpdate).toHaveBeenCalledWith(-4)
  })

  it('does not save an uncommitted minus prefix', () => {
    editModeInitialValue = '-'
    const input = renderCell(1961)

    fireEvent.keyDown(input, { key: 'Enter', code: 'Enter', keyCode: 13 })

    expect(onUpdate).not.toHaveBeenCalled()
    expect(disableEditMode).toHaveBeenCalled()
  })

  it.each(['.', ','])('accepts "%s" as the starting decimal prefix in a comma locale', (character) => {
    // the number input accepts '.' as a numeric character in every locale
    decimalSeparator = ','
    editModeInitialValue = character
    const input = renderCell(1961)

    expect(input.value).toBe(character)

    fireEvent.keyDown(input, { key: 'Enter', code: 'Enter', keyCode: 13 })

    // an uncommitted prefix alone is never saved
    expect(onUpdate).not.toHaveBeenCalled()
    expect(disableEditMode).toHaveBeenCalled()
  })

  it('keeps the current value for other characters', () => {
    editModeInitialValue = 'x'
    const input = renderCell(1961)

    fireEvent.keyDown(input, { key: 'Enter', code: 'Enter', keyCode: 13 })

    expect(onUpdate).toHaveBeenCalledWith(1961)
  })
})
