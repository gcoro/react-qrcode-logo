import { afterEach, describe, expect, it, vi } from 'vitest';
import qrGenerator from 'qrcode-generator';
import { createCanvas, Image } from '@napi-rs/canvas';
import { generateCanvas, generateDataURL, renderQRCodeToCanvas, utf16to8 } from '../lib/renderer';
import { decodeText, scan } from './helpers';

const VALUE = 'https://github.com/gcoro/react-qrcode-logo';

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe('transparent background', () => {
    // a real, loadable logo: a red 60×60 square
    const logoCanvas = createCanvas(60, 60);
    const logoCtx = logoCanvas.getContext('2d');
    logoCtx.fillStyle = '#FF0000';
    logoCtx.fillRect(0, 0, 60, 60);
    const LOGO = logoCanvas.toDataURL('image/png');

    // size 300 + quietZone 10: the logo covers 130..190, the padding area starts at 110
    const LOGO_OPTS = { value: VALUE, size: 300, quietZone: 10, logoImage: LOGO, logoWidth: 60, logoPadding: 20 };
    // a strip of the padding area, left of the logo, away from the antialiased edges
    const PADDING_STRIP = { x0: 114, x1: 127, y0: 150, y1: 170 };

    const imageData = (canvas: HTMLCanvasElement) => canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
    const pixel = (img: ImageData, x: number, y: number) => {
        const i = (y * img.width + x) * 4;
        return { r: img.data[i], g: img.data[i + 1], b: img.data[i + 2], a: img.data[i + 3] };
    };
    const stripPixels = (img: ImageData) => {
        const out = [];
        for (let y = PADDING_STRIP.y0; y <= PADDING_STRIP.y1; y++) {
            for (let x = PADDING_STRIP.x0; x <= PADDING_STRIP.x1; x++) out.push(pixel(img, x, y));
        }
        return out;
    };
    /** Draw the QR code over a white background, like a page would show it. */
    const onWhite = (canvas: HTMLCanvasElement) => {
        const out = createCanvas(canvas.width, canvas.height);
        const ctx = out.getContext('2d');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, out.width, out.height);
        ctx.drawImage(canvas as any, 0, 0);
        return out as unknown as HTMLCanvasElement;
    };

    it('leaves the background and the quiet zone transparent', async () => {
        const img = imageData(await generateCanvas({ value: VALUE, size: 300, bgColor: 'transparent' }));
        expect(pixel(img, 0, 0).a).toBe(0);
        expect(pixel(img, 319, 319).a).toBe(0);
    });

    it('is readable once placed over a light background', async () => {
        const canvas = await generateCanvas({ value: VALUE, size: 300, bgColor: 'transparent' });
        expect(decodeText(onWhite(canvas))).toBe(VALUE);
    });

    it.each(['square', 'circle'] as const)('logo padding (%s) clears the modules behind it', async (logoPaddingStyle) => {
        vi.stubGlobal('Image', Image);
        const img = imageData(await generateCanvas({ ...LOGO_OPTS, logoPaddingStyle, bgColor: 'transparent' }));

        expect(pixel(img, 160, 160)).toEqual({ r: 255, g: 0, b: 0, a: 255 }); // the logo was drawn
        expect(stripPixels(img).every((p) => p.a === 0)).toBe(true);
    });

    it('logo padding with a semi-transparent bgColor shows only the bgColor', async () => {
        vi.stubGlobal('Image', Image);
        const img = imageData(await generateCanvas({ ...LOGO_OPTS, bgColor: 'rgba(255, 255, 255, 0.5)' }));

        for (const p of stripPixels(img)) {
            expect(p.a).toBeGreaterThanOrEqual(127);
            expect(p.a).toBeLessThanOrEqual(128);
            expect(Math.min(p.r, p.g, p.b)).toBeGreaterThanOrEqual(250);
        }
    });

    it.each(['square', 'circle'] as const)('logo padding (%s) is exactly logoPadding wide', async (logoPaddingStyle) => {
        vi.stubGlobal('Image', Image);
        const withPadding = imageData(await generateCanvas({ ...LOGO_OPTS, logoPaddingStyle }));
        const withoutPadding = imageData(await generateCanvas({ ...LOGO_OPTS, logoPaddingStyle, logoPadding: 0 }));

        // the padding covers 110..210 (logo 130..190 + 20 per side); allow 1px of antialiasing
        const outside = (x: number, y: number) => {
            const [cx, cy] = [x + 0.5, y + 0.5];
            return logoPaddingStyle === 'square'
                ? cx < 109 || cx > 211 || cy < 109 || cy > 211
                : Math.hypot(cx - 160, cy - 160) > 51;
        };
        let changedOutside = 0;
        for (let y = 0; y < withPadding.height; y++) {
            for (let x = 0; x < withPadding.width; x++) {
                if (!outside(x, y)) continue;
                const a = pixel(withPadding, x, y);
                const b = pixel(withoutPadding, x, y);
                if (a.r !== b.r || a.g !== b.g || a.b !== b.b || a.a !== b.a) changedOutside++;
            }
        }
        expect(changedOutside).toBe(0);
    });

    it.each(['square', 'circle'] as const)('logo padding (%s) with an opaque bgColor still paints it', async (logoPaddingStyle) => {
        vi.stubGlobal('Image', Image);
        const img = imageData(await generateCanvas({ ...LOGO_OPTS, logoPaddingStyle, bgColor: '#00FF00' }));

        expect(stripPixels(img).every((p) => p.r === 0 && p.g === 255 && p.b === 0 && p.a === 255)).toBe(true);
        // the logo is drawn normally over the padding, not blended with it
        expect(pixel(img, 160, 160)).toEqual({ r: 255, g: 0, b: 0, a: 255 });
        // no semi-transparent pixels anywhere, not even on the antialiased edge of the padding
        let transparentPixels = 0;
        for (let i = 3; i < img.data.length; i += 4) if (img.data[i] !== 255) transparentPixels++;
        expect(transparentPixels).toBe(0);
    });
});

