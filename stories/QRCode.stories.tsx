/// <reference types="vite/client" />
import type { Meta, StoryObj } from '@storybook/react';
import { QRCode } from '../lib/index';
import reactLogo from '../res/react-logo.svg';

const meta: Meta<typeof QRCode> = {
  title: 'Components/QRCode',
  component: QRCode,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  argTypes: {
    value: {
      control: 'text',
      description: 'The value encoded in the QR Code',
    },
    size: {
      control: { type: 'range', min: 100, max: 500, step: 10 },
      description: 'The size of the QR Code in pixels',
    },
    bgColor: {
      control: 'color',
      description: 'Background color',
    },
    fgColor: {
      control: 'color',
      description: 'Foreground color',
    },
    qrStyle: {
      control: 'select',
      options: ['squares', 'dots', 'fluid'],
      description: 'Style of the QR Code modules',
    },
    logoImage: {
      control: 'text',
      description: 'Logo image URL or base64',
    },
    logoWidth: {
      control: { type: 'range', min: 0, max: 200, step: 5 },
      description: 'Logo width in pixels',
    },
    logoHeight: {
      control: { type: 'range', min: 0, max: 200, step: 5 },
      description: 'Logo height in pixels',
    },
    logoOpacity: {
      control: { type: 'range', min: 0, max: 1, step: 0.1 },
      description: 'Logo opacity (0-1)',
    },
    logoPadding: {
      control: { type: 'range', min: 0, max: 50, step: 1 },
      description: 'Padding around the logo in pixels, an area with no QR cells',
    },
    logoPaddingStyle: {
      control: 'select',
      options: ['square', 'circle'],
      description: 'Shape of the padding area around the logo',
    },
    logoPaddingRadius: {
      control: { type: 'range', min: 0, max: 50, step: 1 },
      description: 'Corner radius of the padding area, if square. Can also be a DOMPointInit or an array of radii.',
    },
    ecLevel: {
      control: 'select',
      options: ['L', 'M', 'Q', 'H'],
      description: 'Error correction level',
    },
    eyeRadius: {
      control: 'object',
      description: 'Corner radius for the positioning patterns (eyes). Can be a number, array of numbers, or array of objects with outer/inner properties.',
    },
    eyeColor: {
      control: 'object',
      description: 'Color of the positioning patterns (eyes). Can be a color string, an object with outer/inner colors, or an array of 3 of them (one per eye).',
    },
    quietZone: {
      control: { type: 'range', min: 0, max: 50, step: 5 },
      description: 'Size of the quiet zone around the QR Code',
    },
    removeQrCodeBehindLogo: {
      control: 'boolean',
      description: 'Remove QR cells behind the logo',
    },
    enableCORS: {
      control: 'boolean',
      description: 'Enable CORS for logo image',
    },
    pixelRatio: {
      control: { type: 'range', min: 0.5, max: 4, step: 0.5 },
      description: 'Scale factor of the canvas (resolution only: the displayed size stays the same). Defaults to window.devicePixelRatio.',
    },
  },
};

export default meta;
type Story = StoryObj<typeof QRCode>;

// Default story with basic configuration
export const Default: Story = {
  args: {
    value: 'https://github.com/gcoro/react-qrcode-logo',
    size: 200,
  },
};

// With logo
export const WithLogo: Story = {
  args: {
    value: 'https://github.com/gcoro/react-qrcode-logo',
    size: 250,
    logoImage: reactLogo,
    logoWidth: 60,
    logoHeight: 54,
  },
  name: 'Logo',
};

export const WithRemoteLogo: Story = {
  args: {
    value: 'https://github.com/gcoro/react-qrcode-logo',
    size: 300,
    logoImage: 'https://octodex.github.com/images/Professortocat_v2.png',
    logoWidth: 80,
    logoHeight: 80,
    enableCORS: true,
  },
  name: 'Logo with remote image',
};

