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
import { getPrefix } from '@Pimcore/app/api/pimcore/route'
import {
  type ClassificationStoreEntityLabels,
  api
} from '@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced'
import { type ListedLabelEntityType } from '../shared/labels'
import { type EntityLabelMap } from './label-entity'

// ─── Hand-written batch-labels contract ─────────────────────────────────────────
// This endpoint is newer than the last generation of the client, so it is declared here rather
// than imported; the next regeneration supersedes this block by deleting it.

/** What the endpoint answers: one entry per entity of the page, each with every language it holds. */
export interface ClassificationStoreStoreEntityLabels {
  storeId: number
  entityType: string
  items: ClassificationStoreEntityLabels[]
}

export interface ClassificationStoreLabelStoreEntitiesApiArg {
  storeId: number
  entityType: ListedLabelEntityType
  entityIds: number[]
}

const entityLabelsApi = api.injectEndpoints({
  endpoints: (build) => ({
    classificationStoreLabelStoreEntities: build.query<
      ClassificationStoreStoreEntityLabels,
      ClassificationStoreLabelStoreEntitiesApiArg
    >({
      query: ({ storeId, entityType, entityIds }) => ({
        url: `${getPrefix()}/classification-store/labels/stores/${storeId}/entities/${entityType}`,
        params: { entityIds: entityIds.join(',') }
      }),
      // the same tag every label write invalidates, so a saved cell comes back on the next read
      providesTags: ['Classification Store']
    })
  }),
  overrideExisting: false
})

const { useClassificationStoreLabelStoreEntitiesQuery } = entityLabelsApi

export interface EntityLabelBatch {
  /** Every language of every entity of the page; an entity holding nothing is an empty record. */
  labels: EntityLabelMap
  isLoading: boolean
  isFetching: boolean
  /** Re-reads the labels of the current page, for the toolbar's refresh. */
  refetch: () => void
}

const toMap = (items: ClassificationStoreEntityLabels[]): EntityLabelMap => {
  const map: EntityLabelMap = {}

  items.forEach((item) => {
    const languages: Record<string, { title: string, description: string }> = {}

    item.labels.forEach((label) => {
      languages[label.language] = { title: label.title ?? '', description: label.description ?? '' }
    })

    map[item.entityId] = languages
  })

  return map
}

/**
 * The labels of one page in one request.
 *
 * The per-entity read answers one entity, so a grid of twenty rows cost twenty requests; this is
 * the same answer for the whole page. The ids are the page the listing just handed back, so the
 * two reads always describe the same rows.
 */
export const useEntityLabelBatch = (
  storeId: number,
  entityType: ListedLabelEntityType,
  entityIds: number[]
): EntityLabelBatch => {
  // the listing hands back a new array every render, so the joined ids are what identify the page
  const key = entityIds.join(',')
  const args = useMemo(
    () => ({ storeId, entityType, entityIds: key === '' ? [] : key.split(',').map(Number) }),
    [storeId, entityType, key]
  )

  const { data, isLoading, isFetching, refetch } = useClassificationStoreLabelStoreEntitiesQuery(
    args,
    { skip: key === '' }
  )

  const labels = useMemo(() => toMap(data?.items ?? []), [data])

  return { labels, isLoading, isFetching, refetch: () => { void refetch() } }
}
