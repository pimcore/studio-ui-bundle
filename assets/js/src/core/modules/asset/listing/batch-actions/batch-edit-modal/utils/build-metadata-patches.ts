/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { isNil, isPlainObject } from 'lodash'
import { type PatchCustomMetadata } from '@Pimcore/modules/asset/asset-api-slice-enhanced'
import { BatchAppendMode } from '@Pimcore/modules/data-object/listing/batch-actions/batch-append-mode/batch-append-mode'
import { type BatchEdit } from '../batch-edit-provider'

export type BatchEditFormValues = Record<string, Record<string, unknown> | undefined>

export interface MetadataPatch extends PatchCustomMetadata {
  action?: BatchAppendMode
}

// The generated type only knows string data, the endpoint accepts the value of any metadata type.
type PatchData = PatchCustomMetadata['data']

interface BatchAppendValue {
  action: BatchAppendMode
  data: PatchData
}

const isBatchAppendValue = (value: unknown): value is BatchAppendValue => {
  return isPlainObject(value) && Object.values(BatchAppendMode).includes((value as BatchAppendValue).action)
}

/**
 * Turns the batch edit form values into the metadata entries of the asset patch endpoint.
 *
 * The endpoint expects the append mode as "action" next to "data", not inside of it. It clears a field when
 * "data" is null, regardless of the action, so adding or removing nothing has to be sent as an empty list.
 */
export const buildMetadataPatches = (
  batchEdits: BatchEdit[],
  values: BatchEditFormValues
): MetadataPatch[] => {
  return batchEdits.map((batchEdit) => {
    const value = values[batchEdit.rowId]?.[batchEdit.key]
    const patch = {
      name: batchEdit.key,
      language: batchEdit.locale ?? null,
      type: batchEdit.type
    }

    if (!isBatchAppendValue(value)) {
      return { ...patch, data: value as PatchData }
    }

    const { action, data } = value

    return {
      ...patch,
      action,
      data: action !== BatchAppendMode.Replace && isNil(data) ? [] as unknown as PatchData : data
    }
  })
}
