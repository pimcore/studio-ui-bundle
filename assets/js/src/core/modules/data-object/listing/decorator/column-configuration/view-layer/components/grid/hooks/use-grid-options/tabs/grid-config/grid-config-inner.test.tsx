/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

/* eslint-disable max-lines -- one suite for the sidebar's edit, save, update and delete flows */

import React from 'react'
import { act, render, screen, waitFor } from '@testing-library/react'
import { GridConfigProvider } from './grid-config-provider'
import { GridConfigInner } from './grid-config-inner'

// ---- captured views --------------------------------------------------------------------------
// Both views have their own suites; the sidebar's job is what it hands them and does with their callbacks.
type Props = Record<string, any>
let mockEditView: Props | undefined
let mockSaveView: Props | undefined
jest.mock('./views/edit-view', () => ({
  EditView: (props: Record<string, unknown>) => { mockEditView = props; return <div>edit view</div> }
}))
jest.mock('./views/save-view', () => ({
  SaveView: (props: Record<string, unknown>) => { mockSaveView = props; return <div>save view</div> }
}))

// ---- listing context -------------------------------------------------------------------------
let mockVisibleColumns: Array<Record<string, unknown>>
const mockSetSelectedColumns = jest.fn()
jest.mock('@Pimcore/modules/element/listing/abstract/configuration-layer/provider/selected-columns/use-selected-columns', () => ({
  useSelectedColumns: () => ({
    visibleColumns: mockVisibleColumns,
    setSelectedColumns: mockSetSelectedColumns,
    isSearchModeColumn: () => false,
    updateSearchModeColumnPlacements: jest.fn()
  })
}))

let mockAvailableColumns: Array<Record<string, unknown>>
let mockAdvancedTemplate: Record<string, unknown> | undefined
jest.mock('@Pimcore/modules/element/listing/decorators/utils/column-configuration/context-layer/provider/available-columns/use-available-columns', () => ({
  useAvailableColumns: () => ({
    availableColumns: mockAvailableColumns,
    getAvailableColumnsTree: () => [],
    getAdvancedColumnTemplate: () => mockAdvancedTemplate
  })
}))

let mockGridConfig: Record<string, any> | undefined
const mockSetGridConfig = jest.fn((config: Record<string, unknown>) => { mockGridConfig = config })
jest.mock('@Pimcore/modules/element/listing/decorators/utils/column-configuration/context-layer/provider/grid-config/use-grid-config', () => ({
  useGridConfig: () => ({ gridConfig: mockGridConfig, setGridConfig: mockSetGridConfig })
}))

const mockSetSelectedGridConfigId = jest.fn()
jest.mock('@Pimcore/modules/element/listing/decorators/utils/column-configuration/context-layer/provider/selected-grid-config-id/use-selected-grid-config-id', () => ({
  useSelectedGridConfigId: () => ({ id: 7, setId: mockSetSelectedGridConfigId })
}))
jest.mock('@Pimcore/modules/element/listing/abstract/settings/use-settings', () => ({
  useSettings: () => ({ useElementId: () => ({ getId: () => 4 }) })
}))
jest.mock('@Pimcore/modules/data-object/listing/decorator/class-definition-selection/context-layer/provider/use-class-definition-selection', () => ({
  useClassDefinitionSelection: () => ({ selectedClassDefinition: { id: 'CAR' } })
}))
jest.mock('@Pimcore/modules/auth/hooks/use-user', () => ({
  useUser: () => ({ id: 2, username: 'editor' })
}))

let mockAppliedFilters: { values: { fieldFilters?: unknown[] } } | undefined
jest.mock('@Pimcore/modules/element/listing/decorators/general-filters/element-filters', () => ({
  useAppliedFiltersOptional: () => mockAppliedFilters,
  useElementFilterContext: () => ({}),
  prepareFieldFilters: (filters: Array<{ key: string, filterValue: unknown }>) =>
    filters.map((filter) => ({ key: filter.key, type: 'prepared', filterValue: filter.filterValue }))
}))

