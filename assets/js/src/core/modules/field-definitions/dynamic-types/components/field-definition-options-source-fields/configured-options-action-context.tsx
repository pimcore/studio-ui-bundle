/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { createContext, useContext } from 'react'

/**
 * What an area may render directly under the configured options grid, above the default value.
 *
 * A render slot rather than a named action: whoever fills it belongs to the area that owns it, so
 * the shared options panel - which class definitions and custom layouts render too - needs to know
 * neither what the control does nor what it is called, and acquires no import into another module.
 *
 * It is a context and not a prop because there is no prop path to the panel: the key definition
 * dialog reaches it through the dynamic-type registry and the layout form, which build the field's
 * settings from the type alone.
 */
export type ConfiguredOptionsAction = () => React.ReactNode

export const ConfiguredOptionsActionContext = createContext<ConfiguredOptionsAction | undefined>(undefined)

export interface ConfiguredOptionsActionProviderProps {
  render: ConfiguredOptionsAction
  children: React.ReactNode
}

export const ConfiguredOptionsActionProvider = (
  { render, children }: ConfiguredOptionsActionProviderProps
): React.JSX.Element => (
  <ConfiguredOptionsActionContext.Provider value={ render }>
    {children}
  </ConfiguredOptionsActionContext.Provider>
)

export const useConfiguredOptionsAction = (): ConfiguredOptionsAction | undefined =>
  useContext(ConfiguredOptionsActionContext)
