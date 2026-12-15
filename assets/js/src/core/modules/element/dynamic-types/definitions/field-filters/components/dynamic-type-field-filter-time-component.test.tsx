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

jest.mock('@Pimcore/components/select/select', () => ({
  Select: ({ options, onChange, value, defaultValue }: {
    options: Array<{ label: string, value: string }>
    onChange: (value: string) => void
    value?: string
    defaultValue?: string
  }) => (
    <select
      data-testid="setting-select"
      onChange={ (event) => { onChange(event.target.value) } }
      value={ value ?? defaultValue ?? '' }
    >
      {options.map((option) => (
        <option
          key={ option.value }
          value={ option.value }
        >{option.label}</option>
      ))}
    </select>
  )
}))

jest.mock('@sdk/components', () => ({
  TimePicker: ({ onChange, value }: { onChange: (value: string | null) => void, value: string | null }) => (
    <input
      data-testid="time-picker"
      onChange={ (event) => { onChange(event.target.value === '' ? null : event.target.value) } }
      value={ value ?? '' }
    />
  )
}))

jest.mock('@Pimcore/components/date-picker/time-range-picker', () => ({
  TimeRangePicker: ({ onChange, value }: { onChange: (value: [string | null, string | null]) => void, value: [string | null, string | null] }) => (
    <input
      data-testid="time-range-picker"
      onChange={ (event) => {
        const [from, to] = event.target.value.split('/')
        onChange([from === '' ? null : from, to === '' || to === undefined ? null : to])
      } }
      value={ `${value[0] ?? ''}/${value[1] ?? ''}` }
    />
  )
}))

// eslint-disable-next-line import/first
import React from 'react'
// eslint-disable-next-line import/first
import { fireEvent, render, screen } from '@testing-library/react'
// eslint-disable-next-line import/first
import { DynamicFilterProvider } from '@Pimcore/components/dynamic-filter/provider/dynamic-filter-provider'
// eslint-disable-next-line import/first
import { DynamicTypeFieldFilterTimeComponent, type DateValue } from './dynamic-type-field-filter-time-component'

const renderFilter = (data: DateValue | null = null): jest.Mock => {
  const onChange = jest.fn()
  render(
    <DynamicFilterProvider
      data={ data }
      id="test"
      onChange={ onChange }
      translationKey="test"
      type="test"
    >
      <DynamicTypeFieldFilterTimeComponent />
    </DynamicFilterProvider>
  )

  return onChange
}

const value = (overrides: Partial<DateValue>): DateValue => ({
  setting: 'on' as DateValue['setting'],
  from: null,
  to: null,
  on: null,
  ...overrides
})

describe('DynamicTypeFieldFilterTimeComponent', () => {
  it('starts on the "on" comparison with a single empty time picker', () => {
    renderFilter()

    expect(screen.getByTestId('setting-select')).toHaveValue('on')
    expect(screen.getByTestId('time-picker')).toHaveValue('')
    expect(screen.queryByTestId('time-range-picker')).not.toBeInTheDocument()
  })

  describe('switching the comparison carries the entered time over', () => {
    it('moves the exact time into the upper bound for "before"', () => {
      const onChange = renderFilter(value({ setting: 'on' as DateValue['setting'], on: '10:30' }))

      fireEvent.change(screen.getByTestId('setting-select'), { target: { value: 'before' } })

      expect(onChange).toHaveBeenCalledWith({ setting: 'before', from: null, to: '10:30', on: null })
    })

    it('moves the exact time into the lower bound for "after"', () => {
      const onChange = renderFilter(value({ setting: 'on' as DateValue['setting'], on: '10:30' }))

      fireEvent.change(screen.getByTestId('setting-select'), { target: { value: 'after' } })

      expect(onChange).toHaveBeenCalledWith({ setting: 'after', from: '10:30', to: null, on: null })
    })

    it('moves a bound back into the exact time for "on"', () => {
      const onChange = renderFilter(value({ setting: 'before' as DateValue['setting'], to: '12:00' }))

      fireEvent.change(screen.getByTestId('setting-select'), { target: { value: 'on' } })

      expect(onChange).toHaveBeenCalledWith({ setting: 'on', from: null, to: null, on: '12:00' })
    })

    it('seeds the range from the exact time for "between" and keeps the upper bound', () => {
      const onChange = renderFilter(value({ setting: 'on' as DateValue['setting'], on: '10:30', to: '18:00' }))

      fireEvent.change(screen.getByTestId('setting-select'), { target: { value: 'between' } })

      expect(onChange).toHaveBeenCalledWith({ setting: 'between', from: '10:30', to: '18:00', on: null })
    })
  })

  describe('entering times', () => {
    it.each([
      ['on', 'on'],
      ['before', 'to'],
      ['after', 'from']
    ])('writes the time of the %s comparison into "%s" and clears the other fields', (setting, field) => {
      const onChange = renderFilter(value({ setting: setting as DateValue['setting'], on: '09:00', from: '09:00', to: '09:00' }))

      fireEvent.change(screen.getByTestId('time-picker'), { target: { value: '11:45' } })

      expect(onChange).toHaveBeenCalledWith({
        setting,
        on: field === 'on' ? '11:45' : null,
        from: field === 'from' ? '11:45' : null,
        to: field === 'to' ? '11:45' : null
      })
    })

    it('keeps the other bound when one side of the range changes', () => {
      const onChange = renderFilter(value({ setting: 'between' as DateValue['setting'], from: '08:00', to: '17:00' }))

      fireEvent.change(screen.getByTestId('time-range-picker'), { target: { value: '09:15/' } })

      expect(onChange).toHaveBeenCalledWith({ setting: 'between', from: '09:15', to: '17:00', on: null })
    })
  })

  describe('displayed time', () => {
    it.each([
      ['on', value({ setting: 'on' as DateValue['setting'], on: '10:00', from: '08:00', to: '18:00' }), '10:00'],
      ['before', value({ setting: 'before' as DateValue['setting'], on: null, from: '08:00', to: '18:00' }), '18:00'],
      ['after', value({ setting: 'after' as DateValue['setting'], on: null, from: '08:00', to: '18:00' }), '08:00']
    ])('shows the %s time in the single picker', (_setting, data, expected) => {
      renderFilter(data)

      expect(screen.getByTestId('time-picker')).toHaveValue(expected)
    })

    it('shows both bounds in the range picker', () => {
      renderFilter(value({ setting: 'between' as DateValue['setting'], from: '08:00', to: '18:00' }))

      expect(screen.getByTestId('time-range-picker')).toHaveValue('08:00/18:00')
    })
  })
})
