/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { GROUP_SEPARATOR, groupPrefixedLabel } from './group-prefixed-label'

const KEY_LABEL = 'Bauhöhe'

// every translated string is marked, so a half that never saw `t()` is told apart from one that did
const t = (key: string): string => `t(${key})`

describe('GROUP_SEPARATOR', () => {
  // the value GridService::GROUP_SEPARATOR of the studio backend bundle exports the header with
  it('is a space, a hyphen and a space', () => {
    expect(GROUP_SEPARATOR).toBe(' - ')
  })
})

describe('groupPrefixedLabel', () => {
  it('shows the group title a label row supplied verbatim, in front of the key label', () => {
    expect(groupPrefixedLabel({ groupTitle: 'Dimensions', groupTitleTranslated: true }, KEY_LABEL, t))
      .toBe(`Dimensions${GROUP_SEPARATOR}${KEY_LABEL}`)
  })

  // below a label row the title is the technical name, which is in no language and still wants `t()`
  it('translates a group title that no label row supplied', () => {
    expect(groupPrefixedLabel({ groupTitle: 'dimensions', groupTitleTranslated: false }, KEY_LABEL, t))
      .toBe(`t(dimensions)${GROUP_SEPARATOR}${KEY_LABEL}`)
  })

  it('translates a group title from a configuration that states no provenance', () => {
    expect(groupPrefixedLabel({ groupTitle: 'dimensions' }, KEY_LABEL, t))
      .toBe(`t(dimensions)${GROUP_SEPARATOR}${KEY_LABEL}`)
  })

  // AC10: no leading separator, no empty prefix and no trailing space where no title resolved
  it('shows the key label alone where the group resolved no title', () => {
    expect(groupPrefixedLabel({ groupTitle: null, groupTitleTranslated: true }, KEY_LABEL, t)).toBe(KEY_LABEL)
    expect(groupPrefixedLabel({ groupTitle: '', groupTitleTranslated: true }, KEY_LABEL, t)).toBe(KEY_LABEL)
    expect(groupPrefixedLabel({ groupTitle: '   ', groupTitleTranslated: true }, KEY_LABEL, t)).toBe(KEY_LABEL)
    expect(groupPrefixedLabel({ groupTitleTranslated: true }, KEY_LABEL, t)).toBe(KEY_LABEL)
  })

  it('shows the key label alone where the configuration is not an object at all', () => {
    expect(groupPrefixedLabel(undefined, KEY_LABEL, t)).toBe(KEY_LABEL)
    expect(groupPrefixedLabel(null, KEY_LABEL, t)).toBe(KEY_LABEL)
    expect(groupPrefixedLabel(false, KEY_LABEL, t)).toBe(KEY_LABEL)
    expect(groupPrefixedLabel([], KEY_LABEL, t)).toBe(KEY_LABEL)
  })

  // a group titled '0' is a configured title, not an absent one
  it('keeps a group title that reads as falsy', () => {
    expect(groupPrefixedLabel({ groupTitle: '0', groupTitleTranslated: true }, KEY_LABEL, t))
      .toBe(`0${GROUP_SEPARATOR}${KEY_LABEL}`)
  })

  // AC14: one function, no caller argument - a column config and a filter row config are read the same way
  it('reads a column configuration and a filter row configuration by the same rule', () => {
    const columnConfig = { groupId: 7, keyId: 2, variant: null, groupTitle: 'Dimensions', groupTitleTranslated: true }
    const filterRowConfig = { fieldDefinition: { title: 'height' }, groupId: 7, keyId: 2, groupTitle: 'Dimensions', groupTitleTranslated: true }

    expect(groupPrefixedLabel(columnConfig, KEY_LABEL, t)).toBe(groupPrefixedLabel(filterRowConfig, KEY_LABEL, t))
  })

  // AC11: a configuration that addresses the store field carries no group title, so nothing is prefixed
  it('prefixes nothing onto a column that addresses the classification store field itself', () => {
    expect(groupPrefixedLabel({ fieldDefinition: { name: 'technicalAttributes' } }, 't(technicalAttributes)', t))
      .toBe('t(technicalAttributes)')
  })

  describe('a key read across its groups', () => {
    const scoped = (scope: string): string => `${KEY_LABEL} (t(classification-store.filter.group-scope.${scope}))`

    // the two scopes ask different questions, so the name has to say which one the row asks
    it('names the scope it reads rather than a group', () => {
      expect(groupPrefixedLabel({ groupScope: 'any' }, KEY_LABEL, t)).toBe(scoped('any'))
      expect(groupPrefixedLabel({ groupScope: 'all' }, KEY_LABEL, t)).toBe(scoped('all'))
    })

    // the stored group title is the group the picker anchored the key to, not the only one it reads
    it('names no group, even though the configuration carries the anchor group title', () => {
      expect(groupPrefixedLabel({ groupScope: 'all', groupTitle: 'Dimensions', groupTitleTranslated: true }, KEY_LABEL, t))
        .toBe(scoped('all'))
      expect(groupPrefixedLabel({ groupScope: 'any', groupTitle: 'dimensions' }, KEY_LABEL, t))
        .not.toContain(GROUP_SEPARATOR)
    })

    // only a scope the type names switches the label; everything else is group-prefixed as before
    it('leaves a configuration without a scope, or with one it does not know, prefixed as before', () => {
      const prefixed = `Dimensions${GROUP_SEPARATOR}${KEY_LABEL}`
      const group = { groupTitle: 'Dimensions', groupTitleTranslated: true }

      expect(groupPrefixedLabel(group, KEY_LABEL, t)).toBe(prefixed)
      expect(groupPrefixedLabel({ ...group, groupScope: undefined }, KEY_LABEL, t)).toBe(prefixed)
      expect(groupPrefixedLabel({ ...group, groupScope: 'every' }, KEY_LABEL, t)).toBe(prefixed)
      expect(groupPrefixedLabel({ ...group, groupScope: true }, KEY_LABEL, t)).toBe(prefixed)
    })
  })
})
