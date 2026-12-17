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
import React from 'react'
import { renderHook } from '@testing-library/react'
import { Container } from 'inversify'
import { DynamicTypeBatchEditMetadataManyToManyRelation } from './dynamic-type-batch-edit-metadata-many-to-many-relation'
import { DynamicTypeBatchEditRegistry } from '../../dynamic-type-batch-edit-registry'
import { DynamicTypeBatchEditMetadataManyToManyRelationComponent } from '../../components/metadata-many-to-many-relation/dynamic-type-batch-edit-metadata-many-to-many-relation-component'
import { useDynamicTypeResolver } from '@Pimcore/modules/element/dynamic-types/resolver/hooks/use-dynamic-type-resolver'
import { DynamicTypeRegistryContext } from '@Pimcore/modules/element/dynamic-types/registry/provider/dynamic-type-registry-provider'
import { ContainerContext } from '@Pimcore/app/depency-injection'
import { shouldIncludeColumnItem } from '@Pimcore/modules/asset/listing/batch-actions/batch-edit-modal/utils/dropdown-filter'
import { type BatchEdit } from '@Pimcore/modules/asset/listing/batch-actions/batch-edit-modal/batch-edit-provider'

// The component module pulls in the whole component library; the type only creates its element here.
jest.mock('../../components/metadata-many-to-many-relation/dynamic-type-batch-edit-metadata-many-to-many-relation-component', () => ({
  DynamicTypeBatchEditMetadataManyToManyRelationComponent: () => null
}))

/**
 * Regression test for platform-version#914: manyToManyRelation metadata columns were missing in the asset batch edit.
 */
describe('DynamicTypeBatchEditMetadataManyToManyRelation', () => {
  const column = {
    key: 'CarImages.cars',
    group: ['CarImages'],
    editable: true,
    localizable: false,
    type: 'metadata.manyToManyRelation',
    mainType: 'metadata.manyToManyRelation',
    frontendType: 'manyToManyRelation'
  }
  const addedColumn = { ...column, rowId: 'row-1' } as unknown as BatchEdit

  type HasType = Parameters<typeof shouldIncludeColumnItem>[2]

  const renderResolver = (): ReturnType<typeof useDynamicTypeResolver> => {
    const registry = new DynamicTypeBatchEditRegistry()
    registry.registerDynamicType(new DynamicTypeBatchEditMetadataManyToManyRelation())

    const container = new Container()
    container.bind('DynamicTypes/BatchEditRegistry').toConstantValue(registry)

    const wrapper = ({ children }: { children: React.ReactNode }): React.JSX.Element => (
      <ContainerContext.Provider value={ container }>
        <DynamicTypeRegistryContext.Provider value={ { serviceIds: ['DynamicTypes/BatchEditRegistry'] } }>
          {children}
        </DynamicTypeRegistryContext.Provider>
      </ContainerContext.Provider>
    )

    return renderHook(() => useDynamicTypeResolver(), { wrapper }).result.current
  }

  it('offers the metadata column in the asset batch edit', () => {
    expect(shouldIncludeColumnItem(column, [], renderResolver().hasType as HasType)).toBe(true)
  })

  it('does not offer it again once it was added or when it is not editable', () => {
    const { hasType } = renderResolver()

    expect(shouldIncludeColumnItem(column, [addedColumn], hasType as HasType)).toBe(false)
    expect(shouldIncludeColumnItem({ ...column, editable: false }, [], hasType as HasType)).toBe(false)
  })

  it('renders the relation batch edit for the metadata column', () => {
    const { ComponentRenderer } = renderResolver().getComponentRenderer({
      target: 'BATCH_EDIT',
      dynamicTypeIds: [column.type, column.frontendType]
    })

    expect((ComponentRenderer?.({ batchEdit: column }) as React.ReactElement | undefined)?.type)
      .toBe(DynamicTypeBatchEditMetadataManyToManyRelationComponent)
  })

  it('does not apply to data object relation columns', () => {
    expect(renderResolver().hasType({ target: 'BATCH_EDIT', dynamicTypeIds: ['dataobject.other', 'manyToManyRelation'] })).toBe(false)
  })
})
