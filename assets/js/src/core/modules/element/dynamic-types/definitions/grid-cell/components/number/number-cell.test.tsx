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
import { NumberCell, type NumberCellConfig } from './number-cell'

const onUpdate = jest.fn()
const disableEditMode = jest.fn()
let isInEditMode = true

jest.mock('@Pimcore/components/grid/edit-mode/use-edit-mode', () => ({
  useEditMode: () => ({ isInEditMode, disableEditMode, fireOnUpdateCellDataEvent: onUpdate })
}))
jest.mock('@Pimcore/utils/number', () => ({
  getDecimalSeparator: () => '.',
  formatNumber: ({ value }: { value: number }) => `formatted(${value})`
}))

const renderCell = (cellValue: unknown, config?: NumberCellConfig): HTMLElement => {
  const { container } = render(
    <NumberCell
      { ...({ column: { columnDef: { meta: { config } } }, getValue: () => cellValue } as any) }
    />
  )

  return container
}

const getInput = (container: HTMLElement): HTMLInputElement => container.querySelector('input')!

const typeAndSave = (input: HTMLInputElement, text: string, save: 'enter' | 'blur'): void => {
  fireEvent.focus(input)
  fireEvent.change(input, { target: { value: text } })

  if (save === 'enter') {
    fireEvent.keyDown(input, { key: 'Enter', code: 'Enter', keyCode: 13 })
  } else {
    fireEvent.blur(input)
  }
}

describe('NumberCell editing', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    isInEditMode = true
  })

  it('rounds to the configured precision when saving with Enter', () => {
    const input = getInput(renderCell(1961, { precision: 0 }))

    typeAndSave(input, '1961.4', 'enter')

    expect(onUpdate).toHaveBeenCalledWith(1961)
    expect(disableEditMode).toHaveBeenCalled()
  })

  it('clamps to min and max when saving with Enter', () => {
    const input = getInput(renderCell(5, { min: 0, max: 10 }))

    typeAndSave(input, '42', 'enter')

    expect(onUpdate).toHaveBeenCalledWith(10)
  })

  it('saves the typed value on blur', () => {
    const input = getInput(renderCell(5, { precision: 2 }))

    typeAndSave(input, '7.129', 'blur')

    expect(onUpdate).toHaveBeenCalledWith(7.13)
  })

  it('coerces a numeric string cell value, so the constraints still apply', () => {
    // classification store values can arrive as strings
    const input = getInput(renderCell('20', { min: 0, max: 10 }))

    expect(input.value).toBe('20')

    fireEvent.keyDown(input, { key: 'Enter', code: 'Enter', keyCode: 13 })

    expect(onUpdate).toHaveBeenCalledWith(10)
  })

  it('keeps an empty value as null', () => {
    const input = getInput(renderCell(null))

    fireEvent.keyDown(input, { key: 'Enter', code: 'Enter', keyCode: 13 })

    expect(onUpdate).toHaveBeenCalledWith(null)
  })
})

describe('NumberCell display', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    isInEditMode = false
  })

  it('formats numbers locale-aware', () => {
    const container = renderCell(12.4)

    expect(container.textContent).toBe('formatted(12.4)')
  })

  it('formats numeric strings locale-aware as well', () => {
    const container = renderCell('12.4')

    expect(container.textContent).toBe('formatted(12.4)')
  })

  it('renders nonnumeric values as plain text', () => {
    const container = renderCell('n/a')

    expect(container.textContent).toBe('n/a')
  })
})
