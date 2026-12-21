/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { i18nApi } from './i18n-api'
import i18n from '@Pimcore/app/i18n'

jest.mock('@Pimcore/app/i18n', () => ({
  __esModule: true,
  default: {
    languages: ['en', 'de'],
    language: 'en',
    options: { fallbackLng: undefined as unknown },
    getResourceBundle: jest.fn(),
    emit: jest.fn()
  }
}))

jest.mock('@sdk/utils', () => ({
  isNonEmptyString: (value: unknown) => typeof value === 'string' && value.length > 0
}))

const mockedI18n = i18n as unknown as {
  languages: string[] | undefined
  language: string
  options: { fallbackLng: unknown }
  getResourceBundle: jest.Mock
  emit: jest.Mock
}

describe('i18nApi', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockedI18n.languages = ['en', 'de']
    mockedI18n.language = 'en'
    mockedI18n.options.fallbackLng = undefined
  })

  describe('getTranslationResources', () => {
    it('collects the loaded resource bundle of every language', () => {
      mockedI18n.getResourceBundle.mockImplementation((language: string) => ({ greeting: `hello-${language}` }))

      expect(i18nApi.getTranslationResources()).toEqual({
        en: { greeting: 'hello-en' },
        de: { greeting: 'hello-de' }
      })
    })

    it('skips languages without a loaded bundle', () => {
      mockedI18n.getResourceBundle.mockImplementation((language: string) => (
        language === 'en' ? { greeting: 'hello' } : undefined
      ))

      expect(i18nApi.getTranslationResources()).toEqual({ en: { greeting: 'hello' } })
    })

    it('serves an empty set when no languages are initialized', () => {
      mockedI18n.languages = undefined

      expect(i18nApi.getTranslationResources()).toEqual({})
    })
  })

  it('reports the current language', () => {
    mockedI18n.language = 'de'

    expect(i18nApi.getCurrentLanguage()).toBe('de')
  })

  describe('getFallbackLanguage', () => {
    it.each([
      ['an array', ['fr', 'en'], 'fr'],
      ['an empty array', [], 'en'],
      ['a string', 'it', 'it'],
      ['a lookup map', { default: ['sv'] }, 'sv'],
      ['a lookup map without a default', {}, 'en'],
      ['nothing', undefined, 'en']
    ])('resolves a fallback configured as %s', (_label, fallbackLng, expected) => {
      mockedI18n.options.fallbackLng = fallbackLng

      expect(i18nApi.getFallbackLanguage()).toBe(expected)
    })
  })

  it('reports a missing translation through the missing-key pipeline', () => {
    mockedI18n.language = 'de'

    i18nApi.reportMissingTranslation('some.key')

    expect(mockedI18n.emit).toHaveBeenCalledWith('missingKey', ['de'], 'translation', 'some.key', 'some.key')
  })
})
