/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { type ClassificationStoreGroupLayout2 } from '@Pimcore/modules/data-object/classification-store/classification-store-api-slice.gen'
import { TabId } from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/components/classification-store/types'
import { type AvailableColumn } from '@Pimcore/modules/element/listing/decorators/utils/column-configuration/context-layer/provider/available-columns/available-columns-provider'
import { classificationStoreColumnsToAdd } from './classification-store-group-columns'

const FIELD_NAME = 'technicalAttributes'
const GROUP_ID = 7
const METRIC = 'Metric'
const NUMERIC = 'numeric'

const baseColumn: AvailableColumn = {
  key: FIELD_NAME,
  type: 'dataobject.classificationstore',
  group: {},
  sortable: false,
  editable: true,
  localizable: true,
  config: { fieldDefinition: { name: FIELD_NAME } }
}

const widthDefinition = { fieldtype: NUMERIC, name: 'width' }
const heightDefinition = { fieldtype: 'input', name: 'height' }
const depthDefinition = { fieldtype: NUMERIC, name: 'depth' }

// the keys are deliberately not in id order: layout-by-group already returns them in the
// configured order, which the grid has to keep
const groupLayout: ClassificationStoreGroupLayout2 = {
  id: GROUP_ID,
  name: 'Dimensions',
  description: null,
  keys: [
    { id: 9, name: 'width', description: '', definition: widthDefinition },
    { id: 2, name: 'height', description: '', definition: heightDefinition },
    { id: 5, name: 'depth', description: '', definition: depthDefinition }
  ]
}

// no key or group of these fixtures carries a title, so every column they produce reports both with no label row
const untitled = { keyTitle: null, keyTitleTranslated: false, groupTitle: null, groupTitleTranslated: false }

const columnForKey = (groupId: number, keyId: number, locale: string, width: number): AvailableColumn => ({
  ...baseColumn,
  locale,
  width,
  config: { groupId, keyId, fieldDefinition: heightDefinition }
})

