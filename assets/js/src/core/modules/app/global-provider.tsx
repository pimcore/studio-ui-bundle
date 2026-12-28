/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { ContainerProvider } from '@Pimcore/app/depency-injection'
import { store } from '@Pimcore/app/store'
import { ThemeProvider } from '@Pimcore/modules/app/theme/theme-provider'
import { LocaleProvider } from '@Pimcore/modules/app/locale/locale-provider'
import React from 'react'
import { MotionConfig } from 'framer-motion'
import { MotionGlobalStyles } from '@Pimcore/styles/motion.styles'
import { Provider } from 'react-redux'
import { ElementSelectorProvider } from '../element/element-selector/provider/element-selector/element-selector-provider'

export interface GlobalProviderProps {
  children: React.ReactNode
  themeId?: string
}

export const GlobalProvider = ({ children, themeId }: GlobalProviderProps): React.JSX.Element => {
  return (
    <ContainerProvider>
      <Provider store={ store }>
        <ThemeProvider id={ themeId }>
          <LocaleProvider>
            {/* shared by all application roots, including the document editor iframe */}
            <MotionGlobalStyles />

            {/* with a reduced motion preference, framer-motion skips transform and layout animations */}
            <MotionConfig reducedMotion='user'>
              <ElementSelectorProvider>
                {children}
              </ElementSelectorProvider>
            </MotionConfig>
          </LocaleProvider>
        </ThemeProvider>
      </Provider>
    </ContainerProvider>
  )
}
