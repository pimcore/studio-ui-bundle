/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

jest.mock('i18next', () => ({ t: (key: string) => key }))

jest.mock('@Pimcore/components/flex/flex', () => ({
  Flex: ({ children }: { children: React.ReactNode }) => <div>{children}</div>
}))

// The setting select has no placeholder, the unit select has one — that tells them apart.
jest.mock('@Pimcore/components/select/select', () => ({
  Select: ({ options, onChange, value, defaultValue, placeholder }: {
    options: Array<{ label: string, value: string }>
    onChange: (value: string) => void
    value?: string
    defaultValue?: string
    placeholder?: string
  }) => (
    <select
      data-testid={ placeholder === undefined ? 'setting-select' : 'unit-select' }
      onChange={ (event) => { onChange(event.target.value) } }
      value={ value ?? defaultValue ?? '' }
    >
      <option value="">{placeholder ?? ''}</option>
      {options.map((option) => (
        <option
          key={ option.value }
          value={ option.value }
        >{option.label}</option>
      ))}
    </select>
  )
}))

jest.mock('@Pimcore/components/input-number/input-number', () => ({
  InputNumber: ({ onChange, value, placeholder }: {
    onChange: (value: number | null) => void
    value: number | null
    placeholder?: string
  }) => (
    <input
      data-testid={ placeholder ?? 'value-input' }
      onChange={ (event) => { onChange(event.target.value === '' ? null : Number(event.target.value)) } }
      value={ value ?? '' }
    />
  )
}))

const mockGetSelectOptions = jest.fn((validUnits?: string[]) => [
  { value: 'mm', label: 'mm' },
  { value: 'cm', label: 'cm' }
])
jest.mock('@sdk/modules/data-object', () => ({
  useQuantityValueUnits: () => ({ getSelectOptions: mockGetSelectOptions })
}))

// eslint-disable-next-line import/first
import React from 'react'
// eslint-disable-next-line import/first
import { fireEvent, render, screen } from '@testing-library/react'
// eslint-disable-next-line import/first
import { DynamicFilterProvider } from '@Pimcore/components/dynamic-filter/provider/dynamic-filter-provider'
// eslint-disable-next-line import/first
import { DynamicTypeFieldFilterQuantityValueComponent } from './dynamic-type-field-filter-quantity-value-component'

const renderFilter = (data: unknown = null, config?: unknown): jest.Mock => {
  const onChange = jest.fn()
  render(
    <DynamicFilterProvider
      config={ config }
      data={ data }
      id="test"
      onChange={ onChange }
      translationKey="test"
      type="test"
    >
      <DynamicTypeFieldFilterQuantityValueComponent />
    </DynamicFilterProvider>
  )

  return onChange
}

describe('DynamicTypeFieldFilterQuantityValueComponent', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('starts on the "is" comparison with one empty value input', () => {
    renderFilter()

    expect(screen.getByTestId('setting-select')).toHaveValue('is')
    expect(screen.getByTestId('value-input')).toHaveValue('')
    expect(screen.queryByTestId('grid.filter.from')).not.toBeInTheDocument()
    expect(screen.queryByTestId('grid.filter.to')).not.toBeInTheDocument()
  })

  describe('switching the comparison carries the entered value over', () => {
    it('moves the exact value into the upper bound for "less"', () => {
      const onChange = renderFilter({ setting: 'is', is: 5, from: null, to: null, unitId: 'mm' })

      fireEvent.change(screen.getByTestId('setting-select'), { target: { value: 'less' } })

      expect(onChange).toHaveBeenCalledWith({ setting: 'less', from: null, to: 5, is: null, unitId: 'mm' })
    })

    it('moves the exact value into the lower bound for "more"', () => {
      const onChange = renderFilter({ setting: 'is', is: 5, from: null, to: null, unitId: null })

      fireEvent.change(screen.getByTestId('setting-select'), { target: { value: 'more' } })

      expect(onChange).toHaveBeenCalledWith({ setting: 'more', from: 5, to: null, is: null, unitId: null })
    })

    it('moves a bound back into the exact value for "is"', () => {
      const onChange = renderFilter({ setting: 'less', is: null, from: null, to: 7, unitId: null })

      fireEvent.change(screen.getByTestId('setting-select'), { target: { value: 'is' } })

      expect(onChange).toHaveBeenCalledWith({ setting: 'is', from: null, to: null, is: 7, unitId: null })
    })

    it('seeds the range from the exact value for "between" and keeps the upper bound', () => {
      const onChange = renderFilter({ setting: 'is', is: 5, from: null, to: 9, unitId: null })

      fireEvent.change(screen.getByTestId('setting-select'), { target: { value: 'between' } })

      expect(onChange).toHaveBeenCalledWith({ setting: 'between', from: 5, to: 9, is: null, unitId: null })
    })
  })

  describe('entering values', () => {
    it('writes the exact value for "is"', () => {
      const onChange = renderFilter()

      fireEvent.change(screen.getByTestId('value-input'), { target: { value: '42' } })

      expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ setting: 'is', is: 42 }))
    })

    it('writes the upper bound for "less"', () => {
      const onChange = renderFilter({ setting: 'less', is: null, from: null, to: null, unitId: null })

      fireEvent.change(screen.getByTestId('value-input'), { target: { value: '10' } })

      expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ setting: 'less', to: 10 }))
    })

    it('writes the lower bound for "more"', () => {
      const onChange = renderFilter({ setting: 'more', is: null, from: null, to: null, unitId: null })

      fireEvent.change(screen.getByTestId('value-input'), { target: { value: '3' } })

      expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ setting: 'more', from: 3 }))
    })

    it('offers both bounds for "between" and keeps the other bound on edit', () => {
      const onChange = renderFilter({ setting: 'between', is: null, from: 1, to: 9, unitId: 'cm' })

      fireEvent.change(screen.getByTestId('grid.filter.from'), { target: { value: '2' } })
      expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ from: 2, to: 9, unitId: 'cm' }))

      fireEvent.change(screen.getByTestId('grid.filter.to'), { target: { value: '8' } })
      expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ from: 2, to: 8 }))
    })
  })

  describe('displayed value', () => {
    it.each([
      ['is', { setting: 'is', is: 5, from: 1, to: 9 }, 5],
      ['less', { setting: 'less', is: null, from: 1, to: 9 }, 9],
      ['more', { setting: 'more', is: null, from: 1, to: 9 }, 1]
    ])('shows the %s value in the single input', (_setting, data, expected) => {
      renderFilter({ ...data, unitId: null })

      expect(screen.getByTestId('value-input')).toHaveValue(String(expected))
    })
  })

  describe('unit selection', () => {
    it('offers the units allowed by the field definition', () => {
      renderFilter(null, { fieldDefinition: { validUnits: ['mm', 'cm'] } })

      expect(mockGetSelectOptions).toHaveBeenCalledWith(['mm', 'cm'])
    })

    it('offers all units when the field definition does not restrict them', () => {
      renderFilter()

      expect(mockGetSelectOptions).toHaveBeenCalledWith(undefined)
    })

    it('stores the selected unit next to the entered value', () => {
      const onChange = renderFilter({ setting: 'is', is: 5, from: null, to: null, unitId: null })

      fireEvent.change(screen.getByTestId('unit-select'), { target: { value: 'cm' } })

      expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ is: 5, unitId: 'cm' }))
    })
  })
})
