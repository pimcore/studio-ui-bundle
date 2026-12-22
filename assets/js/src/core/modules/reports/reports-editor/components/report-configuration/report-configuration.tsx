/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { memo, useContext, useEffect, useRef, useState } from 'react'
import { isNull, isUndefined } from 'lodash'
import { useTranslation } from 'react-i18next'
import {
  type BundleCustomReportsConfigurationTreeNode,
  type BundleCustomReportUpdate,
  useCustomReportsReportQuery
} from '@Pimcore/modules/reports/custom-reports-api-slice-enhanced'
import { Content } from '@Pimcore/components/content/content'
import { Refetch } from '@Pimcore/modules/reports/components/refetch/refetch'
import { FormKit } from '@Pimcore/components/form/form-kit'
import { type ReportFormData, useReportFormState } from '@Pimcore/modules/reports/reports-editor/hooks/use-report-form-state'
import { Portal } from '@Pimcore/components/portal/portal'
import { Button } from '@Pimcore/components/button/button'
import { useReportActions } from '@Pimcore/modules/reports/reports-editor/hooks/use-report-actions'
import { REFETCH_BTN_PORTAL_ID, SAVE_BTN_PORTAL_ID, ActiveReportTabContext } from '@Pimcore/modules/reports/reports-editor/reports-editor'
import { GeneralSettings } from '@Pimcore/modules/reports/reports-editor/components/report-configuration/components/general-settings/general-settings'
import { SourceDefinition } from '@Pimcore/modules/reports/reports-editor/components/report-configuration/components/source-definition/source-definition'
import { AdapterConfiguration } from '@Pimcore/modules/reports/reports-editor/components/report-configuration/components/adapter-configuration/adapter-configuration'
import { Permissions } from '@Pimcore/modules/reports/reports-editor/components/report-configuration/components/permissions/permissions'
import {
  normalizeChartData,
  normalizeColumnConfigurations,
  normalizeDataSourceConfig,
  normalizeIconFields
} from '@Pimcore/modules/reports/reports-editor/components/report-configuration/helpers'
import { Form } from '@Pimcore/components/form/form'
import { loadReportsMenuItems } from '@Pimcore/modules/reports/utils/reports-loader'

interface IReportConfigurationProps {
  report: BundleCustomReportsConfigurationTreeNode
  /** Must be stable: a new function on each render re-renders every open report tab. */
  onModifiedChange: (reportId: string, isModified: boolean) => void
}

interface IReportToolbarButtonsProps {
  reportId: string
  isDirty: boolean
  isFetching: boolean
  isUpdatingReport: boolean
  refetch: () => void
  onSave: () => void
}

/**
 * Renders the refetch and save buttons into the editor toolbar while the report's tab is active. Only this component
 * reads the active tab, so switching tabs does not re-render the report forms.
 */
const ReportToolbarButtons = ({ reportId, isDirty, isFetching, isUpdatingReport, refetch, onSave }: IReportToolbarButtonsProps): React.JSX.Element | null => {
  const activeTabKey = useContext(ActiveReportTabContext)
  const { t } = useTranslation()

  if (activeTabKey !== reportId) {
    return null
  }

  return (
    <>
      <Portal targetId={ REFETCH_BTN_PORTAL_ID }>
        <Refetch
          isFetching={ isFetching }
          refetch={ refetch }
        />
      </Portal>
      <Portal targetId={ SAVE_BTN_PORTAL_ID }>
        <Button
          data-testid="reports-editor-save-button"
          disabled={ !isDirty }
          loading={ isUpdatingReport }
          onClick={ onSave }
          type="primary"
        >
          {t('save')}
        </Button>
      </Portal>
    </>
  )
}

const mergeDataSourceConfig = (current: ReportFormData['dataSourceConfig'], changed: ReportFormData['dataSourceConfig']): ReportFormData['dataSourceConfig'] =>
  ({ ...current, ...changed })