export const WithPadding: Story = {
  args: {
    value: 'https://github.com/gcoro/react-qrcode-logo',
    size: 300,
    logoImage: 'https://octodex.github.com/images/Professortocat_v2.png',
    logoWidth: 80,
    logoHeight: 80,
    logoPadding: 12,
    logoPaddingStyle: 'circle',
    removeQrCodeBehindLogo: false,
    ecLevel: 'H'
  },
  name: 'Logo with circular logoPadding',
};

export const RemoveBehindLogoWithPadding: Story = {
  args: {
    value: 'https://github.com/gcoro/react-qrcode-logo',
    size: 300,
    logoImage: 'https://octodex.github.com/images/Professortocat_v2.png',
    logoWidth: 80,
    logoHeight: 80,
    logoPadding: 14,
    logoPaddingStyle: 'circle',
    removeQrCodeBehindLogo: true,
    ecLevel: 'H'
  },
  name: 'Logo with circular logoPadding + removeQrCodeBehindLogo',
};

// Dots style
export const DotsStyle: Story = {
  args: {
    value: 'https://github.com/gcoro/react-qrcode-logo',
    size: 200,
    qrStyle: 'dots',
    fgColor: '#8B5CF6',
  },
};

// Fluid style
export const FluidStyle: Story = {
  args: {
    value: 'https://github.com/gcoro/react-qrcode-logo',
    size: 200,
    qrStyle: 'fluid',
    fgColor: '#10B981',
  },
};

// Custom colors
export const CustomColors: Story = {
  args: {
    value: 'https://github.com/gcoro/react-qrcode-logo',
    size: 200,
    bgColor: '#1F2937',
    fgColor: '#F59E0B',
  },
};

// Transparent: the checkerboard behind the canvas shows through
export const TransparentBackground: Story = {
  args: {
    value: 'https://github.com/gcoro/react-qrcode-logo',
    size: 250,
    bgColor: 'transparent',
    logoImage: reactLogo,
    logoWidth: 60,
    logoHeight: 54,
    logoPadding: 8,
    logoPaddingStyle: 'circle',
    style: {
      background: 'repeating-conic-gradient(#D1D5DB 0% 25%, #FFFFFF 0% 50%) 0 0 / 16px 16px',
    },
  },
};

export const TransparentForeground: Story = {
  args: {
    value: 'https://github.com/gcoro/react-qrcode-logo',
    size: 250,
    bgColor: 'transparent',
    fgColor: 'rgba(255, 0, 0, 0.5)',
    logoImage: reactLogo,
    logoWidth: 60,
    logoHeight: 54,
  },
  name: 'Semi-transparent foreground',
};

// Rounded eyes
export const RoundedEyes: Story = {
  args: {
    value: 'https://github.com/gcoro/react-qrcode-logo',
    size: 200,
    eyeRadius: 20,
    fgColor: '#EF4444',
  },
};

// Rounded outer with sharp inner pupils
export const RoundedOuterSharpInner: Story = {
  args: {
    value: 'https://github.com/gcoro/react-qrcode-logo',
    size: 250,
    eyeRadius: [
      { outer: [10, 10, 10, 10], inner: [0, 0, 0, 0] },
      { outer: [10, 10, 10, 10], inner: [0, 0, 0, 0] },
      { outer: [10, 10, 10, 10], inner: [0, 0, 0, 0] },
    ],
    fgColor: '#3B82F6',
  },
  name: 'Rounded Outer, Sharp Inner',
};

// Sharp outer with rounded inner pupils
export const SharpOuterRoundedInner: Story = {
  args: {
    value: 'https://github.com/gcoro/react-qrcode-logo',
    size: 250,
    eyeRadius: [
      { outer: [0, 0, 0, 0], inner: [10, 10, 10, 10] },
      { outer: [0, 0, 0, 0], inner: [10, 10, 10, 10] },
      { outer: [0, 0, 0, 0], inner: [10, 10, 10, 10] },
    ],
    fgColor: '#3B82F6',
  },
  name: 'Sharp Outer, Rounded Inner',
};

