/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

export enum TabId {
  Collection = 'collection',
  Group = 'group',
  GroupByKey = 'group-by-key',
  /**
   * Every key of the store once, whatever group it sits in. What it adds reads the key across its
   * groups; which of them have to match is the row's own setting, not the tab's.
   */
  KeysAcrossGroups = 'keys-across-groups'
}
