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
import { render } from '@testing-library/react'
import { McpServersContainer } from './mcp-servers-container'
import { UserPermission } from '../auth/enums/user-permission'

const mockIsAllowed = jest.fn((_permission: string) => true)
const mockToolsQuery = jest.fn((_arg?: unknown, _options?: { skip?: boolean }) => ({ data: undefined, error: undefined }))

jest.mock('@Pimcore/modules/auth/permission-helper', () => ({ isAllowed: (permission: string) => mockIsAllowed(permission) }))
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
jest.mock('@Pimcore/components/predefined-layouts/config/config-layout', () => ({ ConfigLayout: () => null }))
jest.mock('@Pimcore/components/modal/hooks/use-studio-modal', () => ({ useStudioModal: () => ({ modal: {} }) }))
jest.mock('@Pimcore/components/message/useMessage', () => ({ useMessage: () => ({}) }))
jest.mock('./components/mcp-servers-rail/mcp-servers-rail', () => ({ McpServersRail: () => null }))
jest.mock('./components/mcp-server-tabs/mcp-server-tabs', () => ({ McpServerTabs: () => null }))
jest.mock('./hooks/use-mcp-server-tab-manager', () => ({ useMcpServerTabManager: () => ({}), NEW_SERVER_KEY: 'new' }))
jest.mock('./hooks/use-track-api-error', () => ({ useTrackApiError: () => {} }))
jest.mock('./mcp-servers-container.styles', () => ({ useStyles: () => ({ styles: {} }) }))
jest.mock('./mcp-servers-api-slice.gen', () => ({
  useMcpGetServersQuery: () => ({}),
  useMcpGetToolsQuery: (arg?: unknown, options?: { skip?: boolean }) => mockToolsQuery(arg, options),
  useMcpCreateServerMutation: () => [jest.fn(), {}],
  useMcpUpdateServerMutation: () => [jest.fn(), {}],
  useMcpDeleteServerMutation: () => [jest.fn(), {}]
}))

describe('McpServersContainer tool catalogue', () => {
  beforeEach(() => { mockToolsQuery.mockClear() })

  it.each([
    ['requests it for a user who may browse it', true, false],
    ['does not request it for a user without the mcp_servers permission', false, true]
  ])('%s', (_name, allowed, skip) => {
    mockIsAllowed.mockReturnValue(allowed)
    render(<McpServersContainer />)

    expect(mockIsAllowed).toHaveBeenCalledWith(UserPermission.McpServers)
    expect(mockToolsQuery).toHaveBeenLastCalledWith(undefined, { skip })
  })
})
