/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { useMemo, useState } from 'react'
import { createColumnHelper } from '@tanstack/react-table'
import { useTranslation } from 'react-i18next'
import { Flex } from '@Pimcore/components/flex/flex'
import { Grid } from '@Pimcore/components/grid/grid'
import { Text } from '@Pimcore/components/text/text'
import { useMessage } from '@Pimcore/components/message/useMessage'
import trackError, { ApiError } from '@Pimcore/modules/app/error-handler'
import { useClassificationStoreLabelUpdateMutation } from '@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced'
import { LanguageColumnHeader } from '@Pimcore/modules/translations/table/language-column-header'
import { useLanguageLookup } from '@Pimcore/modules/translations/hooks/use-language-lookup'
import { type ListedLabelEntityType } from '../shared/labels'
import {
  type EntityLabelMap,
  type LabelEntity,
  type LabelField,
  pairOf,
  withLabel
} from './label-entity'
import { buildLabelGridRows, type LabelGridRow, languageColumnId, languageOfColumn } from './label-grid-model'

interface ILabelsGridProps {
  entityType: ListedLabelEntityType
  entities: LabelEntity[]
  /** What the batch read answered; the grid holds its own copy so a saved cell does not flicker. */
  labels: EntityLabelMap
  languages: string[]
  field: LabelField
}

/** The cells the grid paints as saving; the shape the Grid prop takes, held locally so the
 * component does not pull the element module in for a two-field type. */
type ModifiedCells = Array<{ rowIndex: number | string, columnId: string }>

const COLUMN_WIDTH = 220

/**
 * One row per entity, one column per language.
 *
 * The rows are the configuration's entities, so they are all there before a single label exists;
 * the first column carries the entity's own text, which is what a translator reads from on a store
 * that has never been translated. A cell edits the field the toolbar names, and the save sends that
 * language only - with the other field of the same language carried along, because the write
 * replaces a language rather than merging into it.
 */
export const LabelsGrid = ({
  entityType,
  entities,
  labels,
  languages,
  field
}: ILabelsGridProps): React.JSX.Element => {
  const { t } = useTranslation()
  // the same display names the Translations grid heads its columns with
  const { lookupMap, getDisplayName } = useLanguageLookup()
  const messageApi = useMessage()
  const [updateLabels] = useClassificationStoreLabelUpdateMutation()
  const [edits, setEdits] = useState<EntityLabelMap>({})
  const [modifiedCells, setModifiedCells] = useState<ModifiedCells>([])

  // what the server last said, with the cells saved since laid over it
  const shown = useMemo(() => {
    const merged: EntityLabelMap = { ...labels }

    Object.entries(edits).forEach(([entityId, byLanguage]) => {
      merged[Number(entityId)] = { ...merged[Number(entityId)], ...byLanguage }
    })

    return merged
  }, [labels, edits])

  const rows = useMemo(
    () => buildLabelGridRows(entities, shown, languages, field),
    [entities, shown, languages, field]
  )

  const columnHelper = createColumnHelper<LabelGridRow>()

  const columns = useMemo(() => [
    columnHelper.accessor('entity', {
      header: t('classification-store.labels.columns.entity'),
      meta: { editable: false },
      size: 260,
      cell: (info) => (
        <Flex
          gap="mini"
          style={ { padding: '4px 8px' } }
          vertical
        >
          <Text strong>{info.row.original.entity}</Text>
          <Text type="secondary">{info.row.original.source}</Text>
        </Flex>
      )
    }),
    ...languages.map((language) =>
      columnHelper.accessor(languageColumnId(language), {
        id: languageColumnId(language),
        header: () => (
          <LanguageColumnHeader
            display={ getDisplayName(language) }
            language={ language }
          />
        ),
        meta: { editable: true, type: 'input' },
        size: COLUMN_WIDTH
      })
    )
  ], [languages, field, t, lookupMap])

  const onUpdateCellData = async ({ columnId, value, rowData }: {
    columnId: string
    value: unknown
    rowData: LabelGridRow
  }): Promise<void> => {
    const language = languageOfColumn(columnId)
    if (language === undefined) return

    const entityId = rowData.rowId
    const text = String(value ?? '')
    const pair = pairOf(shown, entityId, language)
    if (pair[field] === text) return

    setModifiedCells([{ columnId, rowIndex: entityId }])

    const response = await updateLabels({
      entityType,
      entityId,
      classificationStoreLabelsUpdate: {
        labels: [{ ...pair, language, [field]: text }]
      }
    })

    setModifiedCells([])

    if ('error' in response) {
      trackError(new ApiError(response.error!))

      return
    }

    setEdits((previous) => withLabel(previous, entityId, language, field, text))
    messageApi.success(t('classification-store.labels-saved'))
  }

  return (
    <div data-testid="classification-store-labels-grid">
      <Grid
        columns={ columns }
        data={ rows }
        dataTestId="classification-store-labels-grid-table"
        modifiedCells={ modifiedCells }
        onUpdateCellData={ (args) => { void onUpdateCellData(args as never) } }
        resizable
        setRowId={ (row: LabelGridRow) => String(row.rowId) }
      />
    </div>
  )
}
