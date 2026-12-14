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
import { useRoleHelper } from './use-roles-helper'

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

jest.mock('@Pimcore/modules/user/roles/roles-api-slice.gen', () => ({
  api: {
    endpoints: {
      roleUpdateById: { initiate: (arg: unknown) => ({ endpoint: 'roleUpdateById', arg }) },
      roleCloneById: { initiate: (arg: unknown) => ({ endpoint: 'roleCloneById', arg }) }
    }
  }
}))

jest.mock('@Pimcore/modules/user/roles/roles-slice', () => ({
  roleOpened: (payload: unknown) => ({ type: 'role/roleOpened', payload }),
  roleClosed: jest.fn(),
  roleUpdated: (payload: unknown) => ({ type: 'role/roleUpdated', payload })
}))

jest.mock('@Pimcore/components/message/useMessage', () => ({
  useMessage: () => ({ error: mockMessageError, success: mockMessageSuccess })
}))

const setupDispatch = (result: Record<string, unknown>): void => {
  mockDispatch.mockImplementation((action: { endpoint?: string }): unknown =>
    !isUndefined(action.endpoint) ? Promise.resolve(result) : action
  )
}

const dispatchedRoleUpdated = (): unknown[] =>
  mockDispatch.mock.calls
    .map(([action]) => action)
    .filter((action) => action?.type === 'role/roleUpdated')

const role = { id: 7, name: 'editors', perspectives: [] } as any

describe('useRoleHelper.updateRoleById', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('keeps the role marked as modified when the update fails', async () => {
    setupDispatch({ error: { status: 422, data: { message: 'Validation failed' } } })

    const { result } = renderHook(() => useRoleHelper())
    await result.current.updateRoleById({ id: 7, item: role })

    expect(dispatchedRoleUpdated()).toEqual([])
    expect(mockMessageError).toHaveBeenCalledWith('Validation failed')
  })

  it('marks the role as saved on success', async () => {
    setupDispatch({ data: role })

    const { result } = renderHook(() => useRoleHelper())
    await result.current.updateRoleById({ id: 7, item: role })

    expect(dispatchedRoleUpdated()).toEqual([{ type: 'role/roleUpdated', payload: 7 }])
    expect(mockMessageSuccess).toHaveBeenCalledWith('roles.save-item.success')
  })
})

describe('useRoleHelper.cloneRole', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  const dispatchedRoleOpened = (): unknown[] =>
    mockDispatch.mock.calls
      .map(([action]) => action)
      .filter((action) => action?.type === 'role/roleOpened')

  it('shows the error and resolves without opening a role when the name is already taken', async () => {
    setupDispatch({ error: { status: 500, data: { message: 'A role with this name already exists' } } })

    const { result } = renderHook(() => useRoleHelper())
    const cloned = await result.current.cloneRole({ id: 7, name: 'editors' })

    expect(cloned).toBeUndefined()
    expect(dispatchedRoleOpened()).toEqual([])
    expect(mockMessageError).toHaveBeenCalledWith('A role with this name already exists')
    expect(mockMessageSuccess).not.toHaveBeenCalled()
  })

  it('opens the cloned role and reports success', async () => {
    const clonedRole = { id: 8, name: 'editors-copy' }
    setupDispatch({ data: clonedRole })

    const { result } = renderHook(() => useRoleHelper())
    const cloned = await result.current.cloneRole({ id: 7, name: 'editors-copy' })

    expect(cloned).toEqual(clonedRole)
    expect(dispatchedRoleOpened()).toEqual([{ type: 'role/roleOpened', payload: 8 }])
    expect(mockMessageSuccess).toHaveBeenCalledWith('roles.clone-item.success')
    expect(mockMessageError).not.toHaveBeenCalled()
  })
})
