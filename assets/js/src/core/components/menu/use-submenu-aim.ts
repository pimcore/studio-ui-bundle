/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { type MenuProps } from 'antd'
import { isNil } from 'lodash'
import { type HTMLAttributes, type Key, type MouseEventHandler, useEffect, useRef, useState } from 'react'
import { isMovingTowardsSubmenu, type Point } from './submenu-aim'

interface SubmenuItem {
  key?: Key
  type?: string
  children?: Array<SubmenuItem | null>
}

interface Hover {
  trigger: HTMLElement
  point: Point
}

interface Aim extends Hover {
  popup: HTMLElement
  previous: Point
  closeKeys?: string[]
  open?: { key: string, trigger: HTMLElement }
}

type MenuAimProps = Pick<MenuProps, 'openKeys' | 'onOpenChange'> &
Pick<HTMLAttributes<HTMLElement>, 'onMouseOverCapture' | 'onMouseMoveCapture' | 'onKeyDownCapture' | 'onMouseDownCapture'>

type MenuAimOptions = MenuAimProps & Pick<MenuProps, 'defaultOpenKeys' | 'mode' | 'triggerSubMenuAction'>

// A stationary pointer can select the row it stopped on.
const pointerIdleMs = 250

const findTrigger = (target: EventTarget | null): HTMLElement | null =>
  target instanceof Element ? target.closest('[role="menuitem"][aria-controls]') : null

const contains = (element: HTMLElement, target: EventTarget | null): boolean =>
  target instanceof Node && element.contains(target)

const findSubmenuPath = (items: Array<SubmenuItem | null>, key: string): string[] | undefined => {
  for (const item of items) {
    if (isNil(item?.children)) continue

    const itemKey = item.type === 'group' || isNil(item.key) ? undefined : String(item.key)
    if (itemKey === key) return [key]

    const childPath = findSubmenuPath(item.children, key)
    if (!isNil(childPath)) return isNil(itemKey) ? childPath : [itemKey, ...childPath]
  }
}

export const useSubmenuAim = (
  items: Array<SubmenuItem | null>,
  props: MenuAimOptions = {},
  isVisible = true
): MenuAimProps => {
  const enabled = isNil(props.openKeys) && props.mode !== 'inline' && props.triggerSubMenuAction !== 'click'
  const [openKeys, setOpenKeys] = useState(props.defaultOpenKeys ?? [])
  const hover = useRef<Hover>()
  const aim = useRef<Aim>()
  const hoveredTrigger = useRef<HTMLElement | null>(null)
  const timeout = useRef<number>()
  const hasOpenSubmenus = openKeys.length > 0

  const applyOpenKeys = (keys: string[], openedKey?: string): void => {
    const path = isNil(openedKey) ? undefined : findSubmenuPath(items, openedKey)
    const nextKeys = isNil(path)
      ? keys
      : keys.filter(key => path.includes(key) || isNil(findSubmenuPath(items, key)))

    setOpenKeys(nextKeys)
    props.onOpenChange?.(nextKeys)
  }

  const resetAim = (): void => {
    window.clearTimeout(timeout.current)
    aim.current = undefined
    hover.current = undefined
  }

  const releaseAim = (): void => {
    const currentAim = aim.current
    resetAim()
    if (isNil(currentAim)) return

    const opening = currentAim.open
    if (!isNil(opening) && hoveredTrigger.current === opening.trigger && opening.trigger.isConnected) {
      applyOpenKeys([...openKeys, opening.key], opening.key)
    } else if (!isNil(currentAim.closeKeys)) {
      applyOpenKeys(currentAim.closeKeys)
    }
  }

  // The listeners stay in place while a submenu is open, including when its content is portaled.
  const releaseAimRef = useRef(releaseAim)
  releaseAimRef.current = releaseAim

  useEffect(() => {
    if (!enabled || !hasOpenSubmenus || !isVisible) return

    const trackPointer = ({ clientX: x, clientY: y, target }: MouseEvent): void => {
      hoveredTrigger.current = findTrigger(target)
      if (isNil(hover.current) || contains(hover.current.trigger, target)) {
        if (!isNil(aim.current)) resetAim()
        return
      }

      const { trigger, point } = hover.current
      const popupId = trigger.getAttribute('aria-controls')
      const popup = aim.current?.popup ?? (isNil(popupId) ? null : trigger.ownerDocument.getElementById(popupId))
      if (trigger.getAttribute('aria-expanded') !== 'true' || isNil(popup) || popup.getAttribute('role') !== 'menu' || contains(popup, target)) {
        resetAim()
        return
      }

      const previous = aim.current?.previous ?? point
      if (previous.x === x && previous.y === y) return

      const popupBounds = popup.getBoundingClientRect()
      if (popupBounds.width === 0 || popupBounds.height === 0 ||
          !isMovingTowardsSubmenu(point, previous, { x, y }, trigger.getBoundingClientRect(), popupBounds)) {
        releaseAimRef.current()
        return
      }

      aim.current = { ...hover.current, ...aim.current, popup, previous: { x, y } }
      window.clearTimeout(timeout.current)
      timeout.current = window.setTimeout(() => { releaseAimRef.current() }, pointerIdleMs)
    }

    window.addEventListener('mouseover', trackPointer, true)
    window.addEventListener('mousemove', trackPointer, true)
    return () => {
      window.removeEventListener('mouseover', trackPointer, true)
      window.removeEventListener('mousemove', trackPointer, true)
      resetAim()
    }
  }, [enabled, hasOpenSubmenus, isVisible])

  useEffect(() => {
    if (!isVisible) setOpenKeys([])
  }, [isVisible])

  const rememberHover: MouseEventHandler<HTMLElement> = ({ target, clientX, clientY }): void => {
    const trigger = findTrigger(target)
    hoveredTrigger.current = trigger
    if (isNil(aim.current) && !isNil(trigger)) {
      hover.current = { trigger, point: { x: clientX, y: clientY } }
    }
  }

  if (!enabled) return {}

  return {
    openKeys,
    onOpenChange: (keys) => {
      const openedKey = keys.find(key => !openKeys.includes(key))
      const currentAim = aim.current
      if (isNil(currentAim)) {
        applyOpenKeys(keys, openedKey)
      } else if (isNil(openedKey)) {
        currentAim.closeKeys = (currentAim.closeKeys ?? openKeys).filter(key => keys.includes(key))
      } else if (!isNil(hoveredTrigger.current)) {
        currentAim.open = { key: openedKey, trigger: hoveredTrigger.current }
      }
    },
    onMouseOverCapture: (event) => {
      rememberHover(event)
      props.onMouseOverCapture?.(event)
    },
    onMouseMoveCapture: (event) => {
      rememberHover(event)
      props.onMouseMoveCapture?.(event)
    },
    onKeyDownCapture: (event) => {
      resetAim()
      props.onKeyDownCapture?.(event)
    },
    onMouseDownCapture: (event) => {
      resetAim()
      props.onMouseDownCapture?.(event)
    }
  }
}
