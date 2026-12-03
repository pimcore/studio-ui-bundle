/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

// The module injects its endpoints into the shared api on import; the store is not set up here.
jest.mock('@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced', () => ({
  api: { injectEndpoints: () => ({}) }
}))

// eslint-disable-next-line import/first
import { type SelectOption } from '@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced'
// eslint-disable-next-line import/first
import {
  type ClassificationStoreOptionLabelDetail,
  hasOptionLabelChanges,
  holdsOptions,
  type OptionLabelDraft,
  optionLabelState,
  optionLabelWrites,
  reportsNoLabelState,
  storedLanguages,
  toOptionLabelDraft,
  withoutDraftLanguage
} from './option-labels'

const detail = (
  optionValue: string,
  language: string,
  label: string | null
): ClassificationStoreOptionLabelDetail => ({ optionValue, language, label })

const option = (extra: Record<string, unknown> = {}): SelectOption => {
  const built: SelectOption = { key: 'Red', value: 'red' }

  return { ...built, ...extra }
}

describe('option label state', () => {
  it('reads the flag the server sets on the option itself', () => {
    expect(optionLabelState(option({ labelLocalized: true }))).toBe('localized')
    expect(optionLabelState(option({ labelLocalized: false }))).toBe('fallback')
  })

  it('reads the flag out of additionalAttributes when it rides there', () => {
    expect(optionLabelState(option({ additionalAttributes: { labelLocalized: true } }))).toBe('localized')
    expect(optionLabelState(option({ additionalAttributes: { labelLocalized: false } }))).toBe('fallback')
  })

  it('says unknown rather than fallback when nothing reported it', () => {
    expect(optionLabelState(option())).toBe('unknown')
    expect(optionLabelState(option({ additionalAttributes: {} }))).toBe('unknown')
  })

  it('tells a set that reported nothing from one that reported a fallback', () => {
    expect(reportsNoLabelState([option(), option()])).toBe(true)
    expect(reportsNoLabelState([option(), option({ labelLocalized: false })])).toBe(false)
    expect(reportsNoLabelState([])).toBe(false)
  })

  it('offers the panel only for the key types that carry a vocabulary', () => {
    expect(holdsOptions('select')).toBe(true)
    expect(holdsOptions('multiselect')).toBe(true)
    expect(holdsOptions('input')).toBe(false)
    expect(holdsOptions(null)).toBe(false)
    expect(holdsOptions(undefined)).toBe(false)
  })
})

describe('the option label draft', () => {
  const loaded = [detail('steel', 'de', 'Edelstahl'), detail('steel', 'en', 'Stainless steel')]

  it('opens on the languages the key already stores a label in', () => {
    expect(storedLanguages(loaded)).toEqual(['de', 'en'])
    expect(storedLanguages(undefined)).toEqual([])
  })

  it('seeds a label per option per language, with a cleared column as an empty field', () => {
    expect(toOptionLabelDraft([...loaded, detail('analogue', 'de', null)])).toEqual({
      steel: { de: 'Edelstahl', en: 'Stainless steel' },
      analogue: { de: '' }
    })
  })

  it('sends only what differs from what was loaded', () => {
    const draft: OptionLabelDraft = { steel: { de: 'Rostfrei', en: 'Stainless steel' } }

    expect(optionLabelWrites(draft, loaded)).toEqual([
      { optionValue: 'steel', language: 'de', label: 'Rostfrei' }
    ])
    expect(hasOptionLabelChanges(draft, loaded)).toBe(true)
  })

  it('says nothing changed when the draft still says what the key stores', () => {
    expect(optionLabelWrites(toOptionLabelDraft(loaded), loaded)).toEqual([])
    expect(hasOptionLabelChanges(toOptionLabelDraft(loaded), loaded)).toBe(false)
  })

  /** An empty label is the removal, so clearing a field and dropping it are one gesture. */
  it('names a cleared label and a dropped language the same way', () => {
    const cleared: OptionLabelDraft = { steel: { de: '', en: 'Stainless steel' } }
    const dropped = withoutDraftLanguage(toOptionLabelDraft(loaded), 'de')

    expect(optionLabelWrites(cleared, loaded)).toEqual([
      { optionValue: 'steel', language: 'de', label: '' }
    ])
    expect(optionLabelWrites(dropped, loaded)).toEqual([
      { optionValue: 'steel', language: 'de', label: '' }
    ])
  })

  it('carries a language the installation has not enabled verbatim', () => {
    const draft: OptionLabelDraft = { steel: { es_MX: '  Acero inoxidable  ' } }

    expect(optionLabelWrites(draft, [])).toEqual([
      { optionValue: 'steel', language: 'es_MX', label: 'Acero inoxidable' }
    ])
  })
})
