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
import { useOpenInNewWindow } from './use-open-in-new-window'

const mockDocument: { current: Record<string, unknown> } = { current: {} }

jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
jest.mock('@Pimcore/components/icon/icon', () => ({ Icon: () => null }))
jest.mock('@Pimcore/modules/element/permissions/permission-helper', () => ({ checkElementPermission: () => true }))
jest.mock('@Pimcore/modules/element/actions', () => ({ ContextMenuActionName: {} }))
jest.mock('@Pimcore/modules/perspectives/enums/tree-permission', () => ({ TreePermission: {} }))
jest.mock('@Pimcore/components/element-tree/provider/tree-permission-provider/use-tree-permission', () => ({
  useTreePermission: () => ({ isTreeActionAllowed: () => true })
}))
jest.mock('@Pimcore/modules/app/error-handler', () => ({ __esModule: true, default: jest.fn(), ApiError: jest.fn() }))
jest.mock('@Pimcore/modules/document/document-api-slice.gen', () => ({
  api: { endpoints: { documentGetById: { initiate: jest.fn() } } }
}))
jest.mock('@Pimcore/app/store', () => ({
  useAppDispatch: () => async () => ({ data: mockDocument.current })
}))

describe('useOpenInNewWindow', () => {
  let openSpy: jest.SpyInstance

  beforeEach(() => {
    openSpy = jest.spyOn(window, 'open').mockImplementation(() => null)
  })

  afterEach(() => {
    openSpy.mockRestore()
  })

  const open = async (): Promise<void> => {
    const { result } = renderHook(() => useOpenInNewWindow())
    await act(async () => {
      await result.current.openInNewWindow(7)
    })
  }

  it.each([
    'javascript:alert(document.domain)',
    'java\tscript:alert(1)',
    'data:text/html,<script>alert(1)</script>'
  ])('does not open the unsafe link document URL %j', async (url) => {
    mockDocument.current = { fullPath: '/link', settingsData: { url } }

    await open()

    expect(openSpy).not.toHaveBeenCalled()
  })

  it('does not open an unsafe path when there is no link URL', async () => {
    mockDocument.current = { fullPath: 'javascript:alert(1)', settingsData: {} }

    await open()

    expect(openSpy).not.toHaveBeenCalled()
  })

  it('opens the document path when there is no link URL', async () => {
    mockDocument.current = { fullPath: '/en/about', settingsData: {} }

    await open()

    expect(openSpy).toHaveBeenCalledWith('/en/about')
  })

  it('opens a safe link document URL', async () => {
    mockDocument.current = { fullPath: '/link', settingsData: { url: 'https://www.example.com' } }

    await open()

    expect(openSpy).toHaveBeenCalledWith('https://www.example.com')
  })
})
