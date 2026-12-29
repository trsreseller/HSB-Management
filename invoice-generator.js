// Shared, defensive invoice renderer for Admin and Staff panels.
export async function generateOrderInvoiceJpg(order, branding = {}) {
  if (!order || typeof order !== "object") throw new Error("Order details are not available.");

  const customer = order.customer && typeof order.customer === "object" ? order.customer : {};
  const items = Array.isArray(order.items) ? order.items : [];
  const orderNo = String(order.orderNumber || order.id || "ORDER").trim() || "ORDER";
  const companyName = String(branding.companyName || "HomeStyle BD").trim() || "HomeStyle BD";
  const thankYou = String(branding.thankYouMessage || "Thank you for shopping with HomeStyle BD.").trim();
  const companyPhone = String(branding.phone || "").trim();
  const companyEmail = String(branding.email || "").trim();
  const companyAddress = String(branding.address || "").trim();
  const customerName = String(order.customerName || customer.name || order.name || "Customer");
  const phone = String(order.customerPhone || customer.phone || order.phone || "—");
  const address = String(order.customerAddress || customer.address || order.address || "—");
  const note = String(order.customerNote || customer.note || order.note || "").trim();

  const number = value => {
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
  };
  const money = value => "৳" + number(value).toLocaleString("en-BD", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  const delivery = number(order.deliveryCharge ?? order.shippingCharge ?? order.deliveryFee);
  const itemSubtotal = items.reduce((sum, item) => {
    const qty = Math.max(1, number(item?.quantity || 1));
    const line = item?.subtotal !== undefined && item?.subtotal !== null && item.subtotal !== ""
      ? number(item.subtotal)
      : number(item?.price ?? item?.sellingPrice) * qty;
    return sum + line;
  }, 0);
  const discount = number(order.discount ?? order.discountAmount);
  const calculatedTotal = itemSubtotal + delivery - discount;
  const total = number(order.total ?? order.totalAmount ?? order.grandTotal ?? calculatedTotal);
  const advance = Math.max(0, number(order.advancePayment ?? order.advancePaid ?? order.advanceAmount));
  const due = Math.max(0, number(order.balanceDue ?? (total - advance)));

  const rawDate = order.createdAt;
  let created;
  try {
    created = rawDate?.toDate ? rawDate.toDate()
      : rawDate?.seconds ? new Date(rawDate.seconds * 1000)
      : rawDate ? new Date(rawDate) : new Date();
  } catch (_) { created = new Date(); }
  if (!(created instanceof Date) || Number.isNaN(created.getTime())) created = new Date();
  const dateLabel = created.toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" });

  const loadImage = src => new Promise(resolve => {
    if (typeof src !== "string" || !/^https?:\/\//i.test(src)) return resolve(null);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
  const imageSources = items.map(item => item?.imageUrl || item?.image || item?.productImage || "");
  const [productImages, brandLogo] = await Promise.all([
    Promise.all(imageSources.map(loadImage)),
    loadImage(String(branding.logoUrl || ""))
  ]);

  try { if (document.fonts?.ready) await document.fonts.ready; } catch (_) {}
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser could not prepare the invoice image. Please try another browser.");
  const W = 1200, M = 72, RIGHT = W - M, CONTENT = W - M * 2;
  const FONT = "'Noto Sans Bengali','Noto Sans',Arial,sans-serif";
  const BLACK = "#000000", WHITE = "#ffffff", LINE = "#bdbdbd";
  const text = (value, x, y, size = 21, weight = 500, align = "left") => {
    ctx.fillStyle = BLACK;
    ctx.font = weight + " " + size + "px " + FONT;
    ctx.textAlign = align;
    ctx.textBaseline = "alphabetic";
    ctx.fillText(String(value ?? ""), x, y);
  };
  const rule = (x1, y1, x2, y2, width = 1) => {
    ctx.strokeStyle = LINE; ctx.lineWidth = width;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  };
  const splitLongWord = (word, maxWidth, size, weight) => {
    ctx.font = weight + " " + size + "px " + FONT;
    const parts = []; let part = "";
    for (const char of word) {
      if (part && ctx.measureText(part + char).width > maxWidth) { parts.push(part); part = char; }
      else part += char;
    }
    if (part) parts.push(part);
    return parts.length ? parts : [""];
  };
  const wrap = (value, maxWidth, size = 20, weight = 500) => {
    ctx.font = weight + " " + size + "px " + FONT;
    const words = String(value ?? "—").replace(/\s+/g, " ").trim().split(" ");
    const lines = []; let line = "";
    for (const word of words) {
      const pieces = ctx.measureText(word).width > maxWidth ? splitLongWord(word, maxWidth, size, weight) : [word];
      for (const piece of pieces) {
        const next = line ? line + " " + piece : piece;
        if (line && ctx.measureText(next).width > maxWidth) { lines.push(line); line = piece; }
        else line = next;
      }
    }
    if (line) lines.push(line);
    return lines.length ? lines : ["—"];
  };
  const drawLines = (value, x, y, maxWidth, size = 20, weight = 500, lineGap = 30) => {
    const lines = wrap(value, maxWidth, size, weight);
    lines.forEach((line, index) => text(line, x, y + index * lineGap, size, weight));
    return lines.length;
  };
  const variantText = item => {
    if (item?.variant) return String(item.variant);
    if (item?.selectedVariant) return String(item.selectedVariant);
    if (Array.isArray(item?.variantSelections) && item.variantSelections.length) {
      return item.variantSelections.map(v => [v.groupName || v.name, v.optionValue || v.value].filter(Boolean).join(": ")).join(" / ");
    }
    if (Array.isArray(item?.variants) && item.variants.length) {
      return item.variants.map(v => typeof v === "string" ? v : [v.groupName || v.name, v.optionValue || v.value].filter(Boolean).join(": ")).join(" / ");
    }
    return "—";
  };

  const rows = items.map((item, index) => {
    const qty = Math.max(1, number(item?.quantity || 1));
    const amount = item?.subtotal !== undefined && item?.subtotal !== null && item.subtotal !== ""
      ? number(item.subtotal) : number(item?.price ?? item?.sellingPrice) * qty;
    const name = String(item?.name || item?.productName || "Product");
    const sku = String(item?.sku || item?.productSku || "");
    const variant = variantText(item);
    const nameLines = wrap(name, 395, 22, 700);
    const variantLines = wrap(variant, 205, 19, 500);
    const skuExtra = sku ? 27 : 0;
    const contentHeight = Math.max(nameLines.length * 30 + skuExtra, variantLines.length * 27, 36);
    return { item, index, qty, amount, name, sku, variant, nameLines, variantLines, height: Math.max(142, contentHeight + 48) };
  });

  const headerTop = 56;
  const companyContactValues = [companyPhone, companyEmail, companyAddress].filter(Boolean).slice(0, 3);
  const companyContactLineCount = companyContactValues.reduce((sum, value) => sum + wrap(value, 650, 17, 500).length, 0);
  const brandHeaderHeight = Math.max(188, 48 + Math.min(2, wrap(companyName, 650, 38, 800).length) * 46 + 12 + companyContactLineCount * 23 + 28);
  const customerTop = headerTop + brandHeaderHeight + 30;
  const customerNameLines = wrap(customerName, 510, 28, 800).length;
  const customerPhoneLines = wrap(phone, 510, 20, 500).length;
  const customerAddressLines = wrap(address, 510, 20, 500).length;
  const customerHeight = Math.max(210, 112 + customerNameLines * 36 + customerPhoneLines * 29 + customerAddressLines * 29 + 12);
  const tableTop = customerTop + customerHeight + 24;
  const tableHeaderHeight = 58;
  const tableHeight = rows.reduce((sum, row) => sum + row.height, 0) || 82;
  const totalsTop = tableTop + tableHeaderHeight + tableHeight + 38;
  const totalsRows = 5 + (discount ? 1 : 0);
  const totalsHeight = totalsRows * 43 + 44;
  const noteHeight = note ? Math.max(86, wrap(note, CONTENT, 19, 500).length * 29 + 58) : 0;
  const footerHeight = Math.max(150, wrap(thankYou, CONTENT - 40, 21, 700).length * 31 + 100);
  const H = Math.max(1250, totalsTop + totalsHeight + noteHeight + footerHeight + 100);
  canvas.width = W; canvas.height = H;
  ctx.fillStyle = WHITE; ctx.fillRect(0, 0, W, H);

  // Company header
  if (brandLogo) {
    const maxW = 112, maxH = 112, scale = Math.min(maxW / brandLogo.width, maxH / brandLogo.height);
    const dw = brandLogo.width * scale, dh = brandLogo.height * scale;
    try { ctx.drawImage(brandLogo, M, headerTop + (112 - dh) / 2, dw, dh); } catch (_) {}
  } else {
    text("HS", M + 55, headerTop + 76, 46, 800, "center");
  }
  const brandX = M + 142;
  const brandLines = wrap(companyName, 650, 38, 800);
  brandLines.slice(0, 2).forEach((line, i) => text(line, brandX, headerTop + 48 + i * 46, 38, 800));
  let contactY = headerTop + 48 + brandLines.slice(0, 2).length * 46 + 10;
  companyContactValues.forEach(value => {
    const lineCount = drawLines(value, brandX, contactY, 650, 17, 500, 23);
    contactY += lineCount * 23 + 3;
  });
  text("INVOICE", RIGHT, headerTop + 42, 31, 800, "right");
  text("#" + orderNo, RIGHT, headerTop + 83, 21, 700, "right");
  text("Date: " + dateLabel, RIGHT, headerTop + 120, 18, 500, "right");
  rule(M, headerTop + brandHeaderHeight, RIGHT, headerTop + brandHeaderHeight, 2);

  // Customer information
  let y = customerTop;
  text("BILL TO", M, y + 22, 18, 800);
  let cy = y + 64;
  cy += drawLines(customerName, M, cy, 510, 28, 800, 36) * 36 + 5;
  cy += drawLines(phone, M, cy, 510, 20, 500, 29) * 29 + 5;
  drawLines(address, M, cy, 510, 20, 500, 29);
  const infoX = 690, infoW = RIGHT - infoX;
  rule(infoX, y + 5, RIGHT, y + 5, 1.5);
  text("ORDER INFORMATION", infoX + 18, y + 37, 17, 800);
  text("Order ID", infoX + 18, y + 83, 18, 600);
  text("#" + orderNo, RIGHT - 18, y + 83, 19, 700, "right");
  text("Order date", infoX + 18, y + 126, 18, 600);
  text(dateLabel, RIGHT - 18, y + 126, 19, 700, "right");
  rule(infoX, y + 150, RIGHT, y + 150, 1.5);

  // Product table
  y = tableTop;
  rule(M, y, RIGHT, y, 2);
  text("PRODUCT", M + 16, y + 38, 17, 800);
  text("VARIANT", 650, y + 38, 17, 800);
  text("QTY", 895, y + 38, 17, 800, "center");
  text("AMOUNT", RIGHT - 16, y + 38, 17, 800, "right");
  rule(M, y + tableHeaderHeight, RIGHT, y + tableHeaderHeight, 2);
  y += tableHeaderHeight;
  if (!rows.length) {
    text("No product details available", M + 18, y + 50, 20, 600);
    y += 82;
  } else {
    rows.forEach(row => {
      const rowY = y, imgX = M + 15, imgY = rowY + (row.height - 108) / 2, imgW = 108, imgH = 108;
      ctx.strokeStyle = LINE; ctx.lineWidth = 1; ctx.strokeRect(imgX, imgY, imgW, imgH);
      const img = productImages[row.index];
      if (img) {
        try {
          const scale = Math.min(imgW / img.width, imgH / img.height);
          const dw = img.width * scale, dh = img.height * scale;
          ctx.drawImage(img, imgX + (imgW - dw) / 2, imgY + (imgH - dh) / 2, dw, dh);
        } catch (_) { text("Image unavailable", imgX + 54, imgY + 58, 12, 500, "center"); }
      } else text("No image", imgX + 54, imgY + 58, 14, 500, "center");

      row.nameLines.forEach((line, i) => text(line, M + 145, rowY + 38 + i * 30, 22, 700));
      if (row.sku) text("SKU: " + row.sku, M + 145, rowY + 38 + row.nameLines.length * 30 + 3, 16, 500);
      row.variantLines.forEach((line, i) => text(line, 650, rowY + 40 + i * 27, 18, 500));
      text(row.qty, 895, rowY + row.height / 2 + 7, 21, 700, "center");
      text(money(row.amount), RIGHT - 16, rowY + row.height / 2 + 7, 20, 700, "right");
      y += row.height;
      rule(M, y, RIGHT, y, 1);
    });
  }

  // Totals: all invoice text is black; only thin neutral rules separate sections.
  y = totalsTop;
  const labelX = RIGHT - 360;
  const valueX = RIGHT - 12;
  rule(labelX - 18, y, RIGHT, y, 1.5);
  const totalLine = (label, value, bold = false, prefix = "") => {
    y += 42;
    text(label, labelX, y, bold ? 20 : 19, bold ? 800 : 600);
    text(prefix + money(value), valueX, y, bold ? 21 : 19, bold ? 800 : 600, "right");
  };
  totalLine("Items subtotal", itemSubtotal);
  totalLine("Delivery charge", delivery);
  if (discount) totalLine("Discount", discount, false, "−");
  totalLine("Advance payment received", advance, false);
  totalLine("Remaining due", due, true);
  y += 14; rule(labelX - 18, y, RIGHT, y, 2);
  totalLine("GRAND TOTAL", total, true);

  if (note) {
    y += 65;
    text("ORDER NOTE", M, y, 17, 800);
    y += 38;
    y += drawLines(note, M, y, CONTENT, 19, 500, 29) * 29;
  }
  y += 62;
  rule(M, y, RIGHT, y, 1.5);
  const thankLines = wrap(thankYou, CONTENT - 40, 21, 700);
  thankLines.forEach((line, index) => text(line, W / 2, y + 54 + index * 31, 21, 700, "center"));
  text("This is a computer-generated invoice.", W / 2, y + 91 + thankLines.length * 26, 16, 500, "center");

  let jpg;
  try { jpg = canvas.toDataURL("image/jpeg", 0.95); }
  catch (error) { throw new Error("The invoice image could not be exported. A product image or logo may block image export; please check that its image host allows cross-origin access."); }
  const link = document.createElement("a");
  const safeName = value => String(value || "").replace(/[^a-z0-9_-]/gi, "-").replace(/-+/g, "-").slice(0, 70) || "Invoice";
  link.download = safeName(companyName) + "-Invoice-" + safeName(orderNo) + ".jpg";
  link.href = jpg;
  document.body.appendChild(link);
  link.click();
  link.remove();
}
