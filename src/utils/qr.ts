import QRCode from 'qrcode';
import { QrTokenPayload, StudentToken } from '../types';
import { formatPhone } from './storage';

export function buildQrString(token: StudentToken): string {
  const payload: QrTokenPayload = {
    app: 'MAGIC_BUS_GRAD',
    v: 1,
    id: token.id,
    name: token.name.trim(),
    phone: token.phone,
    meal: token.meal,
    ts: token.createdAt,
  };
  return JSON.stringify(payload);
}

export function parseQrString(raw: string): QrTokenPayload | null {
  try {
    const trimmed = raw.trim();
    const parsed = JSON.parse(trimmed) as Partial<QrTokenPayload>;
    if (
      parsed &&
      parsed.app === 'MAGIC_BUS_GRAD' &&
      typeof parsed.name === 'string' &&
      parsed.name.trim().length > 0 &&
      typeof parsed.phone === 'string' &&
      /^\d{10}$/.test(parsed.phone) &&
      (parsed.meal === 'veg' || parsed.meal === 'non-veg')
    ) {
      return {
        app: 'MAGIC_BUS_GRAD',
        v: 1,
        id: typeof parsed.id === 'string' && parsed.id ? parsed.id : `MB-${parsed.phone.slice(-4)}`,
        name: parsed.name.trim(),
        phone: parsed.phone,
        meal: parsed.meal,
        ts: typeof parsed.ts === 'string' ? parsed.ts : new Date().toISOString(),
      };
    }
  } catch {
    return null;
  }
  return null;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Renders a crisp, print-ready & scanner-friendly PNG ticket image
 * containing the Magic Bus heading, student name, phone, meal type, and QR code.
 */
export async function downloadTokenTicketImage(token: StudentToken): Promise<void> {
  const width = 760;
  const height = 1040;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Background
  ctx.fillStyle = '#F5F5F4';
  ctx.fillRect(0, 0, width, height);

  // Outer Ticket Card
  const cardX = 48;
  const cardY = 48;
  const cardW = width - 96;
  const cardH = height - 96;

  ctx.save();
  ctx.shadowColor = 'rgba(24, 24, 27, 0.12)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = '#FFFFFF';
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
  ctx.fill();
  ctx.restore();

  // Clip card shape for header bar
  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
  ctx.clip();

  // Header band
  const grad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + 190);
  grad.addColorStop(0, '#B91C1C');
  grad.addColorStop(0.55, '#D9231A');
  grad.addColorStop(1, '#D97706');
  ctx.fillStyle = grad;
  ctx.fillRect(cardX, cardY, cardW, 185);

  // Yellow bottom accent stripe inside header
  ctx.fillStyle = '#FDCB10';
  ctx.fillRect(cardX, cardY + 180, cardW, 8);

  // Header text
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.font = '800 36px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('Magic Bus Graduation Day', width / 2, cardY + 86);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.font = '600 22px "DM Sans", system-ui, sans-serif';
  ctx.fillText('FOOD TOKEN · SINGLE SERVING', width / 2, cardY + 132);
  ctx.restore();

  // Student Name
  ctx.fillStyle = '#78716C';
  ctx.textAlign = 'center';
  ctx.font = '600 18px "DM Sans", system-ui, sans-serif';
  ctx.fillText('STUDENT NAME', width / 2, cardY + 250);

  ctx.fillStyle = '#18181B';
  ctx.font = '800 40px "Plus Jakarta Sans", system-ui, sans-serif';
  const displayName =
    token.name.length > 26 ? `${token.name.slice(0, 25)}…` : token.name;
  ctx.fillText(displayName, width / 2, cardY + 300);

  // Phone number
  ctx.fillStyle = '#44403C';
  ctx.font = '600 26px "JetBrains Mono", monospace';
  ctx.fillText(formatPhone(token.phone), width / 2, cardY + 346);

  // Meal Choice Banner
  const isVeg = token.meal === 'veg';
  const badgeW = 280;
  const badgeH = 58;
  const badgeX = (width - badgeW) / 2;
  const badgeY = cardY + 382;

  ctx.fillStyle = isVeg ? '#DCFCE7' : '#FEE2E2';
  drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 16);
  ctx.fill();
  ctx.strokeStyle = isVeg ? '#15803D' : '#B91C1C';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = isVeg ? '#14532D' : '#7F1D1D';
  ctx.font = '800 26px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(isVeg ? '●  VEG MEAL' : '▲  NON-VEG MEAL', width / 2, badgeY + 38);

  // Dashed tear line
  ctx.save();
  ctx.strokeStyle = '#D6D3D1';
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.moveTo(cardX + 36, cardY + 480);
  ctx.lineTo(cardX + cardW - 36, cardY + 480);
  ctx.stroke();
  ctx.restore();

  // Left & Right ticket notches
  ctx.fillStyle = '#F5F5F4';
  ctx.beginPath();
  ctx.arc(cardX, cardY + 480, 18, 0, Math.PI * 2);
  ctx.arc(cardX + cardW, cardY + 480, 18, 0, Math.PI * 2);
  ctx.fill();

  // QR Code generated onto a temporary canvas for razor-sharp rendering
  const qrSize = 330;
  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, buildQrString(token), {
    width: qrSize,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#18181B',
      light: '#FFFFFF',
    },
  });

  const qrX = (width - qrSize) / 2;
  const qrY = cardY + 516;
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#E7E5E4';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, qrX - 14, qrY - 14, qrSize + 28, qrSize + 28, 20);
  ctx.fill();
  ctx.stroke();
  ctx.drawImage(qrCanvas, qrX, qrY, qrSize, qrSize);

  // Token ID & footer instructions
  ctx.fillStyle = '#78716C';
  ctx.font = '600 20px "JetBrains Mono", monospace';
  ctx.fillText(`Token ID: ${token.id}`, width / 2, qrY + qrSize + 48);

  ctx.fillStyle = '#57534E';
  ctx.font = '500 20px "DM Sans", system-ui, sans-serif';
  ctx.fillText('Show this QR code at the food counter.', width / 2, cardY + cardH - 34);

  // Trigger download
  const safeName = token.name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  const link = document.createElement('a');
  link.download = `magic-bus-token-${safeName || token.phone}.png`;
  link.href = canvas.toDataURL('image/png');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
