/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { useMemo } from 'react'
import { isString } from 'lodash'
import { useSettings } from '@Pimcore/modules/app/settings/hooks/use-settings'

export interface ConfiguredLanguages {
  /** The languages the installation has enabled, in the order it reports them. */
  languages: string[]
  /** The installation's default language, or undefined where it names none. */
  defaultLanguage: string | undefined
}

/**
 * What the label editors offer. The label endpoints also accept a language the installation has
 * not enabled, so this is a suggestion list and never a closed set.
 */
export const useConfiguredLanguages = (): ConfiguredLanguages => {
  const settings = useSettings()

  return useMemo(() => {
    const reported: unknown = settings.validLanguages
    const languages = Array.isArray(reported) ? reported.filter(isString) : []
    const fallback: unknown = settings.defaultLanguage

    return {
      languages,
      defaultLanguage: isString(fallback) && fallback !== '' ? fallback : languages[0]
    }
  }, [settings])
}
