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
import { renderHook } from '@testing-library/react'
import { TypeSelectProvider } from '@Pimcore/modules/element/components/type-select/provider/type-select-provider'
import { type AbstractDecoratorProps } from '@Pimcore/modules/element/listing/decorators/abstract-decorator'
import { withTypeFilter } from './with-type-filter'

type QueryHelper = ReturnType<AbstractDecoratorProps['useDataQueryHelper']>

const baseHelper = (args: unknown): AbstractDecoratorProps['useDataQueryHelper'] => () => {
  const helper: Partial<QueryHelper> = {
    getArgs: () => args as ReturnType<QueryHelper['getArgs']>,
    hasRequiredArgs: () => true
  }
  return helper as QueryHelper
}

const argsWithTypeFilter = (initialValue: string | null, args: unknown): ReturnType<QueryHelper['getArgs']> => {
  const useHelper = withTypeFilter(baseHelper(args))
  const { result } = renderHook(() => useHelper(), {
    wrapper: ({ children }) => (
      <TypeSelectProvider
        initialValue={ initialValue }
        registryServiceId="DynamicTypes/AssetTypeRegistry"
      >{children}</TypeSelectProvider>
    )
  })
  return result.current.getArgs()
}

describe('withTypeFilter', () => {
  it('adds a system.string filter on "type" for the selected type, after the existing column filters', () => {
    const args = argsWithTypeFilter('image', {
      body: { folderId: 4, filters: { includeDescendants: true, columnFilters: [{ key: 'title', type: 'metadata.input', filterValue: 'a' }] } }
    })

    expect(args).toEqual({
      body: {
        folderId: 4,
        filters: {
          includeDescendants: true,
          columnFilters: [
            { key: 'title', type: 'metadata.input', filterValue: 'a' },
            { key: 'type', type: 'system.string', filterValue: 'image' }
          ]
        }
      }
    })
  })

  it('adds nothing while no type is selected', () => {
    const args = argsWithTypeFilter(null, { body: { folderId: 4, filters: { columnFilters: [] } } })

    expect(args.body.filters.columnFilters).toEqual([])
  })

  it('creates the filters when the base args have none', () => {
    const args = argsWithTypeFilter('folder', { body: { folderId: 4 } })

    expect(args.body.filters).toEqual({ columnFilters: [{ key: 'type', type: 'system.string', filterValue: 'folder' }] })
  })

  it('keeps the other query helper methods', () => {
    const useHelper = withTypeFilter(baseHelper({ body: {} }))
    const { result } = renderHook(() => useHelper(), {
      wrapper: ({ children }) => <TypeSelectProvider registryServiceId="DynamicTypes/AssetTypeRegistry">{children}</TypeSelectProvider>
    })

    expect(result.current.hasRequiredArgs()).toBe(true)
  })
})
