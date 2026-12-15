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
import { getPrefix } from '@Pimcore/app/api/pimcore/route'
import { Grid } from '@Pimcore/components/grid/grid'
import { IconButton } from '@Pimcore/components/icon-button/icon-button'
import { useElementHelper } from '@Pimcore/modules/element/hooks/use-element-helper'
import { type ElementType } from '@Pimcore/types/enums/element/element-type'
import { formatDateTime } from '@Pimcore/utils/date-time'
import { Button } from '@sdk/components'
import { type SortingState } from '@tanstack/react-table'
import { createColumnHelper } from '@Pimcore/components/grid/grid-table'
import { isNil } from 'lodash'
import React, { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { type BundleApplicationLoggerGetCollectionApiResponse, type BundleApplicationLoggerLogEntry } from '../../application-logger-api-slice.gen'
import { DetailModal } from '../detail-modal/detail-modal'
import { useStyles } from './table.styles'

interface TableProps {
  items: BundleApplicationLoggerGetCollectionApiResponse['items']
  isLoading?: boolean
  sorting?: SortingState
  onSortingChange?: (sorting: SortingState) => void
}

export interface BundleApplicationLoggerLogEntryWithActions extends BundleApplicationLoggerLogEntry {
  translatedPriority: string
  actions: React.ReactNode
}

export const Table = ({ items, isLoading, sorting, onSortingChange }: TableProps): React.JSX.Element => {
  const { t } = useTranslation()
  const { openElement } = useElementHelper()
  const { styles } = useStyles()
  const [open, setOpen] = useState<boolean>(false)
  const [modelData, setModelData] = useState<BundleApplicationLoggerLogEntryWithActions | null>(null)

  const openModal = (data: BundleApplicationLoggerLogEntryWithActions): void => {
    setModelData(data)
    setOpen(true)
  }

  const tableItems = items.map((item) => {
    return {
      ...item,
      date: formatDateTime({ timestamp: item.date, dateStyle: 'short', timeStyle: 'medium' }),
      translatedPriority: t(`application-logger.filter.priority-level.${item.priority}`)
    }
  })

  const columnHelper = createColumnHelper<BundleApplicationLoggerLogEntryWithActions>()
  const columns = [
    columnHelper.accessor('date', {
      header: t('application-logger.columns.timestamp'),
      size: 83,
      enableSorting: true
    }),
    columnHelper.accessor('pid', {
      header: t('application-logger.columns.pid'),
      size: 60,
      enableSorting: true
    }),
    columnHelper.accessor('message', {
      header: t('application-logger.columns.message'),
      enableSorting: true,
      cell: ({ getValue }) => (
        <span className={ styles.cellTruncate }>
          {getValue()}
        </span>
      )
    }),
    columnHelper.accessor('translatedPriority', {
      header: t('application-logger.columns.type'),
      size: 60,
      // Filterable via the sidebar instead: the cell shows a translated label, so any database
      // side ordering would follow the enum or the untranslated value, not what is on screen.
      enableSorting: false
    }),
    columnHelper.accessor('fileObject', {
      header: t('application-logger.columns.file-object'),
      enableSorting: true,
      cell: ({ row }): React.JSX.Element => {
        const column = row.original
        const fileObjectBasePath = `${getPrefix()}/bundle/application-logger/file-object?filePath=`

        if (isNil(column.fileObject)) {
          return <></>
        }

        return (
          <Button
            href={ fileObjectBasePath + column.fileObject }
            target="_blank"
            type="link"
          >
            {t('open')}
          </Button >
        )
      },
      size: 83
    }),
    columnHelper.accessor('relatedElementData', {
      header: t('application-logger.columns.related-object'),
      // Filterable via the sidebar instead. The cell is resolved per user through a permission
      // and existence checked lookup that empties rows after the query sorted and paged them,
      // so a sorted run would still show gaps.
      enableSorting: false,
      cell: ({ row }): React.JSX.Element => {
        const column = row.original

        if (isNil(column.relatedElementData)) {
          return <></>
        }

        const element = column.relatedElementData

        return (
          <Button
            onClick={ () => {
              openElement({
                id: element.id,
                type: (element.type === 'object' ? 'data-object' : element.type) as ElementType
              }).catch(() => { })
            } }
            type="link"
          >
            {`${element.type} ${element.id}`}
          </Button >
        )
      },
      size: 94
    }),
    columnHelper.accessor('component', {
      header: t('application-logger.columns.component'),
      size: 100,
      enableSorting: true
    }),
    columnHelper.accessor('source', {
      header: t('application-logger.columns.source'),
      enableSorting: true
    }),
    columnHelper.accessor('actions', {
      header: t('application-logger.columns.details'),
      enableSorting: false,
      cell: ({ row }): React.JSX.Element => {
        const column = row.original

        return (
          <Flex
            align='center'
            className='w-full'
          >
            <IconButton
              aria-label={ t('details') }
              icon={ { value: 'expand-01' } }
              onClick={ async () => {
                openModal(column)
              } }
              tooltip={ { title: t('details') } }
              type="link"
            />
          </Flex>
        )
      },
      // Fits the English header label, which does not truncate.
      size: 55
    })
  ]

  return (
    <>
      <Grid
        autoWidth
        columns={ columns }
        data={ tableItems }
        enableSorting
        isLoading={ isLoading }
        manualSorting
        modifiedCells={ [] }
        onSortingChange={ onSortingChange }
        resizable
        sorting={ sorting }
      />

      <DetailModal
        data={ modelData }
        open={ open }
        setOpen={ setOpen }
      />
    </>
  )
}
