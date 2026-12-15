/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { createContext, useCallback, useContext, useState, type ReactNode, useMemo } from 'react'
import type { AccessorFnColumnDef } from '@Pimcore/components/grid/grid-table'
import { isUndefined } from 'lodash'

interface IColumnsContext {
  columns: Array<AccessorFnColumnDef<unknown, any>>
  setColumns: (columns: Array<AccessorFnColumnDef<unknown, any>>) => void
  initialColumns: Array<AccessorFnColumnDef<unknown, any>>
  setInitialColumns: (columns: Array<AccessorFnColumnDef<unknown, any>>) => void
  resetColumnsToInitial: () => void
  addColumn: (column: AccessorFnColumnDef<unknown, any>) => void
}

const ColumnsContext = createContext<IColumnsContext | undefined>(undefined)

interface IColumnsProviderProps {
  children: ReactNode
}

export const ColumnsProvider = ({ children }: IColumnsProviderProps): React.JSX.Element => {
  const [columns, setColumns] = useState<Array<AccessorFnColumnDef<unknown, any>>>([])
  const [initialColumns, setInitialColumns] = useState<Array<AccessorFnColumnDef<unknown, any>>>([])

  const resetColumnsToInitial = useCallback((): void => {
    setColumns(initialColumns)
  }, [initialColumns, setColumns])

  const addColumn = useCallback((column: AccessorFnColumnDef<unknown, any>): void => {
    setColumns((prev) => [...prev, column])
  }, [setColumns])

  const contextValue = useMemo(() => ({
    columns,
    setColumns,
    initialColumns,
    setInitialColumns,
    resetColumnsToInitial,
    addColumn
  }), [columns, setColumns, initialColumns, setInitialColumns, resetColumnsToInitial, addColumn])

  return (
    <ColumnsContext.Provider value={ contextValue }>
      {children}
    </ColumnsContext.Provider>
  )
}

export const useColumnsContext = (): IColumnsContext => {
  const context = useContext(ColumnsContext)

  if (isUndefined(context)) {
    throw new Error('useColumnsContext must be used within a ColumnsProvider')
  }

  return context
}
