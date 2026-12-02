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
import { type LabelEntity } from './label-entity'

interface IUseLabelEntityCollectionArgs {
  storeId: number
  entityType: ListedLabelEntityType
  page: number
  pageSize: number
  searchTerm: string
}

interface LabelEntityCollection {
  entities: LabelEntity[]
  total: number
  isLoading: boolean
  isFetching: boolean
  /** Re-reads the current page, for the toolbar's refresh. */
  refetch: () => void
}

/** A listed entity carries a name and a description; only a key carries a title of its own. */
interface ListedEntity {
  id: number
  name: string
  title?: string | null
  description?: string | null
}

const toEntity = (item: ListedEntity): LabelEntity => ({
  id: item.id,
  name: item.name,
  title: item.title ?? '',
  description: item.description ?? ''
})

/**
 * The entities of one kind the grid draws a row for.
 *
 * The configuration's own texts are carried along rather than dropped: they are the first column,
 * and on a store holding no label at all they are the only thing there is to translate from.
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
    entities: ((active.data?.items ?? []) as ListedEntity[]).map(toEntity),
    total: active.data?.totalItems ?? 0,
    isLoading: active.isLoading,
    isFetching: active.isFetching,
    refetch: () => { void active.refetch() }
  }
}
