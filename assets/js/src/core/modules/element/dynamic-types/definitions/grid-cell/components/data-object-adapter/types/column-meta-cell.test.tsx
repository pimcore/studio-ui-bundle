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
import { render, screen } from '@testing-library/react'
import { buildGridCellProps } from '@test-utils/grid-cell'
import { type DefaultCellProps } from '@Pimcore/components/grid/columns/default-cell'
import { type ColumnMetaGridCellDefinition } from '../../../../objects/data-related/dynamic-type-object-data-abstract'
import { ColumnMetaCell } from './column-meta-cell'

const mockRegisteredTypes = new Set(['input', 'checkbox'])
const mockGetGridCellComponent = jest.fn((props: DefaultCellProps) => (
  <span data-testid="delegate-cell">{`${String(props.column.columnDef.meta?.type)}:${String(props.getValue())}`}</span>
))
const mockGetDynamicType = jest.fn((_type: string) => ({ getGridCellComponent: mockGetGridCellComponent }))

jest.mock('@Pimcore/app/depency-injection', () => ({
  useInjection: () => ({
    hasDynamicType: (type: string) => mockRegisteredTypes.has(type),
    getDynamicType: (type: string) => mockGetDynamicType(type)
  })
}))

const renderColumnMetaCell = (meta: Record<string, unknown>, columnMeta: Record<string, unknown> = { type: 'dataobject.adapter', editable: true }): DefaultCellProps => {
  const cellProps = buildGridCellProps({ value: 'Hello', meta: columnMeta })

  render(
    <ColumnMetaCell
      cellProps={ cellProps }
      objectCellDefinition={ { mode: 'column-meta', meta } as unknown as ColumnMetaGridCellDefinition }
    />
  )

  return cellProps
}

describe('ColumnMetaCell', () => {
  beforeEach(() => {
    mockGetGridCellComponent.mockClear()
    mockGetDynamicType.mockClear()
  })

  it('renders the grid cell of the type named in the field definition meta', () => {
    renderColumnMetaCell({ type: 'checkbox' })

    expect(mockGetDynamicType).toHaveBeenCalledWith('checkbox')
    expect(screen.getByTestId('delegate-cell')).toHaveTextContent('checkbox:Hello')
  })

  it('replaces the column meta with the definition meta and keeps the rest of the cell props', () => {
    const cellProps = renderColumnMetaCell({ type: 'input', editable: false, config: { align: 'right' } })
    const delegated = mockGetGridCellComponent.mock.calls[0][0]

    expect(delegated.column.columnDef.meta).toEqual({ type: 'input', editable: false, config: { align: 'right' } })
    expect(delegated.column.id).toBe(cellProps.column.id)
    expect(delegated.row).toBe(cellProps.row)
    expect(delegated.table).toBe(cellProps.table)
    expect(delegated.getValue()).toBe('Hello')
  })

  it('leaves the original cell props untouched', () => {
    const cellProps = renderColumnMetaCell({ type: 'input' })

    expect(cellProps.column.columnDef.meta).toEqual({ type: 'dataobject.adapter', editable: true })
  })

  it('warns instead of rendering for a type without a registered grid cell', () => {
    renderColumnMetaCell({ type: 'rgbaColor' })

    expect(screen.getByRole('alert')).toHaveTextContent('type rgbaColor not supported')
    expect(mockGetDynamicType).not.toHaveBeenCalled()
  })
})
