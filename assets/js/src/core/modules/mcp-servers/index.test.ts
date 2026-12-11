/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { type IMainNavItem } from '../app/base-layout/main-nav/services/main-nav-registry'
import { UserPermission } from '../auth/enums/user-permission'

const mockRegisterMainNavItem = jest.fn<undefined, [IMainNavItem]>()
const mockRegisterWidget = jest.fn()
const mockRegisterModule = jest.fn<undefined, [{ onInit: () => void }]>()

jest.mock('@Pimcore/app/module-system/module-system', () => ({
  moduleSystem: { registerModule: (module: { onInit: () => void }) => { mockRegisterModule(module) } }
}))
jest.mock('@Pimcore/app/depency-injection', () => ({
  container: {
    get: (id: string) => id === 'mainNavRegistry'
      ? { registerMainNavItem: mockRegisterMainNavItem }
      : { registerWidget: mockRegisterWidget }
  }
}))
jest.mock('@Pimcore/app/config/services/service-ids', () => ({
  serviceIds: { mainNavRegistry: 'mainNavRegistry', widgetManager: 'widgetManager' }
}))
jest.mock('./mcp-servers-container', () => ({ McpServersContainer: () => null }))

describe('mcp-servers module', () => {
  beforeAll(async () => {
    await import('./index')
    mockRegisterModule.mock.calls[0][0].onInit()
  })

  it('registers the menu entry for users holding the mcp_servers permission only', () => {
    expect(mockRegisterMainNavItem).toHaveBeenCalledTimes(1)

    const item = mockRegisterMainNavItem.mock.calls[0][0]

    expect(item.path).toBe('AutomationIntegration/MCP Servers')
    expect(item.permission).toBe(UserPermission.McpServers)
  })

  it('registers the widget the menu entry opens', () => {
    const item = mockRegisterMainNavItem.mock.calls[0][0]

    expect(mockRegisterWidget).toHaveBeenCalledWith(expect.objectContaining({ name: item.widgetConfig?.component }))
  })
})
