/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { isMovingTowardsSubmenu } from './submenu-aim'

describe('isMovingTowardsSubmenu', () => {
  const trigger = { left: 20, right: 120, top: 10, bottom: 40 }
  const rightPopup = { left: 124, right: 224, top: 10, bottom: 160 }
  const origin = { x: 45, y: 25 }

  it('accepts a diagonal movement towards a lower submenu item', () => {
    expect(isMovingTowardsSubmenu(origin, { x: 52, y: 35 }, { x: 60, y: 50 }, trigger, rightPopup)).toBe(true)
  })

  it('rejects vertical movement and a reversal within the triangle', () => {
    const previous = { x: 60, y: 50 }

    expect(isMovingTowardsSubmenu(origin, previous, { x: 60, y: 55 }, trigger, rightPopup)).toBe(false)
    expect(isMovingTowardsSubmenu(origin, previous, { x: 56, y: 45 }, trigger, rightPopup)).toBe(false)
  })

  it('rejects movement that would miss the submenu', () => {
    expect(isMovingTowardsSubmenu(origin, origin, { x: 60, y: 65 }, trigger, rightPopup)).toBe(false)
  })

  it('uses the right edge when the submenu opens to the left', () => {
    const popup = { left: -90, right: 16, top: 10, bottom: 160 }

    expect(isMovingTowardsSubmenu(origin, origin, { x: 35, y: 50 }, trigger, popup)).toBe(true)
  })

  it('uses the bottom edge when a horizontal menu opens upward', () => {
    const popup = { left: 20, right: 220, top: -100, bottom: 6 }

    expect(isMovingTowardsSubmenu(origin, origin, { x: 70, y: 19 }, trigger, popup)).toBe(true)
  })
})
