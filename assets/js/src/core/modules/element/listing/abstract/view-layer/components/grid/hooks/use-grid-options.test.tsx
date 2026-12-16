/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React from 'react'
import { render, renderHook, screen } from '@testing-library/react'
import { type CellContext } from '@tanstack/react-table'
import { type SelectedColumn } from '@Pimcore/modules/element/listing/abstract/configuration-layer/provider/selected-columns/selected-columns-provider'
import { DEFAULT_COLUMN_WIDTH } from '@Pimcore/modules/element/dynamic-types/utils/column-helper'
import { useGridOptions } from './use-grid-options'

const mockGridCellTypes = new Set(['input', 'system.string', 'metadata.input'])
jest.mock('@Pimcore/modules/element/dynamic-types/resolver/hooks/use-dynamic-type-resolver', () => ({
  useDynamicTypeResolver: () => ({
    hasType: ({ dynamicTypeIds }: { target: string, dynamicTypeIds: string[] }) => mockGridCellTypes.has(dynamicTypeIds[0])
  })
}))

// The grid's cell dispatcher has its own suite; the stand-in shows which value it was handed.
jest.mock('@Pimcore/components/grid/columns/default-cell', () => ({
  DefaultCell: ({ getValue }: { getValue: () => unknown }) => <span>default cell: {String(getValue())}</span>
}))

const column = (overrides: Partial<SelectedColumn> = {}): SelectedColumn => {
  const selected: Partial<SelectedColumn> = {
    key: 'title',
    type: 'metadata.input',
    frontendType: 'input',
    locale: null,
    group: ['metadata'],
    ...overrides
  }
  return selected as SelectedColumn
}

const transform = (selected: SelectedColumn): ReturnType<ReturnType<typeof useGridOptions>['transformGridColumn']> =>
  renderHook(() => useGridOptions()).result.current.transformGridColumn(selected)

const renderFallbackCell = (selected: SelectedColumn, value: unknown): void => {
  const cell = transform(selected).cell as (info: CellContext<unknown, never>) => React.ReactNode
  const info: Partial<CellContext<unknown, never>> = { getValue: () => value as never }
  render(<>{cell(info as CellContext<unknown, never>)}</>)
}

describe('useGridOptions (listing base)', () => {
  describe('header', () => {
    it('is the translated column key', () => {
      expect(transform(column()).header).toBe('title')
    })

    it('names the locale of a localized column', () => {
      expect(transform(column({ locale: 'de' })).header).toBe('title (de)')
    })
  })

  describe('cell type', () => {
    it('uses the main type when a grid cell exists for it', () => {
      expect(transform(column()).meta).toEqual({ type: 'metadata.input', columnKey: 'title' })
    })

    it('falls back to the frontend type otherwise', () => {
      expect(transform(column({ type: 'metadata.custom' })).meta).toEqual({ type: 'input', columnKey: 'title' })
    })

    it('leaves the cell to the grid when either type has a grid cell', () => {
      expect(transform(column()).cell).toBeUndefined()
      expect(transform(column({ type: 'metadata.custom' })).cell).toBeUndefined()
    })
  })

  describe('a column without any grid cell type', () => {
    const unsupported = column({ type: 'metadata.custom', frontendType: 'custom' })

    it.each(['text', 42])('shows a plain %p value in a default cell', (value) => {
      renderFallbackCell(unsupported, value)

      expect(screen.getByText(`default cell: ${value}`)).toBeInTheDocument()
    })

    it.each([[{ a: 1 }], [null], [['x']]])('warns for a %j value', (value) => {
      renderFallbackCell(unsupported, value)

      expect(screen.getByRole('alert')).toHaveTextContent('Not supported')
    })
  })

  describe('width', () => {
    it('uses the persisted width when positive', () => {
      expect(transform(column({ width: 320 })).size).toBe(320)
    })

    it.each([0, -1, undefined])('ignores a persisted width of %p', (width) => {
      expect(transform(column({ width })).size).toBeUndefined()
    })

    it.each([
      ['id', 100],
      ['index', 100],
      ['type', 100],
      ['mimetype', DEFAULT_COLUMN_WIDTH],
      ['fileSize', DEFAULT_COLUMN_WIDTH],
      ['key', 200],
      ['classname', 200],
      ['filename', undefined]
    ])('defaults the system column %s to %p', (key, size) => {
      expect(transform(column({ key, group: ['system'] })).size).toBe(size)
    })

    it('does not apply system widths outside the system group', () => {
      expect(transform(column({ key: 'id', group: ['metadata'] })).size).toBeUndefined()
    })

    it('prefers the persisted width over the system default', () => {
      expect(transform(column({ key: 'id', group: ['system'], width: 60 })).size).toBe(60)
    })
  })

  it('starts with empty grid props and passes column definitions through', () => {
    const { result } = renderHook(() => useGridOptions())
    const definitions = [{ accessorKey: 'title' }]

    expect(result.current.getGridProps()).toEqual({})
    expect(result.current.transformGridColumnDefinition(definitions as never)).toBe(definitions)
  })
})
