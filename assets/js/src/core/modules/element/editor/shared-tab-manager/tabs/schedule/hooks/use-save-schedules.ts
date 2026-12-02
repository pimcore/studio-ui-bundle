/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { useEffect, useState } from 'react'
import {
  type UpdateSchedule,
  useScheduleUpdateForElementByTypeAndIdMutation
} from '@Pimcore/modules/element/editor/shared-tab-manager/tabs/schedule/schedule-api-slice-enhanced'
import { type ElementType } from '@Pimcore/types/enums/element/element-type'
import { useMessage } from '@Pimcore/components/message/useMessage'
import { useTranslation } from 'react-i18next'
import { type Schedule } from '@Pimcore/modules/element/draft/hooks/use-schedules'
import { useElementDraft } from '@Pimcore/modules/element/hooks/use-element-draft'
import { type FetchBaseQueryError } from '@reduxjs/toolkit/query'
import { type SerializedError } from '@reduxjs/toolkit'

interface UseCleanupArchivedSchedulesResponseInterface {
  isLoading: boolean
  isSuccess: boolean
  isError: boolean
  error: FetchBaseQueryError | SerializedError | undefined
  /** Resolves to true when the schedules were saved (or had no changes), false when they were not saved. */
  saveSchedules: () => Promise<boolean>
}

// A task without a date counts as overdue and runs at the next scheduled tasks run. A stored
// inactive one never runs and is sent along unchanged with the others.
const isMissingDate = (schedule: Schedule): boolean => schedule.date <= 0 && (schedule.id <= 0 || schedule.active)

export const useSaveSchedules = (elementType: ElementType, id: number, showNotifications: boolean = true): UseCleanupArchivedSchedulesResponseInterface => {
  const [updateSchedulesApi, { isLoading, isSuccess: isApiSuccess, isError, error }] = useScheduleUpdateForElementByTypeAndIdMutation()
  const [isSuccess, setIsSuccess] = useState(false)
  const { element, schedules, resetSchedulesChanges } = useElementDraft(id, elementType)
  const messageApi = useMessage()
  const { t } = useTranslation()

  useEffect(() => {
    if (isSuccess) {
      if (showNotifications) {
        messageApi.success(t('save-success'))
      }
      resetSchedulesChanges()
    }
  }, [isSuccess])

  useEffect(() => {
    setIsSuccess(isApiSuccess)
  }, [isApiSuccess])

  useEffect(() => {
    if (isError && showNotifications) {
      messageApi.error(t('save-failed'))
    }
  }, [isError])

  const saveSchedules = async (): Promise<boolean> => {
    if (element?.changes.schedules === undefined) {
      setIsSuccess(true)
      return true
    }
    // A save without schedule changes leaves isSuccess true; it must not report this request as done.
    setIsSuccess(false)
    // Shown regardless of showNotifications: the editor save buttons rely on this message.
    if (schedules?.some(isMissingDate) === true) {
      void messageApi.error(t('schedule.missing-date'))
      return false
    }
    const result = await updateSchedulesApi({
      elementType,
      id,
      body: {
        items: schedules?.map((schedule: Schedule): UpdateSchedule => ({
          id: schedule.id > 0 ? schedule.id : null,
          date: schedule.date,
          action: schedule.action,
          version: schedule.version ?? null,
          active: schedule.active
        }))
      }
    })

    return result.error === undefined
  }

  return { isLoading, isSuccess, isError, error, saveSchedules }
}
