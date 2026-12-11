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
import { PageLayout } from '@Pimcore/components/page-layout/page-layout'
import { Flex } from '@Pimcore/components/flex/flex'
import { Header } from '@Pimcore/components/header/header'
import { IconButton } from '@Pimcore/components/icon-button/icon-button'
import { NoContent } from '@Pimcore/components/no-content/no-content'
import { Pagination } from '@Pimcore/components/pagination/pagination'
import { SearchInput } from '@Pimcore/components/search-input/search-input'
import { Select } from '@Pimcore/components/select/select'
import { Toolbar } from '@Pimcore/components/toolbar/toolbar'
import { useConfiguredLanguages } from '@Pimcore/modules/classification-store-config/hooks/use-configured-languages'
import { type ListedLabelEntityType, writableLanguages } from './shared/labels'
import { LABEL_FIELDS, type LabelField } from './labels/label-entity'
import { LabelsGrid } from './labels/labels-grid'
import { LanguageColumns } from './labels/language-columns'
import { useEntityLabelBatch } from './labels/use-entity-label-batch'
import { useLabelEntityCollection } from './labels/use-label-entity-collection'
import { useStoreLabelLanguages } from './labels/use-store-label-languages'
import { matchesLanguageOption } from './shared/language-options'
import { useLanguageLookup } from '@Pimcore/modules/translations/hooks/use-language-lookup'

interface ILabelsTabProps {
  storeId: number
}

const ENTITY_TYPES: ListedLabelEntityType[] = ['key', 'group', 'subgroup', 'collection']

/**
 * Filling in a table, not translating one language into another.
 *
 * The rows are the store's own entities, so the screen works on a store that holds no label at all,
 * which is most of them. The first column is the entity's own text from the configuration, the one
 * source that is always there. A column per language holds the field the toolbar names, and a cell
 * saves itself.
 */
