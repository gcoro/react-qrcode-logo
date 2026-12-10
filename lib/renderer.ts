import qrGenerator from 'qrcode-generator';
import { mimeFor, triggerDownload } from './utils';

type InnerOuterEyeColor = {
    inner: string;
    outer: string;
}
export type EyeColor = string | InnerOuterEyeColor;

type InnerOuterRadii = {
    inner: number | [number, number, number, number];
    outer: number | [number, number, number, number];
}
export type CornerRadii = number | [number, number, number, number] | InnerOuterRadii;

export interface QRRenderOptions {
    value?: string;
    ecLevel?: 'L' | 'M' | 'Q' | 'H';
    enableCORS?: boolean;
    size?: number;
    quietZone?: number;
    bgColor?: string;
    fgColor?: string;
    logoImage?: string;
    logoWidth?: number;
    logoHeight?: number;
    logoOpacity?: number;
    logoOnLoad?: (e: Event) => void;
    removeQrCodeBehindLogo?: boolean;
    logoPadding?: number;
    logoPaddingStyle?: 'square' | 'circle';
    logoPaddingRadius?: number | DOMPointInit | (number | DOMPointInit)[];
    eyeRadius?: CornerRadii | [CornerRadii, CornerRadii, CornerRadii];
    eyeColor?: EyeColor | [EyeColor, EyeColor, EyeColor];
    qrStyle?: 'squares' | 'dots' | 'fluid';
    pixelRatio?: number;
}

export type FileType = 'png' | 'jpg' | 'webp';

interface ModulePosition {
    row: number;
    col: number;
}

interface CellBox {
    left: number;
    top: number;
    right: number;
    bottom: number;
}

/**
 * Encode a string as UTF-8 and return it as a "byte string" (one char per byte), which is what qrcode-generator expects in byte mode.
 * Hand-written (no TextEncoder) so it works in any environment; the output is the same as TextEncoder's:
 * surrogate pairs (emoji, chars above U+FFFF) become one 4-byte sequence, U+0000 is a single 0x00 byte,
 * and lone surrogates are replaced with U+FFFD.
 * @internal exported only for tests, not part of the public API
 */
export function utf16to8(str: string): string {
    let out = '';
    for (let i = 0; i < str.length; i++) {
        let c = str.charCodeAt(i);
        // combine a surrogate pair into a single code point
        if (c >= 0xD800 && c <= 0xDBFF && i + 1 < str.length) {
            const next = str.charCodeAt(i + 1);
            if (next >= 0xDC00 && next <= 0xDFFF) {
                c = 0x10000 + ((c - 0xD800) << 10) + (next - 0xDC00);
                i++;
            }
        }
        // lone surrogates are not valid code points
        if (c >= 0xD800 && c <= 0xDFFF) c = 0xFFFD;

        if (c < 0x80) {
            out += String.fromCharCode(c);
        } else if (c < 0x800) {
            out += String.fromCharCode(0xC0 | (c >> 6), 0x80 | (c & 0x3F));
        } else if (c < 0x10000) {
            out += String.fromCharCode(0xE0 | (c >> 12), 0x80 | ((c >> 6) & 0x3F), 0x80 | (c & 0x3F));
        } else {
            out += String.fromCharCode(0xF0 | (c >> 18), 0x80 | ((c >> 12) & 0x3F), 0x80 | ((c >> 6) & 0x3F), 0x80 | (c & 0x3F));
        }
    }
    return out;
}

/**
 * Add a rectangle with rounded corners to the current path, as a closed subpath.
 * Radii order: top-left, top-right, bottom-right, bottom-left. Each one is kept between 0 and half the shorter side.
 */
function addRoundedRect(
    ctx: CanvasRenderingContext2D,
    left: number,
    top: number,
    right: number,
    bottom: number,
    radii: number[]) {

    const maxRadius = Math.min(right - left, bottom - top) / 2;
    const [tl, tr, br, bl] = radii.map((r) => Math.max(0, Math.min(r || 0, maxRadius)));

    ctx.moveTo(left + tl, top);
    ctx.lineTo(right - tr, top);
    if (tr) ctx.arc(right - tr, top + tr, tr, -Math.PI / 2, 0);
    ctx.lineTo(right, bottom - br);
    if (br) ctx.arc(right - br, bottom - br, br, 0, Math.PI / 2);
    ctx.lineTo(left + bl, bottom);
    if (bl) ctx.arc(left + bl, bottom - bl, bl, Math.PI / 2, Math.PI);
    ctx.lineTo(left, top + tl);
    if (tl) ctx.arc(left + tl, top + tl, tl, Math.PI, 1.5 * Math.PI);
    ctx.closePath();
}

