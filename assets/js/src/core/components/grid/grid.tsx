/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

/* eslint-disable max-lines */

import { serviceIds } from '@Pimcore/app/config/services/service-ids'
import { useInjection } from '@Pimcore/app/depency-injection'
import { useCssComponentHash } from '@Pimcore/modules/ant-design/hooks/use-css-component-hash'
import trackError, { GeneralError } from '@Pimcore/modules/app/error-handler'
import type { AssetGetGridApiResponse } from '@Pimcore/modules/asset/asset-api-slice.gen'
import { type DynamicTypeGridCellRegistry } from '@Pimcore/modules/element/dynamic-types/definitions/grid-cell/dynamic-type-grid-cell-registry'
import { type GridProps } from '@Pimcore/types/components/types'
import {
  type CellData,
  type ColumnResizeMode,
  type columnResizingState,
  flexRender,
  functionalUpdate,
  type RowData,
  type SortingState,
  type TableFeatures,
  type Updater,
  useTable
} from '@tanstack/react-table'
import { type CellContext, type Column, type ColumnDef, type GridFeatures, gridFeatures, type Row, type RowSelectionState, type TableOptions } from './grid-table'
import { useVirtualizer } from '@tanstack/react-virtual'
import { Checkbox, ConfigProvider, Skeleton } from 'antd'
import { type CheckboxChangeEvent } from 'antd/es/checkbox'
import cn from 'classnames'
import { isEmpty, isNumber, isFunction, isNull, isString, isUndefined } from 'lodash'
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { SortButton, type SortDirection, SortDirections } from '../sort-button/sort-button'
import { DefaultCell } from './columns/default-cell'
import { getCellStyle } from './grid-cell/cell-style'
import { GridRow } from './grid-cell/grid-row'
import { useStyles } from './grid.styles'
import { Resizer } from './resizer/resizer'
import type { DragEndEvent } from '@dnd-kit/core'
import {
  SortableContext,
  verticalListSortingStrategy
} from '@dnd-kit/sortable'
import { DndContext, PointerSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core'
import { restrictToVerticalAxis } from '@dnd-kit/modifiers'

export interface ColumnMetaType {
  editable?: boolean | ((row: any) => boolean)
  clearable?: boolean
  showPublishedState?: boolean
  autoWidth?: boolean
  type?: string | ((rowData: any) => string)
  columnKey?: string
  tooltip?: string | ((rowData: any) => string | null)
  config?: any | ((rowData: any) => any)
  callback?: boolean
  editCallback?: (row: any, columnId: string, currentValue: string) => Promise<string>
}

declare module '@tanstack/react-table' {
   
  export interface ColumnMeta<TFeatures extends TableFeatures, TData extends RowData, TValue extends CellData> extends ColumnMetaType { }

   
  export interface TableMeta<TFeatures extends TableFeatures, TData extends RowData> {
    onUpdateCellData?: ({ rowIndex, columnId, value }: { rowIndex: number, columnId: string, value: any, rowData: TData, meta?: Record<string, any> }) => void
    onSelectionCheckboxChange?: (event: CheckboxChangeEvent, row: Row<TData>) => void
  }
}

export interface GridCellReference {
  rowIndex: number
  columnIndex: number
  columnId: string
}

export interface ExtendedCellContext extends CellContext<any, any> {
  modified?: boolean
  active?: boolean
  onFocus?: (cell: GridCellReference) => void
}

export interface GridContextMenuProps extends Pick<AssetGetGridApiResponse['items'][number], 'isLocked' | 'permissions'> {
  id: number
}

const DEFAULT_GRID_COLUMN_COUNT = 20
const DEFAULT_GRID_ROW_COUNT = 20

export const Grid = ({
  enableMultipleRowSelection = false,
  modifiedCells = [],
  sorting,
  manualSorting = false,
  enableSorting = false,
  hideColumnHeaders = false,
  highlightActiveCell = false,
  docked = false,
  onActiveCellChange,
  enableRowSelection = false,
  rowSelectionColumn = 'checkbox',
  selectedRows = {},
  disabled = false,
  allowMultipleAutoWidthColumns = false,
  enableRowDrag,
  handleDragEnd,
  enableRowVirtualizer = false,
  enableColumnVirtualizer = false,
  size = 'normal',
  ...props
}: GridProps): React.JSX.Element => {
  const { t } = useTranslation()
  const hashId = useCssComponentHash()

  const [columnResizeMode] = useState<ColumnResizeMode>('onChange')
  const [activeCell, setActiveCell] = useState<GridCellReference | undefined>()
  const [tableAutoWidth, setTableAutoWidth] = useState<boolean>(props.autoWidth ?? false)

  const tableElement = useRef<HTMLTableElement>(null)
  const scrollElementRef = useRef<HTMLDivElement>(null) // ref to the scrollable container used by row and column virtualizers
  const autoColumnRef = useRef<HTMLTableCellElement>(null)
  const warnedUndefinedRowIdRef = useRef(false)
  // Row whose checkbox was last clicked without Shift: start of a Shift-click range
  const selectionAnchorRowIdRef = useRef<string | undefined>(undefined)

  const rowStyleCache = useRef<Map<string, { style: React.CSSProperties, top: number }>>(new Map())

  const getStableRowStyle = useCallback((rowId: string, top: number): React.CSSProperties => {
    const existing = rowStyleCache.current.get(rowId)

    if (existing?.top === top) return existing.style

    const style: React.CSSProperties = { position: 'absolute', top: `${top}px`, left: 0, right: 0, display: 'flex' }
    rowStyleCache.current.set(rowId, { style, top })

    return style
  }, [])

  const isRowSelectionEnabled = useMemo(() => enableMultipleRowSelection || enableRowSelection, [enableMultipleRowSelection, enableRowSelection])
  const [internalSorting, setInternalSorting] = useState<SortingState>(sorting ?? [])
  const memoModifiedCells = useMemo(() => { return modifiedCells ?? [] }, [JSON.stringify(modifiedCells)])
  const gridCellRegistry = useInjection<DynamicTypeGridCellRegistry>(serviceIds['DynamicTypes/GridCellRegistry'])

  const sensors = useSensors(useSensor(PointerSensor))

  useEffect(() => {
    onActiveCellChange?.(activeCell)
  }, [activeCell])

  useEffect(() => {
    if (sorting !== undefined) {
      setInternalSorting(sorting)
    }
  }, [sorting])

  const data = useMemo(
    () => {
      return props.isLoading === true ? Array(5).fill({}) : (props.data ?? [])
    },
    [props.isLoading, props.data]
  )

  const rowSelection = useMemo(() => {
    return selectedRows
  }, [selectedRows])

  // However the selection was emptied (toggle-all, reset by the parent), the old anchor no longer counts
  useEffect(() => {
    if (isEmpty(rowSelection)) {
      selectionAnchorRowIdRef.current = undefined
    }
  }, [rowSelection])

  const columns = useMemo(
    () =>
      props.isLoading === true
        ? props.columns.map((column) => ({
            ...column,
            cell: <Skeleton.Input
              active
              size={ 'small' }
                  />
          }))
        : props.columns,
    [props.isLoading, props.columns]
  ) as Array<ColumnDef<any>>

  columns.forEach(column => {
    if (column.meta?.type !== undefined) {
      if (isNumber(column.size)) {
        return
      }
      const columnType = column.meta.type
      // If type is a function, we can't determine width at this point, skip
      if (isFunction(columnType)) {
        return
      }

      const dynamicType = gridCellRegistry.getDynamicType(columnType, false)
      if (dynamicType?.getDefaultGridColumnWidth !== undefined) {
        column.size = dynamicType.getDefaultGridColumnWidth(column.meta)
      }
    }
  })

  useMemo(() => {
    updateRowDragColumn()
    updateRowSelectionColumn()
  }, [columns, isRowSelectionEnabled, rowSelectionColumn, enableRowDrag, selectedRows])

  const tableProps: TableOptions<any> = useMemo(() => ({
    features: gridFeatures,
    data,
    state: {
      rowSelection: rowSelection as Record<string, true>,
      sorting: internalSorting
    },
    columns,
    initialState: props.initialState,
    defaultColumn: {
      cell: DefaultCell
    },
    // the grid selects a range itself (see selectRowRange), so the handler must not do it a second time
    enableRowRangeSelection: false,
    enableRowSelection: isRowSelectionEnabled,
    enableMultiRowSelection: enableMultipleRowSelection,
    onRowSelectionChange: updateRowSelection,
    onSortingChange: updateSorting,
    enableSorting,
    manualSorting,
    getRowId: props.setRowId !== undefined
      ? (originalRow, index, parent): string => {
          const rowId = props.setRowId?.(originalRow, index, parent)

          if (rowId !== undefined) {
            return rowId
          }

          if (props.isLoading !== true && !warnedUndefinedRowIdRef.current) {
            console.warn('Grid: setRowId returned undefined for at least one row. Falling back to index-based row id for that row. Ensure setRowId always returns a defined string for real data rows.')
            warnedUndefinedRowIdRef.current = true
          }

          return parent?.id !== undefined ? `${String(parent.id)}.${String(index)}` : String(index)
        }
      : undefined,
    enableMultiSorting: false,
    meta: {
      onUpdateCellData: props.onUpdateCellData,
      onSelectionCheckboxChange
    }
  }), [data, columns, rowSelection, props.initialState, props.setRowId, props.isLoading])

  if (props.resizable === true) {
    tableProps.columnResizeMode = columnResizeMode
  }

  const [columnResizing, setColumnResizing] = useState<columnResizingState>()

  tableProps.onColumnResizingChange = (updater) => {
    // Update your own state with the new column sizing info
    const newValue = functionalUpdate(updater, columnResizing)
    const previousResizingColumn = columnResizing?.isResizingColumn

    if (tableAutoWidth && typeof newValue !== 'undefined' && typeof newValue?.isResizingColumn === 'string') {
      const column = table.getColumn(newValue.isResizingColumn)
      const columnWidth = autoColumnRef.current?.clientWidth
      if (column?.columnDef.meta?.autoWidth === true && typeof columnWidth !== 'undefined') {
        column.columnDef.size = columnWidth
        column.columnDef.meta.autoWidth = false

        if (typeof autoColumnRef.current?.clientWidth !== 'undefined') {
          newValue.startSize = autoColumnRef.current?.clientWidth

          if (!isEmpty(newValue?.columnSizingStart)) {
            newValue.columnSizingStart.forEach(columnSizing => {
              columnSizing[1] = columnWidth
            })
          }
        }

        setColumnResizing(newValue)
        setTableAutoWidth(false)
        return
      }
    }

    setColumnResizing(updater)

    if (
      !isUndefined(props.onColumnResizeEnd) &&
      isString(previousResizingColumn) &&
      newValue?.isResizingColumn === false
    ) {
      const column = table.getColumn(previousResizingColumn)

      if (!isUndefined(column)) {
        props.onColumnResizeEnd({
          columnId: previousResizingColumn,
          width: column.getSize(),
          columnSizing: table.store.state.columnSizing
        })
      }
    }
  }

  // validate if only one column has autoWidth set to true
  useMemo(() => {
    if (tableAutoWidth && !allowMultipleAutoWidthColumns) {
      let autoWidthColumnFound: boolean = false
      for (const column of columns) {
        if (column.meta?.autoWidth === true) {
          if (autoWidthColumnFound) {
            trackError(new GeneralError('Only one column can have autoWidth set to true when table autoWidth is enabled.'))
          }
          autoWidthColumnFound = true
        }
      }
    }
  }, [columns, tableAutoWidth])

  const table = useTable(tableProps)

  const onFocusCell = useCallback((cell: GridCellReference) => {
    setActiveCell(cell)
  }, [])

  const hasAutoWidthColumn = columns.some(column => column.meta?.autoWidth === true)

  const calculateTableWidth = (): number | string => {
    return hasAutoWidthColumn ? 'auto' : table.getCenterTotalSize()
  }

  const renderSortButton = ({ headerColumn }: { headerColumn: Column<any> }): JSX.Element => (
    <div className='grid__sorter'>
      <SortButton
        allowUnsorted={ sorting === undefined }
        onSortingChange={ (value) => {
          updateSortDirection(headerColumn, value)
        } }
        value={ getSortDirection(headerColumn) }
      />
    </div>
  )

  const rowsList = table.getRowModel().rows
  const columnsList = table.getVisibleLeafColumns()

  const isEnableRowVirtualizer = useMemo(() => enableRowVirtualizer && rowsList?.length > DEFAULT_GRID_ROW_COUNT, [enableRowVirtualizer, rowsList])
  const rowVirtualizer = useVirtualizer({
    count: rowsList.length,
    getScrollElement: () => scrollElementRef.current,
    estimateSize: () => 33, // estimate row height for accurate scrollbar dragging
    overscan: 5, // number of extra rows to render outside the viewport for smooth scrolling
    measureElement: (el) => el.getBoundingClientRect().height, // measure dynamic row height
    enabled: isEnableRowVirtualizer
  })
  const virtualRows = rowVirtualizer.getVirtualItems()
  const visibleRowIds = useMemo(() => {
    if (!isEnableRowVirtualizer) return rowsList.map(row => row.id)

    return virtualRows.map(v => rowsList[v.index].id)
  }, [virtualRows, rowsList, isEnableRowVirtualizer])

  const isEnableColumnVirtualizer = useMemo(() => {
    if (props.isLoading === true) return false

    return enableColumnVirtualizer && columnsList?.length > DEFAULT_GRID_COLUMN_COUNT
  }, [enableColumnVirtualizer, columnsList, props.isLoading])
  // Virtualized rows are flex containers, so nothing spreads the width the table has left over
  // after its columns the way the fixed table layout does. Grids without an auto-width column
  // have no cell that absorbs it, so their columns have to share it — see getCellStyle.
  // Excluded while columns are virtualized as well: there only a window of the columns is
  // rendered and the rest is stood in for by padding, so the rendered columns have to keep
  // their own width for the horizontal scroll distance to stay right.
  const distributeWidth = isEnableRowVirtualizer && !isEnableColumnVirtualizer && !hasAutoWidthColumn

  const columnVirtualizer = useVirtualizer({
    count: columnsList.length,
    getScrollElement: () => scrollElementRef.current,
    estimateSize: index => columnsList[index].getSize(), // estimate the width of each column
    overscan: 5, // number of extra columns to render outside the viewport for smooth scrolling
    horizontal: true,
    enabled: isEnableColumnVirtualizer
  })
  const virtualColumns = columnVirtualizer.getVirtualItems()
  let virtualPaddingLeft: number | undefined
  let virtualPaddingRight: number | undefined

  if (virtualColumns.length > 0) {
    // Calculate left padding for the scrollable area based on the first visible column
    virtualPaddingLeft = virtualColumns[0]?.start ?? 0

    // Calculate right padding based on the space after the last visible column
    virtualPaddingRight = columnVirtualizer.getTotalSize() - (virtualColumns[virtualColumns.length - 1]?.end ?? 0)
  }

  const { styles } = useStyles({ size, enableRowVirtualizer: isEnableRowVirtualizer, enableColumnVirtualizer: isEnableColumnVirtualizer })

  const onDragEndInternal = (event: DragEndEvent): void => {
    handleDragEnd?.(event)

    requestAnimationFrame(() => {
      if (isNull(tableElement.current)) return

      const tableRows = tableElement.current.querySelectorAll<HTMLElement>('tbody > tr')

      // Measure each row using the virtualizer so it can correctly calculate
      // positions and heights for virtualization
      tableRows.forEach(rowNode => {
        rowVirtualizer.measureElement(rowNode)
      })
    })
  }

  const columnSizingKey = JSON.stringify(table.state.columnSizing)

  const renderRows = (): React.JSX.Element[] => {
    const rowsData = isEnableRowVirtualizer
      ? virtualRows.map(vRow => ({
          row: rowsList[vRow.index],
          virtualIndex: vRow.index,
          rowStyle: getStableRowStyle(rowsList[vRow.index].id, vRow.start),
          measureElement: rowVirtualizer.measureElement
        }))
      : rowsList.map(row => ({
          row,
          virtualIndex: undefined,
          rowStyle: isEnableColumnVirtualizer ? { display: 'flex', width: '100%' } : {},
          measureElement: undefined
        }))

    return rowsData.map(({ row, virtualIndex, rowStyle, measureElement }) => (
      <GridRow
        activeColumId={ highlightActiveCell && row.index === activeCell?.rowIndex ? activeCell?.columnId : undefined }
        columnSizingKey={ columnSizingKey }
        columns={ columns }
        contextMenu={ props.contextMenu }
        distributeWidth={ distributeWidth }
        enableColumnVirtualizer={ isEnableColumnVirtualizer }
        enableRowVirtualizer={ isEnableRowVirtualizer }
        isSelected={ row.getIsSelected() }
        key={ row.id }
        measureElement={ measureElement }
        modifiedCells={ JSON.stringify(getModifiedRow(`${row.id}`)) }
        onFocusCell={ onFocusCell }
        onRowClick={ props.onRowClick }
        onRowDoubleClick={ props.onRowDoubleClick }
        row={ row }
        rowClassName={ props.getRowClassName?.(row.original) }
        rowStyle={ rowStyle }
        size={ size }
        tableElement={ tableElement }
        virtualColumns={ virtualColumns }
        virtualIndex={ virtualIndex }
        virtualPaddingLeft={ virtualPaddingLeft }
        virtualPaddingRight={ virtualPaddingRight }
      />
    ))
  }

  return useMemo(() => (
    <ConfigProvider componentSize={ size === 'small' ? 'small' : 'middle' }>
      <div
        className={ cn(
          'ant-table-wrapper',
          hashId,
          styles.grid,
          props.className,
          { [styles.disabledGrid]: disabled },
          docked ? 'grid--docked' : ''
        ) }
        ref={ scrollElementRef }
      >
        <div className="ant-table ant-table-small">
          <div className='ant-table-container'>
            <div className='ant-table-content'>
              <table
                className={ cn({ withoutHeader: hideColumnHeaders }) }
                data-testid={ props.dataTestId }
                ref={ tableElement }
                style={ {
                  width: tableAutoWidth ? '100%' : calculateTableWidth(),
                  minWidth: table.getCenterTotalSize()
                } }
              >
                {!hideColumnHeaders && (
                <thead className='ant-table-thead'>
                  {table.getHeaderGroups().map(headerGroup => {
                    const visibleHeaders = isEnableColumnVirtualizer ? virtualColumns.map(virtualColumn => headerGroup.headers[virtualColumn.index]) : headerGroup.headers

                    return (
                      <tr
                        className={ styles.headerRow }
                        key={ headerGroup.id }
                        style={
                          isEnableColumnVirtualizer
                            ? {
                                paddingLeft: virtualPaddingLeft,
                                paddingRight: virtualPaddingRight
                              }
                            : undefined
                        }
                      >
                        {visibleHeaders.map(header => {
                          return (
                            <th
                              className='ant-table-cell'
                              key={ header.id }
                              ref={ header.column.columnDef.meta?.autoWidth === true ? autoColumnRef : null }
                              style={ getCellStyle({
                                size: header.column.getSize(),
                                isAutoWidth: header.column.columnDef.meta?.autoWidth === true && !header.column.getIsResizing(),
                                isFlexRow: isEnableRowVirtualizer,
                                distributeWidth
                              }) }
                            >
                              <div className='grid__cell-content'>
                                <span>
                                  {flexRender(
                                    header.column.columnDef.header,
                                    header.getContext()
                                  )}
                                </span>

                                {header.column.getCanSort() && renderSortButton({ headerColumn: header.column })}
                              </div>

                              {props.resizable === true && header.column.getCanResize() && (
                              <Resizer
                                header={ header }
                                isResizing={ header.column.getIsResizing() }
                                table={ table }
                              />
                              )}
                            </th>
                          )
                        })}
                      </tr>
                    )
                  })}
                </thead>
                )}
                <tbody
                  className="ant-table-tbody"
                  style={ { height: isEnableRowVirtualizer ? `${rowVirtualizer.getTotalSize()}px` : 'initial' } }
                >
                  {rowsList.length === 0 && (
                  <tr className={ 'ant-table-row' }>
                    <td
                      className='ant-table-cell ant-table-cell__no-data'
                      colSpan={ table.getAllColumns().length }
                    >
                      {t('no-data-available-yet')}
                    </td>
                  </tr>
                  )}
                  {enableRowDrag === true
                    ? (
                      <DndContext
                        autoScroll={ false }
                        collisionDetection={ closestCenter }
                        modifiers={ [restrictToVerticalAxis] }
                        onDragEnd={ onDragEndInternal }
                        sensors={ sensors }
                      >
                        <SortableContext
                          items={ visibleRowIds }
                          strategy={ verticalListSortingStrategy }
                        >
                          {renderRows()}
                        </SortableContext>
                      </DndContext>
                      )
                    : renderRows()
                }
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </ConfigProvider>
  ), [table, modifiedCells, table.getTotalSize(), columnSizingKey, data, columns, rowSelection, internalSorting, highlightActiveCell ? activeCell : undefined, size, virtualRows, rowVirtualizer.getTotalSize(), visibleRowIds, virtualColumns, props.getRowClassName])

  function getModifiedRow (rowIndex: string): GridProps['modifiedCells'] {
    return memoModifiedCells.filter(({ rowIndex: rIndex }) => String(rIndex) === String(rowIndex)) ?? []
  }

  function updateRowSelection (selectedRows: Updater<Record<string, true>>): void {
    // TanStack hands over a state value or an updater function; the consumers pass React state setters, which take both
    props.onSelectedRowsChange?.(selectedRows as RowSelectionState)
  }

  function onSelectionCheckboxChange (event: CheckboxChangeEvent, row: Row<any>): void {
    if (event.nativeEvent.shiftKey && row.getCanMultiSelect() && selectRowRange(row.id)) {
      return
    }

    selectionAnchorRowIdRef.current = row.id
    row.getToggleSelectedHandler()(event)
  }

  function selectRowRange (targetRowId: string): boolean {
    const rows = table.getRowModel().rows
    const anchorIndex = rows.findIndex(row => row.id === selectionAnchorRowIdRef.current)
    const targetIndex = rows.findIndex(row => row.id === targetRowId)

    if (anchorIndex === -1 || targetIndex === -1) {
      return false
    }

    const rangeSelection: RowSelectionState = { ...table.store.state.rowSelection }

    rows
      .slice(Math.min(anchorIndex, targetIndex), Math.max(anchorIndex, targetIndex) + 1)
      .filter(row => row.getCanSelect())
      .forEach(row => { rangeSelection[row.id] = true })

    table.setRowSelection(rangeSelection as Record<string, true>)

    return true
  }

  function hasRowSelectionColumn (): boolean {
    return columns.some(column => column.id === 'selection')
  }

  function addRowSelectionColumn (): void {
    if (hasRowSelectionColumn()) {
      return
    }

    const column: ColumnDef<any> = {
      id: 'selection',
      header: enableMultipleRowSelection
        ? ({ table }): React.JSX.Element => (
          <div style={ { display: 'Flex', alignItems: 'center', justifyContent: 'center', width: '100%' } }>
            <Checkbox
              checked={ table.getIsAllRowsSelected() }
              indeterminate={ table.getIsSomeRowsSelected() && !table.getIsAllRowsSelected() }
              onChange={ table.getToggleAllRowsSelectedHandler() }
            />
          </div>
          )
        : '',

      // Goes through the rendering table: the column stays in the caller's array and can outlive this grid
      cell: ({ row, table }): React.JSX.Element => (
        <div style={ { display: 'Flex', alignItems: 'center', justifyContent: 'center' } }>
          <Checkbox
            checked={ row.getIsSelected() }
            onChange={ (event) => { table.options.meta?.onSelectionCheckboxChange?.(event, row) } }
          />
        </div>
      ),

      enableResizing: false,

      size: 50
    }

    columns.unshift(
      column
    )
  }

  function removeRowSelectionColumn (): void {
    if (!hasRowSelectionColumn()) {
      return
    }

    const index = columns.findIndex(column => column.id === 'selection')

    if (index !== -1) {
      columns.splice(index, 1)
    }
  }

  function updateRowSelectionColumn (): void {
    if (isRowSelectionEnabled && rowSelectionColumn === 'checkbox') {
      addRowSelectionColumn()
    } else {
      removeRowSelectionColumn()
    }
  }

  function hasRowDragColumn (): boolean {
    return columns.some(column => column.id === 'drag-handle')
  }

  function addRowDragColumn (): void {
    if (hasRowDragColumn()) {
      return
    }

    const column: ColumnDef<any> = {
      id: 'drag-handle',
      header: '',
      cell: '',
      enableResizing: false,
      size: 50
    }

    columns.unshift(column)
  }

  function removeRowDragColumn (): void {
    if (!hasRowDragColumn()) {
      return
    }

    const index = columns.findIndex(column => column.id === 'drag-handle')

    if (index !== -1) {
      columns.splice(index, 1)
    }
  }

  function updateRowDragColumn (): void {
    if (enableRowDrag === true) {
      addRowDragColumn()
    } else {
      removeRowDragColumn()
    }
  }

  function updateSorting (sorting: SortingState): void {
    if (props.onSortingChange !== undefined) {
      props.onSortingChange(sorting)
      return
    }

    setInternalSorting(sorting)
  }

  function updateSortDirection (column, direction: SortDirection): void {
    if (direction === undefined) {
      table.setSorting([])
      return
    }

    table.setSorting([{ id: column.id, desc: direction === SortDirections.DESC }])
  }

  function getSortDirection (column: Column<any>): SortDirection | undefined {
    const sortDirection = internalSorting.find(({ id }) => id === column.id)?.desc

    if (sortDirection === undefined) {
      return undefined
    }

    return sortDirection ? SortDirections.DESC : SortDirections.ASC
  }
}

export * from './edit-mode/use-edit-mode'
