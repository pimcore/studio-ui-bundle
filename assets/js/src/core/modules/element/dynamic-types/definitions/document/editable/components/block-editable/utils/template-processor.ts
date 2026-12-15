/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { isNil } from 'lodash'
import { type AbstractDocumentEditableDefinition } from '../../../dynamic-type-document-editable-abstract'
import { EDITABLE_DEFAULT_FIELD_WIDTHS } from '@Pimcore/modules/document/editor/shared-tab-manager/tabs/edit/components/editables-renderer/render-editable'
import { type BlockManager } from './block-manager'

export interface ProcessTemplateParams {
  templateHtml: string
  blockManager: BlockManager
  nextKey: number
}

export interface ProcessedTemplate {
  html: string
  editableDefinitions: AbstractDocumentEditableDefinition[]
}

// Core renders the template of a new block item with the placeholder key 1000000, also as the value of
// _block.getCurrentIndex() and of the loop variable. Templates may build editable names from it, e.g.
// "details" ~ _block.getCurrentIndex(), which leaves the key without delimiters ("details1000000").
// Only whole numbers are replaced, so a longer number that merely contains the key stays untouched.
const PLACEHOLDER_KEY_REGEX = /(?<!\d)1000000(?!\d)/g

const replacePlaceholderKey = (value: string, nextKey: number): string =>
  value.replace(PLACEHOLDER_KEY_REGEX, String(nextKey))