/**
 * Fill a single 'fluid' module: its cell, with corners either square or rounded with radius min(w, h) / 2.
 * Corners order: top-left, top-right, bottom-right, bottom-left.
 */
function fillFluidModule(
    ctx: CanvasRenderingContext2D,
    cell: CellBox,
    rounded: [boolean, boolean, boolean, boolean]) {

    const r = Math.min(cell.right - cell.left, cell.bottom - cell.top) / 2;
    ctx.beginPath();
    addRoundedRect(ctx, cell.left, cell.top, cell.right, cell.bottom, rounded.map((isRounded) => (isRounded ? r : 0)));
    ctx.fill();
}

/**
 * Draw a single positional pattern eye: a ring 7 modules wide and 1 module thick, with a 3×3 modules pupil.
 * Every edge lies on the edges of the cells, so the eye is aligned with the other modules.
 */
function drawPositioningPattern(
    ctx: CanvasRenderingContext2D,
    cellEdge: (i: number) => number,
    cellSize: number,
    row: number,
    col: number,
    color: EyeColor,
    radii: CornerRadii = [0, 0, 0, 0]) {

    const toCorners = (r: number | [number, number, number, number]) => (Array.isArray(r) ? r : [r, r, r, r]);

    let radiiOuter: number[];
    let radiiInner: number[];
    if (typeof radii !== 'number' && !Array.isArray(radii)) {
        radiiOuter = toCorners(radii.outer || 0);
        radiiInner = toCorners(radii.inner || 0);
    } else {
        radiiOuter = toCorners(radii);
        radiiInner = radiiOuter;
    }

    let colorOuter;
    let colorInner;
    if (typeof color !== 'string') {
        colorOuter = color.outer;
        colorInner = color.inner;
    } else {
        colorOuter = color;
        colorInner = color;
    }

    const half = cellSize / 2;
    const clamp = (r: number, max: number) => Math.max(0, Math.min(r || 0, max));
    const outer = radiiOuter.map((r) => clamp(r, 3 * cellSize));
    const inner = radiiInner.map((r) => clamp(r, cellSize));

    // Outer box
    ctx.fillStyle = colorOuter;
    ctx.beginPath();
    addRoundedRect(ctx, cellEdge(col), cellEdge(row), cellEdge(col + 7), cellEdge(row + 7),
        outer.map((r) => (r > 0 ? r + half : 0)));
    addRoundedRect(ctx, cellEdge(col + 1), cellEdge(row + 1), cellEdge(col + 6), cellEdge(row + 6),
        outer.map((r) => Math.max(0, r - half)));
    ctx.fill('evenodd');

    // Inner box
    ctx.fillStyle = colorInner;
    ctx.beginPath();
    addRoundedRect(ctx, cellEdge(col + 2), cellEdge(row + 2), cellEdge(col + 5), cellEdge(row + 5),
        inner.map((r) => (r > 0 ? r + half : 0)));
    ctx.fill();
};

/**
 * Is this dot inside a positional pattern zone.
 */
function isInPositioninZone(row: number, col: number, zones: ModulePosition[]) {
    return zones.some((zone) => (
        row >= zone.row && row <= zone.row + 7 &&
        col >= zone.col && col <= zone.col + 7
    ));
}

/**
 * Checks whether the coordinate is behind the logo and needs to be removed. true if the coordinate is behind the logo and needs to be removed.
 */
