/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { useContext, useState } from 'react'
import { Alert, type MenuProps } from 'antd'
import { useTranslation } from 'react-i18next'
import { isNil, isEmpty, omit, isString, isArray } from 'lodash'
import { Icon } from '@Pimcore/components/icon/icon'
import { SanitizeHtml } from '@Pimcore/components/sanitize-html/sanitize-html'
import { EditableHtmlDropContainer } from '@Pimcore/components/editable-html-drop-container'
import { useElementSelector } from '@Pimcore/modules/element/element-selector/provider/element-selector/use-element-selector'
import { SelectionType } from '@Pimcore/modules/element/element-selector/provider/element-selector/element-selector-provider'
import { useElementHelper } from '@Pimcore/modules/element/hooks/use-element-helper'
import { locateElementInTree } from '@Pimcore/modules/element/utils/tree-utils'
import { useDocumentRenderletRenderQuery } from '@Pimcore/modules/document/document-api-slice-enhanced'
import { DocumentContext } from '@Pimcore/modules/document/document-provider'
import { type RenderletValue, type RenderletEditableConfig } from './renderlet-editable'
import { type ElementType } from '@Pimcore/types/enums/element/element-type'
import { mapToLegacyElementType } from '@Pimcore/modules/element/utils/element-type'

export interface RenderletContentProps {
  value?: RenderletValue
  config?: RenderletEditableConfig
  onChange: (value: RenderletValue | null) => void
  className?: string
}

function getElementType (type: string | undefined): ElementType | undefined {
  if (isNil(type)) return undefined
  return type === 'object' ? 'data-object' : type as ElementType
}

export const RenderletContent = ({
  value,
  config,
  onChange,
  className
}: RenderletContentProps): React.JSX.Element => {
  const { t } = useTranslation()
  const [htmlContent, setHtmlContent] = useState<string>('')
  const { id: documentId } = useContext(DocumentContext)

  const defaultHeight = 100

  const shouldFetchRenderlet = !isNil(value?.id) &&
    (!isNil(config?.controller) && config.controller.length > 0)
  const apiParams = shouldFetchRenderlet
    ? {
        // The editable config (width, height, title, reload, className, class) and the custom keys.
        // The "type" of the config are the allowed element types, "type" is always the type of the element.
        ...omit(config, ['controller', 'template', 'type']),
        id: value.id!,
        type: value.type!,
        subtype: value.subtype,
        controller: config.controller,
        template: config?.template,
        parentDocumentId: documentId
      }
    : undefined

  const { data: renderletBlob, isLoading, error } = useDocumentRenderletRenderQuery(
    apiParams!,
    {
      skip: !shouldFetchRenderlet
    }
  )

  const hasContent = !isLoading && shouldFetchRenderlet

  const { openElement } = useElementHelper()

  const isFetchError = !isNil(error) && 'status' in error
  const actualError = isFetchError && error.status !== 'PARSING_ERROR' ? error : undefined
  const htmlFromError = isFetchError && error.status === 'PARSING_ERROR' && 'data' in error && !isNil(error.data)
    ? String(error.data)
    : null

  const getErrorMessage = (): string | undefined => {
    if (isNil(actualError)) return undefined

    try {
      if (typeof actualError === 'object' && 'data' in actualError && !isNil(actualError.data)) {
        const errorData = isString(actualError.data) ? JSON.parse(actualError.data) : actualError.data
        if (!isNil(errorData) && typeof errorData === 'object' && 'message' in errorData) {
          return errorData.message
        }
      }
    } catch {
      // JSON parsing failed - return undefined to fall back to no description
    }

    return undefined
  }

  React.useEffect(() => {
    if (!isNil(renderletBlob)) {
      renderletBlob.text().then(html => {
        setHtmlContent(html)
      }).catch(() => {
        setHtmlContent('')
      })
    } else if (!isNil(htmlFromError) && htmlFromError.length > 0) {
      setHtmlContent(htmlFromError)
    } else {
      setHtmlContent('')
    }
  }, [renderletBlob, htmlFromError])

  const { open: openElementSelector } = useElementSelector({
    selectionType: SelectionType.Single,
    areas: {
      asset: isNil(config?.type) || config.type === 'asset',
      document: isNil(config?.type) || config.type === 'document',
      object: isNil(config?.type) || config.type === 'object'
    },
    config: {
      objects: !isNil(config?.className)
        ? {
            allowedClasses: isArray(config.className) ? config.className : [config.className]
          }
        : undefined
    },
    onFinish: (event) => {
      if (!isEmpty(event.items)) {
        const selectedElement = event.items[0]
        const newValue: RenderletValue = {
          id: selectedElement.data.id,
          type: mapToLegacyElementType(selectedElement.elementType),
          subtype: selectedElement.data.type ?? selectedElement.data.subtype
        }
        onChange(newValue)
      }
    }
  })

  const handleEmpty = (): void => {
    onChange(null)
    setHtmlContent('')
  }

  const handleOpen = (): void => {
    if (!isNil(value?.id) && !isNil(value?.type)) {
      const elementType = getElementType(value?.type)
      if (!isNil(elementType)) {
        void openElement({
          id: value.id,
          type: elementType
        })
      }
    }
  }

  const handleSearch = (): void => {
    openElementSelector()
  }

  const handleLocateInTree = (): void => {
    const elementType = getElementType(value?.type)
    locateElementInTree(elementType, value?.id)
  }

  const contextMenuItems: MenuProps['items'] = []

  contextMenuItems.push({
    key: 'search',
    label: t('search'),
    icon: <Icon value="search" />,
    onClick: handleSearch
  })

  if (hasContent) {
    contextMenuItems.push(
      {
        key: 'open',
        label: t('open'),
        icon: <Icon value="open-folder" />,
        onClick: handleOpen
      },
      {
        key: 'locate-in-tree',
        label: t('element.locate-in-tree'),
        icon: <Icon value="target" />,
        onClick: handleLocateInTree
      },
      { type: 'divider', key: 'empty-divider' },
      {
        key: 'empty',
        label: t('empty'),
        icon: <Icon value="trash" />,
        onClick: handleEmpty
      }
    )
  }

  const getDropZoneText = (): string => {
    switch (config?.type) {
      case 'document':
        return t('drop-document-here')
      case 'asset':
        return t('drop-asset-here')
      case 'object':
        return t('drop-object-here')
      default:
        return t('drop-element-here')
    }
  }

  const errorContent = !isNil(actualError) || isFetchError
    ? (
      <Alert
        description={ getErrorMessage() }
        message={ t('error-loading-renderlet') }
        showIcon
        style={ { width: '100%' } }
        type="error"
      />
      )
    : undefined

  const renderedContent = htmlContent.length > 0
    ? <SanitizeHtml html={ htmlContent } />
    : undefined

  return (
    <EditableHtmlDropContainer
      className={ className }
      contextMenuItems={ contextMenuItems }
      defaultHeight={ defaultHeight }
      dropZoneText={ getDropZoneText() }
      error={ errorContent }
      hasContent={ hasContent }
      height={ config?.height }
      isLoading={ isLoading }
      renderedContent={ renderedContent }
      width={ config?.width }
    />
  )
}
