/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { isUndefined } from 'lodash'
import { renderHook } from '@testing-library/react'
import { useUserManagementHelper } from './use-user-management-helper'

const mockDispatch = jest.fn()
const mockMessageError = jest.fn()
const mockMessageSuccess = jest.fn()

jest.mock('@sdk/app', () => ({
  useAppDispatch: () => mockDispatch,
  useAppSelector: () => undefined
}))

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key })
}))

jest.mock('@Pimcore/modules/user/user-api-slice-enhanced', () => ({
  api: {
    endpoints: {
      userGetById: { initiate: (arg: unknown) => ({ endpoint: 'userGetById', arg }) },
      userCloneById: { initiate: (arg: unknown) => ({ endpoint: 'userCloneById', arg }) },
      userUpdateById: { initiate: (arg: unknown) => ({ endpoint: 'userUpdateById', arg }) },
      userUpdatePasswordById: { initiate: (arg: unknown) => ({ endpoint: 'userUpdatePasswordById', arg }) }
    }
  }
}))

jest.mock('@Pimcore/modules/user/user-management-slice', () => ({
  userOpened: (payload: unknown) => ({ type: 'user/userOpened', payload }),
  userClosed: jest.fn(),
  changeUser: jest.fn(),
  userAvailablePermissionsFetched: jest.fn(),
  userUpdated: (payload: unknown) => ({ type: 'user/userUpdated', payload })
}))

jest.mock('@Pimcore/modules/user/hooks/use-user-management-trackable-changes', () => ({}))

jest.mock('@Pimcore/modules/app/error-handler', () => ({
  __esModule: true,
  default: jest.fn(),
  ApiError: class ApiError extends Error {}
}))

jest.mock('@Pimcore/modules/auth/hooks/use-user', () => ({
  useUser: () => ({ id: 1, isAdmin: true })
}))

jest.mock('@Pimcore/modules/auth/user/user-slice', () => ({
  setUser: (payload: unknown) => ({ type: 'auth/setUser', payload })
}))

jest.mock('@Pimcore/modules/perspectives/hooks/use-perspectives', () => ({
  usePerspectives: () => ({ refreshPerspectives: jest.fn() })
}))

jest.mock('@Pimcore/components/message/useMessage', () => ({
  useMessage: () => ({ error: mockMessageError, success: mockMessageSuccess })
}))

type ApiResult = Record<string, unknown>

const setupDispatch = (results: Record<string, ApiResult>): void => {
  mockDispatch.mockImplementation((action: { endpoint?: string }): unknown => {
    if (!isUndefined(action.endpoint)) {
      return Promise.resolve(results[action.endpoint])
    }
    return action
  })
}

const dispatchedEndpoints = (): unknown[] =>
  mockDispatch.mock.calls
    .map(([action]) => action?.endpoint)
    .filter((endpoint) => !isUndefined(endpoint))

const requestOf = (endpoint: string): any =>
  mockDispatch.mock.calls.map(([action]) => action).find((action) => action?.endpoint === endpoint)?.arg

const dispatchedUserUpdated = (): unknown[] =>
  mockDispatch.mock.calls
    .map(([action]) => action)
    .filter((action) => action?.type === 'user/userUpdated')

const user = { id: 42, name: 'editor', perspectives: [] } as any

