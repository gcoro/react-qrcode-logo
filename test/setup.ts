import { createCanvas } from '@napi-rs/canvas';

// Minimal browser globals so the renderer can run in Node with a real canvas implementation.
(globalThis as any).window = { devicePixelRatio: 1 };
(globalThis as any).document = {
    createElement: (tag: string) => {
        if (tag !== 'canvas') {
            throw new Error(`test setup: document.createElement('${tag}') is not supported`);
        }
        return createCanvas(1, 1);
    },
};
