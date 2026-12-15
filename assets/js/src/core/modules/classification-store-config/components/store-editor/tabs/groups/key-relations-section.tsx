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
import { useTheme } from 'antd-style'
import { useTranslation } from 'react-i18next'
import type { RowSelectionState } from '@Pimcore/components/grid/grid-table'
import { Flex } from '@Pimcore/components/flex/flex'
import { Grid } from '@Pimcore/components/grid/grid'
import { Text } from '@Pimcore/components/text/text'
import { type GridProps, type OnUpdateCellDataEvent } from '@Pimcore/types/components/types'
import { type ClassificationStoreConfigurationKeyGroupRelationDetail } from '@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced'

interface IKeyRelationsSectionProps {
  /** Name of the sub group these keys are assigned to, omitted when no heading is wanted. */
  heading?: string
  relations: ClassificationStoreConfigurationKeyGroupRelationDetail[]
  columns: GridProps['columns']
  isLoading: boolean
  selectedRows: RowSelectionState
  onSelectedRowsChange: (rows: RowSelectionState) => void
  onUpdateCellData: (event: OnUpdateCellDataEvent) => void
}

export const KeyRelationsSection = ({
  heading,
  relations,
  columns,
  isLoading,
  selectedRows,
  onSelectedRowsChange,
  onUpdateCellData
}: IKeyRelationsSectionProps): React.JSX.Element => {
  const token = useTheme()
  const { t } = useTranslation()

  return (
    <Flex
      gap="mini"
      vertical
    >
      { heading !== undefined && (
        <Flex
          align="baseline"
          gap="mini"
          style={ { paddingTop: token.paddingXS } }
        >
          <Text
            strong
            style={ { fontSize: token.fontSize, color: token.itemActiveColor } }
          >{ heading }</Text>
          <Text
            style={ { fontSize: token.fontSize } }
            type="secondary"
          >{ t('classification-store.key-count', { count: relations.length }) }</Text>
        </Flex>
      ) }
      <Grid
        autoWidth
        columns={ columns }
        data={ relations }
        enableMultipleRowSelection
        isLoading={ isLoading }
        onSelectedRowsChange={ onSelectedRowsChange }
        onUpdateCellData={ onUpdateCellData }
        selectedRows={ selectedRows }
        setRowId={ (row: ClassificationStoreConfigurationKeyGroupRelationDetail) => row.keyId !== undefined ? String(row.keyId) : undefined as unknown as string }
      />
    </Flex>
  )
}
