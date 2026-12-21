/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

/* eslint-disable max-lines */

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { isEmpty, isUndefined } from 'lodash'
import { useGridConfig as useTabGridConfig } from './hooks/use-grid-config'
import { useUser } from '@Pimcore/modules/auth/hooks/use-user'
import { EditView } from './views/edit-view'
import { SaveView } from './views/save-view'
import { defaultValues } from './forms/save-form'
import { type DropdownMenuProps } from '@Pimcore/components/dropdown/dropdown'
import { Content } from '@Pimcore/components/content/content'
import { useRoleGetShareCollectionQuery } from '@Pimcore/modules/user/roles/roles-api-slice-enhanced'
import { useUserGetShareCollectionQuery } from '@Pimcore/modules/user/user-api-slice-enhanced'
import { useAvailableColumns } from '@Pimcore/modules/element/listing/decorators/utils/column-configuration/context-layer/provider/available-columns/use-available-columns'
import { type AvailableColumn } from '@Pimcore/modules/element/listing/decorators/utils/column-configuration/context-layer/provider/available-columns/available-columns-provider'
import { useSelectedColumns } from '@Pimcore/modules/element/listing/abstract/configuration-layer/provider/selected-columns/use-selected-columns'
import { useGridConfig } from '@Pimcore/modules/element/listing/decorators/utils/column-configuration/context-layer/provider/grid-config/use-grid-config'
import { type GridConfigData } from '@Pimcore/modules/element/listing/decorators/utils/column-configuration/context-layer/provider/grid-config/grid-config-provider'
import { useSelectedGridConfigId } from '@Pimcore/modules/element/listing/decorators/utils/column-configuration/context-layer/provider/selected-grid-config-id/use-selected-grid-config-id'
import { useSettings } from '@Pimcore/modules/element/listing/abstract/settings/use-settings'
import { type GridColumnRequest, type GridFilter, useDataObjectDeleteGridConfigurationByConfigurationIdMutation, useDataObjectGetGridConfigurationQuery, useDataObjectListSavedGridConfigurationsQuery, useDataObjectSaveGridConfigurationMutation, useDataObjectUpdateGridConfigurationMutation } from '@Pimcore/modules/data-object/data-object-api-slice-enhanced'
import { prepareFieldFilters, useAppliedFiltersOptional, useElementFilterContext } from '@Pimcore/modules/element/listing/decorators/general-filters/element-filters'
import { normalizeSavedGridFilter } from '@Pimcore/modules/data-object/listing/decorator/column-configuration/configuration-layer/components/column-config-loader/restore-field-filters'
import { type FieldFilter } from '@Pimcore/modules/element/listing/decorators/general-filters/context-layer/provider/field-filters/field-filters-provider'
import { useClassDefinitionSelection } from '@Pimcore/modules/data-object/listing/decorator/class-definition-selection/context-layer/provider/use-class-definition-selection'
import { useClassificationStoreModal } from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/components/classification-store/provider/classifcation-store-modal-provider'
import { TabId } from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/components/classification-store/types'
import { type ClassificationStoreModalProps } from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/components/classification-store/components/classification-store-modal/classification-store-modal'
import { hasFieldDefinition } from '@Pimcore/modules/element/listing/decorators/utils/column-configuration/has-field-definition'
import { prepareGridConfigColumn } from '@Pimcore/modules/element/listing/decorators/utils/column-configuration/prepare-grid-config-column'
import { Form } from '@sdk/components'
import { applyColumnConfigurationDraft, buildColumnConfigurationDraft, withoutSearchModeDraftColumns } from '@Pimcore/modules/element/listing/decorators/utils/column-configuration/search-mode-draft-columns'
import { type ClassificationStoreColumnUpdate, classificationStoreColumnsToAdd } from './classification-store-group-columns'

enum ViewState {
  Edit = 'edit',
  Save = 'save',
  Update = 'update'
}

const prepareColumns = (columns: AvailableColumn[]): GridColumnRequest[] => {
  return withoutSearchModeDraftColumns(columns).map((column) => ({
    ...prepareGridConfigColumn(column),
    type: column.type,
    config: (column.__meta?.advancedColumnConfig ?? column.config) as GridColumnRequest['config']
  }))
}

