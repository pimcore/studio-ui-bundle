/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { useMemo } from 'react'
import {
  useClassificationStoreConfigurationCollectionCollectionQuery,
  useClassificationStoreConfigurationGroupCollectionQuery,
  useClassificationStoreConfigurationKeyCollectionQuery,
  useClassificationStoreConfigurationSubGroupCollectionQuery
} from '@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced'
import { type ListedLabelEntityType } from '../shared/labels'
import { type LabelTranslationEntity } from './label-translation-row'

interface IUseLabelEntityCollectionArgs {
  storeId: number
  entityType: ListedLabelEntityType
  page: number
  pageSize: number
  searchTerm: string
}

interface LabelEntityCollection {
  entities: LabelTranslationEntity[]
  total: number
  isLoading: boolean
  isFetching: boolean
}

/**
 * The entities of one kind the two-column editor works through.
 *
 * All four listings are subscribed and three are skipped, because a hook cannot be called
 * conditionally; `store` is not among them, as a store is a single entity and has no listing.
 */
export const useLabelEntityCollection = ({
  storeId,
  entityType,
  page,
  pageSize,
  searchTerm
}: IUseLabelEntityCollectionArgs): LabelEntityCollection => {
  const queryArgs = useMemo(() => ({
    storeId,
    body: {
      filters: {
        page,
        pageSize,
        columnFilters: searchTerm.length > 0
          ? [{ type: 'search', filterValue: searchTerm }]
          : []
      }
    }
  }), [storeId, page, pageSize, searchTerm])

  const keys = useClassificationStoreConfigurationKeyCollectionQuery(queryArgs, { skip: entityType !== 'key' })
  const groups = useClassificationStoreConfigurationGroupCollectionQuery(queryArgs, { skip: entityType !== 'group' })
  const subGroups = useClassificationStoreConfigurationSubGroupCollectionQuery(queryArgs, { skip: entityType !== 'subgroup' })
  const collections = useClassificationStoreConfigurationCollectionCollectionQuery(queryArgs, { skip: entityType !== 'collection' })

  const active = { key: keys, group: groups, subgroup: subGroups, collection: collections }[entityType]

  return {
    entities: (active.data?.items ?? []).map((item) => ({ id: item.id, name: item.name })),
    total: active.data?.totalItems ?? 0,
    isLoading: active.isLoading,
    isFetching: active.isFetching
  }
}
