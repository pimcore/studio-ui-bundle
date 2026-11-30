/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { type ElementEditorType, type TypeRegistryInterface } from './type-registry'

/**
 * Returns the editor type registered for the given element type, or the fallback editor type if there is none
 * (e.g. a custom asset type defined in the project). TypeRegistry.get() reports an unregistered name as an error,
 * so the registration has to be checked first.
 */
export const resolveEditorType = (
  typeRegistry: TypeRegistryInterface,
  type: string,
  fallbackType: string
): ElementEditorType => {
  return typeRegistry.has(type) ? typeRegistry.get(type) : typeRegistry.get(fallbackType)
}
