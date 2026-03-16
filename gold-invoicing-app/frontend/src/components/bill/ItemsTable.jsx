import React from 'react';
import ItemRow from './ItemRow';
import HallmarkingRow from './HallmarkingRow';
import { DEFAULT_ITEM } from '../../constants/storeConfig';
import CompanyGate from '../CompanyGate';
import { useCompany } from '../../CompanyContext';

const ItemsTable = ({ items, setItems, selectedRowIndex, setSelectedRowIndex, hallmarking }) => {
  const { company } = useCompany();
  const showPurity = company.features.showPurity;
  const handleItemChange = (rowIndex, field, value) => {
    const newItems = [...items];
    if (field === 'weight' || field === 'rate') {
      const numValue = parseFloat(value) || 0;
      newItems[rowIndex][field] = numValue;
      newItems[rowIndex].amount = newItems[rowIndex].weight * newItems[rowIndex].rate;
    } else if (field === 'amount') {
      newItems[rowIndex][field] = parseFloat(value) || 0;
    } else {
      newItems[rowIndex][field] = value;
    }
    console.debug(`[ItemsTable] row[${rowIndex}] ${field} changed → item:`, { ...newItems[rowIndex] });
    setItems(newItems);
  };

  const handleEditClick = (rowIndex) => {
    const newItems = [...items];
    newItems[rowIndex].isEditing = !newItems[rowIndex].isEditing;
    setItems(newItems);
  };

  const handleDeleteRow = (rowIndex) => {
    if (items.length > 1) {
      const newItems = items.filter((_, index) => index !== rowIndex);
      setItems(newItems);
    }
  };

  const handleAddRow = () => {
    const newRowIndex = selectedRowIndex !== null ? selectedRowIndex + 1 : items.length;
    const newItems = [...items];
    newItems.splice(newRowIndex, 0, {
      ...DEFAULT_ITEM,
      id: Date.now()
    });
    setItems(newItems);
    setSelectedRowIndex(newRowIndex);
  };

  return (
    <>
      <table className="create-bill__table">
        <thead className="create-bill__table-head">
          <tr className="create-bill__table-row create-bill__table-row--header">
            <th className="create-bill__table-cell create-bill__table-cell--header create-bill__table-cell--center">
              S.No
            </th>
            <th className="create-bill__table-cell create-bill__table-cell--header">
              Description
            </th>
            <CompanyGate only="mdkj">
              <th className="create-bill__table-cell create-bill__table-cell--header create-bill__table-cell--center">
                Purity
              </th>
            </CompanyGate>
            <th className="create-bill__table-cell create-bill__table-cell--header create-bill__table-cell--center">
              HSN/SAC
            </th>
            <th className="create-bill__table-cell create-bill__table-cell--header create-bill__table-cell--center">
              Quantity
            </th>
            <th className="create-bill__table-cell create-bill__table-cell--header create-bill__table-cell--right">
              Rate (₹)
            </th>
            <th className="create-bill__table-cell create-bill__table-cell--header create-bill__table-cell--right">
              Amount (₹)
            </th>
            <th className="create-bill__table-cell create-bill__table-cell--header create-bill__table-cell--center print-hide">
              Actions
            </th>
          </tr>
        </thead>
        <tbody className="create-bill__table-body">
          {items.map((item, rowIndex) => (
            <ItemRow
              key={item.id}
              item={item}
              rowIndex={rowIndex}
              selectedRowIndex={selectedRowIndex}
              setSelectedRowIndex={setSelectedRowIndex}
              onItemChange={handleItemChange}
              onEditClick={handleEditClick}
              onDeleteRow={handleDeleteRow}
              showPurity={showPurity}
            />
          ))}
          {hallmarking.pieces > 0 && (
            <HallmarkingRow
              pieces={hallmarking.pieces}
              charges={hallmarking.charges}
            />
          )}
        </tbody>
      </table>

      <div className="controlStyle print-hide">
        <button
          className="create-bill__button create-bill__button--add print-hide"
          onClick={handleAddRow}
          style={{
            backgroundColor: '#28a745',
            color: 'white',
            fontSize: '16px',
            padding: '12px 24px'
          }}
        >
          Add Item
        </button>
      </div>
    </>
  );
};

export default ItemsTable;
