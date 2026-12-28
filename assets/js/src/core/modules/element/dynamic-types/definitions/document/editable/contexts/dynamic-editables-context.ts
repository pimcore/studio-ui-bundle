/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { createContext, useContext } from 'react'
import { type AbstractDocumentEditableDefinition } from '../dynamic-type-document-editable-abstract'

const noDynamicEditables: AbstractDocumentEditableDefinition[] = []

/**
 * Definitions of the editables which an areablock rendered after the initial page load,
 * e.g. the nested editables of a newly added brick. They are not part of window.editableDefinitions.
 */
export const DynamicEditablesContext = createContext<AbstractDocumentEditableDefinition[]>(noDynamicEditables)

export const useDynamicEditablesContext = (): AbstractDocumentEditableDefinition[] => useContext(DynamicEditablesContext)
