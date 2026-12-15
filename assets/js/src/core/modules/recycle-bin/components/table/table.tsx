/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { Flex } from '@Pimcore/components/flex/flex'
import { type DefaultCellProps } from '@Pimcore/components/grid/columns/default-cell'
import { Grid } from '@Pimcore/components/grid/grid'
import { IconButton } from '@Pimcore/components/icon-button/icon-button'
import { Icon } from '@Pimcore/components/icon/icon'
import { type ElementInfo } from '@Pimcore/modules/element/dynamic-types/definitions/grid-cell/components/element-cell/element-cell'
import { buildTestId } from '@Pimcore/utils/test-id-generator'
import { formatDateTime } from '@sdk/utils'
import { type SortingState } from '@tanstack/react-table'
import type { RowSelectionState } from '@Pimcore/components/grid/grid-table'
import { createColumnHelper } from '@Pimcore/components/grid/grid-table'
import React from 'react'
import { useTranslation } from 'react-i18next'
import { useRecycleBin } from '../../hooks/use-recycle-bin'
import { type RecycleBin } from '../../recycle-bin-api-slice.gen'
import { useStyles } from './table.styles'
import { useSelectedRowsContext } from '../../context/selected-items-context'

interface TableProps {
  items: RecycleBin[]
  sorting?: SortingState
  onSortingChange?: (sorting: SortingState) => void
}

interface RecycleBinWithActions extends RecycleBin {
  actions: React.ReactNode
}

export const Table = ({ items, sorting, onSortingChange }: TableProps): React.JSX.Element => {
  const { t } = useTranslation()
  const { styles } = useStyles()
  const { restoreItems, removeItems } = useRecycleBin()
  const { selectedRows, setSelectedRows, loadingIds, setLoadingIds } = useSelectedRowsContext()

  const tableItems = items.map((item) => {
    return {
      ...item,
      date: formatDateTime({
        timestamp: item.date,
        dateStyle: 'short',
        timeStyle: 'short'
      })
    }
  })

  const columnHelper = createColumnHelper<RecycleBinWithActions>()
  const columns = [
    columnHelper.accessor('type', {
      header: t('recycle-bin.columns.type'),
      enableSorting: true,
      cell: ({ row }) => {
        const type = row.original.type

        const getElementTypeIcon = (): React.JSX.Element => {
          switch (type) {
            case 'document':
              return <Icon value="document" />
            case 'asset':
              return <Icon value="asset" />
            case 'object':
              return <Icon value="data-object" />
            default:
              return <></>
          }
        }

        return (
          <Flex
            align='center'
            className={ styles.icons }
            justify='center'
          >
            {getElementTypeIcon()}
          </Flex>
        )
      },
      size: 50
    }),
    columnHelper.accessor('path', {
      header: t('recycle-bin.columns.path'),
      enableSorting: true,
      meta: {
        editable: false,
        clearable: false,
        type: 'element',
        config: {
          getElementInfo: (cellProps: DefaultCellProps): ElementInfo => {
            const row = cellProps.row.original
            return {
              fullPath: row.path
            }
          }
        },
        autoWidth: true
      }
    }),
    columnHelper.accessor('amount', {
      header: t('recycle-bin.columns.amount'),
      size: 100,
      enableSorting: true
    }),
    columnHelper.accessor('deletedBy', {
      header: t('recycle-bin.columns.deleted-by'),
      size: 100,
      enableSorting: true
    }),
    columnHelper.accessor('date', {
      header: t('recycle-bin.columns.date'),
      size: 150,
      enableSorting: true
    }),
    columnHelper.accessor('actions', {
      header: t('recycle-bin.columns.actions'),
      enableSorting: false,
      cell: ({ row }): React.JSX.Element => {
        return (
          <Flex
            align='center'
            justify='center'
          >
            <IconButton
              aria-label={ t('recycle-bin.actions.restore') }
              data-testid={ buildTestId(['button', 'restore']) }
              icon={ { value: 'restore' } }
              loading={ loadingIds.restore.includes(row.original.id) }
              onClick={ () => {
                setLoadingIds('restore', [row.original.id], true)
                void restoreItems([row.original], () => {
                  setLoadingIds('restore', [row.original.id], false)
                })
              } }
              tooltip={ { title: t('recycle-bin.actions.restore') } }
              type="link"
            />

            <IconButton
              aria-label={ t('recycle-bin.actions.delete') }
              data-testid={ buildTestId(['button', 'delete']) }
              icon={ { value: 'trash' } }
              loading={ loadingIds.delete.includes(row.original.id) }
              onClick={ () => {
                setLoadingIds('delete', [row.original.id], true)
                void removeItems([row.original], () => {
                  setLoadingIds('delete', [row.original.id], false)
                })
              } }
              tooltip={ { title: t('recycle-bin.actions.delete') } }
              type="link"
            />
          </Flex>
        )
      },
      size: 100
    })
  ]

  return (
    <Grid
      autoWidth
      columns={ columns }
      data={ tableItems }
      enableMultipleRowSelection
      enableSorting
      manualSorting
      modifiedCells={ [] }
      onSelectedRowsChange={ (row: RowSelectionState) => { setSelectedRows(row, items) } }
      onSortingChange={ onSortingChange }
      resizable
      selectedRows={ selectedRows }
      setRowId={ (row) => String(row.id) }
      sorting={ sorting }
    />
  )
}
