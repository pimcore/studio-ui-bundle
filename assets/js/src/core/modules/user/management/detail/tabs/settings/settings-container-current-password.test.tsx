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
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { SettingsContainer } from './settings-container'

const mockChangeUserInState = jest.fn()
let mockOpenedUser: Record<string, unknown> = {}

jest.mock('@Pimcore/modules/user/hooks/use-user-management-draft', () => ({
  useUserManagementDraft: () => ({ user: mockOpenedUser, isLoading: false, changeUserInState: mockChangeUserInState })
}))

jest.mock('@Pimcore/modules/user/hooks/use-user-management-context', () => ({
  useUserManagementContext: () => ({ id: mockOpenedUser.id })
}))

jest.mock('@Pimcore/modules/auth/hooks/use-user', () => ({
  useUser: () => ({ id: 1 })
}))

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key })
}))

jest.mock('@Pimcore/components/form/form', () => ({
  Form: jest.requireActual('antd').Form
}))

jest.mock('@Pimcore/components/accordion/accordion', () => ({
  Accordion: ({ items }: { items: Array<{ key: string, children: React.ReactNode }> }) => (
    <>{items.map((item) => <div key={ item.key }>{item.children}</div>)}</>
  )
}))

jest.mock('@Pimcore/components/content/content', () => ({ Content: () => <div /> }))
jest.mock('@Pimcore/components/switch/switch', () => ({ Switch: () => <input type="checkbox" /> }))
jest.mock('@Pimcore/components/select/select', () => ({ Select: () => <select /> }))
jest.mock('@Pimcore/components/flex/flex', () => ({ Flex: ({ children }: { children?: React.ReactNode }) => <div>{children}</div> }))
jest.mock('@Pimcore/components/icon-button/icon-button', () => ({ IconButton: () => <span /> }))
jest.mock('@Pimcore/utils/test-id-generator', () => ({ createTabContentTestId: () => 'settings' }))
jest.mock('./settings-helper', () => ({ generatePassword: jest.fn(), getGroupedPermissions: () => ({ default: [], bundles: [] }) }))
jest.mock('./components/user-avatar', () => ({ UserAvatar: () => null }))
jest.mock('./components/send-invitation-button/send-invitation-button', () => ({ SendInvitationButton: () => null }))
jest.mock('./components/two-factor-reset-button/two-factor-reset-button', () => ({ TwoFactorResetButton: () => null }))
jest.mock('./components/form/admin-accordion', () => ({ AdminAccordion: () => null }))
jest.mock('./components/form/appearance-branding-accordion', () => ({ AppearanceBrandingAccordion: () => null }))
jest.mock('./components/form/permissions-accordion', () => ({ PermissionsAccordion: () => null }))
jest.mock('./components/form/types-classes-accordion', () => ({ TypesAndClassesAccordion: () => null }))
jest.mock('./components/form/editor-settings-accordion', () => ({ EditorSettingsAccordion: () => null }))
jest.mock('./components/form/shared-translation-settings-accordion', () => ({ SharedTranslationSettingsAccordion: () => null }))

jest.mock('@Pimcore/modules/user/user-api-slice-enhanced', () => ({
  useUserGetAvailablePermissionsQuery: () => ({ data: { items: [] }, isLoading: false })
}))

jest.mock('@Pimcore/modules/perspectives/perspectives-slice.enhanced', () => ({
  usePerspectiveGetConfigCollectionQuery: () => ({ isLoading: false })
}))

jest.mock('@Pimcore/modules/app/settings/hooks/use-settings', () => ({
  useSettings: () => ({ availableAdminLanguages: ['en'], validLocales: {}, validLanguages: [] })
}))

jest.mock('@Pimcore/modules/translations/hooks/use-language-lookup', () => ({
  useLanguageLookup: () => ({ getDisplayName: (language: string) => language })
}))

jest.mock('@Pimcore/modules/perspectives/hooks/use-perspectives', () => ({
  usePerspectives: () => ({ getPerspectiveConfigCollection: async () => undefined })
}))

jest.mock('@Pimcore/modules/user/roles/hooks/use-roles-helper', () => ({
  useRoleHelper: () => ({ getRoleCollection: async () => undefined })
}))

