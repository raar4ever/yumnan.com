"use client";

import { generateQrDataUrl } from "../components/ui/QrCodeImage";
import { getOrgInitial } from "../components/ui/OrgLogo";

export interface BeneficiaryQrCardOptions {
  portalUrl: string;
  ngoName: string;
  licenseNumber?: string | null;
  logoUrl?: string | null;
  address?: string | null;
  workingHours?: string | null;
  contactPhone?: string | null;
  contactEmail?: string | null;
  contactWhatsapp?: string | null;
  filename?: string;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function loadImage(src: string, crossOrigin?: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (crossOrigin) img.crossOrigin = crossOrigin;
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2
): string[] {
  const words = text.trim().split(/\s+/);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) {
        const rest = words.slice(i).join(" ");
        let trimmed = rest;
        while (trimmed.length > 3 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
          trimmed = trimmed.slice(0, -1);
        }
        lines.push(trimmed === rest ? rest : `${trimmed}…`);
        return lines;
      }
    }
  }
  lines.push(current);
  return lines;
}

/**
 * Generates and downloads a 1080x1350 portrait mobile-ready PNG card
 * for Beneficiary Registration with the organization's live branding,
 * logo (or first-letter fallback), QR code, short URL, and contact details.
 */
export async function downloadBeneficiaryQrCardPng(
  options: BeneficiaryQrCardOptions
): Promise<void> {
  const W = 1080;
  const H = 1350;

  if (typeof document !== "undefined" && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // continue with available system font
    }
  }

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const fontFamily = "'Alexandria', 'Segoe UI', Tahoma, sans-serif";
  ctx.direction = "rtl";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // 1. Warm Alabaster Canvas Background
  ctx.fillStyle = "#FAF9F6";
  ctx.fillRect(0, 0, W, H);

  // Outer Elevated Card Frame
  const pad = 42;
  const cardX = pad;
  const cardY = pad;
  const cardW = W - pad * 2;
  const cardH = H - pad * 2;

  ctx.save();
  ctx.shadowColor = "rgba(16, 42, 67, 0.08)";
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 12;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 40);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.restore();

  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 40);
  ctx.strokeStyle = "#E5DEC9";
  ctx.lineWidth = 3;
  ctx.stroke();

  // Clip inner card for header band
  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 40);
  ctx.clip();

  // 2. Top Institutional Navy Header Band
  const headerH = 290;
  const grad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + headerH);
  grad.addColorStop(0, "#0B1F33");
  grad.addColorStop(0.55, "#102A43");
  grad.addColorStop(1, "#1B3A5C");
  ctx.fillStyle = grad;
  ctx.fillRect(cardX, cardY, cardW, headerH);

  // Gold bottom accent strip on header
  ctx.fillStyle = "#C8A45D";
  ctx.fillRect(cardX, cardY + headerH - 6, cardW, 6);
  ctx.restore();

  // 3. Organization Logo (or First-Letter Fallback)
  const logoSize = 116;
  const logoX = (W - logoSize) / 2;
  const logoY = cardY + 34;

  drawRoundedRect(ctx, logoX, logoY, logoSize, logoSize, 24);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.strokeStyle = "#C8A45D";
  ctx.lineWidth = 3;
  ctx.stroke();

  let logoDrawn = false;
  if (options.logoUrl && options.logoUrl.trim()) {
    try {
      const logoImg = await loadImage(options.logoUrl.trim(), "anonymous");
      const innerPad = 10;
      const box = logoSize - innerPad * 2;
      const ratio = Math.min(box / logoImg.naturalWidth, box / logoImg.naturalHeight);
      const drawW = logoImg.naturalWidth * ratio;
      const drawH = logoImg.naturalHeight * ratio;
      const dx = logoX + (logoSize - drawW) / 2;
      const dy = logoY + (logoSize - drawH) / 2;
      ctx.save();
      drawRoundedRect(ctx, logoX + 4, logoY + 4, logoSize - 8, logoSize - 8, 20);
      ctx.clip();
      ctx.drawImage(logoImg, dx, dy, drawW, drawH);
      ctx.restore();
      logoDrawn = true;
    } catch {
      logoDrawn = false;
    }
  }

  if (!logoDrawn) {
    const initial = getOrgInitial(options.ngoName);
    ctx.fillStyle = "#102A43";
    ctx.font = `700 54px ${fontFamily}`;
    ctx.fillText(initial, W / 2, logoY + logoSize / 2 + 2);
  }

  // 4. Organization Name & License
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `700 34px ${fontFamily}`;
  const orgLines = wrapTextLines(ctx, options.ngoName || "الجمعية", cardW - 110, 2);
  if (orgLines.length === 1) {
    ctx.fillText(orgLines[0], W / 2, logoY + logoSize + 44);
  } else {
    ctx.fillText(orgLines[0], W / 2, logoY + logoSize + 32);
    ctx.fillText(orgLines[1], W / 2, logoY + logoSize + 72);
  }

  if (options.licenseNumber && options.licenseNumber.trim()) {
    ctx.fillStyle = "#E5D5B0";
    ctx.font = `600 20px ${fontFamily}`;
    ctx.fillText(
      `ترخيص رقم: ${options.licenseNumber.trim()}`,
      W / 2,
      cardY + headerH - 28
    );
  }

  // 5. Title «تسجيل المستفيدين» + Short Prompt «امسح الرمز وسجّل بياناتك»
  const titleY = cardY + headerH + 66;
  ctx.fillStyle = "#102A43";
  ctx.font = `700 44px ${fontFamily}`;
  ctx.fillText("تسجيل المستفيدين", W / 2, titleY);

  ctx.fillStyle = "#8F6B24";
  ctx.font = `600 27px ${fontFamily}`;
  ctx.fillText("امسح الرمز وسجّل بياناتك", W / 2, titleY + 56);

  // 6. Large Centered QR Code
  const qrFrameSize = 440;
  const qrFrameX = (W - qrFrameSize) / 2;
  const qrFrameY = titleY + 100;

  drawRoundedRect(ctx, qrFrameX, qrFrameY, qrFrameSize, qrFrameSize, 30);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.strokeStyle = "#C8A45D";
  ctx.lineWidth = 4;
  ctx.stroke();

  const qrDataUrl = await generateQrDataUrl(options.portalUrl, 800);
  const qrImg = await loadImage(qrDataUrl);
  const qrInnerPad = 24;
  ctx.drawImage(
    qrImg,
    qrFrameX + qrInnerPad,
    qrFrameY + qrInnerPad,
    qrFrameSize - qrInnerPad * 2,
    qrFrameSize - qrInnerPad * 2
  );

  // 7. Short Portal URL Pill Below QR
  const displayUrl = options.portalUrl.replace(/^https?:\/\//i, "");
  const pillW = Math.min(cardW - 100, 820);
  const pillH = 62;
  const pillX = (W - pillW) / 2;
  const pillY = qrFrameY + qrFrameSize + 34;

  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 18);
  ctx.fillStyle = "#FAF6EC";
  ctx.fill();
  ctx.strokeStyle = "#E5D5B0";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.save();
  ctx.direction = "ltr";
  ctx.fillStyle = "#102A43";
  ctx.font = `700 22px ${fontFamily}`;
  let urlText = displayUrl;
  while (urlText.length > 12 && ctx.measureText(urlText).width > pillW - 44) {
    urlText = `${urlText.slice(0, -2)}…`;
  }
  ctx.fillText(urlText, W / 2, pillY + pillH / 2 + 1);
  ctx.restore();

  // 8. Footer: Contact, Address & Working Hours from Org Settings
  const footerTop = pillY + pillH + 34;
  ctx.beginPath();
  ctx.moveTo(cardX + 70, footerTop);
  ctx.lineTo(cardX + cardW - 70, footerTop);
  ctx.strokeStyle = "#ECE7DC";
  ctx.lineWidth = 2;
  ctx.stroke();

  const metaLines: string[] = [];
  if (options.address && options.address.trim()) {
    metaLines.push(`العنوان: ${options.address.trim()}`);
  }
  if (options.workingHours && options.workingHours.trim()) {
    metaLines.push(`ساعات العمل: ${options.workingHours.trim()}`);
  }
  const contactParts: string[] = [];
  if (options.contactPhone && options.contactPhone.trim()) {
    contactParts.push(`جوال: ${options.contactPhone.trim()}`);
  }
  if (
    options.contactWhatsapp &&
    options.contactWhatsapp.trim() &&
    options.contactWhatsapp.trim() !== options.contactPhone?.trim()
  ) {
    contactParts.push(`واتساب: ${options.contactWhatsapp.trim()}`);
  }
  if (options.contactEmail && options.contactEmail.trim()) {
    contactParts.push(options.contactEmail.trim());
  }
  if (contactParts.length > 0) {
    metaLines.push(contactParts.join("  •  "));
  }

  let curY = footerTop + 44;
  ctx.fillStyle = "#334155";
  ctx.font = `600 21px ${fontFamily}`;

  for (const line of metaLines.slice(0, 3)) {
    const wrapped = wrapTextLines(ctx, line, cardW - 120, 1);
    if (wrapped[0]) {
      ctx.fillText(wrapped[0], W / 2, curY);
      curY += 38;
    }
  }

  // Subtle bottom attribution
  ctx.fillStyle = "#94A3B8";
  ctx.font = `600 18px ${fontFamily}`;
  ctx.fillText("يُمنان — بوابة تسجيل المستفيدين", W / 2, cardY + cardH - 34);

  // Trigger PNG download
  const pngUrl = canvas.toDataURL("image/png");
  const a = document.createElement("a");
  a.href = pngUrl;
  a.download = options.filename || "beneficiary-qr-card.png";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
