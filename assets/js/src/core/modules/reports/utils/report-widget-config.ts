/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { type WidgetManagerTabConfig } from '@Pimcore/modules/widget-manager/widget-manager-slice'
import { isEmptyValue } from '@Pimcore/utils/type-utils'

export interface ReportWidgetSource {
  name: string
  niceName?: string | null
}

export const getReportDisplayName = (report: ReportWidgetSource): string =>
  isEmptyValue(report.niceName) ? report.name : report.niceName!

/**
 * What a report tab hands to the view of its report besides the report: a custom report view (getCustomReportView)
 * receives them, for example to open a report with the parameters of a drill-down and in a given language.
 */
export interface IReportWidgetOptions {
  /** Parameter values by parameter name */
  parameters?: Record<string, unknown>
  /** Language of the report's content, for example "de" */
  language?: string
}

const sortKeys = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map(sortKeys)
  }
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort((left, right) => left.localeCompare(right)).map(key => [key, sortKeys((value as Record<string, unknown>)[key])]))
  }

  return value
}

/** A short key of the options: the same parameters and language give the same tab, others a tab of their own */
const getOptionsKey = (options: IReportWidgetOptions): string => {
  const text = JSON.stringify(sortKeys({ parameters: options.parameters ?? {}, language: options.language ?? null }))
  let hash = 5381
  for (let index = 0; index < text.length; index++) {
    hash = ((hash << 5) + hash + (text.codePointAt(index) ?? 0)) >>> 0
  }

  return hash.toString(36)
}

export const buildReportWidgetConfig = (report: ReportWidgetSource, options: IReportWidgetOptions = {}): WidgetManagerTabConfig => {
  const displayName = getReportDisplayName(report)
  const hasParameters = !isEmptyValue(options.parameters)
  const hasLanguage = !isEmptyValue(options.language)
  const isPlain = !hasParameters && !hasLanguage

  return {
    name: displayName,
    // the tab of the report as the menu opens it; with parameters or a language, a tab per set of them
    id: isPlain ? `dynamic-report-${report.name}` : `dynamic-report-${report.name}-${getOptionsKey(options)}`,
    component: 'dynamic-report',
    config: {
      label: displayName,
      icon: {
        type: 'name',
        value: 'pie-chart'
      },
      reportId: report.name,
      ...(hasParameters && { parameters: options.parameters }),
      ...(hasLanguage && { language: options.language })
    }
  }
}

/**
 * Report tabs persisted before reports got a stable id carry a generated one. They are migrated
 * in place (by their original id) to the id and title of the current widget config.
 */
export const isLegacyReportWidget = (
  persisted: WidgetManagerTabConfig,
  current: WidgetManagerTabConfig
): boolean =>
  persisted.component === 'dynamic-report' &&
  !isEmptyValue(persisted.id) &&
  !isEmptyValue(current.id) &&
  persisted.id !== current.id
