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
import { act, render, screen } from '@testing-library/react'

const mockGetWidget = jest.fn()

jest.mock('@Pimcore/app/depency-injection', () => ({
  useInjection: () => ({ getWidget: mockGetWidget })
}))

jest.mock('@Pimcore/app/store', () => ({
  store: { subscribe: jest.fn(() => jest.fn()) }
}))

jest.mock('./tab-title-container', () => ({
  TabTitleContainer: ({ modified }: { modified: boolean }) => (
    <span data-testid="tab-title">{ modified ? 'dirty' : 'clean' }</span>
  )
}))

jest.mock('@Pimcore/app/config/services/service-ids', () => ({
  serviceIds: { widgetManager: 'widgetManager' }
}))

// eslint-disable-next-line import/first
import { TabTitleOuterContainer } from './tab-title-outer-container'
// eslint-disable-next-line import/first
import { store } from '@Pimcore/app/store'

const fakeNode = {
  getComponent: () => 'test-widget',
  getId: () => 'node-1',
  getParent: () => null,
  getConfig: () => ({}),
  getName: () => 'Test',
  isEnableClose: () => true
} as any

beforeEach(() => {
  jest.useFakeTimers()
  jest.clearAllMocks()
})

afterEach(() => {
  jest.useRealTimers()
})

describe('TabTitleOuterContainer', () => {
  it('passes modified=false when widget has no isModified', () => {
    mockGetWidget.mockReturnValue({ name: 'test-widget' })

    render(<TabTitleOuterContainer node={ fakeNode } />)

    expect(screen.getByTestId('tab-title').textContent).toBe('clean')
  })

  it('calls isModified and passes the result as modified prop', () => {
    const isModified = jest.fn(() => true)
    mockGetWidget.mockReturnValue({ name: 'test-widget', isModified })

    render(<TabTitleOuterContainer node={ fakeNode } />)

    expect(isModified).toHaveBeenCalledWith(fakeNode)
    expect(screen.getByTestId('tab-title').textContent).toBe('dirty')
  })

  it('subscribes to the Redux store for instant updates', () => {
    const isModified = jest.fn(() => false)
    mockGetWidget.mockReturnValue({ name: 'test-widget', isModified })

    render(<TabTitleOuterContainer node={ fakeNode } />)

    expect(store.subscribe).toHaveBeenCalled()
  })

  it('updates when isModified changes via the periodic fallback', () => {
    let dirty = false
    const isModified = jest.fn(() => dirty)
    mockGetWidget.mockReturnValue({ name: 'test-widget', isModified })

    render(<TabTitleOuterContainer node={ fakeNode } />)

    expect(screen.getByTestId('tab-title').textContent).toBe('clean')

    dirty = true
    act(() => { jest.advanceTimersByTime(300) })

    expect(screen.getByTestId('tab-title').textContent).toBe('dirty')
  })

  it('cleans up subscription and interval on unmount', () => {
    const unsubscribe = jest.fn()
    ;(store.subscribe as jest.Mock).mockReturnValue(unsubscribe)
    const isModified = jest.fn(() => false)
    mockGetWidget.mockReturnValue({ name: 'test-widget', isModified })

    const { unmount } = render(<TabTitleOuterContainer node={ fakeNode } />)

    unmount()

    expect(unsubscribe).toHaveBeenCalled()
  })

  it('skips isModified when widget has a custom titleComponent', () => {
    const isModified = jest.fn(() => true)
    const titleComponent = (): React.JSX.Element => <span data-testid="custom-title">custom</span>
    mockGetWidget.mockReturnValue({ name: 'test-widget', isModified, titleComponent })

    render(<TabTitleOuterContainer node={ fakeNode } />)

    expect(isModified).not.toHaveBeenCalled()
    expect(screen.getByTestId('custom-title')).toBeInTheDocument()
  })
})
