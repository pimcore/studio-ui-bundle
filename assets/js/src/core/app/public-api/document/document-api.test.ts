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

import type * as DocumentApiModule from './document-api'
import { type IframeRef } from '@Pimcore/components/iframe/iframe'

const saveDocument = jest.fn(async (documentId: number, task: string) => {})
let mockSettings: Record<string, any> = {}
let mockSelectedDocument: unknown
let mockHighlight = false
const mockDispatch = jest.fn()

// jsdom has no structuredClone; mirror the browser behavior closely enough for plain data
if (typeof globalThis.structuredClone === 'undefined') {
  (globalThis as { structuredClone?: (value: unknown) => unknown }).structuredClone =
    (value: unknown) => JSON.parse(JSON.stringify(value))
}

jest.mock('@Pimcore/app/store', () => ({
  store: { dispatch: (action: unknown) => mockDispatch(action), getState: () => ({}) }
}))

jest.mock('@Pimcore/modules/app/settings/settings-slice', () => ({
  getSettings: () => mockSettings
}))

jest.mock('@Pimcore/modules/document/document-draft-slice', () => ({
  markDocumentEditablesAsModified: (documentId: number) => ({ type: 'draft/markModified', payload: documentId }),
  selectDocumentById: () => mockSelectedDocument
}))

jest.mock('@Pimcore/modules/document/document-editor-slice', () => ({
  setDocumentAreablockTypes: (payload: unknown) => ({ type: 'editor/setAreablockTypes', payload }),
  mergeDocumentAreablockTypes: (payload: unknown) => ({ type: 'editor/mergeAreablockTypes', payload }),
  setDocumentTimeSliderVisible: (payload: unknown) => ({ type: 'editor/setTimeSliderVisible', payload }),
  setDocumentHighlightEditables: (payload: unknown) => ({ type: 'editor/setHighlightEditables', payload }),
  selectDocumentHighlightEditables: () => mockHighlight
}))

jest.mock('@Pimcore/modules/document/services', () => ({
  documentSaveService: { saveDocument: async (documentId: number, task: string) => { await saveDocument(documentId, task) } },
  SaveTaskType: { AutoSave: 'autoSave' }
}))

type DocumentApi = typeof DocumentApiModule

const loadModule = async (): Promise<DocumentApi> => {
  let module: DocumentApi | undefined
  await jest.isolateModulesAsync(async () => {
    module = await import('./document-api')
  })

  return module!
}

const registerIframe = (module: DocumentApi, documentId: number): IframeRef => {
  const iframe = document.createElement('iframe')
  document.body.appendChild(iframe)

  const iframeRef: IframeRef = {
    reload: jest.fn(),
    setReloading: jest.fn(),
    setReady: jest.fn(),
    getIframeElement: () => iframe,
    getElementRef: () => ({ current: iframe })
  }

  module.documentApi.registerIframe(documentId, iframe, { current: iframeRef })

  return iframeRef
}

const flushPromises = async (): Promise<void> => {
  await new Promise(resolve => setTimeout(resolve, 0))
}

describe('documentApi.triggerSaveAndReload', () => {
  beforeEach(() => {
    saveDocument.mockClear()
    document.body.innerHTML = ''
  })

  it('reloads the iframe without saving when the document has not been edited', async () => {
    const module = await loadModule()
    const iframeRef = registerIframe(module, 7)

    module.documentApi.triggerSaveAndReload(7)
    await flushPromises()

    expect(saveDocument).not.toHaveBeenCalled()
    expect(iframeRef.reload).toHaveBeenCalledTimes(1)
    expect(iframeRef.setReloading).not.toHaveBeenCalledWith(true)
  })

  it('saves the document before reloading once it has been edited', async () => {
    const module = await loadModule()
    const iframeRef = registerIframe(module, 7)

    module.documentApi.triggerValueChange(7, 'content:1.headline', { data: 'Hello' })
    module.documentApi.triggerSaveAndReload(7)
    await flushPromises()

    expect(saveDocument).toHaveBeenCalledWith(7, 'autoSave')
    expect(iframeRef.setReloading).toHaveBeenCalledWith(true)
    expect(iframeRef.reload).toHaveBeenCalledTimes(1)
  })

  it('keeps the reload-only path for later refreshes after the save flushed the edits', async () => {
    const module = await loadModule()
    const iframeRef = registerIframe(module, 7)

    module.documentApi.triggerValueChange(7, 'content:1.headline', { data: 'Hello' })
    module.documentApi.triggerSaveAndReload(7)
    await flushPromises()
    saveDocument.mockClear()

    module.documentApi.triggerSaveAndReload(7)
    await flushPromises()

    expect(saveDocument).not.toHaveBeenCalled()
    expect(iframeRef.reload).toHaveBeenCalledTimes(2)
  })
})

