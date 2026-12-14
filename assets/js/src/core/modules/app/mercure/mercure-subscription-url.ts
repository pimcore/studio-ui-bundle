/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

/**
 * Mercure 1.0 subscription: one `match` parameter per topic, `last_event_id` to resume after the
 * last received event.
 */
export const buildMercureSubscriptionUrl = (
  hubUrl: string,
  topics: string[],
  lastEventId?: string
): URL => {
  const url = new URL(hubUrl)

  topics.forEach(topic => {
    url.searchParams.append('match', topic)
  })

  if (lastEventId !== undefined) {
    url.searchParams.append('last_event_id', lastEventId)
  }

  return url
}
