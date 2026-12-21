/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { isNil } from 'lodash'

// Browsers drop ASCII control characters and spaces around and inside a URL scheme ("java\tscript:"),
// so they are removed before the scheme is checked.
// eslint-disable-next-line no-control-regex
const IGNORED_URL_CHARACTERS = /[\u0000-\u0020]/g
const UNSAFE_SCHEME = /^(javascript|vbscript|data):/i

/**
 * Whether a user-supplied URL may become a link target (href, window.open): false for script and data URLs,
 * and for a missing URL.
 */
export const isSafeUrl = (url: string | null | undefined): url is string => {
  if (isNil(url)) {
    return false
  }

  return !UNSAFE_SCHEME.test(url.replace(IGNORED_URL_CHARACTERS, ''))
}
