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
import { act, renderHook } from '@testing-library/react'
import { type AvailableColumn } from '@Pimcore/modules/element/listing/decorators/utils/column-configuration/context-layer/provider/available-columns/available-columns-provider'
import { BatchEditProvider } from '../batch-edit-provider'
import { useBatchEdit } from './use-batch-edit'

let mockContentLanguages: unknown = ['en', 'de']
jest.mock('@Pimcore/modules/auth/hooks/use-user', () => ({
  useUser: () => ({ contentLanguages: mockContentLanguages })
}))

const title = { key: 'title', group: ['metadata'], type: 'metadata.input', localizable: false } as unknown as AvailableColumn
const caption = { key: 'caption', group: ['metadata'], type: 'metadata.input', localizable: true } as unknown as AvailableColumn

const renderBatchEdit = (): ReturnType<typeof renderHook<ReturnType<typeof useBatchEdit>, unknown>> =>
  renderHook(() => useBatchEdit(), { wrapper: BatchEditProvider })

describe('useBatchEdit', () => {
  beforeEach(() => {
    mockContentLanguages = ['en', 'de']
  })

  it('starts with an empty list', () => {
    expect(renderBatchEdit().result.current.batchEdits).toEqual([])
  })

  describe('a non-localizable column', () => {
    it('is added once, as a language-neutral row with its own row id', () => {
      const { result } = renderBatchEdit()

      act(() => { result.current.addOrUpdateBatchEdit(title) })

      expect(result.current.batchEdits).toEqual([{ ...title, locale: null, rowId: expect.any(String) }])
    })

    it('replaces its existing row when picked again, keeping the row id', () => {
      const { result } = renderBatchEdit()
      act(() => { result.current.addOrUpdateBatchEdit(title) })
      const rowId = result.current.batchEdits[0].rowId

      const updatedTitle = { ...title, type: 'metadata.textarea' } as unknown as AvailableColumn
      act(() => { result.current.addOrUpdateBatchEdit(updatedTitle) })

      expect(result.current.batchEdits).toEqual([{ ...updatedTitle, locale: null, rowId }])
    })

    it('matches the existing row by key and group, so the same key in another group is a new row', () => {
      const { result } = renderBatchEdit()
      act(() => { result.current.addOrUpdateBatchEdit(title) })
      act(() => { result.current.addOrUpdateBatchEdit({ ...title, group: ['system'] } as unknown as AvailableColumn) })

      expect(result.current.batchEdits).toHaveLength(2)
    })
  })

  describe('a localizable column', () => {
    it('adds a row per pick for the next unused locale: language-neutral first, then the content languages', () => {
      const { result } = renderBatchEdit()

      act(() => { result.current.addOrUpdateBatchEdit(caption) })
      act(() => { result.current.addOrUpdateBatchEdit(caption) })
      act(() => { result.current.addOrUpdateBatchEdit(caption) })

      expect(result.current.batchEdits.map((edit) => edit.locale)).toEqual([null, 'en', 'de'])
      expect(new Set(result.current.batchEdits.map((edit) => edit.rowId)).size).toBe(3)
    })

    it('adds nothing once every locale has a row', () => {
      const { result } = renderBatchEdit()
      for (let i = 0; i < 4; i++) {
        act(() => { result.current.addOrUpdateBatchEdit(caption) })
      }

      expect(result.current.batchEdits).toHaveLength(3)
    })

    it('fills the gap a row left after its locale was changed', () => {
      const { result } = renderBatchEdit()
      act(() => { result.current.addOrUpdateBatchEdit(caption) })
      act(() => { result.current.updateLocale(result.current.batchEdits[0], 'de') })
      act(() => { result.current.addOrUpdateBatchEdit(caption) })

      expect(result.current.batchEdits.map((edit) => edit.locale)).toEqual(['de', null])
    })

    it('only offers the language-neutral row when the user has no content languages', () => {
      mockContentLanguages = undefined
      const { result } = renderBatchEdit()

      act(() => { result.current.addOrUpdateBatchEdit(caption) })
      act(() => { result.current.addOrUpdateBatchEdit(caption) })

      expect(result.current.batchEdits.map((edit) => edit.locale)).toEqual([null])
    })
  })

  it('changes the locale of exactly one row', () => {
    const { result } = renderBatchEdit()
    act(() => { result.current.addOrUpdateBatchEdit(caption) })
    act(() => { result.current.addOrUpdateBatchEdit(caption) })

    act(() => { result.current.updateLocale(result.current.batchEdits[1], null) })

    expect(result.current.batchEdits.map((edit) => edit.locale)).toEqual([null, null])
  })

  it('removes exactly one row', () => {
    const { result } = renderBatchEdit()
    act(() => { result.current.addOrUpdateBatchEdit(caption) })
    act(() => { result.current.addOrUpdateBatchEdit(caption) })
    const [first, second] = result.current.batchEdits

    act(() => { result.current.removeBatchEdit(first) })

    expect(result.current.batchEdits).toEqual([second])
  })

  it('resets the list', () => {
    const { result } = renderBatchEdit()
    act(() => { result.current.addOrUpdateBatchEdit(title) })
    act(() => { result.current.addOrUpdateBatchEdit(caption) })

    act(() => { result.current.resetBatchEdits() })

    expect(result.current.batchEdits).toEqual([])
  })
})
