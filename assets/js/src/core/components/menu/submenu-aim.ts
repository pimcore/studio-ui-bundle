/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

export interface Point {
  x: number
  y: number
}

type Bounds = Pick<DOMRect, 'top' | 'right' | 'bottom' | 'left'>

export const isMovingTowardsSubmenu = (
  origin: Point,
  previous: Point,
  current: Point,
  trigger: Bounds,
  popup: Bounds
): boolean => {
  // Use the nearest edge of the positioned popup, including flipped placements.
  const rightGap = popup.left - trigger.right
  const leftGap = trigger.left - popup.right
  const bottomGap = popup.top - trigger.bottom
  const topGap = trigger.top - popup.bottom
  const isHorizontal = Math.max(rightGap, leftGap) >= Math.max(bottomGap, topGap)
  const isForward = isHorizontal ? rightGap >= leftGap : bottomGap >= topGap

  const along = ({ x, y }: Point): number => isHorizontal ? x : y
  const across = ({ x, y }: Point): number => isHorizontal ? y : x
  const edge = isHorizontal
    ? (isForward ? popup.left : popup.right)
    : (isForward ? popup.top : popup.bottom)
  const direction = isForward ? 1 : -1
  const distance = (edge - along(origin)) * direction
  const progress = (along(current) - along(origin)) * direction

  if (distance <= 0 || progress > distance || (along(current) - along(previous)) * direction <= 0) {
    return false
  }

  const ratio = progress / distance
  const near = isHorizontal ? popup.top : popup.left
  const far = isHorizontal ? popup.bottom : popup.right
  const offset = across(current) - across(origin)

  return offset >= (near - across(origin)) * ratio && offset <= (far - across(origin)) * ratio
}
