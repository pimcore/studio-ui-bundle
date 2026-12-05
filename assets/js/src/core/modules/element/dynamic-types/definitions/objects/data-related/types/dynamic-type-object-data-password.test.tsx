/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import 'reflect-metadata'
import { type FormInstance } from 'antd'
import { DynamicTypeObjectDataPassword, type PasswordObjectDataDefinition } from './dynamic-type-object-data-password'
import { type GetGridCellDefinitionProps, type WithEditModalGridCellDefinition } from '../dynamic-type-object-data-abstract'

jest.mock('@Pimcore/app/depency-injection', () => ({ container: { get: () => undefined } }))
jest.mock('@Pimcore/app/config/services/service-ids', () => ({ serviceIds: {} }))
jest.mock('@sdk/utils', () => ({ isNonEmptyString: () => false }))
jest.mock('@Pimcore/utils/helpers', () => ({ respectLineBreak: (value: string) => value }))
jest.mock('@Pimcore/components/icon/icon', () => ({ Icon: () => null }))
jest.mock('@Pimcore/components/input-password/input-password', () => ({ InputPassword: () => null }))
jest.mock('../helpers/label/field-label', () => ({ FieldLabel: () => null }))
jest.mock('../providers/field-width/field-width-provider', () => ({ defaultFieldWidthValues: { medium: 300 } }))
jest.mock('../components/grid-cells/image/default-preview', () => ({ DefaultPreview: () => null }))
jest.mock('../helpers/relations/utils/label-deleted-relations', () => ({ labelDeletedRelations: () => undefined }))
jest.mock('../../grid-cell-preview/grid-cell-cell-preview-wrapper/grid-cell-preview-wrapper', () => ({ GridCellPreviewWrapper: () => null }))

const gridCellProps = { objectProps: { name: 'secret', title: 'Secret' } } as unknown as GetGridCellDefinitionProps

const editModalDefinition = (type: DynamicTypeObjectDataPassword): WithEditModalGridCellDefinition =>
  type.getGridCellDefinition(gridCellProps) as WithEditModalGridCellDefinition

describe('DynamicTypeObjectDataPassword grid cell', () => {
  it('keeps the display placeholder out of the value the grid edit modal applies', () => {
    const definition = editModalDefinition(new DynamicTypeObjectDataPassword())

    expect(definition.mode).toBe('edit-modal')
    expect(definition.handleDefaultValue).toBeUndefined()
  })

  it('hands a default that may be saved to the grid edit modal', () => {
    class SavedDefaultType extends DynamicTypeObjectDataPassword {
      isDefaultValueDisplayOnly = false
    }
    const type = new SavedDefaultType()

    expect(editModalDefinition(type).handleDefaultValue).toBe(type.handleDefaultValue)
  })
})

describe('DynamicTypeObjectDataPassword default value', () => {
  const applyDefault = (value: unknown): jest.Mock => {
    const setFieldValue = jest.fn()
    const form = { getFieldValue: () => value, setFieldValue } as unknown as FormInstance
    new DynamicTypeObjectDataPassword().handleDefaultValue(gridCellProps.objectProps as PasswordObjectDataDefinition, form, ['secret'])
    return setFieldValue
  }

  it('shows the placeholder for a stored password', () => {
    expect(applyDefault('$2y$10$hash')).toHaveBeenCalledWith(['secret'], '********')
  })

  it.each([null, undefined, ''])('leaves the field empty when nothing is stored (%p)', (value) => {
    expect(applyDefault(value)).not.toHaveBeenCalled()
  })
})
