# Changelog

## [v4.2.1]

### Fixes

- Align logo and logoPadding edges to whole pixels, like the modules. This fixes a thin gray line sometimes appearing along the straight edges of the logo and of the padding. Curved edges (`logoPaddingStyle: 'circle'`, `logoPaddingRadius`) are still smoothed (antialiased) as before.

## [v4.2.0]

### Features

- Updated `eyeRadius` rendering to use true circular arcs, allowing positional eyes and pupils to become perfectly circular
  **Visual change:** with the same `eyeRadius` values, corners now look slightly rounder than before. To get close to the previous look, use a radius about 15% smaller.

### Fixes

- Fixed UTF-8 encoding for QR code values, including null characters and supplementary Unicode characters such as emoji;
- Fixed `fluid` style modules spilling into neighboring cells, also rounded the corners in outer sides of the QR code and next to the area cleared by `removeQrCodeBehindLogo`;
- Fixed transparent and semi-transparent `bgColor`;
- Fixed `logoPadding` size: the padding area is now exactly `logoPadding` pixels around the logo. It used to be about half a module larger on each side
  **Visual change:** QR codes with `logoPadding` now show a slightly smaller padding area. To get close to the previous look, add about half a module (`size / moduleCount / 2`) to `logoPadding`;
- Fixed `removeQrCodeBehindLogo` removing too many modules with `logoPadding`, with `logoPaddingStyle: 'circle'` and a logo that is not square;
- Fixed modules drawn sometimes wider than their cell.

### Tests

- Added Vitest tests covering UTF-8, Unicode, QR rendering, logo padding, transparency, module geometry, utilities, and bug regressions.

## [v4.1.0]

### Features

- Added new optional prop `pixelRatio` to control the canvas scale factor; defaults to `window.devicePixelRatio` on the React component and to `1` on the standalone functions;
- Added new standalone function `downloadQRCode` to generate and download a QR code without mounting the `<QRCode />` component;
- Added new standalone function `generateCanvas` that returns a fully-rendered `HTMLCanvasElement`, useful for composing the QR code with other canvas content;
- Added new standalone function `generateDataURL` that returns a data URL string, useful for inline `<img src>`, CSS backgrounds, or embedding in HTML emails;
- Added new standalone function `generateBlob` that returns a `Blob`, ideal for uploads where base64 overhead should be avoided;

## [v4.0.0]

### Fixes

- Fixed behavior of `removeQrCodeBehindLogo`, if true it will now excavate the QR code so that the single cells are not cropped by the logo;
- Updated the main QR code library to the latest version;
- Removed deprecated library lodash.isequal and use a custom compare method instead;

### Features

- Added new optional prop `logoPaddingRadius` to specify radius of the area around the logo;

## [v3.0.0]

### Fixes

- Removed use of `ReactDOM.findDOMNode`, which has been deprecated in React 18, and removed in React 19.

### Features

- Added `download` function to save the QRCode as image.
- Added optional `style` prop to pass CSS to the canvas.
- `logoOnLoad` callback now also returns the event details.

## [v2.10.0]

### Features

- Added new `qrStyle`: `fluid`.

## [v2.9.0]

### Features

- Added new optional prop `logoPadding` to specify optional padding around the logo.
- Added new optional prop `logoPaddingStyle` to specify the shape of the logo padding (rectangular with 'square' or elliptic with 'circle').

### Changes

- Prop `removeQrCodeBehindLogo` does not have a default padding anymore, but has the same size as the logo.

## [v2.8.0]

### Features

- Added new optional prop `eyeColor` to specify different colors for the positional patterns.

## [v2.7.0]

### Features

- Added optional prop `removeQrCodeBehindLogo`, if set to true will draw an empty square around the logo.

## [v2.6.0]

### Features

- Added optional prop `id` to specify the id of the canvas element.

## [v2.5.0]

### Features

- Added new optional prop `eyeRadius` to specify the corner radius for the positional patterns.

## [v2.2.1]

### Fixes

- Changed `quietZone` implementation so that it's included directly in the canvas, instead of just an HTML padding. This fixes the issue that caused the QR Code to appear without the quiet zone when it got saved.

## [v2.2.0]

### Features

- Added new optional prop `qrStyle` ('squares' | 'dots'), to specify a different pattern for the QR Code main part.

### Changes

- Changed the prop name `padding` to `quietZone`, for a clearer naming. The purpose of this prop is to define the width of the quiet zone around the QR Code, which a part of the QR Code needed by the scanner to distinguish the QRCode from the surroundings.
- Removed prop `style`.

### Fixes

- Fixed padding/quietZone value which was applied in percentage, and leaded to incorrect values sometimes.

## [v2.1.0]

### Features

- Made CORS optional, by adding a new prop `enableCORS`.

## [v2.0.1]

### Fixes

- Enabled CORS for logo image.

## [v2.0.0]

### Refactor

- Replaced the package used to implement the QRCode, from `qr.js` to `qrcode-generator`.

## [v1.0.0]

- First version.
