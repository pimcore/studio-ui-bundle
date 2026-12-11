/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { createStyles } from '@Pimcore/modules/ant-design/styles/create-styles'

export const useStyles = createStyles(({ css, token }) => {
  return {
    toolbarControls: css`
      display: contents;
    `,

    selectReportLabel: css`
      color: ${token.itemActiveColor};
      font-weight: ${token.fontWeightStrong};
    `,

    selectReportGroupLabel: css`
      color: ${token.colorTextDescription};
      font-size: ${token.fontSize}px;
      text-transform: uppercase;
    `,

    withDivider: css`
      &:before {
        content: '';
        display: block;
        margin-bottom: ${token.marginXS}px;
        width: 100%;
        height: 1px;
        background-color: ${token.colorSplit};
      }
    `,

    drillDownSelectLabel: css`
      color: ${token.colorPrimary};
    `,

    dropdownLabel: css`
      color: ${token.colorPrimary};
    `,

    btnLink: css`
      padding: 0;
    `,

    gridTable: css`
      min-height: 300px;
      overflow: auto;
    `,

    stackItem: css`
      display: block;
      max-width: 100%;
      width: min-content;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    `
  }
})
