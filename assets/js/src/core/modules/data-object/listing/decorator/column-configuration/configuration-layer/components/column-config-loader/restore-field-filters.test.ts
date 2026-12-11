/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { normalizeSavedGridFilter, restoreFieldFilters, restorePql, withPqlFilter } from './restore-field-filters'
import { type AvailableColumn } from '@Pimcore/modules/element/listing/decorators/utils/column-configuration/context-layer/provider/available-columns/available-columns-provider'
import { type GridFilter } from '@Pimcore/modules/data-object/data-object-api-slice-enhanced'

const availableColumns = [
  { key: 'name', type: 'input' },
  { key: 'price', type: 'numeric' },
  { key: 'select-field', type: 'select', config: { filters: { key: 'apiKeyOverride' } } },
  { key: 'unresolved-config-field', type: 'input', config: false },
  { key: 'cs-field', type: 'dataobject.classificationstore' }
] as unknown as AvailableColumn[]

describe('restoreFieldFilters', () => {
  it('rebuilds field filters from a saved grid configuration filter', () => {
    const savedFilter: GridFilter = {
      page: 1,
      pageSize: 0,
      includeDescendants: false,
      columnFilters: [
        { key: 'name', type: 'metadata.object', filterValue: 'foo', locale: 'en', meta: { translationKey: 'Name' } }
      ]
    }

    expect(restoreFieldFilters(savedFilter, availableColumns)).toEqual([
      { key: 'name', type: 'input', filterValue: 'foo', locale: 'en', meta: { translationKey: 'Name' } }
    ])
  })

  it('restores the operator of a saved filter', () => {
    const savedFilter: GridFilter = {
      page: 1,
      pageSize: 0,
      includeDescendants: false,
      columnFilters: [
        { key: 'name', type: 'system.string', operator: 'notEmpty', filterValue: null, locale: 'en', meta: { translationKey: 'Name' } }
      ]
    }

    expect(restoreFieldFilters(savedFilter, availableColumns)).toEqual([
      { key: 'name', type: 'input', filterValue: null, operator: 'notEmpty', locale: 'en', meta: { translationKey: 'Name' } }
    ])
  })

  it('falls back to the column key as translation key when meta is missing', () => {
    const savedFilter: GridFilter = {
      page: 1,
      pageSize: 0,
      includeDescendants: false,
      columnFilters: [{ key: 'price', type: 'numeric.metadata', filterValue: 10 }]
    }

    expect(restoreFieldFilters(savedFilter, availableColumns)).toEqual([
      { key: 'price', type: 'numeric', filterValue: 10, locale: null, meta: { translationKey: 'price' } }
    ])
  })

  it('drops saved filters whose column no longer exists', () => {
    const savedFilter: GridFilter = {
      page: 1,
      pageSize: 0,
      includeDescendants: false,
      columnFilters: [{ key: 'removed-column', type: 'input', filterValue: 'foo' }]
    }

    expect(restoreFieldFilters(savedFilter, availableColumns)).toEqual([])
  })

  it('resolves a column by its configured filter-key override and restores the UI column key', () => {
    const savedFilter: GridFilter = {
      page: 1,
      pageSize: 0,
      includeDescendants: false,
      columnFilters: [{ key: 'apiKeyOverride', type: 'select', filterValue: 'foo' }]
    }

    expect(restoreFieldFilters(savedFilter, availableColumns)).toEqual([
      { key: 'select-field', type: 'select', filterValue: 'foo', locale: null, meta: { translationKey: 'select-field' } }
    ])
  })

  it('does not throw when a column config was serialized as false', () => {
    const savedFilter: GridFilter = {
      page: 1,
      pageSize: 0,
      includeDescendants: false,
      columnFilters: [{ key: 'unresolved-config-field', type: 'input', filterValue: 'foo' }]
    }

    expect(restoreFieldFilters(savedFilter, availableColumns)).toEqual([
      { key: 'unresolved-config-field', type: 'input', filterValue: 'foo', locale: null, meta: { translationKey: 'unresolved-config-field' } }
    ])
  })

  it('unwraps a classification-store filter value back to the scalar the editor expects', () => {
    const savedFilter: GridFilter = {
      page: 1,
      pageSize: 0,
      includeDescendants: false,
      columnFilters: [{
        key: 'cs-field',
        type: 'classificationstore.input',
        filterValue: { value: 'foo', keyId: 12, groupId: 34 },
        meta: { fieldDefinition: { fieldtype: 'input' }, keyId: 12, groupId: 34, translationKey: 'CS Field' }
      }]
    }

    expect(restoreFieldFilters(savedFilter, availableColumns)).toEqual([
      {
        key: 'cs-field',
        type: 'dataobject.classificationstore',
        filterValue: 'foo',
        locale: null,
        meta: { fieldDefinition: { fieldtype: 'input' }, keyId: 12, groupId: 34, translationKey: 'CS Field' }
      }
    ])
  })

  it('returns an empty array when the backend never persisted a filter (empty array response)', () => {
    const savedFilter: GridFilter[] = []

    expect(restoreFieldFilters(savedFilter, availableColumns)).toEqual([])
  })

  it('returns an empty array when no filter was saved with the configuration', () => {
    expect(restoreFieldFilters(undefined, availableColumns)).toEqual([])
  })

  it('leaves the saved PQL query out of the field filters', () => {
    const savedFilter: GridFilter = {
      page: 1,
      pageSize: 0,
      includeDescendants: false,
      columnFilters: [
        { key: 'name', type: 'metadata.object', filterValue: 'foo', locale: 'en', meta: { translationKey: 'Name' } },
        { key: 'pql', type: 'system.pql', filterValue: 'price > 10' }
      ]
    }

    expect(restoreFieldFilters(savedFilter, availableColumns)).toEqual([
      { key: 'name', type: 'input', filterValue: 'foo', locale: 'en', meta: { translationKey: 'Name' } }
    ])
  })
})

