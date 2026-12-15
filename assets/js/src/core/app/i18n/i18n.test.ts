/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import i18n from './index'

jest.mock('../store', () => ({
  store: { dispatch: jest.fn(), getState: () => ({ settings: { settings: { debug_admin_translations: false } } }) }
}))

jest.mock('./store/missingTranslations.slice', () => ({
  addMissingTranslation: jest.fn()
}))

jest.mock('@sdk/utils', () => ({
  isNonEmptyString: (value: unknown) => typeof value === 'string' && value.length > 0
}))

jest.mock('@Pimcore/modules/app/error-handler', () => ({
  __esModule: true,
  default: jest.fn(),
  GeneralError: class GeneralError extends Error {}
}))

describe('app i18n instance', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('de')
    i18n.addResourceBundle('en', 'translation', { 'greeting.text': 'Hello {{name}}', 'only.english': 'English only', 'empty.in.german': 'English text' }, true, true)
    i18n.addResourceBundle('de', 'translation', { 'greeting.text': 'Hallo {{name}}', 'empty.in.german': '' }, true, true)
  })

  it('shows the key for an empty translation instead of the fallback language text', () => {
    expect(i18n.t('empty.in.german')).toBe('empty.in.german')
  })

  it('falls back to the fallback language for a missing translation', () => {
    expect(i18n.t('only.english')).toBe('English only')
  })

  it('returns the key for an unknown key', () => {
    expect(i18n.t('does.not.exist')).toBe('does.not.exist')
  })

  it('interpolates values and does not escape a slash in them', () => {
    expect(i18n.t('greeting.text', { name: '2025/12/17' })).toBe('Hallo 2025/12/17')
  })
})
