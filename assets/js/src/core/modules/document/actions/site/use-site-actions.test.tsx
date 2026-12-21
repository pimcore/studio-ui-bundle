/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

/* eslint-disable max-lines */

import { renderHook } from '@testing-library/react'
import { type TreeNodeProps } from '@Pimcore/components/element-tree/node/tree-node'
import { useSiteActions } from './use-site-actions'
import { type SiteFormValues } from './site-form'

interface ModalCall {
  title: string
  documentId: number
  documentPath?: string
  initialValues: SiteFormValues
  onSubmit: (values: SiteFormValues) => Promise<void>
}

interface ConfirmCall {
  title: string
  onOk: () => Promise<void>
}

const mockDeleteSite = jest.fn(async (): Promise<{ error?: unknown }> => ({}))
const mockUpdateSite = jest.fn(async (): Promise<{ error?: unknown }> => ({}))
const mockFetchSite = jest.fn(async (): Promise<{ data?: unknown, error?: unknown }> => ({ data: {} }))
const mockDispatch = jest.fn()
const mockOpenModal = jest.fn()
const mockConfirm = jest.fn()
const mockTrackError = jest.fn()

let mockIsAllowed = true
let mockIsTreeActionAllowed = true
let mockCurrentDocumentId: number | undefined
let mockDeleteError: unknown
let mockUpdateError: unknown
let mockFetchError: unknown

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key })
}))

jest.mock('@Pimcore/components/icon/icon', () => ({
  Icon: () => null
}))

jest.mock('@Pimcore/modules/app/error-handler', () => ({
  __esModule: true,
  default: (error: unknown) => { mockTrackError(error) },
  ApiError: class ApiError extends Error {
    constructor (public readonly apiError: unknown) {
      super('ApiError')
    }
  }
}))

jest.mock('@Pimcore/modules/document/document-api-slice-enhanced', () => ({
  useDocumentDeleteSiteMutation: () => [mockDeleteSite, { error: mockDeleteError }],
  useDocumentUpdateSiteMutation: () => [mockUpdateSite, { error: mockUpdateError }],
  useLazyDocumentGetSiteQuery: () => [mockFetchSite, { error: mockFetchError }]
}))

jest.mock('@Pimcore/components/modal/hooks/use-studio-modal', () => ({
  useStudioModal: () => ({ localModal: { confirm: mockConfirm } })
}))

jest.mock('./hooks/use-site-modal', () => ({
  useSiteModal: () => ({ openModal: mockOpenModal, currentDocumentId: mockCurrentDocumentId })
}))

jest.mock('@Pimcore/components/element-tree/provider/tree-permission-provider/use-tree-permission', () => ({
  useTreePermission: () => ({ isTreeActionAllowed: () => mockIsTreeActionAllowed })
}))

jest.mock('@Pimcore/components/element-tree/provider/tree-id-provider/use-tree-id', () => ({
  useTreeId: () => ({ treeId: 'tree-1' })
}))

jest.mock('@Pimcore/modules/auth/permission-helper', () => ({
  isAllowed: () => mockIsAllowed
}))

jest.mock('@sdk/app', () => ({
  useAppDispatch: () => mockDispatch
}))

jest.mock('@Pimcore/components/element-tree/element-tree-slice', () => ({
  setDocumentNodeSiteStatus: (payload: unknown) => ({ type: 'element-tree/setDocumentNodeSiteStatus', payload }),
  setNodeFetching: (payload: unknown) => ({ type: 'element-tree/setNodeFetching', payload })
}))

const createNode = (overrides: Partial<TreeNodeProps> = {}): TreeNodeProps => ({
  id: '5',
  type: 'page',
  isSite: false,
  fullPath: '/some/page',
  ...overrides
} as unknown as TreeNodeProps)

const renderSiteActions = (): { current: ReturnType<typeof useSiteActions> } =>
  renderHook(() => useSiteActions()).result

const lastModalCall = (): ModalCall => mockOpenModal.mock.calls.at(-1)?.[0] as ModalCall

const lastConfirmCall = (): ConfirmCall => mockConfirm.mock.calls.at(-1)?.[0] as ConfirmCall

const dispatchedActions = (): Array<{ type: string, payload: unknown }> => mockDispatch.mock.calls.map(([action]) => action)

// `hidden` is part of the antd menu item shape, which not every ItemType union member declares.
const isHidden = (item: unknown): boolean => (item as { hidden: boolean }).hidden

