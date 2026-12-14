/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { type AvailableColumn } from '@Pimcore/modules/element/listing/decorators/utils/column-configuration/context-layer/provider/available-columns/available-columns-provider'
import { type ClassificationStoreKeySelection } from '@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced'
import { buildClassificationStoreColumns } from '../build-classification-store-columns'

const FIELD_NAME = 'technicalAttributes'
const GROUP_ID = 3
const KEY_ID = 12

const baseColumn: AvailableColumn = {
  key: FIELD_NAME,
  type: 'dataobject.classificationstore',
  group: {},
  sortable: false,
  editable: true,
  localizable: true,
  config: { fieldDefinition: { name: FIELD_NAME } }
}

const heightDefinition = { fieldtype: 'input', name: 'height' }

// Group by Key is the only tab batch edit offers, so the group title arrives on the key payload
const keyPayload = (group: Partial<ClassificationStoreKeySelection>): ClassificationStoreKeySelection =>
  ({ id: KEY_ID, name: 'height', description: '', definition: heightDefinition, groupId: GROUP_ID, ...group })

const groupTitleOf = (columns: AvailableColumn[]): unknown[] =>
  columns.map((column) => [(column.config as any).groupTitle, (column.config as any).groupTitleTranslated])

// AC9: the row's tag is built from this configuration alone, so the group half has to travel with it
describe('the group title a batch-edit row carries', () => {
  it('takes the group title off the key payload, and whether a label row supplied it', () => {
    const result = buildClassificationStoreColumns(baseColumn, [
      keyPayload({ groupTitle: 'Dimensions', groupTitleTranslated: true }),
      keyPayload({ id: 9, name: 'width', groupTitle: 'dimensions', groupTitleTranslated: false })
    ], [])

    expect(groupTitleOf(result)).toEqual([['Dimensions', true], ['dimensions', false]])
  })

  // AC10: a group that resolved no title carries null, so the tag reads exactly as it does today
  it('carries no group title where the group resolved none', () => {
    expect(groupTitleOf(buildClassificationStoreColumns(baseColumn, [keyPayload({ groupTitle: null })], [])))
      .toEqual([[null, false]])
  })
})
