import { useMemo } from 'react';
import { convertToWords } from '../utils/calculations';

export const useBillCalculations = (items, taxRates, hallmarking) => {
  return useMemo(() => {
    console.debug('[useBillCalculations] inputs → items:', items, '| taxRates:', taxRates, '| hallmarking:', hallmarking);
    const totalTaxable = items.reduce((sum, item) => sum + item.amount, 0);

    const cgstAmount = (totalTaxable * taxRates.cgst) / 100;
    const sgstAmount = (totalTaxable * taxRates.sgst) / 100;
    const igstAmount = (totalTaxable * taxRates.igst) / 100;

    const hallmarkingTotal = hallmarking.charges * hallmarking.pieces;
    const hallmarkingCgstAmount = (hallmarkingTotal * hallmarking.cgst) / 100;
    const hallmarkingSgstAmount = (hallmarkingTotal * hallmarking.sgst) / 100;

    const subtotal =
      totalTaxable +
      cgstAmount +
      sgstAmount +
      igstAmount +
      hallmarkingTotal +
      hallmarkingCgstAmount +
      hallmarkingSgstAmount;

    const roundOff = Math.round(subtotal) - subtotal;
    const grandTotal = Math.round(subtotal);

    const result = {
      totalTaxable: totalTaxable.toFixed(2),
      cgstAmount: cgstAmount.toFixed(2),
      sgstAmount: sgstAmount.toFixed(2),
      igstAmount: igstAmount.toFixed(2),
      hallmarkingTotal: hallmarkingTotal.toFixed(2),
      hallmarkingCgstAmount: hallmarkingCgstAmount.toFixed(2),
      hallmarkingSgstAmount: hallmarkingSgstAmount.toFixed(2),
      roundOff: roundOff.toFixed(2),
      grandTotal: grandTotal.toFixed(2),
      grandTotalWords: convertToWords(grandTotal)
    };
    console.debug('[useBillCalculations] result:', result);
    return result;
  }, [items, taxRates, hallmarking]);
};