function removeCoordinateBehindLogo(
    removeQrCodeBehindLogo: boolean,
    cell: CellBox,
    logoBox: CellBox,
    paddingBox: CellBox,
    logoImage?: string,
    logoPaddingStyle: 'square' | 'circle' = 'square'
): boolean {
    if (!removeQrCodeBehindLogo || !logoImage) {
        return false;
    }

    const overlaps = (box: CellBox) =>
        cell.left < box.right && cell.right > box.left && cell.top < box.bottom && cell.bottom > box.top;

    if (logoPaddingStyle === 'circle') {
        if (overlaps(logoBox)) {
            return true;
        }

        // the ellipse inscribed in the padding box
        const centerX = (paddingBox.left + paddingBox.right) / 2;
        const centerY = (paddingBox.top + paddingBox.bottom) / 2;
        const radiusX = (paddingBox.right - paddingBox.left) / 2;
        const radiusY = (paddingBox.bottom - paddingBox.top) / 2;

        const closestX = Math.max(cell.left, Math.min(centerX, cell.right));
        const closestY = Math.max(cell.top, Math.min(centerY, cell.bottom));
        const nx = (closestX - centerX) / radiusX;
        const ny = (closestY - centerY) / radiusY;

        return (nx * nx) + (ny * ny) < 1;
    }

    return overlaps(paddingBox);
}

/**
 *  Load an HTMLImageElement as a Promise so we can await it
 */
function loadImage(src: string, enableCORS: boolean): Promise<{ image: HTMLImageElement; event: Event }> {
    return new Promise((resolve, reject) => {
        const image = new Image();
        if (enableCORS) {
            image.crossOrigin = 'Anonymous';
        }
        image.onload = (event) => resolve({ image, event });
        image.onerror = () => reject(new Error(`Failed to load logo image: ${src}`));
        image.src = src;
    });
}

export const DEFAULT_PROPS = {
    value: 'https://reactjs.org/',
    ecLevel: 'M' as const,
    enableCORS: false,
    size: 150,
    quietZone: 10,
    bgColor: '#FFFFFF',
    fgColor: '#000000',
    logoOpacity: 1,
    qrStyle: 'squares' as const,
    eyeRadius: [0, 0, 0] as CornerRadii | [CornerRadii, CornerRadii, CornerRadii],
    logoPaddingStyle: 'square' as const,
    logoPaddingRadius: 0 as number | DOMPointInit | (number | DOMPointInit)[],
    removeQrCodeBehindLogo: false,
};

/**
 *  Render a QR code into a canvas.

 *  - If `canvas` is provided, draws into it. Otherwise creates a new offscreen canvas.
 *  - Resolves AFTER the logo (if any) has been loaded and drawn, so the returned canvas is always in its final state.
 *
 *   Browser-only: uses `document`, `Image`, and `window.devicePixelRatio`.
 */
