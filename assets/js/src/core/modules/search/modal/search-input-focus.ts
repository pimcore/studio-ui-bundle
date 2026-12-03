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

const MAX_FOCUS_ATTEMPTS = 60

export const useSearchInputFocus = (tabKey: string): RefObject<InputRef> => {
  const activeTabKey = useContext(SearchInputFocusContext)
  const inputRef = useRef<InputRef>(null)
  const shouldFocus = activeTabKey === tabKey

  useEffect(() => {
    if (!shouldFocus) {
      return
    }

    // The tab pane only becomes visible a few frames after the active key changes,
    // and focus() on a still-hidden input is a silent no-op — retry until it takes.
    let frameId = 0
    let attempts = 0
    const tryFocus = (): void => {
      const input = inputRef.current?.input
      if (input != null) {
        inputRef.current?.focus()
      }
      if ((input == null || document.activeElement !== input) && attempts < MAX_FOCUS_ATTEMPTS) {
        attempts += 1
        frameId = requestAnimationFrame(tryFocus)
      }
    }
    tryFocus()

    return () => { cancelAnimationFrame(frameId) }
  }, [shouldFocus])

  return inputRef
}
