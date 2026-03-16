import React from 'react';
import { formatCurrency } from '../../utils/calculations';

const ItemRow = ({
  item,
  rowIndex,
  selectedRowIndex,
  setSelectedRowIndex,
  onItemChange,
  onEditClick,
  onDeleteRow,
  showPurity = false,
}) => {
  const handleKeyDown = (event, field) => {
    if (event.key === 'Enter') {
      onEditClick(rowIndex);
    } else if (event.key === 'Tab') {
      event.preventDefault();
      const fields = showPurity
        ? ['description', 'purity', 'hsnSac', 'weight', 'rate', 'amount']
        : ['description', 'hsnSac', 'weight', 'rate', 'amount'];
      const currentFieldIndex = fields.indexOf(field);

      if (currentFieldIndex < fields.length - 1) {
        const nextField = fields[currentFieldIndex + 1];
        const nextInput = document.querySelector(
          `input[data-row="${rowIndex}"][data-field="${nextField}"]`
        );
        if (nextInput) nextInput.focus();
      }
    }
  };

  return (
    <tr
      className={`create-bill__table-row ${selectedRowIndex === rowIndex ? 'create-bill__table-row--highlight' : ''
        } ${item.isEditing ? 'create-bill__is-editing' : ''}`}
      onMouseEnter={() => setSelectedRowIndex(rowIndex)}
      onMouseLeave={() => setSelectedRowIndex(null)}
    >
      <td className="create-bill__table-cell create-bill__table-cell--center create-bill__table-cell--bold">
        {rowIndex + 1}
      </td>

      {/* Description */}
      <td className="create-bill__table-cell">
        {item.isEditing ? (
          <input
            type="text"
            className="create-bill__input"
            value={item.description}
            data-row={rowIndex}
            data-field="description"
            onChange={(e) => onItemChange(rowIndex, 'description', e.target.value)}
            onKeyDown={(e) => handleKeyDown(e, 'description')}
            autoFocus
          />
        ) : (
          <span className="create-bill__editable-text" onClick={() => onEditClick(rowIndex)}>
            {item.description || 'Click to edit'}
          </span>
        )}
      </td>

      {/* Purity — MDKJ only */}
      {showPurity && (
        <td className="create-bill__table-cell create-bill__table-cell--center">
          {item.isEditing ? (
            <input
              type="text"
              className="create-bill__input create-bill__input--small"
              value={item.purity || ''}
              data-row={rowIndex}
              data-field="purity"
              onChange={(e) => onItemChange(rowIndex, 'purity', e.target.value)}
              onKeyDown={(e) => handleKeyDown(e, 'purity')}
            />
          ) : (
            <span className="create-bill__editable-text" onClick={() => onEditClick(rowIndex)}>
              {item.purity || '—'}
            </span>
          )}
        </td>
      )}

      {/* HSN/SAC */}
      <td className="create-bill__table-cell create-bill__table-cell--center">
        {item.isEditing ? (
          <input
            type="text"
            className="create-bill__input create-bill__input--small"
            value={item.hsnSac}
            data-row={rowIndex}
            data-field="hsnSac"
            onChange={(e) => onItemChange(rowIndex, 'hsnSac', e.target.value)}
            onKeyDown={(e) => handleKeyDown(e, 'hsnSac')}
          />
        ) : (
          <span className="create-bill__editable-text" onClick={() => onEditClick(rowIndex)}>
            {item.hsnSac}
          </span>
        )}
      </td>

      {/* Weight/Quantity */}
      <td className="create-bill__table-cell create-bill__table-cell--center">
        {item.isEditing ? (
          <input
            type="number"
            className="create-bill__input create-bill__input--small"
            value={item.weight}
            data-row={rowIndex}
            data-field="weight"
            onChange={(e) => onItemChange(rowIndex, 'weight', e.target.value)}
            onKeyDown={(e) => handleKeyDown(e, 'weight')}
            min="0"
            step="0.001"
          />
        ) : (
          <span className="create-bill__editable-text" onClick={() => onEditClick(rowIndex)}>
            {item.weight}
          </span>
        )}
      </td>

      {/* Rate */}
      <td className="create-bill__table-cell create-bill__table-cell--right">
        {item.isEditing ? (
          <input
            type="number"
            className="create-bill__input create-bill__input--small"
            value={item.rate}
            data-row={rowIndex}
            data-field="rate"
            onChange={(e) => onItemChange(rowIndex, 'rate', e.target.value)}
            onKeyDown={(e) => handleKeyDown(e, 'rate')}
            min="0"
            step="0.01"
          />
        ) : (
          <span className="create-bill__editable-text" onClick={() => onEditClick(rowIndex)}>
            ₹{item.rate}
          </span>
        )}
      </td>

      {/* Amount */}
      <td className="create-bill__table-cell create-bill__table-cell--right">
        {item.isEditing ? (
          <input
            type="number"
            className="create-bill__input create-bill__input--small"
            value={item.amount}
            data-row={rowIndex}
            data-field="amount"
            onChange={(e) => onItemChange(rowIndex, 'amount', e.target.value)}
            onKeyDown={(e) => handleKeyDown(e, 'amount')}
            min="0"
            step="0.01"
          />
        ) : (
          <span
            className="create-bill__editable-text create-bill__editable-text--bold"
            onClick={() => onEditClick(rowIndex)}
          >
            ₹{formatCurrency(item.amount)}
          </span>
        )}
      </td>

      {/* Actions */}
      <td className="create-bill__table-cell create-bill__table-cell--center print-hide">
        <button
          className={`create-bill__button ${item.isEditing ? 'create-bill__button--save' : 'create-bill__button--edit'
            }`}
          onClick={() => onEditClick(rowIndex)}
        >
          {item.isEditing ? 'Save' : 'Edit'}
        </button>
        <button
          className="create-bill__button create-bill__button--delete"
          onClick={() => onDeleteRow(rowIndex)}
        >
          Del
        </button>
      </td>
    </tr>
  );
};

export default ItemRow;
