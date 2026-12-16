/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { type TFunction } from 'i18next'
import { isEmpty, xor } from 'lodash'
import { type McpServer, type McpServerAccessGrant, type McpTool } from './mcp-servers-api-slice.gen'

/**
 * Turn a display name into a url-safe slug matching [a-z0-9-]+.
 */
export const slugify = (name: string): string => {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

/**
 * The union of the OAuth scopes required by the selected tools.
 */
export const deriveScopes = (toolNames: string[], tools: McpTool[]): string[] => {
  const scopes = new Set<string>()

  toolNames.forEach((toolName) => {
    const tool = tools.find((candidate) => candidate.name === toolName)
    if (tool !== undefined) {
      scopes.add(tool.requiredScope)
    }
  })

  return Array.from(scopes)
}

/**
 * The scopes the editor shows: derived from the selection. Without a catalogue to derive them
 * from, the server's saved ones hold only while the saved tools are selected; otherwise they
 * are unknown (undefined).
 */
export const advertisedScopes = (
  toolNames: string[],
  tools: McpTool[],
  server: Pick<McpServer, 'tools' | 'scopes'> | null
): string[] | undefined => {
  if (!isEmpty(tools)) {
    return deriveScopes(toolNames, tools)
  }

  return isEmpty(xor(toolNames, server?.tools ?? [])) ? server?.scopes ?? [] : undefined
}

/**
 * Service users share the `sharedUsers` list with human users; they are told apart
 * by name against the service user collection.
 */
export const splitSharedUsers = (
  sharedUsers: McpServerAccessGrant[],
  serviceUserNames: string[]
): { humanGrants: McpServerAccessGrant[], serviceUserGrants: McpServerAccessGrant[] } => {
  const names = new Set(serviceUserNames)
  return {
    humanGrants: sharedUsers.filter((grant) => !names.has(grant.name)),
    serviceUserGrants: sharedUsers.filter((grant) => names.has(grant.name))
  }
}

type AccessInfo = Pick<McpServer, 'shareGlobal' | 'sharedUsers' | 'sharedRoles'>

/**
 * Who can connect to the server, e.g. "any authenticated user" or "Users: 3, Roles: 1".
 * Only a public server or an explicit MCP Server Access grant lets anyone connect:
 * neither admins nor the owner get it implicitly, and a grant with only Config Read
 * or Edit connects no one, so only grants with `canAccess` are counted.
 */
export const describeAccess = (
  server: AccessInfo,
  t: TFunction,
  serviceUserNames: string[] = [],
  userTypesUnknown = false
): string => {
  if (server.shareGlobal) {
    return t('mcp-servers.access.global-extra')
  }

  // Service users are stored in sharedUsers like humans; they are counted separately.
  const { humanGrants, serviceUserGrants } = splitSharedUsers(server.sharedUsers, serviceUserNames)
  const userCount = humanGrants.filter((grant) => grant.canAccess).length
  const serviceUserCount = serviceUserGrants.filter((grant) => grant.canAccess).length
  const roleCount = server.sharedRoles.filter((grant) => grant.canAccess).length
  const parts: string[] = []

  // Count-neutral labels ("Users: 3"): grammatical number differs per language
  // (Polish has one/few/many forms), and the translation files can only mirror the
  // English keys, so a "N user(s)" phrase cannot be right in every language.
  // `number`, not `count`, keeps i18next's plural resolution out of it.
  if (userCount > 0) {
    const key = userTypesUnknown ? 'mcp-servers.access.unclassified-users-count' : 'mcp-servers.access.users-count'
    parts.push(t(key, { number: userCount }))
  }

  if (roleCount > 0) {
    parts.push(t('mcp-servers.access.roles-count', { number: roleCount }))
  }

  if (serviceUserCount > 0) {
    parts.push(t('mcp-servers.access.service-users-count', { number: serviceUserCount }))
  }

  if (parts.length === 0) {
    return t('mcp-servers.access.nobody')
  }

  return parts.join(', ')
}
