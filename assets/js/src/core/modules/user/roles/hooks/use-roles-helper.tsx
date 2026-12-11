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
import { useAppDispatch, useAppSelector } from '@sdk/app'
import { roleOpened, roleClosed, roleUpdated } from '@Pimcore/modules/user/roles/roles-slice'
import { useTranslation } from 'react-i18next'
import {
  api, type RoleGetCollectionApiResponse,
  type Error,
  type RoleCloneByIdApiResponse,
  type RoleCreateApiResponse, type RoleDeleteByIdApiArg,
  type RoleDeleteByIdApiResponse, type RoleFolderCreateApiResponse, type RoleFolderDeleteByIdApiArg,
  type RoleGetTreeApiArg,
  type RoleGetTreeApiResponse,
  type RoleUpdateByIdApiResponse,
  type DetailedUserRole,
  type RoleFolderDeleteByIdApiResponse,
  type RoleGetByIdApiResponse, type RoleSearchApiResponse
} from '@Pimcore/modules/user/roles/roles-api-slice.gen'
import { useMessage } from '@Pimcore/components/message/useMessage'

interface IAddRoleArgs {
  parentId: number
  name: string
}

interface IUseRoleReturn {
  openRole: (id: number) => void
  closeRole: (id: number) => void
  getRoleTree: (props: RoleGetTreeApiArg) => Promise<RoleGetTreeApiResponse>
  addNewRole: (props: IAddRoleArgs) => Promise<{ data: RoleCreateApiResponse, error: any }>
  removeRole: (props: RoleDeleteByIdApiArg) => Promise<{ data: RoleDeleteByIdApiResponse, error: any }>
  removeFolder: (props: RoleFolderDeleteByIdApiArg) => Promise<{ data: RoleFolderDeleteByIdApiResponse, error: any }>
  cloneRole: (props: { id: number, name: string }) => Promise<{ data: RoleCloneByIdApiResponse, error: any }>
  addNewFolder: (props: IAddRoleArgs) => Promise<{ data: RoleFolderCreateApiResponse, error: any }>
  updateRoleById: (props: { id: number, item: DetailedUserRole }) => Promise<{ data: RoleUpdateByIdApiResponse, error: any }>
  moveRoleById: (props: { id: number, parentId: number }) => Promise<{ data: RoleUpdateByIdApiResponse, error: any }>
  getRoleCollection: () => Promise<RoleGetCollectionApiResponse>
  searchRoleByText: (query: string) => Promise<RoleSearchApiResponse>
  activeId: number
  getAllIds: number[]
}

// Perspectives can arrive either as full PerspectiveConfig objects (freshly fetched read data)
// or as plain id strings (once the form's perspective Select has written its value). The update
// endpoint expects an array of ids, so coerce either shape to string ids.
const toPerspectiveIds = (perspectives: ReadonlyArray<string | { id: string }>): string[] =>
  perspectives.map((perspective) => (typeof perspective === 'string' ? perspective : perspective.id))

