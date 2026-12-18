/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { ImageView } from '@Pimcore/components/grid/columns/views/image/image-view'
import { type Asset } from '@Pimcore/modules/asset/asset-api-slice-enhanced'
import { useAssetHelper } from '@Pimcore/modules/asset/hooks/use-asset-helper'
import type { CellContext } from '@Pimcore/components/grid/grid-table'
import React from 'react'
import { Icon } from '@Pimcore/components/icon/icon'
import {
  useStyle
} from '@Pimcore/modules/element/dynamic-types/definitions/grid-cell/components/asset-preview/asset-preview-cell.styles'
import { onKeyEnterExecuteClick } from '@Pimcore/utils/helpers'
import { Button } from '@Pimcore/components/button/button'
import {
  useIsElementSelectorListing
} from '@Pimcore/modules/element/element-selector/provider/is-element-selector-listing/use-is-element-selector-listing'
import { actionTooltipDelay, Tooltip } from '@Pimcore/components/tooltip/tooltip'
import { useTranslation } from 'react-i18next'

type PreviewContainerProps = CellContext<Asset, string | undefined> | undefined

const AssetPreviewCell = (props: PreviewContainerProps): React.JSX.Element => {
  const { t } = useTranslation()
  const { styles } = useStyle()
  const { openAsset } = useAssetHelper()
  const { isElementSelector } = useIsElementSelectorListing()

  function openAssetWidget (): void {
    if (props !== undefined) {
      const asset = props.row.original

      openAsset({
        config: {
          id: asset.id
        }
      })
    }
  }

  const renderPreview = (props: any): React.JSX.Element => {
    if ('thumbnail' in props && props.thumbnail !== null) {
      return (
        <ImageView
          onClick={ isElementSelector ? undefined : openAssetWidget }
          src={ props.thumbnail }
          style={ isElementSelector ? undefined : { cursor: 'pointer' } }
        />
      )
    } else if ('icon' in props) {
      const icon = (
        <Icon
          { ...props.icon }
          options={ { width: 50, height: 50 } }
        />
      )

      if (isElementSelector) {
        return icon
      }

      return (
        <Tooltip
          mouseEnterDelay={ actionTooltipDelay }
          title={ t('open') }
        >
          <Button
            aria-label={ t('open') }
            icon={ icon }
            onClick={ openAssetWidget }
            onKeyDown={ onKeyEnterExecuteClick }
            type={ 'link' }
          />
        </Tooltip>
      )
    }

    return <></>
  }

  return (
    <div className={ styles.cell }>
      {props?.getValue() !== undefined && (
        renderPreview(props.getValue())
      )}
    </div>
  )
}

export { AssetPreviewCell }
