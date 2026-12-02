/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { type EntityLabelMap, type LabelEntity, type LabelField, pairOf } from './label-entity'

/** A language column's accessor, kept distinct from `entity` and `source`. */
export const languageColumnId = (language: string): string => `_${language}`

/** The language a column id names, or undefined for the two leading columns. */
export const languageOfColumn = (columnId: string): string | undefined =>
  columnId.startsWith('_') ? columnId.slice(1) : undefined

export interface LabelGridRow {
  rowId: number
  /** What the configuration calls the entity; never empty, which is why it leads the row. */
  entity: string
  /** The entity's own text for the field on show, from the configuration rather than from a label. */
  source: string
  [languageColumn: string]: string | number
}

/**
 * One row per entity, whatever the store holds.
 *
 * Nothing here consults the labels to decide that a row exists: the rows are the configuration's
 * entities, and the labels only fill cells in. That is why a store with no labels at all still
 * draws every row, with the entity's own text to work from and an empty cell per language.
 */
export const buildLabelGridRows = (
  entities: LabelEntity[],
  labels: EntityLabelMap,
  languages: string[],
  field: LabelField
): LabelGridRow[] =>
  entities.map((entity) => {
    const row: LabelGridRow = {
      rowId: entity.id,
      entity: entity.name,
      source: entity[field]
    }

    languages.forEach((language) => {
      row[languageColumnId(language)] = pairOf(labels, entity.id, language)[field]
    })

    return row
  })
