/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { store } from '@Pimcore/app/store'
import { api } from '@Pimcore/modules/element/element-api-slice-enhanced'
import { tagNames } from '@Pimcore/app/api/pimcore/tags'
import { AbstractBatchEditJob } from '@Pimcore/modules/execution-engine/jobs/batch-edit/abstract-batch-edit-job'
import { AbstractFolderBatchEditJob } from '@Pimcore/modules/execution-engine/jobs/batch-edit/abstract-folder-batch-edit-job'
import { DataObjectBatchEditJob } from '@Pimcore/modules/execution-engine/jobs/batch-edit/data-object-batch-edit-job'
import { MessageBusJobHandler } from '@Pimcore/modules/execution-engine/message-handlers/message-bus-job/message-bus-job-handler'
import { type JobRunOptions } from '@Pimcore/modules/execution-engine/jobs/job-interface'
import { type JobRun } from '@Pimcore/modules/execution-engine/execution-engine-api-slice.gen'

jest.mock('@Pimcore/app/store', () => ({
  store: { dispatch: jest.fn() }
}))

jest.mock('@Pimcore/modules/execution-engine/message-handlers/message-bus-job/message-bus-job-handler', () => ({
  MessageBusJobHandler: jest.fn().mockImplementation(() => ({}))
}))
jest.mock('i18next', () => ({ t: (key: string) => key }))
jest.mock('@Pimcore/modules/app/error-handler', () => ({
  default: jest.fn(),
  GeneralError: class {} // eslint-disable-line @typescript-eslint/no-extraneous-class
}))

const messageBus: Pick<JobRunOptions['messageBus'], 'registerHandler'> = { registerHandler: jest.fn() }

/**
 * Regression test for pimcore/platform-version#915:
 * the listing grid kept showing the old values after a batch edit job finished, because the
 * grid was only refreshed by the "Reload" button of the job notification.
 */
describe('AbstractBatchEditJob: grid refresh after the job finished', () => {
  const runAndGetCompletion = async (
    refreshGrid: () => Promise<void>,
    onFinish?: () => void
  ): Promise<(data: { isFinished: boolean, status: string }) => Promise<void>> => {
    const job = new DataObjectBatchEditJob({
      patchObjectsByIds: jest.fn().mockResolvedValue({ data: { jobRunId: 7 } }),
      selectedRowsIds: [303, 304],
      values: { name: 'Isetta' },
      assetContextId: 1,
      refreshGrid,
      onFinish
    })
    await job.run({ messageBus: messageBus as any })

    const handlerOptions = (MessageBusJobHandler as unknown as jest.Mock).mock.calls.at(-1)?.[0]
    return handlerOptions.onJobCompletion
  }

  beforeEach(() => {
    jest.clearAllMocks()
    jest.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('refreshes the grid when the job finished successfully', async () => {
    const refreshGrid = jest.fn().mockResolvedValue(undefined)
    const onJobCompletion = await runAndGetCompletion(refreshGrid)

    await onJobCompletion({ isFinished: true, status: 'finished' })

    expect(refreshGrid).toHaveBeenCalledTimes(1)
  })

  it('refreshes the grid before onFinish runs', async () => {
    const calls: string[] = []
    const refreshGrid = jest.fn().mockImplementation(async () => { calls.push('refresh') })
    const onFinish = jest.fn().mockImplementation(() => { calls.push('finish') })
    const onJobCompletion = await runAndGetCompletion(refreshGrid, onFinish)

    await onJobCompletion({ isFinished: true, status: 'finished' })

    expect(calls).toEqual(['refresh', 'finish'])
  })

  it('runs onFinish even when the grid refresh fails', async () => {
    const refreshGrid = jest.fn().mockRejectedValue(new Error('network'))
    const onFinish = jest.fn()
    const onJobCompletion = await runAndGetCompletion(refreshGrid, onFinish)

    await onJobCompletion({ isFinished: true, status: 'finished' })

    expect(onFinish).toHaveBeenCalledTimes(1)
  })

  it('does not refresh the grid when the job did not finish', async () => {
    const refreshGrid = jest.fn().mockResolvedValue(undefined)
    const onJobCompletion = await runAndGetCompletion(refreshGrid)

    await onJobCompletion({ isFinished: false, status: 'failed' })

    expect(refreshGrid).not.toHaveBeenCalled()
  })
})

/**
 * A batch edit job that survives a page reload is rebuilt by the static rehydrate(), which has
 * no grid context. The listings still have to pick up the new values once it finished.
 */
describe.each([
  ['AbstractBatchEditJob', AbstractBatchEditJob, 'studio_ee_job_patch_elements'],
  ['AbstractFolderBatchEditJob', AbstractFolderBatchEditJob, 'studio_ee_job_patch_folder_elements']
])('%s: grid refresh after a rehydrated job finished', (_, job, jobName) => {
  const dispatchMock = store.dispatch as unknown as jest.Mock

  const rehydrateAndGetCompletion = (state: string): ((data: { isFinished: boolean, status: string }) => Promise<void>) | undefined => {
    job.rehydrate([{ id: 7, jobName, state } as unknown as JobRun])

    const handlerOptions = (MessageBusJobHandler as unknown as jest.Mock).mock.calls.at(-1)?.[0]
    return handlerOptions.onJobCompletion
  }

  beforeEach(() => {
    jest.clearAllMocks()
  })

  it.each(['running', 'queued'])('refreshes the asset and data object grids when a %s job finished', async (state) => {
    const onJobCompletion = rehydrateAndGetCompletion(state)

    await onJobCompletion?.({ isFinished: true, status: 'finished' })

    expect(dispatchMock.mock.calls.map(([action]) => action)).toEqual([
      api.util.invalidateTags([tagNames.ASSET_GRID, tagNames.DATA_OBJECT_GRID])
    ])
  })

  it('does not refresh the grids when the job did not finish', async () => {
    const onJobCompletion = rehydrateAndGetCompletion('running')

    await onJobCompletion?.({ isFinished: false, status: 'failed' })

    expect(dispatchMock).not.toHaveBeenCalled()
  })

  it('does not listen for the completion of a job that is no longer active', () => {
    expect(rehydrateAndGetCompletion('finished')).toBeUndefined()
  })
})