// The attributes of the template html that carry editable names or ids. Their values are replaced as a whole
// so that the placeholder key in visible content (text, input values) is never touched.
const NAME_ATTRIBUTE_REGEX = /(\s(?:id|name|data-name|data-real-name|data-block-names)=")([^"]*)(")/g

const processHtmlTemplate = (
  templateHtml: string,
  blockManager: BlockManager,
  nextKey: number
): string => {
  const editableName = blockManager.getEditableName()
  const realName = blockManager.getRealEditableName()
  const fullName = editableName
  const escapedName = fullName.replace(/[:.]/g, '_')

  let processedHtml = templateHtml

  processedHtml = processedHtml.replace(
    new RegExp(`"([^"]+):1000000\\.${realName}("|:)`, 'g'),
    `"${fullName}$2`
  )
  processedHtml = processedHtml.replace(
    new RegExp(`"pimcore_editable_([^"]+)_1000000_${realName}_`, 'g'),
    `"pimcore_editable_${escapedName}_`
  )
  processedHtml = processedHtml.replace(/:1000000\./g, `:${nextKey}.`)
  processedHtml = processedHtml.replace(/_1000000_/g, `_${nextKey}_`)
  processedHtml = processedHtml.replace(/="1000000"/g, `="${nextKey}"`)
  processedHtml = processedHtml.replace(/, 1000000"/g, `, ${nextKey}"`)
  processedHtml = processedHtml.replace(
    NAME_ATTRIBUTE_REGEX,
    (_match, prefix: string, value: string, suffix: string) => `${prefix}${replacePlaceholderKey(value, nextKey)}${suffix}`
  )

  return processedHtml
}

// What is left after the replacement above: names that are computed from the key (e.g. "details" ~ (i + 1) or
// "details" ~ (i * 2)) and the key + 1 that cores before 2027.1.0 yield as the loop variable. The new item
// would save its content under a name that is not read after a reload.
const PLACEHOLDER_KEY_PATTERN = /100000[01]/

const warnAboutUnreplacedPlaceholders = (
  blockName: string,
  editableDefinitions: AbstractDocumentEditableDefinition[]
): void => {
  const affectedNames = editableDefinitions
    .map(definition => definition.name)
    .filter(name => PLACEHOLDER_KEY_PATTERN.test(name))

  if (affectedNames.length > 0) {
    console.warn(
      `Block "${blockName}": editable names built from the block index still contain the placeholder ` +
      `index (${affectedNames.join(', ')}). Content set in the new item will not be found after a reload. ` +
      'Use reload(true) on the block or do not build editable names from the block index.'
    )
  }
}

export const processBlockTemplate = (
  { templateHtml, blockManager, nextKey }: ProcessTemplateParams,
  templateEditables: any[]
): ProcessedTemplate => {
  const editableName = blockManager.getEditableName()
  const realName = (editableName.split(':').pop() ?? editableName).replace(/^\d+\./, '')
  const fullName = editableName
  const escapedName = fullName.replace(/[:.]/g, '_')

  const processedHtml = processHtmlTemplate(templateHtml, blockManager, nextKey)

  const editableDefinitions: AbstractDocumentEditableDefinition[] = []

  templateEditables.forEach(editableDef => {
    const newEditableDef = { ...editableDef }

    if (!isNil(newEditableDef.id) && newEditableDef.id !== '') {
      newEditableDef.id = newEditableDef.id.replace(
        new RegExp(`pimcore_editable_([^"]+)_1000000_${realName}_`, 'g'),
        `pimcore_editable_${escapedName}_`
      )
      newEditableDef.id = newEditableDef.id.replace(/_1000000_/g, `_${nextKey}_`)
      newEditableDef.id = replacePlaceholderKey(newEditableDef.id as string, nextKey)
    }

    if (!isNil(newEditableDef.name) && newEditableDef.name !== '') {
      newEditableDef.name = newEditableDef.name.replace(
        new RegExp(`^([^"]+):1000000\\.${realName}:`),
        `${fullName}:`
      )
      newEditableDef.name = newEditableDef.name.replace(/:1000000\./g, `:${nextKey}.`)
      newEditableDef.name = replacePlaceholderKey(newEditableDef.name as string, nextKey)
    }

    if (!isNil(newEditableDef.config?.blockStateStack) && newEditableDef.config.blockStateStack !== '') {
      try {
        const blockStateStack = JSON.parse(newEditableDef.config.blockStateStack as string)
        for (let i = 0; i < blockStateStack.length; i++) {
          if (!isNil(blockStateStack[i].indexes)) {
            for (let j = 0; j < blockStateStack[i].indexes.length; j++) {
              if (blockStateStack[i].indexes[j] === 1000000) {
                blockStateStack[i].indexes[j] = nextKey
              }
            }
          }
        }
        newEditableDef.config.blockStateStack = JSON.stringify(blockStateStack)
      } catch (e) {
        console.warn('Failed to parse blockStateStack:', e)
      }
    }

    const dynamicEditableDefinition: AbstractDocumentEditableDefinition = {
      id: newEditableDef.id,
      name: newEditableDef.name,
      realName: newEditableDef.name.split(':').pop() ?? newEditableDef.name,
      data: newEditableDef.data ?? null,
      config: newEditableDef.config ?? {},
      type: newEditableDef.type,
      inherited: false,
      inDialogBox: newEditableDef.inDialogBox ?? false,
      defaultFieldWidth: EDITABLE_DEFAULT_FIELD_WIDTHS
    }

    editableDefinitions.push(dynamicEditableDefinition)
  })

  warnAboutUnreplacedPlaceholders(editableName, editableDefinitions)

  return {
    html: processedHtml,
    editableDefinitions
  }
}

export const ensurePortalTargets = (
  newBlockEntry: HTMLElement,
  editableDefinitions: AbstractDocumentEditableDefinition[]
): void => {
  editableDefinitions.forEach(definition => {
    if (!isNil(definition.id) && definition.id !== '') {
      const targetElement = document.getElementById(definition.id)
      if (isNil(targetElement)) {
        const targetDiv = document.createElement('div')
        targetDiv.id = definition.id
        targetDiv.setAttribute('data-name', definition.name)
        targetDiv.setAttribute('data-type', definition.type)
        newBlockEntry.appendChild(targetDiv)
      }
    }
  })
}
