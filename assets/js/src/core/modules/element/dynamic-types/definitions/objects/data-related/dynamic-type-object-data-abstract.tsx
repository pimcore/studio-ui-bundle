/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { type ColumnMetaType } from '@Pimcore/components/grid/grid'
import { type InheritanceOverlayType } from '@Pimcore/components/inheritance-overlay/inheritance-overlay'
import { type ModalSize } from '@Pimcore/components/modal/modal'
import {
  type IFormattedDataStructureData,
  type IProcessVersionFieldDataProps
} from '@Pimcore/modules/data-object/editor/shared-tab-manager/tabs/versions/types'
import { type IExtractLocalizedFieldsProps, type ILocalizedFieldDescriptor } from '@Pimcore/modules/data-object/editor/toolbar/language-comparison-view/helpers/process-layout-data'
import { type DataComponentProps } from '@Pimcore/modules/data-object/editor/types/object/tab-manager/tabs/edit/components/data-component'
import { FieldLabel } from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/helpers/label/field-label'
import { defaultFieldWidthValues, type IFieldWidthContext } from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/providers/field-width/field-width-provider'
import { respectLineBreak } from '@Pimcore/utils/helpers'
import { type FormInstance } from 'antd'
import { type FormItemProps } from 'antd/es/form/FormItem'
import { injectable } from 'inversify'
import { type NamePath } from 'rc-field-form/es/interface'
import React, { type ReactElement, type ReactNode } from 'react'
import { type DynamicTypeAbstract } from '../../../registry/dynamic-type-registry-abstract'
import { type AbstractGridCellDefinition } from '../../grid-cell/dynamic-type-grid-cell-abstract'
import { DefaultPreview } from './components/grid-cells/image/default-preview'
import { type DynamicTypeFieldFilterAbstract, type AbstractFieldFilterDefinition } from '../../field-filters/dynamic-type-field-filter-abstract'
import { type DynamicTypeFieldFilterRegistry } from '@sdk/modules/element'
import { container } from '@Pimcore/app/depency-injection'
import { serviceIds } from '@Pimcore/app/config/services/service-ids'
import { Icon } from '@Pimcore/components/icon/icon'
import { isNonEmptyString } from '@sdk/utils'
import { t } from 'i18next'
import { labelDeletedRelations } from './helpers/relations/utils/label-deleted-relations'

export type EditMode = 'default' | 'edit-modal' | 'column-meta'
export interface EditModalSettings {
  modalSize: ModalSize
  formLayout: 'vertical' | 'horizontal'
}

export interface DefaultGridCellDefinition {
  mode: 'default'
  type: string
}

export interface WithEditModalGridCellDefinition {
  mode: 'edit-modal'
  previewComponent: ReactElement
  editComponent: ReactElement
  formItemProps: FormItemProps
  editModalSettings?: EditModalSettings
  handleDefaultValue?: (props: AbstractObjectDataDefinition, form: FormInstance, fieldName: NamePath) => void
  supportsBatchAppendModes: boolean
}

export interface ColumnMetaGridCellDefinition {
  mode: 'column-meta'
  meta: GridCellColumnMeta
}

export interface GetGridCellDefinitionProps {
  cellProps: AbstractGridCellDefinition
  objectProps: AbstractObjectDataDefinition
}

export interface AbstractObjectDataDefinition extends DataComponentProps {
  mandatory?: boolean | null
  tooltip?: string | null
  inherited?: boolean
  invisible?: boolean | null
  noteditable?: boolean | null
  title?: ReactNode
  /** Whether `title` already carries the requested language, which keeps it out of the shared translations. */
  titleTranslated?: boolean
  /** Whether `tooltip` already carries the requested language, which keeps it out of the shared translations. */
  tooltipTranslated?: boolean
  defaultFieldWidth: IFieldWidthContext
  combinedFieldName?: string
}

export type GridCellColumnMeta = ColumnMetaType & { type: string }

export interface IPrepareLanguageComparisonValueProps {
  /** Form value of the whole object, as the language comparison holds it. */
  value: Record<string, any>
  /** Columns this type contributed, see extractLocalizedFields. */
  descriptors: ILocalizedFieldDescriptor[]
  /** Locales the comparison currently shows. */
  locales: Array<string | null>
}

export interface IMergeChangedValuesContext {
  /** Whether the field, named relative to the changed field, holds an inherited value. */
  isInherited: (fieldName: string) => boolean
}

@injectable()
export abstract class DynamicTypeObjectDataAbstract implements DynamicTypeAbstract {
  abstract readonly id: string
  readonly dynamicTypeFieldFilterType: InstanceType<typeof DynamicTypeFieldFilterAbstract> = container.get(serviceIds['DynamicTypes/FieldFilter/None'])
  isCollectionType: boolean = false
  /** set when handleDefaultValue writes a placeholder to show, not a value that may be saved */
  isDefaultValueDisplayOnly: boolean = false
  inheritedMaskOverlay: InheritanceOverlayType = false
  supportsBatchAppendModes: boolean = false
  isAllowedInBatchEdit: boolean = true

  // Batch-edit eligibility for a concrete field definition. Defaults to isAllowedInBatchEdit;
  // overridden where it depends on the field config (e.g. select with a dynamic options provider).
  isAllowedInBatchEditForField (_fieldDefinition?: Record<string, any>): boolean {
    return this.isAllowedInBatchEdit
  }

  // The edit form shows the label after the control on one row (as for a checkbox) instead of above it.
  labelAfterControl: boolean = false

  // The edit form renders the field addon slots (componentConfig.dataObject.editor.field) for a field
  // of this type. Containers turn it off: their own fields get the addons, not the container.
  rendersFieldAddons: boolean = true

