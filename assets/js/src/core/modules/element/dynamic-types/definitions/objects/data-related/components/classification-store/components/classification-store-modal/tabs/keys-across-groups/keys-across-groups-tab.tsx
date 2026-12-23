/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { createColumnHelper } from '@tanstack/react-table'
import { type ClassificationStoreKeyGroupRelation } from '@Pimcore/modules/data-object/classification-store/classification-store-api-slice.gen'
import {
  type ClassificationStoreGetKeyGroupRelationsApiArg,
  useClassificationStoreGetKeyGroupRelationsQuery
} from '@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced'
import { TabId } from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/components/classification-store/types'
import { ClassificationStoreCallbackTab } from '../../components/classification-store-data-tab/classification-store-callback-tab'

interface KeysAcrossGroupsTabProps {
  storeId: ClassificationStoreGetKeyGroupRelationsApiArg['storeId']
  classId: ClassificationStoreGetKeyGroupRelationsApiArg['classId']
  fieldName: ClassificationStoreGetKeyGroupRelationsApiArg['fieldName']
  singleSelection?: boolean
}

export const KeysAcrossGroupsTab = (props: KeysAcrossGroupsTabProps): React.JSX.Element => {
  const columnHelper = createColumnHelper<ClassificationStoreKeyGroupRelation>()
  const { t } = useTranslation()

  // No group column: a row stands for the key across its groups, so naming one of them would read
  // as a narrowing the picked row does not make.
  const columns = useMemo(() => [
    columnHelper.accessor('keyId', {
      header: t('classification-store.column.id'),
      size: 100
    }),
    columnHelper.accessor('keyName', {
      header: t('classification-store.column.name'),
      meta: { type: 'translate' },
      size: 200
    }),
    columnHelper.accessor('keyDescription', {
      header: t('classification-store.column.description'),
      meta: { type: 'translate', autoWidth: true },
      size: 250
    })
  ], [t])

  // Callback version only: the tab is offered where a picked key becomes a filter row, never in the
  // object editor, which lays values out per group and has no slot that spans them.
  return (
    <ClassificationStoreCallbackTab
      columns={ columns }
      queryArgs={ {
        storeId: props.storeId,
        classId: props.classId,
        fieldName: props.fieldName,
        // the page then carries each key once, under the lowest group it is assigned to
        distinctKeys: true
      } }
      queryHook={ useClassificationStoreGetKeyGroupRelationsQuery }
      singleSelection={ props.singleSelection }
      tabId={ TabId.KeysAcrossGroups }
    />
  )
}
