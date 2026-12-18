/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import i18n, { FALLBACK_LANGUAGE } from './index'

jest.mock('../store', () => ({
  store: { getState: () => ({}), dispatch: jest.fn() }
}))

jest.mock('./store/missingTranslations.slice', () => ({
  addMissingTranslation: jest.fn()
}))

jest.mock('@sdk/utils', () => ({
  isNonEmptyString: (value: unknown) => typeof value === 'string' && value !== ''
}))

jest.mock('@Pimcore/modules/app/error-handler', () => ({
  __esModule: true,
  default: jest.fn(),
  GeneralError: jest.fn()
}))

describe('i18n', () => {
  it('does not HTML-escape interpolated values', () => {
    i18n.addResource(FALLBACK_LANGUAGE, 'translation', 'test.updated-fields', 'Updated: {{fields}}')

    expect(i18n.t('test.updated-fields', { fields: 'Size/Weight, Customer\'s <address>' }))
      .toBe('Updated: Size/Weight, Customer\'s <address>')
  })
})
