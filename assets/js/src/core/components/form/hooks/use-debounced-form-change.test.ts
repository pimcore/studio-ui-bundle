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
import { useDebouncedFormChange } from './use-debounced-form-change'

const registry = { register: jest.fn(), unregister: jest.fn() }

jest.mock('@Pimcore/app/depency-injection', () => ({
  useInjection: () => registry
}))

describe('useDebouncedFormChange', () => {
  beforeEach(() => {
    jest.useFakeTimers()
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  it('passes on the changes of every field changed within the delay', () => {
    const onFormChange = jest.fn()
    const { result } = renderHook(() => useDebouncedFormChange(onFormChange, { delay: 500 }))

    act(() => {
      result.current.handleFormChange({ title: 'New title' }, { title: 'New title', description: '' })
      jest.advanceTimersByTime(100)
      result.current.handleFormChange({ description: 'New description' }, { title: 'New title', description: 'New description' })
      jest.advanceTimersByTime(500)
    })

    expect(onFormChange).toHaveBeenCalledTimes(1)
    expect(onFormChange).toHaveBeenCalledWith(
      { title: 'New title', description: 'New description' },
      { title: 'New title', description: 'New description' }
    )
  })

  it('passes on the changes of every field when flushed', () => {
    const onFormChange = jest.fn()
    const { result } = renderHook(() => useDebouncedFormChange(onFormChange, { delay: 500 }))

    act(() => {
      result.current.handleFormChange({ title: 'New title' }, { title: 'New title', description: '' })
      result.current.handleFormChange({ description: 'New description' }, { title: 'New title', description: 'New description' })
      result.current.flush()
    })

    expect(onFormChange).toHaveBeenCalledTimes(1)
    expect(onFormChange).toHaveBeenCalledWith(
      { title: 'New title', description: 'New description' },
      { title: 'New title', description: 'New description' }
    )
  })

  it('does not repeat earlier changes in the next window', () => {
    const onFormChange = jest.fn()
    const { result } = renderHook(() => useDebouncedFormChange(onFormChange, { delay: 500 }))

    act(() => {
      result.current.handleFormChange({ title: 'New title' }, { title: 'New title' })
      jest.advanceTimersByTime(500)
      result.current.handleFormChange({ description: 'New description' }, { title: 'New title', description: 'New description' })
      jest.advanceTimersByTime(500)
    })

    expect(onFormChange).toHaveBeenNthCalledWith(2, { description: 'New description' }, { title: 'New title', description: 'New description' })
  })
})
