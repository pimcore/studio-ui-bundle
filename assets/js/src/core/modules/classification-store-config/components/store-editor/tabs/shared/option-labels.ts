/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { type SelectOption } from '@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced'

/** The key types that carry an option vocabulary at all. */
const OPTION_KEY_TYPES = ['select', 'multiselect']

export const holdsOptions = (keyType: string | null | undefined): boolean =>
  keyType !== null && keyType !== undefined && OPTION_KEY_TYPES.includes(keyType)

/**
 * Where an option's label came from.
 *
 * `unknown` is not "falls back": the flag is absent from the `SelectOption` schema the store
 * editor's endpoints answer with, so a response that does not carry it says nothing either way
 * and must not be shown as if it did.
 */
export type OptionLabelState = 'localized' | 'fallback' | 'unknown'

const readFlag = (option: SelectOption): unknown => {
  const direct = (option as unknown as Record<string, unknown>).labelLocalized
  if (direct !== undefined) return direct

  return option.additionalAttributes?.labelLocalized
}

export const optionLabelState = (option: SelectOption): OptionLabelState => {
  const flag = readFlag(option)
  if (flag === true) return 'localized'
  if (flag === false) return 'fallback'

  return 'unknown'
}

/** Whether nothing in the set said where its label came from, which is a gap and not an answer. */
export const reportsNoLabelState = (options: SelectOption[]): boolean =>
  options.length > 0 && options.every((option) => optionLabelState(option) === 'unknown')
