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
import { render, screen } from '@testing-library/react'

// Every call of the lazy trigger, and the subset of them that reached the network: a trigger that
// prefers the cache value answers from the entry an earlier cell of the page already requested.
const triggerCalls: Array<{ args: unknown, preferCacheValue: boolean }> = []
const requests: unknown[] = []
const fulfilledEntries = new Set<string>()
const trackErrorMock = jest.fn()
// The props every render gave the select, and the focus() its imperative handle exposes: a cell in
// edit mode has to end up with the select focused and its list open, whichever render mounted it.
const selectProps: Array<{ open?: boolean }> = []
const selectFocus = jest.fn()
let isInEditMode = false
let isFetching = false
let queryError: unknown
// The clock the hook reads the suppression window from, so a test can reach the far side of it
// without waiting for it.
let now = Date.parse('2026-01-01T00:00:00Z')

jest.mock('@Pimcore/components/grid/edit-mode/use-edit-mode', () => ({
  useEditMode: () => ({ isInEditMode, disableEditMode: jest.fn(), fireOnUpdateCellDataEvent: jest.fn() })
}))

jest.mock('@Pimcore/components/select/select', () => {
  // Forwards a ref as the real select does, so a test can see whether the cell focused the instance
  // it actually mounted rather than only whether it tried.
  const Select = React.forwardRef((props: { open?: boolean }, ref: React.Ref<{ focus: () => void }>) => {
    selectProps.push({ open: props.open })
    React.useImperativeHandle(ref, () => ({ focus: selectFocus }), [])

    return <span data-testid="select" />
  })
  Select.displayName = 'Select'

  return { Select }
})

jest.mock('@Pimcore/components/spin/spin', () => ({ Spin: () => <span data-testid="spin" /> }))

jest.mock('./select-cell.styles', () => ({ useStyles: () => ({ styles: {} }) }))

jest.mock('@Pimcore/app/i18n', () => ({ __esModule: true, default: { t: (key: string) => key } }))

jest.mock('@Pimcore/app/depency-injection', () => ({ container: { get: () => ({}) } }))

jest.mock('@Pimcore/modules/data-object/data-object-api-slice-enhanced', () => ({
  useLazyDataObjectGetSelectOptionsQuery: () => {
    // The lazy hook's result is its own: a cell that has not triggered sees neither the entry's data
    // nor its error, which is why one cell cannot gate on another's failure. Triggering re-renders
    // the subscriber once the entry settles, as the store subscription does.
    const [hasTriggered, setHasTriggered] = React.useState(false)

    // Stable, as the real lazy trigger is: a new function per render would change the identity of the
    // hook's fetchOptions callback and re-run the cell's effect, sending the request a second time.
    const trigger = React.useCallback((args: unknown, preferCacheValue: boolean = false): void => {
      const key = JSON.stringify(args)
      triggerCalls.push({ args, preferCacheValue })
      setHasTriggered(true)

      // Stands in for the RTK Query cache, which is what keeps the page to one request: a lazy
      // trigger forces a refetch unless it is told to prefer the value already in the store, and
      // only a FULFILLED entry answers it. A rejected entry carries no fulfilledTimeStamp, so the
      // query thunk's condition does not skip the dispatch and the request goes out again.
      if (preferCacheValue && fulfilledEntries.has(key)) {
        return
      }

      requests.push(args)

      if (queryError === undefined) {
        fulfilledEntries.add(key)
      }
    }, [])

    return [trigger, { data: undefined, isFetching, error: hasTriggered ? queryError : undefined }]
  }
}))

jest.mock('@Pimcore/modules/app/error-handler', () => ({
  __esModule: true,
  default: trackErrorMock,
  ApiError: class { constructor (public readonly data: unknown) {} }
}))

jest.mock('../../../objects/data-related/components/dynamic-select-field/dynamic-select-field', () => ({
  DynamicSelectField: jest.fn()
}))

jest.mock('../../../objects/data-related/dynamic-type-object-data-abstract', () => ({
  DynamicTypeObjectDataAbstract: class {
    isAllowedInBatchEditForField (): boolean {
      return true
    }
  }
}))

const { SelectCell } = jest.requireActual('./select-cell')
const { DynamicTypeObjectDataUser } = jest.requireActual('../../../objects/data-related/types/dynamic-type-object-data-user')

const columnMeta = (options: Array<{ key: string, value: number }>): Record<string, any> =>
  new DynamicTypeObjectDataUser().getGridCellColumnMeta({
    cellProps: {},
    objectProps: { fieldtype: 'user', dynamicOptions: true, combinedFieldName: 'pimcoreUser', options, noteditable: true }
  })

const rows = [1, 2, 3, 4].map(id => ({ original: { id } }))

const cellProps = (
  rowIndex: number,
  storedValue: unknown,
  options: Array<{ key: string, value: number }>,
  pageRows: Array<{ original: { id: number } }> = rows
): Record<string, unknown> => ({
  column: { columnDef: { meta: columnMeta(options) } },
  getValue: () => storedValue,
  row: pageRows[rowIndex],
  table: { getRowModel: () => ({ rows: pageRows }) }
})

const renderCell = (
  rowIndex: number,
  storedValue: unknown,
  options: Array<{ key: string, value: number }>,
  pageRows: Array<{ original: { id: number } }> = rows
): ReturnType<typeof render> =>
  render(<SelectCell { ...(cellProps(rowIndex, storedValue, options, pageRows) as any) } />)

