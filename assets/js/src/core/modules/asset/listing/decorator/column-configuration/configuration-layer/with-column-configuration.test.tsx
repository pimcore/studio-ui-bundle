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
import { render, screen } from '@testing-library/react'
import { withColumnConfiguration } from './with-column-configuration'

interface QueryState { isLoading: boolean, data?: unknown }

let mockAvailableColumnsQuery: QueryState
let mockGridConfigurationQuery: QueryState
const mockUseGridConfigurationQuery = jest.fn((_args: unknown) => mockGridConfigurationQuery)
jest.mock('@Pimcore/modules/asset/asset-api-slice-enhanced', () => ({
  useAssetGetAvailableGridColumnsQuery: () => mockAvailableColumnsQuery,
  useAssetGetGridConfigurationByFolderIdQuery: (args: unknown) => mockUseGridConfigurationQuery(args)
}))

// The loading state's spinner icon resolves through the DI icon library.
jest.mock('@Pimcore/components/icon/icon', () => ({ Icon: () => null }))

const mockSetSelectedColumns = jest.fn()
const mockSetAvailableColumns = jest.fn()
const mockSetGridConfig = jest.fn()
const mockSetDataLoadingState = jest.fn()

jest.mock('@Pimcore/modules/element/listing/abstract/settings/use-settings', () => ({
  useSettings: () => ({
    useElementId: () => ({ getId: () => 4 }),
    useDataQueryHelper: () => ({ setDataLoadingState: mockSetDataLoadingState })
  })
}))
jest.mock('@Pimcore/modules/element/listing/decorators/utils/column-configuration/context-layer/provider/selected-grid-config-id/use-selected-grid-config-id', () => ({
  useSelectedGridConfigId: () => ({ id: 12 })
}))
jest.mock('@Pimcore/modules/element/listing/abstract/configuration-layer/provider/selected-columns/use-selected-columns', () => ({
  useSelectedColumns: () => ({ setSelectedColumns: mockSetSelectedColumns })
}))
jest.mock('@Pimcore/modules/element/listing/decorators/utils/column-configuration/context-layer/provider/available-columns/use-available-columns', () => ({
  useAvailableColumns: () => ({ setAvailableColumns: mockSetAvailableColumns })
}))
jest.mock('@Pimcore/modules/element/listing/decorators/utils/column-configuration/context-layer/provider/grid-config/use-grid-config', () => ({
  useGridConfig: () => ({ setGridConfig: mockSetGridConfig })
}))

const titleColumn = {
  key: 'title',
  type: 'metadata.input',
  config: ['c'],
  sortable: true,
  editable: true,
  localizable: true,
  exportable: true,
  frontendType: 'input',
  group: ['metadata']
}
const idColumn = { key: 'id', type: 'system.integer', config: [], sortable: true, editable: false, localizable: false, exportable: true, frontendType: 'id', group: ['system'] }

const gridConfiguration = {
  name: 'My view',
  columns: [
    { key: 'title', locale: 'de', width: 250 },
    { key: 'removed-field', locale: null, width: 100 },
    { key: 'id', locale: null, width: 80 }
  ]
}

const ConfiguredListing = withColumnConfiguration(() => <div>listing</div>)

describe('withColumnConfiguration (assets)', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockAvailableColumnsQuery = { isLoading: false, data: { columns: [titleColumn, idColumn] } }
    mockGridConfigurationQuery = { isLoading: false, data: gridConfiguration }
  })

  it('loads the grid configuration selected for the current folder', () => {
    render(<ConfiguredListing />)

    expect(mockUseGridConfigurationQuery).toHaveBeenCalledWith({ folderId: 4, configurationId: 12 })
  })

  it.each([
    ['the available columns', { isLoading: true }, { isLoading: false, data: gridConfiguration }],
    ['the grid configuration', { isLoading: false, data: { columns: [] } }, { isLoading: true }]
  ])('shows a loading state instead of the listing while %s load', (_label, available, configuration) => {
    mockAvailableColumnsQuery = available
    mockGridConfigurationQuery = configuration

    render(<ConfiguredListing />)

    expect(screen.queryByText('listing')).not.toBeInTheDocument()
    expect(mockSetSelectedColumns).not.toHaveBeenCalled()
  })

  it('renders the listing once both have loaded', () => {
    render(<ConfiguredListing />)

    expect(screen.getByText('listing')).toBeInTheDocument()
  })

  it('selects the configured columns in their configured order, with the configured locale and width', () => {
    render(<ConfiguredListing />)

    expect(mockSetSelectedColumns).toHaveBeenCalledWith([
      {
        ...titleColumn,
        locale: 'de',
        width: 250,
        originalApiDefinition: titleColumn
      },
      {
        ...idColumn,
        locale: null,
        width: 80,
        originalApiDefinition: idColumn
      }
    ])
  })

  it('drops a configured column that is no longer available', () => {
    render(<ConfiguredListing />)

    const selectedKeys = (mockSetSelectedColumns.mock.calls[0][0] as Array<{ key: string }>).map((column) => column.key)
    expect(selectedKeys).not.toContain('removed-field')
  })

  it('publishes the available columns and the grid configuration, and marks the data as stale', () => {
    render(<ConfiguredListing />)

    expect(mockSetAvailableColumns).toHaveBeenCalledWith([titleColumn, idColumn])
    expect(mockSetGridConfig).toHaveBeenCalledWith(gridConfiguration)
    expect(mockSetDataLoadingState).toHaveBeenCalledWith('config-changed')
  })
})
