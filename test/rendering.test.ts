import { createCanvas, Image } from '@napi-rs/canvas';
import qrGenerator from 'qrcode-generator';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { generateCanvas, generateDataURL, renderQRCodeToCanvas, utf16to8 } from '../lib/renderer';
import { decodeText, scan } from './helpers';

const VALUE = 'https://github.com/gcoro/react-qrcode-logo';

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

// A real, loadable logo: a red square (it is stretched to logoWidth × logoHeight).
// Tests that use it must stub the global Image with the @napi-rs/canvas one.
const RED_LOGO = (() => {
    const canvas = createCanvas(60, 60);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FF0000';
    ctx.fillRect(0, 0, 60, 60);
    return canvas.toDataURL('image/png');
})();

const imageData = (canvas: HTMLCanvasElement) => canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
const pixel = (img: ImageData, x: number, y: number) => {
    const i = (y * img.width + x) * 4;
    return { r: img.data[i], g: img.data[i + 1], b: img.data[i + 2], a: img.data[i + 3] };
};

describe('transparent background', () => {
    // size 300 + quietZone 10: the logo covers 130..190, the padding area starts at 110
    const LOGO_OPTS = { value: VALUE, size: 300, quietZone: 10, logoImage: RED_LOGO, logoWidth: 60, logoPadding: 20 };
    // a strip of the padding area, left of the logo, away from the antialiased edges
    const PADDING_STRIP = { x0: 114, x1: 127, y0: 150, y1: 170 };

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

describe('logo and padding edges', () => {
    // size 319 with the default 20% logo width: the logo and the padding have fractional edges
    const OPTS = {
        value: 'rewtesrdtjyhrstrewdefsgzdxnfhcgxgtzrfedwqsdefbgn ', size: 319, qrStyle: 'squares' as const,
        logoImage: RED_LOGO, logoHeight: 20,
    };

    // a thin gray line used to show along the edges: they did not lie on whole pixels,
    // so the antialiasing mixed the logo or the padding with the module behind it
    describe.each([1, 2, 1.5])('pixelRatio %d', (pixelRatio) => {
        it.each([0, 50, 7.3])('logoPadding %d: no pixel mixes logo, padding and modules', async (logoPadding) => {
            vi.stubGlobal('Image', Image);
            const img = imageData(await generateCanvas({ ...OPTS, pixelRatio, logoPadding }));

            const pure = (p: ReturnType<typeof pixel>) =>
                (p.r === 0 && p.g === 0 && p.b === 0) ||
                (p.r === 255 && p.g === 255 && p.b === 255) ||
                (p.r === 255 && p.g === 0 && p.b === 0);
            const mixed: string[] = [];
            for (let y = 0; y < img.height; y++) {
                for (let x = 0; x < img.width; x++) {
                    const p = pixel(img, x, y);
                    if (!pure(p)) mixed.push(`${x},${y}: ${p.r},${p.g},${p.b}`);
                }
            }
            expect(mixed.slice(0, 5)).toEqual([]);
        });

        it.each([0, 50])('logoPadding %d: the logo keeps its size, within 1px', async (logoPadding) => {
            vi.stubGlobal('Image', Image);
            const img = imageData(await generateCanvas({ ...OPTS, pixelRatio, logoPadding }));

            // the red span of the middle row and of the middle column, in canvas pixels
            const middle = Math.floor(img.width / 2);
            const isRed = (x: number, y: number) => {
                const p = pixel(img, x, y);
                return p.r === 255 && p.g === 0 && p.b === 0;
            };
            let width = 0;
            let height = 0;
            for (let i = 0; i < img.width; i++) {
                if (isRed(i, middle)) width++;
                if (isRed(middle, i)) height++;
            }

            expect(Math.abs(width - 319 * 0.2 * pixelRatio)).toBeLessThanOrEqual(1);
            expect(Math.abs(height - 20 * pixelRatio)).toBeLessThanOrEqual(1);
        });

        it.each([0.3, 0.6, 1, 7.3])('logoPadding %d: the padding is logoPadding on every side of the logo, within half a pixel', async (logoPadding) => {
            vi.stubGlobal('Image', Image);
            const img = imageData(await generateCanvas({ ...OPTS, pixelRatio, logoPadding }));
            const isRed = (x: number, y: number) => {
                const p = pixel(img, x, y);
                return p.r === 255 && p.g === 0 && p.b === 0;
            };
            const isWhite = (x: number, y: number) => {
                const p = pixel(img, x, y);
                return p.r === 255 && p.g === 255 && p.b === 255;
            };

            // the logo as drawn, in canvas pixels
            let [left, top, right, bottom] = [img.width, img.height, -1, -1];
            for (let y = 0; y < img.height; y++) {
                for (let x = 0; x < img.width; x++) {
                    if (!isRed(x, y)) continue;
                    left = Math.min(left, x);
                    top = Math.min(top, y);
                    right = Math.max(right, x);
                    bottom = Math.max(bottom, y);
                }
            }

            // the modules are not removed, so where the padding is missing a module touches the logo.
            // The logo is rounded to the nearest pixel and the padding outwards from its exact edges,
            // so on every side the padding is at least logoPadding less half a pixel.
            const band = Math.max(0, Math.ceil(logoPadding * pixelRatio - 0.5));
            const notPadding: string[] = [];
            for (let k = 1; k <= band; k++) {
                for (let y = top; y <= bottom; y++) {
                    if (!isWhite(left - k, y)) notPadding.push(`left ${left - k},${y}`);
                    if (!isWhite(right + k, y)) notPadding.push(`right ${right + k},${y}`);
                }
                for (let x = left; x <= right; x++) {
                    if (!isWhite(x, top - k)) notPadding.push(`top ${x},${top - k}`);
                    if (!isWhite(x, bottom + k)) notPadding.push(`bottom ${x},${bottom + k}`);
                }
            }
            expect(notPadding.slice(0, 5)).toEqual([]);
        });
    });
});

describe('removeQrCodeBehindLogo', () => {
    type Opts = {
        value: string; size: number; quietZone?: number; ecLevel?: 'L' | 'M' | 'Q' | 'H';
        logoWidth: number; logoHeight: number; logoPadding: number; logoPaddingStyle?: 'square' | 'circle';
    };

    /**
     * Render with a red logo (black modules on white) and look at every dark module of the matrix:
     * - removed: nothing of it is drawn (its pixels are covered by the logo or the padding)
     * - cut: it is drawn only in part, so the padding cuts through it
     */
    async function inspectModules(opts: Opts) {
        const qr = qrGenerator(0, opts.ecLevel ?? 'M');
        qr.addData(utf16to8(opts.value));
        qr.make();
        const length = qr.getModuleCount();
        const cellSize = opts.size / length;
        const offset = opts.quietZone ?? 10;

        const img = imageData(await generateCanvas({ ...opts, logoImage: RED_LOGO, removeQrCodeBehindLogo: true }));
        const isBlack = (x: number, y: number) => {
            const p = pixel(img, x, y);
            return p.r < 10 && p.g < 10 && p.b < 10;
        };

        // the eyes are never removed: a padding large enough is painted over them
        const inEye = (row: number, col: number) =>
            (row < 8 && col < 8) || (row < 8 && col >= length - 8) || (row >= length - 8 && col < 8);

        const removed: { row: number; col: number }[] = [];
        const cut: { row: number; col: number }[] = [];
        for (let row = 0; row < length; row++) {
            for (let col = 0; col < length; col++) {
                if (!qr.isDark(row, col) || inEye(row, col)) continue;
                // the inside of the cell, 1px away from its edges (the edge of the padding is antialiased)
                const x0 = Math.round(offset + col * cellSize) + 1;
                const x1 = Math.round(offset + (col + 1) * cellSize) - 2;
                const y0 = Math.round(offset + row * cellSize) + 1;
                const y1 = Math.round(offset + (row + 1) * cellSize) - 2;
                let black = 0;
                let total = 0;
                for (let y = y0; y <= y1; y++) {
                    for (let x = x0; x <= x1; x++) {
                        total++;
                        if (isBlack(x, y)) black++;
                    }
                }
                if (black === 0) removed.push({ row, col });
                else if (black < total) cut.push({ row, col });
            }
        }
        return { removed, cut, cellSize, offset };
    }

    const columns = (cells: { col: number }[]) => [...new Set(cells.map((c) => c.col))].sort((a, b) => a - b);

    // from issue #67: 1px of padding fits in the column the logo already removes
    it('1px of padding does not remove one more column', async () => {
        vi.stubGlobal('Image', Image);
        const opts = { value: 'https://www.example.com/', size: 500, logoWidth: 101, logoHeight: 379, logoPadding: 0 };

        const withoutPadding = await inspectModules(opts);
        const withPadding = await inspectModules({ ...opts, logoPadding: 1 });

        expect(columns(withPadding.removed)).toEqual(columns(withoutPadding.removed));
    });

    // from issue #67: the padding used to cover part of the modules next to it
    it.each(['square', 'circle'] as const)('the padding (%s) does not cut through modules (bug report)', async (logoPaddingStyle) => {
        vi.stubGlobal('Image', Image);
        const { removed, cut } = await inspectModules({
            value: 'https://reactjs.org/', size: 500, quietZone: 20, ecLevel: 'L',
            logoWidth: 99, logoHeight: 101, logoPadding: 20, logoPaddingStyle,
        });

        expect(removed.length).toBeGreaterThan(0);
        expect(cut).toEqual([]);
    });

    // from issue #67's tall logo: the circle used to have the radius of the logo's longest side,
    // removing most of the QR code; the ellipse around a 101px wide logo spans the same columns as the logo
    it('circle padding around a tall logo removes only the columns under it', async () => {
        vi.stubGlobal('Image', Image);
        const opts = { value: 'https://www.example.com/', size: 500, logoWidth: 101, logoHeight: 379, logoPadding: 1 };

        const circle = await inspectModules({ ...opts, logoPaddingStyle: 'circle' });
        const logoOnly = await inspectModules({ ...opts, logoPadding: 0 });

        expect(columns(circle.removed)).toEqual(columns(logoOnly.removed));
        expect(circle.cut).toEqual([]);
    });

    // with no padding the ellipse lies inside the logo, whose corners stick out of it: the modules behind them go too
    it('circle with no padding removes everything behind the logo, like square', async () => {
        vi.stubGlobal('Image', Image);
        const opts = { value: VALUE, size: 300, logoWidth: 80, logoHeight: 60, logoPadding: 0 };

        const circle = await inspectModules({ ...opts, logoPaddingStyle: 'circle' });
        const square = await inspectModules({ ...opts, logoPaddingStyle: 'square' });

        expect(circle.removed).toEqual(square.removed);
        expect(circle.cut).toEqual([]);
    });

    // a logo with fractional edges is drawn on whole pixels: both styles remove the modules behind the logo as drawn
    it.each([
        { size: 319, logoWidth: 319 * 0.2, logoHeight: 20 },
        { size: 237, logoWidth: 50.3, logoHeight: 41.7 },
    ])('circle with no padding removes the same modules as square, with fractional logo edges ($size)', async (sizes) => {
        vi.stubGlobal('Image', Image);
        const opts = { value: VALUE, ...sizes, logoPadding: 0 };

        const circle = await inspectModules({ ...opts, logoPaddingStyle: 'circle' });
        const square = await inspectModules({ ...opts, logoPaddingStyle: 'square' });

        expect(circle.removed).toEqual(square.removed);
        expect(square.cut).toEqual([]);
    });

    describe.each(['square', 'circle'] as const)('logoPaddingStyle %s', (logoPaddingStyle) => {
        // fractional cell sizes (29 modules), and one with whole-pixel cells (29 × 10)
        describe.each([150, 237, 290, 301, 500])('size %i', (size) => {
            // a logo that is not square, so the circle padding is an ellipse; with whole-pixel sizes (whose edges can
            // fall on half pixels) and with fractional sizes
            describe.each([
                { sizes: 'whole-pixel', logoWidth: Math.round(size * 0.23), logoHeight: Math.round(size * 0.17) },
                { sizes: 'fractional', logoWidth: size * 0.23, logoHeight: size * 0.17 },
            ])('$sizes logo size', ({ logoWidth, logoHeight }) => {
                it.each([0.3, 1, 7, 20, 33])('logoPadding %d: removes exactly the modules under the logo and its padding', async (logoPadding) => {
                    vi.stubGlobal('Image', Image);
                    const { removed, cut, cellSize, offset } = await inspectModules({
                        value: VALUE, size, logoWidth, logoHeight, logoPadding, logoPaddingStyle,
                    });

                    // nothing is cut: every module touching the padding area is removed
                    expect(cut).toEqual([]);

                    const [cx, cy] = [size / 2 + offset, size / 2 + offset];
                    // same cell box as the renderer
                    const cellOf = ({ row, col }: { row: number; col: number }) => ({
                        left: Math.round(offset + col * cellSize),
                        top: Math.round(offset + row * cellSize),
                        right: Math.round(offset + (col + 1) * cellSize),
                        bottom: Math.round(offset + (row + 1) * cellSize),
                    });

                    if (logoPaddingStyle === 'square') {
                        // nothing more is removed: every removed module overlaps the exact padding area.
                        // Drawing it on whole pixels must not remove one more module (issue #67).
                        const outside = removed.filter((m) => {
                            const cell = cellOf(m);
                            return !(cell.left < cx + logoWidth / 2 + logoPadding && cell.right > cx - logoWidth / 2 - logoPadding &&
                                cell.top < cy + logoHeight / 2 + logoPadding && cell.bottom > cy - logoHeight / 2 - logoPadding);
                        });
                        expect(outside).toEqual([]);
                        return;
                    }

                    // nothing more is removed: some point of every removed module lies under the logo or the ellipse.
                    // Both are drawn on whole pixels: the logo edges move by up to 0.5px, the ellipse grows by less than 1px.
                    const logoTolerance = 0.5;
                    const paddingTolerance = 1;
                    const underLogoOrPadding = (x: number, y: number) => {
                        const dx = Math.abs(x - cx);
                        const dy = Math.abs(y - cy);
                        const underLogo = dx < logoWidth / 2 + logoTolerance && dy < logoHeight / 2 + logoTolerance;
                        const rx = logoWidth / 2 + logoPadding + paddingTolerance;
                        const ry = logoHeight / 2 + logoPadding + paddingTolerance;
                        return underLogo || (dx / rx) ** 2 + (dy / ry) ** 2 < 1;
                    };
                    const outside = removed.filter((m) => {
                        const cell = cellOf(m);
                        for (let y = cell.top; y <= cell.bottom; y += 0.25) {
                            for (let x = cell.left; x <= cell.right; x += 0.25) {
                                if (underLogoOrPadding(x, y)) return false;
                            }
                        }
                        return true;
                    });
                    expect(outside).toEqual([]);
                });
            });
        });
    });
});

describe('modules cover exactly their cell', () => {
    // fractional cell sizes (29 modules), at several pixel ratios
    describe.each([1, 1.5, 2])('pixelRatio %s', (pixelRatio) => {
        it.each([100, 151, 237, 301])('size %i: every cell has exactly its own color, eyes included', async (size) => {
            const quietZone = 10;
            const qr = qrGenerator(0, 'M');
            qr.addData(utf16to8(VALUE));
            qr.make();
            const length = qr.getModuleCount();
            const cellSize = size / length;

            const img = imageData(await generateCanvas({ value: VALUE, size, quietZone, pixelRatio }));
            // the edges of the cells, in pixels of the canvas
            const edge = (i: number) => Math.round((quietZone + i * cellSize) * pixelRatio);

            const wrongCells: string[] = [];
            for (let row = 0; row < length; row++) {
                for (let col = 0; col < length; col++) {
                    const expected = qr.isDark(row, col) ? 0 : 255;
                    let wrong = 0;
                    for (let y = edge(row); y < edge(row + 1); y++) {
                        for (let x = edge(col); x < edge(col + 1); x++) {
                            const p = pixel(img, x, y);
                            if (p.r !== expected || p.g !== expected || p.b !== expected) wrong++;
                        }
                    }
                    if (wrong) wrongCells.push(`${row},${col}: ${wrong}px`);
                }
            }
            expect(wrongCells).toEqual([]);

            // and the quiet zone is untouched
            let darkInQuietZone = 0;
            for (let y = 0; y < img.height; y++) {
                for (let x = 0; x < img.width; x++) {
                    const inMatrix = x >= edge(0) && x < edge(length) && y >= edge(0) && y < edge(length);
                    if (!inMatrix && pixel(img, x, y).r !== 255) darkInQuietZone++;
                }
            }
            expect(darkInQuietZone).toBe(0);
        });
    });
});

describe('QR code stays readable with styling options', () => {
    it.each(['squares', 'dots', 'fluid'] as const)('qrStyle %s', async (qrStyle) => {
        expect(await scan({ value: VALUE, qrStyle, size: 300 })).toBe(VALUE);
    });

    // small sizes: about 2 to 5 pixels per module. Modules drawn wider than their cell made most of these unreadable.
    describe.each(['squares', 'fluid'] as const)('qrStyle %s', (qrStyle) => {
        it.each([60, 70, 80, 90, 100, 110, 120])('is readable at size %i, any ecLevel', async (size) => {
            for (const ecLevel of ['L', 'M', 'Q', 'H'] as const) {
                expect(await scan({ value: VALUE, size, ecLevel, qrStyle }), `ecLevel ${ecLevel}`).toBe(VALUE);
            }
        });
    });

    // 'squares' covers exactly the cells (see above), so fluid must not paint any pixel that squares leaves white
    it.each([
        { size: 150, ecLevel: 'H', pixelRatio: 1 },
        { size: 151, ecLevel: 'H', pixelRatio: 1 },
        { size: 237, ecLevel: 'M', pixelRatio: 1.5 },
        { size: 300, ecLevel: 'L', pixelRatio: 2 },
    ] as const)('qrStyle fluid stays inside the cells (size $size, ecLevel $ecLevel, pixelRatio $pixelRatio)', async (opts) => {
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
