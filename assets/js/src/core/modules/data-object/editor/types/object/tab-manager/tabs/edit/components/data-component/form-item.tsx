/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { useMemo } from 'react'
import { Form } from '@Pimcore/components/form/form'
import ErrorBoundary from '@Pimcore/modules/app/error-boundary/error-boundary'
import {
  type AbstractObjectDataDefinition,
  type DynamicTypeObjectDataAbstract
} from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/dynamic-type-object-data-abstract'
import cn from 'classnames'
import { useInheritanceOverlayStyle } from '@Pimcore/components/inheritance-overlay/hooks/use-inheritance-overlay-style'
import { AutoHideEmptyContent } from '@Pimcore/modules/app/utils/auto-hide-empty-content/auto-hide-empty-content'
import { HIDE_BOUNDARY_SELECTOR } from '@Pimcore/modules/app/utils/auto-hide-empty-content/hide-boundary'
import { useSuppressEmptyFieldLabel } from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/helpers/label/suppress-empty-field-label-provider'
import { FieldLabelTechnicalNameProvider } from '@Pimcore/modules/element/dynamic-types/definitions/objects/data-related/helpers/label/field-label-technical-name-provider'
import { useInheritanceState } from '@Pimcore/modules/data-object/editor/types/object/tab-manager/tabs/edit/providers/inheritance-state-provider/use-inheritance-state'
import { RestoreInheritanceLabelExtraProvider } from '@Pimcore/modules/data-object/components/restore-inheritance-label-extra'
import { isNonEmptyString } from '@sdk/utils'
import { LabelExtraProvider } from '@Pimcore/components/form/item/provider/label-extra/label-extra-provider'
import { useStyles } from './form-item.styles'
import { useFieldAddons } from './field-addon/use-field-addons'
import { FIELD_ADDON_EMPTY_CONTROL_SELECTOR, withFieldAddons } from './field-addon/field-addon-control'

interface DataComponentFormItemProps {
  objectDataType: DynamicTypeObjectDataAbstract
  _props: AbstractObjectDataDefinition
  formFieldName: Array<number | string>
  technicalName: string
  /**
   * Path from the object down to the field, see DataObjectFieldAddonProps.fieldPath. Only a field
   * of the edit form passes it and gets the field addons; outside a form (e.g. a wrapped field's
   * delegate in the version detail view) the field renders without them.
   */
  fieldPath?: Array<string | number>
}

const DataComponentFormItem: React.FC<DataComponentFormItemProps> = ({ objectDataType, _props, formFieldName, technicalName, fieldPath }: DataComponentFormItemProps) => {
  const formItemProps = objectDataType.getObjectDataFormItemProps(_props)
  const addons = useFieldAddons(_props, objectDataType.rendersFieldAddons ? fieldPath : undefined, technicalName)
  // A label after the control belongs to it (☐ label), so nothing goes in between: the after addon
  // ends the label row and the below addon goes under the whole item, which leaves the control as it is.
  const { labelAfterControl } = objectDataType
  const objectDataComponent = labelAfterControl
    ? objectDataType.getObjectDataComponent(_props)
    : withFieldAddons(objectDataType.getObjectDataComponent(_props), addons.after, addons.below)
  const labelAfterControlAddons = labelAfterControl ? addons : {}
  const inheritanceOverlayStyle = useInheritanceOverlayStyle({ inherited: _props.inherited, type: objectDataType.inheritedMaskOverlay })
  const { styles } = useStyles()

  const suppressEmptyLabel = useSuppressEmptyFieldLabel()
  const inheritanceStateContext = useInheritanceState()
  const inheritedState = inheritanceStateContext?.getInheritanceState(formFieldName)?.inherited
  const hasInheritanceIcon = inheritedState === true || inheritedState === 'broken'
  // A title can also be a node, e.g. a classification store key label carrying its localization indicator
  const hasTitle = isNonEmptyString(_props.title) || React.isValidElement(_props.title)
  const labelIsEmpty = !hasTitle && !isNonEmptyString(_props.tooltip) && !hasInheritanceIcon
  const shouldSuppressLabel = suppressEmptyLabel && labelIsEmpty

  const effectiveFormItemProps = shouldSuppressLabel
    ? { ...formItemProps, label: null, colon: false, labelCol: { span: 0 }, wrapperCol: { span: 24 } }
    : formItemProps

  return useMemo(() => {
    const formItem = (
      <RestoreInheritanceLabelExtraProvider
        emptyValue={ objectDataType.getEmptyValue() }
        readOnly={ _props.noteditable === true }
      >
        <FieldLabelTechnicalNameProvider technicalName={ technicalName }>
          <LabelExtraProvider
            append
            extra={ addons.label }
          >
            <LabelExtraProvider
              append
              extra={ labelAfterControlAddons.after }
            >
              <Form.Item
                { ...effectiveFormItemProps }
                className={ cn(effectiveFormItemProps.className, inheritanceOverlayStyle, styles.formLabelStyle, { [styles.labelAfterControl]: labelAfterControl }) }
                name={ formFieldName }
              >
                { objectDataComponent }
              </Form.Item>
            </LabelExtraProvider>
          </LabelExtraProvider>
        </FieldLabelTechnicalNameProvider>
      </RestoreInheritanceLabelExtraProvider>
    )

    return (
      <ErrorBoundary>
        <AutoHideEmptyContent
          contentSelector=".ant-form-item-control-input-content"
          emptySelector={ FIELD_ADDON_EMPTY_CONTROL_SELECTOR }
          parentSelector={ HIDE_BOUNDARY_SELECTOR }
        >
          { labelAfterControlAddons.below === undefined
            ? formItem
            : (
              // one block with the item, so the gap between the fields of the form does not come in between
              <div>
                { formItem }

                <div className={ cn('pimcore-field-addon__below', styles.addonBelow, styles.addonEmpty) }>
                  { labelAfterControlAddons.below }
                </div>
              </div>
              ) }
        </AutoHideEmptyContent>
      </ErrorBoundary>
    )
  }, [effectiveFormItemProps, inheritanceOverlayStyle, objectDataComponent, technicalName, addons.label, labelAfterControlAddons.after, labelAfterControlAddons.below])
}

export default DataComponentFormItem
