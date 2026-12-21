/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { type ReactElement } from 'react'
import { type AbstractGridCellDefinition, DynamicTypeGridCellAbstract } from '../../dynamic-type-grid-cell-abstract'
import { injectable } from 'inversify'
import { type Asset } from '@Pimcore/modules/asset/asset-api-slice-enhanced'
import { type CellContext } from '@Pimcore/components/grid/grid-table'
import { AssetPreviewCell } from '../../components/asset-preview/asset-preview-cell'

@injectable()
export class DynamicTypeGridCellAssetPreview extends DynamicTypeGridCellAbstract {
  readonly id = 'asset-preview'

  getGridCellComponent (props: AbstractGridCellDefinition): ReactElement<AbstractGridCellDefinition> {
    // the grid hands over its cell context for any row type; TanStack Table 9 no longer lets that pass as the asset one
    return <AssetPreviewCell { ...(props as unknown as CellContext<Asset, string | undefined>) } />
  }
}
