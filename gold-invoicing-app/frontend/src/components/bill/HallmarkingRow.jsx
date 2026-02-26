import React from 'react';

const HallmarkingRow = ({ pieces, charges }) => {
  if (pieces <= 0) return null;

  return (
    <tr>
      <td className="create-bill__table-cell create-bill__table-cell--center"></td>
      <td className="create-bill__table-cell">Hallmarking Charges</td>
      <td className="create-bill__table-cell create-bill__table-cell--center"></td>
      <td className="create-bill__table-cell create-bill__table-cell--center"></td>
      <td className="create-bill__table-cell create-bill__table-cell--center">
        {pieces} Pieces
      </td>
      <td className="create-bill__table-cell create-bill__table-cell--center">
        {charges.toFixed(2)}
      </td>
      <td className="create-bill__table-cell create-bill__table-cell--center">
        <strong>{(pieces * charges).toFixed(2)}</strong>
      </td>
    </tr>
  );
};

export default HallmarkingRow;