describe('documentApi.triggerValueChangeWithReload', () => {
  beforeEach(() => {
    saveDocument.mockClear()
    document.body.innerHTML = ''
  })

  it('saves immediately without the debounce and reloads', async () => {
    const module = await loadModule()
    const iframeRef = registerIframe(module, 7)

    module.documentApi.triggerValueChangeWithReload(7, 'content:1.image', { data: { id: 3 } })
    await flushPromises()

    expect(saveDocument).toHaveBeenCalledWith(7, 'autoSave')
    expect(iframeRef.setReloading).toHaveBeenCalledWith(true)
    expect(iframeRef.reload).toHaveBeenCalledTimes(1)
  })

  it('clears the reloading state and keeps the iframe when the save fails', async () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {})
    saveDocument.mockRejectedValueOnce(new Error('save refused'))
    const module = await loadModule()
    const iframeRef = registerIframe(module, 7)

    module.documentApi.triggerValueChangeWithReload(7, 'content:1.image', { data: { id: 3 } })
    await flushPromises()

    expect(iframeRef.setReloading).toHaveBeenCalledWith(true)
    expect(iframeRef.setReloading).toHaveBeenLastCalledWith(false)
    expect(iframeRef.reload).not.toHaveBeenCalled()
    expect(errorSpy).toHaveBeenCalled()
    errorSpy.mockRestore()
  })
})

describe('documentApi.triggerValueChange', () => {
  beforeEach(() => {
    jest.useFakeTimers()
    saveDocument.mockClear()
    document.body.innerHTML = ''
  })

  afterEach(() => {
    jest.useRealTimers()
    mockSettings = {}
  })

  it('auto-saves the document after an edit', async () => {
    mockSettings = { document_auto_save_interval: 60 }
    const module = await loadModule()
    registerIframe(module, 7)

    module.documentApi.triggerValueChange(7, 'content:1.headline', { data: 'Hello' })
    jest.runAllTimers()

    expect(saveDocument).toHaveBeenCalledWith(7, 'autoSave')
  })

  it('does not auto-save the document when the auto-save interval is 0', async () => {
    mockSettings = { document_auto_save_interval: 0 }
    const module = await loadModule()
    registerIframe(module, 7)

    module.documentApi.triggerValueChange(7, 'content:1.headline', { data: 'Hello' })
    jest.runAllTimers()

    expect(saveDocument).not.toHaveBeenCalled()
  })
})

