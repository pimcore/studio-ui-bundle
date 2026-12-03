/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { writableLanguages } from './labels'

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
