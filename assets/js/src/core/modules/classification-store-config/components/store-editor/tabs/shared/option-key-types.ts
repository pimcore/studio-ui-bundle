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
 * Which key types carry an option vocabulary at all.
 *
 * Its own module because it is a plain predicate: a screen that only asks "does this key have
 * options" must not pull the option-label endpoints in behind it.
 */

const OPTION_KEY_TYPES = new Set(['select', 'multiselect'])

export const holdsOptions = (keyType: string | null | undefined): boolean =>
  keyType !== null && keyType !== undefined && OPTION_KEY_TYPES.has(keyType)
