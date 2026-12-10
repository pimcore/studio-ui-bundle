/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import type { EntityAdapter } from '@reduxjs/toolkit/src/entities/models'
import { createEntityAdapter, createSlice, type PayloadAction, type Update } from '@reduxjs/toolkit'
import { injectSliceWithState, type RootState } from '@sdk/app'
import { type UserGetAvailablePermissionsApiResponse, type UserPermission, type User } from '@Pimcore/modules/auth/user/user-api-slice.gen'
import {
  type TrackableChangesDraft,
  useTrackableChangesReducers
} from '@Pimcore/modules/user/hooks/use-user-management-trackable-changes'
import { isUndefined } from 'lodash'

export interface UserDraft extends User, TrackableChangesDraft {
  password?: string
  currentPassword?: string
  storedEmail?: string | null
  image?: string
  modified: boolean
}

export const userAdapter: EntityAdapter<UserDraft, number> = createEntityAdapter<UserDraft>({})

// a loaded or saved user: its email is the stored one and no entered password is pending
const toStoredUser = (user: UserDraft): UserDraft => ({ ...user, storedEmail: user.email, password: undefined, currentPassword: undefined })

export const slice = createSlice({
  name: 'user',
  initialState: userAdapter.getInitialState({
    modified: false,
    activeId: undefined as number | undefined,
    changedIds: [] as number[],
    availablePermissions: [] as UserPermission[]
  }),
  reducers: {
    userOpened: (state, action: PayloadAction<number>): void => {
      state.activeId = action.payload
    },
    userClosed: (state, action: PayloadAction<{ id: number, allIds: string[] }>): void => {
      const { id, allIds } = action.payload

      userAdapter.removeOne(state, id)

      if (state.activeId === id) {
        const targetIndex = allIds.findIndex(itemId => Number.parseInt(itemId, 10) === id)
        const prevTab = allIds[targetIndex - 1]
        const nextTab = allIds[targetIndex + 1]

        const prevTabId = !isUndefined(prevTab) ? Number.parseInt(prevTab, 10) : undefined
        const nextTabId = !isUndefined(nextTab) ? Number.parseInt(nextTab, 10) : undefined

        state.activeId = !isUndefined(prevTab) ? prevTabId : nextTabId
      }
    },
    userFetched: (state, action: PayloadAction<UserDraft>): void => {
      if (action.payload.id !== undefined) {
        userAdapter.upsertOne(state, toStoredUser(action.payload))
      }
    },
    userRemoved: (state, action: PayloadAction<number>): void => {
      userAdapter.removeOne(state, action.payload)
    },
    changeUser: (state, action: PayloadAction<{ id: any, changes: any }>): void => {
      const id: number = action.payload.id

      if (!state.changedIds.includes(id)) {
        state.changedIds.push(id)
      }

      const update: Update<any, any> = {
        id: action.payload.id,
        changes: { ...action.payload.changes, modified: true }
      }
      userAdapter.updateOne(state, update)
    },
    // A 2FA change made elsewhere (profile, reset); not an edit, so the draft stays unmodified
    userTwoFactorAuthenticationChanged: (state, action: PayloadAction<{ id: number, twoFactorAuthentication: Partial<User['twoFactorAuthentication']> }>): void => {
      const user = state.entities[action.payload.id]

      if (isUndefined(user)) {
        return
      }

      user.twoFactorAuthentication = { ...user.twoFactorAuthentication, ...action.payload.twoFactorAuthentication }
    },
    updateUserImage: (state, action: PayloadAction<{ id: any, image: any }>): void => {
      const update: Update<any, any> = {
        id: action.payload.id,
        changes: { image: action.payload.image, hasImage: action.payload.image !== undefined }
      }
      userAdapter.updateOne(state, update)
    },
    userUpdated: (state, action: PayloadAction<UserDraft>): void => {
      userAdapter.upsertOne(state, toStoredUser(action.payload))
    },
    userAvailablePermissionsFetched: (state, action: PayloadAction<UserGetAvailablePermissionsApiResponse>): void => {
      state.availablePermissions = action.payload.items
    },
    ...useTrackableChangesReducers(userAdapter)
  }
})

injectSliceWithState(slice)

export const {
  userRemoved,
  userOpened,
  userClosed,
  userFetched,
  userAvailablePermissionsFetched,
  changeUser,
  updateUserImage,
  userTwoFactorAuthenticationChanged,
  userUpdated
} = slice.actions

export const { selectById: selectUserById } = userAdapter.getSelectors((state: RootState) => state.user)
