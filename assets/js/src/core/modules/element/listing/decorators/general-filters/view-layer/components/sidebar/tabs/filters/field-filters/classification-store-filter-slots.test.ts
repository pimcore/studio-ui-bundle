/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { type AvailableColumn } from '@Pimcore/modules/element/listing/decorators/utils/column-configuration/context-layer/provider/available-columns/available-columns-provider'
import { type IDynamicFilter } from '@Pimcore/components/dynamic-filter/provider/dynamic-filter-provider'
import { type ClassificationStoreKeySelection } from '@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced'
import { classificationStoreFilterSlots, filterSlotId } from './classification-store-filter-slots'

const STORE_COLUMN_KEY = 'cs'

const column: AvailableColumn = {
  key: STORE_COLUMN_KEY,
  group: ['Structured Data'],
  sortable: false,
  editable: false,
  localizable: false,
  locale: null,
  type: 'dataobject.classificationstore',
  frontendType: 'classificationstore',
  config: []
}

const variantKey = (overrides: Partial<ClassificationStoreKeySelection> = {}): ClassificationStoreKeySelection => ({
  id: 100,
  name: 'Test Variants',
  description: '',
  groupId: 3,
  variants: [{ name: 'Metric', label: 'Metric' }, { name: 'Imperial', label: 'Imperial' }],
  definition: { fieldtype: 'multiValue', title: 'Test Variants', delegateDatatype: 'input' },
  ...overrides
})

// every translated string is marked, so a half that never saw `t()` is told apart from one that did
const t = (key: string): string => `t(${key})`

const slotsOf = (col: AvailableColumn, item: ClassificationStoreKeySelection): IDynamicFilter[] => classificationStoreFilterSlots(col, item, t)

const variantsOf = (item: ClassificationStoreKeySelection): Array<string | null> =>
  slotsOf(column, item).map((filter) => filter.config?.variant ?? null)

describe('classificationStoreFilterSlots', () => {
  it('offers one filter per declared variant in declaration order, then the default slot', () => {
    expect(variantsOf(variantKey())).toEqual(['Metric', 'Imperial', null])
  })

  // The key writes no default entry, so a filter on that slot could never match anything.
  it('leaves out the default slot of a key that declines the unqualified value', () => {
    expect(variantsOf(variantKey({ defaultVariant: false }))).toEqual(['Metric', 'Imperial'])
  })

  // a blob that merely omits the field type resolves to no members, and must not read as a key that permits it
  it('leaves out the default slot the layout declines when the definition blob is not recognisably multiValue', () => {
    const item = variantKey({ defaultVariant: false, definition: { title: 'Test Variants', delegateDatatype: 'input' } })

    expect(variantsOf(item)).toEqual(['Metric', 'Imperial'])
  })

  // the layout member where published, else what the definition blob declares, as the editor reads it
  it('leaves out the default slot of a key whose definition declines the unqualified value', () => {
    const definition = { fieldtype: 'multiValue', title: 'Test Variants', delegateDatatype: 'input', unqualifiedValue: false }

    expect(variantsOf(variantKey({ definition }))).toEqual(['Metric', 'Imperial'])
    expect(variantsOf(variantKey({ definition, defaultVariant: true }))).toEqual(['Metric', 'Imperial', null])
  })

  it('offers a key without variants a single filter on its default slot', () => {
    expect(variantsOf({ id: 6, name: 'rimMaterial', description: '', groupId: 3, definition: { fieldtype: 'select', title: 'rimMaterial' } }))
      .toEqual([null])
  })

  it('names the variant in the label of the row and in the meta it is restored from', () => {
    const [metric, , bare] = slotsOf(column, variantKey())

    expect(metric.translationKey).toBe('Test Variants (Metric)')
    expect(metric.config?.translationKey).toBe('Test Variants (Metric)')
    expect(bare.translationKey).toBe('Test Variants')
  })

  // AC6 and AC9: the group half is shown in the row's name and stored with it, so a reloaded filter reads identically
  describe('the group half of a filter row', () => {
    const titled = (overrides: Partial<ClassificationStoreKeySelection> = {}): ClassificationStoreKeySelection =>
      variantKey({ groupTitle: 'Dimensions', groupTitleTranslated: true, ...overrides })

    it('names the row with the group title in front, keeping the variant suffix last', () => {
      const [metric, , bare] = slotsOf(column, titled())

      expect(metric.translationKey).toBe('Dimensions - Test Variants (Metric)')
      expect(bare.translationKey).toBe('Dimensions - Test Variants')
    })

    it('stores the same string the row shows, so a reloaded filter reads identically', () => {
      const [metric] = slotsOf(column, titled())

      expect(metric.config?.translationKey).toBe(metric.translationKey)
      expect(metric.config?.translationKey).toBe('Dimensions - Test Variants (Metric)')
    })

    it('carries the group title and its flag in the row configuration', () => {
      const [metric] = slotsOf(column, titled())

      expect(metric.config?.groupTitle).toBe('Dimensions')
      expect(metric.config?.groupTitleTranslated).toBe(true)
    })

    it('translates a group title that no label row supplied', () => {
      const [, , bare] = slotsOf(column, titled({ groupTitle: 'dimensions', groupTitleTranslated: false }))

      expect(bare.translationKey).toBe('t(dimensions) - Test Variants')
    })

    // AC10: a group that resolved no title leaves the row exactly as it reads today
    it('names the row as before where the group resolved no title', () => {
      const [, , nullTitle] = slotsOf(column, variantKey({ groupTitle: null }))
      const [, , absent] = slotsOf(column, variantKey())

      expect(nullTitle.translationKey).toBe('Test Variants')
      expect(nullTitle.config?.groupTitle).toBeNull()
      expect(absent.translationKey).toBe('Test Variants')
      expect(absent.config?.groupTitle).toBeNull()
    })
  })

  // The layout publishes the declaration; a definition blob that omits it must not collapse the slots.
  it('expands a key whose definition blob omits the variants the layout publishes', () => {
    expect(variantsOf(variantKey({ definition: { fieldtype: 'multiValue', title: 'Test Variants', delegateDatatype: 'input' } })))
      .toEqual(['Metric', 'Imperial', null])
  })

  // the index keeps a key's value under the language the KEY is localized in, never the column's
  describe('localization', () => {
    const localizedColumn: AvailableColumn = { ...column, localizable: true, locale: 'en' }

    const slotOf = (col: AvailableColumn, overrides: Partial<ClassificationStoreKeySelection>): IDynamicFilter =>
      slotsOf(col, variantKey({ variants: null, ...overrides }))[0]

    it('offers a language to a key localized in a non-localized field', () => {
      expect(slotOf(column, { localized: true }).localizable).toBe(true)
    })

    it('leaves a key that is not localized without a language in a localized field', () => {
      const slot = slotOf(localizedColumn, { localized: false })

      expect(slot.localizable).toBe(false)
      expect(slot.locale).toBeUndefined()
    })

    it('lets the column decide for a key that states no flag of its own', () => {
      expect(slotOf(localizedColumn, { localized: null }).locale).toBe('en')
      expect(slotOf(column, {}).localizable).toBe(false)
    })
  })

  it('tells the slots of one key apart and a slot of another key from them', () => {
    const [metric, imperial, bare] = slotsOf(column, variantKey())
    const [other] = slotsOf(column, variantKey({ id: 101 }))

    expect(new Set([metric, imperial, bare, other].map(filterSlotId)).size).toBe(4)
  })
})
