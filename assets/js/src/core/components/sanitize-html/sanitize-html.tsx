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
import DOMPurify, { type Config } from 'dompurify'

export interface SanitizeHtmlProps {
  html: string
  options?: Config
  tag?: keyof HTMLElementTagNameMap
}

export const SanitizeHtml = ({ html, options, tag: Tag = 'div' }: SanitizeHtmlProps): React.JSX.Element => {
  let cleanHtml: string

  if (options !== undefined) {
    // sanitize() returns TrustedHTML when the options ask for RETURN_TRUSTED_TYPE
    cleanHtml = String(DOMPurify.sanitize(html, options))
  } else {
    cleanHtml = DOMPurify.sanitize(html)
  }

  return <Tag dangerouslySetInnerHTML={ { __html: cleanHtml } } />
}
