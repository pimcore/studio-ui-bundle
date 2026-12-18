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
import {
  collectFieldTitles,
  translateValidationErrorMessage,
  withTranslatedValidationMessage
} from './validation-error-message'

// resolves the two used keys the way the German locale does
const t = ((key: string, params?: { field?: string }): string => {
  if (key === 'validation.mandatory') {
    return `${params?.field ?? ''} ist ein Pflichtfeld`
  }

  if (key === 'save-failed') {
    return 'Speichern fehlgeschlagen'
  }

  return key
}) as TFunction

const layout = {
  name: 'pimcore_root',
  title: null,
  children: [
    {
      name: 'Layout',
      title: 'Layout',
      children: [
        { name: 'management', title: 'Bewirtschaftung', children: [] },
        { name: 'other', title: 'Sonstiges' }
      ]
    }
  ]
}

describe('collectFieldTitles', () => {
  it('collects the titles of nested fields by their technical name', () => {
    const titles = collectFieldTitles(layout)

    expect(titles.get('management')).toBe('Bewirtschaftung')
    expect(titles.get('other')).toBe('Sonstiges')
    expect(titles.has('pimcore_root')).toBe(false)
  })
})

describe('translateValidationErrorMessage', () => {
  const titles = collectFieldTitles(layout)

  it('rephrases an empty mandatory field with the display title in the language of the user', () => {
    expect(translateValidationErrorMessage('Validation failed: Empty mandatory field [ management ]', titles, t))
      .toBe('Speichern fehlgeschlagen: Bewirtschaftung ist ein Pflichtfeld')
  })

  it('translates every mandatory field of an aggregated message', () => {
    expect(translateValidationErrorMessage(
      'Validation failed: Empty mandatory field [ management ] / Empty mandatory field [ other ]',
      titles,
      t
    )).toBe('Speichern fehlgeschlagen: Bewirtschaftung ist ein Pflichtfeld / Sonstiges ist ein Pflichtfeld')
  })

  it('drops the technical fieldname context of localized fields', () => {
    expect(translateValidationErrorMessage(
      'Validation failed: Empty mandatory field [ management ] fieldname=localizedfields',
      titles,
      t
    )).toBe('Speichern fehlgeschlagen: Bewirtschaftung ist ein Pflichtfeld')
  })

  it('falls back to the technical name when the field is not part of the layout', () => {
    expect(translateValidationErrorMessage('Validation failed: Empty mandatory field [ unknownField ]', titles, t))
      .toBe('Speichern fehlgeschlagen: unknownField ist ein Pflichtfeld')
  })

  it('leaves a message without a known pattern untouched', () => {
    expect(translateValidationErrorMessage('Validation failed: invalid slider data', titles, t)).toBeUndefined()
  })
})

describe('withTranslatedValidationMessage', () => {
  const validationError = {
    status: 422,
    data: {
      errorKey: 'error_element_validation_failed',
      message: 'Validation failed: Empty mandatory field [ management ]'
    }
  }

  it('translates the message of a field validation error', () => {
    const result = withTranslatedValidationMessage(validationError, layout, t)

    expect(result.data.message).toBe('Speichern fehlgeschlagen: Bewirtschaftung ist ein Pflichtfeld')
    expect(result.data.errorKey).toBe('error_element_validation_failed')
    expect(result.status).toBe(422)
  })

  it('keeps other errors as they are', () => {
    const otherError = { status: 500, data: { errorKey: 'error_generic', message: 'Something else' } }

    expect(withTranslatedValidationMessage(otherError, layout, t)).toBe(otherError)
  })

  it('keeps a validation error with an unknown message as it is', () => {
    const unknownMessage = {
      status: 422,
      data: { errorKey: 'error_element_validation_failed', message: 'Validation failed: invalid slider data' }
    }

    expect(withTranslatedValidationMessage(unknownMessage, layout, t)).toBe(unknownMessage)
  })
})
