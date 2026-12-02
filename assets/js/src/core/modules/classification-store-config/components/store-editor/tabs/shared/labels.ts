/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

/** The entity kinds the label endpoints address, as their path segment spells them. */
export type LabelEntityType = 'store' | 'collection' | 'group' | 'subgroup' | 'key'

/** The kinds the store editor can list; a store is a single entity and has no listing. */
export type ListedLabelEntityType = Exclude<LabelEntityType, 'store'>

/**
 * The languages a picker may write a label in: the ones the store already holds, plus the ones the
 * installation has enabled, plus whatever the caller already has on screen and must stay editable.
 *
 * The editor works from what exists plus what you may add, and import is the only door an arbitrary
 * locale comes through - so there is no free entry anywhere in it. Sorted rather than left in the
 * order the two sources report it, which is the server's for one and the installation's for the other.
 */
export const writableLanguages = (
  stored: string[],
  configured: string[],
  alreadyOnScreen: string[] = []
): string[] => {
  const languages = new Set<string>()

  for (const language of [...stored, ...configured, ...alreadyOnScreen]) {
    const trimmed = language.trim()
    if (trimmed !== '') languages.add(trimmed)
  }

  return [...languages].sort((left, right) => left.localeCompare(right))
}

