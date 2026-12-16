/**
 * This source file is available under the terms of the
 * Pimcore Open Core License (POCL)
 * Full copyright and license information is available in
 * LICENSE.md which is distributed with this source code.
 *
 *  @copyright  Copyright (c) Pimcore GmbH (https://www.pimcore.com)
 *  @license    Pimcore Open Core License (POCL)
 */

import React, { useEffect, useState } from 'react'

/**
 * Stands in for the grid's own cell, which the suites cannot render: it reaches the whole
 * application through the dynamic type registry.
 *
 * It latches `editable` the way the real cell does - out of the column meta into its own state,
 * re-read only when the COLUMN OBJECT changes identity. A meta that changes in place is invisible
 * to both, so the stub cannot pass something the browser would refuse to edit.
 */
export const DefaultCell = (props: any): React.JSX.Element => {
  const [editable, setEditable] = useState(props.column.columnDef.meta?.editable === true)

  useEffect(() => {
    setEditable(props.column.columnDef.meta?.editable === true)
  }, [props.column])

  if (!editable) {
    return <span data-testid={ `ro-${String(props.column.id)}` }>{String(props.getValue() ?? '')}</span>
  }

  return (
    <input
      aria-label={ `${String(props.column.id)}-${String(props.row.original.rowId)}` }
      onChange={ (event: { target: { value: string } }) => {
        props.table.options.meta.onUpdateCellData({
          rowIndex: props.row.index,
          columnId: props.column.id,
          value: event.target.value,
          rowData: props.row.original
        })
      } }
      value={ String(props.getValue() ?? '') }
    />
  )
}
