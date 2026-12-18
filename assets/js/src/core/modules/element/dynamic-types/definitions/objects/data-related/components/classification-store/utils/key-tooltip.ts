/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

/**
 * The key layout tells the editor whether the tooltip the key definition carries is already written
 * in the requested language: the backend composes it from the key's title and its description, and
 * reports it translated only where a stored label row supplied every half of it.
 *
 * Typed here rather than taken off the generated client, which has not been regenerated for this
 * member yet. The next regeneration supersedes this declaration.
 */
export interface KeyTooltipProvenance {
  tooltipTranslated?: boolean
}

/**
 * Whether the key's tooltip is rendered as it stands. Anything but an explicit `true` - a key layout
 * from a backend that does not publish the member included - keeps the shared translations in play,
 * which is what the editor did before the member existed.
 */
export const isKeyTooltipTranslated = (key: object): boolean =>
  (key as KeyTooltipProvenance).tooltipTranslated === true
