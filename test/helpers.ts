import jsQR, { QRCode as JsQRResult } from 'jsqr';
import { BinaryBitmap, HybridBinarizer, QRCodeReader, RGBLuminanceSource } from '@zxing/library';
import { generateCanvas, QRRenderOptions } from '../lib/renderer';

function pixels(canvas: HTMLCanvasElement) {
    return canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
}

/**
 * Decode with jsQR. Used for byte-level checks: `binaryData` exposes the exact bytes stored in the QR.
 * Note: jsQR can't read the `dots` style, so use `decodeText` for readability checks.
 */
export function decodeBytes(canvas: HTMLCanvasElement): JsQRResult | null {
    const { data, width, height } = pixels(canvas);
    return jsQR(new Uint8ClampedArray(data), width, height);
}

/** Decode with ZXing (the engine behind many phone scanners). Returns the text, or null if unreadable. */
export function decodeText(canvas: HTMLCanvasElement): string | null {
    const { data, width, height } = pixels(canvas);
    const luminance = new Uint8ClampedArray(width * height);
    for (let i = 0; i < luminance.length; i++) {
        luminance[i] = (data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2]) / 3;
    }
    const bitmap = new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(luminance, width, height)));
    try {
        return new QRCodeReader().decode(bitmap).getText();
    } catch {
        return null;
    }
}

/** Render a QR code and return the text a scanner reads from it. */
export async function scan(opts: QRRenderOptions): Promise<string | null> {
    return decodeText(await generateCanvas(opts));
}

/** Render a QR code and return the raw bytes stored in it, as hex (null if unreadable). */
export async function scanBytesHex(opts: QRRenderOptions): Promise<string | null> {
    const qr = decodeBytes(await generateCanvas(opts));
    return qr ? Buffer.from(qr.binaryData).toString('hex') : null;
}

/** Expected UTF-8 bytes of a string, as hex. */
export function utf8Hex(value: string): string {
    return Buffer.from(value, 'utf8').toString('hex');
}
