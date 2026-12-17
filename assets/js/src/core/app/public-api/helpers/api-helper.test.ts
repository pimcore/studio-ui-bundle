/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { getPimcoreStudioApi, isPimcoreStudioApiAvailable, PimcoreStudioApiNotAvailableError } from './api-helper'

const originalParent = Object.getOwnPropertyDescriptor(window, 'parent')

const setParentWindow = (parent: unknown): void => {
  Object.defineProperty(window, 'parent', { configurable: true, get: () => parent })
}

const setThrowingParentWindow = (): void => {
  Object.defineProperty(window, 'parent', {
    configurable: true,
    get: () => { throw new Error('cross-origin') }
  })
}

describe('getPimcoreStudioApi', () => {
  let debugSpy: jest.SpyInstance

  beforeEach(() => {
    debugSpy = jest.spyOn(console, 'debug').mockImplementation(() => {})
  })

  afterEach(() => {
    if (originalParent !== undefined) {
      Object.defineProperty(window, 'parent', originalParent)
    }
    delete (window as unknown as Record<string, unknown>).PimcoreStudio
    debugSpy.mockRestore()
  })

  it('prefers the api of the parent window', () => {
    const parentApi = { element: {} }
    setParentWindow({ PimcoreStudio: parentApi })
    ;(window as unknown as Record<string, unknown>).PimcoreStudio = { element: { own: true } }

    expect(getPimcoreStudioApi()).toBe(parentApi)
  })

  it('falls back to the current window when the parent has no api', () => {
    const ownApi = { element: {} }
    setParentWindow({})
    ;(window as unknown as Record<string, unknown>).PimcoreStudio = ownApi

    expect(getPimcoreStudioApi()).toBe(ownApi)
  })

  it('falls back to the current window when the parent is cross-origin', () => {
    const ownApi = { element: {} }
    setThrowingParentWindow()
    ;(window as unknown as Record<string, unknown>).PimcoreStudio = ownApi

    expect(getPimcoreStudioApi()).toBe(ownApi)
    expect(debugSpy).toHaveBeenCalled()
  })

  it('reports a missing api with a dedicated error', () => {
    setParentWindow({})

    expect(() => getPimcoreStudioApi()).toThrow(PimcoreStudioApiNotAvailableError)
  })
})

describe('isPimcoreStudioApiAvailable', () => {
  afterEach(() => {
    if (originalParent !== undefined) {
      Object.defineProperty(window, 'parent', originalParent)
    }
    delete (window as unknown as Record<string, unknown>).PimcoreStudio
  })

  it('is true when any window exposes the api', () => {
    setParentWindow({ PimcoreStudio: { element: {} } })

    expect(isPimcoreStudioApiAvailable()).toBe(true)
  })

  it('is false when no window exposes the api', () => {
    setParentWindow({})

    expect(isPimcoreStudioApiAvailable()).toBe(false)
  })
})
