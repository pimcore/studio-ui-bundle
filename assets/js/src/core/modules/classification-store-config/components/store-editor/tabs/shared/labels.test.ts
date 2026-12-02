/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { type ClassificationStoreLabelDetail } from '@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced'
import {
  buildLabelWrites,
  hasLabelChanges,
  labelRowErrors,
  type LabelRow,
  toLabelRows,
  writableLanguages
} from './labels'

const detail = (
  language: string,
  title: string | null,
  description: string | null
): ClassificationStoreLabelDetail => ({ language, title, description })

const row = (language: string, title = '', description = ''): LabelRow => ({ language, title, description })

describe('the label rows', () => {
  it('turn a stored language with no description into editable text', () => {
    expect(toLabelRows([detail('de', 'Höhe', null)])).toEqual([
      { language: 'de', title: 'Höhe', description: '' }
    ])
    expect(toLabelRows(undefined)).toEqual([])
  })

  it('refuse a language named twice and a row that has text but no language', () => {
    const rows = [row('en', 'Height'), row('en', 'Second'), row('', 'Orphan'), row('')]

    expect(labelRowErrors(rows)).toEqual([
      'language-duplicate',
      'language-duplicate',
      'language-required',
      undefined
    ])
  })

  it('accept a language the installation has not enabled', () => {
    expect(labelRowErrors([row('es_MX', 'Altura')])).toEqual([undefined])
  })

  it('name a language the user took off the list, so the server drops it', () => {
    const loaded = [detail('en', 'Height', 'How tall'), detail('de', 'Höhe', 'Wie hoch')]

    expect(buildLabelWrites([row('en', 'Height', 'How tall')], loaded)).toEqual([
      { language: 'en', title: 'Height', description: 'How tall' },
      { language: 'de', title: '', description: '' }
    ])
  })

  it('send the same body for a cleared row as for a removed one', () => {
    const loaded = [detail('de', 'Höhe', 'Wie hoch')]

    expect(buildLabelWrites([row('de')], loaded)).toEqual(buildLabelWrites([], loaded))
  })

  it('leave a blank added row out of the body', () => {
    expect(buildLabelWrites([row('en', 'Height'), row('')], [])).toEqual([
      { language: 'en', title: 'Height', description: '' }
    ])
  })

  it('see a change only once a row says something else', () => {
    const loaded = [detail('en', 'Height', null)]

    expect(hasLabelChanges(toLabelRows(loaded), loaded)).toBe(false)
    expect(hasLabelChanges([...toLabelRows(loaded), row('')], loaded)).toBe(false)
    expect(hasLabelChanges([row('en', 'Height', 'added')], loaded)).toBe(true)
    expect(hasLabelChanges([], loaded)).toBe(true)
  })
})

describe('the languages a picker may write', () => {
  it('are what the store holds and what the installation has enabled, each once and sorted', () => {
    expect(writableLanguages(['nl', 'en'], ['en', 'de'])).toEqual(['de', 'en', 'nl'])
  })

  it('keep a language that is only on screen, so a loaded row stays editable', () => {
    expect(writableLanguages([], ['en'], ['es_MX'])).toEqual(['en', 'es_MX'])
  })

  it('leave out a language that is blank or only whitespace', () => {
    expect(writableLanguages(['', '  '], ['en'], [''])).toEqual(['en'])
  })
})
