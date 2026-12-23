/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { type OptionalModalProps } from '@Pimcore/components/modal/factory/modal-factory'
import { LayoutProvider as DefaultLayoutProvider, useLayout as useDefaultLayout } from '@Pimcore/modules/field-definitions/components/editor/items/detail/layout-provider'
import { type DynamicTypeFieldDefinitionRegistry } from '@Pimcore/modules/field-definitions/dynamic-types/dynamic-type-field-definition-registry'
import { type FieldDefinition, type Layout } from '@Pimcore/modules/field-definitions/utils/layout-provider-factory'
import { serviceIds, useInjection } from '@sdk/app'
import { type TreeDataItem } from '@sdk/components'
import React, { type ComponentType, createContext, useContext, useMemo } from 'react'
import { type AnyMutationHook, type AnyQueryHook } from 'types/react-query'
import { type UnknownAction } from '@reduxjs/toolkit'

export interface UseDetailLayoutAccessorReturn {
  accessor: (detailData: Record<string, unknown>) => Layout | undefined
}

export interface ImportExportConfig {
  getExportUrl: (id: number | string) => string
  getImportUrl: (id: number | string) => string
  validateFile?: (file: File) => boolean
  acceptFileTypes?: string
  acceptMimeTypes?: string[]
  successMessageKey?: string
  importModalTitleKey?: string
  importModalDescriptionKey?: string
  // The upload posts straight to getImportUrl and never passes through an RTK Query
  // mutation, so nothing invalidates the cache for it. The whole action rather than a
  // tag list: only the module that owns the endpoints knows which api has those tag
  // types registered, and this editor is shared by modules that do not.
  getImportInvalidation?: (id: number | string) => UnknownAction
}

/** the last word on a layout-tree item before it renders: add a status class, wrap the title */
export type TreeItemDecorator = (
  item: TreeDataItem,
  context: { fieldDefinition: FieldDefinition | undefined, path: string[] }
) => TreeDataItem

export interface ISettingsContext {
  AddModal?: ComponentType<OptionalModalProps>
  useItemsQuery: AnyQueryHook
  useItemsDeleteMutation?: AnyMutationHook
  useDetailLayoutQuery?: AnyQueryHook
  useDetailLayoutAccessor?: () => UseDetailLayoutAccessorReturn
  useDetailGeneralSettingsQuery: AnyQueryHook
  useDetailUpdateMutation?: AnyMutationHook
  LayoutProvider: typeof DefaultLayoutProvider
  useLayout: typeof useDefaultLayout
  GeneralSettingsFormFields: React.ComponentType
  fieldDefinitionRegistry: DynamicTypeFieldDefinitionRegistry
  importExportConfig?: ImportExportConfig
  hideTreeExpanders?: boolean
  /** review mode: the editor renders, nothing writes — no save, no tree mutations, forms disabled */
  readOnly?: boolean
  decorateTreeItem?: TreeItemDecorator
  customLayouts?: {
    ModalContent?: React.JSX.Element

    parent?: {
      area: string[]
      useLayout: typeof useDefaultLayout
    }
  }
}

export const SettingsContext = createContext<ISettingsContext | undefined>(undefined)

export interface SettingsProviderProps extends Omit<ISettingsContext, 'LayoutProvider' | 'useLayout' | 'fieldDefinitionRegistry'> {
  children: React.ReactNode
  LayoutProvider?: typeof DefaultLayoutProvider
  useLayout?: typeof useDefaultLayout
  fieldDefinitionRegistry?: DynamicTypeFieldDefinitionRegistry
}

export const SettingsProvider = (props: SettingsProviderProps): React.JSX.Element => {
  const {
    children,
    LayoutProvider = DefaultLayoutProvider,
    useLayout = useDefaultLayout,
    ...rest
  } = props

  const defaultRegistry = useInjection<DynamicTypeFieldDefinitionRegistry>(serviceIds['DynamicTypes/FieldDefinitionRegistry'])
  const fieldDefinitionRegistry = props.fieldDefinitionRegistry ?? defaultRegistry

  const providerProps = useMemo(() => ({
    LayoutProvider,
    useLayout,
    fieldDefinitionRegistry,
    ...rest
  }), [LayoutProvider, useLayout, fieldDefinitionRegistry, rest])

  return useMemo(() => (
    <SettingsContext.Provider value={ providerProps }>
      {children}
    </SettingsContext.Provider>
  ), [children, providerProps])
}

export const useSettings = (): ISettingsContext => {
  const context = useContext(SettingsContext)

  if (context === undefined) {
    throw new Error('useSettings must be used within a SettingsProvider')
  }

  return context
}
