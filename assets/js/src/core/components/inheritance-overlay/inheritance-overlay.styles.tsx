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
  const overlay = css`
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background-color: ${token.colorBgContainerDisabled};
    backdrop-filter: grayscale(70%);
    pointer-events: none;
    opacity: 1;
  `

  // A data object field with addons wraps its control (see the field addons of DataComponentFormItem).
  // The mask is for the control only, so with addons it goes on the control inside the wrapper,
  // which becomes the containing block of the mask, and leaves the addons as they are.
  const content = '.ant-form-item-control-input-content'
  const plainControl = `${content} > :not(.pimcore-field-addon)`
  const addonControl = `:is(${content} > .pimcore-field-addon > :not(.pimcore-field-addon__row, .pimcore-field-addon__below), ${content} > .pimcore-field-addon > .pimcore-field-addon__row > :not(.pimcore-field-addon__after))`

  return {
    inheritedFormItemContainer: css`
      ${plainControl} {
        filter: opacity(0.5);
      }
      ${content}:not(:has(> .pimcore-field-addon)):after {
        ${overlay};
      }

      & ${addonControl} {
        position: relative;
      }
      & ${addonControl} > * {
        filter: opacity(0.5);
      }
      & ${addonControl}:after {
        ${overlay};
      }
    `,
    inheritedFormElement: css`
      ${plainControl} > * {
        opacity: 0.7;
      }

      ${plainControl}:after {
        ${overlay};
      }

      & ${addonControl} {
        position: relative;
      }
      & ${addonControl} > * {
        opacity: 0.7;
      }
      & ${addonControl}:after {
        ${overlay};
      }
    `,
    inheritedManual: css`
      .studio-inherited-overlay {
        position: relative;
      }
      .studio-inherited-overlay > * {
        filter: opacity(0.5);
      }
      .studio-inherited-overlay:after {
        ${overlay};
      }
    `,
    inheritedWrapper: css`
      & {
        position: relative;
      }
      & > * {
        filter: opacity(0.5);
      }
      &:after {
        ${overlay};
      }
    `,
    inheritedGridCell: css`
      padding-right: 20px;
      
      & > * {
        filter: opacity(0.5);
      }
      &:after {
        ${overlay};
        backdrop-filter: none;
      }
    `
  }
})
