/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { type InputRef } from 'antd'
import { createContext, type RefObject, useContext, useEffect, useRef } from 'react'

export const SearchInputFocusContext = createContext<string | undefined>(undefined)

export const useSearchInputFocus = (tabKey: string): RefObject<InputRef> => {
  const activeTabKey = useContext(SearchInputFocusContext)
  const inputRef = useRef<InputRef>(null)
  const shouldFocus = activeTabKey === tabKey

  useEffect(() => {
    if (shouldFocus) {
      inputRef.current?.focus()
    }
  }, [shouldFocus])

  return inputRef
}
