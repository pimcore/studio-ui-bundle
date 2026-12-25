/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React from 'react'

/**
 * Default mocks registered for every test suite (wired in jest.config.ts via setupFilesAfterEnv).
 *
 * These replace the two mocks that virtually every suite used to declare by hand. A suite that
 * needs different behavior simply registers its own `jest.mock(...)` for the same module — a
 * per-file factory always wins over these defaults — or restores the real module with
 * `jest.unmock(...)`.
 *
 * See js/test-utils/README.md for the full "how to write a Studio UI test" guide.
 */

// i18n: `t` echoes the translation key, which is what nearly every assertion wants to see.
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'en', exists: () => false }
  }),
  Trans: ({ i18nKey, children }: { i18nKey?: string, children?: React.ReactNode }) =>
    React.createElement(React.Fragment, null, children ?? i18nKey),
  initReactI18next: { type: '3rdParty', init: () => {} }
}))

// Styling: the real module pulls antd-style's untranspiled ESM build, which jest cannot parse.
// The mock keeps the authoring surface and turns every style key into a readable class name.
jest.mock('@Pimcore/modules/ant-design/styles/create-styles', () =>
  jest.requireActual('@test-utils/mocks/create-styles-mock')
)
