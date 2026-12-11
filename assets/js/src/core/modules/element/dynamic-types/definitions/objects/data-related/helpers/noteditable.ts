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
 * A field inside a container (block, field collection, object brick) is read-only when
 * the container is read-only or when the field itself is noteditable — the container
 * must not overwrite the child's own setting.
 */
export const combineNoteditable = (
  containerNoteditable: unknown,
  childNoteditable: unknown
): boolean => {
  return containerNoteditable === true || childNoteditable === true
}
