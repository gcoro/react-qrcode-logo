import { describe, expect, it } from 'vitest';
import { generateCanvas, generateDataURL, renderQRCodeToCanvas } from '../lib/renderer';
import { decodeText, scan } from './helpers';

const VALUE = 'https://github.com/gcoro/react-qrcode-logo';

describe('QR code stays readable with styling options', () => {
    it.each(['squares', 'dots', 'fluid'] as const)('qrStyle %s', async (qrStyle) => {
        expect(await scan({ value: VALUE, qrStyle, size: 300 })).toBe(VALUE);
    });

    it('rounded eyes (single radius)', async () => {
        expect(await scan({ value: VALUE, eyeRadius: 5, size: 300 })).toBe(VALUE);
    });

    it('rounded eyes (per-eye inner/outer radii)', async () => {
        expect(await scan({
            value: VALUE,
            size: 300,
            eyeRadius: [
                { outer: [10, 10, 0, 10], inner: [0, 10, 10, 10] },
                [10, 10, 10, 0],
                5,
            ],
        })).toBe(VALUE);
    });

    it('custom eye colors', async () => {
        expect(await scan({
            value: VALUE,
            size: 300,
            eyeColor: [{ outer: '#000000', inner: '#333333' }, '#111111', '#222222'],
        })).toBe(VALUE);
    });

    it('custom fg/bg colors', async () => {
        expect(await scan({ value: VALUE, fgColor: '#1a237e', bgColor: '#fffde7', size: 300 })).toBe(VALUE);
    });

    it.each([10, 40])('quietZone %i', async (quietZone) => {
        expect(await scan({ value: VALUE, quietZone, size: 300 })).toBe(VALUE);
    });
});

describe('canvas dimensions', () => {
    it.each([
        { size: 150, quietZone: 10, pixelRatio: 1, expected: 170 },
        { size: 200, quietZone: 0, pixelRatio: 1, expected: 200 },
        { size: 150, quietZone: 10, pixelRatio: 2, expected: 340 },
        { size: 100, quietZone: 25, pixelRatio: 3, expected: 450 },
    ])('size=$size quietZone=$quietZone pixelRatio=$pixelRatio -> $expected px', async (opts) => {
        const { expected, ...renderOpts } = opts;
        const canvas = await generateCanvas({ value: VALUE, ...renderOpts });
        expect(canvas.width).toBe(expected);
        expect(canvas.height).toBe(expected);
    });

    it('generateCanvas defaults to pixelRatio 1, ignoring window.devicePixelRatio', async () => {
        const previous = window.devicePixelRatio;
        (window as any).devicePixelRatio = 3;
        try {
            const canvas = await generateCanvas({ value: VALUE, size: 150, quietZone: 10 });
            expect(canvas.width).toBe(170);
        } finally {
            (window as any).devicePixelRatio = previous;
        }
    });

    it('renderQRCodeToCanvas falls back to window.devicePixelRatio', async () => {
        const previous = window.devicePixelRatio;
        (window as any).devicePixelRatio = 2;
        try {
            const canvas = await renderQRCodeToCanvas(document.createElement('canvas'), {
                value: VALUE, size: 150, quietZone: 10,
            });
            expect(canvas.width).toBe(340);
        } finally {
            (window as any).devicePixelRatio = previous;
        }
    });

    it('accepts numeric props passed as strings', async () => {
        const canvas = await generateCanvas({ value: VALUE, size: '150' as any, quietZone: '10' as any });
        expect(canvas.width).toBe(170);
    });

    it('a high-DPI canvas is still readable', async () => {
        const canvas = await generateCanvas({ value: VALUE, size: 200, pixelRatio: 2 });
        expect(decodeText(canvas)).toBe(VALUE);
    });
});

describe('export helpers', () => {
    it.each([
        ['png', 'data:image/png;base64,'],
        ['jpg', 'data:image/jpeg;base64,'],
        ['webp', 'data:image/webp;base64,'],
    ] as const)('generateDataURL(%s)', async (fileType, prefix) => {
        const url = await generateDataURL({ value: VALUE }, fileType);
        expect(url.startsWith(prefix)).toBe(true);
    });
});
