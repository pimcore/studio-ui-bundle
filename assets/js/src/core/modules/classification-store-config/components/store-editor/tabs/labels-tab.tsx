/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { useEffect, useMemo, useState } from 'react'
import { theme } from 'antd'
import { useTranslation } from 'react-i18next'
import { appConfig } from '@Pimcore/app/config/app-config'
import { Alert } from '@Pimcore/components/alert/alert'
import { ContentLayout } from '@Pimcore/components/content-layout/content-layout'
import { Flex } from '@Pimcore/components/flex/flex'
import { Header } from '@Pimcore/components/header/header'
import { NoContent } from '@Pimcore/components/no-content/no-content'
import { Pagination } from '@Pimcore/components/pagination/pagination'
import { SearchInput } from '@Pimcore/components/search-input/search-input'
import { Select } from '@Pimcore/components/select/select'
import { Text } from '@Pimcore/components/text/text'
import { Toolbar } from '@Pimcore/components/toolbar/toolbar'
import { useConfiguredLanguages } from '@Pimcore/modules/classification-store-config/hooks/use-configured-languages'
import { type ListedLabelEntityType, writableLanguages } from './shared/labels'
import { LabelTranslationRow, type LabelTranslationEntity } from './labels/label-translation-row'
import { useLabelEntityCollection } from './labels/use-label-entity-collection'
import { useStoreLabelLanguages } from './labels/use-store-label-languages'

interface ILabelsTabProps {
  storeId: number
}

const ENTITY_TYPES: ListedLabelEntityType[] = ['key', 'group', 'subgroup', 'collection']

const toOptions = (languages: string[]): Array<{ label: string, value: string }> =>
  languages.map((language) => ({ label: language, value: language }))

/**
 * Working through many entities in one language: the source language beside the target.
 *
 * It reads and writes the same label endpoints as the per-entity editor. A save names the target
 * language only, so nothing the source language or any other language stores is touched.
 *
 * Both pickers are data-driven. You can only read a language the store actually holds, so the
 * source offers exactly those; the target offers those plus the installation's configured
 * languages, because those are the ones you may add. Neither takes free text: a locale outside
 * both sets enters by import, and once it has, the store holds it and both pickers offer it.
 */
export const LabelsTab = ({ storeId }: ILabelsTabProps): React.JSX.Element => {
  const { t } = useTranslation()
  const { token } = theme.useToken()
  const { languages, defaultLanguage } = useConfiguredLanguages()
  const { languages: storedLanguages, isLoading: languagesLoading } = useStoreLabelLanguages(storeId)

  const [entityType, setEntityType] = useState<ListedLabelEntityType>('key')
  const [sourceLanguage, setSourceLanguage] = useState<string>('')
  const [targetLanguage, setTargetLanguage] = useState<string>('')
  const [page, setPage] = useState<number>(1)
  const [pageSize, setPageSize] = useState<number>(appConfig.defaultPageSize)
  const [searchTerm, setSearchTerm] = useState<string>('')

  const { entities, total, isLoading, isFetching } = useLabelEntityCollection({
    storeId,
    entityType,
    page,
    pageSize,
    searchTerm
  })

  // The source is what the store holds; the target is that plus what the installation has enabled.
  const sourceOptions = useMemo(() => toOptions(storedLanguages), [storedLanguages])
  const targetOptions = useMemo(
    () => toOptions(writableLanguages(storedLanguages, languages)),
    [storedLanguages, languages]
  )

  // The store's languages arrive after the first render, so the default is picked once they do.
  useEffect(() => {
    if (sourceLanguage !== '' || storedLanguages.length === 0) return

    const fallback = storedLanguages[0]
    setSourceLanguage(
      defaultLanguage !== undefined && storedLanguages.includes(defaultLanguage) ? defaultLanguage : fallback
    )
  }, [storedLanguages, defaultLanguage, sourceLanguage])

  const entityTypeOptions = useMemo(
    () => ENTITY_TYPES.map((type) => ({ label: t(`classification-store.labels.entity-type.${type}`), value: type })),
    [t]
  )

  // Entity, source language, target language.
  const gridStyle: React.CSSProperties = {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 220px) minmax(0, 1fr) minmax(0, 1fr)',
    columnGap: token.margin,
    alignItems: 'start'
  }

  const ready = targetLanguage.trim() !== '' && sourceLanguage.trim() !== ''

  const renderRows = (): React.JSX.Element => {
    // Nothing to translate from: the source picker can only offer what the store already holds.
    if (!languagesLoading && storedLanguages.length === 0) {
      return <NoContent text={ t('classification-store.labels.no-stored-language') } />
    }

    if (!ready) return <NoContent text={ t('classification-store.labels.pick-languages') } />
    if (!isLoading && entities.length === 0) return <NoContent text={ t('classification-store.labels.no-entities') } />

    return (
      <>
        <div style={ { ...gridStyle, marginBottom: token.marginXS } }>
          <Text strong>{t('classification-store.labels.entity')}</Text>
          <Text strong>{sourceLanguage}</Text>
          <Text strong>{targetLanguage}</Text>
        </div>
        { entities.map((entity: LabelTranslationEntity) => (
          <LabelTranslationRow
            entity={ entity }
            entityType={ entityType }
            gridStyle={ gridStyle }
            key={ `${entityType}:${entity.id}` }
            sourceLanguage={ sourceLanguage }
            targetLanguage={ targetLanguage }
          />
        )) }
      </>
    )
  }

  return (
    <ContentLayout
      renderToolbar={
        <Toolbar theme="secondary">
          <Pagination
            current={ page }
            defaultPageSize={ pageSize }
            onChange={ (newPage, newPageSize) => {
              setPage(newPage)
              setPageSize(newPageSize)
            } }
            showSizeChanger
            showTotal={ (shown) => t('pagination.show-total', { total: shown }) }
            total={ total }
          />
        </Toolbar>
      }
      renderTopBar={
        <Flex
          align="center"
          gap="extra-small"
          justify="space-between"
          style={ { padding: `${token.paddingXS}px ${token.padding}px` } }
          wrap="wrap"
        >
          <Flex
            align="center"
            gap="small"
          >
            <Header title={ t('classification-store.tabs.labels') } />
            <Select
              aria-label={ t('classification-store.labels.entity-type') }
              onChange={ (value: ListedLabelEntityType) => {
                setEntityType(value)
                setPage(1)
              } }
              options={ entityTypeOptions }
              value={ entityType }
            />
            <Select
              aria-label={ t('classification-store.labels.source-language') }
              loading={ languagesLoading }
              onChange={ setSourceLanguage }
              options={ sourceOptions }
              placeholder={ t('classification-store.labels.source-language') }
              value={ sourceLanguage === '' ? undefined : sourceLanguage }
            />
            <Select
              aria-label={ t('classification-store.labels.target-language') }
              loading={ languagesLoading }
              onChange={ setTargetLanguage }
              options={ targetOptions }
              placeholder={ t('classification-store.labels.target-language') }
              value={ targetLanguage === '' ? undefined : targetLanguage }
            />
          </Flex>
          <SearchInput
            loading={ isFetching }
            onSearch={ (value) => {
              setSearchTerm(value)
              setPage(1)
            } }
            placeholder={ t('search') }
          />
        </Flex>
      }
    >
      <Flex
        gap="small"
        style={ { height: '100%', padding: '0 16px' } }
        vertical
      >
        <Alert
          message={ t('classification-store.labels.two-column-hint') }
          showIcon
          type="info"
        />
        { renderRows() }
      </Flex>
    </ContentLayout>
  )
}
