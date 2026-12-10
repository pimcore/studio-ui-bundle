/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

/**
 * One row of the grid, as the configuration knows it.
 *
 * The name is what the configuration calls the entity and is never empty; the title and the
 * description are the entity's own texts, which a key carries both of and the other kinds only the
 * description. They are the source a translator works from, and they are there whether or not the
 * store holds a single label.
 */
export interface LabelEntity {
  id: number
  name: string
  title: string
  description: string
}

/** Which of the two texts a label cell holds. A translation has one value per language; a label has two. */
export type LabelField = 'title' | 'description'

export const LABEL_FIELDS: LabelField[] = ['title', 'description']

/** One language of one entity, as the editor holds it: never null, so a cell can bind to it. */
export interface LabelPair {
  title: string
  description: string
}

export const EMPTY_PAIR: LabelPair = { title: '', description: '' }

/** Every language of every entity on the page, keyed by entity id and then by language. */
export type EntityLabelMap = Record<number, Record<string, LabelPair>>

export const pairOf = (labels: EntityLabelMap, entityId: number, language: string): LabelPair =>
  labels[entityId]?.[language] ?? EMPTY_PAIR

/** The same map with one field of one (entity, language) replaced; the other field is kept. */
export const withLabel = (
  labels: EntityLabelMap,
  entityId: number,
  language: string,
  field: LabelField,
  value: string
): EntityLabelMap => ({
  ...labels,
  [entityId]: {
    ...labels[entityId],
    [language]: { ...pairOf(labels, entityId, language), [field]: value }
  }
})