let mockClassificationStoreUpdate: ((data: unknown) => void) | undefined
const mockOpenClassificationStore = jest.fn()
jest.mock('@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/components/classification-store/provider/classifcation-store-modal-provider', () => ({
  useClassificationStoreModal: ({ onUpdate }: { onUpdate: (data: unknown) => void }) => {
    mockClassificationStoreUpdate = onUpdate
    return { openModal: mockOpenClassificationStore }
  }
}))

// ---- api -------------------------------------------------------------------------------------
let mockGridConfigFetching: boolean
let mockSavedConfigurations: { items: Array<{ id: number, name: string }> } | undefined
const mockSave = jest.fn(async (_args: unknown): Promise<{ data?: { id: number } }> => ({ data: { id: 42 } }))
const mockUpdate = jest.fn(async (_args: unknown) => ({ data: {} }))
const mockDelete = jest.fn(async (_args: unknown) => ({ data: {} }))
jest.mock('@Pimcore/modules/data-object/data-object-api-slice-enhanced', () => ({
  useDataObjectListSavedGridConfigurationsQuery: () => ({ isLoading: false, isFetching: false, data: mockSavedConfigurations }),
  useDataObjectGetGridConfigurationQuery: () => ({ isFetching: mockGridConfigFetching }),
  useDataObjectSaveGridConfigurationMutation: () => [mockSave, { isLoading: false }],
  useDataObjectUpdateGridConfigurationMutation: () => [mockUpdate, { isLoading: false }],
  useDataObjectDeleteGridConfigurationByConfigurationIdMutation: () => [mockDelete, { isLoading: false }]
}))
jest.mock('@Pimcore/modules/user/roles/roles-api-slice-enhanced', () => ({
  useRoleGetShareCollectionQuery: () => ({ data: { items: [] } })
}))
jest.mock('@Pimcore/modules/user/user-api-slice-enhanced', () => ({
  useUserGetShareCollectionQuery: () => ({ data: { items: [] } })
}))

// ---- barrels ---------------------------------------------------------------------------------
// The sidebar only creates the form instance it hands to the (stubbed) save view.
jest.mock('@sdk/components', () => ({ Form: { useForm: () => [{}] } }))
jest.mock('@Pimcore/components/icon/icon', () => ({ Icon: () => null }))
// The save form's defaults come with the form component, which reaches the app store and SDK barrels.
jest.mock('@sdk/app', () => jest.requireActual('@test-utils/mocks/sdk-barrel-mock').sdkAppMock)
jest.mock('@sdk/modules/app', () => jest.requireActual('@test-utils/mocks/sdk-barrel-mock').sdkModulesAppMock)
jest.mock('@Pimcore/modules/app/error-handler', () => ({
  __esModule: true,
  default: jest.fn(),
  ApiError: class ApiError {
    constructor (public readonly requestError: unknown) {}
  },
  GeneralError: class GeneralError extends Error {}
}))

// ---- fixtures --------------------------------------------------------------------------------
const nameDefinition = { key: 'name', type: 'input', group: ['Car'], localizable: true, sortable: true, config: { a: 1 } }
const idDefinition = { key: 'id', type: 'system.id', group: ['system'], localizable: false, config: [] }

const savedConfig = (overrides: Record<string, unknown> = {}): Record<string, any> => ({
  id: 9,
  name: 'My view',
  description: 'desc',
  setAsFavorite: true,
  shareGlobal: false,
  sharedRoles: [{ id: 1 }],
  sharedUsers: [{ id: 3 }],
  saveFilter: true,
  filter: { page: 1, pageSize: 0, includeDescendants: false, columnFilters: [{ key: 'old' }] },
  modificationDate: 123,
  ...overrides
})

const renderSidebar = (): void => {
  render(<GridConfigProvider><GridConfigInner /></GridConfigProvider>)
}

const draftKeys = (): string[] => (mockEditView!.columns as Array<{ key: string }>).map((column) => column.key)

