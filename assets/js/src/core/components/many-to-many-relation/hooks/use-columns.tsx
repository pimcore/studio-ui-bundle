/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { flexRender } from '@tanstack/react-table'
import { type ColumnDef, createColumnHelper, type HeaderContext } from '@Pimcore/components/grid/grid-table'
import { isUndefined } from 'lodash'
import { Tooltip } from 'antd'
import type { DisplayManyToManyRelationValueItem } from './use-value'
import { IconButton } from '@Pimcore/components/icon-button/icon-button'
import { Box } from '@Pimcore/components/box/box'
import { ButtonGroup } from '@Pimcore/components/button-group/button-group'
import { useDownload } from '@Pimcore/modules/asset/actions/download/use-download'
import { useFormModal } from '@Pimcore/components/modal/form-modal/hooks/use-form-modal'
import { useElementHelper } from '@Pimcore/modules/element/hooks/use-element-helper'
import { type ManyToManyRelationGridProps } from '../grid'
import { getElementCellConfig } from '../utils/helpers'
import { isValidPathFormatterConfig } from '../utils/path-formatter'
import { renderFullPathCell } from '../utils/full-path-cell-renderer'
import { ColumnHeaderFilter, useRelationFilterColumns } from '@Pimcore/components/many-to-many-relation'
import { getColumnId } from '../filters/utils/filter-columns'
import { actionTooltipDelay } from '@Pimcore/components/tooltip/tooltip'

interface UseColumnsReturn {
  columns: Array<ColumnDef<any>>
}

interface UseColumnsProps extends ManyToManyRelationGridProps {}

export const useColumns = (props: UseColumnsProps): UseColumnsReturn => {
  const { confirm } = useFormModal()
  const { openElement, mapToElementType } = useElementHelper()
  const { t } = useTranslation()
  const { download } = useDownload()
  const { getFilterColumn } = useRelationFilterColumns()

  const columnHelper = createColumnHelper()

  const defaultColumns = [
    columnHelper.accessor('id', {
      header: t('relations.id'),
      size: 80
    }),
    columnHelper.accessor('fullPath', {
      header: t('relations.reference'),
      meta: {
        type: 'element',
        autoWidth: true,
        editable: false,
        config: getElementCellConfig(props.inherited === true || props.disabled === true)
      },
      size: 200,
      ...(isValidPathFormatterConfig(props.pathFormatterConfig) ? { cell: renderFullPathCell } : {})
    }),
    columnHelper.accessor('type', {
      header: t('relations.type'),
      meta: {
        type: 'translate'
      },
      size: 150
    }),
    columnHelper.accessor('subtype', {
      header: t('relations.subtype'),
      meta: {
        type: 'translate'
      },
      size: 150
    })
  ]

  const columns = !isUndefined(props.columnDefinition)
    ? [...props.columnDefinition]
    : defaultColumns

  const showActionsColumn = props.hideOpenButton !== true || props.assetInlineDownloadAllowed || props.disabled !== true

  const actionsColumn = columnHelper.accessor('actions', {
    header: t('actions'),
    size: 110,
    cell: (info) => {
      const rowIndex = info.row.index
      const rowValue = info.row.original as DisplayManyToManyRelationValueItem

      const buttons: ReactElement[] = []

      if (rowValue.hasViewAccess !== false) {
        buttons.push(
          <Tooltip
            key="open"
            mouseEnterDelay={ actionTooltipDelay }
            title={ t('open') }
          >
            <IconButton
              icon={ { value: 'open-folder' } }
              onClick={ async () => {
                const typeValue = mapToElementType(rowValue.type)

                !isUndefined(typeValue) && await openElement({
                  type: typeValue,
                  id: rowValue.id
                })
              } }
              type="link"
            />
          </Tooltip>
        )
      }

      if (props.assetInlineDownloadAllowed && rowValue.type === 'asset') {
        buttons.push(
          <Tooltip
            key="download"
            mouseEnterDelay={ actionTooltipDelay }
            title={ t('download') }
          >
            <IconButton
              aria-label={ t('aria.asset.image-sidebar.tab.details.download-thumbnail') }
              icon={ { value: 'download' } }
              onClick={ () => {
                download(
                  rowValue.id.toString()
                )
              } }
              type="link"
            />
          </Tooltip>
        )
      }

      if (props.disabled !== true) {
        buttons.push(
          <Tooltip
            key="remove"
            mouseEnterDelay={ actionTooltipDelay }
            title={ t('remove') }
          >
            <IconButton
              icon={ { value: 'trash' } }
              onClick={ () => {
                confirm({
                  title: t('remove'),
                  content: t('delete-confirmation-advanced', {
                    type: t('relation'),
                    value: rowValue.originalPath ?? rowValue.fullPath,
                    interpolation: { escapeValue: false }
                  }),
                  onOk: () => {
                    props.deleteItem(rowIndex)
                  }
                })
              } }
              type="link"
            />
          </Tooltip>
        )
      }

      return (
        <Box padding="mini">
          <ButtonGroup
            items={ buttons }
            noSpacing
          />
        </Box>
      )
    }
  })

  if (showActionsColumn) {
    columns.push(actionsColumn)
  }

  /**
   * Adds the filter dropdown to the header of every filterable column, keeping
   * the header the column defined itself as the label.
   */
  const withHeaderFilter = (column: ColumnDef<any>): ColumnDef<any> => {
    const columnId = getColumnId(column)
    const filterColumn = isUndefined(columnId) ? undefined : getFilterColumn(columnId)

    if (isUndefined(filterColumn)) {
      return column
    }

    const header = column.header

    const filterableColumn = {
      ...column,
      header: (context: HeaderContext<any, unknown>) => (
        <ColumnHeaderFilter column={ filterColumn }>
          { flexRender(header, context) }
        </ColumnHeaderFilter>
      )
    }

    // Spreading loses the accessor variant of the column definition union.
    return filterableColumn as ColumnDef<any>
  }

  return {
    columns: columns.map(withHeaderFilter)
  }
}
