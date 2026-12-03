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
  type ClassificationStoreEntityLabels,
  type ClassificationStoreLabelsOfSeveralEntities,
  useClassificationStoreLabelStoreEntitiesQuery
} from '@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced'
import { type ListedLabelEntityType } from '../shared/labels'
import { type EntityLabelMap } from './label-entity'

/** What the endpoint answers: one entry per entity of the page, each with every language it holds. */
export type ClassificationStoreStoreEntityLabels = ClassificationStoreLabelsOfSeveralEntities

export interface EntityLabelBatch {
  /** Every language of every entity of the page; an entity holding nothing is an empty record. */
  labels: EntityLabelMap
  isLoading: boolean
  isFetching: boolean
  /** True until the labels of THIS page have arrived; an edit before that would write a blank pair. */
  isPending: boolean
  isError: boolean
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
    // the generated contract takes the ids as the comma-separated string the endpoint documents
    () => ({ storeId, entityType, entityIds: key }),
    [storeId, entityType, key]
  )

  // `currentData`, never `data`: while a new page or entity type is being read, `data` still holds
  // the PREVIOUS answer, and a pair read out of it belongs to rows that are no longer on screen.
  const { currentData, isLoading, isFetching, isError, refetch } = useClassificationStoreLabelStoreEntitiesQuery(
    args,
    { skip: key === '' }
  )

  const labels = useMemo(() => toMap(currentData?.items ?? []), [currentData])

  return {
    labels,
    isLoading,
    isFetching,
    // a skipped read (no rows to ask about) is not pending - there is nothing to wait for
    isPending: key !== '' && currentData === undefined && !isError,
    isError,
    refetch: () => { void refetch() }
  }
}
