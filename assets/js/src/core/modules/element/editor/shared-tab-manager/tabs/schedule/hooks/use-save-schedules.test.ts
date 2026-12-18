/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { act, renderHook } from '@testing-library/react'
import { useSaveSchedules } from './use-save-schedules'
import { useScheduleUpdateForElementByTypeAndIdMutation } from '@Pimcore/modules/element/editor/shared-tab-manager/tabs/schedule/schedule-api-slice-enhanced'
import { useElementDraft } from '@Pimcore/modules/element/hooks/use-element-draft'

jest.mock('@Pimcore/modules/element/editor/shared-tab-manager/tabs/schedule/schedule-api-slice-enhanced', () => ({
  useScheduleUpdateForElementByTypeAndIdMutation: jest.fn()
}))
jest.mock('@Pimcore/modules/element/hooks/use-element-draft', () => ({ useElementDraft: jest.fn() }))
const showError = jest.fn()
jest.mock('@Pimcore/components/message/useMessage', () => ({ useMessage: () => ({ success: jest.fn(), error: showError }) }))
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))

// The mutation's state as the hook sees it on the next render.
const mutationState = { isLoading: false, isSuccess: false, isError: false, error: undefined }
const updateSchedules = jest.fn()
let scheduleChanges: Record<string, boolean> = {}
let draftSchedules: Array<{ id: number, date: number, action: string, active: boolean }> = []

beforeEach(() => {
  jest.clearAllMocks()
  Object.assign(mutationState, { isLoading: false, isSuccess: false, isError: false, error: undefined })
  scheduleChanges = {}
  draftSchedules = []
  ;(useScheduleUpdateForElementByTypeAndIdMutation as jest.Mock).mockImplementation(() => [updateSchedules, mutationState])
  ;(useElementDraft as jest.Mock).mockImplementation(() => ({
    element: { changes: scheduleChanges },
    schedules: draftSchedules,
    resetSchedulesChanges: jest.fn()
  }))
})

describe('useSaveSchedules', () => {
  it('reports success right away when there are no schedule changes', async () => {
    const { result } = renderHook(() => useSaveSchedules('data-object', 7, false))

    let saved: boolean | undefined
    await act(async () => { saved = await result.current.saveSchedules() })

    expect(saved).toBe(true)
    expect(result.current.isSuccess).toBe(true)
    expect(updateSchedules).not.toHaveBeenCalled()
  })

  it('does not keep reporting the earlier success while a later request is pending', async () => {
    const { result, rerender } = renderHook(() => useSaveSchedules('data-object', 7, false))

    // a save without schedule changes: isSuccess is set without a request
    await act(async () => { await result.current.saveSchedules() })
    expect(result.current.isSuccess).toBe(true)

    // the next save changes schedules; its request is still running
    scheduleChanges = { schedules: true }
    let resolveRequest: (value: unknown) => void = () => {}
    updateSchedules.mockReturnValue(new Promise((resolve) => { resolveRequest = resolve }))
    rerender()

    let pending: Promise<boolean> | undefined
    act(() => { pending = result.current.saveSchedules() })
    Object.assign(mutationState, { isLoading: true })
    rerender()

    expect(result.current.isSuccess).toBe(false)

    await act(async () => { resolveRequest({ data: {} }) })
    await expect(pending).resolves.toBe(true)
  })

  it('resolves to false when the request fails', async () => {
    scheduleChanges = { schedules: true }
    updateSchedules.mockResolvedValue({ error: { status: 500 } })
    const { result } = renderHook(() => useSaveSchedules('data-object', 7, false))

    let saved: boolean | undefined
    await act(async () => { saved = await result.current.saveSchedules() })

    expect(saved).toBe(false)
  })

  // A stored date 0 is overdue: such a task would run at the next scheduled tasks run.
  it.each([
    ['a new active task', { id: -1764081234000, date: 0, active: true }],
    ['a new inactive task', { id: -1764081234000, date: 0, active: false }],
    ['a stored active task', { id: 5, date: 0, active: true }]
  ])('does not save %s without a date and says so, also without notifications', async (_name, schedule) => {
    scheduleChanges = { schedules: true }
    draftSchedules = [
      { id: 4, date: 1893456000, action: 'publish', active: true },
      { ...schedule, action: 'delete' }
    ]
    const { result } = renderHook(() => useSaveSchedules('data-object', 7, false))

    let saved: boolean | undefined
    await act(async () => { saved = await result.current.saveSchedules() })

    expect(saved).toBe(false)
    expect(result.current.isSuccess).toBe(false)
    expect(updateSchedules).not.toHaveBeenCalled()
    expect(showError).toHaveBeenCalledWith('schedule.missing-date')
  })

  it('does not keep reporting an earlier success when a task has no date', async () => {
    const { result, rerender } = renderHook(() => useSaveSchedules('data-object', 7, false))
    await act(async () => { await result.current.saveSchedules() })
    expect(result.current.isSuccess).toBe(true)

    scheduleChanges = { schedules: true }
    draftSchedules = [{ id: -1, date: 0, action: 'delete', active: true }]
    rerender()
    await act(async () => { await result.current.saveSchedules() })

    expect(result.current.isSuccess).toBe(false)
  })

  it('saves a stored inactive task without a date along with the others', async () => {
    scheduleChanges = { schedules: true }
    draftSchedules = [{ id: 5, date: 0, action: 'delete', active: false }]
    updateSchedules.mockResolvedValue({ data: {} })
    const { result } = renderHook(() => useSaveSchedules('data-object', 7, false))

    let saved: boolean | undefined
    await act(async () => { saved = await result.current.saveSchedules() })

    expect(saved).toBe(true)
    expect(updateSchedules).toHaveBeenCalledTimes(1)
    expect(showError).not.toHaveBeenCalled()
  })
})
