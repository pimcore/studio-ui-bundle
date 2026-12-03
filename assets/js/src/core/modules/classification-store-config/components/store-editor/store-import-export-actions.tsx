/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React from 'react'
import { ImportExportActionsView } from '@Pimcore/modules/field-definitions/components/editor/items/detail/import-export-actions'
import { type ImportExportConfig } from '@Pimcore/modules/field-definitions/components/editor/settings-provider'
import { useStoreImport } from '@Pimcore/modules/classification-store-config/components/store-editor/store-import-provider'
import { getStoreImportUrl } from '@Pimcore/modules/classification-store-config/components/store-editor/store-import-endpoint'
import { useStoreReplaceWarning } from '@Pimcore/modules/classification-store-config/components/store-editor/use-store-replace-warning'
import { api } from '@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced'
import { isAllowed } from '@Pimcore/modules/auth/permission-helper'
import { UserPermission } from '@Pimcore/modules/auth/enums/user-permission'
import { getPrefix } from '@Pimcore/app/api/pimcore/route'

interface IStoreImportExportActionsProps {
  storeId: number
}

const storeImportExportConfig: ImportExportConfig = {
  getExportUrl: (id) => `${getPrefix()}/classification-store/configuration/stores/${id}/export`,
  getImportUrl: (id) => getStoreImportUrl(id),
  importModalTitleKey: 'classification-store.import',
  successMessageKey: 'classification-store.import-success',
  // The keys, groups, collections and sub groups collections all provide this tag.
  getImportInvalidation: () => api.util.invalidateTags(['Classification Store'])
}

export const StoreImportExportActions = ({ storeId }: IStoreImportExportActionsProps): React.JSX.Element => {
  const { notifyImported } = useStoreImport()
  const allowed = isAllowed(UserPermission.ClassificationStore)
  // The one question the import asks: what the file removes. Only Pimcore locales are accepted in
  // a file, so there is nothing left to bind a column to.
  const confirmImport = useStoreReplaceWarning(storeId, allowed)

  if (!allowed) {
    return <></>
  }

  return (
    <ImportExportActionsView
      config={ storeImportExportConfig }
      confirmImport={ confirmImport }
      itemId={ storeId }
      onImported={ notifyImported }
    />
  )
}
