"use strict";
var __assign = (this && this.__assign) || function () {
    __assign = Object.assign || function(t) {
        for (var s, i = 1, n = arguments.length; i < n; i++) {
            s = arguments[i];
            for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p))
                t[p] = s[p];
        }
        return t;
    };
    return __assign.apply(this, arguments);
};
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype);
    return g.next = verb(0), g["throw"] = verb(1), g["return"] = verb(2), typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (g && (g = 0, op[0] && (_ = 0)), _) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
var __read = (this && this.__read) || function (o, n) {
    var m = typeof Symbol === "function" && o[Symbol.iterator];
    if (!m) return o;
    var i = m.call(o), r, ar = [], e;
    try {
        while ((n === void 0 || n-- > 0) && !(r = i.next()).done) ar.push(r.value);
    }
    catch (error) { e = { error: error }; }
    finally {
        try {
            if (r && !r.done && (m = i["return"])) m.call(i);
        }
        finally { if (e) throw e.error; }
    }
    return ar;
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_PROPS = void 0;
exports.utf16to8 = utf16to8;
exports.renderQRCodeToCanvas = renderQRCodeToCanvas;
exports.generateCanvas = generateCanvas;
exports.generateDataURL = generateDataURL;
exports.generateBlob = generateBlob;
exports.downloadQRCode = downloadQRCode;
var qrcode_generator_1 = __importDefault(require("qrcode-generator"));
var utils_1 = require("./utils");
/**
 * Encode a string as UTF-8 and return it as a "byte string" (one char per byte), which is what qrcode-generator expects in byte mode.
 * Hand-written (no TextEncoder) so it works in any environment; the output is the same as TextEncoder's:
 * surrogate pairs (emoji, chars above U+FFFF) become one 4-byte sequence, U+0000 is a single 0x00 byte,
 * and lone surrogates are replaced with U+FFFD.
 * @internal exported only for tests, not part of the public API
 */
function utf16to8(str) {
    var out = '';
    for (var i = 0; i < str.length; i++) {
        var c = str.charCodeAt(i);
        // combine a surrogate pair into a single code point
        if (c >= 0xD800 && c <= 0xDBFF && i + 1 < str.length) {
            var next = str.charCodeAt(i + 1);
            if (next >= 0xDC00 && next <= 0xDFFF) {
                c = 0x10000 + ((c - 0xD800) << 10) + (next - 0xDC00);
                i++;
            }
        }
        // lone surrogates are not valid code points
        if (c >= 0xD800 && c <= 0xDFFF)
            c = 0xFFFD;
        if (c < 0x80) {
            out += String.fromCharCode(c);
        }
        else if (c < 0x800) {
            out += String.fromCharCode(0xC0 | (c >> 6), 0x80 | (c & 0x3F));
        }
        else if (c < 0x10000) {
            out += String.fromCharCode(0xE0 | (c >> 12), 0x80 | ((c >> 6) & 0x3F), 0x80 | (c & 0x3F));
        }
        else {
            out += String.fromCharCode(0xF0 | (c >> 18), 0x80 | ((c >> 12) & 0x3F), 0x80 | ((c >> 6) & 0x3F), 0x80 | (c & 0x3F));
        }
    }
    return out;
}
/**
 * Add a rectangle with rounded corners to the current path, as a closed subpath.
 * Radii order: top-left, top-right, bottom-right, bottom-left. Each one is kept between 0 and half the shorter side.
 */
function addRoundedRect(ctx, left, top, right, bottom, radii) {
    var maxRadius = Math.min(right - left, bottom - top) / 2;
    var _a = __read(radii.map(function (r) { return Math.max(0, Math.min(r || 0, maxRadius)); }), 4), tl = _a[0], tr = _a[1], br = _a[2], bl = _a[3];
    ctx.moveTo(left + tl, top);
    ctx.lineTo(right - tr, top);
    if (tr)
        ctx.arc(right - tr, top + tr, tr, -Math.PI / 2, 0);
    ctx.lineTo(right, bottom - br);
    if (br)
        ctx.arc(right - br, bottom - br, br, 0, Math.PI / 2);
    ctx.lineTo(left + bl, bottom);
    if (bl)
        ctx.arc(left + bl, bottom - bl, bl, Math.PI / 2, Math.PI);
    ctx.lineTo(left, top + tl);
    if (tl)
        ctx.arc(left + tl, top + tl, tl, Math.PI, 1.5 * Math.PI);
    ctx.closePath();
}
/**
 * Fill a single 'fluid' module: its cell, with corners either square or rounded with radius min(w, h) / 2.
 * Corners order: top-left, top-right, bottom-right, bottom-left.
 */
function fillFluidModule(ctx, cell, rounded) {
    var r = Math.min(cell.right - cell.left, cell.bottom - cell.top) / 2;
    ctx.beginPath();
    addRoundedRect(ctx, cell.left, cell.top, cell.right, cell.bottom, rounded.map(function (isRounded) { return (isRounded ? r : 0); }));
    ctx.fill();
}
/**
 * Draw a single positional pattern eye: a ring 7 modules wide and 1 module thick, with a 3×3 modules pupil.
 * Every edge lies on the edges of the cells, so the eye is aligned with the other modules.
 */
function drawPositioningPattern(ctx, cellEdge, cellSize, row, col, color, radii) {
    if (radii === void 0) { radii = [0, 0, 0, 0]; }
    var toCorners = function (r) { return (Array.isArray(r) ? r : [r, r, r, r]); };
    var radiiOuter;
    var radiiInner;
    if (typeof radii !== 'number' && !Array.isArray(radii)) {
        radiiOuter = toCorners(radii.outer || 0);
        radiiInner = toCorners(radii.inner || 0);
    }
    else {
        radiiOuter = toCorners(radii);
        radiiInner = radiiOuter;
    }
    var colorOuter;
    var colorInner;
    if (typeof color !== 'string') {
        colorOuter = color.outer;
        colorInner = color.inner;
    }
    else {
        colorOuter = color;
        colorInner = color;
    }
    var half = cellSize / 2;
    var clamp = function (r, max) { return Math.max(0, Math.min(r || 0, max)); };
    var outer = radiiOuter.map(function (r) { return clamp(r, 3 * cellSize); });
    var inner = radiiInner.map(function (r) { return clamp(r, cellSize); });
    // Outer box
    ctx.fillStyle = colorOuter;
    ctx.beginPath();
    addRoundedRect(ctx, cellEdge(col), cellEdge(row), cellEdge(col + 7), cellEdge(row + 7), outer.map(function (r) { return (r > 0 ? r + half : 0); }));
    addRoundedRect(ctx, cellEdge(col + 1), cellEdge(row + 1), cellEdge(col + 6), cellEdge(row + 6), outer.map(function (r) { return Math.max(0, r - half); }));
    ctx.fill('evenodd');
    // Inner box
    ctx.fillStyle = colorInner;
    ctx.beginPath();
    addRoundedRect(ctx, cellEdge(col + 2), cellEdge(row + 2), cellEdge(col + 5), cellEdge(row + 5), inner.map(function (r) { return (r > 0 ? r + half : 0); }));
    ctx.fill();
}
;
/**
 * Is this dot inside a positional pattern zone.
 */
function isInPositioninZone(row, col, zones) {
    return zones.some(function (zone) { return (row >= zone.row && row <= zone.row + 7 &&
        col >= zone.col && col <= zone.col + 7); });
}
/**
 * Checks whether the coordinate is behind the logo and needs to be removed. true if the coordinate is behind the logo and needs to be removed.
 */
function removeCoordinateBehindLogo(removeQrCodeBehindLogo, cell, logoBox, paddingBox, logoImage, logoPaddingStyle) {
    if (logoPaddingStyle === void 0) { logoPaddingStyle = 'square'; }
    if (!removeQrCodeBehindLogo || !logoImage) {
        return false;
    }
    var overlaps = function (box) {
        return cell.left < box.right && cell.right > box.left && cell.top < box.bottom && cell.bottom > box.top;
    };
    if (logoPaddingStyle === 'circle') {
        if (overlaps(logoBox)) {
            return true;
        }
        // the ellipse inscribed in the padding box
        var centerX = (paddingBox.left + paddingBox.right) / 2;
        var centerY = (paddingBox.top + paddingBox.bottom) / 2;
        var radiusX = (paddingBox.right - paddingBox.left) / 2;
        var radiusY = (paddingBox.bottom - paddingBox.top) / 2;
        var closestX = Math.max(cell.left, Math.min(centerX, cell.right));
        var closestY = Math.max(cell.top, Math.min(centerY, cell.bottom));
        var nx = (closestX - centerX) / radiusX;
        var ny = (closestY - centerY) / radiusY;
        return (nx * nx) + (ny * ny) < 1;
    }
    return overlaps(paddingBox);
}
/**
 *  Load an HTMLImageElement as a Promise so we can await it
 */
function loadImage(src, enableCORS) {
    return new Promise(function (resolve, reject) {
        var image = new Image();
        if (enableCORS) {
            image.crossOrigin = 'Anonymous';
        }
        image.onload = function (event) { return resolve({ image: image, event: event }); };
        image.onerror = function () { return reject(new Error("Failed to load logo image: ".concat(src))); };
        image.src = src;
    });
}
exports.DEFAULT_PROPS = {
    value: 'https://reactjs.org/',
    ecLevel: 'M',
    enableCORS: false,
    size: 150,
    quietZone: 10,
    bgColor: '#FFFFFF',
    fgColor: '#000000',
    logoOpacity: 1,
    qrStyle: 'squares',
    eyeRadius: [0, 0, 0],
    logoPaddingStyle: 'square',
    logoPaddingRadius: 0,
    removeQrCodeBehindLogo: false,
};
/**
 *  Render a QR code into a canvas.

 *  - If `canvas` is provided, draws into it. Otherwise creates a new offscreen canvas.
 *  - Resolves AFTER the logo (if any) has been loaded and drawn, so the returned canvas is always in its final state.
 *
 *   Browser-only: uses `document`, `Image`, and `window.devicePixelRatio`.
 */
function renderQRCodeToCanvas(canvas, opts) {
    return __awaiter(this, void 0, void 0, function () {
        var props, ctx, size, quietZone, logoWidth, logoHeight, logoPadding, qrCode, canvasSize, length, cellSize, scale, dWidthLogo, dHeightLogo, dxLogo, dyLogo, offset, snap, cellEdge, logoBox, paddingBox, cellBox, positioningZones, shouldSkipCell, radius, row, col, cell, isLight, row, col, up, down, left, right, row, col, cell, i, _a, row, col, radii, color, _b, image, event_1, dWidthLogoPadding, dHeightLogoPadding, dxLogoPadding, dyLogoPadding, dxCenterLogoPadding, dyCenterLogoPadding, err_1;
        var _c, _d;
        return __generator(this, function (_e) {
            switch (_e.label) {
                case 0:
                    if (typeof document === 'undefined') {
                        throw new Error('renderQRCodeToCanvas must be called in a browser environment');
                    }
                    props = __assign(__assign({}, exports.DEFAULT_PROPS), opts);
                    ctx = canvas.getContext('2d');
                    if (!ctx) {
                        throw new Error('Canvas 2D context not available');
                    }
                    size = +props.size;
                    quietZone = +props.quietZone;
                    logoWidth = props.logoWidth ? +props.logoWidth : 0;
                    logoHeight = props.logoHeight ? +props.logoHeight : 0;
                    logoPadding = props.logoPadding ? +props.logoPadding : 0;
                    qrCode = (0, qrcode_generator_1.default)(0, props.ecLevel);
                    qrCode.addData(utf16to8(props.value));
                    qrCode.make();
                    canvasSize = size + (2 * quietZone);
                    length = qrCode.getModuleCount();
                    cellSize = size / length;
                    scale = (_d = (_c = props.pixelRatio) !== null && _c !== void 0 ? _c : window.devicePixelRatio) !== null && _d !== void 0 ? _d : 1;
                    dWidthLogo = logoWidth || size * 0.2;
                    dHeightLogo = logoHeight || dWidthLogo;
                    dxLogo = (size - dWidthLogo) / 2;
                    dyLogo = (size - dHeightLogo) / 2;
                    canvas.height = canvas.width = canvasSize * scale;
                    ctx.setTransform(scale, 0, 0, scale, 0, 0);
                    ctx.fillStyle = props.bgColor;
                    ctx.fillRect(0, 0, canvasSize, canvasSize);
                    offset = quietZone;
                    snap = function (v) { return Math.round(v * scale) / scale; };
                    cellEdge = function (i) { return snap(offset + i * cellSize); };
                    logoBox = {
                        left: Math.ceil((offset + dxLogo) * scale - 0.5) / scale,
                        top: Math.ceil((offset + dyLogo) * scale - 0.5) / scale,
                        right: Math.floor((offset + dxLogo + dWidthLogo) * scale + 0.5) / scale,
                        bottom: Math.floor((offset + dyLogo + dHeightLogo) * scale + 0.5) / scale,
                    };
                    paddingBox = logoPadding ? {
                        left: Math.min(logoBox.left, Math.floor((offset + dxLogo - logoPadding) * scale + 1e-9) / scale),
                        top: Math.min(logoBox.top, Math.floor((offset + dyLogo - logoPadding) * scale + 1e-9) / scale),
                        right: Math.max(logoBox.right, Math.ceil((offset + dxLogo + dWidthLogo + logoPadding) * scale - 1e-9) / scale),
                        bottom: Math.max(logoBox.bottom, Math.ceil((offset + dyLogo + dHeightLogo + logoPadding) * scale - 1e-9) / scale),
                    } : logoBox;
                    cellBox = function (row, col) { return ({
                        left: cellEdge(col),
                        top: cellEdge(row),
                        right: cellEdge(col + 1),
                        bottom: cellEdge(row + 1),
                    }); };
                    positioningZones = [
                        { row: 0, col: 0 },
                        { row: 0, col: length - 7 },
                        { row: length - 7, col: 0 },
                    ];
                    shouldSkipCell = function (row, col) {
                        return isInPositioninZone(row, col, positioningZones) ||
                            removeCoordinateBehindLogo(props.removeQrCodeBehindLogo, cellBox(row, col), logoBox, paddingBox, props.logoImage, props.logoPaddingStyle);
                    };
                    if (props.qrStyle === 'dots') {
                        ctx.fillStyle = props.fgColor;
                        radius = (cellSize / 2) * 0.75;
                        for (row = 0; row < length; row++) {
                            for (col = 0; col < length; col++) {
                                if (qrCode.isDark(row, col) && !shouldSkipCell(row, col)) {
                                    cell = cellBox(row, col);
                                    ctx.beginPath();
                                    ctx.arc((cell.left + cell.right) / 2, (cell.top + cell.bottom) / 2, radius, 0, 2 * Math.PI, false);
                                    ctx.closePath();
                                    ctx.fill();
                                }
                            }
                        }
                    }
                    else if (props.qrStyle === 'fluid') {
                        ctx.fillStyle = props.fgColor;
                        isLight = function (r, c) {
                            return r < 0 || c < 0 || r >= length || c >= length || !qrCode.isDark(r, c) || shouldSkipCell(r, c);
                        };
                        for (row = 0; row < length; row++) {
                            for (col = 0; col < length; col++) {
                                if (qrCode.isDark(row, col) && !shouldSkipCell(row, col)) {
                                    up = isLight(row - 1, col);
                                    down = isLight(row + 1, col);
                                    left = isLight(row, col - 1);
                                    right = isLight(row, col + 1);
                                    fillFluidModule(ctx, cellBox(row, col), [up && left, up && right, down && right, down && left]);
                                }
                            }
                        }
                    }
                    else {
                        ctx.fillStyle = props.fgColor;
                        for (row = 0; row < length; row++) {
                            for (col = 0; col < length; col++) {
                                if (qrCode.isDark(row, col) && !shouldSkipCell(row, col)) {
                                    cell = cellBox(row, col);
                                    ctx.fillRect(cell.left, cell.top, cell.right - cell.left, cell.bottom - cell.top);
                                }
                            }
                        }
                    }
                    // Draw positioning patterns (eyes)
                    for (i = 0; i < 3; i++) {
                        _a = positioningZones[i], row = _a.row, col = _a.col;
                        radii = props.eyeRadius;
                        color = void 0;
                        if (Array.isArray(radii)) {
                            radii = radii[i];
                        }
                        if (typeof radii === 'number') {
                            radii = [radii, radii, radii, radii];
                        }
                        if (!opts.eyeColor) {
                            color = props.fgColor;
                        }
                        else if (Array.isArray(opts.eyeColor)) {
                            color = opts.eyeColor[i];
                        }
                        else {
                            color = opts.eyeColor;
                        }
                        drawPositioningPattern(ctx, cellEdge, cellSize, row, col, color, radii);
                    }
                    if (!props.logoImage) return [3 /*break*/, 4];
                    _e.label = 1;
                case 1:
                    _e.trys.push([1, 3, , 4]);
                    return [4 /*yield*/, loadImage(props.logoImage, props.enableCORS)];
                case 2:
                    _b = _e.sent(), image = _b.image, event_1 = _b.event;
                    ctx.save();
                    if (logoPadding) {
                        dWidthLogoPadding = paddingBox.right - paddingBox.left;
                        dHeightLogoPadding = paddingBox.bottom - paddingBox.top;
                        dxLogoPadding = paddingBox.left;
                        dyLogoPadding = paddingBox.top;
                        ctx.beginPath();
                        if (props.logoPaddingStyle === 'circle') {
                            dxCenterLogoPadding = dxLogoPadding + (dWidthLogoPadding / 2);
                            dyCenterLogoPadding = dyLogoPadding + (dHeightLogoPadding / 2);
                            ctx.ellipse(dxCenterLogoPadding, dyCenterLogoPadding, dWidthLogoPadding / 2, dHeightLogoPadding / 2, 0, 0, 2 * Math.PI);
                        }
                        else {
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
                        opts.logoOnLoad(event_1);
                    }
                    return [3 /*break*/, 4];
                case 3:
                    err_1 = _e.sent();
                    // do not fail the whole render if the logo can't load
                    console.warn('[react-qrcode-logo] QRCode logo loading failed:', err_1);
                    return [3 /*break*/, 4];
                case 4: return [2 /*return*/, canvas];
            }
        });
    });
}
// --------------------------
// Public headless API
// --------------------------
/**
 * Build a fully-rendered canvas with the QR code.
 * Defaults to devicePixelRatio = 1 for pixel-perfect export output.
 */
function generateCanvas(opts) {
    return __awaiter(this, void 0, void 0, function () {
        var canvas;
        var _a;
        return __generator(this, function (_b) {
            canvas = document.createElement('canvas');
            return [2 /*return*/, renderQRCodeToCanvas(canvas, __assign(__assign({}, opts), { pixelRatio: (_a = opts.pixelRatio) !== null && _a !== void 0 ? _a : 1 }))];
        });
    });
}
/**
 * Return a data URL for the QR code
 */
function generateDataURL(opts_1) {
    return __awaiter(this, arguments, void 0, function (opts, fileType) {
        var canvas;
        if (fileType === void 0) { fileType = 'png'; }
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0: return [4 /*yield*/, generateCanvas(opts)];
                case 1:
                    canvas = _a.sent();
                    return [2 /*return*/, canvas.toDataURL((0, utils_1.mimeFor)(fileType), 1.0)];
            }
        });
    });
}
/**
 * Return a Blob for the QR code
 */
function generateBlob(opts_1) {
    return __awaiter(this, arguments, void 0, function (opts, fileType) {
        var canvas;
        if (fileType === void 0) { fileType = 'png'; }
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0: return [4 /*yield*/, generateCanvas(opts)];
                case 1:
                    canvas = _a.sent();
                    return [2 /*return*/, new Promise(function (resolve, reject) {
                            canvas.toBlob(function (blob) { return (blob ? resolve(blob) : reject(new Error('toBlob returned null'))); }, (0, utils_1.mimeFor)(fileType), 1.0);
                        })];
            }
        });
    });
}
/**
 * Generate and downloads QRCode w specified props
 */
function downloadQRCode(opts_1) {
    return __awaiter(this, arguments, void 0, function (opts, fileType, fileName) {
        var url;
        if (fileType === void 0) { fileType = 'png'; }
        if (fileName === void 0) { fileName = 'react-qrcode-logo'; }
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0: return [4 /*yield*/, generateDataURL(opts, fileType)];
                case 1:
                    url = _a.sent();
                    (0, utils_1.triggerDownload)(url, fileName);
                    return [2 /*return*/];
            }
        });
    });
}
