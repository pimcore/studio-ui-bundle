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
import { holdsOptions, optionLabelState, reportsNoLabelState } from './option-labels'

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
