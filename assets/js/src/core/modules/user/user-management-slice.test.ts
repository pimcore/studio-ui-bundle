/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { changeUser, slice, userFetched, userUpdated, type UserDraft } from './user-management-slice'

jest.mock('@sdk/app', () => ({
  injectSliceWithState: jest.fn()
}))

jest.mock('@Pimcore/modules/user/hooks/use-user-management-trackable-changes', () => ({
  useTrackableChangesReducers: () => ({})
}))

const user = { id: 1, email: 'stored@example.com', modified: false } as unknown as UserDraft

describe('user management draft', () => {
  const edited = slice.reducer(
    slice.reducer(undefined, userFetched(user)),
    changeUser({ id: 1, changes: { email: 'new@example.com', password: 'new-password-1', currentPassword: 'current' } })
  )

  it('keeps the stored email while the email is edited', () => {
    expect(edited.entities[1]).toMatchObject({ email: 'new@example.com', storedEmail: 'stored@example.com' })
  })

  it.each([
    ['saved', userUpdated],
    ['reloaded', userFetched]
  ])('drops the entered passwords once the user is %s', (_, action) => {
    const state = slice.reducer(edited, action({ ...user, email: 'new@example.com' }))

    expect(state.entities[1]).toMatchObject({ storedEmail: 'new@example.com' })
    expect(state.entities[1]?.password).toBeUndefined()
    expect(state.entities[1]?.currentPassword).toBeUndefined()
  })
})
