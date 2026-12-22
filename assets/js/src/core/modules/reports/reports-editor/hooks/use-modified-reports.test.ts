/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { act, renderHook } from '@testing-library/react'
import { useModifiedReports } from './use-modified-reports'

describe('useModifiedReports', () => {
  it('marks reports as modified and unmodified', () => {
    const { result } = renderHook(() => useModifiedReports())

    act(() => {
      result.current.setReportModified('a', true)
      result.current.setReportModified('b', true)
    })

    expect(result.current.modifiedReports).toEqual(['a', 'b'])

    act(() => {
      result.current.setReportModified('a', false)
    })

    expect(result.current.modifiedReports).toEqual(['b'])
  })

  // Tabs report their state independently: an update must not drop a report another tab marked meanwhile.
  it('keeps every report marked in the same batch', () => {
    const { result } = renderHook(() => useModifiedReports())

    act(() => {
      result.current.setReportModified('a', true)
      result.current.setReportModified('b', true)
      result.current.setReportModified('c', true)
      result.current.setReportModified('b', false)
    })

    expect(result.current.modifiedReports).toEqual(['a', 'c'])
  })

  // Every report tab reports its state on mount: an unchanged state must keep the list, so the tab items stay the same.
  it('keeps the same list when the state does not change', () => {
    const { result } = renderHook(() => useModifiedReports())

    act(() => {
      result.current.setReportModified('a', true)
    })

    const list = result.current.modifiedReports

    act(() => {
      result.current.setReportModified('a', true)
      result.current.setReportModified('b', false)
    })

    expect(result.current.modifiedReports).toBe(list)
  })

  it('keeps the setter stable across renders', () => {
    const { result } = renderHook(() => useModifiedReports())
    const setter = result.current.setReportModified

    act(() => {
      result.current.setReportModified('a', true)
    })

    expect(result.current.setReportModified).toBe(setter)
  })
})
