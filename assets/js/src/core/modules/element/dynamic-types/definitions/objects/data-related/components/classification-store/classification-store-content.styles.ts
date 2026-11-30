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

export const useContentStyles = createStyles(({ css, token }) => {
  return {
    storeContainer: css`
      border-radius: ${token.borderRadiusLG}px;
      padding: 0 ${token.paddingSM}px ${token.paddingSM}px;
      border: 1px solid ${token.colorBorderTertiary};
      background: ${token.colorFillAdditional};
    `,

    storeHeadRow: css`
      display: flex;
      align-items: center;
      gap: ${token.marginSM}px;
      min-height: 48px;
    `,

    storeHeading: css`
      display: inline-flex;
      align-items: center;
      gap: ${token.paddingXS}px;
      font-size: ${token.fontSizeLG}px;
      font-weight: 700;
      color: ${token.colorIconSidebar};
    `,

    groupsColumn: css`
      display: flex;
      flex-direction: column;
      gap: ${token.margin}px;
    `
  }
})