describe('documentApi draft and editor state notifications', () => {
  beforeEach(() => {
    jest.useFakeTimers()
    mockDispatch.mockClear()
    mockSelectedDocument = undefined
    mockHighlight = false
    document.body.innerHTML = ''
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  it('marks the draft as modified on the next tick', async () => {
    const module = await loadModule()

    module.documentApi.markDraftAsModified(7)
    expect(mockDispatch).not.toHaveBeenCalled()

    jest.runAllTimers()
    expect(mockDispatch).toHaveBeenCalledWith({ type: 'draft/markModified', payload: 7 })
  })

  it('leaves a draft alone that already has editable changes', async () => {
    mockSelectedDocument = { changes: { documentEditable: true } }
    const module = await loadModule()

    module.documentApi.markDraftAsModified(7)
    jest.runAllTimers()

    expect(mockDispatch).not.toHaveBeenCalled()
  })

  it('stores areablock types as a clone severed from the iframe realm', async () => {
    const module = await loadModule()
    const areablockTypes = { groupA: [{ type: 'teaser' }] }

    module.documentApi.notifyAreablockTypes(7, 'areablock-1', areablockTypes as never)

    const action = mockDispatch.mock.calls[0][0] as { type: string, payload: { documentId: number, editableTypeId: string, areablockTypes: unknown } }
    expect(action.type).toBe('editor/setAreablockTypes')
    expect(action.payload.documentId).toBe(7)
    expect(action.payload.editableTypeId).toBe('areablock-1')
    expect(action.payload.areablockTypes).toEqual(areablockTypes)
    expect(action.payload.areablockTypes).not.toBe(areablockTypes)
  })

  it('merges areablock types the same way', async () => {
    const module = await loadModule()
    const areablockTypes = { groupB: [{ type: 'gallery' }] }

    module.documentApi.mergeAreablockTypes(7, 'areablock-1', areablockTypes as never)

    const action = mockDispatch.mock.calls[0][0] as { type: string, payload: { areablockTypes: unknown } }
    expect(action.type).toBe('editor/mergeAreablockTypes')
    expect(action.payload.areablockTypes).toEqual(areablockTypes)
    expect(action.payload.areablockTypes).not.toBe(areablockTypes)
  })

  it('notifies the time slider visibility', async () => {
    const module = await loadModule()

    module.documentApi.notifyTimeSliderVisible(7, true)

    expect(mockDispatch).toHaveBeenCalledWith({ type: 'editor/setTimeSliderVisible', payload: { documentId: 7, visible: true } })
  })

  it('reads the highlight state from the store', async () => {
    mockHighlight = true
    const module = await loadModule()

    expect(module.documentApi.getHighlightEditables(7)).toBe(true)
  })
})

describe('documentApi.setHighlightEditables', () => {
  beforeEach(() => {
    mockDispatch.mockClear()
    document.body.innerHTML = ''
  })

  it('dispatches the state and pushes it into the registered iframe', async () => {
    const module = await loadModule()
    registerIframe(module, 7)
    const setHighlightEditables = jest.fn()
    const iframe = document.querySelector('iframe')!
    ;(iframe.contentWindow as unknown as Record<string, unknown>).PimcoreDocumentEditor = {
      documentEditable: { setHighlightEditables }
    }

    module.documentApi.setHighlightEditables(7, true)

    expect(mockDispatch).toHaveBeenCalledWith({ type: 'editor/setHighlightEditables', payload: { documentId: 7, highlight: true } })
    expect(setHighlightEditables).toHaveBeenCalledWith(true)
  })

  it('keeps the dispatched state when the iframe push fails', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
    const module = await loadModule()
    registerIframe(module, 7) // no PimcoreDocumentEditor api in the iframe realm

    expect(() => { module.documentApi.setHighlightEditables(7, true) }).not.toThrow()

    expect(mockDispatch).toHaveBeenCalledWith({ type: 'editor/setHighlightEditables', payload: { documentId: 7, highlight: true } })
    expect(warnSpy).toHaveBeenCalled()
    warnSpy.mockRestore()
  })

  it('only dispatches when no iframe is registered', async () => {
    const module = await loadModule()

    expect(() => { module.documentApi.setHighlightEditables(99, true) }).not.toThrow()

    expect(mockDispatch).toHaveBeenCalledWith({ type: 'editor/setHighlightEditables', payload: { documentId: 99, highlight: true } })
  })
})

describe('documentApi iframe readiness', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
  })

  it('marks the iframe ready and notifies the iframe component', async () => {
    const module = await loadModule()
    const iframeRef = registerIframe(module, 7)

    expect(module.documentApi.isIframeReady(7)).toBe(false)
    expect(module.documentApi.isIframeAvailable(7)).toBe(true)

    module.documentApi.notifyIframeReady(7)

    expect(module.documentApi.isIframeReady(7)).toBe(true)
    expect(iframeRef.setReady).toHaveBeenCalledWith(true)
  })

  it('runs onReady callbacks once the iframe reports ready', async () => {
    const module = await loadModule()
    registerIframe(module, 7)
    const callback = jest.fn()

    module.documentApi.onReady(7, callback)
    expect(callback).not.toHaveBeenCalled()

    module.documentApi.notifyIframeReady(7)
    expect(callback).toHaveBeenCalledTimes(1)
  })

  it('unregisters the iframe completely', async () => {
    const module = await loadModule()
    registerIframe(module, 7)

    module.documentApi.unregisterIframe(7)

    expect(module.documentApi.isIframeAvailable(7)).toBe(false)
  })
})
