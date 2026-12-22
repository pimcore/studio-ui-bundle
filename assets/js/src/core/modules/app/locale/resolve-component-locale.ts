/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { type Locale } from 'antd/es/locale'
import deDE from 'antd/locale/de_DE'
import enUS from 'antd/locale/en_US'
import esES from 'antd/locale/es_ES'
import frFR from 'antd/locale/fr_FR'
import itIT from 'antd/locale/it_IT'
import nbNO from 'antd/locale/nb_NO'
import nlNL from 'antd/locale/nl_NL'
import plPL from 'antd/locale/pl_PL'
import svSE from 'antd/locale/sv_SE'
// dayjs only knows the locales that were imported; "en" is built in.
import 'dayjs/locale/de'
import 'dayjs/locale/es'
import 'dayjs/locale/fr'
import 'dayjs/locale/it'
import 'dayjs/locale/nb'
import 'dayjs/locale/nl'
import 'dayjs/locale/pl'
import 'dayjs/locale/sv'

export interface ComponentLocale {
  /** Locale object for the antd ConfigProvider */
  antd: Locale
  /** Name of the matching (already imported) dayjs locale */
  dayjs: string
}

const FALLBACK_COMPONENT_LOCALE: ComponentLocale = { antd: enUS, dayjs: 'en' }

const norwegian: ComponentLocale = { antd: nbNO, dayjs: 'nb' }

/**
 * The languages Studio ships translations for, keyed by the language part of
 * the user language. Languages that are not listed fall back to English.
 */
const componentLocales: Record<string, ComponentLocale> = {
  de: { antd: deDE, dayjs: 'de' },
  en: FALLBACK_COMPONENT_LOCALE,
  es: { antd: esES, dayjs: 'es' },
  fr: { antd: frFR, dayjs: 'fr' },
  it: { antd: itIT, dayjs: 'it' },
  nl: { antd: nlNL, dayjs: 'nl' },
  no: norwegian,
  nb: norwegian,
  pl: { antd: plPL, dayjs: 'pl' },
  sv: { antd: svSE, dayjs: 'sv' }
}

/**
 * Maps a Studio user language ("fr", "de_AT", "pt-BR", …) to the locale of the
 * built-in texts of antd and dayjs. Only the language part is considered, so a
 * regional variant gets the texts of its language.
 */
export const resolveComponentLocale = (language?: string | null): ComponentLocale => {
  const languagePart = (language ?? '').trim().toLowerCase().split(/[-_]/)[0]

  return componentLocales[languagePart] ?? FALLBACK_COMPONENT_LOCALE
}
