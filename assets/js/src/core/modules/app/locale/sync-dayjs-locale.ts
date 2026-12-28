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
import { type i18n as I18n } from 'i18next'
import { resolveComponentLocale } from './resolve-component-locale'

const syncedInstances = new WeakSet<I18n>()

const setDayjsLocale = (language?: string | null): void => {
  const { dayjs: dayjsLocale } = resolveComponentLocale(language)

  if (dayjs.locale() !== dayjsLocale.name) {
    // Passing the locale object registers it on this dayjs instance and selects it
    dayjs.locale(dayjsLocale)
  }
}

/**
 * Keeps the global dayjs locale in step with the i18next language.
 *
 * dayjs keeps its locale in a process-wide singleton, so it is switched here,
 * in the language-change handler, and never while React renders: the handler
 * runs before the components re-render for the new language, and an abandoned
 * render cannot leave a locale behind.
 *
 * Register it before the language is set (i18next reports the initial language
 * through the same event); a language that is already set is applied at once.
 */
export const registerDayjsLocaleSync = (i18n: I18n): void => {
  if (syncedInstances.has(i18n)) {
    return
  }

  syncedInstances.add(i18n)
  i18n.on('languageChanged', setDayjsLocale)
  setDayjsLocale(i18n.language)
}
