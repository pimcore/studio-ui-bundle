/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { forwardRef, type MutableRefObject, useCallback, useEffect, useState, useMemo } from 'react'
import { isEqual, isNil } from 'lodash'
import cn from 'classnames'
import { arrayMove } from '@dnd-kit/sortable'
import { type DragEndEvent } from '@dnd-kit/core'
import { useDroppable } from '@Pimcore/components/drag-and-drop/hooks/use-droppable'
import { Grid } from '@Pimcore/components/grid/grid'
import type { RowSelectionState, ColumnDef } from '@Pimcore/components/grid/grid-table'
import { type DisplayManyToManyRelationValue, type ManyToManyRelationValue, type ManyToManyRelationValueItem } from './hooks/use-value'
import { useElementHelper } from '@Pimcore/modules/element/hooks/use-element-helper'
import { toCssDimension } from '@Pimcore/utils/css'
import { getRelationRowId } from './utils/helpers'
import { Content } from '@Pimcore/components/content/content'
import { type OnUpdateCellDataEvent } from '@Pimcore/types/components/types'
import { useColumns } from './hooks/use-columns'
import { useStyles } from './grid.styles'

export interface ManyToManyRelationGridProps {
  value?: DisplayManyToManyRelationValue | null
  deleteItem: (rowIndex: number) => void
  assetInlineDownloadAllowed: boolean
  disabled?: boolean
  inherited?: boolean
  width: number | string | null
  height: number | string | null
  enrichRowData?: (row: ManyToManyRelationValueItem) => ManyToManyRelationValueItem & Record<string, any>
  columnDefinition?: Array<ColumnDef<any>>
  hint?: React.ReactNode | null
  onUpdateCellData?: (event: OnUpdateCellDataEvent) => void
  className?: string
  enableRowDrag: boolean
  handleOrderChange: (data: ManyToManyRelationValue) => void
  pathFormatterConfig?: { name: string | undefined, class: string | undefined }
  enableRowVirtualizer: boolean
  hideOpenButton?: boolean
  enableMultipleRowSelection?: boolean
  selectedRows?: RowSelectionState
  onSelectedRowsChange?: (selectedRows: RowSelectionState) => void
}

export const ManyToManyRelationGrid = forwardRef(function ManyToManyRelationGrid (props: ManyToManyRelationGridProps, ref: MutableRefObject<HTMLDivElement>): React.JSX.Element {
  const { getStateClasses } = useDroppable()
  const { mapToLegacyElementType } = useElementHelper()
  const { columns } = useColumns(props)
  const { styles } = useStyles({ height: toCssDimension(props.height) ?? null })
  const [rows, setRows] = useState(getRows())

  useEffect(() => {
    setRows(getRows())
  }, [props.value])

  // Enriched on render, not stored: the enrichment (e.g. visible field values) can arrive after the rows.
  const data = useMemo(() => enrichRows(rows), [rows, props.enrichRowData])

  function getRows (): ManyToManyRelationValue {
    const result = props.value ?? []

    return result.map((item: ManyToManyRelationValueItem) => {
      const elementType = mapToLegacyElementType(item.type)

      return { ...item, type: elementType ?? '' }
    })
  }

  function enrichRows (rowsToEnrich: ManyToManyRelationValue): ManyToManyRelationValue {
    const enrichRowData = props.enrichRowData

    return enrichRowData === undefined ? rowsToEnrich : rowsToEnrich.map((row) => enrichRowData(row))
  }

  const handleDragEnd = (event: DragEndEvent): void => {
    const { active, over } = event

    if (!isNil(active) && !isNil(over) && !isEqual(active.id, over.id)) {
      setRows(prev => {
        const oldIndex = prev.findIndex((row, index) => getRelationRowId(row, index) === String(active.id))
        const newIndex = prev.findIndex((row, index) => getRelationRowId(row, index) === String(over.id))

        if (oldIndex === -1 || newIndex === -1) return prev

        const reorderedRows = arrayMove(prev, oldIndex, newIndex)

        props.handleOrderChange(enrichRows(reorderedRows))

        return reorderedRows
      })
    }
  }

  // Unpublished elements are marked like they are in the relation tags and the element tree
  const getRowClassName = useCallback((row: ManyToManyRelationValueItem): string | undefined => {
    return row.isPublished === false ? styles.unpublishedRow : undefined
  }, [styles.unpublishedRow])

  const content = useMemo(() => (
    <Content
      overflow={ { x: 'hidden', y: 'hidden' } }
      style={ {
        width: toCssDimension(props.width)
      } }
    >
      <div style={ { maxWidth: 'calc(100% - 2px)' } }>
        <Grid
          autoWidth
          className={ cn(styles.grid, props.className) }
          columns={ columns }
          data={ data }
          disabled={ props.disabled === true || props.inherited === true }
          enableMultipleRowSelection={ props.enableMultipleRowSelection }
          enableRowDrag={ props.enableRowDrag }
          enableRowVirtualizer={ props?.enableRowVirtualizer }
          getRowClassName={ getRowClassName }
          handleDragEnd={ handleDragEnd }
          onSelectedRowsChange={ props.onSelectedRowsChange }
          onUpdateCellData={ props.onUpdateCellData }
          resizable
          selectedRows={ props.selectedRows }
          setRowId={ getRelationRowId }
        />
        {props.hint}
      </div>
    </Content>
  ), [props, data, getRowClassName])

  return (
    <div
      className={ cn(...getStateClasses()) }
      ref={ ref }
    >
      {content}
    </div>
  )
})
