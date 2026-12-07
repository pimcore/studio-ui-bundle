/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import { debounce } from 'lodash'
import React, { useCallback, useEffect } from 'react'
import { Input, Col, Row, Flex, Typography } from 'antd'
import { Form } from '@Pimcore/components/form/form'
import { Accordion } from '@Pimcore/components/accordion/accordion'
import { Switch } from '@Pimcore/components/switch/switch'
import { useTranslation } from 'react-i18next'
import { useUserManagementDraft } from '@Pimcore/modules/user/hooks/use-user-management-draft'
import { useUserManagementContext } from '@Pimcore/modules/user/hooks/use-user-management-context'
import { Content } from '@Pimcore/components/content/content'
import { createTabContentTestId } from '@Pimcore/utils/test-id-generator'
import { UserAvatar } from '@Pimcore/modules/user/management/detail/tabs/settings/components/user-avatar'
import { TwoFactorResetButton } from '@Pimcore/modules/user/management/detail/tabs/settings/components/two-factor-reset-button/two-factor-reset-button'
import { generatePassword, getGroupedPermissions } from '@Pimcore/modules/user/management/detail/tabs/settings/settings-helper'
import { IconButton } from '@Pimcore/components/icon-button/icon-button'
import { useSettings } from '@Pimcore/modules/app/settings/hooks/use-settings'
import { AdminAccordion } from '@Pimcore/modules/user/management/detail/tabs/settings/components/form/admin-accordion'
import { CustomisationAccordion } from '@Pimcore/modules/user/management/detail/tabs/settings/components/form/customisation-accordion'
import { AppearanceBrandingAccordion } from '@Pimcore/modules/user/management/detail/tabs/settings/components/form/appearance-branding-accordion'
import { PermissionsAccordion } from '@Pimcore/modules/user/management/detail/tabs/settings/components/form/permissions-accordion'
import { TypesAndClassesAccordion } from '@Pimcore/modules/user/management/detail/tabs/settings/components/form/types-classes-accordion'
import { EditorSettingsAccordion } from '@Pimcore/modules/user/management/detail/tabs/settings/components/form/editor-settings-accordion'
import { SharedTranslationSettingsAccordion } from '@Pimcore/modules/user/management/detail/tabs/settings/components/form/shared-translation-settings-accordion'
import { useUser } from '@Pimcore/modules/auth/hooks/use-user'
import { useUserGetAvailablePermissionsQuery } from '@Pimcore/modules/user/user-api-slice-enhanced'
import { usePerspectiveGetConfigCollectionQuery } from '@Pimcore/modules/perspectives/perspectives-slice.enhanced'

