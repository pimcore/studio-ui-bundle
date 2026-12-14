/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { useMemo, useState } from 'react'
import { isEmpty, isUndefined } from 'lodash'
import cn from 'classnames'
import { type DefaultOptionType } from 'antd/es/select'
import { type ElementIcon } from '@Pimcore/components/icon/icon'
import { isEmptyValue } from '@Pimcore/utils/type-utils'
import { useCustomReportsGetTreeQuery } from '@Pimcore/modules/reports/custom-reports-api-slice-enhanced'
import { Content } from '@Pimcore/components/content/content'
import { Flex } from '@Pimcore/components/flex/flex'
import { Icon } from '@Pimcore/components/icon/icon'
import { SanitizeHtml } from '@Pimcore/components/sanitize-html/sanitize-html'
import { ReportDataProvider } from '@Pimcore/modules/reports/reports-view/context/report-data-context'
import { ReportViewContent } from '@Pimcore/modules/reports/reports-view/components/report-view-content/report-view-content'
import { isAllowed } from '@Pimcore/modules/auth/permission-helper'
import { UserPermission } from '@Pimcore/modules/auth/enums/user-permission'
import { normalizeIcon } from '@Pimcore/utils/normalize-icon'
import { useStyles } from './reports-view.styles'

interface IReportsViewProps {
  reportId?: string
  /** Handed to the custom view of the report the tab was opened with (see buildReportWidgetConfig) */
  parameters?: Record<string, unknown>
  language?: string
}

export const ReportsView = ({ reportId, parameters, language }: IReportsViewProps): React.JSX.Element => {
  const [currentReport, setCurrentReport] = useState<string | null>(reportId ?? null)

  const hasPermission = isAllowed(UserPermission.Reports)

  const { isLoading: isReportsTreeLoading, data: reportsTreeData } = useCustomReportsGetTreeQuery(undefined, { skip: !hasPermission })

  const { styles } = useStyles()

  const renderOptionLabel = (iconClass: ElementIcon | string | null | undefined, value: any): React.JSX.Element => {
    const icon = normalizeIcon(iconClass)

    return (
      <Flex
        align="center"
        gap="mini"
      >
        {!isUndefined(icon?.value) && <Icon { ...icon } />}
        <SanitizeHtml html={ value } />
      </Flex>
    )
  }

  const reportsTreeOptions: DefaultOptionType[] | undefined = useMemo(() => {
    if (!isUndefined(reportsTreeData?.items)) {
      const reportsTreeDataWithSourceConfig = reportsTreeData.items?.filter(item => item.hasDataSourceConfig)

      const groupedOptions: Record<string, DefaultOptionType> = {}
      const ungroupedOptions: DefaultOptionType[] = []

      reportsTreeDataWithSourceConfig?.forEach(item => {
        const reportLabel = !isEmptyValue(item.niceName) ? item.niceName : item.name

        if (isEmptyValue(item.group)) {
          ungroupedOptions.push({
            label: renderOptionLabel(item.iconClass, reportLabel),
            value: item.name
          })

          return
        }

        if (isUndefined(groupedOptions[item.group])) {
          const elementWithGroupIcon = reportsTreeDataWithSourceConfig
            ?.filter(element => element.group === item.group)
            .find(element => !isEmptyValue(element.groupIconClass))

          groupedOptions[item.group] = {
            label: renderOptionLabel(elementWithGroupIcon?.groupIconClass ?? '', item.group),
            title: item.group,
            options: []
          }
        }

        groupedOptions[item.group].options.push({
          label: renderOptionLabel(item.iconClass, reportLabel),
          value: item.name
        })
      })

      const hasUngroupedOptions = ungroupedOptions.length > 0

      Object.keys(groupedOptions).forEach((groupKey, index) => {
        const title = groupedOptions[groupKey].label
        const withDivider = hasUngroupedOptions || index > 0

        groupedOptions[groupKey].label = (
          <div className={ cn(styles.selectReportGroupLabel, { [styles.withDivider]: withDivider }) }>
            {title}
          </div>
        )
      })

      return [...ungroupedOptions, ...Object.values(groupedOptions)]
    }

    return []
  }, [reportsTreeData])

  const isLoadingReportsTree = isReportsTreeLoading && isEmpty(reportsTreeOptions)

  return (
    <Content loading={ isLoadingReportsTree }>
      <ReportDataProvider name={ currentReport ?? '' }>
        <ReportViewContent
          currentReport={ currentReport }
          initialReport={ reportId ?? null }
          language={ language }
          parameters={ parameters }
          reportsTreeOptions={ reportsTreeOptions }
          setCurrentReport={ setCurrentReport }
        />
      </ReportDataProvider>
    </Content>
  )
}
