/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { registerApiGatewayHandler, getApiGatewayHandler, type ApiGatewayHandlerContext } from '../registry/handler-registry'
import { ApiGatewayEventType } from '../types/event-types'
import {
  initializeHandlers,
  openElementSelectorHandler,
  openUploadModalHandler,
  openLinkModalHandler,
  openCropModalHandler,
  openHotspotMarkersModalHandler,
  openVideoModalHandler,
  locateInTreeHandler
} from './index'

const mockDispatch = jest.fn((action: unknown) => action)
jest.mock('@Pimcore/app/store', () => ({
  store: { dispatch: (action: unknown) => mockDispatch(action), getState: () => ({}) }
}))

const mockInitiate = jest.fn()
jest.mock('@Pimcore/modules/element/element-api-slice.gen', () => ({
  api: { endpoints: { elementGetTreeLocation: { initiate: (...args: unknown[]) => mockInitiate(...args) } } }
}))

jest.mock('@Pimcore/components/element-tree/element-tree-slice', () => ({
  locateInTree: (payload: unknown) => ({ type: 'element-tree/locateInTree', payload })
}))

let activePerspective: { id: string } | null = null
jest.mock('@Pimcore/modules/perspectives/active-perspective-slice', () => ({
  selectActivePerspective: () => activePerspective
}))

jest.mock('@Pimcore/modules/widget-manager/widget-manager-slice', () => ({
  setActiveWidgetById: (id: unknown) => ({ type: 'widget-manager/setActiveWidgetById', payload: id })
}))

const buildContext = (): ApiGatewayHandlerContext => ({
  elementSelectorHelper: { setConfig: jest.fn(), open: jest.fn() },
  uploadModalContext: { triggerUpload: jest.fn() },
  linkModalContext: { openModal: jest.fn() },
  cropModalContext: { openModal: jest.fn() },
  hotspotMarkersModalContext: { openModal: jest.fn() },
  videoModalContext: { openModal: jest.fn() }
} as unknown as ApiGatewayHandlerContext)

const flushPromises = async (): Promise<void> => {
  await new Promise(resolve => setTimeout(resolve, 0))
}

const asNever = (value: unknown): never => value as never

describe('handler registry', () => {
  it('registers every gateway event type via initializeHandlers', () => {
    initializeHandlers()

    Object.values(ApiGatewayEventType).forEach((type) => {
      expect(getApiGatewayHandler(type)).toBeDefined()
    })
  })

  it('warns when a handler is overwritten and serves the new one afterwards', () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
    const replacement = jest.fn()

    registerApiGatewayHandler(ApiGatewayEventType.openLinkModal, replacement)

    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('openLinkModal'))
    expect(getApiGatewayHandler(ApiGatewayEventType.openLinkModal)).toBe(replacement)
    warnSpy.mockRestore()

    // restore the real handler for the other tests
    registerApiGatewayHandler(ApiGatewayEventType.openLinkModal, openLinkModalHandler)
  })

  it('serves nothing for an unregistered type', () => {
    expect(getApiGatewayHandler('unknown' as ApiGatewayEventType)).toBeUndefined()
  })
})

describe('modal and selector handlers', () => {
  it('opens the element selector with the delivered config', () => {
    const context = buildContext()
    const config = { selected: ['a'] }

    openElementSelectorHandler(config as never, context)

    expect(context.elementSelectorHelper.setConfig).toHaveBeenCalledWith(config)
    expect(context.elementSelectorHelper.open).toHaveBeenCalledTimes(1)
  })

  it('triggers the upload modal with the delivered props', () => {
    const context = buildContext()
    const props = { targetFolder: 9 }

    openUploadModalHandler(props as never, context)

    expect(context.uploadModalContext.triggerUpload).toHaveBeenCalledWith(props)
  })

  it('opens the link modal with value and options', () => {
    const context = buildContext()

    openLinkModalHandler(asNever({ value: { text: 'x' }, options: { allowTarget: true } }), context)

    expect(context.linkModalContext.openModal).toHaveBeenCalledWith({ text: 'x' }, { allowTarget: true })
  })

  it('opens the crop modal with image id, crop and options', () => {
    const context = buildContext()

    openCropModalHandler(asNever({ imageId: 11, crop: { x: 1 }, options: { o: true } }), context)

    expect(context.cropModalContext.openModal).toHaveBeenCalledWith(11, { x: 1 }, { o: true })
  })

  it('opens the hotspot markers modal under a generated iframe modal id', () => {
    const context = buildContext()

    openHotspotMarkersModalHandler(asNever({ imageId: 12, hotspots: [], crop: null, options: undefined }), context)

    expect(context.hotspotMarkersModalContext.openModal).toHaveBeenCalledWith(
      expect.stringMatching(/^iframe-hotspot-modal-/),
      12,
      [],
      null,
      undefined
    )
  })

  it('opens the video modal with value and options', () => {
    const context = buildContext()

    openVideoModalHandler(asNever({ value: { type: 'youtube', data: 'abc' }, options: { allow: true } }), context)

    expect(context.videoModalContext.openModal).toHaveBeenCalledWith({ type: 'youtube', data: 'abc' }, { allow: true })
  })
})

describe('locateInTreeHandler', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    activePerspective = { id: 'perspective-1' }
  })

  it('warns and stays put without an active perspective', () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
    activePerspective = null

    locateInTreeHandler(asNever({ id: 7, elementType: 'asset' }), buildContext())

    expect(warnSpy).toHaveBeenCalledWith('No active perspective available for locate in tree')
    expect(mockDispatch).not.toHaveBeenCalled()
    warnSpy.mockRestore()
  })

  it('activates the owning tree widget and locates the node from the fetched tree location', async () => {
    mockInitiate.mockReturnValue(Promise.resolve({ data: { widgetId: 42, treeLevelData: [{ level: 0 }] } }))

    locateInTreeHandler(asNever({ id: 7, elementType: 'asset' }), buildContext())
    await flushPromises()

    expect(mockInitiate).toHaveBeenCalledWith(
      { id: 7, elementType: 'asset', perspectiveId: 'perspective-1' },
      { forceRefetch: true }
    )
    expect(mockDispatch).toHaveBeenCalledWith({ type: 'widget-manager/setActiveWidgetById', payload: '42' })
    expect(mockDispatch).toHaveBeenCalledWith({
      type: 'element-tree/locateInTree',
      payload: { treeId: '42', nodeId: '7', treeLevelData: [{ level: 0 }] }
    })
  })

  it('does nothing when the tree location request returns no data', async () => {
    mockInitiate.mockReturnValue(Promise.resolve({ data: undefined }))

    locateInTreeHandler(asNever({ id: 7, elementType: 'asset' }), buildContext())
    await flushPromises()

    // only the initiate action itself was dispatched
    expect(mockDispatch).toHaveBeenCalledTimes(1)
  })

  it('logs instead of throwing when the tree location request fails', async () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {})
    mockInitiate.mockReturnValue(Promise.reject(new Error('offline')))

    locateInTreeHandler(asNever({ id: 7, elementType: 'asset' }), buildContext())
    await flushPromises()

    expect(errorSpy).toHaveBeenCalledWith('Error locating element in tree:', expect.any(Error))
    errorSpy.mockRestore()
  })
})
