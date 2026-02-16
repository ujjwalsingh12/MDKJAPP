import React, { forwardRef } from 'react';
import BillHeader from './BillHeader';
import BillInfo from './BillInfo';
import ItemsTable from './ItemsTable';
import BillTotals from './BillTotals';
import BillFooter from './BillFooter';

const BillPreview = forwardRef(({
  storeInfo,
  billHeader,
  items,
  setItems,
  selectedRowIndex,
  setSelectedRowIndex,
  calculations,
  taxRates,
  hallmarking
}, ref) => {
  return (
    <div ref={ref} className="bill-preview">
      <BillHeader storeInfo={storeInfo} />
      
      <BillInfo billHeader={billHeader} />
      
      <ItemsTable
        items={items}
        setItems={setItems}
        selectedRowIndex={selectedRowIndex}
        setSelectedRowIndex={setSelectedRowIndex}
        hallmarking={hallmarking}
      />
      
      <BillTotals
        calculations={calculations}
        taxRates={taxRates}
        hallmarking={hallmarking}
      />
      
      <BillFooter
        calculations={calculations}
        storeInfo={storeInfo}
      />
    </div>
  );
});

BillPreview.displayName = 'BillPreview';

export default BillPreview;
