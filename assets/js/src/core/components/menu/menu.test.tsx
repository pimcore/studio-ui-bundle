/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { isNil } from 'lodash'
import { Menu } from './menu'
import { TreeElement } from '@Pimcore/components/tree-element/tree-element'

jest.mock('@Pimcore/modules/ant-design/styles/create-styles', () => jest.requireActual('antd-style'))
jest.mock('@sdk/components', () => ({ Icon: () => null }))
jest.mock('@Pimcore/components/icon/icon', () => ({ Icon: () => null }))
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))

const advance = (ms: number): void => { act(() => { jest.advanceTimersByTime(ms) }) }

const move = (from: Element, to: Element, x: number, y: number): void => {
  if (from !== to) {
    fireEvent.mouseOut(from, { relatedTarget: to, clientX: x, clientY: y })
    fireEvent.mouseOver(to, { relatedTarget: from, clientX: x, clientY: y })
  }
  fireEvent.mouseMove(to, { clientX: x, clientY: y })
}

const getPopup = (trigger: HTMLElement): HTMLElement => {
  const popup = document.getElementById(trigger.getAttribute('aria-controls') ?? '')
  if (isNil(popup)) throw new Error('Expected submenu popup')

  return popup
}

const setBounds = (element: HTMLElement, x: number, y: number, width: number, height: number): void => {
  jest.spyOn(element, 'getBoundingClientRect').mockReturnValue({
    x, y, width, height, left: x, top: y, right: x + width, bottom: y + height, toJSON: () => ({})
  })
}

describe.each(['Menu', 'TreeElement'])('%s submenu aiming', (component) => {
  const onSelect = jest.fn()
  let first: HTMLElement
  let second: HTMLElement
  let popup: HTMLElement

  beforeEach(() => {
    jest.useFakeTimers()
    if (component === 'Menu') {
      render(<Menu items={ [
        { key: 'first', label: 'First', children: [{ key: 'select', label: 'Select', onClick: onSelect }] },
        { key: 'second', label: 'Second', children: [{ key: 'other', label: 'Other' }] }
      ] }
             />)
    } else {
      render(<TreeElement
        onActionsClick={ onSelect }
        treeData={ [{
          key: 'node',
          title: 'Node',
          actions: [
            { key: 'first', icon: 'folder', translationKey: 'First', actions: [{ key: 'select', icon: 'add', translationKey: 'Select' }] },
            { key: 'second', icon: 'folder', translationKey: 'Second', actions: [{ key: 'other', icon: 'add', translationKey: 'Other' }] }
          ]
        }] }
             />)
      fireEvent.contextMenu(screen.getByText('Node'))
      advance(300)
    }

    first = screen.getByRole('menuitem', { name: /^First\b/ })
    second = screen.getByRole('menuitem', { name: /^Second\b/ })
    setBounds(first, 20, 10, 100, 30)
    move(document.body, first, 40, 25)
    advance(300)
    expect(first).toHaveAttribute('aria-expanded', 'true')
    popup = getPopup(first)
    setBounds(popup, 124, 10, 100, 160)
  })

  afterEach(() => {
    jest.restoreAllMocks()
    jest.useRealTimers()
    onSelect.mockClear()
  })

  it('keeps the active submenu open through a slow diagonal crossing and lets the user select an item', () => {
    move(first, second, 55, 45)
    for (let x = 60; x <= 115; x += 5) {
      advance(45)
      move(second, second, x, 45 + x - 55)
      expect(first).toHaveAttribute('aria-expanded', 'true')
      expect(second).toHaveAttribute('aria-expanded', 'false')
    }

    const item = screen.getByRole('menuitem', { name: 'Select' })
    move(second, item, 130, 110)
    advance(300)
    expect(first).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(item)
    expect(onSelect).toHaveBeenCalledTimes(1)
  })

  it('switches to an adjacent submenu after a vertical movement with the default delay', () => {
    move(first, second, 40, 55)
    advance(99)
    expect(first).toHaveAttribute('aria-expanded', 'true')
    expect(second).toHaveAttribute('aria-expanded', 'false')

    advance(1)
    expect(first).toHaveAttribute('aria-expanded', 'false')
    expect(second).toHaveAttribute('aria-expanded', 'true')
  })

  it('lets the keyboard switch submenus while a pointer movement is protected', () => {
    move(first, second, 55, 45)
    advance(110)
    expect(first).toHaveAttribute('aria-expanded', 'true')

    act(() => { second.focus() })
    fireEvent.keyDown(second, { key: 'ArrowRight', keyCode: 39, which: 39 })
    expect(first).toHaveAttribute('aria-expanded', 'false')
    expect(second).toHaveAttribute('aria-expanded', 'true')
  })

  it('switches to the hovered submenu when the pointer stops during a diagonal movement', () => {
    move(first, second, 55, 45)
    advance(110)
    expect(first).toHaveAttribute('aria-expanded', 'true')
    expect(second).toHaveAttribute('aria-expanded', 'false')

    advance(150)
    expect(first).toHaveAttribute('aria-expanded', 'false')
    expect(second).toHaveAttribute('aria-expanded', 'true')
  })

  it('closes the active submenu after the pointer turns away and leaves the menu', () => {
    move(first, second, 55, 45)
    advance(110)
    expect(first).toHaveAttribute('aria-expanded', 'true')

    move(second, document.body, 40, 150)
    expect(first).toHaveAttribute('aria-expanded', 'false')
    expect(second).toHaveAttribute('aria-expanded', 'false')
  })
})
