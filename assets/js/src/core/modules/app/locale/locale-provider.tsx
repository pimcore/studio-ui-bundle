/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { useMemo } from 'react'
import { ConfigProvider } from 'antd'
import dayjs from 'dayjs'
import { useTranslation } from 'react-i18next'
import { resolveComponentLocale } from './resolve-component-locale'

export interface LocaleProviderProps {
  children: React.ReactNode
}

/**
 * Passes the current Studio language on to antd and dayjs, so their built-in
 * texts ("No data", "Select date", month and day names, …) follow the user
 * language instead of staying English.
 *
 * The language is read from i18next, which the app loader switches to the user
 * language: the built-in texts therefore always match the Studio translations.
 */
export const LocaleProvider = ({ children }: LocaleProviderProps): React.JSX.Element => {
  const { i18n } = useTranslation()
  const componentLocale = useMemo(() => resolveComponentLocale(i18n.language), [i18n.language])

  // Set during render (not in an effect) so that the children already format
  // their dates in the new language in this very render.
  if (dayjs.locale() !== componentLocale.dayjs) {
    dayjs.locale(componentLocale.dayjs)
  }

  return (
    <ConfigProvider locale={ componentLocale.antd }>
      {children}
    </ConfigProvider>
  )
}
