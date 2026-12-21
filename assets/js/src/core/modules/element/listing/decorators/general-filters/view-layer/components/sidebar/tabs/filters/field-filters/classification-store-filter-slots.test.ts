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
import { type ClassificationStoreGroupScope } from '@Pimcore/modules/data-object/classification-store/utils/group-scope'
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

  // what the Keys across groups tab picks: the key read in the groups it is assigned to
  describe('a row that reads its key across its groups', () => {
    const scopedSlots = (scope: ClassificationStoreGroupScope, item: ClassificationStoreKeySelection = variantKey()): IDynamicFilter[] =>
      classificationStoreFilterSlots(column, item, t, scope)

    const scopeLabel = (scope: string): string => `t(classification-store.filter.group-scope.${scope})`

    it('carries the scope the backend reads, in the configuration the row is restored from', () => {
      const slots = scopedSlots('any')

      expect(slots.every((filter) => filter.config?.groupScope === 'any')).toBe(true)
      expect(scopedSlots('all').every((filter) => filter.config?.groupScope === 'all')).toBe(true)
      // the anchor group the picker listed the key under is still stored, as the backend expects
      expect(slots[0].config?.groupId).toBe(3)
    })

    // the picker offers one tab, so the row it creates starts on the wider scope and narrows itself
    it('starts on no scope at all for a key picked for one group', () => {
      expect(slotsOf(column, variantKey()).every((filter) => !('groupScope' in filter.config))).toBe(true)
    })

    // the user asked for the row to say so; the anchor group would read as a narrowing it does not make
    it('says which scope it reads in its name, instead of naming the anchor group', () => {
      const titled = variantKey({ groupTitle: 'Dimensions', groupTitleTranslated: true })
      const [metric, , bare] = scopedSlots('any', titled)

      expect(bare.translationKey).toBe(`Test Variants (${scopeLabel('any')})`)
      expect(metric.translationKey).toBe(`Test Variants (${scopeLabel('any')}) (Metric)`)
      expect(scopedSlots('all', titled)[2].translationKey).toBe(`Test Variants (${scopeLabel('all')})`)
      // stored with the row, so a reloaded filter reads identically
      expect(bare.config?.translationKey).toBe(bare.translationKey)
    })

    // the three ask three different questions, so the panel must be able to hold all of them at once
    it('is a row of its own per scope, beside the per-group row on its anchor group', () => {
      const rows = [...slotsOf(column, variantKey()), ...scopedSlots('any'), ...scopedSlots('all')]

      expect(new Set(rows.map(filterSlotId)).size).toBe(9)
    })
  })

  /**
   * The identity the panel reconciles a row by. The rows of one column share an id and are keyed by
   * their configuration otherwise, so changing a setting of a row - its scope - would make it a
   * different row to React, which rebuilds the editor and empties an editor that holds what it
   * shows itself. The identity is created with the row and stored with it, and no setting touches
   * it; which rows are the same filter stays the configuration's answer.
   */
  describe('the identity a row is reconciled by', () => {
    const rowIds = (slots: IDynamicFilter[]): unknown[] => slots.map((filter) => filter.config?.rowId)

    it('is given to every row, and is a different one per row', () => {
      const ids = rowIds(slotsOf(column, variantKey()))

      expect(ids.every((id) => typeof id === 'string' && id !== '')).toBe(true)
      expect(new Set(ids).size).toBe(3)
    })

    // picking the same key again is another row, and it must not share the first row's identity
    it('is a new one each time the key is picked', () => {
      expect(rowIds(slotsOf(column, variantKey()))).not.toEqual(rowIds(slotsOf(column, variantKey())))
    })

    // it is React's business only: two rows of one slot are still one filter, which is what dedups
    it('is no part of what tells two rows apart', () => {
      const [first] = slotsOf(column, variantKey())
      const [second] = slotsOf(column, variantKey())

      expect(first.config?.rowId).not.toBe(second.config?.rowId)
      expect(filterSlotId(first)).toBe(filterSlotId(second))
    })
  })
})
