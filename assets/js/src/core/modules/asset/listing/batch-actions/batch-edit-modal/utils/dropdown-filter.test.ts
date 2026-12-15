/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { type ItemType, type MenuItemType } from '@Pimcore/components/dropdown/dropdown'
import { type BatchEdit } from '../batch-edit-provider'
import { areGroupsEqual, filterDropdownItems, hasSelectableItems, shouldIncludeColumnItem } from './dropdown-filter'

const batchEdit = (key: string, group: unknown, locale: string | null = null): BatchEdit =>
  ({ key, group, locale, rowId: `${key}-${String(locale)}` }) as unknown as BatchEdit

const supportedTypes = new Set(['input', 'textarea', 'checkbox'])
const hasType = jest.fn(({ dynamicTypeIds }: { target: string, dynamicTypeIds: string[] }) => supportedTypes.has(dynamicTypeIds[0]))

const column = (overrides: Record<string, unknown> = {}): Record<string, unknown> => ({
  key: 'title',
  group: ['metadata'],
  editable: true,
  frontendType: 'input',
  ...overrides
})

describe('areGroupsEqual', () => {
  it.each([
    ['equal dotted strings', 'system.metadata', 'system.metadata', true],
    ['a dotted string and the same path as an array', 'system.metadata', ['system', 'metadata'], true],
    ['a nested array and its flat equivalent', [['system'], 'metadata'], ['system', 'metadata'], true],
    ['a number and its string', 5, '5', true],
    ['different lengths', 'system', 'system.metadata', false],
    ['same length, different parts', ['system', 'a'], ['system', 'b'], false],
    ['undefined on both sides', undefined, undefined, true],
    ['undefined and a group', undefined, ['metadata'], false]
  ])('compares %s', (_label, left, right, expected) => {
    expect(areGroupsEqual(left, right)).toBe(expected)
    expect(areGroupsEqual(right, left)).toBe(expected)
  })
})

describe('shouldIncludeColumnItem', () => {
  beforeEach(() => {
    hasType.mockClear()
  })

  it('offers an editable column with a batch-edit type that is not yet in the list', () => {
    expect(shouldIncludeColumnItem(column(), [], hasType)).toBe(true)
    expect(hasType).toHaveBeenCalledWith({ target: 'BATCH_EDIT', dynamicTypeIds: ['input'] })
  })

  it('hides a column that is not explicitly editable', () => {
    expect(shouldIncludeColumnItem(column({ editable: false }), [], hasType)).toBe(false)
    expect(shouldIncludeColumnItem(column({ editable: undefined }), [], hasType)).toBe(false)
  })

  it('hides a column without a batch-edit dynamic type', () => {
    expect(shouldIncludeColumnItem(column({ frontendType: 'image' }), [], hasType)).toBe(false)
  })

  it('hides a column already in the batch-edit list, matched by key and group', () => {
    expect(shouldIncludeColumnItem(column(), [batchEdit('title', 'metadata')], hasType)).toBe(false)
  })

  it('still offers a column whose key is in the list under another group', () => {
    expect(shouldIncludeColumnItem(column(), [batchEdit('title', ['system'])], hasType)).toBe(true)
  })

  describe('a localizable column', () => {
    const localizable = column({ localizable: true })

    it('stays available until every content language plus the language-neutral row has a row', () => {
      const languages = ['en', 'de']

      expect(shouldIncludeColumnItem(localizable, [batchEdit('title', 'metadata')], hasType, languages)).toBe(true)
      expect(shouldIncludeColumnItem(localizable, [
        batchEdit('title', 'metadata'),
        batchEdit('title', 'metadata', 'en')
      ], hasType, languages)).toBe(true)
      expect(shouldIncludeColumnItem(localizable, [
        batchEdit('title', 'metadata'),
        batchEdit('title', 'metadata', 'en'),
        batchEdit('title', 'metadata', 'de')
      ], hasType, languages)).toBe(false)
    })

    it('allows only the language-neutral row when no content languages are given', () => {
      expect(shouldIncludeColumnItem(localizable, [], hasType)).toBe(true)
      expect(shouldIncludeColumnItem(localizable, [batchEdit('title', 'metadata')], hasType)).toBe(false)
    })
  })
})

describe('filterDropdownItems', () => {
  const item = (key: string, frontendType = 'input'): ItemType<MenuItemType> =>
    ({ key, label: key, group: ['metadata'], editable: true, frontendType }) as unknown as ItemType<MenuItemType>

  it('keeps includable items and drops the rest, preserving the nesting', () => {
    const items = [
      item('title'),
      item('preview', 'image'),
      { key: 'group', label: 'Group', children: [item('alt'), item('thumbnail', 'image')] }
    ] as Array<ItemType<MenuItemType>>

    expect(filterDropdownItems(items, [batchEdit('title', 'metadata')], hasType)).toEqual([
      { key: 'group', label: 'Group', children: [item('alt')] }
    ])
  })

  it('drops a group once none of its children is includable, at any depth', () => {
    const items = [
      { key: 'outer', label: 'Outer', children: [{ key: 'inner', label: 'Inner', children: [item('preview', 'image')] }] }
    ] as Array<ItemType<MenuItemType>>

    expect(filterDropdownItems(items, [], hasType)).toEqual([])
  })
})

describe('hasSelectableItems', () => {
  it('is true for a flat item', () => {
    expect(hasSelectableItems([{ key: 'title', label: 'Title' }])).toBe(true)
  })

  it('looks into nested groups', () => {
    expect(hasSelectableItems([{ key: 'g', label: 'G', children: [{ key: 'h', label: 'H', children: [{ key: 'title', label: 'Title' }] }] }] as Array<ItemType<MenuItemType>>)).toBe(true)
  })

  it('is false for empty groups only', () => {
    expect(hasSelectableItems([{ key: 'g', label: 'G', children: [{ key: 'h', label: 'H', children: [] }] }] as Array<ItemType<MenuItemType>>)).toBe(false)
    expect(hasSelectableItems([])).toBe(false)
  })
})
