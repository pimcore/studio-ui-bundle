/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { DataObjectBatchEditJob } from '@Pimcore/modules/execution-engine/jobs/batch-edit/data-object-batch-edit-job'
import { MessageBusJobHandler } from '@Pimcore/modules/execution-engine/message-handlers/message-bus-job/message-bus-job-handler'
import { type JobRunOptions } from '@Pimcore/modules/execution-engine/jobs/job-interface'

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
