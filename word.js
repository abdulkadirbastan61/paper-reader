'use strict';
// Makalelerden .docx üretir: dış kütüphane yok, sıkıştırmasız zip.
self.WORD = (() => {
  const enc = new TextEncoder(), T = [...Array(256)].map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = b => { let c = ~0; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
  // add(ad, metin ya da bayt), end() -> Blob
  function zipper() {
    const out = [], dir = []; let at = 0, count = 0;
    const add = (name, body) => {
      const n = enc.encode(name), d = typeof body === 'string' ? enc.encode(body) : new Uint8Array(body), c = crc(d); count++; if (at + d.length > 4e9) throw new Error('The backup is too large. Leave out the original PDFs.');
      const rec = (sig, pre, post) => { const b = new Uint8Array(sig === 0x04034b50 ? 30 : 46), v = new DataView(b.buffer); let o = 0; const w = x => { v.setUint16(o, x, true); o += 2; }, l = x => { v.setUint32(o, x, true); o += 4; }; l(sig); pre.forEach(w); [20, 0x800, 0, 0, 0x21].forEach(w); l(c); l(d.length); l(d.length); w(n.length); w(0); post(w, l); return b; };
      const L = rec(0x04034b50, [], () => {}), p = at; out.push(L, n, d.length > 1e5 ? new Blob([d]) : d); at += L.length + n.length + d.length;
      dir.push(rec(0x02014b50, [20], (w, l) => { w(0); w(0); w(0); l(0); l(p); }), n);
    };
    const end = () => { const size = dir.reduce((a, b) => a + b.length, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, count, true); e.setUint16(10, count, true); e.setUint32(12, size, true); e.setUint32(16, at, true);
    return new Blob([...out, ...dir, e.buffer]); };
    return { add, end };
  }
  const zip = files => { const z = zipper(); files.forEach(f => z.add(...f)); return z.end(); };
  // sıkıştırmasız zip okur: ad -> Blob
  async function unzip(blob) {
    const tail = blob.slice(Math.max(0, blob.size - 65557)), t = new DataView(await tail.arrayBuffer()); let e = t.byteLength - 22; while (e >= 0 && t.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('This is not a Paper reader backup.');
    const n = t.getUint16(e + 10, true), at = t.getUint32(e + 16, true), v = new DataView(await blob.slice(at, at + t.getUint32(e + 12, true)).arrayBuffer()), out = new Map(), dec = new TextDecoder(); let o = 0;
    for (let i = 0; i < n; i++) {
      const how = v.getUint16(o + 10, true), size = v.getUint32(o + 20, true), nl = v.getUint16(o + 28, true), p = v.getUint32(o + 42, true), name = dec.decode(new Uint8Array(v.buffer, o + 46, nl));
      if (how && !name.endsWith('/')) throw new Error('This file was zipped again after it was made. Use the original backup file.');
      const L = new DataView(await blob.slice(p, p + 30).arrayBuffer()), s = p + 30 + L.getUint16(26, true) + L.getUint16(28, true); out.set(name, blob.slice(s, s + size)); o += 46 + nl + v.getUint16(o + 30, true) + v.getUint16(o + 32, true);
    }
    return out;
  }
  const x = s => String(s ?? '').replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '').replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const run = (s, b) => `<w:r>${b ? '<w:rPr><w:b/></w:rPr>' : ''}${x(s).split(/\r?\n/).map(l => `<w:t xml:space="preserve">${l}</w:t>`).join('<w:br/>')}</w:r>`;
  const p = (style, ...r) => `<w:p>${style ? `<w:pPr><w:pStyle w:val="${style}"/></w:pPr>` : ''}${r.join('')}</w:p>`;
  const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"', HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const style = (id, name, ppr, rpr, more = '') => `<w:style w:type="paragraph" w:styleId="${id}"${id === 'Normal' ? ' w:default="1"' : ''}><w:name w:val="${name}"/>${id === 'Normal' ? '' : '<w:basedOn w:val="Normal"/>'}${more}<w:qFormat/><w:pPr>${ppr}</w:pPr><w:rPr>${rpr}</w:rPr></w:style>`;
  const sp = (b, a, l) => `<w:spacing w:before="${b}" w:after="${a}"${l ? ` w:line="${l}" w:lineRule="auto"` : ''}/>`, next = '<w:next w:val="Normal"/>', col = c => `<w:color w:val="${c}"/>`, sz = n => `<w:sz w:val="${n}"/><w:szCs w:val="${n}"/>`;
  const STYLES = `${HEAD}<w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/>${sz(22)}<w:lang w:val="en-US"/></w:rPr></w:rPrDefault></w:docDefaults>` +
    style('Normal', 'Normal', sp(0, 120, 276), '') +
    style('Title', 'Title', sp(0, 80), `<w:b/>${col('143C44')}${sz(44)}`, next) +
    style('Heading1', 'heading 1', `<w:keepNext/>${sp(0, 80)}<w:outlineLvl w:val="0"/>`, `<w:b/>${col('143C44')}${sz(34)}`, next) +
    style('Heading2', 'heading 2', `<w:keepNext/>${sp(300, 80)}<w:outlineLvl w:val="1"/>`, `<w:b/>${col('1F5F6B')}${sz(26)}`, next) +
    style('Details', 'Paper details', sp(0, 60), col('5A6466')) +
    style('PartLabel', 'Part label', `<w:keepNext/>${sp(200, 40)}`, `<w:b/>${col('1F5F6B')}${sz(20)}`, next) +
    style('Part', 'Part', `<w:pBdr><w:left w:val="single" w:sz="18" w:space="8" w:color="E0A92E"/></w:pBdr>${sp(0, 80, 276)}<w:ind w:left="227"/>`, '') +
    style('PartNote', 'Part note', `${sp(0, 120)}<w:ind w:left="227"/>`, '<w:i/>') + '</w:styles>';
  // papers: {title, details, abstract, keywords, frequent, note, parts:[{label, page, text, note}]}
  function make(papers, name) {
    const body = papers.map((m, i) => (i || name ? '<w:p><w:pPr><w:pStyle w:val="Heading1"/><w:pageBreakBefore/></w:pPr>' + run(m.title) + '</w:p>' : p('Heading1', run(m.title))) + (m.details ? p('Details', run(m.details)) : '') +
      p('Heading2', run('Abstract')) + p('', run(m.abstract || 'No abstract found in this paper.')) +
      p('Heading2', run('Keywords')) + p('', run(m.keywords || 'No keywords given by the authors.')) + (m.frequent ? p('', run('Frequent in the text: ', 1), run(m.frequent)) : '') +
      p('Heading2', run('My parts')) + (m.parts.length ? m.parts.map(k => p('PartLabel', run(k.page ? `${k.label}, ${k.page}` : k.label)) + p('Part', run(k.text)) + (k.note ? p('PartNote', run('My note: ' + k.note)) : '')).join('') : p('', run('No parts added yet.'))) +
      (m.note ? p('Heading2', run('My notes on the paper')) + p('', run(m.note)) : '')).join('');
    const front = name ? p('Title', run(name)) + p('Details', run(`${papers.length} ${papers.length === 1 ? 'paper' : 'papers'}`)) + papers.map(m => p('', run(m.title))).join('') : '';
    const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006', W = 'application/vnd.openxmlformats-officedocument.wordprocessingml';
    return zip([
      ['[Content_Types].xml', `${HEAD}<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="${W}.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${W}.styles+xml"/><Override PartName="/word/footer1.xml" ContentType="${W}.footer+xml"/></Types>`],
      ['_rels/.rels', `${HEAD}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="word/document.xml"/></Relationships>`],
      ['word/_rels/document.xml.rels', `${HEAD}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/styles" Target="styles.xml"/><Relationship Id="rId2" Type="${R}/footer" Target="footer1.xml"/></Relationships>`],
      ['word/styles.xml', STYLES],
      ['word/footer1.xml', `${HEAD}<w:ftr ${NS}><w:p><w:pPr><w:pStyle w:val="Details"/><w:jc w:val="right"/></w:pPr><w:fldSimple w:instr=" PAGE "><w:r><w:t>1</w:t></w:r></w:fldSimple></w:p></w:ftr>`],
      ['word/document.xml', `${HEAD}<w:document ${NS}><w:body>${front}${body}<w:sectPr><w:footerReference w:type="default" r:id="rId2"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1304" w:right="1304" w:bottom="1304" w:left="1304" w:header="709" w:footer="624" w:gutter="0"/></w:sectPr></w:body></w:document>`],
    ]);
  }
  const fileName = t => (String(t).replace(/[\\/:*?"<>|\p{Cc}]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 90).replace(/[. ]+$/, '') || 'Paper') + '.docx';
  return { make, fileName, zipper, unzip };
})();
