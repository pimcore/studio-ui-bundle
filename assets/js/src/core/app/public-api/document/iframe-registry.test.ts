/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { iframeDocumentEditorRegistry } from './iframe-registry'
import { type IframeRef } from '@Pimcore/components/iframe/iframe'

const iframeRef = (): React.RefObject<IframeRef> => ({
  current: {
    reload: jest.fn(),
    setReloading: jest.fn(),
    setReady: jest.fn(),
    getIframeElement: () => null,
    getElementRef: () => ({ current: null })
  }
})

const attachIframe = (documentId: number): HTMLIFrameElement => {
  const iframe = document.createElement('iframe')
  document.body.appendChild(iframe)
  iframeDocumentEditorRegistry.register(documentId, iframe, iframeRef())
  return iframe
}

describe('iframeDocumentEditorRegistry', () => {
  let warnSpy: jest.SpyInstance
  let errorSpy: jest.SpyInstance

  beforeEach(() => {
    warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
    errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    iframeDocumentEditorRegistry.getAllRegisteredDocumentIds().forEach((id) => {
      iframeDocumentEditorRegistry.unregister(id)
    })
    document.body.innerHTML = ''
    warnSpy.mockRestore()
    errorSpy.mockRestore()
  })

  describe('registration', () => {
    it('refuses an iframe without a content window', () => {
      const detached = document.createElement('iframe')

      expect(() => {
        iframeDocumentEditorRegistry.register(7, detached, iframeRef())
      }).toThrow('Iframe for document 7 has no content window')
      expect(iframeDocumentEditorRegistry.isIframeRegistered(7)).toBe(false)
    })

    it('exposes the registered iframe, its window, its document and its ref', () => {
      const iframe = attachIframe(7)

      expect(iframeDocumentEditorRegistry.isIframeRegistered(7)).toBe(true)
      expect(iframeDocumentEditorRegistry.getIframe(7)).toBe(iframe)
      expect(iframeDocumentEditorRegistry.getContentWindow(7)).toBe(iframe.contentWindow)
      expect(iframeDocumentEditorRegistry.getIframeDocument(7)).toBe(iframe.contentDocument)
      expect(iframeDocumentEditorRegistry.getIframeRef(7)?.current?.reload).toBeDefined()
      expect(iframeDocumentEditorRegistry.getAllRegisteredDocumentIds()).toEqual([7])
    })

    it('answers with nothing for an unregistered document', () => {
      expect(iframeDocumentEditorRegistry.isIframeRegistered(99)).toBe(false)
      expect(iframeDocumentEditorRegistry.getIframe(99)).toBeUndefined()
      expect(iframeDocumentEditorRegistry.getContentWindow(99)).toBeUndefined()
      expect(iframeDocumentEditorRegistry.getIframeDocument(99)).toBeUndefined()
      expect(iframeDocumentEditorRegistry.getIframeRef(99)).toBeUndefined()
    })
  })

  describe('unregister', () => {
    it('unmounts the iframe app while the realm is still live', () => {
      const iframe = attachIframe(7)
      const unmount = jest.fn()
      ;(iframe.contentWindow as unknown as Record<string, unknown>).PimcoreDocumentEditor = { unmount }

      iframeDocumentEditorRegistry.unregister(7)

      expect(unmount).toHaveBeenCalledTimes(1)
      expect(iframeDocumentEditorRegistry.isIframeRegistered(7)).toBe(false)
    })

    it('still unregisters when the unmount call fails', () => {
      const iframe = attachIframe(7)
      ;(iframe.contentWindow as unknown as Record<string, unknown>).PimcoreDocumentEditor = {
        unmount: () => { throw new Error('realm gone') }
      }

      iframeDocumentEditorRegistry.unregister(7)

      expect(iframeDocumentEditorRegistry.isIframeRegistered(7)).toBe(false)
      expect(warnSpy).toHaveBeenCalled()
    })

    it('copes with an iframe that never exposed the editor api, and with unknown ids', () => {
      attachIframe(7)

      expect(() => {
        iframeDocumentEditorRegistry.unregister(7)
        iframeDocumentEditorRegistry.unregister(99)
      }).not.toThrow()
    })
  })

  describe('document editor api access', () => {
    it('returns the api exposed by the iframe realm', () => {
      const iframe = attachIframe(7)
      const api = { documentEditable: {} }
      ;(iframe.contentWindow as unknown as Record<string, unknown>).PimcoreDocumentEditor = api

      expect(iframeDocumentEditorRegistry.getDocumentEditorApi(7)).toBe(api)
    })

    it('reports a registered iframe whose api is not available yet', () => {
      attachIframe(7)

      expect(() => iframeDocumentEditorRegistry.getDocumentEditorApi(7))
        .toThrow('Document editor API not available in iframe for document ID 7')
    })

    it('throws for an unregistered document', () => {
      expect(() => iframeDocumentEditorRegistry.getDocumentEditorApi(99)).toThrow()
    })
  })

  describe('ready state', () => {
    it('starts not ready and runs queued callbacks once marked as ready', () => {
      attachIframe(7)
      const first = jest.fn()
      const second = jest.fn()

      expect(iframeDocumentEditorRegistry.isIframeReady(7)).toBe(false)
      iframeDocumentEditorRegistry.onReady(7, first)
      iframeDocumentEditorRegistry.onReady(7, second)
      expect(first).not.toHaveBeenCalled()

      iframeDocumentEditorRegistry.markAsReady(7)

      expect(iframeDocumentEditorRegistry.isIframeReady(7)).toBe(true)
      expect(first).toHaveBeenCalledTimes(1)
      expect(second).toHaveBeenCalledTimes(1)
    })

    it('runs a callback immediately when the iframe is already ready', () => {
      attachIframe(7)
      iframeDocumentEditorRegistry.markAsReady(7)

      const callback = jest.fn()
      iframeDocumentEditorRegistry.onReady(7, callback)

      expect(callback).toHaveBeenCalledTimes(1)
    })

    it('keeps the other callbacks running when one of them fails', () => {
      attachIframe(7)
      const failing = jest.fn(() => { throw new Error('listener broke') })
      const following = jest.fn()
      iframeDocumentEditorRegistry.onReady(7, failing)
      iframeDocumentEditorRegistry.onReady(7, following)

      iframeDocumentEditorRegistry.markAsReady(7)

      expect(following).toHaveBeenCalledTimes(1)
      expect(errorSpy).toHaveBeenCalled()
    })

    it('swallows a failure of an immediately executed callback', () => {
      attachIframe(7)
      iframeDocumentEditorRegistry.markAsReady(7)

      expect(() => {
        iframeDocumentEditorRegistry.onReady(7, () => { throw new Error('listener broke') })
      }).not.toThrow()
      expect(errorSpy).toHaveBeenCalled()
    })

    it('runs queued callbacks only once, even when marked as ready twice', () => {
      attachIframe(7)
      const callback = jest.fn()
      iframeDocumentEditorRegistry.onReady(7, callback)

      iframeDocumentEditorRegistry.markAsReady(7)
      iframeDocumentEditorRegistry.markAsReady(7)

      expect(callback).toHaveBeenCalledTimes(1)
    })

    it('ignores readiness of unknown documents but refuses callbacks for them', () => {
      expect(() => { iframeDocumentEditorRegistry.markAsReady(99) }).not.toThrow()
      expect(iframeDocumentEditorRegistry.isIframeReady(99)).toBe(false)
      expect(() => { iframeDocumentEditorRegistry.onReady(99, jest.fn()) }).toThrow('No iframe found for document ID 99')
    })

    it('resets the ready state when the same document registers a new iframe', () => {
      attachIframe(7)
      iframeDocumentEditorRegistry.markAsReady(7)

      attachIframe(7)

      expect(iframeDocumentEditorRegistry.isIframeReady(7)).toBe(false)
    })
  })
})
