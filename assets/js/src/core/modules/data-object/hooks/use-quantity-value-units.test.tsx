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
import { Provider } from 'react-redux'
import { configureStore } from '@reduxjs/toolkit'
import { renderHook, waitFor } from '@testing-library/react'
import { api } from '@Pimcore/modules/data-object/unit-slice.gen'
import { useQuantityValueUnits } from './use-quantity-value-units'

const createStore = (): ReturnType<typeof configureStore> => configureStore({
  reducer: { [api.reducerPath]: api.reducer },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(api.middleware)
})

let mockStore: ReturnType<typeof createStore>
jest.mock('@sdk/app', () => ({
  useAppDispatch: () => mockStore.dispatch
}))

const units = [
  { id: 'cm', abbreviation: 'unit.cm', baseUnit: 'm' },
  { id: 'mm', abbreviation: 'unit.mm', baseUnit: 'm' },
  { id: 'kg', abbreviation: 'unit.kg', baseUnit: 'kg' },
  { id: 'piece', abbreviation: null, baseUnit: null },
  { id: 'box', abbreviation: '', baseUnit: null }
]

const getUrl = (input: RequestInfo | URL): string => input instanceof Request ? input.url : input.toString()

describe('useQuantityValueUnits', () => {
  const originalFetch = globalThis.fetch
  let fetchMock: jest.Mock

  beforeEach(() => {
    mockStore = createStore()
    fetchMock = jest.fn(async (input: Request) => {
      const body = getUrl(input).includes('/convert') ? { data: 25 } : { items: units, totalItems: units.length }
      return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
    })
    globalThis.fetch = fetchMock as unknown as typeof fetch
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  const renderUnits = async (): Promise<{ current: ReturnType<typeof useQuantityValueUnits> }> => {
    const { result } = renderHook(() => useQuantityValueUnits(), {
      wrapper: ({ children }) => <Provider store={ mockStore }>{children}</Provider>
    })
    await waitFor(() => { expect(result.current.getSelectOptions()).toHaveLength(units.length) })
    return result
  }

  describe('before the unit list has loaded', () => {
    it('offers no options, no conversion and echoes the unit id', async () => {
      fetchMock.mockImplementation(async () => await new Promise(() => {}))
      const { result } = renderHook(() => useQuantityValueUnits(), {
        wrapper: ({ children }) => <Provider store={ mockStore }>{children}</Provider>
      })

      expect(result.current.getSelectOptions()).toEqual([])
      expect(result.current.getAbbreviation('cm')).toBe('')
      expect(await result.current.convertValue('cm', 'mm', 1)).toBeNull()
    })
  })

  describe('select options', () => {
    it('labels each unit by its translated abbreviation, or its id when it has none', async () => {
      const result = await renderUnits()

      expect(result.current.getSelectOptions()).toEqual([
        { label: 'unit.cm', value: 'cm' },
        { label: 'unit.mm', value: 'mm' },
        { label: 'unit.kg', value: 'kg' },
        { label: 'piece', value: 'piece' },
        { label: '', value: 'box' }
      ])
    })

    it('is restricted to the valid units when given', async () => {
      const result = await renderUnits()

      expect(result.current.getSelectOptions(['kg', 'cm']).map((option) => option.value)).toEqual(['cm', 'kg'])
      expect(result.current.getSelectOptions([])).toEqual([])
    })
  })

  describe('abbreviation', () => {
    it('is the translated abbreviation', async () => {
      expect((await renderUnits()).current.getAbbreviation('kg')).toBe('unit.kg')
    })

    it.each(['piece', 'box', 'unknown'])('falls back to the id for %s', async (unitId) => {
      expect((await renderUnits()).current.getAbbreviation(unitId)).toBe(unitId)
    })
  })

  describe('conversion', () => {
    it('asks the API to convert between units sharing a base unit', async () => {
      const result = await renderUnits()

      expect(await result.current.convertValue('cm', 'mm', 2.5)).toBe(25)
      const request = fetchMock.mock.calls.map(([input]) => getUrl(input as Request)).find((url) => url.includes('/convert'))!
      expect(new URL(request, 'http://localhost').searchParams.toString()).toBe('fromUnitId=cm&toUnitId=mm&value=2.5')
    })

    it.each([
      ['different base units', 'cm', 'kg'],
      ['a unit without a base unit', 'piece', 'box'],
      ['an unknown source unit', 'inch', 'cm'],
      ['an unknown target unit', 'cm', 'inch']
    ])('does not convert between %s', async (_label, from, to) => {
      const result = await renderUnits()

      expect(await result.current.convertValue(from, to, 1)).toBeNull()
      expect(fetchMock.mock.calls.some(([input]) => getUrl(input as Request).includes('/convert'))).toBe(false)
    })

    it('returns null when the API answers without a value', async () => {
      const result = await renderUnits()
      fetchMock.mockImplementation(async () => new Response(JSON.stringify({}), { status: 200, headers: { 'Content-Type': 'application/json' } }))

      expect(await result.current.convertValue('cm', 'mm', 3)).toBeNull()
    })
  })
})