export async function renderQRCodeToCanvas(
    canvas: HTMLCanvasElement,
    opts: QRRenderOptions): Promise<HTMLCanvasElement> {
    if (typeof document === 'undefined') {
        throw new Error('renderQRCodeToCanvas must be called in a browser environment');
    }

    const props = { ...DEFAULT_PROPS, ...opts };

    const ctx = canvas.getContext('2d');
    if (!ctx) {
        throw new Error('Canvas 2D context not available');
    }

    // just make sure that these params are passed as numbers
    const size = +props.size;
    const quietZone = +props.quietZone;
    const logoWidth = props.logoWidth ? +props.logoWidth : 0;
    const logoHeight = props.logoHeight ? +props.logoHeight : 0;
    const logoPadding = props.logoPadding ? +props.logoPadding : 0;

    const qrCode = qrGenerator(0, props.ecLevel);
    qrCode.addData(utf16to8(props.value));
    qrCode.make();

    const canvasSize = size + (2 * quietZone);
    const length = qrCode.getModuleCount();
    const cellSize = size / length;

    const scale = props.pixelRatio ?? window.devicePixelRatio ?? 1;

    const dWidthLogo = logoWidth || size * 0.2;
    const dHeightLogo = logoHeight || dWidthLogo;
    const dxLogo = (size - dWidthLogo) / 2;
    const dyLogo = (size - dHeightLogo) / 2;

    canvas.height = canvas.width = canvasSize * scale;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);

    ctx.fillStyle = props.bgColor;
    ctx.fillRect(0, 0, canvasSize, canvasSize);

    const offset = quietZone;

    // round to whole pixels of the canvas (pixelRatio included).
    const snap = (v: number) => Math.round(v * scale) / scale;

    // edge of the i-th row (or column) of cells, on whole pixels.
    const cellEdge = (i: number) => snap(offset + i * cellSize);

    // the logo and its padding, on whole pixels like the cells.
    // the logo is rounded to the nearest pixels (halves outwards, so a centered logo stays centered).
    const logoBox: CellBox = {
        left: Math.ceil((offset + dxLogo) * scale - 0.5) / scale,
        top: Math.ceil((offset + dyLogo) * scale - 0.5) / scale,
        right: Math.floor((offset + dxLogo + dWidthLogo) * scale + 0.5) / scale,
        bottom: Math.floor((offset + dyLogo + dHeightLogo) * scale + 0.5) / scale,
    };

    // the padding is rounded outwards from its exact edges (and always covers the logo as drawn).
    const paddingBox: CellBox = logoPadding ? {
        left: Math.min(logoBox.left, Math.floor((offset + dxLogo - logoPadding) * scale + 1e-9) / scale),
        top: Math.min(logoBox.top, Math.floor((offset + dyLogo - logoPadding) * scale + 1e-9) / scale),
        right: Math.max(logoBox.right, Math.ceil((offset + dxLogo + dWidthLogo + logoPadding) * scale - 1e-9) / scale),
        bottom: Math.max(logoBox.bottom, Math.ceil((offset + dyLogo + dHeightLogo + logoPadding) * scale - 1e-9) / scale),
    } : logoBox;

    const cellBox = (row: number, col: number): CellBox => ({
        left: cellEdge(col),
        top: cellEdge(row),
        right: cellEdge(col + 1),
        bottom: cellEdge(row + 1),
    });

    const positioningZones: ModulePosition[] = [
        { row: 0, col: 0 },
        { row: 0, col: length - 7 },
        { row: length - 7, col: 0 },
    ];

    const shouldSkipCell = (row: number, col: number): boolean =>
        isInPositioninZone(row, col, positioningZones) ||
        removeCoordinateBehindLogo(
            props.removeQrCodeBehindLogo,
            cellBox(row, col),
            logoBox, paddingBox,
            props.logoImage, props.logoPaddingStyle
        );

    if (props.qrStyle === 'dots') {
        ctx.fillStyle = props.fgColor;
        const radius = (cellSize / 2) * 0.75;
        for (let row = 0; row < length; row++) {
            for (let col = 0; col < length; col++) {
                if (qrCode.isDark(row, col) && !shouldSkipCell(row, col)) {
                    const cell = cellBox(row, col);
                    ctx.beginPath();
                    ctx.arc((cell.left + cell.right) / 2, (cell.top + cell.bottom) / 2, radius, 0, 2 * Math.PI, false);
                    ctx.closePath();
                    ctx.fill();
                }
            }
        }
    } else if (props.qrStyle === 'fluid') {
        ctx.fillStyle = props.fgColor;
        // cells outside the matrix count as light, so border modules can have rounded outer corners;
        // skipped cells (eyes, removed behind the logo) are not drawn, so they count as light too.
        const isLight = (r: number, c: number) =>
            r < 0 || c < 0 || r >= length || c >= length || !qrCode.isDark(r, c) || shouldSkipCell(r, c);
        for (let row = 0; row < length; row++) {
            for (let col = 0; col < length; col++) {
                if (qrCode.isDark(row, col) && !shouldSkipCell(row, col)) {
                    const up = isLight(row - 1, col);
                    const down = isLight(row + 1, col);
                    const left = isLight(row, col - 1);
                    const right = isLight(row, col + 1);
                    fillFluidModule(ctx, cellBox(row, col), [up && left, up && right, down && right, down && left]);
                }
            }
        }
    } else {
        ctx.fillStyle = props.fgColor;
        for (let row = 0; row < length; row++) {
            for (let col = 0; col < length; col++) {
                if (qrCode.isDark(row, col) && !shouldSkipCell(row, col)) {
                    const cell = cellBox(row, col);
                    ctx.fillRect(cell.left, cell.top, cell.right - cell.left, cell.bottom - cell.top);
                }
            }
        }
    }

    // Draw positioning patterns (eyes)
    for (let i = 0; i < 3; i++) {
        const { row, col } = positioningZones[i];

        let radii: CornerRadii | [CornerRadii, CornerRadii, CornerRadii] | undefined = props.eyeRadius;
        let color: EyeColor;

        if (Array.isArray(radii)) {
            radii = radii[i] as CornerRadii;
        }
        if (typeof radii === 'number') {
            radii = [radii, radii, radii, radii];
        }

        if (!opts.eyeColor) {
            color = props.fgColor;
        } else if (Array.isArray(opts.eyeColor)) {
            color = opts.eyeColor[i];
        } else {
            color = opts.eyeColor as EyeColor;
        }

        drawPositioningPattern(ctx, cellEdge, cellSize, row, col, color, radii as CornerRadii);
    }

    if (props.logoImage) {
        try {
            const { image, event } = await loadImage(props.logoImage, props.enableCORS);

            ctx.save();

            if (logoPadding) {
                const dWidthLogoPadding = paddingBox.right - paddingBox.left;
                const dHeightLogoPadding = paddingBox.bottom - paddingBox.top;
                const dxLogoPadding = paddingBox.left;
                const dyLogoPadding = paddingBox.top;

                ctx.beginPath();
                if (props.logoPaddingStyle === 'circle') {
                    const dxCenterLogoPadding = dxLogoPadding + (dWidthLogoPadding / 2);
                    const dyCenterLogoPadding = dyLogoPadding + (dHeightLogoPadding / 2);
                    ctx.ellipse(dxCenterLogoPadding, dyCenterLogoPadding, dWidthLogoPadding / 2, dHeightLogoPadding / 2, 0, 0, 2 * Math.PI);
                } else {
                    ctx.roundRect(dxLogoPadding, dyLogoPadding, dWidthLogoPadding, dHeightLogoPadding, props.logoPaddingRadius);
                }

                // replace what is under the padding with bgColor: painting bgColor over the modules is not enough when bgColor is (semi-)transparent. 
                ctx.globalCompositeOperation = 'destination-out';
                ctx.fillStyle = '#000000';
                ctx.fill();

                ctx.globalCompositeOperation = 'lighter';
                ctx.fillStyle = props.bgColor;
                ctx.fill();
                ctx.globalCompositeOperation = 'source-over';
            }

            ctx.globalAlpha = props.logoOpacity;
            ctx.drawImage(image, logoBox.left, logoBox.top, logoBox.right - logoBox.left, logoBox.bottom - logoBox.top);
            ctx.restore();

            if (opts.logoOnLoad) {
                opts.logoOnLoad(event);
            }
        } catch (err) {
            // do not fail the whole render if the logo can't load
            console.warn('[react-qrcode-logo] QRCode logo loading failed:', err);
        }
    }

    return canvas;
}

