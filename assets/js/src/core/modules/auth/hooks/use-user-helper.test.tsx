/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

const mockDispatch = jest.fn()
const mockSuccess = jest.fn()
const mockError = jest.fn()

jest.mock('@sdk/app', () => ({
  useAppDispatch: () => mockDispatch
}))

jest.mock('@Pimcore/modules/auth/user/user-api-slice-enhanced', () => ({
  api: {
    endpoints: {
      userUpdateProfile: { initiate: (arg: object) => ({ endpoint: 'profile', arg }) },
      userUpdatePasswordById: { initiate: (arg: object) => ({ endpoint: 'password', arg }) }
    }
  }
}))

jest.mock('@Pimcore/modules/auth/user/user-slice', () => ({
  userProfileUpdated: (payload: object) => ({ endpoint: 'updated', payload }),
  userProfileImageUpdated: jest.fn()
}))

jest.mock('@Pimcore/components/message/useMessage', () => ({
  useMessage: () => ({ success: mockSuccess, error: mockError })
}))

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key })
}))

// eslint-disable-next-line import/first
import { renderHook } from '@testing-library/react'
// eslint-disable-next-line import/first
import { useUserHelper } from './use-user-helper'

const user = (modifiedCells: Record<string, string>): object => ({
  id: 7, email: 'old@example.com', keyBindings: [], modifiedCells
})

const sent = (endpoint: string): any => mockDispatch.mock.calls.map(([action]) => action).find((action) => action.endpoint === endpoint)

const save = async (modifiedCells: Record<string, string>): Promise<void> => {
  const { result } = renderHook(() => useUserHelper())
  await result.current.updateUserProfile(user(modifiedCells))
}

describe('useUserHelper: saving the own profile', () => {
  let profileResult: object

  beforeEach(() => {
    jest.clearAllMocks()
    profileResult = { data: { email: 'new@example.com' } }
    mockDispatch.mockImplementation(async (action) => await Promise.resolve(action.endpoint === 'profile' ? profileResult : {}))
  })

  it('sends the current password entered for a new email', async () => {
    await save({ email: 'new@example.com', emailPassword: 'current-password' })

    expect(sent('profile').arg.updateUserProfile).toMatchObject({ email: 'new@example.com', oldPassword: 'current-password' })
    expect(sent('password')).toBeUndefined()
  })

  it.each([[{ firstname: 'Pme' }], [{ firstname: 'Pme', emailPassword: '' }]])('sends no password without an entry: %o', async (cells) => {
    await save(cells)

    expect(sent('profile').arg.updateUserProfile.oldPassword).toBeUndefined()
  })

  it('sends no password once the new email was reverted', async () => {
    await save({ email: 'old@example.com', emailPassword: 'current-password' })

    expect(sent('profile').arg.updateUserProfile.oldPassword).toBeUndefined()
  })

  it('shows a refused save and changes nothing else', async () => {
    profileResult = { error: { data: { message: 'Current password is incorrect' } } }

    await save({ email: 'new@example.com', emailPassword: 'wrong', password: 'a-new-password-1', passwordConfirmation: 'a-new-password-1' })

    expect(mockError).toHaveBeenCalledWith('Current password is incorrect')
    expect(mockSuccess).not.toHaveBeenCalled()
    expect(sent('password')).toBeUndefined()
    expect(sent('updated')).toBeUndefined()
  })

  it('changes the password after a saved profile', async () => {
    await save({ password: 'a-new-password-1', passwordConfirmation: 'a-new-password-1', oldPassword: 'current-password' })

    expect(sent('password').arg.body.oldPassword).toBe('current-password')
    expect(sent('updated')).toBeDefined()
  })
})
