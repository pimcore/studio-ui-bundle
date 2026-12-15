/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createColumnHelper } from '@Pimcore/components/grid/grid-table'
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
  type LabelPair,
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
  /** False until this page's labels are here; a write before that would send a blank pair. */
  editable: boolean
  /** Changes when the user asks for the server's answer; the cells saved so far stop being laid over it. */
  clearOverlaySignal: number
}

/** The cells the grid paints as saving; the shape the Grid prop takes, held locally so the
 * component does not pull the element module in for a two-field type. */
type ModifiedCells = Array<{ rowIndex: number | string, columnId: string }>

const COLUMN_WIDTH = 220

/** The cells still saving, without the one that has just answered. */
const withoutCell = (cells: ModifiedCells, cell: ModifiedCells[number]): ModifiedCells =>
  cells.filter((one) => one.columnId !== cell.columnId || one.rowIndex !== cell.rowIndex)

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
  field,
  editable,
  clearOverlaySignal
}: ILabelsGridProps): React.JSX.Element => {
  const { t } = useTranslation()
  // the same display names the Translations grid heads its columns with
  const { lookupMap, getDisplayName } = useLanguageLookup()
  const messageApi = useMessage()
  const [updateLabels] = useClassificationStoreLabelUpdateMutation()
  const [edits, setEdits] = useState<EntityLabelMap>({})
  const [modifiedCells, setModifiedCells] = useState<ModifiedCells>([])
  // What has been sent for each (entity, language) but is not in `edits` yet, and the tail of the
  // requests in flight for it. A write sends the whole pair, so two cells of one pair must not be
  // in flight at once: the second would carry the value the first is still replacing.
  const pending = useRef(new Map<string, LabelPair>())
  const queue = useRef(new Map<string, Promise<unknown>>())

  // Only the overlay goes. A write already sent is still the truth about its pair, so `pending`
  // and `queue` stay: dropping them would let a second write of one pair start beside the first,
  // which is the race the queue is there to prevent.
  useEffect(() => {
    setEdits({})
  }, [clearOverlaySignal])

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
          style={ { padding: '4px 8px' } }
          vertical
        >
          <Text strong>{info.row.original.entity}</Text>
          <Text type="secondary">{info.row.original.source}</Text>
        </Flex>
      )
    }),
    ...languages.map((language, index) =>
      columnHelper.accessor(languageColumnId(language), {
        id: languageColumnId(language),
        header: () => (
          <LanguageColumnHeader
            display={ getDisplayName(language) }
            language={ language }
          />
        ),
        meta: { editable, type: 'input', ...(index === languages.length - 1 ? { autoWidth: true } : {}) },
        size: COLUMN_WIDTH
      })
    )
    // `editable` belongs here: the cell seeds its own editable state from this meta and only
    // re-reads it when the column object changes, so leaving it out left the grid at whatever it
    // was on the first render - permanently read-only for a store whose labels had not arrived.
  ], [languages, field, t, lookupMap, editable])

  const onUpdateCellData = async ({ columnId, value, rowData }: {
    columnId: string
    value: unknown
    rowData: LabelGridRow
  }): Promise<void> => {
    const language = languageOfColumn(columnId)
    if (language === undefined || !editable) return

    const entityId = rowData.rowId
    // an editor cell answers `unknown`; anything that is not text is no edit
    const text = typeof value === 'string' || typeof value === 'number' ? String(value) : ''
    const slot = `${entityId}:${language}`
    // what this pair will be once everything already sent for it has landed, which is what the
    // next write has to build on - `shown` only catches up when a response has come back
    const base = pending.current.get(slot) ?? pairOf(shown, entityId, language)
    if (base[field] === text) return

    const next: LabelPair = { ...base, [field]: text }
    pending.current.set(slot, next)

    const cell = { columnId, rowIndex: entityId }
    setModifiedCells((previous) => [...previous, cell])

    // one pair, one request at a time: the endpoint replaces the language rather than merging it,
    // so overlapping writes would each carry the other's pre-edit value
    const send = (queue.current.get(slot) ?? Promise.resolve()).then(async () => {
      const response = await updateLabels({
        entityType,
        entityId,
        classificationStoreLabelsUpdate: { labels: [{ ...next, language }] }
      })

      setModifiedCells((previous) => withoutCell(previous, cell))

      if ('error' in response) {
        // the pair never reached the server, so the next write must not build on it
        pending.current.delete(slot)
        trackError(new ApiError(response.error!))

        return
      }

      setEdits((previous) => withLabel(previous, entityId, language, field, text))
      messageApi.success(t('classification-store.labels-saved'))

      // Only once nothing is queued behind this write: a later one has already been built from
      // this pair, and dropping it now would send that field back as it was. With nothing behind
      // it the server holds the pair, so the next write must read it again rather than carry this
      // one forward past a refresh.
      if (queue.current.get(slot) === send) {
        pending.current.delete(slot)
        queue.current.delete(slot)
      }
    })

    queue.current.set(slot, send)
    await send
  }

  return (
    <Grid
      autoWidth
      columns={ columns }
      data={ rows }
      dataTestId="classification-store-labels-grid-table"
      modifiedCells={ modifiedCells }
      onUpdateCellData={ (args) => { void onUpdateCellData(args as never) } }
      resizable
      setRowId={ (row: LabelGridRow) => String(row.rowId) }
    />
  )
}