describe('classificationStoreColumnsToAdd', () => {
  it('adds a column per key of a picked group, in the order the layout lists them', () => {
    const result = classificationStoreColumnsToAdd({ type: TabId.Group, data: [groupLayout] }, baseColumn, [])

    expect(result).toHaveLength(3)
    expect(result.map((column) => column.config)).toEqual([
      { groupId: GROUP_ID, keyId: 9, variant: null, ...untitled, fieldDefinition: widthDefinition },
      { groupId: GROUP_ID, keyId: 2, variant: null, ...untitled, fieldDefinition: heightDefinition },
      { groupId: GROUP_ID, keyId: 5, variant: null, ...untitled, fieldDefinition: depthDefinition }
    ])
    expect(result.map((column) => column.frontendType)).toEqual([NUMERIC, 'input', NUMERIC])
    expect(result.map((column) => column.key)).toEqual([FIELD_NAME, FIELD_NAME, FIELD_NAME])
    expect(result.map((column) => column.locale)).toEqual(['default', 'default', 'default'])
  })

  it('leaves out the keys of the group the draft already shows, and the columns showing them alone', () => {
    const shownHeight = columnForKey(GROUP_ID, 2, 'de', 220)
    const shownDepth = columnForKey(GROUP_ID, 5, 'en', 80)
    // the same group and key of another classification store field is a column of its own
    const otherField = { ...columnForKey(GROUP_ID, 9, 'de', 150), key: 'marketingAttributes' }
    const columns = [shownHeight, shownDepth, otherField]

    const result = classificationStoreColumnsToAdd({ type: TabId.Group, data: [groupLayout] }, baseColumn, columns)

    expect(result).toHaveLength(1)
    expect(result[0].config).toEqual({ groupId: GROUP_ID, keyId: 9, variant: null, ...untitled, fieldDefinition: widthDefinition })

    const applied = [...columns, ...result]

    expect(applied).toHaveLength(4)
    expect(applied[0]).toBe(shownHeight)
    expect(applied[1]).toBe(shownDepth)
    expect(applied[2]).toBe(otherField)
  })

  it('adds a column per key picked on Group by Key, leaving out a key the draft already shows', () => {
    const columns = [columnForKey(GROUP_ID, 2, 'de', 220)]

    const result = classificationStoreColumnsToAdd({
      type: TabId.GroupByKey,
      data: [
        { id: 2, name: 'height', description: '', definition: heightDefinition, groupId: GROUP_ID },
        { id: 9, name: 'width', description: '', definition: widthDefinition, groupId: GROUP_ID }
      ]
    }, baseColumn, columns)

    expect(result.map((column) => column.config)).toEqual([
      { groupId: GROUP_ID, keyId: 9, variant: null, ...untitled, fieldDefinition: widthDefinition }
    ])
  })

  // the header is built from the column configuration, which no later payload names this key in
  it('carries the picked key label and whether a label row supplied it', () => {
    const result = classificationStoreColumnsToAdd({
      type: TabId.GroupByKey,
      data: [
        { id: 2, name: 'height', description: '', definition: heightDefinition, groupId: GROUP_ID, title: 'Bauhöhe', titleTranslated: true },
        { id: 9, name: 'width', description: '', definition: widthDefinition, groupId: GROUP_ID, title: 'width', titleTranslated: false }
      ]
    }, baseColumn, [])

    expect(result.map((column) => (column.config as any).keyTitle)).toEqual(['Bauhöhe', 'width'])
    expect(result.map((column) => (column.config as any).keyTitleTranslated)).toEqual([true, false])
  })

  // AC9: the group half of the label travels with the column, from either tab, so a reload needs no further request
  describe('the group title a column carries', () => {
    const groupTitleOf = (columns: AvailableColumn[]): unknown[] =>
      columns.map((column) => [(column.config as any).groupTitle, (column.config as any).groupTitleTranslated])

    it('takes the title of the picked group, and whether a label row supplied it, on the Group tab', () => {
      const result = classificationStoreColumnsToAdd({
        type: TabId.Group,
        data: [{ ...groupLayout, title: 'Dimensions', titleTranslated: true }]
      }, baseColumn, [])

      expect(groupTitleOf(result)).toEqual([['Dimensions', true], ['Dimensions', true], ['Dimensions', true]])
    })

    it('takes the group title off the key payload on the Group by Key tab', () => {
      const result = classificationStoreColumnsToAdd({
        type: TabId.GroupByKey,
        data: [
          { id: 2, name: 'height', description: '', definition: heightDefinition, groupId: GROUP_ID, groupTitle: 'Dimensions', groupTitleTranslated: true },
          { id: 9, name: 'width', description: '', definition: widthDefinition, groupId: GROUP_ID, groupTitle: 'dimensions', groupTitleTranslated: false }
        ]
      }, baseColumn, [])

      expect(groupTitleOf(result)).toEqual([['Dimensions', true], ['dimensions', false]])
    })

    // the key's own title is a different member, and must not be read as the group's
    it('does not take the key title for the group title', () => {
      const result = classificationStoreColumnsToAdd({
        type: TabId.GroupByKey,
        data: [{ id: 2, name: 'height', description: '', definition: heightDefinition, groupId: GROUP_ID, title: 'Bauhöhe', titleTranslated: true }]
      }, baseColumn, [])

      expect(groupTitleOf(result)).toEqual([[null, false]])
      expect((result[0].config as any).keyTitle).toBe('Bauhöhe')
    })

    // AC10: a group whose title resolved to none carries null, so no site shows a prefix
    it('carries no group title where the group resolved none, from either tab', () => {
      expect(groupTitleOf(classificationStoreColumnsToAdd({ type: TabId.Group, data: [groupLayout] }, baseColumn, [])))
        .toEqual([[null, false], [null, false], [null, false]])
      expect(groupTitleOf(classificationStoreColumnsToAdd({
        type: TabId.GroupByKey,
        data: [{ id: 2, name: 'height', description: '', definition: heightDefinition, groupId: GROUP_ID, groupTitle: null }]
      }, baseColumn, []))).toEqual([[null, false]])
    })
  })

  it('adds nothing for a group without keys', () => {
    const result = classificationStoreColumnsToAdd({
      type: TabId.Group,
      data: [{ ...groupLayout, keys: [] }]
    }, baseColumn, [])

    expect(result).toEqual([])
  })

  it('adds nothing for a group whose every key the draft already shows', () => {
    const columns = [
      columnForKey(GROUP_ID, 9, 'de', 220),
      columnForKey(GROUP_ID, 2, 'de', 220),
      columnForKey(GROUP_ID, 5, 'de', 220)
    ]

    const result = classificationStoreColumnsToAdd({ type: TabId.Group, data: [groupLayout] }, baseColumn, columns)

    expect(result).toEqual([])
  })

  describe('a multiValue key', () => {
    const multiValueDefinition = { fieldtype: 'multiValue', name: 'color', delegateDatatype: 'input' }
    const keyWith = (variants: any): any => ({ id: 12, name: 'color', description: '', definition: multiValueDefinition, variants })
    const pick = (key: any): AvailableColumn[] => classificationStoreColumnsToAdd({ type: TabId.GroupByKey, data: [{ ...key, groupId: GROUP_ID }] }, baseColumn, [])
    const variantsOf = (columns: AvailableColumn[]): unknown[] => columns.map((column) => (column.config as any).variant)

    it('adds one column per declared variant in declaration order, then one for the default slot', () => {
      const result = pick(keyWith([{ name: 'Metric', label: 'Metric' }, { name: 'Imperial' }]))

      expect(variantsOf(result)).toEqual(['Metric', 'Imperial', null])
      expect(result[2].config).toHaveProperty('variant', null)
      expect(result.every((column) => (column.config as any).keyId === 12)).toBe(true)
    })

    it('adds the default slot alone for a key with no variants', () => {
      expect(variantsOf(pick(keyWith([])))).toEqual([null])
      expect(variantsOf(pick(keyWith(null)))).toEqual([null])
    })

    it('declares no column for a variant row with an empty name', () => {
      expect(variantsOf(pick(keyWith([{ name: '' }, { name: 'Metric' }])))).toEqual(['Metric', null])
    })

    it('adds no column for the default slot of a key that declines the unqualified value', () => {
      const declared = [{ name: METRIC }]

      expect(variantsOf(pick({ ...keyWith(declared), defaultVariant: false }))).toEqual([METRIC])
      expect(variantsOf(pick({ ...keyWith([]), defaultVariant: false }))).toEqual([])
    })

    // a blob that merely omits the field type resolves to no members, and must not read as a key that permits it
    it('adds no default slot column the layout declines when the definition blob is not recognisably multiValue', () => {
      const key = { ...keyWith([{ name: METRIC }]), defaultVariant: false, definition: { name: 'color', delegateDatatype: 'input' } }

      expect(variantsOf(pick(key))).toEqual([METRIC])
    })

    it('reads a declined default slot from the definition when the layout omits the member', () => {
      const key = { ...keyWith([{ name: METRIC }]), definition: { ...multiValueDefinition, unqualifiedValue: false } }

      expect(variantsOf(pick(key))).toEqual([METRIC])
    })

    it('adds the default slot column beside the variants of a key that permits the unqualified value', () => {
      expect(variantsOf(pick({ ...keyWith([{ name: METRIC }]), defaultVariant: true }))).toEqual([METRIC, null])
    })

    it('adds no second column for a variant the draft already holds, picking the key or its group again', () => {
      const key = keyWith([{ name: 'Metric' }, { name: 'Imperial' }])
      const held = pick(key).filter((column) => (column.config as any).variant === 'Metric')

      expect(variantsOf(classificationStoreColumnsToAdd({ type: TabId.GroupByKey, data: [{ ...key, groupId: GROUP_ID }] }, baseColumn, held))).toEqual(['Imperial', null])
      expect(variantsOf(classificationStoreColumnsToAdd({ type: TabId.Group, data: [{ ...groupLayout, keys: [key] }] }, baseColumn, held))).toEqual(['Imperial', null])
    })

    // A slot holds one value, so every slot column is edited like any scalar column.
    it('leaves a multiValue key editable in every slot', () => {
      expect(pick(keyWith([{ name: 'Metric' }])).map((column) => column.editable)).toEqual([true, true])
    })
  })
})
