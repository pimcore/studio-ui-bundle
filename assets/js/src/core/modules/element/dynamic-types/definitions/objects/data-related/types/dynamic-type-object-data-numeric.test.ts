/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

jest.mock('@Pimcore/app/depency-injection', () => ({ container: { get: jest.fn() } }))
jest.mock('@Pimcore/app/config/services/service-ids', () => ({ serviceIds: {} }))
jest.mock('@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/dynamic-type-object-data-abstract', () => ({
  // the abstract base and its component tree are not what is under test
  DynamicTypeObjectDataAbstract: class DynamicTypeObjectDataAbstract { gridCellEditMode = 'default' }
}))
jest.mock('@Pimcore/components/input-number/input-number', () => ({ InputNumber: () => null }))

const { DynamicTypeObjectDataNumeric } = jest.requireActual('./dynamic-type-object-data-numeric')

describe('DynamicTypeObjectDataNumeric.canReadValue', () => {
  const type = new DynamicTypeObjectDataNumeric()

  it.each([20, '20', 0, '0', null, undefined, ''])('reads %p', (value) => {
    expect(type.canReadValue(value)).toBe(true)
  })

  it.each(['Unit 1', {}, [], true, NaN, Infinity])('does not read %p', (value) => {
    expect(type.canReadValue(value)).toBe(false)
  })
})

describe('DynamicTypeObjectDataNumeric grid cell', () => {
  const numericField = (overrides: Record<string, unknown> = {}): Record<string, unknown> => ({
    name: 'width',
    minValue: null,
    maxValue: null,
    decimalPrecision: null,
    ...overrides
  })

  const getColumnMeta = (objectProps: Record<string, unknown>): any => {
    const dynamicType = new DynamicTypeObjectDataNumeric()

    return dynamicType.getGridCellColumnMeta({
      cellProps: {},
      objectProps
    })
  }

  it('edits in the cell via column meta instead of an edit modal', () => {
    const dynamicType = new DynamicTypeObjectDataNumeric()

    expect(dynamicType.gridCellEditMode).toBe('column-meta')
  })

  it('uses the number grid cell type and is editable by default', () => {
    const meta = getColumnMeta(numericField())

    expect(meta.type).toBe('number')
    expect(meta.editable).toBe(true)
  })

  it('is not editable when the field is noteditable', () => {
    const meta = getColumnMeta(numericField({ noteditable: true }))

    expect(meta.editable).toBe(false)
  })

  it('passes the field constraints to the cell editor', () => {
    const meta = getColumnMeta(numericField({
      minValue: 1,
      maxValue: 100,
      decimalPrecision: 2,
      increment: 5
    }))

    expect(meta.config).toEqual({
      min: 1,
      max: 100,
      precision: 2,
      step: 5
    })
  })

  it('forces integer fields to a precision of 0', () => {
    const meta = getColumnMeta(numericField({ integer: true, decimalPrecision: 2 }))

    expect(meta.config.precision).toBe(0)
  })

  it('clamps the minimum of unsigned fields to 0', () => {
    const meta = getColumnMeta(numericField({ unsigned: true, minValue: -10 }))

    expect(meta.config.min).toBe(0)
  })
})