interface IDataSourceConfig {
  type?: string
  [key: string]: any
}

const ReportConfigurationComponent = ({ report, onModifiedChange }: IReportConfigurationProps): React.JSX.Element => {
  const { isLoading, data, isFetching, refetch } = useCustomReportsReportQuery({ name: report.id })

  const { initializeForm, currentData, isDirty, updateFormData, markFormSaved } = useReportFormState()
  const { updateReport } = useReportActions()

  const [form] = Form.useForm()

  const [isUpdatingReport, setIsUpdatingReport] = useState(false)
  const dataSourceConfig: IDataSourceConfig | null | undefined = currentData?.dataSourceConfig

  const prevDataSourceTypeRef = useRef<string | undefined>(undefined)

  useEffect(() => {
    if (!isUndefined(data)) {
      initializeForm(data)
    }
  }, [data])

  useEffect(() => {
    const prevType = prevDataSourceTypeRef.current
    const currentType = dataSourceConfig?.type

    prevDataSourceTypeRef.current = currentType

    if (!isNull(currentData) && !isUndefined(currentType) && !isUndefined(prevType) && prevType !== currentType) {
      form.resetFields()
      updateFormData?.({ columnConfigurations: [] })
    }
  }, [dataSourceConfig?.type])

  useEffect(() => {
    onModifiedChange(report.id, isDirty)
  }, [isDirty])

  const onValuesChange = (changedValues: Partial<ReportFormData>, allValues: ReportFormData): void => {
    // updateFormData merges into the latest state, no need to spread a possibly stale currentData.
    // The form only holds the bound fields: merge dataSourceConfig (top level, so a cleared field is applied) so that state a custom editor keeps there without form fields survives.
    updateFormData?.({
      ...allValues,
      ...(!isUndefined(allValues.dataSourceConfig) && { dataSourceConfig: mergeDataSourceConfig(currentData?.dataSourceConfig ?? null, allValues.dataSourceConfig) })
    })
  }

  const handleSave = (): void => {
    if (isNull(currentData)) return

    setIsUpdatingReport(true)

    const bundleCustomReportUpdateData: BundleCustomReportUpdate = {
      ...currentData,
      ...normalizeIconFields(currentData),
      ...normalizeDataSourceConfig(currentData),
      ...normalizeChartData(currentData),
      ...normalizeColumnConfigurations(currentData),
      ...(currentData.sharedGlobally && {
        sharedRoleNames: [],
        sharedUserNames: []
      })
    }

    void updateReport({
      name: report.id,
      bundleCustomReportUpdate: bundleCustomReportUpdateData
    }).then(() => {
      markFormSaved()
      setIsUpdatingReport(false)
      void loadReportsMenuItems()
    })
  }

  return (
    <Content
      loading={ isLoading }
      padded
      padding={ { top: 'none', right: 'extra-small', bottom: 'none', left: 'extra-small' } }
    >
      {!isNull(currentData) && (
      <FormKit
        formProps={ {
          form,
          initialValues: currentData,
          onValuesChange
        } }
        key={ dataSourceConfig?.type }
      >
        <GeneralSettings />
        <SourceDefinition
          currentData={ currentData }
          form={ form }
          updateFormData={ updateFormData }
        />
        <AdapterConfiguration
          currentData={ currentData }
          form={ form }
          updateFormData={ updateFormData }
        />
        <Permissions
          currentData={ currentData }
          updateFormData={ updateFormData }
        />
        <ReportToolbarButtons
          isDirty={ isDirty }
          isFetching={ isFetching }
          isUpdatingReport={ isUpdatingReport }
          onSave={ handleSave }
          refetch={ refetch }
          reportId={ report.id }
        />
      </FormKit>
      )}
    </Content>
  )
}

/**
 * Memoized: the editor re-renders every open tab item whenever one report's modified state changes, only the tab
 * whose props changed should render again (pimcore/platform-version#884).
 */
export const ReportConfiguration = memo(ReportConfigurationComponent)
