import { useEffect, useRef, useCallback } from "react";

export const useTablePrint = ({ tableName }) => {
    const printFrameRef = useRef(null);

    const ensurePrintFrame = useCallback(() => {
        if (printFrameRef.current) return printFrameRef.current;

        const frame = document.createElement("iframe");
        frame.style.position = "fixed";
        frame.style.right = "0";
        frame.style.bottom = "0";
        frame.style.width = "0";
        frame.style.height = "0";
        frame.style.border = "0";
        frame.style.visibility = "hidden";
        document.body.appendChild(frame);

        printFrameRef.current = frame;
        return frame;
    }, []);

    const formatPrintDateTime = useCallback(() => {
        const d = new Date();
        const datePart = d.toLocaleDateString(undefined, {
            day: "2-digit",
            month: "short",
            year: "numeric",
        });
        const timePart = d.toLocaleTimeString(undefined, {
            hour: "2-digit",
            minute: "2-digit",
        });
        return `${datePart}, ${timePart}`;
    }, []);

    const handlePrint = useCallback(() => {
        const tableEl = document.querySelector(".vt-scope .print-table-only");
        if (!tableEl) {
            alert("Table not found to print.");
            return;
        }

        const subtitle = `${String(tableName || "").toUpperCase()}  •  ${formatPrintDateTime()}`;

        const css = `
      @page { size: A4; margin: 1cm; }
      body { font-family: Arial, sans-serif; margin: 0; padding: 0; color: #000; }
      .print-title { text-align: center; font-size: 18px; font-weight: 800; letter-spacing: 1.2px; text-transform: uppercase;
        border-bottom: 2px solid #000; padding-bottom: 6px; margin-bottom: 6px; }
      .print-subtitle { text-align: center; font-size: 11px; font-weight: 700; margin-bottom: 12px; letter-spacing: 0.3px; }
      table { border-collapse: collapse; width: 100%; border: 1px solid #000; }
      th, td { border: 1px solid #000; padding: 6px 8px; font-size: 10px; vertical-align: top; }
      input, select, textarea { border: none; outline: none; background: transparent; padding: 0; margin: 0; font-size: 10px;
        appearance: none; -webkit-appearance: none; }
      * { box-shadow: none !important; background: transparent !important; }
      table { page-break-inside: auto; }
      tr, td, th { page-break-inside: avoid; page-break-after: auto; }
      .print-footer { position: fixed; left: 0; right: 0; bottom: 0; font-size: 10px; text-align: right; padding: 0.2cm 0; }
    `;

        const clone = tableEl.cloneNode(true);
        clone.querySelectorAll("input").forEach((inp) =>
            inp.setAttribute("value", inp.value ?? "")
        );

        const table = clone.querySelector("table");
        if (table) {
            const headerCells = Array.from(table.querySelectorAll("thead th"));
            const removeIdx = headerCells
                .map((th, idx) => ({
                    idx,
                    txt: (th.textContent || "").trim().toLowerCase(),
                }))
                .filter(({ txt }) => txt === "edit" || txt === "cancel")
                .map(({ idx }) => idx)
                .sort((a, b) => b - a);

            removeIdx.forEach((colIndex) => {
                const ths = table.querySelectorAll("thead th");
                if (ths[colIndex]) ths[colIndex].remove();

                table.querySelectorAll("tbody tr").forEach((tr) => {
                    const tds = tr.querySelectorAll("td");
                    if (tds[colIndex]) tds[colIndex].remove();
                });
            });
        }

        const html = `
      <!doctype html>
      <html>
        <head><meta charset="utf-8" /><title>MDKJ JEWELLERS</title><style>${css}</style></head>
        <body>
          <div class="print-title">MDKJ JEWELLERS</div>
          <div class="print-subtitle">${subtitle}</div>
          ${clone.outerHTML}
          <div class="print-footer" id="printFooter"></div>
          <script>
            (function(){ var footer = document.getElementById('printFooter'); if(!footer) return;
              footer.textContent = "Printed from MDKJ System"; })();
          </script>
        </body>
      </html>
    `;

        const frame = ensurePrintFrame();
        const win = frame.contentWindow;
        const doc = win.document;
        doc.open();
        doc.write(html);
        doc.close();
        win.focus();
        setTimeout(() => win.print(), 50);
    }, [ensurePrintFrame, formatPrintDateTime, tableName]);

    useEffect(() => {
        return () => {
            if (printFrameRef.current) {
                try {
                    document.body.removeChild(printFrameRef.current);
                } catch { }
                printFrameRef.current = null;
            }
        };
    }, []);

    return { handlePrint };
};