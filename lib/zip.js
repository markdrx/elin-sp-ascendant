'use strict';
// elin-sp 1.6.4

const zlib = require('zlib');
const { promisify } = require('util');
const deflate = promisify(zlib.deflateRaw);
const pause = () => new Promise(r => setImmediate(r));

const TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; TABLE[i] = c >>> 0; }
function crcPart(crc, buf, from, to) { for (let i = from; i < to; i++) crc = TABLE[(crc ^ buf[i]) & 255] ^ (crc >>> 8); return crc; }
async function crc32(buf) {
    let crc = 0xFFFFFFFF;
    for (let at = 0; at < buf.length; at += 262144) { crc = crcPart(crc, buf, at, Math.min(buf.length, at + 262144)); await pause(); }
    return (crc ^ 0xFFFFFFFF) >>> 0;
}

async function pack(files, when) {
    const d = when || new Date(), time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    const parts = [], central = [];
    let offset = 0;
    for (const [name, load] of files) {
        const raw = await load(), data = await deflate(raw, { level: 9 }), nm = Buffer.from(name, 'utf8'), head = Buffer.alloc(30), cen = Buffer.alloc(46);
        head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(20, 4); head.writeUInt16LE(0x800, 6); head.writeUInt16LE(8, 8); head.writeUInt16LE(time, 10); head.writeUInt16LE(date, 12);
        head.writeUInt32LE(await crc32(raw), 14); head.writeUInt32LE(data.length, 18); head.writeUInt32LE(raw.length, 22); head.writeUInt16LE(nm.length, 26);
        cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(20, 4); head.copy(cen, 6, 4, 30); cen.writeUInt32LE(offset, 42);
        parts.push(head, nm, data); central.push(cen, nm);
        offset += 30 + nm.length + data.length;
    }
    const cd = Buffer.concat(central), end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
    return Buffer.concat(parts.concat([cd, end]));
}

module.exports = { pack };
