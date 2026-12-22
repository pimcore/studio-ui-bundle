/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { useCallback, useEffect, useMemo } from 'react'
import { isNil, isUndefined } from 'lodash'
import trackError, { ApiError } from '@Pimcore/modules/app/error-handler'
import { useLazyDataObjectGetSelectOptionsQuery } from '@Pimcore/modules/data-object/data-object-api-slice-enhanced'
import {
  convertSelectOptions,
  type ConvertedSelectOption,
  type SelectOptionsHookContext,
  type SelectOptionType
} from '@Pimcore/modules/element/dynamic-types/definitions/grid-cell/utils/select-options'

export interface UseDynamicSelectOptionsResult {
  options: ConvertedSelectOption[] | undefined
  isLoading: boolean
  fetchOptions: (changedData?: Record<string, unknown>, context?: Record<string, unknown>) => void
  error: unknown
}

export interface UseDynamicSelectOptionsConfig {
  // A lazy trigger forces a refetch by default, so a second consumer of the same request args sends
  // the request again instead of reading the entry it already has. Set where several consumers share
  // one request (the cells of a grid column) and a settled or in-flight entry is the answer.
  preferCacheValue?: boolean
  // Whether a failed request opens the error modal from this consumer. Consumers that subscribe to a
  // shared entry must not all report it: `trackError` only de-duplicates within one tick, so a
  // consumer mounting later re-opens the modal for a request that already failed.
  reportErrors?: boolean
}

/**
 * Fetches dynamic select options from the backend provider via a lazy query. `fetchOptions()`
 * triggers it with the current `changedData` (the result is cached per request args); the response
 * is converted to antd options.
 */
export const useDynamicSelectOptions = (
  objectId?: number,
  fieldName?: string,
  config?: UseDynamicSelectOptionsConfig
): UseDynamicSelectOptionsResult => {
  const [trigger, { data, isFetching, error }] = useLazyDataObjectGetSelectOptionsQuery()
  const options = useMemo(() => convertSelectOptions(data?.items), [data])
  const preferCacheValue = config?.preferCacheValue === true
  const reportErrors = config?.reportErrors !== false

  useEffect(() => {
    if (!isNil(error) && reportErrors) {
      trackError(new ApiError(error))
    }
  }, [error, reportErrors])

  const fetchOptions = useCallback((
    changedData?: Record<string, unknown>,
    context?: Record<string, unknown>
  ): void => {
    if (isUndefined(objectId) || isUndefined(fieldName)) {
      return
    }

    void trigger({
      body: {
        objectId,
        fieldName,
        changedData: changedData ?? {},
        context: context ?? {}
      }
    }, preferCacheValue)
  }, [objectId, fieldName, trigger, preferCacheValue])

  return { options, isLoading: isFetching, fetchOptions, error }
}

/**
 * Grid-cell adapter for the SelectCellConfig.useOptionsHook signature. Fetches only in edit mode
 * (so display mode does not fire a request per visible row).
 */
export const useGridDynamicSelectOptions = (
  fieldName: string,
  context?: SelectOptionsHookContext
): { isLoading: boolean, options: SelectOptionType[] } => {
  const objectId = context?.objectId
  const enabled = context?.enabled === true
  const { options, isLoading, fetchOptions } = useDynamicSelectOptions(objectId, fieldName)

  useEffect(() => {
    if (enabled && !isUndefined(objectId)) {
      fetchOptions()
    }
  }, [enabled, objectId, fieldName, fetchOptions])

  return { isLoading, options: (options ?? []) as SelectOptionType[] }
}

/**
 * The page requests that came back as a failure, by the request the cells of a column send.
 *
 * `preferCacheValue` keeps a page to one request only while that request succeeds: it maps to the
 * query thunk's `forceRefetch: false`, and the thunk skips a dispatch for an entry that is pending or
 * carries a `fulfilledTimeStamp` — a rejected entry has neither, so every cell mounting after the
 * failure would send the request again, once per row scrolled into view. The failure is held here,
 * outside React, because the cells of a virtualized column share no provider through which one could
 * read another's error: a cell that has not triggered yet has no error of its own to gate on.
 *
 * Keyed by object id and field name, so another page or another column still asks, and cleared as
 * soon as the request is answered.
 */
const failedPageRequests = new Set<string>()

/**
 * Grid-cell adapter that also fetches in display mode, for a provider whose list does not vary per
 * object (the user provider). Every cell of the column asks under the page's first row id and prefers
 * the cache, so the page costs one request however many rows are scrolled into view — the grid
 * virtualizes its rows, so cells mount and unmount while scrolling. Used where the column carries no
 * options of its own; a cell with no list falls back to the raw stored id.
 */
export const usePageDynamicSelectOptions = (
  fieldName: string,
  context?: SelectOptionsHookContext
): { isLoading: boolean, options: SelectOptionType[] } => {
  const objectId = context?.pageObjectId ?? context?.objectId
  const enabled = context?.enabled === true
  const { options, isLoading, fetchOptions, error } = useDynamicSelectOptions(objectId, fieldName, {
    preferCacheValue: true,
    // Only the cell being edited reports a failure. A display-mode cell shows the raw id instead, and
    // one modal per mounted cell of the column would re-open on every scroll; at most one cell of the
    // grid is in edit mode at a time, so the editing user still gets exactly one.
    reportErrors: enabled
  })

  const requestKey = isUndefined(objectId) ? undefined : `${objectId}/${fieldName}`

  useEffect(() => {
    if (isUndefined(requestKey)) {
      return
    }

    if (!isNil(error)) {
      failedPageRequests.add(requestKey)
    } else if (!isUndefined(options)) {
      // Answered — by this cell's own retry or by any other subscriber of the entry. A cell mounting
      // from here reads the fulfilled entry, which costs no request.
      failedPageRequests.delete(requestKey)
    }
  }, [error, options, requestKey])

  // `enabled` is a dependency so entering edit mode retries a page request that failed: with
  // `preferCacheValue` a settled entry answers it without a request.
  useEffect(() => {
    if (isUndefined(objectId) || isUndefined(requestKey)) {
      return
    }

    // A display-mode cell mounting after the page request failed asks nothing and falls back to the
    // raw stored id, which is what it would show anyway — the request is retried by the cell the user
    // puts into edit mode, which is also the only one that reports the failure.
    if (!enabled && failedPageRequests.has(requestKey)) {
      return
    }

    fetchOptions()
  }, [enabled, objectId, fieldName, fetchOptions])

  return { isLoading, options: (options ?? []) as SelectOptionType[] }
}