const draft = (changes: Record<string, unknown> = {}): Record<string, unknown> => ({
  id: 1, email: 'stored@example.com', storedEmail: 'stored@example.com', modified: false, ...changes
})

const emailInput = (): HTMLElement => screen.getByLabelText('user-management.email')
const passwordInput = (): HTMLElement => screen.getByLabelText('user-management.password')
const currentPasswordInput = (): HTMLElement | null => screen.queryByLabelText('user-profile.current-password')

const type = (input: HTMLElement, value: string): void => { fireEvent.change(input, { target: { value } }) }

const isBefore = (first: HTMLElement, second: HTMLElement): boolean =>
  (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0

const expectOneField = async (): Promise<HTMLElement> => {
  await waitFor(() => { expect(screen.getAllByLabelText('user-profile.current-password')).toHaveLength(1) })
  return screen.getByLabelText('user-profile.current-password')
}

const expectNoField = async (): Promise<void> => {
  await waitFor(() => { expect(currentPasswordInput()).not.toBeInTheDocument() })
}

describe('SettingsContainer: current password for the own account', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockOpenedUser = draft()
  })

  it('does not ask for it before the email or password is edited', () => {
    render(<SettingsContainer />)

    expect(currentPasswordInput()).not.toBeInTheDocument()
  })

  it('does not ask for it for another user', async () => {
    mockOpenedUser = draft({ id: 42 })
    render(<SettingsContainer />)

    type(emailInput(), 'new@example.com')
    type(passwordInput(), 'a-new-password-1')

    await waitFor(() => { expect(mockChangeUserInState).toHaveBeenCalled() })
    expect(currentPasswordInput()).not.toBeInTheDocument()
  })

  it('asks for it below a changed email', async () => {
    render(<SettingsContainer />)

    type(emailInput(), 'new@example.com')

    const field = await expectOneField()
    expect(isBefore(emailInput(), field)).toBe(true)

    type(emailInput(), 'stored@example.com')
    await expectNoField()
  })

  it('asks for it below an entered password', async () => {
    render(<SettingsContainer />)

    type(passwordInput(), 'a-new-password-1')

    const field = await expectOneField()
    expect(isBefore(passwordInput(), field)).toBe(true)
    expect(isBefore(field, emailInput())).toBe(true)

    type(passwordInput(), '')
    await expectNoField()
  })

  it('asks for it once, below the email, when both are edited', async () => {
    render(<SettingsContainer />)

    type(passwordInput(), 'a-new-password-1')
    type(emailInput(), 'new@example.com')

    await waitFor(() => { expect(isBefore(emailInput(), screen.getByLabelText('user-profile.current-password'))).toBe(true) })
    expect(screen.getAllByLabelText('user-profile.current-password')).toHaveLength(1)
  })

  it('stores the entry with the draft', async () => {
    render(<SettingsContainer />)
    type(emailInput(), 'new@example.com')

    type(await expectOneField(), 'current')

    await waitFor(() => {
      expect(mockChangeUserInState).toHaveBeenLastCalledWith(expect.objectContaining({ currentPassword: 'current' }))
    })
  })

  it.each([
    ['an unsaved email', { email: 'new@example.com', modified: true }],
    ['an unsaved password', { password: 'a-new-password-1', modified: true }]
  ])('asks for it when a draft with %s is opened again', async (_, changes) => {
    mockOpenedUser = draft(changes)

    render(<SettingsContainer />)

    await expectOneField()
  })

  it('asks for a first email only once one is entered', async () => {
    mockOpenedUser = draft({ email: null, storedEmail: null })
    render(<SettingsContainer />)

    expect(currentPasswordInput()).not.toBeInTheDocument()

    type(emailInput(), 'new@example.com')
    await expectOneField()
  })

  it('clears the entered passwords once the user is saved', async () => {
    const { rerender } = render(<SettingsContainer />)
    type(passwordInput(), 'a-new-password-1')
    type(await expectOneField(), 'current')

    mockOpenedUser = draft({ modified: true })
    rerender(<SettingsContainer />)
    expect(passwordInput()).toHaveValue('a-new-password-1')

    mockOpenedUser = draft()
    rerender(<SettingsContainer />)

    await expectNoField()
    expect(passwordInput()).toHaveValue('')

    type(passwordInput(), 'another-password-1')
    expect(await expectOneField()).toHaveValue('')
  })
})
