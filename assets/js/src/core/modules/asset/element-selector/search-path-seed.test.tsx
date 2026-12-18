/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { type ReactElement } from 'react'
import { renderHook } from '@testing-library/react'
import { useDraftSync } from '@Pimcore/components/filters'
import { type GridColumnConfiguration } from '@Pimcore/modules/asset/asset-api-slice-enhanced'
import { DynamicTypeFieldFilterAbstract } from '@Pimcore/modules/element/dynamic-types/definitions/field-filters/dynamic-type-field-filter-abstract'
import { AppliedFiltersProvider, DraftFiltersProvider, useAppliedFilters, useDraftFilters } from '@Pimcore/modules/element/listing/decorators/general-filters/element-filters/stores'
import { useDraftFilterValues } from '@Pimcore/modules/element/listing/decorators/general-filters/element-filters/use-element-filter-values'
import { prepareFieldFilters } from '@Pimcore/modules/element/listing/decorators/general-filters/element-filters/definitions/field-filters-filter'
import { type ElementFilterContext } from '@Pimcore/modules/element/listing/decorators/general-filters/element-filters/element-filter-types'
import { type FieldFilter } from '@Pimcore/modules/element/listing/decorators/general-filters/context-layer/provider/field-filters/field-filters-provider'
import { buildSearchPathFilters } from './search-path-filter'

class TestStringFieldFilter extends DynamicTypeFieldFilterAbstract {
  id = 'system.string'
  getFieldFilterComponent (): ReactElement { return null as unknown as ReactElement }
  getFieldFilterType (): string { return this.id }
}

const descriptors = [{ key: 'fieldFilters', defaultValue: [] }]

const fullpathColumn: GridColumnConfiguration = {
  key: 'fullpath',
  group: ['system'],
  sortable: true,
  editable: false,
  localizable: false,
  locale: null,
  type: 'system.string',
  frontendType: 'system.string',
  config: []
}

/** The sidebar's wiring: `FilterContainer` seeds the draft store from the applied store and keeps it synced. */
const renderSidebarDraft = (seed: ReturnType<typeof buildSearchPathFilters>): { fieldFilters: FieldFilter[] } => {
  const DraftSync = ({ children }: { children: React.ReactNode }): React.JSX.Element => {
    const { values, writeCounts } = useAppliedFilters()
    useDraftSync(values, useDraftFilters(), writeCounts)

    return <>{children}</>
  }

  const Sidebar = ({ children }: { children: React.ReactNode }): React.JSX.Element => {
    const { values } = useAppliedFilters()

    return (
      <DraftFiltersProvider
        descriptors={ descriptors }
        initialValues={ values }
      >
        <DraftSync>{children}</DraftSync>
      </DraftFiltersProvider>
    )
  }

  const wrapper = ({ children }: { children: React.ReactNode }): React.JSX.Element => (
    <AppliedFiltersProvider
      descriptors={ descriptors }
      initialValues={ seed }
    >
      <Sidebar>{children}</Sidebar>
    </AppliedFiltersProvider>
  )

  const { result } = renderHook(() => useDraftFilterValues(), { wrapper })

  return { fieldFilters: result.current.fieldFilters }
}

describe('search path seed in the asset selector', () => {
  it('shows the seeded fullpath filter in the sidebar draft', () => {
    const { fieldFilters } = renderSidebarDraft(buildSearchPathFilters('/Marketing/Images', 'Full path'))

    expect(fieldFilters).toHaveLength(1)
    expect(fieldFilters[0]).toMatchObject({ key: 'fullpath', type: 'system.string', filterValue: '/Marketing/Images/' })
  })

  it('shows no filter without a search path', () => {
    expect(renderSidebarDraft(buildSearchPathFilters('', 'Full path')).fieldFilters).toEqual([])
  })

  it('sends the seeded filter to the listing request', () => {
    const seeded = buildSearchPathFilters('/Marketing/Images', 'Full path')?.fieldFilters as FieldFilter[]
    const context = {
      config: { handleSearchTermInSidebar: false },
      availableColumns: [fullpathColumn],
      getType: (() => new TestStringFieldFilter()) as unknown as ElementFilterContext['getType'],
      currentLanguage: 'en'
    } satisfies ElementFilterContext

    const prepared = prepareFieldFilters(seeded, context)

    expect(prepared.map((filter) => [filter.type, filter.filterValue])).toEqual([
      ['system.string', '/Marketing/Images/']
    ])
  })
})
