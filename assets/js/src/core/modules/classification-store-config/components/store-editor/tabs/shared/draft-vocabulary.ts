/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

/**
 * The vocabulary the option-label editor addresses while the key definition is being edited.
 *
 * Its own module, and free of every runtime import, for the reason `option-key-types` is: the key
 * definition dialog needs this and must not pull the option-label endpoints - and with them the
 * whole API slice - in behind it.
 */

import { type SelectOption } from '@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced'

/** An option as the definition form holds it before any save: a bare pair, with no label state. */
export interface DraftSelectOption {
  key?: string | null
  value?: string | null
}

/** The display name of a draft option, falling back to what the server published for that value. */
const draftOptionName = (option: DraftSelectOption, published: SelectOption | undefined, value: string): string => {
  if (typeof option.key === 'string' && option.key !== '') return option.key

  return published?.key ?? value
}

/**
 * The vocabulary the label editor addresses: the values the form holds NOW, each carrying the
 * label state the server reported for the same value.
 *
 * The form is the authority on which values exist, because the editor is opened from inside it,
 * after edits the server has not seen. `labelLocalized` can only come from the server, which is
 * what resolved the label - feeding bare draft pairs would make every row read "Not reported" and
 * fire the warning for every key. A value that exists only as a draft has no label state yet, and
 * saying so is the honest answer rather than a regression.
 *
 * Values are deduplicated: `(keyId, optionValue, language)` is the stored row's primary key, so two
 * draft rows carrying the same value are one label address.
 */
export const draftVocabulary = (
  draftOptions: DraftSelectOption[] | null | undefined,
  serverOptions: SelectOption[] | null | undefined
): SelectOption[] => {
  const published = new Map<string, SelectOption>()
  serverOptions?.forEach((option) => { published.set(String(option.value), option) })

  const vocabulary: SelectOption[] = []
  const seen = new Set<string>()

  draftOptions?.forEach((option) => {
    if (option === null || option === undefined) return

    const value = option.value === null || option.value === undefined ? '' : String(option.value)
    // An option with no value has no label address at all, so it is not one the editor can carry.
    if (value === '' || seen.has(value)) return

    seen.add(value)
    const reported = published.get(value)

    vocabulary.push({ ...reported, key: draftOptionName(option, reported, value), value })
  })

  return vocabulary
}
