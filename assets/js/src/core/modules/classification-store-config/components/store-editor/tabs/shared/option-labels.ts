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
  type ClassificationStoreKeyOptionLabels as GeneratedKeyOptionLabels,
  type ClassificationStoreOptionLabelDetail as GeneratedOptionLabelDetail,
  type ClassificationStoreOptionLabelWrite as GeneratedOptionLabelWrite,
  type SelectOption
} from '@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced'

export { holdsOptions } from './option-key-types'
export { draftVocabulary, type DraftSelectOption } from './draft-vocabulary'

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

// The option-label endpoints are the generated client's; the shapes below are aliases of the
// generated types, kept so the editor's own modules read in its own words.

/** One option of one key in one language, as the endpoint answers it. */
export type ClassificationStoreOptionLabelDetail = GeneratedOptionLabelDetail

/** One option of one key in one language, as a client writes it. */
export type ClassificationStoreOptionLabelWrite = GeneratedOptionLabelWrite

export type ClassificationStoreKeyOptionLabels = GeneratedKeyOptionLabels

export {
  useClassificationStoreOptionLabelCollectionQuery,
  useClassificationStoreOptionLabelUpdateMutation
} from '@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced'

// ─── The editor's model ─────────────────────────────────────────────────────────

const address = (optionValue: string, language: string): string => `${optionValue}\u0000${language}`

/**
 * What the editor holds while it is open: option value, then language, then the label as typed.
 * Never null, so an input can bind to it.
 */
export type OptionLabelDraft = Record<string, Record<string, string>>

export const toOptionLabelDraft = (
  optionLabels: ClassificationStoreOptionLabelDetail[] | undefined
): OptionLabelDraft => {
  const draft: OptionLabelDraft = {}

  optionLabels?.forEach((detail) => {
    draft[detail.optionValue] = { ...draft[detail.optionValue], [detail.language]: detail.label ?? '' }
  })

  return draft
}

/** Every language the key already stores a label in, sorted, which is what the editor opens on. */
export const storedLanguages = (
  optionLabels: ClassificationStoreOptionLabelDetail[] | undefined
): string[] => {
  const languages = new Set<string>()
  optionLabels?.forEach((detail) => { languages.add(detail.language) })

  return [...languages].sort((left, right) => left.localeCompare(right))
}

export const draftLabel = (draft: OptionLabelDraft, optionValue: string, language: string): string =>
  draft[optionValue]?.[language] ?? ''

export const withDraftLabel = (
  draft: OptionLabelDraft,
  optionValue: string,
  language: string,
  label: string
): OptionLabelDraft => ({
  ...draft,
  [optionValue]: { ...draft[optionValue], [language]: label }
})

/** Drops every label of one language, which is what taking that language off the list means. */
export const withoutDraftLanguage = (draft: OptionLabelDraft, language: string): OptionLabelDraft => {
  const next: OptionLabelDraft = {}

  Object.entries(draft).forEach(([optionValue, byLanguage]) => {
    const kept = Object.entries(byLanguage).filter(([stored]) => stored !== language)
    if (kept.length > 0) next[optionValue] = Object.fromEntries(kept)
  })

  return next
}

/**
 * The payload of one save.
 *
 * The PUT upserts the pairs it names and leaves every other one alone, so only what differs from
 * what was loaded is sent - and a pair that was loaded and is no longer in the draft is named with
 * an empty label, which is the removal. Clearing a field and taking its language off the list are
 * therefore one gesture, which is why the editor offers no separate delete.
 */
export const optionLabelWrites = (
  draft: OptionLabelDraft,
  loaded: ClassificationStoreOptionLabelDetail[]
): ClassificationStoreOptionLabelWrite[] => {
  const writes: ClassificationStoreOptionLabelWrite[] = []
  const stored = new Map<string, string>()
  const named = new Set<string>()

  loaded.forEach((detail) => {
    stored.set(address(detail.optionValue, detail.language), detail.label ?? '')
  })

  Object.entries(draft).forEach(([optionValue, byLanguage]) => {
    Object.entries(byLanguage).forEach(([language, label]) => {
      const key = address(optionValue, language)
      named.add(key)

      const trimmed = label.trim()
      if (trimmed === (stored.get(key) ?? '')) return

      writes.push({ optionValue, language, label: trimmed })
    })
  })

  loaded.forEach((detail) => {
    const key = address(detail.optionValue, detail.language)
    if (named.has(key)) return

    named.add(key)
    writes.push({ optionValue: detail.optionValue, language: detail.language, label: '' })
  })

  return writes
}

/**
 * The stored rows with the writes applied earlier in the same editing round laid over them: what
 * the key will hold once those writes are saved.
 *
 * The editor is reopened on this rather than on the stored rows alone. Its writes are held by the
 * key definition dialog until the key itself is saved, so the server still answers without them -
 * and seeding from that answer would show the round's own work as lost and drop it on the next
 * apply. An empty label is the removal, so it takes the row out rather than storing a blank.
 */
export const withPendingWrites = (
  loaded: ClassificationStoreOptionLabelDetail[],
  pending: ClassificationStoreOptionLabelWrite[]
): ClassificationStoreOptionLabelDetail[] => {
  const rows = new Map<string, ClassificationStoreOptionLabelDetail>()

  loaded.forEach((detail) => { rows.set(address(detail.optionValue, detail.language), detail) })

  pending.forEach((write) => {
    const key = address(write.optionValue, write.language)
    const label = (write.label ?? '').trim()

    if (label === '') rows.delete(key)
    else rows.set(key, { optionValue: write.optionValue, language: write.language, label })
  })

  return [...rows.values()]
}

/** Whether the draft still says what the key stores. */
export const hasOptionLabelChanges = (
  draft: OptionLabelDraft,
  loaded: ClassificationStoreOptionLabelDetail[]
): boolean => optionLabelWrites(draft, loaded).length > 0
