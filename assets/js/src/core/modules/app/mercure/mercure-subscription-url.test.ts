/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { buildMercureSubscriptionUrl } from './mercure-subscription-url'

const HUB = 'https://pimcore.example.com/.well-known/mercure'
const TOPICS = ['studio-backend-default', 'studio-backend-default/user/2']

describe('buildMercureSubscriptionUrl', () => {
  it('subscribes with one match parameter per topic and resumes with last_event_id', () => {
    const url = buildMercureSubscriptionUrl(HUB, TOPICS, 'urn:uuid:1')

    expect(url.origin + url.pathname).toBe(HUB)
    expect(url.searchParams.getAll('match')).toEqual(TOPICS)
    expect(url.searchParams.get('last_event_id')).toBe('urn:uuid:1')
    expect(url.searchParams.has('topic')).toBe(false)
    expect(url.searchParams.has('lastEventID')).toBe(false)
  })

  it('omits the last event id when there is none', () => {
    const url = buildMercureSubscriptionUrl(HUB, TOPICS)

    expect(url.searchParams.has('last_event_id')).toBe(false)
  })

  it('keeps query parameters of the hub url', () => {
    const url = buildMercureSubscriptionUrl(`${HUB}?foo=bar`, ['a'])

    expect(url.searchParams.get('foo')).toBe('bar')
    expect(url.searchParams.getAll('match')).toEqual(['a'])
  })
})
