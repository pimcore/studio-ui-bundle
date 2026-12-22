/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { getPrefix } from '@Pimcore/app/api/pimcore/route'
import { invalidatingTags } from '@Pimcore/app/api/pimcore/tags'
import { api } from '@Pimcore/modules/element/editor/shared-tab-manager/tabs/tags/tags-api-slice-enhanced'
import { ImportExportActionsView } from '@Pimcore/modules/field-definitions/components/editor/items/detail/import-export-actions'
import { type ImportExportConfig } from '@Pimcore/modules/field-definitions/components/editor/settings-provider'
import React from 'react'

/** Export and import always cover the whole tag tree, but the shared view does nothing without an id. */
const TAG_TREE_ID = 'tags'

const tagImportExportConfig: ImportExportConfig = {
  getExportUrl: () => `${getPrefix()}/tags/export`,
  getImportUrl: () => `${getPrefix()}/tags/import`,
  importModalTitleKey: 'tag-configuration.import.title',
  importModalDescriptionKey: 'tag-configuration.import.description',
  successMessageKey: 'tag-configuration.import.success',
  getImportInvalidation: () => api.util.invalidateTags(invalidatingTags.AVAILABLE_TAGS())
}

export const TagImportExportActions = (): React.JSX.Element => (
  <ImportExportActionsView
    config={ tagImportExportConfig }
    inline
    itemId={ TAG_TREE_ID }
  />
)