describe('restorePql', () => {
  it('returns the PQL query saved with the configuration', () => {
    const savedFilter: GridFilter = {
      page: 1,
      pageSize: 0,
      includeDescendants: false,
      columnFilters: [
        { key: 'name', type: 'metadata.object', filterValue: 'foo' },
        { type: 'system.pql', filterValue: 'name = EMPTY' }
      ]
    }

    expect(restorePql(savedFilter)).toBe('name = EMPTY')
  })

  it('returns an empty query when none was saved', () => {
    const savedFilter: GridFilter = { page: 1, pageSize: 0, includeDescendants: false, columnFilters: [] }

    expect(restorePql(savedFilter)).toBe('')
    expect(restorePql([])).toBe('')
    expect(restorePql(undefined)).toBe('')
  })
})

describe('withPqlFilter', () => {
  const fieldFilter = { key: 'name', type: 'input', filterValue: 'foo' }

  it('adds the applied PQL query as a system.pql column filter', () => {
    expect(withPqlFilter([fieldFilter], 'name = EMPTY')).toEqual([
      fieldFilter,
      { key: 'pql', type: 'system.pql', filterValue: 'name = EMPTY' }
    ])
  })

  it('adds nothing without a query', () => {
    expect(withPqlFilter([fieldFilter], '')).toEqual([fieldFilter])
    expect(withPqlFilter([fieldFilter], '   ')).toEqual([fieldFilter])
    expect(withPqlFilter([fieldFilter], undefined)).toEqual([fieldFilter])
  })

  it('saves what restorePql reads back', () => {
    const columnFilters = withPqlFilter([], 'price > 10')

    expect(restorePql({ page: 1, pageSize: 0, includeDescendants: false, columnFilters })).toBe('price > 10')
  })
})

describe('normalizeSavedGridFilter', () => {
  it('returns the filter object unchanged when a filter was saved', () => {
    const savedFilter: GridFilter = { page: 1, pageSize: 0, includeDescendants: false, columnFilters: [] }

    expect(normalizeSavedGridFilter(savedFilter)).toBe(savedFilter)
  })

  it('returns undefined for the empty-array response the backend sends when no filter was saved', () => {
    expect(normalizeSavedGridFilter([])).toBeUndefined()
  })

  it('returns undefined when nothing was passed', () => {
    expect(normalizeSavedGridFilter(undefined)).toBeUndefined()
  })
})
