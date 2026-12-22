/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

jest.mock('../../components/dynamic-type-field-filter-multiselect-component', () => ({
  DynamicTypeFieldFilterMultiselectComponent: () => null
}))

// eslint-disable-next-line import/first
import { DynamicTypeFieldFilterMultiselect } from './dynamic-type-field-filter-multiselect'
// eslint-disable-next-line import/first
import { type FieldFilter } from '@Pimcore/modules/element/listing/decorators/general-filters/context-layer/provider/field-filters/field-filters-provider'

const options = [{ key: 'admin', value: 2 }, { key: 'editor', value: 5 }]

const transform = (fieldDefinition: Record<string, unknown>, filterValue: unknown = [2, 5]): Record<string, any> =>
  new DynamicTypeFieldFilterMultiselect().transformFilterToApiRequest({
    key: 'pimcoreUser',
    type: 'select',
    filterValue,
    meta: { fieldDefinition, filters: { key: 'data.pimcoreUser' } }
  } as unknown as FieldFilter) as unknown as Record<string, any>

describe('multiselect field filter request', () => {
  it('keeps the select filter for a user column with options under dynamic options', () => {
    const request = transform({ fieldtype: 'user', dynamicOptions: true, options })

    expect(request.type).toBe('system.select')
    expect(request.filterValue).toEqual(['2', '5'])
  })

  it('sends the same request for a user column with the flag false', () => {
    const request = transform({ fieldtype: 'user', dynamicOptions: false, options })

    expect(request.type).toBe('system.select')
    expect(request.filterValue).toEqual(['2', '5'])
  })

  it.each(['select', 'multiselect'])('still rewrites a %s column with options to a string filter under dynamic options', (fieldtype) => {
    const request = transform({ fieldtype, dynamicOptions: true, options })

    expect(request.type).toBe('system.string')
    expect(request.key).toBe('data.pimcoreUser')
  })

  it('rewrites a user column without options to a string filter', () => {
    expect(transform({ fieldtype: 'user', dynamicOptions: true, options: [] }).type).toBe('system.string')
    expect(transform({ fieldtype: 'user', dynamicOptions: true }).type).toBe('system.string')
  })

  it('joins the list of a user column rewritten to a string filter into one comma-separated string', () => {
    expect(transform({ fieldtype: 'user', dynamicOptions: true, options: [] }).filterValue).toBe('2,5')
  })

  it('keeps the filter value of the string rewrite as it is', () => {
    expect(transform({ fieldtype: 'select', dynamicOptions: true }).filterValue).toEqual([2, 5])
  })
})
