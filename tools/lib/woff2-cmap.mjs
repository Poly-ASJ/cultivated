import fs from "node:fs";
import zlib from "node:zlib";

// WOFF2 §4.1 Known Table Tags (index 0..62)
const KNOWN_TAGS = [
  "cmap", "head", "hhea", "hmtx", "maxp", "name", "OS/2", "post",
  "cvt ", "fpgm", "glyf", "loca", "prep", "CFF ", "VORG", "EBDT",
  "EBLC", "gasp", "hdmx", "kern", "LTSH", "PCLT", "VDMX", "vhea",
  "vmtx", "BASE", "GDEF", "GPOS", "GSUB", "EBSC", "JSTF", "MATH",
  "CBDT", "CBLC", "COLR", "CPAL", "SVG ", "sbix", "acnt", "avar",
  "bdat", "bloc", "bsln", "cvar", "fdsc", "feat", "fmtx", "fvar",
  "gvar", "hsty", "just", "lcar", "mort", "morx", "opbd", "prop",
  "trak", "Zapf", "Silf", "Glat", "Gloc", "Feat", "Sill"
];

function readUIntBase128(buf, state) {
  let accum = 0;
  for (let i = 0; i < 5; i++) {
    if (state.off >= buf.length) throw new Error("WOFF2 UIntBase128 越界");
    const b = buf[state.off++];
    if (i === 0 && b === 0x80) throw new Error("WOFF2 UIntBase128 非法前导 0");
    if ((accum & 0xfe000000) !== 0) throw new Error("WOFF2 UIntBase128 溢出");
    accum = (accum << 7) | (b & 0x7f);
    if ((b & 0x80) === 0) return accum >>> 0;
  }
  throw new Error("WOFF2 UIntBase128 超过 5 字节");
}

function parseCmapFormat4(buf, subOff, out) {
  const segCountX2 = buf.readUInt16BE(subOff + 6);
  const segCount = segCountX2 >> 1;
  const endCodeBase = subOff + 14;
  const startCodeBase = endCodeBase + segCountX2 + 2;
  const idDeltaBase = startCodeBase + segCountX2;
  const idRangeOffsetBase = idDeltaBase + segCountX2;
  for (let i = 0; i < segCount; i++) {
    const endCode = buf.readUInt16BE(endCodeBase + i * 2);
    const startCode = buf.readUInt16BE(startCodeBase + i * 2);
    if (startCode === 0xffff && endCode === 0xffff) break;
    const idDelta = buf.readInt16BE(idDeltaBase + i * 2);
    const idRangeOffset = buf.readUInt16BE(idRangeOffsetBase + i * 2);
    for (let c = startCode; c <= endCode; c++) {
      let gid = 0;
      if (idRangeOffset === 0) {
        gid = (c + idDelta) & 0xffff;
      } else {
        const entryOff = idRangeOffsetBase + i * 2 + idRangeOffset + (c - startCode) * 2;
        if (entryOff + 2 <= buf.length) {
          const val = buf.readUInt16BE(entryOff);
          if (val !== 0) gid = (val + idDelta) & 0xffff;
        }
      }
      if (gid !== 0) out.add(c);
    }
  }
}

function parseCmapFormat12(buf, subOff, out) {
  const numGroups = buf.readUInt32BE(subOff + 12);
  let pos = subOff + 16;
  for (let i = 0; i < numGroups; i++, pos += 12) {
    const startChar = buf.readUInt32BE(pos);
    const endChar = buf.readUInt32BE(pos + 4);
    const startGlyph = buf.readUInt32BE(pos + 8);
    for (let c = startChar; c <= endChar; c++) {
      if (startGlyph + (c - startChar) !== 0) out.add(c);
    }
  }
}

/**
 * 纯 Node 解析 WOFF2 字体覆盖的 Unicode 码点集合（读 SFNT cmap 表）。
 * 不依赖 Python/fontTools，可在 CI 环境直接跑。
 */
export function readWoff2Cmap(fileOrBuf) {
  const buf = Buffer.isBuffer(fileOrBuf) ? fileOrBuf : fs.readFileSync(fileOrBuf);
  if (buf.length < 48 || buf.toString("ascii", 0, 4) !== "wOF2") {
    throw new Error("不是合法的 WOFF2 文件");
  }
  const numTables = buf.readUInt16BE(12);
  const totalCompressedSize = buf.readUInt32BE(20);
  const state = { off: 48 };
  const tables = [];
  for (let i = 0; i < numTables; i++) {
    const flags = buf[state.off++];
    const tagIdx = flags & 0x3f;
    const xformVer = (flags >> 6) & 0x03;
    const tag = tagIdx === 63 ? buf.toString("ascii", state.off, (state.off += 4)) : KNOWN_TAGS[tagIdx];
    const origLength = readUIntBase128(buf, state);
    const isTransformed = (tag === "glyf" || tag === "loca") ? xformVer !== 3 : xformVer !== 0;
    const transformLength = isTransformed ? readUIntBase128(buf, state) : origLength;
    tables.push({ tag, origLength, transformLength, isTransformed });
  }
  const streamEnd = state.off + totalCompressedSize;
  if (streamEnd > buf.length) throw new Error("WOFF2 压缩流长度越界");
  const decompressed = zlib.brotliDecompressSync(buf.subarray(state.off, streamEnd));

  let cursor = 0;
  let cmapBuf = null;
  for (const t of tables) {
    if (t.tag === "cmap") {
      if (t.isTransformed) throw new Error("不支持经过变换的 cmap 表");
      cmapBuf = decompressed.subarray(cursor, cursor + t.origLength);
      break;
    }
    cursor += t.transformLength;
  }
  if (!cmapBuf || cmapBuf.length < 4) throw new Error("WOFF2 中找不到 cmap 表");

  const numSubtables = cmapBuf.readUInt16BE(2);
  const codepoints = new Set();
  // 优先选 Unicode BMP/Full subtable（platform 3 enc 10 / platform 0 / platform 3 enc 1），
  // 把能覆盖到的格式 12 与格式 4 都收进来。
  for (let i = 0; i < numSubtables; i++) {
    const recOff = 4 + i * 8;
    const platformId = cmapBuf.readUInt16BE(recOff);
    const encodingId = cmapBuf.readUInt16BE(recOff + 2);
    const subOff = cmapBuf.readUInt32BE(recOff + 4);
    if (subOff + 4 > cmapBuf.length) continue;
    const isUnicode = platformId === 0 || (platformId === 3 && (encodingId === 1 || encodingId === 10));
    if (!isUnicode) continue;
    const format = cmapBuf.readUInt16BE(subOff);
    if (format === 4) parseCmapFormat4(cmapBuf, subOff, codepoints);
    else if (format === 12) parseCmapFormat12(cmapBuf, subOff, codepoints);
  }
  return codepoints;
}
