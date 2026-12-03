/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import {
  type ClassificationStoreLabelLanguagesOfAStore,
  useClassificationStoreLabelStoreLanguagesQuery
} from '@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced'

/** What the endpoint answers: every language the store already holds a label in. */
export type ClassificationStoreStoreLabelLanguages = ClassificationStoreLabelLanguagesOfAStore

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
