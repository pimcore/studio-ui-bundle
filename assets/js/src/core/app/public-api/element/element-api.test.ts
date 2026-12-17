/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { type ElementType } from '@Pimcore/types/enums/element/element-type'

import { elementApi, elementOpeningService } from './element-api'
import { API_GATEWAY_EVENT, type ApiGatewayEvent, type ApiGatewayEventType } from '@Pimcore/app/public-api/api-gateway'

const mockOpenAsset = jest.fn(async (_config: unknown) => {})
jest.mock('@Pimcore/modules/asset/services/asset-opening-service', () => ({
  assetOpeningService: { openAsset: async (config: unknown) => { await mockOpenAsset(config) } }
}))

const mockOpenDocument = jest.fn(async (_config: unknown) => {})
jest.mock('@Pimcore/modules/document/services/document-opening-service', () => ({
  documentOpeningService: { openDocument: async (config: unknown) => { await mockOpenDocument(config) } }
}))

const mockOpenDataObject = jest.fn(async (_config: unknown) => {})
jest.mock('@Pimcore/modules/data-object/services/data-object-opening-service', () => ({
  dataObjectOpeningService: { openDataObject: async (config: unknown) => { await mockOpenDataObject(config) } }
}))

const mockGetPimcoreStudioApi = jest.fn()
jest.mock('@Pimcore/app/public-api/helpers/api-helper', () => ({
  getPimcoreStudioApi: () => mockGetPimcoreStudioApi()
}))

let inIframe = false
jest.mock('@Pimcore/utils/iframe', () => ({
  isInIframe: () => inIframe
}))

jest.mock('@Pimcore/modules/element/element-selector/provider/element-selector/without-custom-tabs', () => ({
  withoutCustomTabs: (config: Record<string, unknown>) => ({ ...config, stripped: 'all' }),
  withoutForeignCustomTabs: (config: Record<string, unknown>) => ({ ...config, stripped: 'foreign' })
}))

// keep the event class and the event types real without pulling the gateway component through the barrel
jest.mock('@Pimcore/app/public-api/api-gateway', () => ({
  ...jest.requireActual('@Pimcore/app/public-api/api-gateway/api-gateway-event'),
  ...jest.requireActual('@Pimcore/app/public-api/api-gateway/types/event-types')
}))

const dispatchedEvents: Array<ApiGatewayEvent<ApiGatewayEventType>> = []
const captureEvent = (event: Event): void => {
  dispatchedEvents.push(event as ApiGatewayEvent<ApiGatewayEventType>)
}

const asNever = (value: unknown): never => value as never