  gridCellEditMode: EditMode = 'default'
  gridCellEditModalSettings: EditModalSettings = {
    modalSize: 'M',
    formLayout: 'horizontal'
  }

  abstract getObjectDataComponent (props: AbstractObjectDataDefinition): ReactElement<AbstractObjectDataDefinition>

  async processVersionFieldData (props: IProcessVersionFieldDataProps): Promise<IFormattedDataStructureData[]> {
    const { fieldBreadcrumbTitle, item, fieldValueByName, fieldPath, versionId, versionCount } = props

    return [{ fieldBreadcrumbTitle, fieldData: item, fieldValue: labelDeletedRelations(String(item?.fieldtype), fieldValueByName), fieldPath, versionId, versionCount }]
  }


  async extractLocalizedFields (_props: IExtractLocalizedFieldsProps): Promise<ILocalizedFieldDescriptor[] | false> {
    return false
  }

  /**
   * Makes the loaded value writable in the language comparison, which renders the columns
   * as plain form items instead of using the control of the type.
   */
  prepareLanguageComparisonValue (props: IPrepareLanguageComparisonValueProps): Record<string, any> {
    return props.value
  }

  getVersionObjectDataComponent (props: AbstractObjectDataDefinition): ReactElement<AbstractObjectDataDefinition> {
    return this.getObjectDataComponent({ ...props, noteditable: true })
  }

  /**
   * Value that makes the backend treat the field as empty, used to give an inherited
   * field back to its origin object (see RestoreInheritanceLabelExtraProvider).
   * Override it where the API of the type cannot take null.
   */
  getEmptyValue (): unknown {
    return null
  }

  /** Whether the editor of the type can show the stored value; a type whose editor cannot overrides it. */
  canReadValue (_value: unknown): boolean {
    return true
  }

  getObjectDataFormItemProps (props: AbstractObjectDataDefinition): FormItemProps {
    return {
      className: 'w-full',
      label: React.createElement(FieldLabel, { label: props.title, labelTranslated: props.titleTranslated, name: props.name }),
      required: props.mandatory === true,
      hidden: props.invisible === true,
      tooltip: isNonEmptyString(props.tooltip)
        ? {
            // A tooltip that already carries the requested language is rendered as-is; every other one is looked up.
            title: respectLineBreak(props.tooltipTranslated === true ? props.tooltip : t(props.tooltip), false),
            icon: <Icon
              options={ { width: 14, height: 14 } }
              value="help-circle"
                  />
          }
        : undefined
    }
  }

  getGridCellPreviewComponent (props: GetGridCellDefinitionProps): ReactElement {
    return <DefaultPreview />
  }

  getGridCellEditComponent (props: GetGridCellDefinitionProps): ReactElement {
    return this.getObjectDataComponent(props.objectProps)
  }

  getGridCellDefinition (props: GetGridCellDefinitionProps): DefaultGridCellDefinition | WithEditModalGridCellDefinition | ColumnMetaGridCellDefinition {
    if (this.gridCellEditMode === 'edit-modal') {
      const cellProps = { ...props, objectProps: { ...props.objectProps, defaultFieldWidth: defaultFieldWidthValues } }

      return {
        mode: this.gridCellEditMode,
        previewComponent: this.getGridCellPreviewComponent(cellProps),
        editComponent: this.getGridCellEditComponent(cellProps),
        formItemProps: this.getObjectDataFormItemProps(cellProps.objectProps),
        editModalSettings: this.gridCellEditModalSettings,
        // the modal applies its whole form value, so a display-only default must not be written into it
        handleDefaultValue: this.isDefaultValueDisplayOnly ? undefined : this.handleDefaultValue,
        supportsBatchAppendModes: this.supportsBatchAppendModes
      }
    }

    if (this.gridCellEditMode === 'column-meta') {
      return {
        mode: this.gridCellEditMode,
        meta: this.getGridCellColumnMeta(props)
      }
    }

    return {
      mode: this.gridCellEditMode,
      type: this.id
    }
  }

  getGridCellColumnMeta (props: GetGridCellDefinitionProps): GridCellColumnMeta {
    return {
      type: this.id
    }
  }

  handleDefaultValue (props: AbstractObjectDataDefinition, form: FormInstance, fieldName: NamePath): void {
    // This method is intentionally left empty - can be implemented in subclasses
  }

  /**
   * Optional. When defined, controls how an incoming changedValue for this field
   * type is merged into the already-accumulated modified-attributes map.
   *
   * If not implemented, the edit-form provider falls back to replacing the current
   * value with the incoming one.
   *
   * This method is only invoked when the dynamic type's id matches the form key of
   * the changed value. This is the case for field types that register themselves as
   * a named form group (e.g. localizedfields uses Form.Group name="localizedfields",
   * so its form key and type id are both "localizedfields").
   *
   * @param current  The value currently accumulated for this field's key.
   * @param incoming The new partial value arriving from the form's onValuesChange event.
   * @param context  Inheritance of the field, when the caller knows it.
   * @returns        The value that should be stored for this field's key.
   */
  mergeChangedValues?: (current: any, incoming: any, context?: IMergeChangedValuesContext) => any

  getDefaultGridColumnWidth (props?: AbstractObjectDataDefinition): number | undefined {
    return undefined
  }

  getFieldFilterComponent (props: AbstractFieldFilterDefinition): ReactElement<AbstractFieldFilterDefinition> {
    const fieldFilterRegistry = container.get<DynamicTypeFieldFilterRegistry>(serviceIds['DynamicTypes/FieldFilterRegistry'])
    return fieldFilterRegistry.getComponent(this.dynamicTypeFieldFilterType.id, props)
  }
}
