/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

// antd-style is untranspiled ESM — the wrappers only need class names from it
jest.mock('@Pimcore/components/input/input.styles', () => ({
  useStyles: () => ({ styles: { input: 'input', inherited: 'inherited' } })
}))
jest.mock('@Pimcore/components/textarea/textarea.styles', () => ({
  useStyles: () => ({ styles: { textarea: 'textarea', inherited: 'inherited' } })
}))
jest.mock('@Pimcore/components/input-number/input-number.styles', () => ({
  useStyles: () => ({ styles: { inputNumber: 'input-number', inherited: 'inherited' } })
}))
// the date picker is not part of what is tested here and pulls in the whole app (router, store)
jest.mock('@Pimcore/components/date-picker/date-picker', () => ({
  DatePicker: () => null
}))

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'en' }
  })
}))

// eslint-disable-next-line import/first
import React from 'react'
// eslint-disable-next-line import/first
import { render } from '@testing-library/react'
// eslint-disable-next-line import/first
import { CalculatedValue } from './calculated-value'

describe('CalculatedValue', () => {
  it.each(['input', 'textarea', 'numeric'])('renders the %s element type disabled', (elementType) => {
    const { container } = render(<CalculatedValue
      elementType={ elementType }
      value="1"
                                 />)

    const field = container.querySelector<HTMLInputElement | HTMLTextAreaElement>('input, textarea')

    expect(field).not.toBeNull()
    expect(field?.disabled).toBe(true)
  })
})
