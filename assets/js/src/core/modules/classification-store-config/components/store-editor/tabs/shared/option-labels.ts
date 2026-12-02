/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { type TypedUseMutation, type TypedUseQuery } from '@reduxjs/toolkit/query/react'
import { type BaseQuery } from '@Pimcore/app/api/pimcore'
import {
  api,
  type SelectOption
} from '@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced'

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

// ─── Hand-written option-label contract ─────────────────────────────────────────
// The option-label endpoints shipped after this client was last generated, so they are typed and
// injected here rather than read off the generated slice. The next regeneration supersedes this
// block by naming them itself.

const OPTION_LABEL_PREFIX = '/pimcore-studio/api/classification-store/option-labels'

/** One option of one key in one language, as the endpoint answers it. */
export interface ClassificationStoreOptionLabelDetail {
  /** Value of the option the label belongs to */
  optionValue: string
  /** Language the label is written in */
  language: string
  /** Label stored for this option in this language; null where none is stored */
  label: string | null
}

/** One option of one key in one language, as a client writes it. */
export interface ClassificationStoreOptionLabelWrite {
  optionValue: string
  language: string
  /** Null or empty removes the stored label, so the option falls back to the authored one again */
  label?: string | null
}

export interface ClassificationStoreKeyOptionLabels {
  keyId: number
  /**
   * Whether the key's option list is its own authored data. False for a provider-backed list and
   * for a locale-backed one such as country, language or gender, whose labels belong to whoever
   * fills them; the server refuses a write against those.
   */
  authorsOwnOptions: boolean
  optionLabels: ClassificationStoreOptionLabelDetail[]
}

export interface ClassificationStoreOptionLabelCollectionApiArg {
  keyId: number
}

export interface ClassificationStoreOptionLabelUpdateApiArg {
  keyId: number
  classificationStoreOptionLabelsUpdate: { optionLabels: ClassificationStoreOptionLabelWrite[] }
}

const optionLabelApi = api.injectEndpoints({
  endpoints: (build) => ({
    classificationStoreOptionLabelCollection: build.query<
      ClassificationStoreKeyOptionLabels,
      ClassificationStoreOptionLabelCollectionApiArg
    >({
      query: (queryArg) => ({ url: `${OPTION_LABEL_PREFIX}/${queryArg.keyId}` }),
      providesTags: ['Classification Store']
    }),
    classificationStoreOptionLabelUpdate: build.mutation<
      ClassificationStoreKeyOptionLabels,
      ClassificationStoreOptionLabelUpdateApiArg
    >({
      query: (queryArg) => ({
        url: `${OPTION_LABEL_PREFIX}/${queryArg.keyId}`,
        method: 'PUT',
        body: queryArg.classificationStoreOptionLabelsUpdate
      }),
      // the key listing publishes each option's resolved label and its state flag, so a write
      // against this key changes what the grid behind the dialog shows
      invalidatesTags: ['Classification Store']
    })
  }),
  overrideExisting: false
})

export const useClassificationStoreOptionLabelCollectionQuery =
  optionLabelApi.useClassificationStoreOptionLabelCollectionQuery as unknown as TypedUseQuery<
    ClassificationStoreKeyOptionLabels,
    ClassificationStoreOptionLabelCollectionApiArg,
    BaseQuery
  >

export const useClassificationStoreOptionLabelUpdateMutation =
  optionLabelApi.useClassificationStoreOptionLabelUpdateMutation as unknown as TypedUseMutation<
    ClassificationStoreKeyOptionLabels,
    ClassificationStoreOptionLabelUpdateApiArg,
    BaseQuery
  >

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

/** Whether the draft still says what the key stores. */
export const hasOptionLabelChanges = (
  draft: OptionLabelDraft,
  loaded: ClassificationStoreOptionLabelDetail[]
): boolean => optionLabelWrites(draft, loaded).length > 0
