import { describe, expect, it } from 'vitest';
import { deepEqual, mimeFor } from '../lib/utils';

describe('mimeFor', () => {
    it('maps file types to mime types', () => {
        expect(mimeFor('png')).toBe('image/png');
        expect(mimeFor('jpg')).toBe('image/jpeg');
        expect(mimeFor('webp')).toBe('image/webp');
    });

    it('defaults to png', () => {
        expect(mimeFor()).toBe('image/png');
        expect(mimeFor('gif' as any)).toBe('image/png');
    });
});

describe('deepEqual', () => {
    it('primitives', () => {
        expect(deepEqual(1, 1)).toBe(true);
        expect(deepEqual('a', 'a')).toBe(true);
        expect(deepEqual(1, 2)).toBe(false);
        expect(deepEqual(1, '1')).toBe(false);
        expect(deepEqual(NaN, NaN)).toBe(true);
        expect(deepEqual(null, null)).toBe(true);
        expect(deepEqual(null, undefined)).toBe(false);
        expect(deepEqual(null, {})).toBe(false);
    });

    it('functions compare by reference', () => {
        const f = () => {};
        expect(deepEqual(f, f)).toBe(true);
        expect(deepEqual(f, () => {})).toBe(false);
    });

    it('arrays', () => {
        expect(deepEqual([1, [2, 3]], [1, [2, 3]])).toBe(true);
        expect(deepEqual([1, 2], [1, 2, 3])).toBe(false);
        expect(deepEqual([1, 2], [2, 1])).toBe(false);
    });

    it('plain objects', () => {
        expect(deepEqual({ a: 1, b: { c: [1, 2] } }, { b: { c: [1, 2] }, a: 1 })).toBe(true);
        expect(deepEqual({ a: 1 }, { a: 2 })).toBe(false);
        expect(deepEqual({ a: 1 }, { b: 1 })).toBe(false);
        expect(deepEqual({ a: 1 }, { a: 1, b: 2 })).toBe(false);
        expect(deepEqual(Object.create(null), {})).toBe(true);
    });

    it('dates', () => {
        expect(deepEqual(new Date(1000), new Date(1000))).toBe(true);
        expect(deepEqual(new Date(1000), new Date(2000))).toBe(false);
    });

    it('sets and maps', () => {
        expect(deepEqual(new Set([1, { a: 1 }]), new Set([{ a: 1 }, 1]))).toBe(true);
        expect(deepEqual(new Set([1]), new Set([2]))).toBe(false);
        expect(deepEqual(new Map([['a', { x: 1 }]]), new Map([['a', { x: 1 }]]))).toBe(true);
        expect(deepEqual(new Map([['a', 1]]), new Map([['b', 1]]))).toBe(false);
    });

    it('handles circular references', () => {
        const a: any = { x: 1 };
        a.self = a;
        const b: any = { x: 1 };
        b.self = b;
        expect(deepEqual(a, b)).toBe(true);
    });

    it('realistic QRCode props (eyeRadius / eyeColor)', () => {
        const props = () => ({
            value: 'hello',
            eyeRadius: [{ outer: [10, 10, 0, 10], inner: 5 }, 0, 0],
            eyeColor: { inner: '#000', outer: '#111' },
            logoOnLoad: undefined,
        });
        expect(deepEqual(props(), props())).toBe(true);
        expect(deepEqual(props(), { ...props(), eyeColor: { inner: '#000', outer: '#222' } })).toBe(false);
    });
});
