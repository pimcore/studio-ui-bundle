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
import cn from 'classnames'
import { isEmpty, isNull } from 'lodash'
import type { LinkValue } from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/components/link/link'
import { LinkPreview } from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/components/link/components/link-preview/link-preview'

// Browsers drop ASCII control characters and spaces around and inside the scheme ("java\tscript:"), so they are removed before the check.
// eslint-disable-next-line no-control-regex
const IGNORED_URL_CHARACTERS = /[\u0000-\u0020]/g
const UNSAFE_SCHEME = /^(javascript|vbscript|data):/i

/**
 * The stored link path is user input: a script URL must not become a clickable href in the editor.
 */
const getSafeHref = (fullPath: string | undefined): string | undefined => {
  if (fullPath === undefined) {
    return undefined
  }

  return UNSAFE_SCHEME.test(fullPath.replace(IGNORED_URL_CHARACTERS, '')) ? undefined : fullPath
}

interface DocumentLinkPreviewProps {
  className?: string
  inherited?: boolean
  textPrefix?: string
  textSuffix?: string
  value: LinkValue | null
}

export const DocumentLinkPreview = ({ value, className, textPrefix, textSuffix, inherited }: DocumentLinkPreviewProps): React.JSX.Element => {
  if (isNull(value) || isEmpty(value.fullPath)) {
    return (
      <LinkPreview
        className={ className }
        inherited={ inherited }
        textPrefix={ textPrefix }
        textSuffix={ textSuffix }
        value={ value }
      />
    )
  }

  const linkText = isEmpty(value.text) ? value.fullPath : value.text

  return (
    <a
      className={ cn(className, value.class) }
      href={ getSafeHref(value.fullPath) }
    >
      {textPrefix}{linkText}{textSuffix}
    </a>
  )
}
