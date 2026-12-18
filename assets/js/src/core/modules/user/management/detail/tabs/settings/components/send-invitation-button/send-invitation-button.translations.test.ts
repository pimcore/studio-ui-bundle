/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import fs from 'fs'
import path from 'path'
import i18next, { type TFunction } from 'i18next'
import yaml from 'js-yaml'
import { getErrorMessage } from '@Pimcore/modules/app/error-handler/utils/get-error-message'

/** The locale files the bundle ships, at the repository root above `assets/js/src`. */
const TRANSLATIONS_DIR = path.resolve(__dirname, '../../../../../../../../../../../../translations')

/**
 * The locales the bundle ships today. They are the floor, not the ceiling: the per-locale checks
 * below run over whatever `studio.*.yaml` the directory actually holds, so adding a tenth locale
 * puts it under the same requirement instead of failing a count.
 */
const SHIPPED_LOCALES = ['de', 'en', 'es', 'fr', 'it', 'nl', 'no', 'pl', 'sv']

/** Every locale file present, read from disk so a new one is covered the day it is added. */
const LOCALES = fs.readdirSync(TRANSLATIONS_DIR)
  .map((name) => /^studio\.([A-Za-z_-]+)\.yaml$/.exec(name)?.[1])
  .filter((locale): locale is string => locale !== undefined)
  .sort()

/**
 * The error keys the invitation endpoint of the Studio backend answers with
 * (`HttpResponseErrorKeys::INVITATION_*`). The error dialog shows `t('error.' + errorKey)`, so a
 * key without an English text reaches the admin as the raw key.
 */
const INVITATION_ERROR_KEYS = [
  'error_invitation_as_admin_non_admin_user',
  'error_invitation_no_email',
  'error_invitation_user_inactive',
  'error_invitation_no_main_domain'
]

/** The translation key this fix adds, for the error the backend sends without a main domain. */
const NO_MAIN_DOMAIN_KEY = 'error.error_invitation_no_main_domain'

/** An invitation error text every locale file carries today, so a wrong path fails loudly. */
const ANCHOR_KEY = 'error.error_invitation_no_email'

/** The label of the main domain field in the system settings, the setting the error points to. */
const MAIN_DOMAIN_SETTING_KEY = 'system-settings.form.field.main-domain'

const messages = (locale: string): Record<string, string> => yaml.load(
  fs.readFileSync(path.join(TRANSLATIONS_DIR, `studio.${locale}.yaml`), 'utf8')
) as Record<string, string>

describe('SendInvitationButton error texts', () => {
  let t: TFunction

  beforeAll(async () => {
    const i18n = i18next.createInstance()

    // The same separators as the Studio i18n setup: keys like `error.foo` are flat, not nested.
    await i18n.init({
      lng: 'en',
      resources: { en: { translation: messages('en') } },
      keySeparator: false
    })

    t = i18n.t
  })

  it.each(INVITATION_ERROR_KEYS)('shows an English text, not the raw key, for %s', (errorKey) => {
    const message = getErrorMessage({ errorKey }, t)

    expect(message).not.toBe(`error.${errorKey}`)
    expect(message.trim()).not.toBe('')
  })

  it('tells the admin that the main domain is missing in the system settings', () => {
    expect(getErrorMessage({ errorKey: 'error_invitation_no_main_domain' }, t))
      .toBe('An invitation cannot be sent because no main domain is set in the system settings')
  })
})

describe('SendInvitationButton main domain error translations', () => {
  it('reads the locale files the bundle ships', () => {
    expect(LOCALES).toEqual(expect.arrayContaining(SHIPPED_LOCALES))

    expect(messages('en')[ANCHOR_KEY]).toEqual(expect.any(String))
  })

  it.each(LOCALES)('carries the main domain error with a non-empty text in %s', (locale) => {
    const translations = messages(locale)

    expect(typeof translations[NO_MAIN_DOMAIN_KEY]).toBe('string')
    expect(translations[NO_MAIN_DOMAIN_KEY].trim()).not.toBe('')
  })

  it.each(LOCALES.filter((locale) => locale !== 'en'))('translates it rather than copying English into %s', (locale) => {
    expect(messages(locale)[NO_MAIN_DOMAIN_KEY]).not.toBe(messages('en')[NO_MAIN_DOMAIN_KEY])
  })

  it('names the main domain in German as the German system settings do', () => {
    const german = messages('de')

    expect(german[NO_MAIN_DOMAIN_KEY]).toContain(german[MAIN_DOMAIN_SETTING_KEY])
  })
})
