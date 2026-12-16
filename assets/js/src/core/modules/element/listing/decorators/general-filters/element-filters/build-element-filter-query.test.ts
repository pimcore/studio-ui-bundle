/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { buildElementFilterQuery } from './build-element-filter-query'
import { type ElementFilterContext, type ElementFilterQueryPart, type ElementListingQueryArgs } from './element-filter-types'

const context = (overrides: Partial<ElementFilterContext> = {}): ElementFilterContext => {
  const base: Partial<ElementFilterContext> = {
    availableColumns: [
      { key: 'title', localizable: true },
      { key: 'filename', localizable: false }
    ] as unknown as ElementFilterContext['availableColumns'],
    currentLanguage: 'de',
    ...overrides
  }
  return base as ElementFilterContext
}

const assetArgs = (filters: ElementListingQueryArgs['body']['filters'] = {}): ElementListingQueryArgs => ({
  body: { folderId: 4, columns: [], filters }
})

const dataObjectArgs = (filters: ElementListingQueryArgs['body']['filters'] = {}): ElementListingQueryArgs => ({
  classId: 'Product',
  body: { folderId: 4, columns: [], filters }
})

// Column filters carry a `key` and `locale` beyond the ColumnFilter type.
const asColumnFilter = (filter: Record<string, unknown>): never => filter as never

const columnFilters = (...filters: Array<Record<string, unknown>>): ElementFilterQueryPart =>
  ({ kind: 'columnFilters', filters: filters.map(asColumnFilter) })

describe('buildElementFilterQuery', () => {
  it('keeps the rest of the args and the other filters untouched', () => {
    const result = buildElementFilterQuery([], assetArgs({ includeDescendants: true }), context())

    expect(result).toEqual({
      body: { folderId: 4, columns: [], filters: { includeDescendants: true, columnFilters: [] } }
    })
  })

  it('appends the contributed column filters after the retained ones, in contribution order', () => {
    const result = buildElementFilterQuery(
      [columnFilters({ key: 'filename', type: 'system.string', filterValue: 'a' }), columnFilters({ key: 'id', type: 'system.integer', filterValue: 3 })],
      assetArgs({ columnFilters: [asColumnFilter({ key: 'type', type: 'system.string', filterValue: 'image' })] }),
      context()
    )

    expect(result.body.filters.columnFilters!.map((filter) => (filter as unknown as { key: string }).key)).toEqual(['type', 'filename', 'id'])
  })

  it('lets args patches rewrite the filters, in order', () => {
    const result = buildElementFilterQuery([
      { kind: 'argsPatch', apply: (filters) => ({ ...filters, includeDescendants: true }) },
      { kind: 'argsPatch', apply: (filters) => ({ ...filters, includeDescendants: !(filters.includeDescendants ?? false) }) }
    ], assetArgs(), context())

    expect(result.body.filters.includeDescendants).toBe(false)
  })

  describe('retained column filters from the base args', () => {
    it.each([
      ['a PQL query', 'system.pql'],
      ['a search term', 'system.fulltext'],
      ['the unreferenced filter', 'system.unreferenced']
    ])('drops %s, which the general filters emit themselves', (_label, type) => {
      const result = buildElementFilterQuery([], assetArgs({ columnFilters: [{ type, filterValue: 'x' }] }), context())

      expect(result.body.filters.columnFilters).toEqual([])
    })

    it('drops the filter types the applied search mode registers', () => {
      const result = buildElementFilterQuery(
        [],
        assetArgs({ columnFilters: [{ type: 'mode.similar', filterValue: 1 }, { type: 'system.string', filterValue: 'kept' }] }),
        context({ searchMode: { registeredFilterTypes: ['mode.similar'] } as unknown as ElementFilterContext['searchMode'] })
      )

      expect(result.body.filters.columnFilters).toEqual([{ type: 'system.string', filterValue: 'kept', locale: null }])
    })

    // The drop set also holds every available column key, compared with the filter's type.
    it('drops a filter whose type equals an available column key', () => {
      const result = buildElementFilterQuery([], assetArgs({ columnFilters: [{ type: 'filename', filterValue: 'x' }] }), context())

      expect(result.body.filters.columnFilters).toEqual([])
    })

    it('keeps any other filter', () => {
      const result = buildElementFilterQuery([], assetArgs({ columnFilters: [asColumnFilter({ key: 'type', type: 'system.string', filterValue: 'image' })] }), context())

      expect(result.body.filters.columnFilters).toEqual([{ key: 'type', type: 'system.string', filterValue: 'image', locale: null }])
    })
  })

  describe('locale of each column filter', () => {
    const localeOf = (args: ElementListingQueryArgs, filter: Record<string, unknown>): unknown =>
      (buildElementFilterQuery([columnFilters(filter)], args, context()).body.filters.columnFilters![0] as unknown as { locale: unknown }).locale

    it('keeps the given locale of a localizable column', () => {
      expect(localeOf(assetArgs(), { key: 'title', type: 'metadata.input', locale: 'en' })).toBe('en')
    })

    it('uses the current language for a localizable data-object column without a locale', () => {
      expect(localeOf(dataObjectArgs(), { key: 'title', type: 'input' })).toBe('de')
    })

    it('leaves an asset localizable column without a locale language-neutral', () => {
      expect(localeOf(assetArgs(), { key: 'title', type: 'metadata.input' })).toBeNull()
    })

    it('treats "default" as language-neutral', () => {
      expect(localeOf(dataObjectArgs(), { key: 'title', type: 'input', locale: 'default' })).toBeNull()
    })

    it('is language-neutral for a non-localizable column even when a locale is given', () => {
      expect(localeOf(dataObjectArgs(), { key: 'filename', type: 'system.string', locale: 'en' })).toBeNull()
    })

    it('is language-neutral for an unknown column or a filter without a key', () => {
      expect(localeOf(dataObjectArgs(), { key: 'unknown', type: 'input', locale: 'en' })).toBeNull()
      expect(localeOf(dataObjectArgs(), { type: 'system.pql', filterValue: 'q', locale: 'en' })).toBeNull()
    })
  })
})