export const useRoleHelper = (): IUseRoleReturn => {
  const { t } = useTranslation()
  const messageApi = useMessage()
  const dispatch = useAppDispatch()

  const activeId = useAppSelector(state => state.role.activeId)
  const getAllIds = useAppSelector(state => state.role.ids)

  const handleNotification = async (successMessage: string, error?: any): Promise<void> => {
    if (error !== undefined) {
      await messageApi.error((error?.data?.message as string) ?? t('error'))
    } else {
      await messageApi.success(successMessage)
    }
  }
  function openRole (id: number): void {
    dispatch(roleOpened(id))
  }

  function closeRole (id: number): void {
    dispatch(roleClosed({ id, allIds: getAllIds }))
  }

  async function fetchRoleById (props): Promise<RoleGetByIdApiResponse> {
    const { id } = props
    const { data }: any = await dispatch(api.endpoints.roleGetById.initiate({ id }))

    return data
  }

  async function getRoleTree (props: RoleGetTreeApiArg): Promise<RoleGetTreeApiResponse> {
    const { parentId } = props
    const { data }: any = await dispatch(api.endpoints.roleGetTree.initiate({ parentId }))

    return data
  }

  async function searchRoleByText (query: string): Promise<RoleSearchApiResponse> {
    const { data }: any = await dispatch(api.endpoints.roleSearch.initiate({ searchQuery: query }))
    return data
  }

  async function addNewRole (props: IAddRoleArgs): Promise<{ data: RoleCreateApiResponse, error: Error }> {
    const { parentId, name } = props
    const { data, error }: any = await dispatch(api.endpoints.roleCreate.initiate({ body: { parentId, name } }))

    await handleNotification(t('roles.add-item.success'), error)
    return data
  }

  async function addNewFolder (props: IAddRoleArgs): Promise<{ data: RoleFolderCreateApiResponse, error: Error }> {
    const { parentId, name } = props
    const { data, error }: any = await dispatch(api.endpoints.roleFolderCreate.initiate({ body: { parentId, name } }))

    await handleNotification(t('roles.add-folder.success'), error)

    return data
  }

  async function removeRole (props: RoleDeleteByIdApiArg): Promise<{ data: RoleDeleteByIdApiResponse, error: Error }> {
    const { id } = props
    const { data, error }: any = await dispatch(api.endpoints.roleDeleteById.initiate({ id }))

    await handleNotification(t('roles.remove-item.success'), error)

    return data
  }

  async function removeFolder (props: RoleFolderDeleteByIdApiArg): Promise<{ data: RoleFolderDeleteByIdApiResponse, error: Error }> {
    const { id } = props
    const { data, error }: any = await dispatch(api.endpoints.roleFolderDeleteById.initiate({ id }))

    await handleNotification(t('roles.remove-folder.success'), error)

    return data
  }

  async function cloneRole (props: { id: number, name: string }): Promise<{ data: RoleCloneByIdApiResponse, error: Error }> {
    const { id, name } = props
    const { data, error }: any = await dispatch(api.endpoints.roleCloneById.initiate({ id, body: { name } }))

    await handleNotification(t('roles.clone-item.success'), error)

    if (error === undefined) {
      dispatch(roleOpened(data.id as number))
    }

    return data
  }

  async function updateRoleById (props: { id: number, item: DetailedUserRole }): Promise<{ data: RoleUpdateByIdApiResponse, error: Error }> {
    const { id, item } = props

    const { data, error }: any = await dispatch(api.endpoints.roleUpdateById.initiate({
      id,
      updateRole: {
        name: item.name,
        classes: item.classes,
        parentId: item.parentId ?? 0,
        permissions: item.permissions,
        docTypes: item.docTypes,
        websiteTranslationLanguagesEdit: item.websiteTranslationLanguagesEdit,
        websiteTranslationLanguagesView: item.websiteTranslationLanguagesView,
        assetWorkspaces: item.assetWorkspaces,
        dataObjectWorkspaces: item.dataObjectWorkspaces,
        documentWorkspaces: item.documentWorkspaces,
        perspectives: toPerspectiveIds(item.perspectives)
      }
    }))
    await handleNotification(t('roles.save-item.success'), error)

    if (isUndefined(error)) {
      dispatch(roleUpdated(id))
    }

    return data
  }

  async function moveRoleById (props: { id: number, parentId: number }): Promise<{ data: RoleUpdateByIdApiResponse, error: Error }> {
    const { id, parentId } = props

    const role = await fetchRoleById({ id })
    const { data, error }: any = await dispatch(api.endpoints.roleUpdateById.initiate({
      id,
      updateRole: { ...role, parentId, perspectives: toPerspectiveIds(role.perspectives) }
    }))

    await handleNotification(t('roles.save-item.success'), error)
    return data
  }

  async function getRoleCollection (): Promise<RoleGetCollectionApiResponse> {
    const { data }: any = await dispatch(api.endpoints.roleGetCollection.initiate())
    return data
  }

  return {
    openRole,
    closeRole,
    getRoleTree,
    addNewRole,
    addNewFolder,
    removeRole,
    cloneRole,
    removeFolder,
    updateRoleById,
    moveRoleById,
    getRoleCollection,
    searchRoleByText,
    activeId,
    getAllIds
  }
}
