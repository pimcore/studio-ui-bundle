/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { renderHook } from '@testing-library/react'
import { type ElementType } from '@Pimcore/types/enums/element/element-type'
import { useGlobalContextIdentifiers } from './use-global-context-identifiers'

interface Context { config: { id: number, contextIdentifiers?: unknown } }

const mockContexts: Record<'asset' | 'dataObject' | 'document', { context: Context | undefined, setContext: jest.Mock }> = {
  asset: { context: undefined, setContext: jest.fn() },
  dataObject: { context: undefined, setContext: jest.fn() },
  document: { context: undefined, setContext: jest.fn() }
}

// The global element contexts live in the redux store.
jest.mock('@Pimcore/modules/asset/hooks/use-global-asset-context', () => ({
  useGlobalAssetContext: () => mockContexts.asset
}))
jest.mock('@Pimcore/modules/data-object/hooks/use-global-data-object-context', () => ({
  useGlobalDataObjectContext: () => mockContexts.dataObject
}))
jest.mock('@Pimcore/modules/document/hooks/use-global-document-context', () => ({
  useGlobalDocumentContext: () => mockContexts.document
}))

const identifiers = (type: string, tags: string[], selectedElements?: unknown[]): Context => ({
  config: { id: 4, contextIdentifiers: { type, subType: 'folder', tags, ...(selectedElements !== undefined ? { selectedElements } : {}) } }
})

const row = (id: number, columns: Record<string, string>): { id: number, columns: Array<{ key: string, value: string }> } => ({
  id,
  columns: Object.entries(columns).map(([key, value]) => ({ key, value }))
})

const run = (elementType: ElementType, data: unknown, selectedRows?: Record<string, boolean>): void => {
  renderHook(() => { useGlobalContextIdentifiers({ data, selectedRows, elementType }) })
}

describe('useGlobalContextIdentifiers', () => {
  beforeEach(() => {
    for (const entry of Object.values(mockContexts)) {
      entry.context = undefined
      entry.setContext.mockClear()
    }
  })

  describe('with a selection', () => {
    it('adds a lower-cased selection tag per asset type and records the selected elements', () => {
      mockContexts.asset.context = identifiers('asset', ['asset', 'asset_grid'])

      run('asset', [row(7, { type: 'Image' }), row(8, { type: 'image' }), row(9, { type: 'video' })], { 7: true, 8: true, 9: true })

      expect(mockContexts.asset.setContext).toHaveBeenCalledWith({
        id: 4,
        contextIdentifiers: {
          type: 'asset',
          subType: 'folder',
          tags: ['asset', 'asset_grid', 'asset_image_selection', 'asset_video_selection'],
          selectedElements: [{ id: 7, type: 'asset' }, { id: 8, type: 'asset' }, { id: 9, type: 'asset' }]
        }
      })
    })

    it('replaces the selection tags of a previous selection', () => {
      mockContexts.asset.context = identifiers('asset', ['asset', 'asset_video_selection'], [{ id: 9, type: 'asset' }])

      run('asset', [row(7, { type: 'image' })], { 7: true })

      expect(mockContexts.asset.setContext.mock.calls[0][0].contextIdentifiers.tags).toEqual(['asset', 'asset_image_selection'])
    })

    it('keys data objects by class name, in the data-object context', () => {
      mockContexts.dataObject.context = identifiers('object', ['object'])

      run('data-object', [row(3, { type: 'object', classname: 'Car' })], { 3: true })

      expect(mockContexts.dataObject.setContext.mock.calls[0][0].contextIdentifiers.tags).toEqual(['object', 'object_car_selection'])
      expect(mockContexts.asset.setContext).not.toHaveBeenCalled()
    })

    it('keys documents by type, in the document context', () => {
      mockContexts.document.context = identifiers('document', ['document'])

      run('document', [row(3, { type: 'page' })], { 3: true })

      expect(mockContexts.document.setContext.mock.calls[0][0].contextIdentifiers.tags).toEqual(['document', 'document_page_selection'])
    })

    it('does not update when the selected elements are unchanged', () => {
      mockContexts.asset.context = identifiers('asset', ['asset', 'asset_video_selection'], [{ id: 7, type: 'asset' }])

      // Row 7 is an image now, yet the selection is the same, so the stale video tag stays.
      run('asset', [row(7, { type: 'image' })], { 7: true })

      expect(mockContexts.asset.setContext).not.toHaveBeenCalled()
    })

    it('leaves the context untouched when no selected row has a type to tag', () => {
      mockContexts.asset.context = identifiers('asset', ['asset', 'asset_video_selection'], [{ id: 9, type: 'asset' }])

      run('asset', [row(7, { type: 'image' })], { 42: true })

      expect(mockContexts.asset.setContext).not.toHaveBeenCalled()
    })
  })

  describe('without a selection', () => {
    it('drops the selection tags', () => {
      mockContexts.asset.context = identifiers('asset', ['asset', 'asset_grid', 'asset_image_selection'], [{ id: 7, type: 'asset' }])

      run('asset', [row(7, { type: 'image' })], {})

      expect(mockContexts.asset.setContext).toHaveBeenCalledWith({
        id: 4,
        contextIdentifiers: {
          type: 'asset',
          subType: 'folder',
          tags: ['asset', 'asset_grid'],
          selectedElements: [{ id: 7, type: 'asset' }]
        }
      })
    })

    it('treats missing selected rows as no selection', () => {
      mockContexts.asset.context = identifiers('asset', ['asset', 'asset_image_selection'])

      run('asset', [row(7, { type: 'image' })])

      expect(mockContexts.asset.setContext.mock.calls[0][0].contextIdentifiers.tags).toEqual(['asset'])
    })

    it('does nothing when there are no selection tags', () => {
      mockContexts.asset.context = identifiers('asset', ['asset', 'asset_grid'])

      run('asset', [row(7, { type: 'image' })], {})

      expect(mockContexts.asset.setContext).not.toHaveBeenCalled()
    })
  })

  describe('does nothing', () => {
    it.each([
      ['without data', undefined],
      ['for an empty page', []]
    ])('%s', (_label, data) => {
      mockContexts.asset.context = identifiers('asset', ['asset', 'asset_image_selection'])

      run('asset', data, {})

      expect(mockContexts.asset.setContext).not.toHaveBeenCalled()
    })

    it('without a global context for the element type', () => {
      run('asset', [row(7, { type: 'image' })], { 7: true })

      expect(mockContexts.asset.setContext).not.toHaveBeenCalled()
    })

    it('when the context carries no context identifiers', () => {
      mockContexts.asset.context = { config: { id: 4 } }

      run('asset', [row(7, { type: 'image' })], { 7: true })

      expect(mockContexts.asset.setContext).not.toHaveBeenCalled()
    })
  })
})