describe('useUserManagementHelper.updateUserById', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('does not upsert an entity without id when the user update fails', async () => {
    const error = { status: 422, data: { message: 'Validation failed' } }
    setupDispatch({ userUpdateById: { error } })

    const { result } = renderHook(() => useUserManagementHelper())
    await result.current.updateUserById({ id: 42, user })

    expect(dispatchedUserUpdated()).toEqual([])
    expect(mockMessageError).toHaveBeenCalledWith('Validation failed')
    expect(mockMessageSuccess).not.toHaveBeenCalled()
  })

  it('does not change the password when the user update fails', async () => {
    const error = { status: 422, data: { message: 'Validation failed' } }
    setupDispatch({ userUpdateById: { error }, userUpdatePasswordById: { data: null } })

    const { result } = renderHook(() => useUserManagementHelper())
    await result.current.updateUserById({ id: 42, user: { ...user, password: 'secret-password' } })

    expect(dispatchedEndpoints()).not.toContain('userUpdatePasswordById')
    expect(dispatchedUserUpdated()).toEqual([])
    expect(mockMessageError).toHaveBeenCalledWith('Validation failed')
    expect(mockMessageSuccess).not.toHaveBeenCalled()
  })

  it('does not send the welcome screen target, so the choice from the user\'s profile stays', async () => {
    setupDispatch({ userUpdateById: { data: user } })

    const { result } = renderHook(() => useUserManagementHelper())
    await result.current.updateUserById({ id: 42, user: { ...user, welcomeScreenTarget: 'studio-dashboards:019c7555_49f6_712b_af5f_bd0c22b3d1f7' } })

    const [[update]] = mockDispatch.mock.calls.filter(([action]) => action?.endpoint === 'userUpdateById')
    expect(update.arg.updateUser.welcomeScreenTarget).toBeUndefined()
  })

  it('applies the saved user data on success', async () => {
    setupDispatch({ userUpdateById: { data: { ...user, name: 'saved' } } })

    const { result } = renderHook(() => useUserManagementHelper())
    await result.current.updateUserById({ id: 42, user })

    expect(dispatchedUserUpdated()).toEqual([
      { type: 'user/userUpdated', payload: { ...user, name: 'saved', modified: false, changes: {}, modifiedCells: {} } }
    ])
    expect(mockMessageSuccess).toHaveBeenCalledWith('user-management.save-user.success')
  })

  it('still applies the saved user data when only the password update fails', async () => {
    const passwordError = { status: 422, data: { message: 'Password too short' } }
    setupDispatch({ userUpdateById: { data: { ...user, name: 'saved' } }, userUpdatePasswordById: { error: passwordError } })

    const { result } = renderHook(() => useUserManagementHelper())
    await result.current.updateUserById({ id: 42, user: { ...user, password: 'x' } })

    expect(dispatchedUserUpdated()).toHaveLength(1)
    expect(mockMessageError).toHaveBeenCalledWith('Password too short')
  })

  it('sends the current password with the user and the password change', async () => {
    setupDispatch({ userUpdateById: { data: user }, userUpdatePasswordById: { data: null } })

    const { result } = renderHook(() => useUserManagementHelper())
    await result.current.updateUserById({ id: 1, user: { ...user, password: 'new-password-1', currentPassword: 'current' } })

    expect(requestOf('userUpdateById').updateUser).toMatchObject({ oldPassword: 'current' })
    expect(requestOf('userUpdateById').updateUser).not.toHaveProperty('currentPassword')
    expect(requestOf('userUpdatePasswordById').body).toMatchObject({ oldPassword: 'current' })
  })

  it('sends no current password when none was entered', async () => {
    setupDispatch({ userUpdateById: { data: user } })

    const { result } = renderHook(() => useUserManagementHelper())
    await result.current.updateUserById({ id: 1, user: { ...user, currentPassword: '' } })

    expect(requestOf('userUpdateById').updateUser.oldPassword).toBeUndefined()
  })

  it('sends no current password once the new email was reverted', async () => {
    setupDispatch({ userUpdateById: { data: user } })
    const draft = { ...user, id: 1, email: 'old@example.com', storedEmail: 'old@example.com', currentPassword: 'current' }

    const { result } = renderHook(() => useUserManagementHelper())
    await result.current.updateUserById({ id: 1, user: draft })

    expect(requestOf('userUpdateById').updateUser.oldPassword).toBeUndefined()
    expect(requestOf('userUpdateById').updateUser).not.toHaveProperty('storedEmail')
  })

  it('leaves the logged-in user as it is when saving the own account is refused', async () => {
    setupDispatch({ userUpdateById: { error: { status: 422, data: { message: 'Current password is incorrect' } } } })

    const { result } = renderHook(() => useUserManagementHelper())
    await result.current.updateUserById({ id: 1, user: { ...user, id: 1, email: 'new@example.com', currentPassword: 'wrong' } })

    expect(mockDispatch.mock.calls.map(([action]) => action?.type)).not.toContain('auth/setUser')
    expect(mockMessageError).toHaveBeenCalledWith('Current password is incorrect')
  })

  it.each([
    ['the own account', 1, ['auth/setUser']],
    ['another user', 42, []]
  ])('updates the email of the logged-in user as needed after saving %s', async (_, id, expected) => {
    setupDispatch({ userUpdateById: { data: { ...user, id, email: 'new@example.com' } } })

    const { result } = renderHook(() => useUserManagementHelper())
    await result.current.updateUserById({ id, user })

    const taken = mockDispatch.mock.calls.map(([action]) => action).filter((action) => action?.type === 'auth/setUser')
    expect(taken.map((action) => action.type)).toEqual(expected)
    expect(taken.every((action) => action.payload.email === 'new@example.com')).toBe(true)
  })
})

describe('useUserManagementHelper.moveUserById', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('does not send the welcome screen target of the fetched user, so a newer choice from the profile stays', async () => {
    setupDispatch({
      userGetById: { data: { ...user, welcomeScreenTarget: 'studio-dashboards:019c7555_49f6_712b_af5f_bd0c22b3d1f7' } },
      userUpdateById: { data: user }
    })

    const { result } = renderHook(() => useUserManagementHelper())
    await result.current.moveUserById({ id: 42, parentId: 7 })

    const [[update]] = mockDispatch.mock.calls.filter(([action]) => action?.endpoint === 'userUpdateById')
    expect(update.arg.updateUser.parentId).toBe(7)
    expect(update.arg.updateUser.welcomeScreenTarget).toBeUndefined()
  })
})

describe('useUserManagementHelper.cloneUser', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  const dispatchedUserOpened = (): unknown[] =>
    mockDispatch.mock.calls
      .map(([action]) => action)
      .filter((action) => action?.type === 'user/userOpened')

  it('shows the error and resolves without opening a user when the name is already taken', async () => {
    const error = { status: 500, data: { message: 'A user with this name already exists' } }
    setupDispatch({ userCloneById: { error } })

    const { result } = renderHook(() => useUserManagementHelper())
    const cloned = await result.current.cloneUser({ id: 42, name: 'editor' })

    expect(cloned).toBeUndefined()
    expect(dispatchedUserOpened()).toEqual([])
    expect(mockMessageError).toHaveBeenCalledWith('A user with this name already exists')
    expect(mockMessageSuccess).not.toHaveBeenCalled()
  })

  it('opens the cloned user and reports success', async () => {
    const clonedUser = { id: 43, name: 'editor-copy' }
    setupDispatch({ userCloneById: { data: clonedUser } })

    const { result } = renderHook(() => useUserManagementHelper())
    const cloned = await result.current.cloneUser({ id: 42, name: 'editor-copy' })

    expect(cloned).toEqual(clonedUser)
    expect(requestOf('userCloneById')).toEqual({ id: 42, body: { name: 'editor-copy' } })
    expect(dispatchedUserOpened()).toEqual([{ type: 'user/userOpened', payload: 43 }])
    expect(mockMessageSuccess).toHaveBeenCalledWith('user-management.clone-user.success')
    expect(mockMessageError).not.toHaveBeenCalled()
  })
})
