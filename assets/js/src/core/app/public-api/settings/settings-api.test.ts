/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { SettingsApi } from './settings-api'
import { type store } from '@Pimcore/app/store'

const mockGetSettings = jest.fn()
jest.mock('@Pimcore/modules/app/settings/settings-slice', () => ({
  getSettings: (state: unknown) => mockGetSettings(state)
}))

const fakeStore = { getState: () => ({ marker: 'state' }) } as unknown as typeof store

describe('SettingsApi', () => {
  let warnSpy: jest.SpyInstance
  let errorSpy: jest.SpyInstance

  beforeEach(() => {
    jest.clearAllMocks()
    warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
    errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    warnSpy.mockRestore()
    errorSpy.mockRestore()
  })

  it('warns and serves nothing before it is initialized', () => {
    const api = new SettingsApi()

    expect(api.getSettings()).toBeNull()
    expect(api.areSettingsAvailable()).toBe(false)
    expect(warnSpy).toHaveBeenCalledWith('Settings API not initialized - Redux store not available')
    expect(mockGetSettings).not.toHaveBeenCalled()
  })

  it('serves the settings from the store once initialized', () => {
    const settings = { main_domain: 'example.com' }
    mockGetSettings.mockReturnValue(settings)
    const api = new SettingsApi()

    api.initialize(fakeStore)

    expect(api.getSettings()).toBe(settings)
    expect(api.areSettingsAvailable()).toBe(true)
    expect(mockGetSettings).toHaveBeenCalledWith({ marker: 'state' })
  })

  it('reports settings as unavailable while the store has none', () => {
    mockGetSettings.mockReturnValue(null)
    const api = new SettingsApi()

    api.initialize(fakeStore)

    expect(api.areSettingsAvailable()).toBe(false)
  })

  it('logs and serves nothing when reading the store fails', () => {
    mockGetSettings.mockImplementation(() => { throw new Error('selector broke') })
    const api = new SettingsApi()

    api.initialize(fakeStore)

    expect(api.getSettings()).toBeNull()
    expect(errorSpy).toHaveBeenCalledWith('Failed to get settings from store:', expect.any(Error))
  })
})
