/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { renderHook } from '@testing-library/react'
import { type RelationColumnDefinition } from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/components/advanced-many-to-many-object-relation/advanced-many-to-many-object-relation'
import { type AdvancedManyToManyRelationValue } from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/helpers/relations/types/advanced-many-to-many-relation'
import { type ManyToManyRelationValue } from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/components/many-to-many-relation/hooks/use-value'
import { useConvertRelationEditableColumns } from './use-convert-relation-editable-columns'

const columns = [
  { key: 'note', type: 'text', label: 'Note', width: 200 },
  { key: 'amount', type: 'number', label: '' },
  { key: 'active', type: 'bool' },
  { key: 'legacyActive', type: 'columnbool' },
  { key: 'size', type: 'select', value: 'S;M;L' },
  { key: 'tags', type: 'multiselect', value: 'red;green' },
  { key: 'plain' }
] as unknown as RelationColumnDefinition[]

const element = (id: number): AdvancedManyToManyRelationValue[number]['element'] => ({
  id,
  type: 'object',
  subtype: 'Car',
  isPublished: true,
  fullPath: `/cars/${id}`,
  hasViewAccess: false
} as unknown as AdvancedManyToManyRelationValue[number]['element'])

const advancedValue = (): AdvancedManyToManyRelationValue => ([
  { element: element(1), data: { note: 'first', tags: 'red,green', amount: 3 }, fieldName: 'parts', columns: ['note', 'tags', 'amount'] },
  { element: element(2), data: { note: 'second', tags: '' }, fieldName: 'parts', columns: ['note', 'tags'] }
] as unknown as AdvancedManyToManyRelationValue)

const asNever = (value: unknown): never => value as never

const convert = (value?: AdvancedManyToManyRelationValue | null, onChange?: jest.Mock): ReturnType<typeof useConvertRelationEditableColumns> =>
  renderHook(() => useConvertRelationEditableColumns(columns, 'parts', value, onChange)).result.current

