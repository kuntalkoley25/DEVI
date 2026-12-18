import PDFDocument from "pdfkit";

export interface ShippingLabelSeller {
  legalName: string;
  dispatchAddress: string;
  phone: string;
  email: string;
  gstin: string;
  hsnCode: string;
}

export interface DispatchOrderItem {
  name: string;
  sku: string;
  size: string;
  quantity: number;
}

export interface DispatchOrderEntry {
  orderNumber: string;
  createdAt: Date;
  status: string;
  totalAmount: number;
  awbCode?: string | null;
  courierName?: string | null;
  customerName: string;
  contactNumber: string;
  addressLine1: string;
  landmark: string;
  cityStatePin: string;
  fullAddress: string;
  items: DispatchOrderItem[];
}

// Universal thermal shipping label dimensions: 4 in x 6 in (101.6 mm x 152.4 mm) = 288 pt x 432 pt
const LABEL_WIDTH_PT = 288;
const LABEL_HEIGHT_PT = 432;
const MARGIN_PT = 10;
const BOX_W = LABEL_WIDTH_PT - MARGIN_PT * 2; // 268pt

function buildMinimalThermalFallbackPdf(
  orders: DispatchOrderEntry[],
  seller: ShippingLabelSeller
): Buffer {
  const escPdf = (s: string) =>
    s.replace(/[()\\]/g, "\\$&").replace(/[^\x20-\x7E]/g, " ");

  const pageIds: number[] = [];
  const objects: string[] = [
    "", // 1: Catalog
    "", // 2: Pages
    "3 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
    "4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj\n",
  ];

  let nextObjId = 5;
  for (const order of orders) {
    const pageObjId = nextObjId++;
    const contentObjId = nextObjId++;
    pageIds.push(pageObjId);

    const lines: Array<{ text: string; bold?: boolean; size?: number }> = [
      { text: `DEVI - ${seller.legalName}`, bold: true, size: 10 },
      { text: `SHIPPING LABEL | ${order.orderNumber} | ${order.createdAt.toISOString().slice(0, 10)}`, bold: true, size: 8 },
      { text: `AWB: ${order.awbCode || order.orderNumber} | ${order.courierName || "Insured Express"}`, size: 7.5 },
      { text: "------------------------------------------------", size: 7.5 },
      { text: "SHIP TO:", bold: true, size: 8 },
      { text: order.customerName, bold: true, size: 10 },
      { text: `Contact: ${order.contactNumber}`, bold: true, size: 8.5 },
      { text: order.addressLine1, size: 8 },
      { text: `Landmark: ${order.landmark || "-"}`, bold: true, size: 8 },
      { text: order.cityStatePin, bold: true, size: 8.5 },
      { text: "------------------------------------------------", size: 7.5 },
      { text: "ITEMS & QTY:", bold: true, size: 8 },
      ...order.items.slice(0, 8).map((it) => ({
        text: `- ${it.name} (${it.size}) x${it.quantity}`,
        size: 7.5,
      })),
      { text: "------------------------------------------------", size: 7.5 },
      { text: `SHIP FROM: ${seller.legalName}`, bold: true, size: 7.5 },
      { text: seller.dispatchAddress, size: 7 },
      { text: `Ph: ${seller.phone} | GSTIN: ${seller.gstin}`, size: 7 },
    ];

    let y = 412;
    const textOps = lines
      .map((ln) => {
        const font = ln.bold ? "/F2" : "/F1";
        const sz = ln.size || 8;
        const op = `BT ${font} ${sz} Tf 14 ${y} Td (${escPdf(ln.text)}) Tj ET`;
        y -= sz + 5;
        return op;
      })
      .join("\n");

    objects.push(
      `${pageObjId} 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 ${LABEL_WIDTH_PT} ${LABEL_HEIGHT_PT}] /Contents ${contentObjId} 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> >> endobj\n`
    );
    objects.push(
      `${contentObjId} 0 obj << /Length ${Buffer.byteLength(textOps)} >> stream\n${textOps}\nendstream endobj\n`
    );
  }

  objects[0] = "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n";
  objects[1] = `2 0 obj << /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >> endobj\n`;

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

function getBarcodeWidths(code: string): number[] {
  const widths: number[] = [2, 1, 2, 1];
  for (let i = 0; i < code.length; i++) {
    const ch = code.charCodeAt(i);
    widths.push(((ch >> 0) & 1) + 1);
    widths.push(((ch >> 1) & 1) + 1);
    widths.push(((ch >> 2) & 1) + 1);
    widths.push(((ch >> 3) & 1) + 1);
  }
  widths.push(2, 1, 1, 2);
  return widths;
}

function drawThermalBarcode(
  doc: PDFKit.PDFDocument,
  code: string,
  x: number,
  y: number,
  maxWidth: number,
  height: number
) {
  const pattern = getBarcodeWidths(code || "DEVI");
  const totalUnits = pattern.reduce((a, b) => a + b, 0);
  const unitW = Math.min(1.6, maxWidth / Math.max(1, totalUnits));
  const drawnWidth = totalUnits * unitW;
  let cursorX = x + Math.max(0, (maxWidth - drawnWidth) / 2);

  for (let i = 0; i < pattern.length; i++) {
    const w = pattern[i] * unitW;
    if (i % 2 === 0) {
      doc.rect(cursorX, y, w, height).fill("#000000");
    }
    cursorX += w;
  }
}

function drawLabelShell(
  doc: PDFKit.PDFDocument,
  order: DispatchOrderEntry,
  seller: ShippingLabelSeller,
  continuationPage?: number
) {
  const left = MARGIN_PT;
  const top = MARGIN_PT;
  const right = left + BOX_W;
  const bottom = LABEL_HEIGHT_PT - MARGIN_PT; // 422

  // Outer crisp black thermal border
  doc.rect(left, top, BOX_W, bottom - top).lineWidth(1.2).stroke("#000000");

  // 1. Top Header Band (y: 10..44)
  doc
    .fillColor("#000000")
    .font("Helvetica-Bold")
    .fontSize(13)
    .text("DEVI", left + 6, top + 5);
  doc
    .font("Helvetica")
    .fontSize(6.2)
    .text("Powered by KK Jewellery Enterprise", left + 6, top + 20);

  const badgeText =
    order.status === "cancelled" ? "CANCELLED" : "PREPAID";
  doc.rect(right - 66, top + 5, 60, 14).fill("#000000");
  doc
    .fillColor("#FFFFFF")
    .font("Helvetica-Bold")
    .fontSize(7.5)
    .text(badgeText, right - 66, top + 8.5, { width: 60, align: "center" });

  const orderDateStr = order.createdAt.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  doc
    .fillColor("#000000")
    .font("Helvetica")
    .fontSize(6.5)
    .text(`Date: ${orderDateStr}`, right - 110, top + 22, {
      width: 104,
      align: "right",
    });

  doc
    .moveTo(left, top + 34)
    .lineTo(right, top + 34)
    .lineWidth(0.9)
    .stroke("#000000");

  // 2. Order + Courier + Thermal Barcode (y: 44..102)
  const trackingCode = order.awbCode || order.orderNumber;
  doc
    .fillColor("#000000")
    .font("Helvetica-Bold")
    .fontSize(8.5)
    .text(
      continuationPage
        ? `${order.orderNumber} (Page ${continuationPage})`
        : order.orderNumber,
      left + 6,
      top + 38,
      { width: 145 }
    );
  doc
    .font("Helvetica-Bold")
    .fontSize(7.5)
    .text(`AWB: ${trackingCode}`, left + 140, top + 39, {
      width: BOX_W - 146,
      align: "right",
    });
  doc
    .font("Helvetica")
    .fontSize(6.8)
    .text(
      `Courier: ${order.courierName || "DEVI Insured Parcel"}  |  HSN: ${seller.hsnCode}`,
      left + 6,
      top + 50,
      { width: BOX_W - 12 }
    );

  drawThermalBarcode(doc, trackingCode, left + 16, top + 61, BOX_W - 32, 18);
  doc
    .fillColor("#000000")
    .font("Helvetica-Bold")
    .fontSize(7)
    .text(`*${trackingCode}*`, left + 6, top + 81, {
      width: BOX_W - 12,
      align: "center",
    });

  doc
    .moveTo(left, top + 92)
    .lineTo(right, top + 92)
    .lineWidth(1)
    .stroke("#000000");

  // Fixed Seller + Fragile Footer at bottom (y: 344..422)
  const sellerTop = bottom - 78; // 344
  doc
    .moveTo(left, sellerTop)
    .lineTo(right, sellerTop)
    .lineWidth(1)
    .stroke("#000000");

  doc
    .fillColor("#000000")
    .font("Helvetica-Bold")
    .fontSize(7)
    .text("SHIP FROM / RETURN TO (SELLER):", left + 6, sellerTop + 5);
  doc
    .font("Helvetica-Bold")
    .fontSize(8)
    .text(seller.legalName, left + 6, sellerTop + 15, { width: BOX_W - 12 });
  doc
    .font("Helvetica")
    .fontSize(6.8)
    .text(seller.dispatchAddress, left + 6, sellerTop + 26, {
      width: BOX_W - 12,
      height: 18,
    });
  doc
    .font("Helvetica-Bold")
    .fontSize(6.8)
    .text(
      `Ph: ${seller.phone}  |  GSTIN: ${seller.gstin}`,
      left + 6,
      sellerTop + 47,
      { width: BOX_W - 12 }
    );

  doc
    .moveTo(left, bottom - 18)
    .lineTo(right, bottom - 18)
    .lineWidth(0.9)
    .stroke("#000000");

  doc
    .fillColor("#000000")
    .font("Helvetica-Bold")
    .fontSize(6.3)
    .text(
      "FRAGILE  •  HANDLE WITH CARE  •  DO NOT ACCEPT IF SEAL BROKEN",
      left + 4,
      bottom - 12,
      { width: BOX_W - 8, align: "center" }
    );

  return {
    bodyTop: top + 96,
    bodyBottom: sellerTop - 4,
  };
}

export function generateOrdersDispatchPdf(
  orders: DispatchOrderEntry[],
  seller: ShippingLabelSeller
): Promise<Buffer> {
  return new Promise((resolve) => {
    try {
      const doc = new PDFDocument({
        size: [LABEL_WIDTH_PT, LABEL_HEIGHT_PT],
        margin: MARGIN_PT,
        autoFirstPage: false,
      });
      const chunks: Buffer[] = [];

      doc.on("data", (chunk: Buffer) => chunks.push(chunk));
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", () =>
        resolve(buildMinimalThermalFallbackPdf(orders, seller))
      );

      const left = MARGIN_PT;
      const right = left + BOX_W;

      for (const order of orders) {
        doc.addPage({
          size: [LABEL_WIDTH_PT, LABEL_HEIGHT_PT],
          margin: MARGIN_PT,
        });
        let { bodyTop: y, bodyBottom } = drawLabelShell(doc, order, seller);

        // 3. SHIP TO (CUSTOMER)
        doc
          .fillColor("#000000")
          .font("Helvetica-Bold")
          .fontSize(7)
          .text("SHIP TO (CUSTOMER):", left + 6, y);
        y += 10;

        doc
          .font("Helvetica-Bold")
          .fontSize(10.5)
          .text(order.customerName, left + 6, y, { width: BOX_W - 12 });
        y += doc.heightOfString(order.customerName, { width: BOX_W - 12 }) + 2;

        doc
          .font("Helvetica-Bold")
          .fontSize(8.8)
          .text(`Contact: ${order.contactNumber}`, left + 6, y, {
            width: BOX_W - 12,
          });
        y += 12;

        doc.font("Helvetica").fontSize(7.8);
        const line1H = doc.heightOfString(order.addressLine1, {
          width: BOX_W - 12,
        });
        doc.text(order.addressLine1, left + 6, y, { width: BOX_W - 12 });
        y += line1H + 2;

        if (order.landmark) {
          doc.font("Helvetica-Bold").fontSize(7.8);
          const lmText = `Landmark: ${order.landmark}`;
          const lmH = doc.heightOfString(lmText, { width: BOX_W - 12 });
          doc.text(lmText, left + 6, y, { width: BOX_W - 12 });
          y += lmH + 2;
        }

        doc
          .font("Helvetica-Bold")
          .fontSize(8.2)
          .text(order.cityStatePin, left + 6, y, { width: BOX_W - 12 });
        y += doc.heightOfString(order.cityStatePin, { width: BOX_W - 12 }) + 5;

        doc
          .moveTo(left, y)
          .lineTo(right, y)
          .lineWidth(0.9)
          .stroke("#000000");
        y += 5;

        // 4. ORDERED ITEMS & QUANTITY TABLE
        const drawItemsHeader = (currY: number) => {
          doc
            .fillColor("#000000")
            .font("Helvetica-Bold")
            .fontSize(7)
            .text("ORDERED ITEM (SIZE / SKU)", left + 6, currY, { width: 210 })
            .text("QTY", right - 44, currY, { width: 38, align: "right" });
          doc
            .moveTo(left + 6, currY + 10)
            .lineTo(right - 6, currY + 10)
            .lineWidth(0.6)
            .stroke("#000000");
          return currY + 13;
        };

        y = drawItemsHeader(y);
        let pageNum = 1;
        const totalUnits = order.items.reduce((sum, it) => sum + it.quantity, 0);

        for (let i = 0; i < order.items.length; i++) {
          const item = order.items[i];
          const label = `${i + 1}. ${item.name} (${item.size}, ${item.sku})`;
          doc.font("Helvetica").fontSize(7.3);
          const itemH = Math.max(
            11,
            doc.heightOfString(label, { width: BOX_W - 56 }) + 2
          );

          if (y + itemH + 14 > bodyBottom) {
            pageNum += 1;
            doc.addPage({
              size: [LABEL_WIDTH_PT, LABEL_HEIGHT_PT],
              margin: MARGIN_PT,
            });
            const shell = drawLabelShell(doc, order, seller, pageNum);
            y = shell.bodyTop;
            bodyBottom = shell.bodyBottom;
            y = drawItemsHeader(y);
          }

          doc
            .fillColor("#000000")
            .font("Helvetica")
            .fontSize(7.3)
            .text(label, left + 6, y, { width: BOX_W - 56 });
          doc
            .font("Helvetica-Bold")
            .fontSize(8.2)
            .text(String(item.quantity), right - 44, y, {
              width: 38,
              align: "right",
            });
          y += itemH;
        }

        // Totals line
        doc
          .moveTo(left + 6, y + 1)
          .lineTo(right - 6, y + 1)
          .lineWidth(0.6)
          .stroke("#000000");
        doc
          .fillColor("#000000")
          .font("Helvetica-Bold")
          .fontSize(7.3)
          .text(
            `Total Qty: ${totalUnits}   |   Value: Rs. ${Math.round(order.totalAmount).toLocaleString("en-IN")}`,
            left + 6,
            y + 4,
            { width: BOX_W - 12 }
          );
      }

      doc.end();
    } catch {
      resolve(buildMinimalThermalFallbackPdf(orders, seller));
    }
  });
}