describe('GridConfigInner (data objects)', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockEditView = undefined
    mockSaveView = undefined
    mockVisibleColumns = [
      { key: 'name', locale: 'de', width: 220, originalApiDefinition: nameDefinition },
      { key: 'id', locale: null, width: 80, originalApiDefinition: idDefinition }
    ]
    mockAvailableColumns = [nameDefinition, idDefinition]
    mockAdvancedTemplate = { key: 'advanced', type: 'dataobject.advanced', config: [] }
    mockGridConfig = savedConfig()
    mockGridConfigFetching = false
    mockSavedConfigurations = { items: [{ id: 9, name: 'My view' }, { id: 10, name: 'Other' }] }
    mockAppliedFilters = { values: { fieldFilters: [{ key: 'name', filterValue: 'Golf' }] } }
  })

  it('shows a loading state while the selected configuration loads', () => {
    mockGridConfigFetching = true
    renderSidebar()

    expect(screen.queryByText('edit view')).not.toBeInTheDocument()
    expect(screen.queryByText('save view')).not.toBeInTheDocument()
  })

  describe('edit view', () => {
    it('starts from the visible columns, with their locale and width, for the current user', () => {
      renderSidebar()

      expect(mockEditView!.columns).toEqual([
        expect.objectContaining({ ...nameDefinition, locale: 'de', width: 220 }),
        expect.objectContaining({ ...idDefinition, locale: null, width: 80 })
      ])
      expect(mockEditView!.currentUserId).toBe(2)
    })

    it('lists the saved configurations, selecting one on click', () => {
      renderSidebar()

      const items = mockEditView!.savedGridConfigurations as Array<{ key: number, label: string, onClick: () => void }>
      expect(items.map((item) => [item.key, item.label])).toEqual([[9, 'My view'], [10, 'Other']])

      items[1].onClick()
      expect(mockSetSelectedGridConfigId).toHaveBeenCalledWith(10)
    })

    it('lists no saved configurations before they have loaded', () => {
      mockSavedConfigurations = undefined
      renderSidebar()

      expect(mockEditView!.savedGridConfigurations).toEqual([])
    })

    it('adds a picked column to the draft', () => {
      renderSidebar()

      act(() => { mockEditView!.onColumnSelect({ key: 'color', type: 'select' }) })

      expect(draftKeys()).toEqual(['name', 'id', 'color'])
    })

    it('adds the advanced column template, when there is one', () => {
      renderSidebar()

      act(() => { mockEditView!.onAddAdvancedColumn() })
      expect(draftKeys()).toEqual(['name', 'id', 'advanced'])

      mockAdvancedTemplate = undefined
      act(() => { mockEditView!.onAddAdvancedColumn() })
      expect(draftKeys()).toEqual(['name', 'id', 'advanced'])
    })

    it('discards draft changes on cancel', () => {
      renderSidebar()
      act(() => { mockEditView!.onColumnSelect({ key: 'color', type: 'select' }) })

      act(() => { mockEditView!.onCancelClick() })

      expect(draftKeys()).toEqual(['name', 'id'])
    })

    it('applies the draft as the selected columns, keeping the API definition and leaving a localizable column without locale unset', () => {
      mockVisibleColumns = [{ key: 'name', locale: null, width: 220, originalApiDefinition: nameDefinition }]
      renderSidebar()

      act(() => { mockEditView!.onApplyClick() })

      expect(mockSetSelectedColumns).toHaveBeenCalledWith([
        expect.objectContaining({ key: 'name', locale: undefined, type: 'input', width: 220, originalApiDefinition: expect.objectContaining(nameDefinition) })
      ])
    })
  })

  describe('a classification store column', () => {
    const storeColumn = { key: 'attributes', type: 'dataobject.classificationstore', config: { fieldDefinition: { name: 'attributes', title: 'Attributes' } } }

    it('opens the classification store picker on the group tabs instead of adding the column', () => {
      renderSidebar()

      act(() => { mockEditView!.onColumnSelect(storeColumn) })

      expect(mockOpenClassificationStore).toHaveBeenCalledWith({
        name: 'attributes',
        title: 'Attributes',
        fieldName: 'attributes',
        allowedTabs: ['group', 'group-by-key']
      })
      expect(draftKeys()).toEqual(['name', 'id'])
    })

    it('refuses a classification store column without a field definition', () => {
      renderSidebar()

      expect(() => { mockEditView!.onColumnSelect({ ...storeColumn, config: {} }) }).toThrow('Field definition is missing in column config')
    })

    it('fails loudly when the picked store field has no base column', () => {
      renderSidebar()

      expect(() => { mockClassificationStoreUpdate!({ modalContext: { name: 'attributes' } }) })
        .toThrow('Could not find base column for classification store field attributes')
    })
  })

  describe('save as new', () => {
    const openSave = (): void => {
      renderSidebar()
      act(() => { mockEditView!.onSaveConfigurationClick() })
    }

    it('opens the save view with empty defaults and no delete', () => {
      openSave()

      expect(screen.getByText('save view')).toBeInTheDocument()
      expect(mockSaveView!.saveAsNewConfiguration).toBe(true)
      expect(mockSaveView!.formProps.initialValues).not.toHaveProperty('name', 'My view')
      expect(mockSaveView!.userName).toBe('editor')
    })

    it('saves the draft columns for the selected class with the applied field filters and selects the new configuration', async () => {
      openSave()

      act(() => { mockSaveView!.formProps.onFinish({ name: 'New view', description: 'd', setAsDefault: false, shareGlobally: false }) })

      await waitFor(() => { expect(mockSetSelectedGridConfigId).toHaveBeenCalledWith(42) })
      expect(mockSave).toHaveBeenCalledWith({
        classId: 'CAR',
        body: expect.objectContaining({
          folderId: 4,
          name: 'New view',
          description: 'd',
          setAsFavorite: false,
          shareGlobal: false,
          sharedRoles: [{ id: 1 }],
          sharedUsers: [{ id: 3 }],
          saveFilter: true,
          filter: { page: 1, pageSize: 0, includeDescendants: false, columnFilters: [{ key: 'name', type: 'prepared', filterValue: 'Golf' }] },
          pageSize: 0,
          columns: [
            expect.objectContaining({ key: 'name', type: 'input', config: { a: 1 } }),
            expect.objectContaining({ key: 'id', type: 'system.id' })
          ]
        })
      })
      expect(screen.getByText('edit view')).toBeInTheDocument()
    })

    it('keeps the source configuration\'s saved filter when the listing has no general filters', async () => {
      mockAppliedFilters = undefined
      openSave()

      act(() => { mockSaveView!.formProps.onFinish({ name: 'Copy' }) })

      await waitFor(() => { expect(mockSave).toHaveBeenCalled() })
      expect(mockSave.mock.calls[0][0]).toEqual(expect.objectContaining({
        body: expect.objectContaining({ saveFilter: true, filter: savedConfig().filter })
      }))
    })

    it('saves no filter without general filters when the source has a legacy array filter', async () => {
      mockAppliedFilters = undefined
      mockGridConfig = savedConfig({ saveFilter: false, filter: [] })
      openSave()

      act(() => { mockSaveView!.formProps.onFinish({ name: 'Copy' }) })

      await waitFor(() => { expect(mockSave).toHaveBeenCalled() })
      expect(mockSave.mock.calls[0][0]).toEqual(expect.objectContaining({
        body: expect.objectContaining({ saveFilter: false, filter: undefined })
      }))
    })

    it('stays in the save view when the save returns no configuration', async () => {
      mockSave.mockResolvedValueOnce({})
      openSave()

      act(() => { mockSaveView!.formProps.onFinish({ name: 'New view' }) })

      await waitFor(() => { expect(mockSave).toHaveBeenCalled() })
      expect(mockSetSelectedGridConfigId).not.toHaveBeenCalled()
      expect(screen.getByText('save view')).toBeInTheDocument()
    })

    it('clears the configuration\'s shared users and roles when it is shared globally', () => {
      openSave()

      act(() => { mockSaveView!.formProps.onFinish({ name: 'Global', shareGlobally: true }) })

      expect(mockSetGridConfig).toHaveBeenCalledWith(expect.objectContaining({ sharedUsers: [], sharedRoles: [] }))
    })

    it('restores the configuration as it was when the save view is cancelled', () => {
      openSave()
      act(() => { mockSaveView!.formProps.onFinish({ name: 'Global', shareGlobally: true }) })
      mockSetGridConfig.mockClear()

      act(() => { mockSaveView!.onCancelClick() })

      expect(mockSetGridConfig).toHaveBeenCalledWith(savedConfig())
      expect(screen.getByText('edit view')).toBeInTheDocument()
    })
  })

  describe('editing a saved configuration', () => {
    const openEdit = (): void => {
      renderSidebar()
      act(() => { mockEditView!.onEditConfigurationClick() })
    }

    it('opens the save view on the configuration\'s values, with delete', () => {
      openEdit()

      expect(mockSaveView!.saveAsNewConfiguration).toBe(false)
      expect(mockSaveView!.formProps.initialValues).toEqual({ name: 'My view', description: 'desc', setAsDefault: true, shareGlobally: false })
      expect(mockSaveView!.onDeleteClick).toEqual(expect.any(Function))
      expect(mockSaveView!.modificationDate).toBe(123)
    })

    it('updates the configuration with the form values and returns to the edit view', async () => {
      openEdit()

      act(() => { mockSaveView!.formProps.onFinish({ name: 'Renamed', description: 'new', setAsDefault: false, shareGlobally: false }) })

      await waitFor(() => { expect(screen.getByText('edit view')).toBeInTheDocument() })
      expect(mockUpdate).toHaveBeenCalledWith({
        configurationId: 9,
        body: expect.objectContaining({
          folderId: 4,
          name: 'Renamed',
          description: 'new',
          setAsFavorite: false,
          shareGlobal: false,
          sharedRoles: [{ id: 1 }],
          sharedUsers: [{ id: 3 }],
          saveFilter: true,
          pageSize: 0
        })
      })
      expect(mockSave).not.toHaveBeenCalled()
    })

    it('deletes the configuration and falls back to the default one', async () => {
      openEdit()

      act(() => { mockSaveView!.onDeleteClick() })

      await waitFor(() => { expect(mockSetSelectedGridConfigId).toHaveBeenCalledWith(undefined) })
      expect(mockDelete).toHaveBeenCalledWith({ configurationId: 9 })
      expect(screen.getByText('edit view')).toBeInTheDocument()
    })

    it('offers no delete, and does not update, for the predefined configuration', () => {
      mockGridConfig = savedConfig({ name: 'Predefined' })
      openEdit()

      expect(mockSaveView!.onDeleteClick).toBeUndefined()
      expect(mockSaveView!.formProps.initialValues).not.toHaveProperty('name', 'Predefined')

      act(() => { mockSaveView!.formProps.onFinish({ name: 'x' }) })
      expect(mockUpdate).not.toHaveBeenCalled()
    })
  })

  describe('quick update from the edit view', () => {
    it('overwrites the selected configuration with the draft columns, keeping its settings', () => {
      renderSidebar()

      act(() => { mockEditView!.onUpdateConfigurationClick() })

      expect(mockUpdate).toHaveBeenCalledWith({
        configurationId: 9,
        body: expect.objectContaining({
          name: 'My view',
          description: 'desc',
          setAsFavorite: true,
          shareGlobal: false,
          saveFilter: true,
          filter: expect.objectContaining({ columnFilters: [{ key: 'name', type: 'prepared', filterValue: 'Golf' }] }),
          columns: [expect.objectContaining({ key: 'name' }), expect.objectContaining({ key: 'id' })]
        })
      })
    })

    it('sends an empty description when the configuration has none', () => {
      mockGridConfig = savedConfig({ description: undefined })
      renderSidebar()

      act(() => { mockEditView!.onUpdateConfigurationClick() })

      expect(mockUpdate.mock.calls[0][0]).toEqual(expect.objectContaining({ body: expect.objectContaining({ description: '' }) }))
    })

    it('does nothing without a configuration', () => {
      const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
      mockGridConfig = undefined
      renderSidebar()

      act(() => { mockEditView!.onUpdateConfigurationClick() })

      expect(mockUpdate).not.toHaveBeenCalled()
      expect(consoleError).toHaveBeenCalledWith('No grid configuration available')
      consoleError.mockRestore()
    })
  })
})
