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
import { render } from '@testing-library/react'
import { buildGridCellProps } from '@test-utils/grid-cell'
import { UserCell } from './user-cell'

interface UserCollectionState {
  data?: { items: Array<{ id: number, username: string }> }
  isSuccess: boolean
  isError: boolean
  error?: unknown
}

let mockUserCollection: UserCollectionState
jest.mock('@Pimcore/modules/user/user-api-slice-enhanced', () => ({
  useUserGetCollectionQuery: () => mockUserCollection
}))

const mockTrackError = jest.fn()
jest.mock('@Pimcore/modules/app/error-handler', () => ({
  __esModule: true,
  default: (error: unknown) => mockTrackError(error),
  ApiError: class ApiError {
    constructor (public readonly requestError: unknown) {}
  }
}))

const loaded: UserCollectionState = {
  data: { items: [{ id: 7, username: 'editor' }, { id: 9, username: 'admin' }] },
  isSuccess: true,
  isError: false
}

const labelFor = (value: unknown): string | null => {
  const { container } = render(<UserCell { ...buildGridCellProps({ value }) } />)
  return container.querySelector('.default-cell__content')!.textContent
}

describe('UserCell', () => {
  beforeEach(() => {
    mockUserCollection = loaded
    mockTrackError.mockClear()
  })

  it('shows the username of the user id', () => {
    expect(labelFor(9)).toBe('admin')
  })

  it('labels user id 0 as the system', () => {
    expect(labelFor(0)).toBe('system-information.system')
  })

  it('labels an id missing from the collection as unknown', () => {
    expect(labelFor(42)).toBe('system-information.user-unknown')
  })

  it.each([null, undefined])('stays blank for %s', (value) => {
    expect(labelFor(value)).toBe('')
  })

  it('stays blank until the collection has loaded rather than claiming the user is unknown', () => {
    mockUserCollection = { isSuccess: false, isError: false }

    expect(labelFor(9)).toBe('')
  })

  it('labels the system even before the collection has loaded', () => {
    mockUserCollection = { isSuccess: false, isError: false }

    expect(labelFor(0)).toBe('system-information.system')
  })

  it('reports a failed collection request as an API error and stays blank', () => {
    const error = { status: 500 }
    mockUserCollection = { isSuccess: false, isError: true, error }

    expect(labelFor(9)).toBe('')
    expect(mockTrackError).toHaveBeenCalledTimes(1)
    expect(mockTrackError).toHaveBeenCalledWith(expect.objectContaining({ requestError: error }))
  })

  it('does not report anything while the request succeeds', () => {
    labelFor(9)

    expect(mockTrackError).not.toHaveBeenCalled()
  })
})