export const LabelsTab = ({ storeId }: ILabelsTabProps): React.JSX.Element => {
  const { t } = useTranslation()
  const { token } = theme.useToken()
  const { languages: configuredLanguages, defaultLanguage } = useConfiguredLanguages()
  const { languages: storedLanguages, isLoading: languagesLoading } = useStoreLabelLanguages(storeId)
  const { lookupMap, getDisplayName } = useLanguageLookup()

  const [entityType, setEntityType] = useState<ListedLabelEntityType>('key')
  const [field, setField] = useState<LabelField>('title')
  // Which languages the user narrowed the view to, as the Translations grid has it: nothing chosen
  // means every available language has a column, rather than none.
  const [shownLanguages, setShownLanguages] = useState<string[]>([])
  // a language started here keeps its column for as long as the screen is open
  const [addedLanguages, setAddedLanguages] = useState<string[]>([])
  const [page, setPage] = useState<number>(1)
  const [pageSize, setPageSize] = useState<number>(appConfig.defaultPageSize)
  const [searchTerm, setSearchTerm] = useState<string>('')
  // the search box spins for the search it started; a refresh is reported by the refresh button
  const [isSearching, setIsSearching] = useState<boolean>(false)

  const { entities, total, isLoading, isFetching, refetch } = useLabelEntityCollection({
    storeId,
    entityType,
    page,
    pageSize,
    searchTerm
  })

  // the search is over once the read it started has come back
  useEffect(() => {
    if (isSearching && !isFetching) setIsSearching(false)
  }, [isSearching, isFetching])

  // Bumped by the toolbar's refresh. The grid lays its own saved cells over what the server said,
  // so a re-read alone cannot change a cell the user has edited; this asks it to drop that overlay.
  // Handed over rather than keyed on, because a key would take the grid's in-flight writes with it.
  const [refreshNonce, setRefreshNonce] = useState(0)

  const entityIds = useMemo(() => entities.map((entity) => entity.id), [entities])
  const {
    labels,
    isFetching: labelsFetching,
    isPending: labelsPending,
    isError: labelsError,
    refetch: refetchLabels
  } = useEntityLabelBatch(
    storeId,
    entityType,
    entityIds
  )

  // a column may be shown for anything the store holds or the installation enabled, plus whatever
  // the user has started here; a store with neither still opens on the default language
  const available = useMemo(() => {
    const writable = writableLanguages(storedLanguages, configuredLanguages, addedLanguages)
    if (writable.length > 0 || defaultLanguage === undefined) return writable

    return [defaultLanguage]
  }, [storedLanguages, configuredLanguages, addedLanguages, defaultLanguage])

  // narrowing to nothing is not narrowing, so an empty choice shows every available language
  const languages = useMemo(
    () => (shownLanguages.length === 0 ? available : available.filter((one) => shownLanguages.includes(one))),
    [available, shownLanguages]
  )

  const shownOptions = useMemo(
    () => available.map((language) => ({ value: language, label: getDisplayName(language) })),
    [available, lookupMap]
  )

  const entityTypeOptions = useMemo(
    () => ENTITY_TYPES.map((type) => ({ label: t(`classification-store.labels.entity-type.${type}`), value: type })),
    [t]
  )

  const fieldOptions = useMemo(
    () => LABEL_FIELDS.map((name) => ({ label: t(`classification-store.labels.field.${name}`), value: name })),
    [t]
  )

  const renderGrid = (): React.JSX.Element => {
    if (!isLoading && entities.length === 0) {
      return <NoContent text={ t('classification-store.labels.no-entities') } />
    }

    if (languages.length === 0) return <NoContent text={ t('classification-store.labels.no-language-column') } />

    return (
      <LabelsGrid
        // A cell is written as the whole (entity, language) pair because the endpoint replaces
        // that language. Until this page's labels are here the pair would be read as blank, so the
        // write would clear the field the user is not editing: no editing before they arrive.
        clearOverlaySignal={ refreshNonce }
        editable={ !labelsPending && !labelsError }
        entities={ entities }
        entityType={ entityType }
        field={ field }
        // the overlay of saved cells is addressed by entity id alone, which only identifies a row
        // within one store and one entity type; a new identity starts a new grid rather than
        // carrying the previous type's overlay onto rows that happen to share an id
        key={ `${storeId}:${entityType}` }
        labels={ labels }
        languages={ languages }
      />
    )
  }

  return (
    <PageLayout
      renderToolbar={
        <Toolbar theme="secondary">
          { isLoading
            ? null
            : (
              <IconButton
                aria-label={ t('refresh') }
                icon={ { value: 'refresh' } }
                loading={ isFetching || labelsFetching }
                onClick={ () => {
                  refetch()
                  refetchLabels()
                  setRefreshNonce((previous) => previous + 1)
                } }
                tooltip={ { title: t('refresh') } }
              />
              ) }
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
            gap="mini"
          >
            <Header title={ t('classification-store.tabs.localization') } />
            <LanguageColumns
              onAdd={ (language) => { setAddedLanguages((current) => [...current, language]) } }
              withColumns={ languages }
            />
          </Flex>
          <Flex
            align="center"
            gap="mini"
          >
            <Select
              aria-label={ t('classification-store.labels.entity-type') }
              onChange={ (value: ListedLabelEntityType) => {
                setEntityType(value)
                setPage(1)
              } }
              options={ entityTypeOptions }
              popupMatchSelectWidth={ false }
              style={ { minWidth: 140 } }
              value={ entityType }
            />
            <Select
              aria-label={ t('classification-store.labels.field') }
              onChange={ (value: LabelField) => { setField(value) } }
              options={ fieldOptions }
              popupMatchSelectWidth={ false }
              style={ { minWidth: 140 } }
              value={ field }
            />
            <Select
              allowClear
              aria-label={ t('translations.show-hide-locale') }
              dropdownStyle={ { minWidth: 250 } }
              filterOption={ matchesLanguageOption }
              loading={ languagesLoading }
              maxTagCount="responsive"
              mode="multiple"
              onChange={ setShownLanguages }
              options={ shownOptions }
              placeholder={ t('translations.show-hide-locale') }
              showSearch
              style={ { minWidth: 140 } }
              value={ shownLanguages }
            />
            <SearchInput
              loading={ isSearching && isFetching }
              maxWidth={ 160 }
              onSearch={ (value) => {
                setIsSearching(true)
                setSearchTerm(value)
                setPage(1)
              } }
              placeholder={ t('search') }
            />
          </Flex>
        </Flex>
      }
      variant="content"
    >
      <Flex
        style={ { height: '100%', paddingLeft: token.padding, paddingRight: token.paddingXS } }
        vertical
      >
        { renderGrid() }
      </Flex>
    </PageLayout>
  )
}
