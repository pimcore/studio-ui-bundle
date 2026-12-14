/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { type TFunction } from 'i18next'
import { isObject, isString } from 'lodash'
import { ErrorKeyTypes } from '@Pimcore/modules/app/error-handler/constants/errorTypes'
import { isNonEmptyString } from '@Pimcore/utils/type-utils'

/** @see \Pimcore\Model\DataObject\ClassDefinition\Data::checkValidity() — built from the technical field name */
const EMPTY_MANDATORY_FIELD_PATTERN = /Empty mandatory field \[ (.+?) \](?: fieldname=\S+)?/g

/** @see \Pimcore\Model\DataObject\Concrete::save() — prepended to the aggregated validation messages */
const VALIDATION_FAILED_PREFIX = 'Validation failed: '

/**
 * Collects the display titles of all data fields of a layout tree, keyed by the technical field name.
 */
export const collectFieldTitles = (layout: unknown, titles: Map<string, string> = new Map()): Map<string, string> => {
  if (!isObject(layout)) {
    return titles
  }

  const node = layout as { name?: unknown, title?: unknown, children?: unknown }

  if (isNonEmptyString(node.name) && isNonEmptyString(node.title) && !titles.has(node.name)) {
    titles.set(node.name, node.title)
  }

  if (Array.isArray(node.children)) {
    node.children.forEach((child) => collectFieldTitles(child, titles))
  }

  return titles
}

/**
 * Rewrites the known server-side validation messages into a translated message that names the
 * fields by their display title, e.g. `Validation failed: Empty mandatory field [ management ]`
 * becomes `Speichern fehlgeschlagen: Pflichtfeld „Bewirtschaftung“ ist leer.` for a German user.
 *
 * Returns undefined when the message contains none of the known patterns — it is then shown as it is.
 */
export const translateValidationErrorMessage = (
  message: string,
  fieldTitles: Map<string, string>,
  t: TFunction
): string | undefined => {
  let matched = false

  let translated = message.replace(EMPTY_MANDATORY_FIELD_PATTERN, (_, fieldName: string) => {
    matched = true

    return t('validation.mandatory', { field: fieldTitles.get(fieldName) ?? fieldName })
  })

  if (!matched) {
    return undefined
  }

  if (translated.startsWith(VALIDATION_FAILED_PREFIX)) {
    translated = `${t('save-failed')}: ${translated.slice(VALIDATION_FAILED_PREFIX.length)}`
  }

  return translated
}

/**
 * Returns the save error with its validation message translated for the editor — or the error
 * unchanged when it is no field validation error or carries no known message pattern.
 */
export const withTranslatedValidationMessage = <T,>(error: T, layout: unknown, t: TFunction): T => {
  if (!isObject(error) || !('data' in error) || !isObject(error.data)) {
    return error
  }

  const data = error.data as { errorKey?: unknown, message?: unknown }

  if (data.errorKey !== ErrorKeyTypes.ELEMENT_VALIDATION_FAILED || !isString(data.message)) {
    return error
  }

  const translated = translateValidationErrorMessage(data.message, collectFieldTitles(layout), t)

  if (translated === undefined) {
    return error
  }

  return { ...error, data: { ...data, message: translated } }
}
