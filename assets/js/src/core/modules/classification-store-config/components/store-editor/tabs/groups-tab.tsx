/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

/* eslint-disable max-lines */

import { Text } from '@Pimcore/components/text/text'
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { appConfig } from '@Pimcore/app/config/app-config'
import { theme } from 'antd'
import { useTranslation } from 'react-i18next'
import { useStudioModal } from '@Pimcore/components/modal/hooks/use-studio-modal'
import { Alert } from '@Pimcore/components/alert/alert'
import { Flex } from '@Pimcore/components/flex/flex'
import { Header } from '@Pimcore/components/header/header'
import { Form } from '@Pimcore/components/form/form'
import { FormKit } from '@Pimcore/components/form/form-kit'
import { IconButton } from '@Pimcore/components/icon-button/icon-button'
import { IconTextButton } from '@Pimcore/components/icon-text-button/icon-text-button'
import { Grid } from '@Pimcore/components/grid/grid'
import { Input } from '@Pimcore/components/input/input'
import { SearchInput } from '@Pimcore/components/search-input/search-input'
import { createColumnHelper } from '@tanstack/react-table'
import { type RowSelectionState, type SortingState } from '@tanstack/react-table'
import { SplitLayout } from '@Pimcore/components/split-layout/split-layout'
import { ContentLayout } from '@Pimcore/components/content-layout/content-layout'
import { Title } from '@Pimcore/components/title/title'
import { Toolbar } from '@Pimcore/components/toolbar/toolbar'
import { Pagination } from '@Pimcore/components/pagination/pagination'
import trackError, { ApiError } from '@Pimcore/modules/app/error-handler'
import { useDebouncedFormChange } from '@Pimcore/components/form/hooks/use-debounced-form-change'
import {
  type ClassificationStoreConfigurationGroupDetail,
  useClassificationStoreConfigurationGroupCollectionQuery,
  useClassificationStoreConfigurationGroupCreateMutation,
  useClassificationStoreConfigurationGroupDeleteMutation,
  useClassificationStoreConfigurationGroupUpdateMutation
} from '@Pimcore/modules/data-object/classification-store/classification-store-api-slice-enhanced'
import { KeyGroupRelationsGrid } from './groups/key-group-relations-grid'
import { NoContent } from '@Pimcore/components/no-content/no-content'
import { useStoreImport } from '@Pimcore/modules/classification-store-config/components/store-editor/store-import-provider'
import { MetadataModal } from './shared/metadata-modal'
import { TitlesModal } from './shared/titles-modal'
import { PairActions } from './shared/pair-actions'
import { getScrollAffordanceStyle } from './shared/scroll-affordance'
import { type PairMap } from './shared/pairs'

interface IGroupsTabProps {
  storeId: number
  /** Opens the Sub groups tab of the store, where the vocabulary is managed. */
  onShowSubGroups?: () => void
}

/** The pair editor being open, and the row it was opened on. */
interface PairEditorState {
  kind: 'metadata' | 'titles'
  row: ClassificationStoreConfigurationGroupDetail
}

/** The editable fields of a group; name and description are always replaced together. */
interface GroupDraft {
  name: string
  description: string | null
  /** Carried only once a change names it: absent keeps the stored pairs. */
  customMetadata?: object | null
}

interface IGroupDetailFormValues {
  name: string
  description: string
}

