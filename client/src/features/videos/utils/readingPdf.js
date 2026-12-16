const PAGE_WIDTH_PX = 794; // A4 @ 96dpi

function buildDocument({ displayMode, stanzas, title }) {
  const root = document.createElement("div");
  root.style.cssText = `position:fixed;left:-10000px;top:0;width:${PAGE_WIDTH_PX}px;padding:56px 64px;box-sizing:border-box;background:#fff;color:#1a1a1a;font-family:Inter,-apple-system,system-ui,"Segoe UI",Helvetica,sans-serif;`;

  const heading = document.createElement("h1");
  heading.textContent = title;
  heading.style.cssText = "font-size:28px;line-height:1.2;font-weight:600;letter-spacing:-0.5px;margin:0 0 28px;";
  root.appendChild(heading);

  stanzas.forEach((stanza) => {
    const block = document.createElement("div");
    block.style.cssText = "margin:0 0 22px;page-break-inside:avoid;";
    stanza.forEach((seg) => {
      const lines = [];
      if (displayMode === "vi-only") lines.push([seg.translationText || seg.text, false]);
      else if (displayMode === "bilingual") {
        lines.push([seg.text, false]);
        if (seg.translationText) lines.push([seg.translationText, true]);
      } else lines.push([seg.text, false]);

      lines.forEach(([text, secondary]) => {
        const p = document.createElement("p");
        p.textContent = text;
        p.style.cssText = secondary
          ? "margin:2px 0 8px;font-size:14px;line-height:1.5;color:#787671;"
          : "margin:0;font-size:16px;line-height:1.55;font-weight:500;";
        block.appendChild(p);
      });
    });
    root.appendChild(block);
  });

  return root;
}

export async function exportReadingPdf({ displayMode, filename, stanzas, title }) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import("html2canvas"), import("jspdf")]);

  if (document.fonts?.ready) await document.fonts.ready;

  const root = buildDocument({ displayMode, stanzas, title });
  document.body.appendChild(root);

  try {
    const canvas = await html2canvas(root, { backgroundColor: "#ffffff", scale: 2 });
    const pdf = new jsPDF({ format: "a4", orientation: "portrait", unit: "pt" });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const ratio = pageWidth / canvas.width;
    const sliceHeightPx = Math.floor(pageHeight / ratio);

    for (let y = 0, page = 0; y < canvas.height; y += sliceHeightPx, page += 1) {
      const slice = document.createElement("canvas");
      slice.width = canvas.width;
      slice.height = Math.min(sliceHeightPx, canvas.height - y);
      const ctx = slice.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, slice.width, slice.height);
      ctx.drawImage(canvas, 0, y, canvas.width, slice.height, 0, 0, canvas.width, slice.height);
      if (page > 0) pdf.addPage();
      pdf.addImage(slice.toDataURL("image/jpeg", 0.95), "JPEG", 0, 0, pageWidth, slice.height * ratio);
    }

    const safeName = (filename || title || "reading").replace(/[\\/:*?"<>|]+/g, "").trim().slice(0, 80) || "reading";
    pdf.save(`${safeName}.pdf`);
  } finally {
    root.remove();
  }
}
