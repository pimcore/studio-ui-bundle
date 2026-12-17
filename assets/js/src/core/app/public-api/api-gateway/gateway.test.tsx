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

import { ApiGateway } from './gateway'
import { ApiGatewayEvent, API_GATEWAY_EVENT } from './api-gateway-event'
import { registerApiGatewayHandler } from './registry/handler-registry'
import { ApiGatewayEventType } from './types/event-types'

const elementSelectorHelper = { name: 'elementSelectorHelper' }
jest.mock('@Pimcore/modules/element/element-selector/provider/element-selector/use-element-selector-helper', () => ({
  useElementSelectorHelper: () => elementSelectorHelper
}))

const uploadModalContext = { name: 'uploadModalContext' }
jest.mock('@Pimcore/components/modal-upload/provider/upload-modal-provider/use-upload-modal-context', () => ({
  useUploadModalContext: () => uploadModalContext
}))

const linkModalContext = { name: 'linkModalContext' }
jest.mock('@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/components/link/provider/use-link-modal-context', () => ({
  useLinkModalContext: () => linkModalContext
}))

const cropModalContext = { name: 'cropModalContext' }
jest.mock('@Pimcore/modules/element/components/crop-modal/provider/use-crop-modal-context', () => ({
  useCropModalContext: () => cropModalContext
}))

const hotspotMarkersModalContext = { name: 'hotspotMarkersModalContext' }
jest.mock('@Pimcore/modules/element/components/hotspot-markers-modal/provider/use-hotspot-markers-modal-context', () => ({
  useHotspotMarkersModalContext: () => hotspotMarkersModalContext
}))

const videoModalContext = { name: 'videoModalContext' }
jest.mock('@Pimcore/modules/element/components/video-modal/provider/use-video-modal-context', () => ({
  useVideoModalContext: () => videoModalContext
}))

const mockInitializeHandlers = jest.fn()
jest.mock('./handlers', () => ({
  initializeHandlers: () => { mockInitializeHandlers() }
}))

const asNever = (value: unknown): never => value as never

describe('ApiGateway', () => {
  let warnSpy: jest.SpyInstance
  let errorSpy: jest.SpyInstance

  beforeEach(() => {
    jest.clearAllMocks()
    warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
    errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    warnSpy.mockRestore()
    errorSpy.mockRestore()
  })

  it('initializes the handlers on mount and renders nothing', () => {
    const { container } = render(<ApiGateway />)

    expect(mockInitializeHandlers).toHaveBeenCalledTimes(1)
    expect(container.firstChild).toBeNull()
  })

  it('routes a gateway event to its handler with the full modal context', () => {
    const handler = jest.fn()
    registerApiGatewayHandler(ApiGatewayEventType.openCropModal, handler)
    render(<ApiGateway />)

    window.dispatchEvent(new ApiGatewayEvent(ApiGatewayEventType.openCropModal, asNever({ imageId: 11 })))

    expect(handler).toHaveBeenCalledWith({ imageId: 11 }, {
      elementSelectorHelper,
      uploadModalContext,
      linkModalContext,
      cropModalContext,
      hotspotMarkersModalContext,
      videoModalContext
    })
  })

  it('warns about a gateway event type without a handler', () => {
    render(<ApiGateway />)

    window.dispatchEvent(new ApiGatewayEvent('unhandledType' as ApiGatewayEventType, asNever({})))

    expect(warnSpy).toHaveBeenCalledWith('No handler registered for API event type: unhandledType')
  })

  it('warns about a foreign event on the gateway channel and does not handle it', () => {
    const handler = jest.fn()
    registerApiGatewayHandler(ApiGatewayEventType.openVideoModal, handler)
    render(<ApiGateway />)

    window.dispatchEvent(new CustomEvent(API_GATEWAY_EVENT, {
      detail: { type: ApiGatewayEventType.openVideoModal, payload: {} }
    }))

    expect(warnSpy).toHaveBeenCalledWith('Received non-ApiGatewayEvent on API gateway listener')
    expect(handler).not.toHaveBeenCalled()
  })

  it('logs a failing handler instead of letting the event crash', () => {
    registerApiGatewayHandler(ApiGatewayEventType.openUploadModal, () => {
      throw new Error('handler broke')
    })
    render(<ApiGateway />)

    expect(() => {
      window.dispatchEvent(new ApiGatewayEvent(ApiGatewayEventType.openUploadModal, asNever({})))
    }).not.toThrow()
    expect(errorSpy).toHaveBeenCalledWith(
      'Error handling API gateway event of type openUploadModal:',
      expect.any(Error)
    )
  })

  it('stops listening once unmounted', () => {
    const handler = jest.fn()
    registerApiGatewayHandler(ApiGatewayEventType.locateInTree, handler)
    const { unmount } = render(<ApiGateway />)
    unmount()

    window.dispatchEvent(new ApiGatewayEvent(ApiGatewayEventType.locateInTree, { id: 1, elementType: 'asset' }))

    expect(handler).not.toHaveBeenCalled()
  })
})