describe('useSiteActions', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockIsAllowed = true
    mockIsTreeActionAllowed = true
    mockCurrentDocumentId = undefined
    mockDeleteError = undefined
    mockUpdateError = undefined
    mockFetchError = undefined
    mockDeleteSite.mockResolvedValue({})
    mockUpdateSite.mockResolvedValue({})
    mockFetchSite.mockResolvedValue({ data: {} })
  })

  describe('context menu item visibility', () => {
    it('offers remove and edit for a page that is a site, and use-as-site for one that is not', () => {
      const hook = renderSiteActions()
      const siteNode = createNode({ isSite: true })
      const plainNode = createNode({ isSite: false })

      expect(isHidden(hook.current.removeSiteTreeContextMenuItem(siteNode))).toBe(false)
      expect(isHidden(hook.current.editSiteTreeContextMenuItem(siteNode))).toBe(false)
      expect(isHidden(hook.current.useAsSiteTreeContextMenuItem(siteNode))).toBe(true)

      expect(isHidden(hook.current.removeSiteTreeContextMenuItem(plainNode))).toBe(true)
      expect(isHidden(hook.current.editSiteTreeContextMenuItem(plainNode))).toBe(true)
      expect(isHidden(hook.current.useAsSiteTreeContextMenuItem(plainNode))).toBe(false)
    })

    it.each([
      ['folder'],
      ['snippet'],
      ['link']
    ])('hides all site actions for a %s node', (type) => {
      const hook = renderSiteActions()
      const node = createNode({ type, isSite: true })

      expect(isHidden(hook.current.removeSiteTreeContextMenuItem(node))).toBe(true)
      expect(isHidden(hook.current.editSiteTreeContextMenuItem(node))).toBe(true)
      expect(isHidden(hook.current.useAsSiteTreeContextMenuItem(createNode({ type })))).toBe(true)
    })

    it('hides all site actions without the sites permission', () => {
      mockIsAllowed = false
      const hook = renderSiteActions()

      expect(isHidden(hook.current.removeSiteTreeContextMenuItem(createNode({ isSite: true })))).toBe(true)
      expect(isHidden(hook.current.editSiteTreeContextMenuItem(createNode({ isSite: true })))).toBe(true)
      expect(isHidden(hook.current.useAsSiteTreeContextMenuItem(createNode()))).toBe(true)
    })

    it('hides all site actions when the tree does not allow them', () => {
      mockIsTreeActionAllowed = false
      const hook = renderSiteActions()

      expect(isHidden(hook.current.removeSiteTreeContextMenuItem(createNode({ isSite: true })))).toBe(true)
      expect(isHidden(hook.current.editSiteTreeContextMenuItem(createNode({ isSite: true })))).toBe(true)
      expect(isHidden(hook.current.useAsSiteTreeContextMenuItem(createNode()))).toBe(true)
    })
  })

  describe('removing a site', () => {
    it('removes the site after confirmation and marks the node as no site', async () => {
      const hook = renderSiteActions()

      ;(hook.current.removeSiteTreeContextMenuItem(createNode({ isSite: true })) as unknown as { onClick: () => void }).onClick()
      expect(mockDeleteSite).not.toHaveBeenCalled()

      await lastConfirmCall().onOk()

      expect(mockDeleteSite).toHaveBeenCalledWith({ id: 5 })
      expect(dispatchedActions()).toContainEqual({
        type: 'element-tree/setDocumentNodeSiteStatus',
        payload: { nodeId: '5', isSite: false }
      })
    })

    it('keeps the node marked as site when the removal fails', async () => {
      mockDeleteSite.mockResolvedValue({ error: { status: 500 } })
      const hook = renderSiteActions()

      ;(hook.current.removeSiteTreeContextMenuItem(createNode({ isSite: true })) as unknown as { onClick: () => void }).onClick()
      await lastConfirmCall().onOk()

      expect(dispatchedActions()).toEqual([])
    })
  })

  describe('creating a site', () => {
    it('opens the form with empty initial values for the clicked document', () => {
      const hook = renderSiteActions()

      ;(hook.current.useAsSiteTreeContextMenuItem(createNode()) as unknown as { onClick: () => void }).onClick()

      expect(lastModalCall()).toEqual(expect.objectContaining({
        title: 'document.site.use-as-site',
        documentId: 5,
        documentPath: '/some/page',
        initialValues: {
          mainDomain: '',
          domains: '',
          errorDocument: null,
          errorDocuments: {},
          redirectToMainDomain: false
        }
      }))
    })

    it('splits the domains textarea into trimmed lines and drops empty ones on submit', async () => {
      const hook = renderSiteActions()
      ;(hook.current.useAsSiteTreeContextMenuItem(createNode()) as unknown as { onClick: () => void }).onClick()

      await lastModalCall().onSubmit({
        mainDomain: 'example.com',
        domains: ' www.example.com \r\n\n  \nshop.example.com',
        errorDocument: null,
        errorDocuments: {},
        redirectToMainDomain: true
      })

      expect(mockUpdateSite).toHaveBeenCalledWith({
        id: 5,
        updateSite: {
          mainDomain: 'example.com',
          domains: ['www.example.com', 'shop.example.com'],
          errorDocument: '',
          localizedErrorDocuments: {},
          redirectToMainDomain: true
        }
      })
      expect(dispatchedActions()).toContainEqual({
        type: 'element-tree/setDocumentNodeSiteStatus',
        payload: { nodeId: '5', isSite: true }
      })
    })

    it('sends only error documents with a usable path and defaults the rest', async () => {
      const hook = renderSiteActions()
      ;(hook.current.useAsSiteTreeContextMenuItem(createNode()) as unknown as { onClick: () => void }).onClick()

      await lastModalCall().onSubmit({
        mainDomain: undefined,
        domains: '',
        errorDocument: { fullPath: '' },
        errorDocuments: {
          en: { fullPath: '/en/error' },
          de: { fullPath: '' },
          fr: 'not-an-object',
          it: null
        },
        redirectToMainDomain: undefined
      } as unknown as SiteFormValues)

      expect(mockUpdateSite).toHaveBeenCalledWith({
        id: 5,
        updateSite: {
          mainDomain: '',
          domains: [],
          errorDocument: '',
          localizedErrorDocuments: { en: '/en/error' },
          redirectToMainDomain: false
        }
      })
    })

    it('does not mark the node as site when the update fails', async () => {
      mockUpdateSite.mockResolvedValue({ error: { status: 500 } })
      const hook = renderSiteActions()
      ;(hook.current.useAsSiteTreeContextMenuItem(createNode()) as unknown as { onClick: () => void }).onClick()

      await lastModalCall().onSubmit({
        mainDomain: '',
        domains: '',
        errorDocument: null,
        errorDocuments: {},
        redirectToMainDomain: false
      })

      expect(dispatchedActions()).toEqual([])
    })
  })

  describe('editing a site', () => {
    const flushAsync = async (): Promise<void> => { await Promise.resolve() }

    it('marks the node as loading, loads the site and opens the form with the mapped values', async () => {
      jest.useFakeTimers()
      mockFetchSite.mockResolvedValue({
        data: {
          id: 3,
          mainDomain: 'example.com',
          domains: ['a.example.com', 'b.example.com'],
          errorDocument: { fullPath: '/error' },
          localizedErrorDocuments: { en: { fullPath: '/en/error' } },
          redirectToMainDomain: 1
        }
      })
      const hook = renderSiteActions()

      ;(hook.current.editSiteTreeContextMenuItem(createNode({ isSite: true })) as unknown as { onClick: () => void }).onClick()
      await flushAsync()
      await flushAsync()

      expect(mockFetchSite).toHaveBeenCalledWith({ documentId: 5 }, false)
      expect(lastModalCall()).toEqual(expect.objectContaining({
        title: 'document.site.edit-site - ID: 3',
        documentId: 5,
        initialValues: {
          mainDomain: 'example.com',
          domains: 'a.example.com\nb.example.com',
          errorDocument: { fullPath: '/error' },
          errorDocuments: { en: { fullPath: '/en/error' } },
          redirectToMainDomain: true
        }
      }))

      expect(dispatchedActions()).toContainEqual({
        type: 'element-tree/setNodeFetching',
        payload: { treeId: 'tree-1', nodeId: '5', isFetching: true }
      })
      jest.runAllTimers()
      expect(dispatchedActions()).toContainEqual({
        type: 'element-tree/setNodeFetching',
        payload: { treeId: 'tree-1', nodeId: '5', isFetching: false }
      })
      jest.useRealTimers()
    })

    it('uses the plain edit title while the loaded site has no id yet', async () => {
      mockFetchSite.mockResolvedValue({ data: { mainDomain: 'example.com' } })
      const hook = renderSiteActions()

      ;(hook.current.editSiteTreeContextMenuItem(createNode({ isSite: true })) as unknown as { onClick: () => void }).onClick()
      await flushAsync()
      await flushAsync()

      expect(lastModalCall().title).toBe('document.site.edit-site')
    })

    it('clears the loading state and keeps the form closed when loading the site fails', async () => {
      mockFetchSite.mockResolvedValue({ error: { status: 500 } })
      const hook = renderSiteActions()

      ;(hook.current.editSiteTreeContextMenuItem(createNode({ isSite: true })) as unknown as { onClick: () => void }).onClick()
      await flushAsync()
      await flushAsync()

      expect(mockOpenModal).not.toHaveBeenCalled()
      expect(dispatchedActions()).toContainEqual({
        type: 'element-tree/setNodeFetching',
        payload: { treeId: 'tree-1', nodeId: '5', isFetching: false }
      })
    })

    it('does not load again while the form for this document is already open', async () => {
      mockCurrentDocumentId = 5
      const hook = renderSiteActions()

      ;(hook.current.editSiteTreeContextMenuItem(createNode({ isSite: true })) as unknown as { onClick: () => void }).onClick()
      await flushAsync()

      expect(mockFetchSite).not.toHaveBeenCalled()
      expect(mockOpenModal).not.toHaveBeenCalled()
      expect(dispatchedActions()).toContainEqual({
        type: 'element-tree/setNodeFetching',
        payload: { treeId: 'tree-1', nodeId: '5', isFetching: false }
      })
    })
  })

  describe('api error reporting', () => {
    it.each([
      ['delete', (): void => { mockDeleteError = { status: 500 } }],
      ['update', (): void => { mockUpdateError = { status: 500 } }],
      ['fetch', (): void => { mockFetchError = { status: 500 } }]
    ])('tracks a %s error', (_label, arrange) => {
      arrange()

      renderSiteActions()

      expect(mockTrackError).toHaveBeenCalledTimes(1)
    })
  })
})
