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
import dayjsDe from 'dayjs/locale/de'
import dayjsEn from 'dayjs/locale/en'
import dayjsEs from 'dayjs/locale/es'
import dayjsFr from 'dayjs/locale/fr'
import dayjsIt from 'dayjs/locale/it'
import dayjsNb from 'dayjs/locale/nb'
import dayjsNl from 'dayjs/locale/nl'
import dayjsPl from 'dayjs/locale/pl'
import dayjsSv from 'dayjs/locale/sv'

export interface ComponentLocale {
  /** Locale object for the antd ConfigProvider */
  antd: Locale
  /**
   * The matching dayjs locale. It is the locale object and not just its name:
   * a dayjs locale file registers itself on the dayjs copy it resolves, which
   * is not necessarily the (module federation shared) instance Studio uses.
   */
  dayjs: ILocale
}

const FALLBACK_COMPONENT_LOCALE: ComponentLocale = { antd: enUS, dayjs: dayjsEn }

const norwegian: ComponentLocale = { antd: nbNO, dayjs: dayjsNb }

/**
 * The languages Studio ships translations for, keyed by the language part of
 * the user language. Languages that are not listed fall back to English.
 */
const componentLocales: Record<string, ComponentLocale> = {
  de: { antd: deDE, dayjs: dayjsDe },
  en: FALLBACK_COMPONENT_LOCALE,
  es: { antd: esES, dayjs: dayjsEs },
  fr: { antd: frFR, dayjs: dayjsFr },
  it: { antd: itIT, dayjs: dayjsIt },
  nl: { antd: nlNL, dayjs: dayjsNl },
  no: norwegian,
  nb: norwegian,
  pl: { antd: plPL, dayjs: dayjsPl },
  sv: { antd: svSE, dayjs: dayjsSv }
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
