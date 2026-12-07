import { describe, expect, it } from 'vitest';
import { utf16to8 } from '../lib/renderer';

/** Reference encoding: TextEncoder output as a byte string. */
function reference(str: string): string {
    return Array.from(new TextEncoder().encode(str), (b) => String.fromCharCode(b)).join('');
}

/** Deterministic pseudo-random generator, so failures are reproducible. */
function rng(seed: number) {
    return () => {
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        return seed / 0x7fffffff;
    };
}

describe('utf16to8 matches TextEncoder', () => {
    it.each([
        ['empty', ''],
        ['ASCII', 'hello world'],
        ['NUL', 'a\u0000b'],
        ['1-byte boundary', '\u007F'],
        ['2-byte range', '\u0080 é ß \u07FF'],
        ['3-byte range', '\u0800 你好 \uFFFF'],
        ['BOM / private use', '\uFEFF\uE000'],
        ['4-byte range', '\u{10000} 😀 𠮷 \u{10FFFF}'],
        ['emoji ZWJ sequence', '👩‍👩‍👧 🏳️‍🌈'],
        ['lone high surrogate', 'a\uD83Db'],
        ['lone low surrogate', 'a\uDE00b'],
        ['high surrogate at the end', 'abc\uD83D'],
        ['reversed pair', '\uDE00\uD83D'],
        ['two high surrogates then low', '\uD83D\uD83D\uDE00'],
    ])('%s', (_label, value) => {
        expect(utf16to8(value)).toBe(reference(value));
    });

    it('every BMP code unit on its own (U+0000-U+FFFF, including lone surrogates)', () => {
        for (let c = 0; c <= 0xFFFF; c++) {
            const s = String.fromCharCode(c);
            if (utf16to8(s) !== reference(s)) {
                throw new Error(`mismatch at U+${c.toString(16).toUpperCase().padStart(4, '0')}`);
            }
        }
    });

    it('a sample of supplementary code points (U+10000-U+10FFFF)', () => {
        for (let cp = 0x10000; cp <= 0x10FFFF; cp += 0x101) {
            const s = String.fromCodePoint(cp);
            if (utf16to8(s) !== reference(s)) {
                throw new Error(`mismatch at U+${cp.toString(16).toUpperCase()}`);
            }
        }
    });

    it('random strings mixing all ranges and broken surrogates', () => {
        const random = rng(42);
        const pick = () => {
            const r = random();
            if (r < 0.3) return String.fromCharCode(Math.floor(random() * 0x80));
            if (r < 0.5) return String.fromCharCode(0x80 + Math.floor(random() * 0x780));
            if (r < 0.7) return String.fromCharCode(0x800 + Math.floor(random() * 0xF800));
            if (r < 0.9) return String.fromCodePoint(0x10000 + Math.floor(random() * 0x100000));
            return String.fromCharCode(0xD800 + Math.floor(random() * 0x800)); // lone surrogate
        };
        for (let n = 0; n < 2000; n++) {
            let s = '';
            const len = Math.floor(random() * 20);
            for (let k = 0; k < len; k++) s += pick();
            expect(utf16to8(s), JSON.stringify(s)).toBe(reference(s));
        }
    });
});
