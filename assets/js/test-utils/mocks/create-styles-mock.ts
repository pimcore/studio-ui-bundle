/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

// Stands in for create-styles (antd-style's ESM build is not transformed by jest): each style key becomes a readable class.
// Registered globally for every suite (see global-mocks.ts); a per-file jest.mock of the same module overrides it.
export const cx = (...classNames: unknown[]): string => classNames.filter(Boolean).join(' ')

export const css = (): string => ''

export const keyframes = (): string => ''

export const createStyles = () => () => ({
  styles: new Proxy({}, { get: (_target, key) => `style-${String(key)}` }),
  cx,
  theme: {}
})