describe('SelectCell for a user column with dynamic options', () => {
  beforeAll(() => {
    jest.spyOn(Date, 'now').mockImplementation(() => now)
  })

  afterAll(() => {
    jest.restoreAllMocks()
  })

  beforeEach(() => {
    now = Date.parse('2026-01-01T00:00:00Z')
    triggerCalls.length = 0
    requests.length = 0
    fulfilledEntries.clear()
    trackErrorMock.mockClear()
    selectProps.length = 0
    selectFocus.mockClear()
    isInEditMode = false
    isFetching = false
    queryError = undefined
  })

  it('shows the user name from the column options, and the raw id when no option matches', () => {
    const options = [{ key: 'admin (Ada Admin)', value: 2 }]
    renderCell(0, 2, options)
    renderCell(1, 9, options)

    expect(screen.getByText('admin (Ada Admin)')).toBeInTheDocument()
    expect(screen.getByText('9')).toBeInTheDocument()
  })

  it('requests nothing for a page while the column carries options', () => {
    const options = [{ key: 'admin (Ada Admin)', value: 2 }]
    rows.forEach((_, index) => { renderCell(index, 2, options) })

    expect(requests).toHaveLength(0)
  })

  // The rows are rendered one by one on purpose: the grid virtualizes them, so cells of the same
  // column mount in separate commits as the page is scrolled, and only the cache keeps them to one
  // request. Collapsing them by the pending request would cover the first window alone.
  it('requests one list for the whole page where the column carries no options', () => {
    rows.forEach((_, index) => { renderCell(index, 2, []) })

    expect(requests).toHaveLength(1)
    expect(triggerCalls).toHaveLength(rows.length)
    expect(triggerCalls.every(call => call.preferCacheValue)).toBe(true)
    expect(new Set(triggerCalls.map(call => JSON.stringify(call.args))).size).toBe(1)
  })

  it('asks under the page id from a cell being edited too, so editing costs no further request', () => {
    renderCell(0, 2, [])
    isInEditMode = true
    renderCell(2, 2, [])

    expect(requests).toHaveLength(1)
    expect((requests[0] as { body: { objectId: number } }).body.objectId).toBe(rows[0].original.id)
  })

  it('does not open the error modal from the display-mode cells of a failed page request', () => {
    queryError = { status: 403 }
    rows.forEach((_, index) => { renderCell(index, 2, []) })

    expect(trackErrorMock).not.toHaveBeenCalled()
  })

  it('reports a failed request from the cell being edited', () => {
    queryError = { status: 403 }
    isInEditMode = true
    renderCell(2, 2, [])

    expect(trackErrorMock).toHaveBeenCalledTimes(1)
  })

  it('focuses and opens the select of a cell put into edit mode with its list already there', () => {
    isInEditMode = true
    renderCell(0, 2, [{ key: 'admin (Ada Admin)', value: 2 }])

    expect(selectFocus).toHaveBeenCalledTimes(1)
    expect(selectProps.at(-1)?.open).toBe(true)
  })

  // Entering edit mode is what starts the request, so the spinner stands in for the select until it
  // is answered: focusing on the edit-mode transition alone leaves the select that mounts after the
  // spinner unfocused, and the edit action looks inert.
  it('focuses and opens the select that mounts once the request is answered', () => {
    isInEditMode = true
    isFetching = true
    const { rerender } = renderCell(0, 2, [])

    expect(screen.getByTestId('spin')).toBeInTheDocument()
    expect(screen.queryByTestId('select')).toBeNull()
    expect(selectFocus).not.toHaveBeenCalled()

    isFetching = false
    rerender(<SelectCell { ...(cellProps(0, 2, []) as any) } />)

    expect(screen.getByTestId('select')).toBeInTheDocument()
    expect(selectFocus).toHaveBeenCalledTimes(1)
    expect(selectProps.at(-1)?.open).toBe(true)
  })

  // A page of its own: the failure is remembered per page request, so reusing the page of the tests
  // above would read their failure rather than this one's.
  it('still sends one request for a page whose request failed, however many cells mount after it', () => {
    const failedPage = [11, 12, 13, 14].map(id => ({ original: { id } }))
    queryError = { status: 403 }
    failedPage.forEach((_, index) => { renderCell(index, 2, [], failedPage) })

    expect(requests).toHaveLength(1)
    expect(triggerCalls).toHaveLength(1)
  })

  // The column under test is `noteditable`, so entering edit mode is not a retry path at all: without
  // the window a transient failure leaves it showing raw ids until the application reloads.
  it('retries a failed page request once the suppression window has elapsed, and only once', () => {
    const failedPage = [21, 22, 23, 24].map(id => ({ original: { id } }))
    queryError = { status: 503 }
    renderCell(0, 2, [], failedPage)
    renderCell(1, 2, [], failedPage)

    expect(requests).toHaveLength(1)

    now += 60_000
    queryError = undefined
    renderCell(2, 2, [], failedPage)

    expect(requests).toHaveLength(2)

    // The retry stamps the key forward before asking, so the cells mounting behind it in the same
    // window ask nothing of their own — they do not reach the trigger at all, let alone the network.
    renderCell(3, 2, [], failedPage)

    expect(requests).toHaveLength(2)
    expect(triggerCalls).toHaveLength(2)
  })
})
