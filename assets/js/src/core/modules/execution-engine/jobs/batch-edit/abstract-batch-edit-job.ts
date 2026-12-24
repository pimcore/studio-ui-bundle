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
import { store } from '@Pimcore/app/store'
import { tagNames } from '@Pimcore/app/api/pimcore/tags'
import { api } from '@Pimcore/modules/element/element-api-slice-enhanced'
import trackError, { GeneralError } from '@Pimcore/modules/app/error-handler'
import { type JobInterface, type JobRunOptions } from '../job-interface'
import { MessageBusJobHandler, type JobCompletionData } from '../../message-handlers/message-bus-job/message-bus-job-handler'
import { BatchedStepProgressCalculator } from '../../message-handlers/message-bus-job/progress-calculator/batched-step-progress-calculator'
import { type JobButtonCustomizationContext } from '../../message-handlers/message-bus-job/message-bus-job-notification'
import { t } from 'i18next'
import { type RehydratableJob, type JobRunList } from '../../services/job-rehydration-registry'

export interface AbstractBatchEditJobOptions {
  assetContextId: number
  refreshGrid: () => Promise<void>
  onFinish?: () => void | Promise<void>
}

export interface BatchEditHandlerOptions {
  jobRunId: number
  onJobCompletion?: (data: JobCompletionData) => Promise<void>
  onRetry?: () => Promise<void>
  onCustomizeButtons?: (context: JobButtonCustomizationContext) => void
}

export abstract class AbstractBatchEditJob implements JobInterface {
  static readonly jobNames: readonly string[] = ['studio_ee_job_patch_elements', 'studio_ee_job_rewrite_element_references']

  protected readonly assetContextId: number
  protected readonly onFinish?: () => void | Promise<void>
  protected readonly refreshGrid: () => Promise<void>

  constructor (options: AbstractBatchEditJobOptions) {
    this.assetContextId = options.assetContextId
    this.onFinish = options.onFinish
    this.refreshGrid = options.refreshGrid
  }

  async run (options: JobRunOptions): Promise<void> {
    const { messageBus } = options

    try {
      const jobRunId = await this.executeEditRequest()

      if (isNil(jobRunId)) {
        await this.handleJobFailure(new Error('No jobRunId returned from edit request'))
        return
      }

      const handler = this.createHandler({
        jobRunId,
        onJobCompletion: async (data: JobCompletionData) => {
          if (data.isFinished) {
            try {
              await this.handleCompletion()
            } catch (error) {
              await this.handleJobFailure(error)
            }
          } else {
            await this.handleJobFailure(new Error(`Job failed with status: ${data.status}`))
          }
        },
        onRetry: async () => {
          await this.run(options)
        },
        onCustomizeButtons: (context: JobButtonCustomizationContext) => {
          const reloadAction = {
            label: t('jobs.job.button-reload'),
            handler: async () => {
              await this.refreshGrid()
            }
          }

          context.addSuccessButton(reloadAction)
          context.addFinishedWithErrorsButton(reloadAction)
        }
      })

      messageBus.registerHandler(handler)
    } catch (error: any) {
      await this.handleJobFailure(error)
      trackError(new GeneralError(error.message as string))
    }
  }

  protected abstract executeEditRequest (): Promise<number | null>

  protected async handleCompletion (): Promise<void> {
    try {
      await this.refreshGrid()
    } finally {
      if (this.onFinish !== undefined) {
        await this.onFinish()
      }
    }
  }

  protected async handleJobFailure (error: any): Promise<void> {
    console.error('Batch edit job failed:', error)
  }

  private createHandler (options: BatchEditHandlerOptions): MessageBusJobHandler {
    return (this.constructor as typeof AbstractBatchEditJob).buildHandler(options)
  }

  protected static buildHandler (options: BatchEditHandlerOptions): MessageBusJobHandler {
    return new MessageBusJobHandler({
      jobRunId: options.jobRunId,
      title: t('batch-edit.job-title'),
      progressCalculator: new BatchedStepProgressCalculator(),
      onJobCompletion: options.onJobCompletion,
      onRetry: options.onRetry,
      onCustomizeButtons: options.onCustomizeButtons
    })
  }

  // A rehydrated job has no grid context and does not know its element type, so all listings are refreshed.
  private static invalidateGrids (): void {
    store.dispatch(api.util.invalidateTags([tagNames.ASSET_GRID, tagNames.DATA_OBJECT_GRID]))
  }

  static rehydrate (jobRuns: JobRunList): MessageBusJobHandler {
    const [parent] = jobRuns
    const isActive = ['running', 'queued'].includes(parent.state)
    return this.buildHandler({
      jobRunId: parent.id,
      onJobCompletion: isActive
        ? async (data) => {
          if (data.isFinished) {
            AbstractBatchEditJob.invalidateGrids()
          }
        }
        : undefined
    })
  }
}

void (AbstractBatchEditJob satisfies RehydratableJob)
