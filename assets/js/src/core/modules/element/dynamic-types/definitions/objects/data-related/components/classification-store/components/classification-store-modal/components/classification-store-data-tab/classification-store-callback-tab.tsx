/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { isUndefined } from 'lodash'
import { type RowSelectionState } from '@tanstack/react-table'
import { Refetch } from '../refetch/refetch'
import { Pagination } from '../pagination/pagination'
import { Split } from '@Pimcore/components/split/split'
import { Box } from '@Pimcore/components/box/box'
import { Toolbar } from '@Pimcore/components/toolbar/toolbar'
import { Content } from '@Pimcore/components/content/content'
import { ContentLayout } from '@Pimcore/components/content-layout/content-layout'
import { SearchInput } from '@Pimcore/components/search-input/search-input'
import { Grid } from '@Pimcore/components/grid/grid'
import { Button } from '@Pimcore/components/button/button'
import { useClassificationStore } from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/components/classification-store/provider'
import { TabId } from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/components/classification-store/types'
import {
  useLazyClassificationStoreGetLayoutByGroupQuery,
  useLazyClassificationStoreGetLayoutByKeyQuery
} from '@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced'
import type {
  ClassificationStoreCollection2,
  ClassificationStoreGroupLayout2,
  ClassificationStoreKeySelection
} from '@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced'
import trackError, { ApiError, GeneralError, isApiErrorData } from '@Pimcore/modules/app/error-handler'
import { useClassificationStoreModal } from '../../../../provider/classifcation-store-modal-provider'

interface ClassificationStoreCallbackTabProps<T> {
  tabId: TabId
  queryHook: (args: any, options?: any) => {
    isLoading: boolean
    isFetching: boolean
    data?: { items: T[], totalItems: number }
    refetch: () => void
  }
  queryArgs: any
  columns: any[]
  singleSelection?: boolean
}

export const ClassificationStoreCallbackTab = <T,>({ tabId, queryHook, queryArgs, columns, singleSelection = false }: ClassificationStoreCallbackTabProps<T>): React.JSX.Element => {
  const { getSearchValue, setSearchValue, closeModal } = useClassificationStore()
  const { fireUpdateEvent } = useClassificationStoreModal({})
  const { t } = useTranslation()

  const [searchTerm, setSearchTerm] = useState(getSearchValue(tabId))
  const [searchQuery, setSearchQuery] = useState(getSearchValue(tabId))
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  const [selectedItems, setSelectedItems] = useState<RowSelectionState | undefined>(undefined)
  const [isApplyingSelection, setIsApplyingSelection] = useState(false)

  // Both key tabs list key-group relations, so their rows are addressed the same way; only what the
  // picked key becomes differs, and that is decided from the tab id by the consumer of the update.
  const isKeyRow = tabId === TabId.GroupByKey || tabId === TabId.KeysAcrossGroups

  const { isLoading, data, isFetching, refetch } = queryHook(
    { ...queryArgs, page, pageSize, searchTerm },
    { refetchOnMountOrArgChange: true }
  )

  const [fetchLayoutByKey] = useLazyClassificationStoreGetLayoutByKeyQuery()
  const [fetchLayoutByGroup] = useLazyClassificationStoreGetLayoutByGroupQuery()

  const fetchLayoutDataByKey = async (keyId: string, groupId: number): Promise<ClassificationStoreCollection2> => {
    return await fetchLayoutByKey({
      fieldName: queryArgs.fieldName,
      keyId: Number.parseInt(keyId),
      groupId
    }).unwrap()
  }

  // No objectId: the surfaces that open the modal through a callback have no object in context
  const fetchLayoutDataByGroup = async (groupId: string): Promise<ClassificationStoreGroupLayout2> => {
    return await fetchLayoutByGroup({
      fieldName: queryArgs.fieldName,
      groupId: Number.parseInt(groupId)
    }).unwrap()
  }

  const handleSearch = (value: string): void => {
    setSearchValue(tabId, value)
    setSearchTerm(value)
  }

  const handleApplySelectionClick = async (): Promise<void> => {
    const selectedKeys = Object.keys(selectedItems ?? {})
    // The update carries the layouts themselves, so every consumer of it reads the fields the
    // endpoint answers with - the group title among them - off a checked type.
    const promisesList: Array<Promise<ClassificationStoreKeySelection | ClassificationStoreGroupLayout2>> = []

    for (const key of selectedKeys) {
      if (tabId === TabId.Collection) {
        throw new Error('Collections are not supported in callback version')
      }

      if (tabId === TabId.Group) {
        promisesList.push(fetchLayoutDataByGroup(key))
      }

      if (isKeyRow) {
        const itemId = key.split('-')[1]
        // On the across-groups tab this is the anchor group the endpoint listed the key under; the
        // layout of a key is the same in every group, and the row records that it spans them.
        const groupId = Number.parseInt(key.split('-')[0])

        const promise = fetchLayoutDataByKey(itemId, groupId).then((itemData): ClassificationStoreKeySelection => {
          return {
            ...itemData,
            groupId
          }
        })

        promisesList.push(promise)
      }
    }

    let data: Array<ClassificationStoreKeySelection | ClassificationStoreGroupLayout2>

    try {
      data = await Promise.all(promisesList)
    } catch (error: any) {
      // A failed layout request must not fire a partial update or close the modal with no
      // feedback: report it and leave the selection in place so it can be retried.
      setIsApplyingSelection(false)
      trackError(isApiErrorData(error) ? new ApiError(error) : new GeneralError(error?.message as string))

      return
    }

    fireUpdateEvent({
      type: tabId,
      data
    })

    setIsApplyingSelection(false)
    closeModal()
  }

  return (
    <Content
      loading={ isApplyingSelection }
      style={ { height: '100%' } }
    >
      <ContentLayout
        renderToolbar={
          <Toolbar
            borderStyle='primary'
            theme='secondary'
          >
            <Split size='extra-small'>
              <Refetch
                isFetching={ isFetching }
                refetch={ refetch }
              />
              <Pagination
                page={ page }
                pageSize={ pageSize }
                setPage={ setPage }
                setPageSize={ setPageSize }
                totalItems={ data?.totalItems ?? 0 }
              />
            </Split>
            <Button
              disabled={ isLoading }
              onClick={ handleApplySelectionClick }
              type="primary"
            >
              {t('common.apply-selection')}
            </Button>
          </Toolbar>
            }
        renderTopBar={
          <Toolbar
            borderStyle='primary'
            padding={ { top: 'extra-small', bottom: 'extra-small', left: 'none', right: 'none' } }
            position='top'
            size='auto'
            theme='secondary'
          >
            <SearchInput
              maxWidth='100%'
              onChange={ (event) => { setSearchQuery(event.target.value) } }
              onSearch={ handleSearch }
              value={ searchQuery }
            />
          </Toolbar>
            }
      >
        <Box padding={ { top: 'small', bottom: 'small' } }>
          <Grid
            autoWidth
            columns={ columns }
            data={ data?.items ?? [] }
            enableMultipleRowSelection={ !singleSelection }
            enableRowSelection={ singleSelection }
            isLoading={ isLoading }
            onSelectedRowsChange={ (row: RowSelectionState) => { setSelectedItems(row) } }
            resizable
            selectedRows={ selectedItems }
            setRowId={ (row) => isKeyRow && !isUndefined(row.groupId) ? `${row.groupId}-${row.keyId}` : row.id }
          />
        </Box>
      </ContentLayout>
    </Content>
  )
}
