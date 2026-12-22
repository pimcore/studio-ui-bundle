/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { api as baseApi } from '@Pimcore/modules/reports/custom-reports-api-slice.gen'
import { exportResponseHandler } from '@Pimcore/modules/reports/utils/export-response-handler'

const api = baseApi.enhanceEndpoints({
  endpoints: {
    customReportExportCsv: {
      invalidatesTags: () => []
    },
    customReportExportXlsx: {
      invalidatesTags: () => []
    },
    customReportsConfigExport: {
      query: (args) => ({
        url: `/pimcore-studio/api/bundle/custom-reports/config/${encodeURIComponent(args.name)}/export`,
        responseHandler: exportResponseHandler
      }),
      providesTags: () => []
    }
  }
})

export type * from './custom-reports-api-slice.gen'

export { api }

export const {
  useCustomReportsListDrillDownOptionsQuery,
  useCustomReportsChartQuery,
  useCustomReportsConfigAddMutation,
  useCustomReportsConfigCloneMutation,
  useCustomReportsColumnConfigListQuery,
  useCustomReportsConfigUpdateMutation,
  useCustomReportsConfigDeleteMutation,
  useCustomReportsReportQuery,
  useCustomReportsConfigGetTreeQuery,
  useCustomReportExportCsvMutation,
  useCustomReportExportXlsxMutation,
  useCustomReportsGetTreeQuery
} = api
