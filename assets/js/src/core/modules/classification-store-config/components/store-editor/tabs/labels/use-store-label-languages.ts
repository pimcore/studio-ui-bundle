/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { getPrefix } from '@Pimcore/app/api/pimcore/route'
import { api } from '@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced'

// ─── Hand-written store-languages contract ──────────────────────────────────────
// This endpoint shipped after the client was last generated, so it is declared here rather than
// imported; the next regeneration supersedes this block by deleting it.

/** What the endpoint answers: every language the store already holds a label in. */
export interface ClassificationStoreStoreLabelLanguages {
  storeId: number
  languages: string[]
}

export interface ClassificationStoreLabelStoreLanguagesApiArg {
  storeId: number
}

const storeLanguagesApi = api.injectEndpoints({
  endpoints: (build) => ({
    classificationStoreLabelStoreLanguages: build.query<
      ClassificationStoreStoreLabelLanguages,
      ClassificationStoreLabelStoreLanguagesApiArg
    >({
      query: ({ storeId }) => ({
        url: `${getPrefix()}/classification-store/labels/stores/${storeId}/languages`
      }),
      // the same tag every label write invalidates, so a first label in a new language shows up
      providesTags: ['Classification Store']
    })
  }),
  overrideExisting: false
})

const { useClassificationStoreLabelStoreLanguagesQuery } = storeLanguagesApi

export interface StoreLabelLanguages {
  /** The languages the store holds labels in, as the server ordered them; empty until it answers. */
  languages: string[]
  isLoading: boolean
}

/**
 * The read behind both language pickers. A picker offers what the store has; a language the
 * installation has not enabled is in here too, because the store holds it, and import is the only
 * door such a language comes through.
 */
export const useStoreLabelLanguages = (storeId: number, enabled = true): StoreLabelLanguages => {
  const { data, isLoading } = useClassificationStoreLabelStoreLanguagesQuery(
    { storeId },
    { skip: !enabled }
  )

  return { languages: data?.languages ?? [], isLoading }
}
