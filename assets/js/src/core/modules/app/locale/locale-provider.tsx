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
import { useTranslation } from 'react-i18next'
import { resolveComponentLocale } from './resolve-component-locale'

export interface LocaleProviderProps {
  children: React.ReactNode
}

/**
 * Passes the current Studio language on to antd, so its built-in texts
 * ("No data", "Select date", month and day names, …) follow the user language
 * instead of staying English.
 *
 * The language is read from i18next, which the app loader switches to the user
 * language: the built-in texts therefore always match the Studio translations.
 * The matching dayjs locale is switched by registerDayjsLocaleSync, in the
 * i18next language-change handler.
 */
export const LocaleProvider = ({ children }: LocaleProviderProps): React.JSX.Element => {
  const { i18n } = useTranslation()
  const antdLocale = useMemo(() => resolveComponentLocale(i18n.language).antd, [i18n.language])

  return (
    <ConfigProvider locale={ antdLocale }>
      {children}
    </ConfigProvider>
  )
}