describe('QR code stays readable with styling options', () => {
    it.each(['squares', 'dots', 'fluid'] as const)('qrStyle %s', async (qrStyle) => {
        expect(await scan({ value: VALUE, qrStyle, size: 300 })).toBe(VALUE);
    });

    it.each([
        { size: 150, ecLevel: 'H' },
        { size: 151, ecLevel: 'H' },
        { size: 237, ecLevel: 'M' },
        { size: 300, ecLevel: 'L' },
    ] as const)('qrStyle fluid stays inside the cells (size $size, ecLevel $ecLevel)', async (opts) => {
        const pixels = async (qrStyle: 'squares' | 'fluid') => {
            const canvas = await generateCanvas({ value: VALUE, ...opts, qrStyle });
            return canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
        };
        const squares = await pixels('squares');
        const fluid = await pixels('fluid');

        let spilled = 0;
        for (let i = 0; i < squares.length; i += 4) {
            const whiteInSquares = squares[i] === 255 && squares[i + 1] === 255 && squares[i + 2] === 255;
            const whiteInFluid = fluid[i] === 255 && fluid[i + 1] === 255 && fluid[i + 2] === 255;
            if (whiteInSquares && !whiteInFluid) spilled++;
        }
        expect(spilled).toBe(0);
    });

    it('qrStyle fluid is readable at size 150 with ecLevel H', async () => {
        expect(await scan({ value: VALUE, size: 150, ecLevel: 'H', qrStyle: 'fluid' })).toBe(VALUE);
    });

    it('qrStyle fluid rounds the corners facing the cells removed behind the logo', async () => {
        // the logo can't load in tests (no Image), but the cells behind it are removed anyway
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        const qr = qrGenerator(0, 'H');
        qr.addData(utf16to8(VALUE));
        qr.make();
        const length = qr.getModuleCount();
        const cell = 8; // integer cell size: every module is an exact 8×8 px box
        const opts = { value: VALUE, ecLevel: 'H', size: length * cell, quietZone: 0, logoImage: 'logo.png', removeQrCodeBehindLogo: true } as const;

        const render = async (qrStyle: 'squares' | 'fluid') => {
            const canvas = await generateCanvas({ ...opts, qrStyle });
            return canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
        };
        const isWhite = (img: ImageData, x: number, y: number) => img.data[(y * img.width + x) * 4] === 255;
        const squares = await render('squares');
        const fluid = await render('fluid');

        const inside = (r: number, c: number) => r >= 0 && c >= 0 && r < length && c < length;
        const removed = (r: number, c: number) =>
            inside(r, c) && qr.isDark(r, c) && isWhite(squares, c * cell + cell / 2, r * cell + cell / 2);
        const light = (r: number, c: number) => !inside(r, c) || !qr.isDark(r, c) || removed(r, c);

        // [row offset, col offset] of the two neighbours of each corner, and the corner pixel inside the cell
        const corners = [
            { a: [-1, 0], b: [0, -1], px: [0, 0] },
            { a: [-1, 0], b: [0, 1], px: [cell - 1, 0] },
            { a: [1, 0], b: [0, 1], px: [cell - 1, cell - 1] },
            { a: [1, 0], b: [0, -1], px: [0, cell - 1] },
        ];
        let checked = 0;
        for (let r = 0; r < length; r++) {
            for (let c = 0; c < length; c++) {
                if (!qr.isDark(r, c) || removed(r, c)) continue;
                for (const { a, b, px } of corners) {
                    const [ar, ac] = [r + a[0], c + a[1]];
                    const [br, bc] = [r + b[0], c + b[1]];
                    if (light(ar, ac) && light(br, bc) && (removed(ar, ac) || removed(br, bc))) {
                        expect(isWhite(fluid, c * cell + px[0], r * cell + px[1]), `corner of cell ${r},${c}`).toBe(true);
                        checked++;
                    }
                }
            }
        }
        expect(checked).toBeGreaterThan(0);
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
