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

export const useStyles = createStyles(({ token, css }) => {
  return {
    card: css`
      .ant-card-head {
        min-height: 38px;
        padding: ${token.paddingXXS}px ${token.paddingSM}px;

        .button--type-action {
          margin-bottom: -4px;
        }
      }

      &.ant-card:not(.ant-card-bordered) {
        box-shadow: none;
        border: 1px solid transparent;
      }

      .ant-card-head-title {
        display: flex;
        align-items: center;
        gap: ${token.marginXS}px;
        font-size: ${token.fontSize}px;
      }

      .ant-card-extra {
        display: flex;
        align-items: center;
        gap: ${token.marginXXS}px;
        color: ${token.colorTextSecondary};
      }

      .ant-card-head-wrapper {
        gap: ${token.paddingXS}px;

        .ant-card-head-title {
          min-width: fit-content;  
        }

        .ant-card-extra {
          width: 100%;
        }
      }

      .ant-card-body {
        padding: 0;
      }

      &.card-with-footer {
         .card-footer {
             padding: ${token.paddingXXS}px ${token.paddingXS}px;
             border-top: 1px solid ${token.colorBorderSecondary};
         }
      }
      
      &.card-fit-content {
        width: fit-content;
      }
      
      .ant-card-actions {
        padding: ${token.paddingXXS}px;

        li {
          margin: 0;
          max-width: fit-content;
        }

        li:not(:last-child) {
          border: none;
        }
      }

      &.card--theme-card-with-highlight {
        .ant-card-head {
          border-bottom: 1px solid ${token.colorBorderPanelTitle};
        }
      }

      &.card--theme-border-highlight {        
        &, &.ant-card:not(.ant-card-bordered) {
          border-left: 3px solid #D5CFDA;
        }
      }

      &.card--theme-fieldset {
        border-left: 3px solid ${token.colorBorderFieldset};
        background: ${token.colorBgFieldset};

        &, &.ant-card:not(.ant-card-bordered) {
          border-left: 3px solid ${token.colorBorderFieldset};
        }

        .ant-card-head {
          border-bottom: transparent;
          padding: ${token.paddingSM}px ${token.paddingSM}px ${token.paddingXXS}px;
        }

        .ant-card-body {
          padding: ${token.paddingXS}px ${token.paddingSM}px ${token.paddingSM}px;
        }
      }
    `
  }
})
