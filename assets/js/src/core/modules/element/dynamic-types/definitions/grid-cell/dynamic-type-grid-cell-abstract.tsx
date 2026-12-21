/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { type DefaultCellProps } from '@Pimcore/components/grid/columns/default-cell'
import type { ColumnMeta } from '@Pimcore/components/grid/grid-table'
import { injectable } from 'inversify'
import { type ReactElement } from 'react'
import { DynamicTypeAbstract } from '../../registry/dynamic-type-registry-abstract'

export interface AbstractGridCellDefinition extends DefaultCellProps { }

// @todo check for copy and paste handler implementation
@injectable()
export abstract class DynamicTypeGridCellAbstract extends DynamicTypeAbstract {
  abstract readonly id: string
  abstract getGridCellComponent (props: AbstractGridCellDefinition): ReactElement<AbstractGridCellDefinition>

  getDefaultGridColumnWidth (props: ColumnMeta<any, any>): number | undefined {
    return undefined
  }
}
