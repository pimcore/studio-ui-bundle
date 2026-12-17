/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { useContext, useEffect, useState } from 'react'
import { PreviewView } from './preview-view'
import { AssetContext } from '@Pimcore/modules/asset/asset-provider'
import {
  ContentLayout
} from '@Pimcore/components/content-layout/content-layout'
import { Content } from '@Pimcore/components/content/content'
import { getPrefix } from '@Pimcore/app/api/pimcore/route'
import { useAssetDraft } from '@Pimcore/modules/asset/hooks/use-asset-draft'
import { fetchBlobWithPolling } from '@Pimcore/utils/polling-helper'

const PreviewContainer = (): React.JSX.Element => {
  const [url, setUrl] = useState<string>('')
  const { id } = useContext(AssetContext)
  const { isLoading } = useAssetDraft(id)

  useEffect(() => {
    if (isLoading) {
      return
    }

    let objectUrl: string | undefined
    let isCancelled = false

    setUrl('')

    fetchBlobWithPolling({
      url: `${getPrefix()}/assets/${id}/download`,
      onSuccess: (blob) => {
        if (isCancelled) {
          return
        }

        objectUrl = URL.createObjectURL(blob)
        setUrl(objectUrl)
      }
    }).catch(console.error)

    return () => {
      isCancelled = true

      if (objectUrl !== undefined) {
        URL.revokeObjectURL(objectUrl)
      }
    }
  }, [id, isLoading])

  if (isLoading || url === '') {
    return <Content loading />
  }

  return (
    <ContentLayout>
      <PreviewView
        src={ url }
      />
    </ContentLayout>
  )
}

export { PreviewContainer }
