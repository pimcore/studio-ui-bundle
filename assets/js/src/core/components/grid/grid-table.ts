/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import {
  type AccessorColumnDef as TanStackAccessorColumnDef,
  type AccessorFnColumnDef as TanStackAccessorFnColumnDef,
  type AccessorKeyColumnDef as TanStackAccessorKeyColumnDef,
  type Cell as TanStackCell,
  type CellContext as TanStackCellContext,
  type Column as TanStackColumn,
  type ColumnDef as TanStackColumnDef,
  type ColumnMeta as TanStackColumnMeta,
  columnOrderingFeature,
  columnResizingFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  createColumnHelper as createTanStackColumnHelper,
  createSortedRowModel,
  type Header as TanStackHeader,
  type HeaderContext as TanStackHeaderContext,
  type IdentifiedColumnDef as TanStackIdentifiedColumnDef,
  type Row as TanStackRow,
  type RowData,
  rowSelectionFeature,
  rowSortingFeature,
  type Table as TanStackTable,
  type TableOptions as TanStackTableOptions,
  tableFeatures
} from '@tanstack/react-table'

/**
 * The TanStack Table features every Studio grid is built with: sorting, row selection, column sizing,
 * interactive column resizing, column visibility and column order. TanStack Table 9 needs them declared on
 * the table, and its column, row and table types are generic over them.
 */
export const gridFeatures = tableFeatures({
  rowSortingFeature,
  rowSelectionFeature,
  columnSizingFeature,
  columnResizingFeature,
  columnVisibilityFeature,
  columnOrderingFeature,
  sortedRowModel: createSortedRowModel()
})

export type GridFeatures = typeof gridFeatures

/**
 * TanStack Table 9 only accepts objects and arrays as row data (v8 accepted anything). Row types the grid
 * cannot prove to be one (`unknown`, primitives) are treated as `any`, as they were before.
 */
type GridRowData<TData> = unknown extends TData ? any : TData extends RowData ? TData : any

/*
 * The TanStack Table types with the Studio feature set bound, so that a column definition is still
 * written as `ColumnDef<MyRow>`. Use these instead of the ones from `@tanstack/react-table`.
 */
export type ColumnDef<TData = any, TValue = unknown> = TanStackColumnDef<GridFeatures, GridRowData<TData>, TValue>
export type AccessorColumnDef<TData = any, TValue = unknown> = TanStackAccessorColumnDef<GridFeatures, GridRowData<TData>, TValue>
export type AccessorFnColumnDef<TData = any, TValue = unknown> = TanStackAccessorFnColumnDef<GridFeatures, GridRowData<TData>, TValue>
export type AccessorKeyColumnDef<TData = any, TValue = unknown> = TanStackAccessorKeyColumnDef<GridFeatures, GridRowData<TData>, TValue>
export type IdentifiedColumnDef<TData = any, TValue = unknown> = TanStackIdentifiedColumnDef<GridFeatures, GridRowData<TData>, TValue>
export type Column<TData = any, TValue = unknown> = TanStackColumn<GridFeatures, GridRowData<TData>, TValue>
export type Row<TData = any> = TanStackRow<GridFeatures, GridRowData<TData>>
export type Cell<TData = any, TValue = unknown> = TanStackCell<GridFeatures, GridRowData<TData>, TValue>
export type Header<TData = any, TValue = unknown> = TanStackHeader<GridFeatures, GridRowData<TData>, TValue>
export type Table<TData = any> = TanStackTable<GridFeatures, GridRowData<TData>>
export type CellContext<TData = any, TValue = unknown> = TanStackCellContext<GridFeatures, GridRowData<TData>, TValue>
export type HeaderContext<TData = any, TValue = unknown> = TanStackHeaderContext<GridFeatures, GridRowData<TData>, TValue>
export type ColumnMeta<TData = any, TValue = unknown> = TanStackColumnMeta<GridFeatures, GridRowData<TData>, TValue>

/**
 * The ids of the selected rows. TanStack Table 9 types it as `Record<string, true>`; a `false` entry is still
 * read as not selected, and the Studio grids have always written them.
 */
export type RowSelectionState = Record<string, boolean>

export type TableOptions<TData = any> = TanStackTableOptions<GridFeatures, GridRowData<TData>>

export const createColumnHelper = <TData = any>(): ReturnType<typeof createTanStackColumnHelper<GridFeatures, GridRowData<TData>>> =>
  createTanStackColumnHelper<GridFeatures, GridRowData<TData>>()
