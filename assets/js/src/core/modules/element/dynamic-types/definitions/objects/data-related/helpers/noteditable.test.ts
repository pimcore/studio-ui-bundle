/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { combineNoteditable } from './noteditable'

describe('combineNoteditable', () => {
  it('keeps the child noteditable when the container is editable', () => {
    expect(combineNoteditable(false, true)).toBe(true)
    expect(combineNoteditable(undefined, true)).toBe(true)
    expect(combineNoteditable(null, true)).toBe(true)
  })

  it('makes every child read-only when the container is noteditable', () => {
    expect(combineNoteditable(true, false)).toBe(true)
    expect(combineNoteditable(true, undefined)).toBe(true)
    expect(combineNoteditable(true, true)).toBe(true)
  })

  it('is editable when neither the container nor the child is noteditable', () => {
    expect(combineNoteditable(false, false)).toBe(false)
    expect(combineNoteditable(undefined, undefined)).toBe(false)
    expect(combineNoteditable(null, null)).toBe(false)
    expect(combineNoteditable(false, undefined)).toBe(false)
  })
})