export const GridConfigInner = (): React.JSX.Element => {
  const { useElementId } = useSettings()
  const { availableColumns, getAvailableColumnsTree, getAdvancedColumnTemplate } = useAvailableColumns()
  const { visibleColumns, setSelectedColumns, isSearchModeColumn, updateSearchModeColumnPlacements } = useSelectedColumns()
  const { columns, setColumns, addColumn, addColumns } = useTabGridConfig()
  const { getId } = useElementId()
  const userData = useUser()
  const { id: selectedGridConfigId, setId: setSelectedGridConfigId } = useSelectedGridConfigId()
  const { gridConfig, setGridConfig } = useGridConfig()
  const { selectedClassDefinition } = useClassDefinitionSelection()
  const { openModal } = useClassificationStoreModal({ onUpdate: onClassificationStoreUpdate })

  const { isLoading, isFetching, data } = useDataObjectListSavedGridConfigurationsQuery({
    classId: selectedClassDefinition?.id ?? ''
  }, { skip: selectedClassDefinition === undefined })
  const { data: roleList } = useRoleGetShareCollectionQuery()
  const { data: userList } = useUserGetShareCollectionQuery()
  const { isFetching: gridConfigIsLoading } = useDataObjectGetGridConfigurationQuery({
    classId: selectedClassDefinition?.id ?? '',
    folderId: getId(),
    configurationId: selectedGridConfigId
  }, { skip: selectedClassDefinition === undefined })

  const [fetchSaveGridConfig, { isLoading: isSaveLoading }] = useDataObjectSaveGridConfigurationMutation()
  const [fetchUpdateGridConfig, { isLoading: isUpdating }] = useDataObjectUpdateGridConfigurationMutation()
  const [fetchDeleteGridConfig, { isLoading: isDeleting }] = useDataObjectDeleteGridConfigurationByConfigurationIdMutation()

  const appliedFiltersStore = useAppliedFiltersOptional()
  const elementFilterContext = useElementFilterContext()

  /**
   * Returns undefined when the generalFilters decorator isn't mounted, since the current
   * filter state can't be computed without it.
   */
  const buildFilterPayload = (): GridFilter | undefined => {
    if (isUndefined(appliedFiltersStore)) {
      return undefined
    }

    return {
      page: 1,
      pageSize: 0,
      includeDescendants: false,
      columnFilters: prepareFieldFilters((appliedFiltersStore.values.fieldFilters ?? []) as FieldFilter[], elementFilterContext)
    }
  }

  /**
   * The save/update API clears a template's saved filter whenever saveFilter is false - it's
   * not a "leave unchanged" flag. So when generalFilters isn't mounted and buildFilterPayload
   * can't compute the current filter state, fall back to the source config's own
   * saveFilter/filter (the template being updated, or the one being cloned via "save as new")
   * instead of erasing it.
   */
  const buildFilterFields = (config: GridConfigData['gridConfig']): { saveFilter: boolean, filter: GridFilter | undefined } => {
    const filterPayload = buildFilterPayload()

    if (!isUndefined(filterPayload)) {
      return { saveFilter: true, filter: filterPayload }
    }

    return { saveFilter: config?.saveFilter ?? false, filter: normalizeSavedGridFilter(config?.filter) }
  }

  const [view, setView] = useState<ViewState>(ViewState.Edit)
  const [form] = Form.useForm()

  const gridConfigSnapshot = useRef<GridConfigData['gridConfig']>(undefined)

  const openSaveView = (nextView: ViewState): void => {
    gridConfigSnapshot.current = gridConfig
    setView(nextView)
  }

  const onSaveViewCancelClick = (): void => {
    if (gridConfigSnapshot.current !== undefined) {
      setGridConfig(gridConfigSnapshot.current)
    }
    setView(ViewState.Edit)
  }

  const isSavedConfiguration = gridConfig?.name !== 'Predefined' && gridConfig !== undefined

  const savedGridConfigurations: DropdownMenuProps['items'] = useMemo(() => {
    if (data !== undefined) {
      return data.items?.map((item) => {
        return {
          key: item.id,
          label: item.name,
          onClick: () => {
            setSelectedGridConfigId(item.id)
          }
        }
      }) ?? []
    }
    return []
  }, [data])

  // re-syncs on apply and when the applied search mode adds or drops its columns
  useEffect(() => {
    setColumns(buildColumnConfigurationDraft(visibleColumns, isSearchModeColumn, (column): AvailableColumn => ({
      ...column.originalApiDefinition as AvailableColumn,
      locale: column?.locale,
      width: column.width
    })))
  }, [visibleColumns])

  function onClassificationStoreUpdate (data: ClassificationStoreColumnUpdate & { modalContext: ClassificationStoreModalProps }): void {
    const fieldDefinition = data.modalContext
    const baseColumn = availableColumns.find(col => col.key === fieldDefinition.name && col.type === 'dataobject.classificationstore')

    if (baseColumn === undefined) {
      throw new Error('Could not find base column for classification store field ' + fieldDefinition.name)
    }

    const columnsToAdd = classificationStoreColumnsToAdd(data, baseColumn, columns)

    if (isEmpty(columnsToAdd)) {
      return
    }

    addColumns(columnsToAdd)
  }

  const onColumnClick = (column: AvailableColumn): void => {
    if (column.type === 'dataobject.classificationstore') {
      if (!hasFieldDefinition(column.config)) {
        throw new Error('Field definition is missing in column config')
      }

      const fieldDefinition = column.config.fieldDefinition as ClassificationStoreModalProps

      openModal({
        ...fieldDefinition,
        fieldName: fieldDefinition.name,
        // No Keys across groups here: a column shows one value, and a key read across its groups is
        // a search, not a column. Showing every group's Length is picking each of them as a column.
        allowedTabs: [TabId.Group, TabId.GroupByKey]
      })
    } else {
      addColumn(column)
    }
  }

  const availableColumnsTree = useMemo(() => getAvailableColumnsTree(), [getAvailableColumnsTree, columns])

  function onAddAdvancedColumn (): void {
    const advancedColumn = getAdvancedColumnTemplate()

    if (advancedColumn !== undefined) {
      addColumn(advancedColumn)
    }
  }

  function onDeleteClick (): void {
    if (isSavedConfiguration) {
      fetchDeleteGridConfig({ configurationId: gridConfig.id! }).then(() => {
        setView(ViewState.Edit)
        setSelectedGridConfigId(undefined)
      }).catch((error) => {
        console.error('Failed to switch to edit view', error)
      })
    }
  }

  function onUpdatedConfigurationClick (): void {
    if (gridConfig === undefined) {
      console.error('No grid configuration available')
      return
    }

    const { saveFilter, filter } = buildFilterFields(gridConfig)

    fetchUpdateGridConfig({
      configurationId: gridConfig.id!,
      body: {
        folderId: getId(),
        columns: prepareColumns(columns),
        name: gridConfig.name,
        description: gridConfig.description ?? '',
        setAsFavorite: gridConfig.setAsFavorite,
        shareGlobal: gridConfig.shareGlobal,
        sharedRoles: gridConfig.sharedRoles,
        sharedUsers: gridConfig.sharedUsers,
        saveFilter,
        filter,
        pageSize: 0
      }
    }).catch((error) => {
      console.error('Failed to update grid configuration', error)
    })
  }

  function onFormFinish (values: any): void {
    const columnsToSave = prepareColumns(columns)
    const isShareGlobally = values.shareGlobally === true

    // for global sharing the sharedUsers and sharedRoles need to be cleared
    // @todo Check if we really should modify the global grid config here...
    if (isShareGlobally && !isEmpty(gridConfig)) {
      setGridConfig({
        ...gridConfig,
        sharedUsers: [],
        sharedRoles: []
      })
    }

    if (view === ViewState.Update && isSavedConfiguration) {
      const { saveFilter, filter } = buildFilterFields(gridConfig)

      fetchUpdateGridConfig({
        configurationId: gridConfig.id!,
        body: {
          folderId: getId(),
          columns: columnsToSave,
          name: values.name,
          description: values.description,
          setAsFavorite: values.setAsDefault,
          shareGlobal: values.shareGlobally,
          sharedRoles: gridConfig.sharedRoles,
          sharedUsers: gridConfig.sharedUsers,
          saveFilter,
          filter,
          pageSize: 0
        }
      }).catch((error) => {
        console.error('Failed to update grid configuration', error)
      }).then(() => {
        setView(ViewState.Edit)
      }).catch((error) => {
        console.error('Failed to switch to edit view', error)
      })
    }

    if (view === ViewState.Save) {
      const { saveFilter, filter } = buildFilterFields(gridConfig)

      fetchSaveGridConfig({
        classId: selectedClassDefinition!.id,
        body: {
          folderId: getId(),
          columns: columnsToSave,
          name: values.name,
          description: values.description,
          setAsFavorite: values.setAsDefault,
          shareGlobal: values.shareGlobally,
          sharedRoles: gridConfig?.sharedRoles,
          sharedUsers: gridConfig?.sharedUsers,
          saveFilter,
          filter,
          pageSize: 0
        }
      }).catch((error) => {
        console.error('Failed to save grid configuration', error)
      }).then((response) => {
        if (response?.data !== undefined) {
          setSelectedGridConfigId(response.data.id)
          setView(ViewState.Edit)
        }
      }).catch((error) => {
        console.error('Failed to switch to edit view', error)
      })
    }
  }

  const onCancelClick = (): void => {
    setColumns(buildColumnConfigurationDraft(visibleColumns, isSearchModeColumn, (column): AvailableColumn => ({ ...column.originalApiDefinition as AvailableColumn, width: column.width })))
  }

  const onApplyClick = (): void => {
    applyColumnConfigurationDraft(columns, column => {
      return {
        key: column.key,
        locale: column.locale === null && column.localizable ? undefined : column.locale,
        type: column.type,
        config: column.config,
        sortable: column.sortable,
        editable: column.editable,
        localizable: column.localizable,
        exportable: column.exportable,
        frontendType: column.frontendType,
        group: column.group,
        width: column.width,
        originalApiDefinition: column
      }
    }, setSelectedColumns, updateSearchModeColumnPlacements)
  }

  if (gridConfigIsLoading || isDeleting) {
    return <Content loading />
  }

  return (
    <>
      { view === ViewState.Edit && (
        <EditView
          availableColumnsTree={ availableColumnsTree }
          columns={ columns }
          currentUserId={ userData?.id }
          gridConfig={ gridConfig }
          isLoading={ isLoading || isFetching }
          isUpdating={ isUpdating }
          onAddAdvancedColumn={ onAddAdvancedColumn }
          onApplyClick={ onApplyClick }
          onCancelClick={ onCancelClick }
          onColumnSelect={ onColumnClick }
          onEditConfigurationClick={ () => {
            openSaveView(ViewState.Update)
          } }
          onSaveConfigurationClick={ () => { openSaveView(ViewState.Save) } }
          onUpdateConfigurationClick={ onUpdatedConfigurationClick }
          savedGridConfigurations={ savedGridConfigurations }
        />
      ) }

      { (view === ViewState.Save || view === ViewState.Update) && (
        <SaveView
          formProps={ {
            form,
            onFinish: onFormFinish,
            initialValues:
              view === ViewState.Update && isSavedConfiguration
                ? {
                    name: gridConfig?.name,
                    description: gridConfig?.description,
                    setAsDefault: gridConfig?.setAsFavorite,
                    shareGlobally: gridConfig?.shareGlobal
                  }
                : {
                    ...defaultValues
                  }
          } }
          isDeleting={ isDeleting }
          isLoading={ isSaveLoading || isUpdating }
          modificationDate={ gridConfig?.modificationDate }
          onCancelClick={ onSaveViewCancelClick }
          onDeleteClick={ isSavedConfiguration ? onDeleteClick : undefined }
          roleList={ roleList }
          saveAsNewConfiguration={ view === ViewState.Save }
          userList={ userList }
          userName={ userData?.username }
        />
      ) }
    </>
  )
}