describe('element public api', () => {
  let errorSpy: jest.SpyInstance
  let warnSpy: jest.SpyInstance

  beforeEach(() => {
    jest.clearAllMocks()
    inIframe = false
    dispatchedEvents.length = 0
    window.addEventListener(API_GATEWAY_EVENT, captureEvent)
    errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {})
    warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    window.removeEventListener(API_GATEWAY_EVENT, captureEvent)
    errorSpy.mockRestore()
    warnSpy.mockRestore()
  })

  describe('opening elements', () => {
    it.each([
      ['asset', mockOpenAsset],
      ['document', mockOpenDocument],
      ['data-object', mockOpenDataObject]
    ])('routes openElement to the %s opening service', async (type, serviceMock) => {
      await elementApi.openElement(5, type as ElementType)

      expect(serviceMock).toHaveBeenCalledWith({ id: 5 })
    })

    it('warns about an unknown element type without opening anything', async () => {
      await elementOpeningService.openElement(5, 'folder' as ElementType)

      expect(warnSpy).toHaveBeenCalledWith('Unknown element type: folder')
      expect(mockOpenAsset).not.toHaveBeenCalled()
      expect(mockOpenDocument).not.toHaveBeenCalled()
      expect(mockOpenDataObject).not.toHaveBeenCalled()
    })

    it('opens the single element types directly', async () => {
      await elementApi.openAsset(1)
      await elementApi.openDocument(2)
      await elementApi.openDataObject(3)

      expect(mockOpenAsset).toHaveBeenCalledWith({ id: 1 })
      expect(mockOpenDocument).toHaveBeenCalledWith({ id: 2 })
      expect(mockOpenDataObject).toHaveBeenCalledWith({ id: 3 })
    })
  })

  describe('element selector', () => {
    it('delegates to the parent window api with all custom tabs stripped when inside an iframe', () => {
      inIframe = true
      const openElementSelector = jest.fn()
      mockGetPimcoreStudioApi.mockReturnValue({ element: { openElementSelector } })

      elementApi.openElementSelector(asNever({ selected: ['a'] }))

      expect(openElementSelector).toHaveBeenCalledWith({ selected: ['a'], stripped: 'all' })
      expect(dispatchedEvents).toHaveLength(0)
    })

    it('dispatches a gateway event with only foreign custom tabs stripped in the parent window itself', () => {
      mockGetPimcoreStudioApi.mockReturnValue({ element: {} })

      elementApi.openElementSelector(asNever({ selected: ['a'] }))

      expect(dispatchedEvents).toHaveLength(1)
      expect(dispatchedEvents[0].eventType).toBe('openElementSelector')
      expect(dispatchedEvents[0].payload).toEqual({ selected: ['a'], stripped: 'foreign' })
    })

    it('logs instead of throwing when the studio api is unavailable', () => {
      mockGetPimcoreStudioApi.mockImplementation(() => { throw new Error('gone') })

      expect(() => { elementApi.openElementSelector(asNever({})) }).not.toThrow()
      expect(errorSpy).toHaveBeenCalled()
      expect(dispatchedEvents).toHaveLength(0)
    })
  })

  describe('modal openers', () => {
    const modalCases = [
      ['openUploadModal', { targetFolder: 9 }],
      ['openLinkModal', { value: { text: 'link' } }],
      ['openCropModal', { imageId: 11 }],
      ['openHotspotMarkersModal', { imageId: 12 }],
      ['openVideoModal', { value: { type: 'youtube', data: 'abc' } }]
    ] as const

    it.each(modalCases)('%s delegates to the parent window api inside an iframe', (method, props) => {
      inIframe = true
      const parentMethod = jest.fn()
      mockGetPimcoreStudioApi.mockReturnValue({ element: { [method]: parentMethod } })

      elementApi[method](props as never)

      expect(parentMethod).toHaveBeenCalledWith(props)
      expect(dispatchedEvents).toHaveLength(0)
    })

    it.each(modalCases)('%s dispatches a gateway event in the parent window itself', (method, props) => {
      elementApi[method](props as never)

      expect(mockGetPimcoreStudioApi).not.toHaveBeenCalled()
      expect(dispatchedEvents).toHaveLength(1)
      expect(dispatchedEvents[0].eventType).toBe(method)
      expect(dispatchedEvents[0].payload).toEqual(props)
    })

    it('logs instead of throwing when the parent window api fails', () => {
      inIframe = true
      mockGetPimcoreStudioApi.mockImplementation(() => { throw new Error('gone') })

      expect(() => { elementApi.openUploadModal(asNever({})) }).not.toThrow()
      expect(errorSpy).toHaveBeenCalled()
    })
  })

  describe('locate in tree', () => {
    it('delegates to the parent window api inside an iframe', () => {
      inIframe = true
      const locateInTree = jest.fn()
      mockGetPimcoreStudioApi.mockReturnValue({ element: { locateInTree } })

      elementApi.locateInTree(5, 'asset')

      expect(locateInTree).toHaveBeenCalledWith(5, 'asset')
      expect(dispatchedEvents).toHaveLength(0)
    })

    it('dispatches a gateway event in the parent window itself', () => {
      mockGetPimcoreStudioApi.mockReturnValue({ element: {} })

      elementApi.locateInTree(5, 'document')

      expect(dispatchedEvents).toHaveLength(1)
      expect(dispatchedEvents[0].eventType).toBe('locateInTree')
      expect(dispatchedEvents[0].payload).toEqual({ id: 5, elementType: 'document' })
    })

    it('logs instead of throwing when the studio api is unavailable', () => {
      mockGetPimcoreStudioApi.mockImplementation(() => { throw new Error('gone') })

      expect(() => { elementApi.locateInTree(5, 'asset') }).not.toThrow()
      expect(errorSpy).toHaveBeenCalled()
      expect(dispatchedEvents).toHaveLength(0)
    })
  })
})
