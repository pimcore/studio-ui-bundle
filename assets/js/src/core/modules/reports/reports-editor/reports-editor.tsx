/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { createContext, useMemo } from 'react'
import { isUndefined } from 'lodash'
import { ConfigLayout } from '@Pimcore/components/predefined-layouts/config/config-layout'
import { ContentLayout } from '@Pimcore/components/content-layout/content-layout'
import { Tabs } from '@Pimcore/components/tabs/tabs'
import { Toolbar } from '@Pimcore/components/toolbar/toolbar'
import { Content } from '@Pimcore/components/content/content'
import { ReportsSidebar } from '@Pimcore/modules/reports/reports-editor/components/reports-sidebar/reports-sidebar'
import { ReportConfiguration } from '@Pimcore/modules/reports/reports-editor/components/report-configuration/report-configuration'
import { useCustomReportsConfigGetTreeQuery } from '@Pimcore/modules/reports/custom-reports-api-slice-enhanced'
import { PortalSlot } from '@Pimcore/components/portal/portal-slot'
import { isAllowed } from '@Pimcore/modules/auth/permission-helper'
import { UserPermission } from '@Pimcore/modules/auth/enums/user-permission'
import { isFolder } from '@Pimcore/modules/reports/reports-editor/components/helpers'
import { useReportTabs } from '@Pimcore/modules/reports/reports-editor/hooks/use-report-tabs'
import { useModifiedReports } from '@Pimcore/modules/reports/reports-editor/hooks/use-modified-reports'
import { useStyles } from './reports-editor.styles'

export const REFETCH_BTN_PORTAL_ID = 'reports-editor-toolbar-refetch-btn'
export const SAVE_BTN_PORTAL_ID = 'reports-editor-toolbar-save-btn'

export const ActiveReportTabContext = createContext<string | undefined>(undefined)

export const ReportsEditor = (): React.JSX.Element => {
  const hasPermission = isAllowed(UserPermission.ReportsConfig)

  const { data: reportsConfigTreeData, isLoading, isFetching, refetch } = useCustomReportsConfigGetTreeQuery({ withGroup: true },
    { skip: !hasPermission }
  )

  const { openedReports, activeTabKey, openReport, closeReport, setActiveTab } = useReportTabs()
  const { modifiedReports, setReportModified } = useModifiedReports()

  const { styles } = useStyles()

  const tabItems = useMemo(() => {
    const existingReportIds = new Set(
      reportsConfigTreeData?.items?.flatMap(item =>
        isFolder(item) ? item?.children?.map(child => child.id) : [item.id]
      )
    )

    return openedReports
      .filter(report => existingReportIds.has(report.id))
      .map((report) => ({
        key: report.id,
        label: `${report.text} ${modifiedReports.includes(report.id) ? '*' : ''}`,
        children: (
          <ReportConfiguration
            onModifiedChange={ setReportModified }
            report={ report }
          />
        )
      }))
  }, [reportsConfigTreeData, openedReports, modifiedReports, setReportModified])

  const mainContent = (): React.JSX.Element => {
    if (isUndefined(activeTabKey)) {
      return <Content none />
    }

    return (
      <ContentLayout
        renderToolbar={ (
          <Toolbar justify="space-between">
            <PortalSlot id={ REFETCH_BTN_PORTAL_ID } />
            <PortalSlot id={ SAVE_BTN_PORTAL_ID } />
          </Toolbar>
        ) }
      >
        <ActiveReportTabContext.Provider value={ activeTabKey }>
          <Tabs
            activeKey={ activeTabKey }
            className={ styles.tabs }
            hasStickyHeader
            items={ tabItems }
            onChange={ setActiveTab }
            onClose={ closeReport }
            rootClassName={ styles.tabsContainer }
          />
        </ActiveReportTabContext.Provider>
      </ContentLayout>
    )
  }

  return (
    <ConfigLayout
      leftItem={ {
        minSize: 180,
        maxSize: 300,
        size: 180,
        children: (
          <ReportsSidebar
            handleCloseReport={ closeReport }
            handleOpenReport={ openReport }
            isFetching={ isFetching }
            isLoading={ isLoading }
            refetch={ refetch }
            reportsList={ reportsConfigTreeData }
          />
        )
      } }
      resizeAble
      rightItem={ { children: mainContent() } }
    />
  )
}