// With logo and custom inner/outer radius
export const LogoWithCustomEyeRadius: Story = {
  args: {
    value: 'https://github.com/gcoro/react-qrcode-logo',
    size: 300,
    logoImage: reactLogo,
    logoWidth: 70,
    logoHeight: 63,
    eyeRadius: [
      { outer: [12, 12, 12, 12], inner: [8, 8, 8, 8] },
      { outer: [12, 12, 12, 12], inner: [8, 8, 8, 8] },
      { outer: [12, 12, 12, 12], inner: [8, 8, 8, 8] },
    ],
    removeQrCodeBehindLogo: true,
  },
};

// Custom eye colors
export const CustomEyeColors: Story = {
  args: {
    value: 'https://github.com/gcoro/react-qrcode-logo',
    size: 250,
    eyeColor: [
      { outer: '#FF0000', inner: '#0000FF' },
      { outer: '#00FF00', inner: '#FF00FF' },
      { outer: '#0000FF', inner: '#FFFF00' },
    ],
    eyeRadius: [
      { outer: [5, 5, 5, 5], inner: [5, 5, 5, 5] },
      { outer: [5, 5, 5, 5], inner: [5, 5, 5, 5] },
      { outer: [5, 5, 5, 5], inner: [5, 5, 5, 5] },
    ],
  },
};

// Complex example with all features
export const ComplexExample: Story = {
  args: {
    value: 'https://github.com/gcoro/react-qrcode-logo',
    size: 300,
    logoImage: reactLogo,
    logoWidth: 60,
    logoHeight: 54,
    logoOpacity: 0.9,
    qrStyle: 'fluid',

    eyeRadius: [{
      "outer": [15, 15, 0, 15],
      "inner": [10, 10, 10, 10]
    }, {
      "outer": [15, 15, 15, 0],
      "inner": [10, 10, 10, 10]
    }, {
      "outer": [15, 0, 15, 15],
      "inner": [10, 10, 10, 10]
    }],

    fgColor: '#6366F1',
    bgColor: '#F3F4F6',
    quietZone: 20,
    removeQrCodeBehindLogo: true,
    logoPadding: 6,
    logoPaddingStyle: 'circle',
    eyeColor: { outer: '#6366F1', inner: '#F59E0B' },
    ecLevel: 'H',
  },
};

// Example QRCodes from README
export const ReactExample: Story = {
  args: {
    value: 'React リアクト </> 🐈🎀 ε(´｡•᎑•`)っ 💕',
    size: 300,
    fgColor: '#23272f',
    bgColor: '#2596be',
    logoImage: 'https://it.react.dev/images/uwu.png',
    logoWidth: 140,
    logoHeight: 70,
    quietZone: 40,
    ecLevel: 'M',
    enableCORS: true,
  },
  name: 'React example',
};

export const MikuExample: Story = {
  args: {
    value: 'https://www.youtube.com/watch?v=vnw8zURAxkU',
    size: 300,
    qrStyle: 'dots',
    logoImage: 'https://sonicwire.com/images/sp/cv/mikuv3/mikuv3_img1.png',
    logoWidth: 300,
    logoHeight: 300,
    logoOpacity: 0.4,
    fgColor: '#666666',
    ecLevel: 'H',
    eyeColor: { outer: '#666666', inner: '#70b4b8' },
    quietZone: 40,
    // Sonicwire doesn't send CORS headers: with enableCORS: true the logo would fail to load.
    // With false it loads, but the canvas gets tainted, so download()/toDataURL() won't work for this story.
    enableCORS: false,
  },
  name: 'Miku example',
};

export const TsExample: Story = {
  args: {
    value: 'https://www.typescriptlang.org/',
    size: 300,
    qrStyle: 'fluid',
    fgColor: '#007acc',
    logoImage: 'https://cdn-icons-png.flaticon.com/512/919/919832.png',
    logoWidth: 100,
    logoHeight: 100,
    quietZone: 40,
    ecLevel: 'Q',
    eyeRadius: 40,
    enableCORS: true,
  },
  name: 'TS example',
};
