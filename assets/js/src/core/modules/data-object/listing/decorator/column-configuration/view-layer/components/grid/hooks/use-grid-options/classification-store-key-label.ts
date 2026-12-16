/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

/** The column type whose configuration addresses one classification store key. */
const CLASSIFICATION_STORE_TYPE = 'dataobject.classificationstore'

/** What a classification store column's configuration says about the label of the key it addresses. */
export interface ClassificationStoreKeyLabelConfig {
  /** The key's label resolved for the label language; null where nothing resolved. */
  keyTitle?: string | null
  /** Whether `keyTitle` came from a stored label row, the only rung already written in that language. */
  keyTitleTranslated?: boolean
}

/** As much of a grid column as labelling its header reads. */
interface KeyLabelledColumn {
  type?: string
  config?: ClassificationStoreKeyLabelConfig | null
}

/**
 * The label a classification store column's header shows as it stands, in place of a translation key.
 * Only a stored label row is already written in the requested language, so only that one is taken:
 * below it the title is the technical name, which still wants `t()`, and every other column type
 * reads undefined here and keeps exactly the header it has today.
 */
export const classificationStoreKeyLabel = (column: KeyLabelledColumn): string | undefined => {
  if (column.type !== CLASSIFICATION_STORE_TYPE || column.config?.keyTitleTranslated !== true) {
    return undefined
  }

  const title = column.config.keyTitle

  return typeof title === 'string' && title !== '' ? title : undefined
}