describe('useConvertRelationEditableColumns', () => {
  describe('column definitions', () => {
    it('defines an editable grid column per relation column, prefixed to stay apart from the element columns', () => {
      const definitions = convert().columnDefinition as Array<{ id?: string, accessorKey?: string, header?: string, size: number, meta: Record<string, unknown> }>

      expect(definitions.map((definition) => definition.id ?? definition.accessorKey)).toEqual([
        'edit::note', 'edit::amount', 'edit::active', 'edit::legacyActive', 'edit::size', 'edit::tags', 'edit::plain'
      ])
      expect(definitions[0]).toEqual(expect.objectContaining({ header: 'Note', size: 200, meta: { type: 'input', editable: true } }))
    })

    it('leaves the header empty without a label and defaults the width to 150', () => {
      const amount = (convert().columnDefinition as Array<{ header?: string, size: number }>)[1]

      expect(amount.header).toBeUndefined()
      expect(amount.size).toBe(150)
    })

    it.each([
      [1, { type: 'number', editable: true }],
      [2, { type: 'checkbox', editable: true }],
      [3, { type: 'checkbox', editable: true }],
      [4, { type: 'select', editable: true, config: { options: [{ label: 'S', value: 'S' }, { label: 'M', value: 'M' }, { label: 'L', value: 'L' }] } }],
      [5, { type: 'multi-select', editable: true, config: { options: [{ label: 'red', value: 'red' }, { label: 'green', value: 'green' }] } }],
      [6, { type: 'input', editable: true }]
    ])('maps relation column %i to its grid cell', (index, meta) => {
      expect((convert().columnDefinition as Array<{ meta: unknown }>)[index].meta).toEqual(meta)
    })

    it('offers no options for a select column without a value list', () => {
      const definitions = renderHook(() => useConvertRelationEditableColumns([{ key: 'size', type: 'select' } as unknown as RelationColumnDefinition], 'parts')).result.current.columnDefinition

      expect((definitions[0] as { meta: { config: unknown } }).meta.config).toEqual({ options: [] })
    })
  })

  describe('to the grid rows', () => {
    it('is null without a value', () => {
      expect(convert().convertToManyToManyRelationValue(undefined)).toBeNull()
      expect(convert().convertToManyToManyRelationValue(null)).toBeNull()
    })

    it('flattens each relation into its element plus the prefixed column data, splitting multiselect values', () => {
      expect(convert().convertToManyToManyRelationValue(advancedValue())).toEqual([
        { id: 1, type: 'object', subtype: 'Car', isPublished: true, fullPath: '/cars/1', hasViewAccess: false, 'edit::note': 'first', 'edit::tags': ['red', 'green'], 'edit::amount': 3 },
        { id: 2, type: 'object', subtype: 'Car', isPublished: true, fullPath: '/cars/2', hasViewAccess: false, 'edit::note': 'second', 'edit::tags': [] }
      ])
    })

    it('keeps a relation without column data to its element', () => {
      const value: AdvancedManyToManyRelationValue = asNever([{ element: element(3), fieldName: 'parts', columns: [] }])

      expect(convert().convertToManyToManyRelationValue(value)).toEqual([
        { id: 3, type: 'object', subtype: 'Car', isPublished: true, fullPath: '/cars/3', hasViewAccess: false }
      ])
    })
  })

  describe('back from the grid rows', () => {
    it('is null without a value', () => {
      expect(convert().convertToAdvancedManyToManyRelationValue(null)).toBeNull()
    })

    it('rebuilds each relation with every column, null where the row has none, and joins multiselect values', () => {
      const rows = [{ id: 1, type: 'object', subtype: 'Car', isPublished: true, fullPath: '/cars/1', hasViewAccess: false, 'edit::note': 'first', 'edit::tags': ['red', '', 'green'], 'edit::active': false }] as unknown as ManyToManyRelationValue

      expect(convert().convertToAdvancedManyToManyRelationValue(rows)).toEqual([{
        element: { id: 1, type: 'object', subtype: 'Car', isPublished: true, fullPath: '/cars/1', hasViewAccess: false },
        data: { note: 'first', amount: null, active: false, legacyActive: null, size: null, tags: 'red,green', plain: null },
        fieldName: 'parts',
        columns: ['note', 'amount', 'active', 'legacyActive', 'size', 'tags', 'plain']
      }])
    })

    it('round-trips the stored column data', () => {
      const hook = convert()
      const roundTripped = hook.convertToAdvancedManyToManyRelationValue(hook.convertToManyToManyRelationValue(advancedValue()))

      expect(roundTripped![0].data).toEqual(expect.objectContaining({ note: 'first', tags: 'red,green', amount: 3 }))
      // An empty multiselect comes back as an empty string rather than null.
      expect(roundTripped![1].data).toEqual(expect.objectContaining({ note: 'second', tags: '' }))
    })
  })

  describe('a cell edit', () => {
    it('updates the column data of exactly that row and reports the new value', () => {
      const onChange = jest.fn()
      const value = advancedValue()

      convert(value, onChange).onUpdateCellData(asNever({ rowIndex: 1, columnId: 'edit::note', value: 'changed' }))

      expect(onChange).toHaveBeenCalledWith([
        value[0],
        { ...value[1], data: { note: 'changed', tags: '' } }
      ])
      expect(value[1].data).toEqual({ note: 'second', tags: '' })
    })

    it('stores a multiselect edit as a comma list and a cleared cell as null', () => {
      const onChange = jest.fn()
      const hook = convert(advancedValue(), onChange)

      hook.onUpdateCellData(asNever({ rowIndex: 0, columnId: 'edit::tags', value: ['green'] }))
      hook.onUpdateCellData(asNever({ rowIndex: 0, columnId: 'edit::note', value: undefined }))

      expect(onChange.mock.calls[0][0][0].data.tags).toBe('green')
      expect(onChange.mock.calls[1][0][0].data.note).toBeNull()
    })

    it('reports an empty list when there is no value', () => {
      const onChange = jest.fn()

      convert(undefined, onChange).onUpdateCellData(asNever({ rowIndex: 0, columnId: 'edit::note', value: 'x' }))

      expect(onChange).toHaveBeenCalledWith([])
    })
  })
})
