import { describe, expect, it } from 'vitest';
import { scan, scanBytesHex, utf8Hex } from './helpers';

const VALUES: Record<string, string> = {
    'ASCII': 'hello world',
    'URL': 'https://github.com/gcoro/react-qrcode-logo?a=1&b=2#hash',
    'Latin accents': 'héllo àèìòù ç ñ',
    'Chinese (BMP)': '你好世界',
    'Japanese / Korean': 'こんにちは 안녕하세요',
    'CJK above U+FFFF': '𠮷野家 𠀀',
    'Emoji': 'hello 😀',
    'Emoji ZWJ sequence': '👩‍👩‍👧 🏳️‍🌈',
    'NUL character': 'a\u0000b',
    'Mixed': 'é 你 😀 \u0000 ok',
};

describe('UTF-8 encoding of value', () => {
    it.each(Object.entries(VALUES))('%s: stores the exact UTF-8 bytes', async (_label, value) => {
        expect(await scanBytesHex({ value, size: 300 })).toBe(utf8Hex(value));
    });

    it.each(Object.entries(VALUES))('%s: scanner reads back the same text', async (_label, value) => {
        expect(await scan({ value, size: 300 })).toBe(value);
    });

    it('long string', async () => {
        const value = 'Lorem ipsum 😀 你好 '.repeat(20);
        expect(await scanBytesHex({ value, size: 600, ecLevel: 'L' })).toBe(utf8Hex(value));
    });

    it.each(['L', 'M', 'Q', 'H'] as const)('ecLevel %s', async (ecLevel) => {
        const value = 'ec level 😀 你好';
        expect(await scan({ value, ecLevel, size: 300 })).toBe(value);
    });
});
