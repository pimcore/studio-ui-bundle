/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { type EntityLabelMap, type LabelEntity, withLabel } from './label-entity'
import { buildLabelGridRows, languageColumnId, languageOfColumn } from './label-grid-model'

const KEYS: LabelEntity[] = [
  { id: 11, name: 'weight', title: 'Weight', description: 'The weight in kilograms' },
  { id: 12, name: 'colour', title: '', description: '' }
]

const LANGUAGES = ['en', 'de', 'fr']

const STORED: EntityLabelMap = {
  11: { de: { title: 'Gewicht', description: 'Das Gewicht in Kilogramm' } }
}

describe('the rows of the label grid', () => {
  /**
   * The blocker: five of seven stores on the demo hold no label at all. The rows come from the
   * configuration, so they are all there anyway, with the entity's own text to work from.
   */
  it('draws a row per entity when the store holds no label at all', () => {
    const rows = buildLabelGridRows(KEYS, {}, LANGUAGES, 'title')

    expect(rows).toHaveLength(2)
    expect(rows.map((row) => row.rowId)).toEqual([11, 12])
    expect(rows[0].entity).toBe('weight')
  })

  it('carries the entity own text of the field on show into the first column', () => {
    expect(buildLabelGridRows(KEYS, {}, LANGUAGES, 'title')[0].source).toBe('Weight')
    expect(buildLabelGridRows(KEYS, {}, LANGUAGES, 'description')[0].source)
      .toBe('The weight in kilograms')
  })

  it('gives every language a cell, empty where nothing is stored', () => {
    const [row] = buildLabelGridRows(KEYS, {}, LANGUAGES, 'title')

    LANGUAGES.forEach((language) => {
      expect(row[languageColumnId(language)]).toBe('')
    })
  })

  it('fills the cell of a language the entity stores and leaves the others empty', () => {
    const [row] = buildLabelGridRows(KEYS, STORED, LANGUAGES, 'title')

    expect(row[languageColumnId('de')]).toBe('Gewicht')
    expect(row[languageColumnId('en')]).toBe('')
  })

  it('shows the other field of the same language when the toolbar switches', () => {
    const [row] = buildLabelGridRows(KEYS, STORED, LANGUAGES, 'description')

    expect(row[languageColumnId('de')]).toBe('Das Gewicht in Kilogramm')
  })

  it('adds a cell for a language the installation has never enabled once a column is up', () => {
    const [row] = buildLabelGridRows(KEYS, STORED, [...LANGUAGES, 'es_MX'], 'title')

    expect(row).toHaveProperty(languageColumnId('es_MX'), '')
  })
})

describe('the column ids', () => {
  it('names the language of a language column and nothing else', () => {
    expect(languageOfColumn(languageColumnId('de'))).toBe('de')
    expect(languageOfColumn('entity')).toBeUndefined()
  })
})

describe('writing one field of one language', () => {
  it('keeps the other field, because the save replaces a language rather than merging into it', () => {
    const next = withLabel(STORED, 11, 'de', 'title', 'Masse')

    expect(next[11].de).toEqual({ title: 'Masse', description: 'Das Gewicht in Kilogramm' })
  })

  it('starts a language the entity did not have with the other field empty', () => {
    const next = withLabel(STORED, 11, 'fr', 'title', 'Poids')

    expect(next[11].fr).toEqual({ title: 'Poids', description: '' })
    expect(next[11].de.title).toBe('Gewicht')
  })
})
