/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { type FormInstance } from 'antd'
import { DynamicTypeObjectDataAbstractNumeric, type AbstractNumericObjectDataDefinition } from './dynamic-type-object-data-abstract-numeric'

// The base type pulls in the whole dynamic-type registry; the numeric rules need none of it.
jest.mock('../../dynamic-type-object-data-abstract', () => ({
  DynamicTypeObjectDataAbstract: class DynamicTypeObjectDataAbstract {
    readonly isTestBase = true
  }
}))
jest.mock('@Pimcore/components/input-number/input-number', () => ({ InputNumber: () => null }))

class NumericType extends DynamicTypeObjectDataAbstractNumeric {
  id = 'numeric'
}

const numeric = new NumericType()

const definition = (overrides: Partial<AbstractNumericObjectDataDefinition> = {}): AbstractNumericObjectDataDefinition => {
  const props: Partial<AbstractNumericObjectDataDefinition> = {
    minValue: null,
    maxValue: null,
    decimalPrecision: null,
    ...overrides
  }
  return props as AbstractNumericObjectDataDefinition
}

const formWith = (value: unknown): { form: FormInstance, setFieldValue: jest.Mock } => {
  const setFieldValue = jest.fn()
  const form: Partial<FormInstance> = { getFieldValue: () => value, setFieldValue }
  return { form: form as FormInstance, setFieldValue }
}

describe('DynamicTypeObjectDataAbstractNumeric', () => {
  describe('input limits', () => {
    it('passes min, max, precision and step through', () => {
      expect(numeric.getObjectDataComponentProps(definition({ minValue: -5, maxValue: 10, decimalPrecision: 2, increment: 0.5 }))).toEqual({
        inherited: undefined,
        disabled: false,
        min: -5,
        max: 10,
        precision: 2,
        step: 0.5
      })
    })

    it('leaves unset limits open', () => {
      expect(numeric.getObjectDataComponentProps(definition())).toEqual(expect.objectContaining({
        min: undefined, max: undefined, precision: undefined, step: undefined
      }))
    })

    it('allows no decimals for an integer field, whatever its precision', () => {
      expect(numeric.getObjectDataComponentProps(definition({ integer: true, decimalPrecision: 3 })).precision).toBe(0)
    })

    it('disables a non-editable field and marks an inherited one', () => {
      expect(numeric.getObjectDataComponentProps(definition({ noteditable: true, inherited: true }))).toEqual(expect.objectContaining({ disabled: true, inherited: true }))
    })

    describe('an unsigned field', () => {
      it('cannot go below 0, even without a minimum', () => {
        expect(numeric.getObjectDataComponentProps(definition({ unsigned: true })).min).toBe(0)
        expect(numeric.getObjectDataComponentProps(definition({ unsigned: true, minValue: -10 })).min).toBe(0)
      })

      it('keeps a positive minimum', () => {
        expect(numeric.getObjectDataComponentProps(definition({ unsigned: true, minValue: 3 })).min).toBe(3)
      })

      it('keeps the maximum open when none is set, and clamps a negative one to 0', () => {
        expect(numeric.getObjectDataComponentProps(definition({ unsigned: true })).max).toBeUndefined()
        expect(numeric.getObjectDataComponentProps(definition({ unsigned: true, maxValue: -4 })).max).toBe(0)
      })
    })
  })

  it('shows a version value read-only with the same limits', () => {
    expect(numeric.getVersionObjectDataComponentProps(definition({ value: 7, unsigned: true, integer: true }))).toEqual({
      inherited: undefined,
      disabled: true,
      min: 0,
      max: undefined,
      defaultValue: 7,
      precision: 0,
      step: undefined,
      value: 7
    })
  })

  describe('default value', () => {
    it.each([null, undefined, ''])('is set for an empty field (%p)', (current) => {
      const { form, setFieldValue } = formWith(current)

      numeric.handleDefaultValue(definition({ defaultValue: 5 }), form, ['price'])

      expect(setFieldValue).toHaveBeenCalledWith(['price'], 5)
    })

    it.each([0, '0', 20, '20'])('keeps an existing value %p', (current) => {
      const { form, setFieldValue } = formWith(current)

      numeric.handleDefaultValue(definition({ defaultValue: 5 }), form, ['price'])

      expect(setFieldValue).not.toHaveBeenCalled()
    })

    it.each([null, undefined])('is not applied without a numeric default (%p)', (defaultValue) => {
      const { form, setFieldValue } = formWith(null)

      numeric.handleDefaultValue(definition({ defaultValue }), form, ['price'])

      expect(setFieldValue).not.toHaveBeenCalled()
    })
  })
})
