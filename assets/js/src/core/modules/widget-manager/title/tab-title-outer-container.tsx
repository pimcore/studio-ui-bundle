/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { memo, useEffect, useState } from 'react'
import { useInjection } from '@Pimcore/app/depency-injection'
import { type WidgetRegistry } from '../services/widget-registry'
import { TabTitleContainer, type TabTitleContainerProps } from './tab-title-container'
import { serviceIds } from '@Pimcore/app/config/services/service-ids'
import { store } from '@Pimcore/app/store'

export interface TabTitleOuterContainerProps {
  node: TabTitleContainerProps['node']
}

const TabTitleOuterContainerInner = ({ node }: TabTitleOuterContainerProps): React.JSX.Element => {
  const componentName = node.getComponent()
  const widgetConfig = useInjection<WidgetRegistry>(serviceIds.widgetManager)

  const config = widgetConfig.getWidget(componentName!)

  // For widgets without a custom titleComponent, reactively check isModified
  // so the tab title shows the dirty indicator and close confirmation.
  const isModifiedFn = config?.titleComponent === undefined ? config?.isModified : undefined
  const [modified, setModified] = useState(false)

  useEffect(() => {
    if (isModifiedFn === undefined) {
      setModified(false)
      return
    }

    const checkModified = (): void => {
      setModified(isModifiedFn(node))
    }

    checkModified()
    const unsubscribe = store.subscribe(checkModified)
    // Periodic fallback for isModified implementations that read from
    // non-Redux state (e.g. module-level variables in external bundles).
    // Kept short so the close confirmation cannot be bypassed by clicking
    // close right after a change — the Popconfirm vs plain close button
    // decision is made at render time based on the modified prop.
    const intervalId = setInterval(checkModified, 300)

    return () => {
      unsubscribe()
      clearInterval(intervalId)
    }
  }, [isModifiedFn, node])

  if (config?.titleComponent !== undefined) {
    return <config.titleComponent node={ node } />
  }

  return (
    <TabTitleContainer
      modified={ modified }
      node={ node }
    />
  )
}

export const TabTitleOuterContainer = memo(TabTitleOuterContainerInner)
