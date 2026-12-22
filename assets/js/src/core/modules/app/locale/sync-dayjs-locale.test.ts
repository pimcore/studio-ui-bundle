/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import dayjs from 'dayjs'
import { createInstance } from 'i18next'
import { registerDayjsLocaleSync } from './sync-dayjs-locale'

describe('registerDayjsLocaleSync', () => {
  afterEach(() => {
    dayjs.locale('en')
  })

  it('applies the language of the init and every later change', async () => {
    const i18n = createInstance()
    registerDayjsLocaleSync(i18n)

    await i18n.init({ lng: 'fr', fallbackLng: 'en', resources: {} })
    expect(dayjs.locale()).toBe('fr')

    await i18n.changeLanguage('no')
    expect(dayjs.locale()).toBe('nb')

    await i18n.changeLanguage('ja')
    expect(dayjs.locale()).toBe('en')
  })

  it('applies a language that is already set', async () => {
    const i18n = createInstance()
    await i18n.init({ lng: 'de', fallbackLng: 'en', resources: {} })

    registerDayjsLocaleSync(i18n)

    expect(dayjs.locale()).toBe('de')
  })

  it('registers the handler only once per instance', async () => {
    const i18n = createInstance()
    const on = jest.spyOn(i18n, 'on')

    registerDayjsLocaleSync(i18n)
    registerDayjsLocaleSync(i18n)

    expect(on).toHaveBeenCalledTimes(1)
  })
})