const SettingsContainer = ({ ...props }): React.JSX.Element => {
  const { validLanguages } = useSettings()
  const [form] = Form.useForm()
  const { t } = useTranslation()
  const { Text } = Typography
  const { id } = useUserManagementContext()
  const user = useUser()
  const { user: openedUser, isLoading, changeUserInState, updateUserImageInState } = useUserManagementDraft(id)
  const { data: availablePermissionsData, isLoading: permissionsLoading } = useUserGetAvailablePermissionsQuery()
  const { isLoading: perspectivesLoading } = usePerspectiveGetConfigCollectionQuery()
  const permissions = getGroupedPermissions(availablePermissionsData?.items ?? [])

  const [passwordType, setPasswordType] = React.useState<'text' | 'password'>('password')

  // the own email and password change only with the current password
  const email: string | null | undefined = Form.useWatch('email', form)
  const password: string | undefined = Form.useWatch('password', form)
  const isOwnAccount = user?.id === openedUser?.id
  const isOwnEmailChanged = isOwnAccount && (email ?? openedUser?.email ?? '') !== (openedUser?.storedEmail ?? '')
  const isOwnPasswordEntered = isOwnAccount && (password ?? openedUser?.password ?? '') !== ''

  // entered passwords are gone once the user is saved or reloaded, so the next save does not send them again
  useEffect(() => {
    if (openedUser?.modified === false) {
      form.resetFields(['password', 'currentPassword'])
    }
  }, [openedUser?.modified])

  const currentPasswordField = (
    <Form.Item
      label={ t('user-profile.current-password') }
      name={ 'currentPassword' }
    >
      <Input.Password autoComplete={ 'current-password' } />
    </Form.Item>
  )

  const buildFormValues = (): object => ({
    active: openedUser?.active,
    admin: openedUser?.admin,
    classes: openedUser?.classes,
    docTypes: openedUser?.docTypes,
    name: openedUser?.name,
    twoFactorAuthenticationRequired: openedUser?.twoFactorAuthentication?.required ?? false,
    firstname: openedUser?.firstname,
    lastname: openedUser?.lastname,
    email: openedUser?.email,
    language: openedUser?.language,
    dateTimeLocale: openedUser?.dateTimeLocale ?? '',
    theme: openedUser?.theme,
    welcomeScreen: openedUser?.welcomeScreen,
    memorizeTabs: openedUser?.memorizeTabs,
    allowDirtyClose: openedUser?.allowDirtyClose,
    closeWarning: openedUser?.closeWarning,
    roles: openedUser?.roles ?? [],
    perspectives: (openedUser?.perspectives as unknown as string[]) ?? [],
    permissionsDefault: Array.isArray(openedUser?.permissions) ? openedUser.permissions.filter((permission) => permissions.default.some((defaultPermission) => defaultPermission.key === permission)).sort((a, b) => t(`user-management.permissions.${a}`).localeCompare(t(`user-management.permissions.${b}`))) : [],
    permissionsBundles: Array.isArray(openedUser?.permissions) ? openedUser.permissions.filter((permission) => permissions.bundles.some((defaultPermission) => defaultPermission.key === permission)).sort((a, b) => t(`user-management.permissions.${a}`).localeCompare(t(`user-management.permissions.${b}`))) : []
  })

  const onValuesChange = useCallback(
    debounce((changedValues, allValues) => {
      if (changedValues.permissionsDefault !== undefined || changedValues.permissionsBundles !== undefined) {
        allValues.permissions = [
          ...changedValues.permissionsDefault ?? allValues.permissionsDefault ?? [],
          ...changedValues.permissionsBundles ?? allValues.permissionsBundles ?? []
        ]
      }
      changeUserInState(allValues)
    }, 300),
    [changeUserInState]
  )

  const isTwoFactorRequired = openedUser?.twoFactorAuthentication?.required ?? false
  const isFormShown = !isLoading && !permissionsLoading && !perspectivesLoading

  // A setup in the profile sets `required` outside this form; a stale switch would undo it on the next save
  useEffect(() => {
    if (isFormShown) {
      form.setFieldValue('twoFactorAuthenticationRequired', isTwoFactorRequired)
    }
  }, [isTwoFactorRequired, isFormShown])

  const formatLastLogin = (timestamp: number): string => {
    const date = new Date(timestamp * 1000)
    return date.toLocaleString()
  }

  if (!isFormShown) {
    return <Content loading></Content>
  }

  return (
    <Form
      data-testid={ createTabContentTestId(id.toString(), { prefix: 'user-detail-tab', tabKey: 'settings' }) }
      form={ form }
      initialValues={ buildFormValues() }
      key={ id }
      layout="vertical"
      onValuesChange={ onValuesChange }
    >
      <Row gutter={ [10, 10] }>
        <Col span={ 8 }>
          <Accordion
            activeKey={ '1' }
            bordered
            items={ [
              {
                key: '1',
                title: <>{t('user-management.general')}</>,
                info: 'ID: ' + id,
                children: <>
                  <Flex
                    align="center"
                    gap="small"
                  >
                    <Form.Item
                      className={ 'm-b-none' }
                      name="active"
                    >
                      <Switch
                        disabled={ user?.id === openedUser?.id }
                        labelRight={ t('user-management.active') }
                        size={ 'small' }
                      />
                    </Form.Item>

                    {openedUser?.lastLogin !== undefined && openedUser?.lastLogin !== null
                      ? (
                        <Text disabled>{t('user-management.last-login')}: {formatLastLogin(openedUser.lastLogin)}</Text>
                        )
                      : null}
                  </Flex>

                  <Form.Item
                    label={ t('user-management.name') }
                    name={ 'name' }
                  >
                    <Input disabled />
                  </Form.Item>

                  <Form.Item
                    label={ t('user-management.password') }
                    name={ 'password' }
                    rules={ [{ min: 10 }] }
                  >
                    <Input
                      autoComplete="new-password"
                      suffix={ <IconButton
                        icon={ { value: 'locked' } }
                        onClick={ () => {
                          const newPassword = generatePassword()
                          form.setFieldValue('password', newPassword); changeUserInState({ password: newPassword })
                          setPasswordType('text')
                        } }
                        title={ t('user-management.generate-password') }
                        variant={ 'minimal' }
                               /> }
                      type={ passwordType }
                    />
                  </Form.Item>

                  {isOwnPasswordEntered && !isOwnEmailChanged && currentPasswordField}

                  <Form.Item
                    name={ 'twoFactorAuthenticationRequired' }
                    style={ { marginBottom: '0' } }
                  >
                    <Switch
                      labelRight={ t('user-management.two-factor-authentication') }
                      size={ 'small' }
                    />
                  </Form.Item>

                  <TwoFactorResetButton
                    isTwoFactorActive={ openedUser?.twoFactorAuthentication?.active ?? false }
                    userId={ id }
                  />
                </>
              }
            ]
            }
            size={ 'small' }
          />
        </Col>
        <Col span={ 8 }>
          <UserAvatar
            onUserImageChanged={ (imageUrl: string) => { updateUserImageInState(imageUrl) } }
            user={ openedUser }
          />
          <AppearanceBrandingAccordion user={ openedUser } />
        </Col>
        <Col span={ 16 }>
          <CustomisationAccordion
            active={ openedUser?.active }
            email={ openedUser?.email }
            emailPasswordField={ isOwnEmailChanged ? currentPasswordField : null }
            hasUnsavedChanges={ openedUser?.modified === true }
            isAdmin={ openedUser?.admin }
            lastLogin={ openedUser?.lastLogin }
            userId={ id }
          />
        </Col>
        <Col span={ 16 }>
          <AdminAccordion isDisabled={ user?.id === openedUser?.id } />
        </Col>

        {openedUser?.admin === false
          ? (
            <>
              <Col span={ 16 }>
                <PermissionsAccordion permissions={ permissions } />
              </Col>
              <Col span={ 16 }>
                <TypesAndClassesAccordion />
              </Col>
            </>
            )
          : null}

        <Col span={ 16 }>
          <EditorSettingsAccordion
            data={ openedUser?.contentLanguages }
            editData={ openedUser?.websiteTranslationLanguagesEdit }
            onChange={ (languages) => { changeUserInState({ contentLanguages: languages }) } }
            viewData={ openedUser?.websiteTranslationLanguagesView }
          />
        </Col>

        {openedUser?.admin === false
          ? (
            <Col span={ 16 }>
              <SharedTranslationSettingsAccordion
                data={ validLanguages }
                editData={ openedUser?.websiteTranslationLanguagesEdit }
                onChange={ (languages) => {
                  changeUserInState({
                    websiteTranslationLanguagesEdit: languages.filter((language) => language.edit).map((language) => language.abbreviation),
                    websiteTranslationLanguagesView: languages.filter((language) => language.view).map((language) => language.abbreviation)
                  })
                } }
                viewData={ openedUser?.websiteTranslationLanguagesView }
              />
            </Col>
            )
          : null}
      </Row>
    </Form>
  )
}
export { SettingsContainer }
