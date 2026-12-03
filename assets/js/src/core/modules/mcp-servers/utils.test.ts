/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import i18next, { type TFunction } from 'i18next'
import { advertisedScopes, describeAccess, splitSharedUsers } from './utils'

const grants = (count: number, canAccess = true): Array<{ name: string, canRead: boolean, canAccess: boolean, canEdit: boolean }> =>
  Array.from({ length: count }, (_, index) => ({ name: `u${index}`, canRead: true, canAccess, canEdit: false }))

// A real i18next instance, configured like the app (fallback to English, no key
// separator), so the labels resolve the way they do in Studio.
const translator = async (lng: string): Promise<TFunction> => {
  const i18n = i18next.createInstance()
  await i18n.init({
    lng,
    fallbackLng: 'en',
    keySeparator: false,
    nsSeparator: false,
    resources: {
      en: {
        translation: {
          'mcp-servers.access.users-count': 'Users: {{number}}',
          'mcp-servers.access.roles-count': 'Roles: {{number}}',
          'mcp-servers.access.unclassified-users-count': 'Users and service users: {{number}}',
          'mcp-servers.access.service-users-count': 'Service users: {{number}}',
          'mcp-servers.access.global-extra': 'any authenticated user',
          'mcp-servers.access.nobody': 'Nobody yet'
        }
      },
      pl: {
        translation: {
          'mcp-servers.access.users-count': 'Użytkownicy: {{number}}',
          'mcp-servers.access.roles-count': 'Role: {{number}}'
        }
      }
    }
  })
  return i18n.t
}

describe('describeAccess', () => {
  it('labels user and role counts without grammatical number', async () => {
    const t = await translator('en')

    expect(describeAccess({ shareGlobal: false, sharedUsers: grants(1), sharedRoles: grants(2) }, t)).toBe('Users: 1, Roles: 2')
    expect(describeAccess({ shareGlobal: false, sharedUsers: grants(5), sharedRoles: [] }, t)).toBe('Users: 5')
  })

  it('does not call unclassified grants users only', async () => {
    const t = await translator('en')

    expect(describeAccess({ shareGlobal: false, sharedUsers: [...grants(2), ...grants(1, false)], sharedRoles: grants(1) }, t, [], true))
      .toBe('Users and service users: 2, Roles: 1')
  })

  // The summary answers who can connect, which only a public server or an explicit
  // MCP Server Access grant allows: neither admins nor the owner get it implicitly,
  // and a grant with only Config Read or Edit does not connect anyone.
  it('counts only grants that carry MCP Server Access', async () => {
    const t = await translator('en')

    expect(describeAccess({ shareGlobal: false, sharedUsers: [...grants(2), ...grants(3, false)], sharedRoles: grants(1, false) }, t)).toBe('Users: 2')
  })

  it('says nobody can connect yet when no access is granted', async () => {
    const t = await translator('en')

    expect(describeAccess({ shareGlobal: false, sharedUsers: grants(2, false), sharedRoles: [] }, t)).toBe('Nobody yet')
    expect(describeAccess({ shareGlobal: false, sharedUsers: [], sharedRoles: [] }, t)).toBe('Nobody yet')
  })

  it('names any authenticated user for a public server', async () => {
    const t = await translator('en')

    expect(describeAccess({ shareGlobal: true, sharedUsers: grants(2, false), sharedRoles: [] }, t)).toBe('any authenticated user')
  })

  // Polish has one/few/many forms, which a one-vs-many branch cannot express and which
  // the translation files cannot carry (they mirror the English keys). A count-neutral
  // label is correct for every count, in every language.
  it('stays in the viewer\'s language for every count', async () => {
    const t = await translator('pl')

    for (const count of [1, 2, 5, 22]) {
      expect(describeAccess({ shareGlobal: false, sharedUsers: grants(count), sharedRoles: [] }, t)).toBe(`Użytkownicy: ${count}`)
    }
  })
})

describe('service users in describeAccess', () => {
  it('counts service users separately from users', async () => {
    const t = await translator('en')
    const sharedUsers = [{ name: 'a', canRead: true, canAccess: true, canEdit: false }, { name: 'svc', canRead: false, canAccess: true, canEdit: false }, { name: 'svc2', canRead: false, canAccess: true, canEdit: false }]

    expect(describeAccess({ shareGlobal: false, sharedUsers, sharedRoles: grants(1) }, t, ['svc', 'svc2'])).toBe('Users: 1, Roles: 1, Service users: 2')
  })
})

describe('splitSharedUsers', () => {
  it('splits by name and keeps unknown names with the humans', () => {
    const [a, b, c] = grants(3)
    expect(splitSharedUsers([a, b, c], ['u1'])).toEqual({ humanGrants: [a, c], serviceUserGrants: [b] })
  })
})

describe('advertisedScopes', () => {
  const tools = [
    { name: 'ping', title: 'Ping', description: '', requiredScope: 'mcp:read', readOnly: true, destructive: false },
    { name: 'create_tag', title: 'Create Tag', description: '', requiredScope: 'mcp:write', readOnly: false, destructive: false }
  ]

  const saved = { tools: ['ping', 'create_tag'], scopes: ['mcp:read', 'mcp:write'] }

  it('derives the scopes of the selected tools from the catalogue', () => {
    expect(advertisedScopes(['create_tag'], tools, saved)).toEqual(['mcp:write'])
    expect(advertisedScopes([], tools, saved)).toEqual([])
  })

  it('shows the saved scopes without a catalogue while the saved tools are selected, in any order', () => {
    expect(advertisedScopes(['create_tag', 'ping'], [], saved)).toEqual(['mcp:read', 'mcp:write'])
  })

  it('does not know the scopes without a catalogue once the selection differs', () => {
    expect(advertisedScopes(['ping'], [], saved)).toBeUndefined()
    expect(advertisedScopes([], [], saved)).toBeUndefined()
  })
})
