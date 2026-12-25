/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { type Config } from 'jest'

const config: Config = {
  testEnvironment: 'jsdom',
  transform: {
    '^.+\\.(t|j)sx?$': ['@swc/jest', {
      jsc: {
        parser: { syntax: 'typescript', tsx: true, decorators: true },
        transform: { react: { runtime: 'automatic' } }
      }
    }]
  },
  setupFilesAfterEnv: [
    '@testing-library/jest-dom',
    './js/test-utils/jest-setup.ts',
    './js/test-utils/global-mocks.ts'
  ],
  moduleNameMapper: {
    '^.+\\.inline\\.svg\\?react$': '<rootDir>/js/test-utils/mocks/svg-react-mock.tsx',
    '^.+\\.svg\\?react$': '<rootDir>/js/test-utils/mocks/svg-react-mock.tsx',
    '^.+\\.(css|less|scss|sass)$': '<rootDir>/js/test-utils/mocks/style-mock.ts',
    '^@Pimcore/(.*)$': '<rootDir>/js/src/core/$1',
    '^@sdk/(.*)$': '<rootDir>/js/src/sdk/$1',
    '^@test-utils/(.*)$': '<rootDir>/js/test-utils/$1'
  },
  // Without this, coverage only counts files that a test already imports, which reports
  // a far higher number than the codebase actually has covered.
  collectCoverageFrom: [
    'js/src/**/*.{ts,tsx}',
    '!js/src/**/*.gen.ts',
    '!js/src/**/*.{test,spec}.{ts,tsx}',
    '!js/src/**/*.stories.{ts,tsx}',
    '!js/src/**/*.d.ts',
    '!js/src/__storybook__/**'
  ],
  coverageReporters: ['text-summary', 'lcov'],
  // Ratchet: set just under the figures measured when the gate was introduced
  // (40.2 / 31.9 / 29.0 / 39.3 on 2026-12-14), so coverage can only go up.
  // Raise these as modules get covered.
  coverageThreshold: {
    global: {
      statements: 40,
      branches: 31,
      functions: 28,
      lines: 39
    }
  }
}

export default config