// --------------------------
// Public headless API
// --------------------------

/**
 * Build a fully-rendered canvas with the QR code.
 * Defaults to devicePixelRatio = 1 for pixel-perfect export output.
 */
export async function generateCanvas(
    opts: QRRenderOptions
): Promise<HTMLCanvasElement> {
    const canvas = document.createElement('canvas');
    return renderQRCodeToCanvas(canvas, { ...opts, pixelRatio: opts.pixelRatio ?? 1 });
}

/** 
 * Return a data URL for the QR code
 */
export async function generateDataURL(
    opts: QRRenderOptions,
    fileType: FileType = 'png'
): Promise<string> {
    const canvas = await generateCanvas(opts);
    return canvas.toDataURL(mimeFor(fileType), 1.0);
}

/** 
 * Return a Blob for the QR code
 */
export async function generateBlob(
    opts: QRRenderOptions,
    fileType: FileType = 'png'
): Promise<Blob> {
    const canvas = await generateCanvas(opts);
    return new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
            (blob) => (blob ? resolve(blob) : reject(new Error('toBlob returned null'))),
            mimeFor(fileType),
            1.0
        );
    });
}

/** 
 * Generate and downloads QRCode w specified props
 */
export async function downloadQRCode(
    opts: QRRenderOptions,
    fileType: FileType = 'png',
    fileName: string = 'react-qrcode-logo'
): Promise<void> {
    const url = await generateDataURL(opts, fileType);
    triggerDownload(url, fileName);
}

