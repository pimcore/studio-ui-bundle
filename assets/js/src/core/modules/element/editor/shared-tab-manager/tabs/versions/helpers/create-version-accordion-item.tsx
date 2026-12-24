/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React from 'react'
import { useTranslation } from 'react-i18next'
import { isNil } from 'lodash'
import { formatDateTime } from '@Pimcore/utils/date-time'
import { isEmptyValue } from '@Pimcore/utils/type-utils'
import { Checkbox } from 'antd'
import { Icon } from '@Pimcore/components/icon/icon'
import { type PanelTheme } from '@Pimcore/components/accordion/accordion'
import { type TimeLineAccordionItemType } from '@Pimcore/components/accordion-timeline/accordion-timeline'
import { type Version } from '@Pimcore/modules/element/editor/shared-tab-manager/tabs/versions/version-api-slice.gen'
import { Tag } from '@Pimcore/components/tag/tag'
import { Box } from '@Pimcore/components/box/box'
import { Flex } from '@Pimcore/components/flex/flex'
import { VersionItem } from '../components/version-item/version-item'
import { type VersionIdentifiers } from '../types/types'

// `draft` is part of the API with pimcore/studio-backend-bundle#2401, the generated `Version` type follows after it
export type VersionWithDraft = Version & { draft?: boolean }

interface CreateAccordionItemProps {
  version: VersionWithDraft
  detailedVersions: VersionIdentifiers[]
  isComparingActive: boolean
  selectVersion: (vId: VersionIdentifiers) => void
  setDetailedVersions: React.Dispatch<React.SetStateAction<VersionIdentifiers[]>>
}

export const createVersionAccordionItem = ({
  version,
  detailedVersions,
  isComparingActive,
  selectVersion,
  setDetailedVersions
}: CreateAccordionItemProps): TimeLineAccordionItemType => {
  const vId = { id: version.id, count: version.versionCount }

  const selected = detailedVersions.some((v => v.id === version.id))
  const published = version.published ?? false
  const autosaved = version.autosave ?? false
  const draft = version.draft ?? false
  const scheduled = !isNil(version.scheduled)
  const selectable = isComparingActive

  const themeBySelection = selected ? 'theme-primary' : 'theme-default'
  const themeByState: PanelTheme = published ? 'theme-success' : themeBySelection

  const handleComparisonAction = (): void => {
    selectVersion(vId)
  }

  const handleDetailAction = (): void => {
    setDetailedVersions([{
      id: version.id,
      count: version.versionCount
    }])
  }

  const handleClick = (): void => {
    selectable ? handleComparisonAction() : handleDetailAction()
  }

  const Title = (): React.JSX.Element => {
    const { t } = useTranslation()

    return (
      <div>
        {selectable && (
          <Box
            inline
            padding={ { right: 'extra-small' } }
          >
            <Checkbox
              checked={ selected }
              onChange={ () => {
                selectVersion(vId)
              } }
            />
          </Box>

        )}
        <span className={ 'title' }>
          {`${t('version.version')} ${version.versionCount} | ${formatDateTime({
            timestamp: version.date,
            dateStyle: 'short',
            timeStyle: 'medium'
          })}`}</span>
      </div>
    )
  }

  const Subtitle = (): React.JSX.Element => {
    const { t } = useTranslation()
    const isCoauthored = !isEmptyValue(version.coauthor)
    const coauthorType = version.coauthorType ?? ''
    const coauthorTypeLabel = coauthorType !== ''
      ? t(`version.coauthor-type.${coauthorType}`, { defaultValue: coauthorType })
      : ''

    return (
      <div>
        <div>
          <span className={ 'sub-title' }>{`${t('by')} ${version.user?.name ?? ''}`}</span>
          {isNil(version.autosave) && version.autosave && <Icon value="auto-save" />}
        </div>
        {isCoauthored && (
          <div>
            <span className={ 'sub-title' }>
              {t('version.coauthored-by', { type: coauthorTypeLabel, name: version.coauthor })}
            </span>
          </div>
        )}
      </div>
    )
  }

  const Extra = (): React.JSX.Element => {
    const { t } = useTranslation()

    if (!scheduled && !published && !autosaved && !draft) {
      return <></>
    }

    return (
      <Flex gap={ 'mini' }>
        {scheduled && (
          <Tag
            color={ 'gold' }
            iconName={ 'schedule' }
          >
            {t('version.scheduled')}
          </Tag>
        )}
        {published && (
          <Tag
            color={ 'success' }
            iconName={ 'published' }
          >
            {t('version.published')}
          </Tag>
        )}
        {!published && autosaved && (
          <Tag
            color={ 'geekblue' }
            iconName={ 'auto-save' }
          >
            {t('version.autosaved')}
          </Tag>
        )}
        {!published && !autosaved && draft && (
          <Tag
            color={ 'blue' }
            iconName={ 'draft' }
          >
            {t('version.draft')}
          </Tag>
        )}
      </Flex>
    )
  }

  return {
    key: String(version.id),
    selected,
    title: <Title />,
    subtitle: <Subtitle />,
    extra: <Extra />,
    children: (
      <VersionItem
        setDetailedVersions={ setDetailedVersions }
        version={ version }
      />
    ),
    onClick: handleClick,
    theme: themeByState
  }
}
