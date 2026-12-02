/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { Toolbar } from '@Pimcore/components/toolbar/toolbar'
import { ClassDefinitionSelect } from '@Pimcore/modules/data-object/listing/decorator/class-definition-selection/components/class-definition-select/class-definition-select'
import { ProvidedTypeSelect } from '@Pimcore/modules/element/components/type-select/provided-type-select'
import { SearchTermFilter } from '@Pimcore/modules/element/listing/decorators/general-filters/view-layer/components/search/search-term-filter'
import { useSearchInputFocus } from '@Pimcore/modules/search/modal/search-input-focus'
import { useSearch } from '@Pimcore/modules/search/provider/use-search'
import { elementTypes } from '@Pimcore/types/enums/element/element-type'
import React from 'react'

export const TopBar = (): React.JSX.Element => {
  const { isOpen, setSearchTerm } = useSearch()
  const searchInputRef = useSearchInputFocus(elementTypes.dataObject)

  return (
    <Toolbar
      padding={ { left: 'none', right: 'none' } }
      position='none'
      // The search-mode warning line needs a second row.
      size='auto'
      theme='secondary'
    >
      <SearchTermFilter
        onCommit={ isOpen ? setSearchTerm : undefined }
        prefixControls={
          <>
            <ProvidedTypeSelect />
            <ClassDefinitionSelect nullable />
          </>
        }
        searchInputRef={ searchInputRef }
      />
    </Toolbar>
  )
}
