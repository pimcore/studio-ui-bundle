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
  type ClassificationStoreLabelDetail,
  type ClassificationStoreLabelWrite
} from '@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced'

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

/** One language of an entity, as the editor holds it: never null, so an input can bind to it. */
export interface LabelRow {
  language: string
  title: string
  description: string
}

export type LabelRowError = 'language-required' | 'language-duplicate'

export const toLabelRows = (labels: ClassificationStoreLabelDetail[] | undefined): LabelRow[] =>
  (labels ?? []).map((label) => ({
    language: label.language,
    title: label.title ?? '',
    description: label.description ?? ''
  }))

/** Both texts empty is the delete gesture: the save names the language with nothing in it. */
export const isClearedRow = (row: LabelRow): boolean =>
  row.title.trim() === '' && row.description.trim() === ''

/** A row the user added and left untouched; it is dropped rather than reported. */
const isBlankRow = (row: LabelRow): boolean => row.language.trim() === '' && isClearedRow(row)

/**
 * The server answers 422 for a language named twice, so the clash is caught here instead.
 * A language the installation has not enabled is deliberately not an error: the endpoint stores
 * it, which is what carries an import for a locale that is not switched on yet.
 */
export const labelRowErrors = (rows: LabelRow[]): Array<LabelRowError | undefined> => {
  const counts = new Map<string, number>()
  rows.forEach((row) => {
    const language = row.language.trim()
    if (language !== '') counts.set(language, (counts.get(language) ?? 0) + 1)
  })

  return rows.map((row): LabelRowError | undefined => {
    if (isBlankRow(row)) return undefined

    const language = row.language.trim()
    if (language === '') return 'language-required'
    if ((counts.get(language) ?? 0) > 1) return 'language-duplicate'

    return undefined
  })
}

/**
 * The payload of one save.
 *
 * The PUT upserts the languages it names and leaves every other one alone, so a language the
 * dialog loaded and the user has taken off the list has to be named with both texts empty - the
 * same body a row emptied in place sends. Removing a row and clearing its two fields are
 * therefore one gesture, which is why the editor offers no separate delete.
 */
export const buildLabelWrites = (
  rows: LabelRow[],
  loaded: ClassificationStoreLabelDetail[]
): ClassificationStoreLabelWrite[] => {
  const writes: ClassificationStoreLabelWrite[] = []
  const named = new Set<string>()

  rows.forEach((row) => {
    const language = row.language.trim()
    if (language === '' || named.has(language)) return

    named.add(language)
    writes.push({ language, title: row.title.trim(), description: row.description.trim() })
  })

  loaded.forEach((label) => {
    if (named.has(label.language)) return

    named.add(label.language)
    writes.push({ language: label.language, title: '', description: '' })
  })

  return writes
}

const normalize = (rows: LabelRow[]): string => JSON.stringify(
  rows
    .filter((row) => !isBlankRow(row))
    .map((row) => [row.language.trim(), row.title.trim(), row.description.trim()])
)

/** Whether the rows still say what the entity stores, ignoring rows left entirely blank. */
export const hasLabelChanges = (rows: LabelRow[], loaded: ClassificationStoreLabelDetail[]): boolean =>
  normalize(rows) !== normalize(toLabelRows(loaded))
