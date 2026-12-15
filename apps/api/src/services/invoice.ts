import PDFDocument from "pdfkit";

export interface InvoiceOrderInput {
  orderNumber: string;
  createdAt: Date;
  customerName: string;
  customerPhone: string;
  customerEmail?: string | null;
  shippingAddress: {
    fullName?: string;
    line1?: string;
    line2?: string;
    city?: string;
    state?: string;
    pincode?: string;
  };
  subtotal: number;
  gstAmount: number;
  discountAmount: number;
  giftWrapAmount: number;
  promoCode?: string | null;
  totalAmount: number;
  items: Array<{
    name: string;
    sku: string;
    purity: string;
    hallmarkCertNo: string;
    netWeightG: number;
    grossWeightG: number;
    quantity: number;
    metalRateSnapshot: number;
    makingChargeSnapshot: number;
    stoneChargeSnapshot: number;
    gstSnapshot: number;
    lineTotal: number;
  }>;
  awbCode?: string | null;
  courierName?: string | null;
}

function inr(n: number): string {
  return `Rs. ${Math.round(n).toLocaleString("en-IN")}`;
}

function buildMinimalPdfFallback(order: InvoiceOrderInput): Buffer {
  const escPdf = (s: string) =>
    s.replace(/[()\\]/g, "\\$&").replace(/[^\x20-\x7E]/g, " ");
  const lines = [
    `DEVI - HANDCRAFTED IMITATION & FASHION JEWELLERY`,
    `TAX INVOICE (HSN 7117) - INV-${order.orderNumber.replace("#", "")}`,
    `Date: ${order.createdAt.toISOString().slice(0, 10)}`,
    `Customer: ${order.customerName} (${order.customerPhone})`,
    `Ship To: ${[order.shippingAddress.line1, order.shippingAddress.city, order.shippingAddress.state, order.shippingAddress.pincode].filter(Boolean).join(", ")}`,
    `------------------------------------------------------------`,
    ...order.items.map(
      (it) =>
        `${it.name} [${it.sku}] x${it.quantity}  Rs.${Math.round(it.lineTotal)}`
    ),
    `------------------------------------------------------------`,
    `Subtotal: Rs.${Math.round(order.subtotal)}   GST (3%): Rs.${Math.round(order.gstAmount)}`,
    `Grand Total (INR): Rs.${Math.round(order.totalAmount)}`,
  ];
  const textOps = lines
    .map((line, i) => `BT /F1 10 Tf 45 ${760 - i * 16} Td (${escPdf(line)}) Tj ET`)
    .join("\n");
  const objects = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n",
    `4 0 obj << /Length ${Buffer.byteLength(textOps)} >> stream\n${textOps}\nendstream endobj\n`,
    "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf));
    pdf += obj;
  }
  const xrefOffset = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) {
    pdf += `${String(off).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return Buffer.from(pdf, "utf8");
}

export function generateGstInvoicePdf(order: InvoiceOrderInput): Promise<Buffer> {
  return new Promise((resolve) => {
    try {
      const doc = new PDFDocument({ size: "A4", margin: 45 });
      const chunks: Buffer[] = [];

      doc.on("data", (chunk: Buffer) => chunks.push(chunk));
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", () => resolve(buildMinimalPdfFallback(order)));

    const sellerState = "Maharashtra";
    const buyerState = order.shippingAddress.state || "Maharashtra";
    const isIntraState =
      buyerState.trim().toLowerCase() === sellerState.toLowerCase();

    // Header band
    doc
      .rect(0, 0, doc.page.width, 95)
      .fill("#FAF7F0");

    doc
      .fillColor("#8B6D38")
      .font("Times-Bold")
      .fontSize(24)
      .text("DEVI", 45, 28);

    doc
      .fillColor("#6E6356")
      .font("Helvetica")
      .fontSize(9)
      .text("HANDCRAFTED IMITATION & FASHION JEWELLERY  •  NICKEL-FREE", 45, 56);

    doc
      .fillColor("#1F1A14")
      .font("Helvetica-Bold")
      .fontSize(14)
      .text("TAX INVOICE", 400, 30, { align: "right", width: 150 });

    doc
      .font("Helvetica")
      .fontSize(9)
      .fillColor("#6E6356")
      .text(`Invoice No: INV-${order.orderNumber.replace("#", "")}`, 350, 50, {
        align: "right",
        width: 200,
      })
      .text(
        `Date: ${order.createdAt.toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        })}`,
        350,
        64,
        { align: "right", width: 200 }
      );

    // Seller & Buyer blocks
    let y = 115;
    doc
      .fillColor("#1F1A14")
      .font("Helvetica-Bold")
      .fontSize(10)
      .text("Sold By (Atelier):", 45, y)
      .text("Billed & Shipped To:", 315, y);

    y += 16;
    doc
      .font("Helvetica")
      .fontSize(9)
      .fillColor("#3A3127")
      .text("DEVI Imitation Jewellery Atelier Pvt. Ltd.", 45, y)
      .text("Flagship Atelier, Kala Ghoda, Fort, Mumbai - 400001", 45, y + 13)
      .text("State: Maharashtra (Code: 27)  |  GSTIN: 27AABCD1234E1Z5", 45, y + 26)
      .text("HSN Code: 7117 (Imitation Jewellery)", 45, y + 39);

    const addrLine = [
      order.shippingAddress.line1,
      order.shippingAddress.line2,
      `${order.shippingAddress.city || ""}, ${buyerState} - ${order.shippingAddress.pincode || ""}`,
    ]
      .filter(Boolean)
      .join(", ");

    doc
      .text(order.shippingAddress.fullName || order.customerName, 315, y)
      .text(addrLine || "India", 315, y + 13, { width: 235 })
      .text(`Phone: ${order.customerPhone}`, 315, y + 40)
      .text(
        `Order: ${order.orderNumber}${order.awbCode ? `  •  AWB: ${order.awbCode}` : ""}`,
        315,
        y + 53
      );

    y += 78;
    doc
      .moveTo(45, y)
      .lineTo(550, y)
      .strokeColor("#D8CCB4")
      .lineWidth(1)
      .stroke();

    // Table Header
    y += 12;
    doc.rect(45, y, 505, 22).fill("#F4EDE0");
    doc
      .fillColor("#1F1A14")
      .font("Helvetica-Bold")
      .fontSize(8.5)
      .text("ITEM & CRAFT SPECIFICATION", 52, y + 7)
      .text("QTY", 275, y + 7, { width: 25, align: "center" })
      .text("ALLOY + CRAFT", 308, y + 7, { width: 85, align: "right" })
      .text("STONES", 398, y + 7, { width: 55, align: "right" })
      .text("TAXABLE", 458, y + 7, { width: 85, align: "right" });

    y += 28;
    for (const item of order.items) {
      const metalPlusMaking =
        Math.round(item.netWeightG * item.metalRateSnapshot) +
        Math.round(item.makingChargeSnapshot);
      const taxable = item.lineTotal - item.gstSnapshot;

      doc
        .fillColor("#1F1A14")
        .font("Helvetica-Bold")
        .fontSize(9.5)
        .text(item.name, 52, y, { width: 215 });

      doc
        .font("Helvetica")
        .fontSize(8)
        .fillColor("#6E6356")
        .text(
          `SKU: ${item.sku} | Finish: ${item.purity} | Net Wt: ${item.netWeightG}g | Gross: ${item.grossWeightG}g`,
          52,
          y + 13,
          { width: 220 }
        )
        .text(`Quality Seal: ${item.hallmarkCertNo} | HSN: 7117`, 52, y + 24, {
          width: 220,
        });

      doc
        .fillColor("#1F1A14")
        .font("Helvetica")
        .fontSize(9)
        .text(String(item.quantity), 275, y + 4, { width: 25, align: "center" })
        .text(inr(metalPlusMaking), 308, y + 4, { width: 85, align: "right" })
        .text(inr(item.stoneChargeSnapshot), 398, y + 4, {
          width: 55,
          align: "right",
        })
        .text(inr(taxable), 458, y + 4, { width: 85, align: "right" });

      y += 44;
      doc
        .moveTo(45, y)
        .lineTo(550, y)
        .strokeColor("#EDE6D6")
        .lineWidth(0.6)
        .stroke();
      y += 10;
    }

    // Totals block
    y += 10;
    const summaryX = 330;
    const valX = 458;

    const addSummaryRow = (label: string, val: string, bold = false) => {
      doc
        .font(bold ? "Helvetica-Bold" : "Helvetica")
        .fontSize(bold ? 10.5 : 9)
        .fillColor(bold ? "#1F1A14" : "#4B4237")
        .text(label, summaryX, y, { width: 125, align: "left" })
        .text(val, valX, y, { width: 85, align: "right" });
      y += 17;
    };

    addSummaryRow("Taxable Subtotal:", inr(order.subtotal));
    if (order.giftWrapAmount > 0) {
      addSummaryRow("Velvet Gift Box:", inr(order.giftWrapAmount));
    }
    if (order.discountAmount > 0) {
      addSummaryRow(
        `Promo (${order.promoCode || "DISCOUNT"}):`,
        `- ${inr(order.discountAmount)}`
      );
    }

    if (isIntraState) {
      const halfGst = Math.round(order.gstAmount / 2);
      addSummaryRow("CGST (1.5% - HSN 7117):", inr(halfGst));
      addSummaryRow("SGST (1.5% - HSN 7117):", inr(order.gstAmount - halfGst));
    } else {
      addSummaryRow("IGST (3.0% - HSN 7117):", inr(order.gstAmount));
    }

    doc
      .moveTo(summaryX, y)
      .lineTo(545, y)
      .strokeColor("#C5A059")
      .lineWidth(1)
      .stroke();
    y += 8;
    addSummaryRow("Grand Total (INR):", inr(order.totalAmount), true);

    // Compliance Footer
    y += 28;
    doc.rect(45, y, 505, 58).fill("#FAF7F0").stroke("#E6DEC8");
    doc
      .fillColor("#8B6D38")
      .font("Helvetica-Bold")
      .fontSize(9)
      .text("IMITATION JEWELLERY & QUALITY DECLARATION", 57, y + 10);
    doc
      .fillColor("#4B4237")
      .font("Helvetica")
      .fontSize(8)
      .text(
        "All pieces listed above are handcrafted fashion & imitation jewellery (HSN 7117) finished with skin-safe, nickel-free anti-tarnish plating. Computer-generated GST tax invoice.",
        57,
        y + 24,
        { width: 480 }
      );

    doc.end();
    } catch {
      resolve(buildMinimalPdfFallback(order));
    }
  });
}
