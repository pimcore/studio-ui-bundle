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
import { draftVocabulary } from './draft-vocabulary'
import { optionLabelState } from './option-labels'

jest.mock('@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced', () => ({
  api: { injectEndpoints: () => ({}) }
}))

const served = (key: string, value: string, labelLocalized?: boolean): SelectOption => ({
  key,
  value,
  ...(labelLocalized === undefined ? {} : { labelLocalized })
}) as unknown as SelectOption

const ANALOGUE = served('Analogue', 'analogue', true)
const DIGITAL = served('Digital', 'digital', false)

describe('draftVocabulary', () => {
  it('answers with the values the form holds, not the ones the server resolved', () => {
    const vocabulary = draftVocabulary(
      [{ key: 'Analogue', value: 'analogue' }, { key: 'Pneumatic', value: 'pneumatic' }],
      [ANALOGUE, DIGITAL]
    )

    expect(vocabulary.map((option) => option.value)).toEqual(['analogue', 'pneumatic'])
  })

  it('carries the reported label state across for a value the server still knows', () => {
    const vocabulary = draftVocabulary(
      [{ key: 'Analogue', value: 'analogue' }, { key: 'Digital', value: 'digital' }],
      [ANALOGUE, DIGITAL]
    )

    expect(vocabulary.map(optionLabelState)).toEqual(['localized', 'fallback'])
  })

  it('leaves a draft-only value without a label state rather than inventing one', () => {
    const [option] = draftVocabulary([{ key: 'Pneumatic', value: 'pneumatic' }], [ANALOGUE])

    expect(optionLabelState(option)).toBe('unknown')
  })

  it('takes the display name from the form, which is where it is being rewritten', () => {
    const [option] = draftVocabulary([{ key: 'Analog', value: 'analogue' }], [ANALOGUE])

    expect(option.key).toBe('Analog')
  })

  it('falls back to the published name, then to the value, for a name the form left empty', () => {
    const [known, unknown] = draftVocabulary(
      [{ key: '', value: 'analogue' }, { value: 'pneumatic' }],
      [ANALOGUE]
    )

    expect(known.key).toBe('Analogue')
    expect(unknown.key).toBe('pneumatic')
  })

  it('names one value once, because one value is one label address', () => {
    const vocabulary = draftVocabulary(
      [{ key: 'Analogue', value: 'analogue' }, { key: 'Analogue again', value: 'analogue' }],
      [ANALOGUE]
    )

    expect(vocabulary).toHaveLength(1)
    expect(vocabulary[0].key).toBe('Analogue')
  })

  it('leaves out a row with no value, which has no label address at all', () => {
    const vocabulary = draftVocabulary(
      [{ key: 'Nameless' }, { key: 'Blank', value: '' }, { key: 'Null', value: null }],
      [ANALOGUE]
    )

    expect(vocabulary).toEqual([])
  })

  it('answers empty for a form holding no options, whatever the server published', () => {
    expect(draftVocabulary([], [ANALOGUE, DIGITAL])).toEqual([])
    expect(draftVocabulary(null, [ANALOGUE])).toEqual([])
    expect(draftVocabulary(undefined, [ANALOGUE])).toEqual([])
  })

  it('answers with the form values where the server resolved none', () => {
    expect(draftVocabulary([{ key: 'Analogue', value: 'analogue' }], null))
      .toEqual([{ key: 'Analogue', value: 'analogue' }])
  })
})