export const GroupsTab = ({ storeId, onShowSubGroups }: IGroupsTabProps): React.JSX.Element => {
  const { t } = useTranslation()
  const { token } = theme.useToken()
  const { localModal: modal } = useStudioModal()
  const [groupForm] = Form.useForm<{ name: string, description: string }>()
  const [detailForm] = Form.useForm<IGroupDetailFormValues>()

  const [selectedRows, setSelectedRows] = useState<RowSelectionState>({})
  const [page, setPage] = useState<number>(1)
  const [pageSize, setPageSize] = useState<number>(appConfig.defaultPageSize)
  const [searchTerm, setSearchTerm] = useState<string>('')
  const [sorting, setSorting] = useState<SortingState>([])
  const [pairEditor, setPairEditor] = useState<PairEditorState | undefined>(undefined)

  const onSortingChange = useCallback((newSorting: SortingState) => {
    setSorting(newSorting)
    setPage(1)
  }, [])

  const queryArgs = useMemo(() => ({
    storeId,
    body: {
      filters: {
        page,
        pageSize,
        columnFilters: searchTerm.length > 0
          ? [{ type: 'search', filterValue: searchTerm }]
          : [],
        ...(sorting.length > 0
          ? {
              sortFilter: {
                key: sorting[0].id,
                direction: sorting[0].desc ? 'DESC' : 'ASC'
              }
            }
          : {})
      }
    }
  }), [storeId, page, pageSize, searchTerm, sorting])

  const { data, error, isError, isLoading, isFetching, refetch } = useClassificationStoreConfigurationGroupCollectionQuery(queryArgs)

  const groups = data?.items ?? []
  const total = data?.totalItems ?? 0

  // A refused list request must not read as an empty store: a 403 or a 500 leaves `data`
  // undefined, so the failure is reported rather than left to look like "nothing here".
  useEffect(() => {
    if (isError && error !== undefined) {
      trackError(new ApiError(error))
    }
  }, [isError, error])

  useEffect(() => {
    if (data?.items.length === 0 && data.totalItems > 0 && page > 1) {
      setPage(page - 1)
    }
  }, [data, page])

  const [createGroup] = useClassificationStoreConfigurationGroupCreateMutation()
  const [updateGroup] = useClassificationStoreConfigurationGroupUpdateMutation()
  const [deleteGroup] = useClassificationStoreConfigurationGroupDeleteMutation()

  const selectedGroupId = (): number | undefined => {
    const id = Object.keys(selectedRows).find((k) => selectedRows[k])
    if (id === undefined) return undefined
    return parseInt(id, 10)
  }

  const activeGroup = ((): ClassificationStoreConfigurationGroupDetail | undefined => {
    const id = selectedGroupId()
    if (id === undefined) return undefined
    return groups.find((g) => g.id === id)
  })()

  // Keep a stable ref so the debounced callback can always read the latest activeGroup
  const activeGroupRef = useRef(activeGroup)
  activeGroupRef.current = activeGroup

  // Sync detail form whenever the selected group changes
  useEffect(() => {
    detailForm.setFieldsValue({
      name: activeGroup?.name ?? '',
      description: activeGroup?.description ?? ''
    })
  }, [activeGroup?.id])

  // An import rewrites names and descriptions under the selection, and the sync above only runs
  // when the selected ID changes — so the form would keep the pre-import values and the next edit
  // would write them back. Drop the selection: the form clears, and re-selecting reads the
  // refreshed row.
  const { importCount } = useStoreImport()

  useEffect(() => {
    if (importCount === 0) return

    setSelectedRows({})
  }, [importCount])

  /** Cumulative pending change of a row, and the chain its saves run on, both keyed by row id. */
  const draftsRef = useRef(new Map<number, GroupDraft>())
  const chainsRef = useRef(new Map<number, Promise<void>>())
  /** Last name and description the server confirmed for a row whose chain is running. */
  const baseRef = useRef(new Map<number, { name: string, description: string | null }>())

  /**
   * Saves one changed field of a row, carrying whatever earlier change of that row has not come
   * back yet. `GroupUpdate` replaces name and description whole, so two unordered writes of the
   * same row (a metadata save and an inline rename) could land in either order and the later
   * answer would restore the older name. The draft carries the pending value forward and the
   * chain keeps the requests in the order they were made; a queued save is rebased onto the
   * draft when it is sent, not when it is queued.
   */
  const handleUpdate = useCallback(async (
    row: ClassificationStoreConfigurationGroupDetail,
    change: Partial<GroupDraft>,
    rethrow = false
  ): Promise<void> => {
    const { id } = row
    // The row the grid shows may already carry the optimistic value of a save still in front of
    // this one, so while a chain is running the base is the last value the server confirmed (or,
    // before any has been, the row as it was when the chain began) — never the row read now.
    const stored: GroupDraft = chainsRef.current.has(id)
      ? (baseRef.current.get(id) ?? { name: row.name, description: row.description ?? null })
      : { name: row.name, description: row.description ?? null }
    if (!chainsRef.current.has(id)) baseRef.current.set(id, stored)
    const outcome: { failure?: ApiError } = {}

    const chain = (chainsRef.current.get(id) ?? Promise.resolve()).then(async () => {
      // Rebased here, not at queue time: a save in front of this one that failed drops the draft,
      // and this change then goes out over the confirmed base, not the refused optimistic name.
      const next: GroupDraft = { ...(draftsRef.current.get(id) ?? baseRef.current.get(id) ?? stored), ...change }

      draftsRef.current.set(id, next)

      const response = await updateGroup({
        id,
        classificationStoreConfigurationGroupUpdate: next
      })

      if (!('error' in response)) {
        baseRef.current.set(id, { name: next.name, description: next.description })
      }

      if ('error' in response) {
        // The server kept its own value: the next edit starts from the refetched row.
        draftsRef.current.delete(id)
        outcome.failure = new ApiError(response.error!)
        if (!rethrow) trackError(outcome.failure)
      }
    })

    chainsRef.current.set(id, chain)

    void chain.then(() => {
      if (chainsRef.current.get(id) === chain) {
        chainsRef.current.delete(id)
        draftsRef.current.delete(id)
        baseRef.current.delete(id)
      }
    })

    await chain

    if (outcome.failure !== undefined && rethrow) throw outcome.failure
  }, [updateGroup])

  const handleDetailChange = useCallback((changedValues: Partial<IGroupDetailFormValues>) => {
    const group = activeGroupRef.current
    if (group === undefined) return

    const currentValues = detailForm.getFieldsValue()
    const newName = (currentValues.name ?? '').trim()
    const newDesc = (currentValues.description ?? '').trim()

    if ('name' in changedValues && newName === '') return

    void handleUpdate(group, {
      name: newName !== '' ? newName : group.name,
      description: newDesc !== '' ? newDesc : null
    })
  }, [detailForm, handleUpdate])

  const { handleFormChange: handleDetailFormChange } = useDebouncedFormChange(handleDetailChange, { delay: 300 })

  const handleAdd = (): void => {
    groupForm.setFieldsValue({
      name: '',
      description: ''
    })

    void modal.confirm({
      icon: null,
      title: t('classification-store.add-group'),
      content: (
        <Form
          form={ groupForm }
          layout="vertical"
        >
          <Form.Item
            label={ t('classification-store.columns.name') }
            name="name"
            rules={ [{ required: true, message: t('form.validation.required') }] }
          >
            <Input />
          </Form.Item>
          <Form.Item
            label={ t('classification-store.columns.description') }
            name="description"
          >
            <Input />
          </Form.Item>
        </Form>
      ),
      onOk: async () => {
        const values = await groupForm.validateFields()
        const description = values.description.trim() === '' ? null : values.description

        const createResponse = await createGroup({
          classificationStoreConfigurationGroupCreate: { name: values.name, storeId }
        })

        if ('error' in createResponse) {
          trackError(new ApiError(createResponse.error!))
          return
        }

        if (description !== null) {
          const updateResponse = await updateGroup({
            id: createResponse.data.id,
            classificationStoreConfigurationGroupUpdate: {
              name: values.name,
              description
            }
          })

          if ('error' in updateResponse) {
            trackError(new ApiError(updateResponse.error!))
          }
        }
      }
    })
  }

  const handleDelete = (group: ClassificationStoreConfigurationGroupDetail): void => {
    void modal.confirm({
      title: t('delete'),
      content: (
        <>
          <p>{ t('classification-store.delete-group', { groupName: group.name }) }</p>
          <Alert
            message={ t('classification-store.delete-group-consequence') }
            showIcon
            type="warning"
          />
        </>
      ),
      okText: t('element.delete.confirmation.ok'),
      okButtonProps: { danger: true },
      onOk: async () => {
        const response = await deleteGroup({ id: group.id })

        if ('error' in response) {
          trackError(new ApiError(response.error!))
          return
        }

        setSelectedRows({})
      }
    })
  }

  // Read at send time, so a name edited inline after the editor opened is the one sent.
  const groupsRef = useRef(groups)
  groupsRef.current = groups

  const handleSavePairs = async (next: PairMap | null): Promise<void> => {
    if (pairEditor === undefined) return

    const group = groupsRef.current.find((g) => g.id === pairEditor.row.id) ?? pairEditor.row
    await handleUpdate(group, { customMetadata: next }, true)
  }

  const handleClosePairEditor = (): void => { setPairEditor(undefined) }

  const columnHelper = useMemo(() => createColumnHelper<ClassificationStoreConfigurationGroupDetail>(), [])

  // Ref-forwarding: keep stable ref so columns useMemo never needs handler deps
  const handleDeleteRef = useRef(handleDelete)
  handleDeleteRef.current = handleDelete
  const setPairEditorRef = useRef(setPairEditor)
  setPairEditorRef.current = setPairEditor

  const columns = useMemo(() => [
    columnHelper.accessor('id', {
      header: t('classification-store.columns.id'),
      size: 60
    }),
    columnHelper.accessor('name', {
      header: t('classification-store.columns.name'),
      size: 120,
      // Its size is the table minWidth floor: a narrower pane scrolls the grid instead of cutting names.
      meta: { type: 'input', editable: true, autoWidth: true }
    }),
    columnHelper.display({
      id: 'actions',
      header: t('classification-store.columns.actions'),
      size: 124,
      cell: (info) => (
        <Flex
          align="center"
          gap="mini"
        >
          <PairActions
            customMetadata={ info.row.original.customMetadata }
            name={ info.row.original.name }
            onEditMetadata={ () => { setPairEditorRef.current({ kind: 'metadata', row: info.row.original }) } }
            onEditTitles={ () => { setPairEditorRef.current({ kind: 'titles', row: info.row.original }) } }
          />
          <IconButton
            icon={ { value: 'trash' } }
            onClick={ () => { handleDeleteRef.current(info.row.original) } }
            tooltip={ { title: t('delete') } }
          />
        </Flex>
      )
    })
  ], [t, columnHelper])

  return (
    <>
      <SplitLayout
        leftItem={ {
          size: 35,
          minSize: 300,
          children: (
            <ContentLayout
              renderToolbar={
                <Toolbar theme="secondary">
                  { isLoading
                    ? null
                    : (
                      <IconButton
                        aria-label={ t('toolbar.reload') }
                        icon={ { value: 'refresh' } }
                        loading={ isFetching }
                        onClick={ () => { void refetch() } }
                        tooltip={ { title: t('toolbar.reload') } }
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
                    showTotal={ (total) => t('pagination.show-total', { total }) }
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
                    gap='extra-small'
                    wrap="wrap"
                  >
                    <Title
                      level={ 5 }
                      style={ { margin: 0 } }
                    >{t('classification-store.tabs.groups')}</Title>
                    <IconTextButton
                      icon={ { value: 'new' } }
                      onClick={ handleAdd }
                    >
                      {t('classification-store.add-group')}
                    </IconTextButton>
                  </Flex>
                  <SearchInput
                    loading={ isFetching }
                    maxWidth={ 160 }
                    onSearch={ (value) => {
                      setSearchTerm(value)
                      setPage(1)
                    } }
                    placeholder={ t('search') }
                    withPrefix={ false }
                    withoutAddon={ false }
                  />
                </Flex>
              }
            >
              <Flex
                style={ { height: '100%', padding: '0 4px', ...getScrollAffordanceStyle(token.colorBgContainer, token.colorBorder) } }
                vertical
              >
                <Grid
                  autoWidth
                  columns={ columns }
                  data={ groups }
                  enableRowSelection
                  enableSorting
                  isLoading={ isLoading || isFetching }
                  manualSorting
                  onSelectedRowsChange={ (rows) => { setSelectedRows(rows) } }
                  onSortingChange={ onSortingChange }
                  onUpdateCellData={ ({ columnId, value, rowData }) => {
                    if (columnId === 'name') {
                      const newName = (value as string).trim()
                      if (newName === '') return
                      void handleUpdate(rowData as ClassificationStoreConfigurationGroupDetail, { name: newName })
                    }
                  } }
                  selectedRows={ selectedRows }
                  setRowId={ (row: ClassificationStoreConfigurationGroupDetail) => row.id !== undefined ? String(row.id) : undefined as unknown as string }
                  sorting={ sorting }
                />
              </Flex>
            </ContentLayout>
          )
        } }
        resizeAble
        rightItem={ {
          // Widest share that still leaves the groups list its own width; the key grid carries one column more.
          // The detail carries the strip, the headings and the widest grid, so it takes the larger share.
          size: 65,
          minSize: 300,
          children: activeGroup === undefined
            ? (
              <Flex
                align="center"
                justify="center"
                style={ { height: '100%' } }
              >
                <NoContent text={ t('classification-store.select-group-hint') } />
              </Flex>
              )
            : (
              <ContentLayout
                renderTopBar={
                  <Flex
                    style={ { padding: `${token.paddingXS}px ${token.padding}px` } }
                    vertical
                  >
                    <Flex
                      align="center"
                      justify="space-between"
                      style={ { marginBottom: token.marginXS } }
                    >
                      <Title
                        level={ 5 }
                        style={ { color: token.colorPrimary, margin: 0 } }
                      >{activeGroup.name}</Title>
                      {activeGroup.identifier != null && (
                        <Flex
                          align="center"
                          gap="mini"
                        >
                          <Text type="secondary">{t('classification-store.columns.matching-id')}</Text>
                          <Text type="secondary">{activeGroup.identifier}</Text>
                        </Flex>
                      )}
                    </Flex>
                    <FormKit
                      formProps={ {
                        form: detailForm,
                        onValuesChange: handleDetailFormChange
                      } }
                      wrapInPanel={ false }
                    >
                      <Flex
                        gap="small"
                      >
                        <Form.Item
                          label={ t('classification-store.columns.name') }
                          name="name"
                          rules={ [{ required: true }] }
                          style={ { flex: 1, marginBottom: 0 } }
                        >
                          <Input />
                        </Form.Item>
                        <Form.Item
                          label={ t('classification-store.columns.description') }
                          name="description"
                          style={ { flex: 1, marginBottom: 0 } }
                        >
                          <Input />
                        </Form.Item>
                      </Flex>
                    </FormKit>
                  </Flex>
                }
              >
                <Flex
                  style={ { height: '100%' } }
                  vertical
                >
                  <Flex style={ { flex: 1, minWidth: 0, ...getScrollAffordanceStyle(token.colorBgContainer, token.colorBorder) } }>
                    {/*
                      Keyed by store and group so switching either remounts the grid. Its row
                      selection is keyed by sub-group section and key id, and both repeat across
                      groups, so a carried-over selection would let Assign and Unassign act on
                      keys of the group the user just left.
                    */}
                    <KeyGroupRelationsGrid
                      groupId={ activeGroup.id }
                      groupName={ activeGroup.name }
                      key={ `${storeId}-${activeGroup.id}` }
                      onShowSubGroups={ onShowSubGroups }
                      storeId={ storeId }
                    />
                  </Flex>
                </Flex>
              </ContentLayout>
              )
        } }
        withDivider
        withToolbar
      />
      <MetadataModal
        confirmLoading={ false }
        entityName={ pairEditor?.row.name ?? '' }
        onCancel={ handleClosePairEditor }
        onSave={ handleSavePairs }
        open={ pairEditor?.kind === 'metadata' }
        value={ pairEditor?.row.customMetadata }
      />
      <TitlesModal
        confirmLoading={ false }
        entityName={ pairEditor?.row.name ?? '' }
        onCancel={ handleClosePairEditor }
        onSave={ handleSavePairs }
        open={ pairEditor?.kind === 'titles' }
        value={ pairEditor?.row.customMetadata }
      />
    </>
  )
}
