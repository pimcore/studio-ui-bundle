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
    deleteButton: css`
      &.ant-btn {
        width: auto;
        padding-inline: ${token.paddingSM}px;
      }
    `,

    groupPanel: css`
      background: ${token.colorBgContainer};
      border: 1px solid ${token.colorBorderTertiary};
      border-radius: ${token.borderRadiusLG}px;
      padding: 0 ${token.paddingSM}px ${token.paddingSM}px;
      display: flex;
      flex-direction: column;
      gap: ${token.paddingXS}px;
    `,

    groupPanelCollapsed: css`
      background: ${token.colorBgContainer};
      border: 1px solid ${token.colorBorderTertiary};
      border-radius: ${token.borderRadiusLG}px;
      padding: 0 ${token.paddingSM}px 0;
    `,

    groupHeaderRow: css`
      display: flex;
      align-items: center;
      gap: ${token.marginXS}px;
      min-height: 44px;
      margin: 0 -${token.paddingSM}px;
      padding: 0 ${token.paddingXS}px 0 ${token.paddingSM}px;
    `,

    groupHeaderRowExpanded: css`
      border-bottom: 1px solid ${token.colorSplit};
    `,

    groupHeading: css`
      all: unset;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: ${token.paddingXS}px;
      font-size: ${token.fontSize}px;
      font-weight: ${token.fontWeightStrong};
      color: ${token.itemActiveColor};
    `,

    subGroupSection: css`
      margin: ${token.marginXXS}px 0 0;
      background: ${token.colorBgFieldset};
      border-radius: ${token.borderRadius}px;
      padding: ${token.paddingXS}px ${token.paddingSM}px ${token.padding}px;
      min-width: 0;
    `,

    subGroupHeading: css`
      font-size: ${token.fontSize}px;
      font-weight: ${token.fontWeightStrong};
      color: ${token.itemActiveColor};
      margin-bottom: ${token.marginXS}px;
    `,

    fieldGap: css`
      display: flex;
      flex-direction: column;
      gap: ${token.margin}px;
    `
  }
})
