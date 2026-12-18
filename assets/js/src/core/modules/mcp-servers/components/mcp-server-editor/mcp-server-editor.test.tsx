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
import { render, screen, fireEvent } from '@testing-library/react'
import { type McpServer } from '../../mcp-servers-api-slice.gen'
import { McpServerEditor } from './mcp-server-editor'

jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
jest.mock('@Pimcore/components/form/form', () => {
  const Form = ({ children }: { children: React.ReactNode }): React.JSX.Element => <>{children}</>
  Form.useForm = () => [{ setFieldValue: () => {}, setFieldsValue: () => {} }]
  Form.useWatch = () => undefined
  return { Form }
})
jest.mock('@Pimcore/components/tabs/tabs', () => ({
  Tabs: ({ items }: { items: Array<{ key: string, children: React.ReactNode }> }) => <>{items[0].children}</>
}))
jest.mock('@Pimcore/components/content/content', () => ({ Content: ({ children }: { children: React.ReactNode }) => <>{children}</> }))
jest.mock('@Pimcore/components/text/text', () => ({ Text: () => null }))
jest.mock('@Pimcore/components/button/button', () => ({ Button: () => null }))
jest.mock('@Pimcore/components/portal/portal', () => ({ Portal: () => null }))
jest.mock('@Pimcore/components/message/useMessage', () => ({ useMessage: () => ({}) }))
jest.mock('@Pimcore/modules/auth/hooks/use-user', () => ({ useUser: () => ({ username: 'jane' }) }))
jest.mock('@Pimcore/utils/clipboard', () => ({ copyToClipboardWithFeedback: () => {} }))
jest.mock('../../hooks/use-mcp-server-dirty', () => ({ useMcpServerDirty: () => {} }))
jest.mock('./sharing-fields', () => ({ SharingFields: () => null }))
jest.mock('./general-fields', () => ({
  GeneralFields: ({ derivedScopes, onToolsChange }: { derivedScopes?: string[], onToolsChange: (value: string[]) => void }) => (
    <>
      <output data-testid="scopes">{derivedScopes === undefined ? 'unknown' : derivedScopes.join(',')}</output>
      <button
        onClick={ () => { onToolsChange(['ping']) } }
        type="button"
      >remove write tool</button>
      <button
        onClick={ () => { onToolsChange(['create_tag', 'ping']) } }
        type="button"
      >restore</button>
    </>
  )
}))

const server = {
  tools: ['ping', 'create_tag'],
  scopes: ['mcp:read', 'mcp:write'],
  sharedUsers: [],
  sharedRoles: [],
  currentUserPermissions: { canEdit: true },
  writeable: true
} as unknown as McpServer

describe('McpServerEditor scopes without a tool catalogue', () => {
  it('shows the saved scopes only while the selection is the saved one', () => {
    render(
      <McpServerEditor
        isActive={ false }
        isCreate={ false }
        onDirtyChange={ () => {} }
        onSave={ () => {} }
        portalSlotName="slot"
        saving={ false }
        server={ server }
        tools={ [] }
      />
    )
    const scopes = screen.getByTestId('scopes')
    expect(scopes.textContent).toBe('mcp:read,mcp:write')

    fireEvent.click(screen.getByText('remove write tool'))
    expect(scopes.textContent).toBe('unknown')

    fireEvent.click(screen.getByText('restore'))
    expect(scopes.textContent).toBe('mcp:read,mcp:write')
  })
})
