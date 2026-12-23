/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { container } from '@sdk/app'
import { DynamicTypeFieldFilterClassificationStore } from './dynamic-type-field-filter-classification-store'
import { type FieldFilter } from '@Pimcore/modules/element/listing/decorators/general-filters/context-layer/provider/field-filters/field-filters-provider'

jest.mock('@sdk/app', () => ({
  container: {
    get: jest.fn()
  },
  serviceIds: {
    'DynamicTypes/ObjectDataRegistry': 'DynamicTypes/ObjectDataRegistry'
  }
}))

describe('DynamicTypeFieldFilterClassificationStore', () => {
  it('does not mutate the input filter and returns a classification-store-prefixed type', () => {
    const dynamicTypeFieldFilterType = {
      transformFilterToApiRequest: jest.fn().mockReturnValue({ filterValue: 'foo' }),
      getFieldFilterType: jest.fn().mockReturnValue('system.select')
    }

    ;(container.get as jest.Mock).mockReturnValue({
      hasDynamicType: () => true,
      getDynamicType: () => ({ dynamicTypeFieldFilterType })
    })

    const filter: FieldFilter = {
      key: 'TestClassificationStoreFilter',
      type: 'dataobject.classificationstore',
      filterValue: 'foo',
      locale: null,
      meta: { fieldDefinition: { fieldtype: 'select' }, keyId: 7, groupId: 4, translationKey: 'Type' }
    }

    const result = new DynamicTypeFieldFilterClassificationStore().transformFilterToApiRequest(filter)

    expect(filter.type).toBe('dataobject.classificationstore')
    expect(result.type).toBe('classificationstore.select')
    expect(result.filterValue).toEqual({ value: 'foo', keyId: 7, groupId: 4 })
  })

  it('transforms the request of a multiValue key as its delegate does, re-typed to classificationstore', () => {
    const transformFilterToApiRequest = jest.fn().mockReturnValue({ filterValue: 'foo' })
    const getDynamicType = jest.fn(() => ({
      dynamicTypeFieldFilterType: { transformFilterToApiRequest, getFieldFilterType: () => 'dataobject.input' }
    }))

    ;(container.get as jest.Mock).mockReturnValue({ hasDynamicType: () => true, getDynamicType })

    const filter: FieldFilter = {
      key: 'TestClassificationStoreFilter',
      type: 'dataobject.classificationstore',
      filterValue: 'foo',
      locale: null,
      meta: { fieldDefinition: { fieldtype: 'multiValue', delegateDatatype: 'input' }, keyId: 7, groupId: 4, translationKey: 'Type' }
    }

    const result = new DynamicTypeFieldFilterClassificationStore().transformFilterToApiRequest(filter)

    expect(getDynamicType).toHaveBeenCalledWith('input')
    expect(result.type).toBe('classificationstore.input')
    expect(result.filterValue).toEqual({ value: 'foo', keyId: 7, groupId: 4 })
  })

  // The index holds a declared variant under its own entry, so the request has to name the one it reads.
  it('sends the variant a filter row addresses, and nothing for the default slot', () => {
    const dynamicTypeFieldFilterType = {
      transformFilterToApiRequest: jest.fn().mockReturnValue({ filterValue: 'foo' }),
      getFieldFilterType: jest.fn().mockReturnValue('dataobject.input')
    }

    ;(container.get as jest.Mock).mockReturnValue({
      hasDynamicType: () => true,
      getDynamicType: () => ({ dynamicTypeFieldFilterType })
    })

    const meta = { fieldDefinition: { fieldtype: 'multiValue', delegateDatatype: 'input' }, keyId: 7, groupId: 4, translationKey: 'Type' }
    const filter: FieldFilter = {
      key: 'TestClassificationStoreFilter',
      type: 'dataobject.classificationstore',
      filterValue: 'foo',
      locale: null,
      meta: { ...meta, variant: 'Metric' }
    }
    const subject = new DynamicTypeFieldFilterClassificationStore()

    expect(subject.transformFilterToApiRequest(filter).filterValue)
      .toEqual({ value: 'foo', keyId: 7, groupId: 4, variant: 'Metric' })
    expect(subject.transformFilterToApiRequest({ ...filter, meta: { ...meta, variant: null } }).filterValue)
      .toEqual({ value: 'foo', keyId: 7, groupId: 4 })
  })

  // The anchor group alone would narrow the search to it; the scope is what widens it, and says how.
  it('sends the group scope beside the anchor group, and nothing for a per-group filter', () => {
    const dynamicTypeFieldFilterType = {
      transformFilterToApiRequest: jest.fn().mockReturnValue({ filterValue: 'foo' }),
      getFieldFilterType: jest.fn().mockReturnValue('dataobject.input')
    }

    ;(container.get as jest.Mock).mockReturnValue({
      hasDynamicType: () => true,
      getDynamicType: () => ({ dynamicTypeFieldFilterType })
    })

    const meta = { fieldDefinition: { fieldtype: 'input' }, keyId: 7, groupId: 4, translationKey: 'Type' }
    const filter: FieldFilter = {
      key: 'TestClassificationStoreFilter',
      type: 'dataobject.classificationstore',
      filterValue: 'foo',
      locale: null,
      meta
    }
    const subject = new DynamicTypeFieldFilterClassificationStore()

    expect(subject.transformFilterToApiRequest({ ...filter, meta: { ...meta, groupScope: 'any' } }).filterValue)
      .toEqual({ value: 'foo', keyId: 7, groupId: 4, groupScope: 'any' })
    expect(subject.transformFilterToApiRequest({ ...filter, meta: { ...meta, groupScope: 'all' } }).filterValue)
      .toEqual({ value: 'foo', keyId: 7, groupId: 4, groupScope: 'all' })
    // absent means the one group the filter names, which is what every filter sent before the scope existed
    expect(subject.transformFilterToApiRequest(filter).filterValue)
      .toEqual({ value: 'foo', keyId: 7, groupId: 4 })
  })

  // a stored scope the client does not know is not a scope: sending it on would be an unreadable request
  it('sends no scope for a value that is not one', () => {
    const dynamicTypeFieldFilterType = {
      transformFilterToApiRequest: jest.fn().mockReturnValue({ filterValue: 'foo' }),
      getFieldFilterType: jest.fn().mockReturnValue('dataobject.input')
    }

    ;(container.get as jest.Mock).mockReturnValue({
      hasDynamicType: () => true,
      getDynamicType: () => ({ dynamicTypeFieldFilterType })
    })

    const meta = { fieldDefinition: { fieldtype: 'input' }, keyId: 7, groupId: 4, translationKey: 'Type' }
    const subject = new DynamicTypeFieldFilterClassificationStore()
    const sent = (groupScope: unknown): unknown => subject.transformFilterToApiRequest({
      key: 'TestClassificationStoreFilter',
      type: 'dataobject.classificationstore',
      filterValue: 'foo',
      locale: null,
      meta: { ...meta, groupScope }
    }).filterValue

    expect(sent('every')).toEqual({ value: 'foo', keyId: 7, groupId: 4 })
    expect(sent(true)).toEqual({ value: 'foo', keyId: 7, groupId: 4 })
    expect(sent(null)).toEqual({ value: 'foo', keyId: 7, groupId: 4 })
  })

  it('drops a filter whose delegate type the registry no longer holds instead of throwing', () => {
    ;(container.get as jest.Mock).mockReturnValue({
      hasDynamicType: () => false,
      getDynamicType: jest.fn()
    })

    const filter: FieldFilter = {
      key: 'Gone',
      type: 'dataobject.classificationstore',
      filterValue: 'foo',
      locale: null,
      meta: { fieldDefinition: { fieldtype: 'multiValue', delegateDatatype: 'gone' }, keyId: 7, groupId: 4, translationKey: 'Type' }
    }
    const subject = new DynamicTypeFieldFilterClassificationStore()

    expect(subject.shouldApply(filter)).toBe(false)
    expect(() => subject.transformFilterToApiRequest(filter)).not.toThrow()
  })
})
