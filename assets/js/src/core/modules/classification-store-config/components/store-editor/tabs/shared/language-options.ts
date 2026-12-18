/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

export interface LanguageOption {
  value: string
  label: string
}

/**
 * The searchable text of one side of an option. Only a string or a number says anything a reader
 * typed; anything else would stringify to its type name and match every needle it contains.
 */
const text = (value: unknown): string =>
  typeof value === 'string' || typeof value === 'number' ? String(value).toLowerCase() : ''

/** Matches an option by its display name as well as by its locale, so "German" and "de" both find `de`. */
export const matchesLanguageOption = (
  input: string,
  option?: { label?: unknown, value?: unknown }
): boolean => {
  const needle = input.toLowerCase()

  return text(option?.label).includes(needle) || text(option?.value).includes(needle)
}

/**
 * The locales on offer, minus the ones already taken.
 *
 * The lookup answers every locale the installation knows of rather than the ones it has enabled,
 * which is what lets a label be written in a locale that is not enabled yet - the endpoint stores
 * it either way.
 */
export const addableLanguageOptions = (
  lookup: Record<string, string>,
  taken: string[]
): LanguageOption[] =>
  Object.entries(lookup)
    .filter(([locale]) => !taken.includes(locale))
    .map(([locale, displayName]) => ({ value: locale, label: displayName }))
