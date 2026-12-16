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
import dayjs from 'dayjs'
import { render, screen } from '@testing-library/react'
import { type FormInstance } from 'antd'
import {
  DateObjectGridCellPreview,
  DynamicTypeObjectDataAbstractDate,
  type AbstractDateObjectDataDefinition,
  isFieldRespectTimezone
} from './dynamic-type-object-data-abstract-date'

// The base type pulls in the whole dynamic-type registry; the date rules need none of it.
jest.mock('../../dynamic-type-object-data-abstract', () => ({
  DynamicTypeObjectDataAbstract: class DynamicTypeObjectDataAbstract {
    readonly isTestBase = true
  }
}))
jest.mock('@Pimcore/components/date-picker/date-picker', () => ({ DatePicker: () => null }))
jest.mock('../../../grid-cell-preview/grid-cell-cell-preview-wrapper/grid-cell-preview-wrapper', () => ({
  GridCellPreviewWrapper: ({ children }: { children: React.ReactNode }) => <span data-testid="preview">{children}</span>
}))

let mockServerTimezone: string | undefined
jest.mock('@Pimcore/modules/app/settings/hooks/use-settings', () => ({
  useSettings: () => ({ timezone: mockServerTimezone })
}))

// The formatters read the user's locale from the store; echo what they are asked for instead.
jest.mock('@Pimcore/utils/date-time', () => ({
  formatDate: (timestamp: unknown, timeZone?: string) => `date(${String(timestamp)}, ${String(timeZone)})`,
  formatDateTime: ({ timestamp, timeZone }: { timestamp: unknown, timeZone?: string }) => `datetime(${String(timestamp)}, ${String(timeZone)})`
}))

class DateType extends DynamicTypeObjectDataAbstractDate {
  id = 'date'
}

const dateType = new DateType()

const formWith = (value: unknown): { form: FormInstance, setFieldValue: jest.Mock } => {
  const setFieldValue = jest.fn()
  const form: Partial<FormInstance> = { getFieldValue: () => value, setFieldValue }
  return { form: form as FormInstance, setFieldValue }
}

const definition = (overrides: Partial<AbstractDateObjectDataDefinition>): AbstractDateObjectDataDefinition =>
  overrides as AbstractDateObjectDataDefinition

describe('DynamicTypeObjectDataAbstractDate', () => {
  describe('default value', () => {
    it.each([1777629600, '2026-05-01'])('seeds the configured default %p into an empty field', (defaultValue) => {
      const { form, setFieldValue } = formWith(null)

      dateType.handleDefaultValue(definition({ defaultValue }), form, ['publishDate'])

      expect(setFieldValue).toHaveBeenCalledWith(['publishDate'], defaultValue)
    })

    it('uses the current date when configured, over a fixed default', () => {
      const { form, setFieldValue } = formWith(null)

      dateType.handleDefaultValue(definition({ useCurrentDate: true, defaultValue: 1 }), form, ['publishDate'])

      const seeded = setFieldValue.mock.calls[0][1] as dayjs.Dayjs
      expect(dayjs.isDayjs(seeded)).toBe(true)
      expect(Math.abs(seeded.diff(dayjs(), 'second'))).toBeLessThan(5)
    })

    it('keeps an existing value', () => {
      const { form, setFieldValue } = formWith(1700000000)

      dateType.handleDefaultValue(definition({ defaultValue: 1 }), form, ['publishDate'])

      expect(setFieldValue).not.toHaveBeenCalled()
    })

    it('does nothing without a default', () => {
      const { form, setFieldValue } = formWith(null)

      dateType.handleDefaultValue(definition({ defaultValue: null }), form, ['publishDate'])

      expect(setFieldValue).not.toHaveBeenCalled()
    })

    // Only an explicit null counts as empty here, unlike the numeric types (null, undefined
    // and '' all do): a date field whose value is undefined never receives its default.
    it.each([undefined, ''])('does not seed a field whose value is %p', (current) => {
      const { form, setFieldValue } = formWith(current)

      dateType.handleDefaultValue(definition({ defaultValue: 1 }), form, ['publishDate'])

      expect(setFieldValue).not.toHaveBeenCalled()
    })
  })

  describe('isFieldRespectTimezone', () => {
    it.each([
      ['a date field stored as a timestamp', 'date', { columnType: 'bigint(20)' }, true],
      ['a date field of unknown storage', 'date', undefined, true],
      ['a date field stored as a date column', 'date', { columnType: 'date' }, false],
      ['a datetime field by default', 'datetime', {}, true],
      ['a datetime field without a definition', 'datetime', null, true],
      ['a datetime field that opts out', 'datetime', { respectTimezone: false }, false],
      ['a datetime field with respectTimezone null', 'datetime', { respectTimezone: null }, true]
    ])('is %s → %p', (_label, fieldType, fieldDefinition, expected) => {
      expect(isFieldRespectTimezone(fieldType, fieldDefinition)).toBe(expected)
    })
  })

  describe('grid cell preview', () => {
    beforeEach(() => { mockServerTimezone = 'Europe/Vienna' })

    it('shows a timezone-respecting date in the browser timezone', () => {
      render(<DateObjectGridCellPreview
        respectTimezone
        value={ 1777629600 }
             />)

      expect(screen.getByTestId('preview')).toHaveTextContent('date(1777629600, undefined)')
    })

    it('shows a wall-clock date in the server timezone', () => {
      render(<DateObjectGridCellPreview
        respectTimezone={ false }
        value="2026-05-01"
             />)

      expect(screen.getByTestId('preview')).toHaveTextContent('date(2026-05-01, Europe/Vienna)')
    })

    it('falls back to the browser timezone when the server timezone is unknown', () => {
      mockServerTimezone = ''
      render(<DateObjectGridCellPreview
        respectTimezone={ false }
        value={ 1 }
             />)

      expect(screen.getByTestId('preview')).toHaveTextContent('date(1, undefined)')
    })

    it('includes the time when asked to', () => {
      render(<DateObjectGridCellPreview
        respectTimezone={ false }
        showTime
        value={ 1 }
             />)

      expect(screen.getByTestId('preview')).toHaveTextContent('datetime(1, Europe/Vienna)')
    })

    it.each([null, undefined, { a: 1 }])('is empty for %p', (value) => {
      render(<DateObjectGridCellPreview
        respectTimezone
        value={ value }
             />)

      expect(screen.getByTestId('preview')).toBeEmptyDOMElement()
    })
  })
})
