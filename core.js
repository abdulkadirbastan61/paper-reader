// Metin çekirdeği: PDF/düz metin -> bölümler, özet, anahtar kelimeler; özet <-> metin eşleştirme.
// Arayüzden bağımsızdır (tarayıcıda self.Core, Node'da module.exports).
{
const STOP_EN = `a an the and or but if of in on at to for from by with without within into onto over under as is are was were be been being am do does did done has have had having can could may might must shall should will would not no nor so than then that this these those there their they them its it he she his her we our us you your i which who whom whose what when where why how all any both each few more most other some such only own same too very also however therefore thus hence while whereas although though because since between among through during before after above below up down out off again further once here about against per via et al fig figure table section paper study using used use based show shows shown one two three four first second new many much well e.g i.e etc respectively accordingly moreover furthermore similarly overall likewise nevertheless nonetheless additionally instead rather even still yet often thereby whether according`.split(/\s+/);
const STOP_TR = `ve veya ya da de ile için bir bu şu o ki mi mı mu mü ne gibi kadar daha en çok az ise hem ama ancak fakat lakin çünkü eğer göre olarak olan olduğu olduğunu oldu olur olması olmak olabilir olup üzere sonra önce arasında arasındaki her hiç bazı tüm bütün diğer aynı böyle şöyle öyle nasıl neden niçin hangi kendi biz siz onlar ben sen bunun bunu buna bunlar bundan onun ona onu şekilde ayrıca yani hatta sadece yalnızca bile değil var yok etmek eden edilen edilmiş edilmiştir edildi etmiştir ettiği yapılan yapılmış yapılmıştır yapıldı ilgili ilişkin karşı doğru içinde üzerinde üzerine tarafından dolayı itibaren rağmen bağlı iki üç dört ilk çalışma çalışmada çalışmanın çalışması şekil tablo bölüm vd vb`.split(/\s+/);
const STOP = { en: new Set(STOP_EN), tr: new Set(STOP_TR) };

const detectLang = t => {
  const s = ' ' + t.slice(0, 30000).toLowerCase() + ' ';
  const n = re => (s.match(re) || []).length;
  return n(/ (ve|bir|bu|için|ile|olarak|olan|daha|göre|gibi) /g) > n(/ (the|of|and|in|to|is|that|for|with) /g) ? 'tr' : 'en';
};
const lower = (w, l) => l === 'tr' ? w.toLocaleLowerCase('tr') : w.toLowerCase();
const stem = (w, l) => {
  w = lower(w, l);
  if (/\d/.test(w)) return w.replace(',', '.');
  if (l === 'tr') return w.slice(0, 5);
  if (w.length > 4) w = w.replace(/(ational|izations?|ations?|ments?|ingly|edly|ings?|ness|ities|ity|ives?|ally|ies|ers?|ed|es|ly|al|s)$/, m => w.length - m.length >= 3 ? '' : m);
  return w.replace(/e$/, '').slice(0, 9);
};
// [{s: kök, a, b, w: ham}] — durak kelimeler s:'' olur
const tokens = (t, l) => {
  const out = [];
  for (const m of t.matchAll(/\d+(?:[.,]\d+)*%?|[\p{L}]+(?:['’][\p{L}]+)?/gu)) {
    const w = m[0].replace(/['’].*$/, ''), lw = lower(w, l);
    out.push({ w, a: m.index, b: m.index + w.length, s: STOP[l].has(lw) || (w.length < 2 && !/\d/.test(w)) ? '' : stem(w, l) });
  }
  return out;
};

const ABBR = /(?:\b(?:al|fig|figs|eq|eqs|e\.g|i\.e|vs|cf|dr|prof|mr|mrs|ms|st|no|nos|vol|pp|p|ref|refs|sec|tab|approx|resp|ca|vd|vb|bkz|örn|şek|çev|ed|eds|s|yy|doç|yrd|öğr)|(?:^|[\s(.])\p{Lu})\.$/iu;
const sentences = t => { // [[a,b],...]
  const out = []; let a = 0;
  for (const m of t.matchAll(/(?<=\S)\s+(?=• )|[.!?…]+["'”’)\]]*(?:\s?\[\d[\d,–\- ]*\])?\s+(?=["'“‘(\[]?[\p{Lu}\d])/gu)) {
    const end = m.index + m[0].length, head = t.slice(a, m.index + 1);
    if (m[0].trim() && ABBR.test(head.slice(-9)) || head.trim().length < 12) continue;
    if (/^\s*\d+$/.test(head.slice(0, -1).split(/\s/).pop()) && /^\d/.test(t.slice(end)) && head.length < 25) continue;
    out.push([a, m.index + m[0].trimEnd().length]); a = end;
  }
  if (t.slice(a).trim()) out.push([a, t.length]);
  return out;
};

const unspace = t => /^(?:\p{L} ){4,}\p{L}\b/u.test(t) ? t.replace(/^((?:\p{L} ){4,}\p{L})(?=\s|$|[:.—-])/u, m => m.replace(/ /g, '')) : t;
const RX = {
  abs: /^(?:(?:\d{1,2}|[IVX]{1,3})[.)]?\s+(?=abstract\s*$))?(abstract|summary|özet|öz|özetçe)\s*(?:[:.—–-]+\s*|$|(?=\p{Lu}))/iu,
  kw: /^(key\s?-?words?(?: and phrases)?|index terms|unified astronomy thesaurus concepts|anahtar\s+(?:kelime|sözcük)(?:ler)?(?:i)?)\s*(?:[:.—–-]+\s*|$|(?=\p{L}))/iu,
  ref: /^(?:\d+\.?\s+|[IVX]+\.\s+)?(references|bibliography|literature cited|works cited|kaynaklar|kaynakça|referanslar)\s*:?$/iu,
  app: /^(?:appendix|appendices|supplementary (?:data|material)s?|ekler|ek\s+\d)(?!\s+\w+\))/iu,
  known: /^(?:(?:\d+(?:\.\d+)*|[IVX]+)[.)]?\s+)?(introduction|background|related works?|literature review|theoretical framework|methods?|methodology|materials? and methods?|experiments?(?:al results| setup)?|evaluation|results?(?: and discussion)?|findings|discussions?(?: and conclusions?)?|conclusions?(?: and future works?)?|limitations?|acknowledge?ments?|giriş|kuramsal çerçeve|literatür(?: taraması| özeti)?|alanyazın|yöntem|materyal ve (?:metot|metod|yöntem)|gereç ve yöntem(?:ler)?|bulgular(?: ve (?:tartışma|yorum))?|tartışma(?: ve sonuç)?|sonuç(?:lar)?(?: ve (?:öneriler|tartışma))?|öneriler|sınırlılıklar|teşekkür)\s*:?$/iu,
  num: /^(?:\d{1,2}(?:\.\d{1,2}){0,3}\.?|[IVX]{1,4}\.)\s+\p{Lu}[^.!?]{2,80}$/u,
};
const INTRO = /^(?:(?:\d{1,2}|[IVX]{1,4})[.)]?\s+)?(?:(?:general|brief|a brief|an) )?(?:introduction|introductory \p{L}+|giriş)(?!\p{L})(?! (?:of|in) )/iu; // "2.2. Introduction of ..." makalenin girişi değildir
const roleOf = name => {
  const n = name.replace(/İ/g, 'i').toLowerCase();
  if (/intro|background|giri|related|literat|kuram|alanyaz|theor/.test(n)) return 'intro';
  if (/method|yöntem|material|materyal|gereç|setup|design|model|approach|algorithm|architecture/.test(n)) return 'method';
  if (/result|bulgu|experiment|evaluat|finding/.test(n)) return 'result';
  if (/discuss|conclu|tartış|sonuç|öneri|limit|sınır|future/.test(n)) return 'end';
  return '';
};

// ---- PDF öğelerinden satırlar. pages: [{w,h,items:[{str,x,y,w,h,font}]}], y yukarıdan aşağı
function pdfLines(pages) {
  const all = [], over = spills(pages);
  pages.forEach((pg, pi) => {
    let segs = [], cur = null;
    for (const it of pg.items) {
      if (!it.str.trim()) { if (cur && it.str) cur.sp = true; continue; }
      const same = cur && Math.abs(it.y - cur.y) < Math.max(it.h, cur.h) * .55, gap = cur ? it.x - cur.x1 : 0;
      if (same && gap > -it.h && gap < Math.max(it.h, cur.h) * 1.7) {
        cur.t += (gap > it.h * .16 || cur.sp) && !/\s$/.test(cur.t) ? ' ' + it.str : it.str;
        cur.x1 = Math.max(cur.x1, it.x + it.w);
        cur.hs[it.h] = (cur.hs[it.h] || 0) + it.str.length;
        const hh = +Object.entries(cur.hs).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0]; if (hh === it.h && hh !== cur.h) { cur.h = hh; cur.y = it.y; }
        cur.f[it.font] = (cur.f[it.font] || 0) + it.str.length; cur.sp = /\s$/.test(it.str);
      } else {
        cur = { t: it.str, x: it.x, x1: it.x + it.w, y: it.y, h: it.h, hs: { [it.h]: it.str.length }, cap: /^\p{Lu}$/u.test(it.str.trim()) && it.h, f: { [it.font]: it.str.length }, p: pi, sp: /\s$/.test(it.str) };
        segs.push(cur);
      }
    }
    segs = segs.filter(s => s.t.trim());
    // taramada bazı satırların görünmez yazısı sayfadan geniş kaydedilir: gerçek genişliğe indir
    if (over) {
      const wd = s => (s.x1 - s.x) / s.t.length / s.h, all = segs.filter(s => s.t.length > 15).map(wd).sort((a, b) => a - b), m = all[Math.floor(all.length * .4)];
      if (m) segs.forEach(s => { if (s.t.length > 8 && wd(s) > m * (s.t.length > 20 ? 1.15 : 1.4)) s.x1 = s.x + s.t.length * s.h * m; });
      segs.forEach(s => { const q = segs.find(o => o !== s && o.x > s.x + 40 && o.x > pg.w * .4 && Math.abs(o.y - s.y) < s.h * .6 && s.x1 > o.x); if (q) s.x1 = q.x - s.h * .8; }); // yan sütunun üstüne binmesin
    }
    // satır satır örülmüş iki sütunu ayır
    const mid = pg.w / 2, side = s => s.x1 < mid + 8 ? 0 : s.x > mid - 8 ? 1 : 2;
    const L = segs.filter(s => side(s) === 0).length, R = segs.filter(s => side(s) === 1).length;
    if (L > 8 && R > 8) {
      let sw = 0; segs.forEach((s, i) => { if (i && side(s) === 0 && side(segs[i - 1]) === 1 && Math.abs(s.y - segs[i - 1].y) < s.h * 3) sw++; });
      if (sw > 6) {
        const out = []; let band = [];
        const flush = () => { out.push(...band.filter(s => side(s) === 0), ...band.filter(s => side(s) === 1)); band = []; };
        [...segs].sort((a, b) => a.y - b.y).forEach(s => { if (side(s) === 2) { flush(); out.push(s); } else band.push(s); });
        flush(); segs = out;
      }
    }
    segs.forEach(s => {
      s.t = s.t.replace(/\s+/g, ' ').trim(); if (s.cap > s.h * 1.5) s.t = s.t.replace(/^(\p{Lu}) (?=\p{L})/u, '$1'); s.pw = pg.w; s.ph = pg.h;
      s.font = Object.entries(s.f).sort((a, b) => b[1] - a[1])[0][0];
    });
    all.push(...segs);
  });
  // yinelenen üst/alt bilgi ve sayfa numaraları
  const edge = l => l.y < l.ph * .085 || l.y > l.ph * .925, key = l => l.t.replace(/\d+/g, '#').toLowerCase(), seen = {};
  all.forEach(l => { if (edge(l)) (seen[key(l)] ||= new Set()).add(l.p); });
  // biraz içeride duran ama en az üç sayfada aynı yükseklikte yinelenen üst/alt bilgi ve yanındaki sayfa numarası
  const wide = l => l.t.length < 120 && (l.y < l.ph * .12 || l.y > l.ph * .88), run = {}, k2 = l => key(l) + '|' + Math.round(l.y / 4), rows = new Set();
  all.forEach(l => { if (wide(l)) (run[k2(l)] ||= new Set()).add(l.p); });
  const rep = l => wide(l) && /\p{L}{2}/u.test(l.t) && run[k2(l)].size > 2; all.forEach(l => { if (rep(l)) rows.add(l.p + '|' + Math.round(l.y)); });
  const again = l => rep(l) || wide(l) && /^[\d\s|–-]+$/.test(l.t) && [-1, 0, 1].some(d => rows.has(l.p + '|' + (Math.round(l.y) + d)));
  const off = {}, num = l => wide(l) && /^[\s–-]*\d{1,4}[\s–-]*$/.test(l.t) ? +l.t.match(/\d+/)[0] - l.p : null;
  all.forEach(l => { const n = num(l); if (n !== null) (off[n] ||= new Set()).add(l.p); });
  const top = {}; all.forEach(l => { if (!top[l.p] || l.y < top[l.p].y) top[l.p] = l; });
  const inHead = l => { const m = top[l.p] === l && l.y < l.ph * .12 && l.t.length < 120 && (l.t.match(/^(\d{1,4})\s+\p{Lu}/u) || l.t.match(/\p{L}.*\s(\d{1,4})$/u)); return m ? +m[1] - l.p : null; };
  const hd = {}; Object.values(top).forEach(l => { const n = inHead(l); if (n !== null) (hd[n] ||= new Set()).add(l.p); }); // yalnızca kendi aralarında say: "2 Overview" başlığı 2. sayfanın numarası sanılmasın
  const headed = l => { const n = inHead(l); return n !== null && hd[n].size > 2; };
  const folio = l => { const n = num(l); return n !== null && off[n].size > 2; };
  const rest = all.filter(l => !again(l) && !folio(l) && !headed(l) && !/^arxiv:\d/i.test(l.t) && !(edge(l) && (/^[\d\s|–-]+$/.test(l.t) || (seen[key(l)].size > 1))));
  // sayfanın ilk (ya da son) satırında, en az üç sayfada aynı yerde yinelenen yazı: kenardan uzakta dursa da üst/alt bilgidir
  const gone = new Set(); for (const dir of [1, -1]) {
    const ends = {}; rest.forEach(l => { const e = ends[l.p]; if (e === undefined || (l.y - e) * dir < 0) ends[l.p] = l.y; });
    const rowOf = rest.filter(l => Math.abs(l.y - ends[l.p]) < 3 && (dir > 0 ? l.y < l.ph * .24 : l.y > l.ph * .8) && l.t.length < 110), at = {}, tk = l => key(l).replace(/[#\s]+/g, ' ').trim() + '|' + Math.round(l.y / 8);
    rowOf.forEach(l => { if (/\p{L}{3}/u.test(l.t)) (at[tk(l)] ||= new Set()).add(l.p); });
    const hit = new Set(rowOf.filter(l => at[tk(l)]?.size > 2).map(l => l.p)); rowOf.forEach(l => { if (hit.has(l.p) && (at[tk(l)]?.size > 2 || /^[\d\s|–-]+$/.test(l.t))) gone.add(l); });
  }
  return rest.filter(l => !gone.has(l));
}
const textLines = text => {
  const out = []; let gap = true;
  for (const raw of text.replace(/\r/g, '').split('\n')) {
    const t = raw.replace(/\s+/g, ' ').trim();
    if (!t) { gap = true; continue; }
    out.push({ t, h: 10, x: 0, x1: 100, y: 0, p: 0, font: 'x', gap }); gap = false;
  }
  return out;
};

// ---- bozuk yazı tipi onarımı; sözlük belgenin kendi kelimelerinden kurulur
const LIG = ['fi', 'ff', 'fl', 'ffi', 'ffl'];
const ROOT = /(affect|effect|differ|diffic|diffus|offer|afford|benefi|defin|signific|specifi|identif|classif|quantif|justif|verif|modif|clarif|codif|find|first|influen|reflect|conflict|flow|flex|field|financ|fiction|effici|suffici|coeffici|scientifi|artifici|firm|final|fit|file|filter|staff|traffic|office|confid|confirm|config|profil|refin|fair|infl|suffer|buffer|stuff|fulfil|satisf|deficit|deficien|fluen|fluct|float|floor)/;
const vocabOf = lines => { const v = new Map(); for (const l of lines) for (const m of l.t.matchAll(/(?<![\p{L}\d,;&!])\p{L}{2,}(?![\p{L}\d]|[,;&!]\p{Ll})/gu)) { if (m[0].length > 1 && m[0] === m[0].toUpperCase()) continue; const w = m[0].toLowerCase(); v.set(w, (v.get(w) || 0) + 1); } return v; };
function fixLigatures(t, v) {
  const good = (w, min) => { const x = w.toLowerCase(); return (v.get(x) || 0) >= min || ROOT.test(x); };
  t = t.replace(/(?<![\p{L}\d.,/@-])(\p{L}*)([,;&!0-9])(\p{Ll}{2,})(?![\d@])/gu, (m, a, c, b) => {
    if (!a && /\d/.test(c)) return m; const o = LIG.map(x => a + x + b).filter(w => good(w, 2)).sort((x, y) => (v.get(y.toLowerCase()) || 0) - (v.get(x.toLowerCase()) || 0))[0]; return o || m;
  });
  return t.replace(/(?<!\p{L})\p{Ll}{4,}(?!\p{L})/gu, w => { // inpuence -> influence, afect -> affect
    if (ROOT.test(w) || !/[pf]/.test(w) || !/f/.test(w) && (v.get(w) || 0) > 2) return w;
    for (let i = 1; i < w.length; i++) if (/[pf]/.test(w[i])) for (const x of w[i] === 'p' ? ['fl', 'fi'] : ['ff']) { const n = w.slice(0, i) + x + w.slice(i + 1); if (ROOT.test(n) && (v.get(n) || x === 'ff' && /^(affect|effect|differ|diffic|offer|suffic|coeffic)/.test(n))) return n; }
    return w;
  });
}
// "FAIRNES SAND", "I N T RO DU CT I O N": harfleri birleştirip belgedeki kelimelere göre yeniden böl
const HEADS = 'introduction background methodology method methods results discussion conclusion conclusions references acknowledgements acknowledgments keywords abstract appendix literature review theory findings implications limitations analysis data and of on the in for to a an'.split(' ');
function respace(t, v) {
  const m = t.match(/^((?:\d+(?:\.\d+)*|[IVX]+)[.)]?\s+)?(.+)$/u); if (!m || m[2].length > 110 || /\p{Ll}/u.test(m[2]) || (m[2].match(/\p{Lu}/gu) || []).length < 7) return t;
  const know = w => HEADS.includes(w) || (v.get(w) || 0) > (w.length < 4 ? 5 : 1) || w.length > 7 && [w.replace(/ing$/, 'e'), w.replace(/(ing|ed|s|d)$/, '')].some(x => x !== w && (v.get(x) || 0) > 1), ws = m[2].toLowerCase().match(/\p{L}+/gu);
  if (ws.every(know) || ws.length < 2) return t;
  const out = m[2].split(/([^\p{L}\s]+)/u).map(part => {
    if (!/\p{L}/u.test(part)) return part.trim();
    const s = part.replace(/\s+/g, ''), l = s.toLowerCase(), n = l.length, best = [[0, 0]];
    for (let j = 1; j <= n; j++) { best[j] = [Infinity, 0]; for (let i = Math.max(0, j - 22); i < j; i++) { const w = l.slice(i, j), c = best[i][0] + (HEADS.includes(w) && w.length > 1 ? 4 : know(w) && (w.length > 2 || HEADS.includes(w) || (v.get(w) || 0) > 25) ? 7 - Math.min(2.5, Math.log10(v.get(w) || 1)) : 9 + 5 * w.length); if (c < best[j][0]) best[j] = [c, i]; } }
    const r = []; for (let j = n; j > 0; j = best[j][1]) r.unshift(s.slice(best[j][1], j)); return best[n][0] > n * 2.2 + 8 ? part.trim() : r.join(' ');
  });
  const bad = a => a.filter(w => !know(w)).length; if (bad(out.join(' ').toLowerCase().match(/\p{L}+/gu)) >= bad(ws)) return t;
  return (m[1] || '') + out.filter(Boolean).join(' ').replace(/ ([,:.;?)])/g, '$1').replace(/ ?([-–\/]) ?/g, '$1');
}
const FRONT = /^(contents lists available|journal homepage|https?:\/\/(dx\.)?doi|doi:\s?10\.\S+$|received:? .{4,}|revised:? \d|accepted:? \d|available online|e-?mail address|\*? ?corresponding author|©|\d{4}-\d{3}[\dx]\/|downloaded from|full terms|to cite this article|to link to this article|view (supplementary|related|crossmark)|submit your article)/i;

// Arşivlerin öne eklediği kapak sayfaları (JSTOR, ResearchGate, HAL, Taylor & Francis, üniversite arşivleri)
const COVER = /jstor is a not-for-profit|\bstable url:|author profiles for this publication|\bhal is a multi-?\s?disciplinary|full terms (?:&|and) conditions of (?:access|use)|please scroll down for article|this article was downloaded by|citation for published version|\btake.?down policy|^see profile$/i;
const STAMP = /^this content downloaded (?:from|on)\b|all use subject to .*(?:jstor|terms)|^(?:\d{1,3}\.){3}\d{1,3} on (?:mon|tue|wed|thu|fri|sat|sun)\b|^https?:\/\/(?:about|www)\.jstor\.org\/\S+$|^electronic copy available at:?/i;
const bag = t => new Set((t.toLowerCase().match(/[\p{L}\d]{3,}/gu) || [])), share = (a, b) => { let n = 0; for (const x of a) if (b.has(x)) n++; return a.size ? n / a.size : 0; };
// Bazı taramalarda (JSTOR) her satırın puntosu biraz farklı kayıtlıdır. Aynı blokta duran satırlara bloğun ortanca puntosunu ver.
function steady(lines) {
  const side = l => l.x1 < l.pw / 2 + 8 ? 0 : l.x > l.pw / 2 - 8 ? 1 : 2, next = (a, b) => a && a.p === b.p && side(a) === side(b) && b.y > a.y && b.y - a.y < Math.max(a.h, b.h) * 1.7;
  let n = 0, off = 0; lines.forEach((l, i) => { const q = lines[i - 1]; if (next(q, l) && q.t.length > 20 && l.t.length > 20) { n++; const d = Math.abs(l.h - q.h) / q.h; if (d > .012 && d < .3) off++; } });
  if (n < 30 || off < n * .35) return false;
  const med = g => { const a = g.map(l => l.h).sort((x, y) => x - y); return a[a.length >> 1]; }, groups = []; let g = [];
  lines.forEach((l, i) => { if (g.length && next(lines[i - 1], l) && l.h / med(g) > .72 && l.h / med(g) < 1.38) g.push(l); else { g = [l]; groups.push(g); } });
  const big = groups.filter(x => x.length > 5), body = med(big.flat().length ? big.flat() : lines);
  for (const x of groups) { let h = med(x); if (Math.abs(h - body) < body * (x.length < 4 && x[0].t.length > 25 ? .12 : .06)) h = body; x.forEach(l => { l.h = h; }); }
  return true;
}
// Yazısı sayfa dışına taşan PDF: okuyucu taşan harfleri atar. Sayfa kutusunu (yalnızca okurken) genişletilmiş bir kopya döndürür.
function widen(bytes) {
  let s = ''; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768));
  let hit = false; const t = s.replace(/(\/(?:Media|Crop)Box\s*\[\s*-?[\d.]+\s+-?[\d.]+\s+)(\d{3})(?=[\s.\d])/g, (m, a) => { hit = true; return a + '999'; });
  if (!hit || t.length !== s.length) return null; const out = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) out[i] = t.charCodeAt(i); return out;
}
const spills = pages => pages.some(p => p.items.filter(t => t.str.trim() && t.x + t.w > p.w + 4).length > 1);
// Baş sayfalardaki içindekiler tablosu: "Abstract 479 / Keywords 480 / I. Introduction 480". Etiketleri gerçek başlık sanılmasın.
function dropContents(lines, fp) {
  const gone = new Set();
  for (let p = fp; p <= fp + 2; p++) {
    const pg = lines.filter(l => l.p === p), rows = [];
    for (const l of pg) {
      const m = l.t.match(/^(.*\p{L}.*?)[\s.…·]*\s(\d{1,4})$/u), dots = /(?:\.\s?){4,}\s*\d{1,4}$/.test(l.t), num = !/^\d{1,4}$/.test(l.t) && pg.find(x => x !== l && /^\d{1,4}$/.test(x.t) && Math.abs(x.y - l.y) < l.h * .4 && x.x > l.x1);
      if (num) rows.push({ y: l.y, n: +num.t, ls: [l, num], t: l.t }); else if (m && l.t.length < 110) rows.push({ y: l.y, n: +m[2], ls: [l], t: m[1].replace(/[\s.…·]+$/, ''), dots });
    }
    rows.sort((a, b) => a.y - b.y); let run = [];
    const end = () => {
      const named = run.filter(r => RX.known.test(r.t) || RX.ref.test(r.t) || RX.num.test(r.t) || RX.app.test(r.t) || /^(?:abstract|summary|key\s?-?words?)$/i.test(r.t)).length;
      if (run.length > 2 && (named > 1 || run.filter(r => r.dots).length > 2)) { const a = run[0].y - 1, b = run[run.length - 1].y + 1, h = run[0].ls[0].h; pg.forEach(l => { if (l.y >= a && l.y <= b && Math.abs(l.h - h) < h * .2) gone.add(l); }); pg.forEach(l => { if (/^(?:table of )?contents$/i.test(l.t) && l.y < a && a - l.y < h * 5) gone.add(l); }); }
      run = [];
    };
    for (const r of rows) { const q = run[run.length - 1]; if (q && (r.n < q.n || r.y - q.y > r.ls[0].h * 4.5)) end(); run.push(r); } end();
  }
  return gone.size ? lines.filter(l => !gone.has(l)) : lines;
}
// Dipnotlar: sütunun dibinde, üstündeki metinden küçük puntolu satırlar. Metin sonraki sütun ya da sayfada sürüyorsa araya girmesinler.
const MARK = /^(?:[*†‡§¶∗]|\(?\d{1,3}[.)]?\s?(?=[\p{L}‘“"'(])|[a-e]\s(?=\p{Lu}))/u;
const CREDIT = /all rights reserved|first appeared|gratefully|acknowledge the|\bwe (?:also )?thank|(?:authors?|i) (?:also |would like to |wish to )*thank|©/i;
function markNotes(lines, size, fp) {
  const by = {}; lines.forEach(l => { const mid = l.pw / 2, c = l.x1 < mid + 8 ? 0 : l.x > mid - 8 ? 1 : 2; (by[l.p] ||= []).push([c, l]); });
  for (const p in by) {
    const two = by[p].filter(([c, l]) => c === 1 && l.t.length > 20).length > 8;
    for (const col of two ? [0, 1] : [2]) {
      const L = by[p].filter(([c]) => !two || c === col || c === 2).map(x => x[1]).sort((a, b) => a.y - b.y || a.x - b.x); if (!L.length) continue;
      while (L.length > 1 && /^\W*\d{1,4}\W*$/.test(L[L.length - 1].t)) L.pop();
      // taranmış sayfada punto kayabilir (11 yerine 10): sayfada tam puntolu metin yoksa sayfanın kendi puntosunu ölç
      let ps = size; if (!L.some(l => l.h >= size * .97 && l.h < size * 1.12 && l.t.length > 30 && !l.head)) { const c = {}; L.forEach(l => { if (l.t.length > 30) c[l.h] = (c[l.h] || 0) + l.t.length; }); const m = +Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0]; if (m > size * .85 && m < size) ps = m; }
      const ds = []; L.forEach((l, n) => { const q = L[n - 1]; if (q && q.h >= ps * .93 && l.h >= ps * .93 && l.y - q.y > ps * .8 && l.y - q.y < ps * 3) ds.push(l.y - q.y); }); const lead = ds.sort((a, b) => a - b)[ds.length >> 1] || 0;
      let u = L.length - 1; while (u > 0 && L[u].y - L[u - 1].y < lead * .9) u--;
      if (lead && u > 0 && L.length - u > 1 && L[u].y - L[u - 1].y > lead * 1.3 && L[u].y > L[u].ph * .45 && !RX.kw.test(L[u - 1].t) && !RX.abs.test(L[u - 1].t) && !/^\d+D\b|^(?:table|figure|fig\.)/i.test(L[u].t)) {
        const T = L.slice(u); // metinden sıkı dizilmiş, boşlukla ayrılmış dip bölüm
        if (MARK.test(L[u].t) && L[u].t.length > 12 || T.some(l => CREDIT.test(l.t)) && T.length < 16 || +p > fp && T.filter(l => l.h < ps * .93).length > T.length * .5) T.forEach(l => { l.note = true; });
      }
      let i = L.length; while (i > 0 && L[i - 1].h < ps * .93) i--;
      const mk = l => MARK.test(l.t) && l.t.length > 12 || /^(?:correspond|contact |e-?mail|the authors? (?:(?:would like|wish) to )?(?:thank|is|are|gratefully|acknowledge)\b|(?:we|i) (?:would like to )?thank)/i.test(l.t);
      const prev = L[i - 1], run = L.slice(i); if (!run.length) continue;
      const body = prev && prev.h >= ps * .93 && !prev.head && prev.t.length > 30;
      // işaretli ilk satır; öncesinde boşluk ya da punto düşüşü olmalı
      let k = run.findIndex((l, n) => { const q = n ? run[n - 1] : prev; return l.y > l.ph * .45 && mk(l) && !/^\d+D\b/.test(l.t) && !(q && q.t.length < 40 && (RX.kw.test(q.t) || RX.abs.test(q.t))) && (!q || l.y - q.y > l.h * 1.45 || l.h < q.h * .95); });
      if (body && +p > fp && run[0].y > run[0].ph * .4 && (k === 0 || run[0].y - prev.y > run[0].h * 1.5) && !RX.abs.test(run[0].t) && !/^(?:table|figure|fig\.|source|note)/i.test(run[0].t)) k = 0;
      if (k >= 0) run.slice(k).forEach(l => { l.note = true; });
    }
  }
}
// Tablolar: "TABLE 1" satırından, tam genişlikteki metin yeniden başlayana dek. Başlık da özet de sayılmazlar; altlarındaki "Notes/Source" yazısı da tabloya aittir.
function markTables(lines, size) {
  const ws = lines.filter(l => l.t.length > 40 && Math.abs(l.h - size) < size * .08).map(l => l.x1 - l.x).sort((a, b) => a - b), wide = ws[ws.length >> 1] || 0; if (!wide) return;
  const prose = l => l.h > size * .93 && l.x1 - l.x > wide * .8 && (l.t.match(/[\p{L}\s]/gu) || []).length / l.t.length > .85;
  for (let i = 0; i < lines.length; i++) {
    const c = lines[i]; if (!/^table\s+(?:\d{1,2}|[IVX]{1,5})[.:]?$/i.test(c.t)) continue;
    let e = i + 1; for (; e < lines.length; e++) { const l = lines[e]; if (l.p !== c.p || l.y < c.y - 2 || prose(l) || RX.known.test(l.t) || RX.ref.test(l.t) || RX.app.test(l.t) || l.head && RX.num.test(l.t) && l.h > size * .97 && l.font !== c.font) break; }
    for (let k = i; k < e; k++) { lines[k].table = true; lines[k].small = true; lines[k].head = false; }
    i = e - 1;
  }
}
// Tek başına duran bölüm numaraları: ortalanmış "I", "II", "III"
// grafiğin altındaki renk açıklaması ("Baltic  VOC  Rest"): "Fig. 1." yazısının hemen üstünde yan yana duran kısa sözcükler
function markLegends(lines, font) {
  lines.forEach((c, i) => {
    if (!/^fig(?:ure|\.)?\s*\d/i.test(c.t)) return; const got = [];
    for (let k = i - 1; k >= 0 && lines[k].p === c.p && lines[k].t.length < 40 && lines[k].font !== font && c.y - lines[k].y < c.h * 6 && c.y > lines[k].y; k--) got.push(lines[k]);
    if (got.length > 1 && got.some((l, k) => k && Math.abs(l.y - got[0].y) < 2)) got.forEach(l => { l.note = true; });
  });
}
function markRomans(lines) {
  const got = []; lines.forEach((l, i) => {
    if (l.table || l.note || !/^[IVX]{1,5}\.?$/.test(l.t)) return; const q = lines[i - 1], n = lines[i + 1]; if (!n || n.p !== l.p || n.y <= l.y) return;
    if ((!q || q.p !== l.p || q.y > l.y || l.y - q.y > l.h * 1.7) && n.y - l.y > l.h * 1.3 && l.x > n.x + (n.x1 - n.x) * .25) got.push(l);
  });
  if (new Set(got.map(l => l.t.replace('.', ''))).size > 1) got.forEach(l => { l.head = l.roman = true; l.small = false; });
}
// Kayıtlı punto gerçek olmayabilir (Type 3 yazı tiplerinde 120 gibi): satır aralığına göre ölçekle
function realSize(lines) {
  const d = [], h = []; lines.forEach((l, i) => { const q = lines[i - 1]; if (q && q.p === l.p && l.t.length > 30 && q.t.length > 30 && l.y > q.y && l.y - q.y < l.ph * .06) { d.push(l.y - q.y); h.push(l.h); } });
  if (d.length < 8) return; const m = a => a.sort((x, y) => x - y)[a.length >> 1], dy = m(d), hh = m(h); if (hh > dy * 1.7) lines.forEach(l => { l.h *= dy / 1.2 / hh; });
}
// Taranmış belgede bazı sayfaların tamamı daha küçük puntoyla kaydedilir. Satır aralığı aynıysa punto da aynıdır.
function evenPages(lines, size) {
  const m = a => a.sort((x, y) => x - y)[a.length >> 1] || 0, by = {}; lines.forEach(l => (by[l.p] ||= []).push(l));
  const gaps = (L, h) => { const o = []; L.forEach((l, i) => { const q = L[i - 1]; if (q && l.t.length > 30 && q.t.length > 30 && Math.abs(l.h - h) < h * .04 && Math.abs(q.h - h) < h * .04 && l.y > q.y && l.y - q.y < h * 3) o.push(l.y - q.y); }); return o; };
  const lead = m(gaps(lines, size)); if (!lead) return;
  for (const p in by) {
    const L = by[p], c = {}; L.forEach(l => { if (l.t.length > 30) c[l.h] = (c[l.h] || 0) + 1; }); const [h, n] = Object.entries(c).sort((a, b) => b[1] - a[1])[0] || []; if (!(n > 9) || !(h > size * .85 && h < size * .97)) continue;
    if (L.filter(l => l.t.length > 30 && l.h >= size * .97 && l.h < size * 1.1).length > 2) continue; const g = gaps(L, +h); if (g.length > 6 && Math.abs(m(g) - lead) < lead * .04) L.forEach(l => { l.h *= size / h; });
  }
}
// Parçalanmış ve yapışmış satırlar: "1" + "Introduction", "3 An Improved" + "Algorithm", "IntroductionThis paper", "...ends here.Keywords: a, b"
function mendRows(lines) {
  const out = [], LONE = /^(?:\d{1,2}(?:\.\d{1,2}){0,3}\.?|[IVX]{1,5}\.)$/, row = (a, b) => b && a.p === b.p && Math.abs(a.y - b.y) < a.h * .45 && b.x >= a.x1 - 2;
  for (let i = 0; i < lines.length; i++) {
    let l = lines[i];
    const lone = LONE.test(l.t), num = !lone && l.t.length < 80 && /^(?:\d{1,2}(?:\.\d{1,2}){0,3}|[IVX]{1,5})\.?\s+\p{Lu}\p{L}/u.test(l.t);
    if (lone || num) {
      const got = []; let j = i + 1; while (row(lines[j - 1], lines[j]) && got.length < 6) got.push(lines[j++]);
      const fits = got.length && got.every((g, k) => g.x - (k ? got[k - 1] : l).x1 < l.h * (lone && !k ? 6 : 4) && Math.abs(g.h - l.h) < l.h * .15 && !/\d/.test(g.t) && /\p{L}{2}/u.test(g.t) && (k || !lone || /^\p{Lu}/u.test(g.t))) && got.reduce((n, g) => n + g.t.length, 0) < 110 && (lone || got.every(g => g.font === l.font));
      if (fits) { const e = got[got.length - 1]; l = { ...l, t: [l, ...got].map(g => g.t).join(' '), x1: e.x1, font: lone ? got[0].font : l.font, h: lone ? got[0].h : l.h }; out.push(l); i = j - 1; continue; }
    }
    const kw = l.t.match(/^(.{12,}[.!?]["'”’)]?)\s*((?:key\s?-?words?(?: and phrases)?|index terms)\s*[:.—–-].*)$/i), intro = !kw && l.t.match(/^((?:1\.?|I\.)\s+I\s?n\s?t\s?r\s?o\s?d\s?u\s?c\s?t\s?i\s?o\s?n)\s?(\p{Lu}\p{Ll}.{25,})$/iu);
    if (kw) { const c = l.x + (l.x1 - l.x) * kw[1].length / l.t.length; out.push({ ...l, t: kw[1], x1: c }, { ...l, t: kw[2], x: c }); continue; }
    if (intro && /^\p{Lu}/u.test(intro[2])) { out.push({ ...l, t: intro[1].replace(/^(\S+\s+)(.*)$/, (m, a, b) => a + b.replace(/\s/g, '')), glued: true, y: l.y - l.h * 1.6 }, { ...l, t: intro[2] }); continue; }
    out.push(l);
  }
  return out;
}
// Bölüm başlıkları. Numaralılar bir zincir oluşturur (1, 2, 2.1, 3...): sıradaki numara eksikse metinde aranır, sıraya uymayan tablo/liste satırı elenir.
// Numarasızlar: önceki paragraf bitmiş, kendisi kısa ve noktasız, ardından yeni bir paragraf başlıyor.
const ROMAN = t => { const v = { I: 1, V: 5, X: 10 }; let n = 0; for (let i = 0; i < t.length; i++) n += v[t[i]] < (v[t[i + 1]] || 0) ? -v[t[i]] : v[t[i]]; return n; };
const NOHEAD = /\bibid\b|\bpp?\.\s?\d|https?:|www\.|@|[=<>{}]|^(?:figure|fig\.?|table|box|algorithm|listing|theorem|lemma|proof|definition|corollary|proposition|example|exhibit|chart|panel|map|plate|scheme|equation|step|case|q|hypothesis|h)\s*\.?\s*\d|^(?:sources?|notes?|figure|table)\s*[:.]|\(\d{4}[a-z]?\)$|^(?:for example|e\.g\.)/iu;
function findHeads(lines, size, font, fp) {
  const half = l => l.x1 < l.pw / 2 + 8 ? 0 : l.x > l.pw / 2 - 8 ? 1 : 2, cnt = {}; lines.forEach(l => { const c = cnt[l.p] ||= [0, 0, 0]; if (l.t.length > 20) c[half(l)]++; });
  const pages = Object.values(cnt), twin = pages.filter(c => c[0] > 8 && c[1] > 8).length > pages.length * .5, side = l => { const c = cnt[l.p]; return c[0] > 8 && c[1] > 8 || twin && c[2] < c[0] + c[1] ? half(l) : 3; }, near = (a, b) => b && a.p === b.p && (side(a) === side(b) || side(a) === 2 || side(b) === 2);
  const ratio = t => (t.match(/\p{L}/gu) || []).length / t.replace(/\s/g, '').length, med = a => a.sort((x, y) => x - y)[a.length >> 1] || 0;
  const full = l => !l.table && !l.note && l.h > size * .9 && l.h < size * 1.12 && l.t.length > 25 && ratio(l.t) > .75;
  const wide = med(lines.filter(l => full(l) && l.t.length > 30).map(l => l.x1 - l.x)) || 300, dys = [];
  lines.forEach((l, i) => { const q = lines[i - 1]; if (q && near(l, q) && full(l) && full(q) && l.y > q.y && l.y - q.y < size * 3) dys.push(l.y - q.y); });
  const lead = med(dys) || size * 1.2, prose = l => l && full(l) && l.x1 - l.x > wide * .6;
  const up = i => { const l = lines[i], q = lines[i - 1]; return q && near(l, q) && l.y > q.y + 1 ? l.y - q.y : null; }, down = i => { let j = i + 1; while (lines[j]?.note && lines[j].p === lines[i].p) j++; const l = lines[i], n = lines[j]; return n && near(l, n) && n.y > l.y + 1 ? [n, n.y - l.y, j] : [null, null, j]; };
  const row = i => { const l = lines[i]; for (let k = -10; k <= 10; k++) { const o = lines[i + k]; if (k && o && near(l, o) && Math.abs(o.y - l.y) < Math.max(o.h, l.h) * .45 && (o.x >= l.x1 - 1 || o.x1 <= l.x + 1) && !/^[\d.\s]{1,4}$/.test(o.t)) return true; } return false; };
  const caps = t => /\p{Lu}{3}/u.test(t) && !/\p{Ll}{2}/u.test(t), titled = t => { const w = t.split(/\s+/).filter(x => /^\p{L}{4,}/u.test(x) && !/^(?:from|with|after|before|into|over|under|upon|between|among|amid|during|through|about|against|towards?|without|within|across|beyond|than|that|versus)$/.test(x)); return caps(t) || w.length > 0 && w.filter(x => /^\p{Lu}/u.test(x)).length >= w.length * .75; };
  const mids = l => { const a = side(l) === 0 ? [l.pw * .07, l.pw * .5] : side(l) === 1 ? [l.pw * .5, l.pw * .93] : [0, l.pw]; return (a[0] + a[1]) / 2; };
  const left = {}; lines.forEach(l => { if (prose(l)) { const k = l.p + '|' + side(l); (left[k] ||= []).push(l.x); } }); for (const k in left) left[k] = left[k].sort((a, b) => a - b)[Math.floor(left[k].length * .15)];
  const edge = l => left[l.p + '|' + side(l)] ?? l.x, centred = l => l.x - edge(l) > wide * .08 && Math.abs((l.x + l.x1) / 2 - (edge(l) + wide / 2)) < wide * .07;
  const DONE = /[.!?]["'”’»)\]]*\s?(?:\[[\d,\s–-]+\]|\d{1,3}|[*†‡^]|[a-e])?["'”’]?$/, COLON = /:$/, before = i => { let k = i - 1; while (k >= 0 && (lines[k].note || lines[k].table)) k--; return lines[k]; };
  const style = l => l.font + '|' + Math.round(l.h * 2);
  const signs = (i, b = i) => { const l = lines[i], u = up(i), [n, d] = down(b); let s = 0; if (l.font !== font && (!n || n.font !== l.font)) s += 2; if (u === null || u > lead * 1.3) s++; if (d && d > lead * 1.15) s++; if (titled(l.t)) s++; if (l.x1 - l.x < wide * .6) s++; if (centred(l)) s++; if (Math.abs(l.h - size) > size * .05) s++; if (n && full(n) && n.x - edge(n) > size * .7 && n.x - edge(n) < size * 5 && (l.x - edge(l) < size * .5 || centred(l))) s++; return s; };
  // satır içi komşusu olan (tablo hücresi) ya da başlığa benzemeyen satırlar
  const old = new Set(lines.filter(l => l.head)); // eski kuralların buldukları
  lines.forEach((l, i) => { if (l.head && !l.roman && !l.glued && !l.cont && (NOHEAD.test(l.t) && !RX.known.test(l.t) || /^\p{Ll}/u.test(l.t) || row(i) || /^\p{Lu}{2,}\p{Ll}{1,2}$/u.test(l.t))) l.head = false; });
  const refAt = lines.findIndex(l => l.head && RX.ref.test(l.t));
  // numaralı zincir
  const cand = []; lines.forEach((l, i) => {
    if (l.note || l.table || l.t.length > 120 || row(i)) return;
    const m = l.t.match(/^(\d{1,2}(?:\.\d{1,2}){0,3})[.)]?\s+["'“‘]?(?:\p{Lu}|\d+\w*\s)/u), R = !m && l.t.match(/^([IVX]{1,5})[.:]?\s+["'“‘]?\p{Lu}/u) || l.roman && l.t.match(/^([IVX]+)/); if (!m && !R || /[,;:]$/.test(l.t) || /\p{Ll}{2}\.$/u.test(l.t) || NOHEAD.test(l.t.replace(/^\S+\s+/, ''))) return;
    if (l.cont) return; if (R && /^I\s/.test(l.t) && !l.roman && !l.head) return;
    const path = m ? m[1].split('.').map(Number) : [ROMAN(R[1])], s = signs(i); if (!l.head && s < 2) return; if (!l.head && refAt >= 0 && i > refAt && s < 4) return;
    const p = before(i); if (!l.head && l.font === font && p && !p.head && !DONE.test(p.t) && !COLON.test(p.t) && prose(p) && !(up(i) > lead * 1.3)) return;
    cand.push({ i, l, path, k: m ? 'a' : 'r', w: (l.head ? 2 : 0) + s * .5, st: style(l) });
  });
  const chain = k => {
    const c = cand.filter(x => x.k === k && x.path.length === 1).slice(0, 700), best = c.map(x => ({ v: x.w - (x.path[0] === 1 ? 0 : x.path[0] === 2 ? 1 : x.path[0] === 3 ? 4 : 99), from: -1 }));
    for (let b = 0; b < c.length; b++) for (let a = 0; a < b; a++) { const g = c[b].path[0] - c[a].path[0]; if (g < 1 || g > 2) continue; const v = best[a].v + c[b].w - (g - 1) * 3 + (c[a].st === c[b].st ? 1.5 : c[a].l.font === c[b].l.font || Math.abs(c[a].l.h - c[b].l.h) < .3 && c[b].l.h > size * 1.08 ? 0 : -2); if (v > best[b].v) best[b] = { v, from: a }; }
    let e = best.reduce((m, x, i) => x.v > (best[m]?.v ?? -1) ? i : m, -1), out = []; const v = best[e]?.v || 0; while (e >= 0) { out.unshift(c[e]); e = best[e].from; } return { out, v };
  };
  cand.forEach(x => { if (x.path[0] === 0 && x.path.length > 1) x.l.head = false; });
  const A = chain('a'), B = chain('r'), top = A.v >= B.v ? A.out : B.out, kind = A.v >= B.v ? 'a' : 'r', sure = top.length > 2 || top.length === 2 && top.every(x => x.l.head);
  if (sure) {
    const on = new Set(top.map(x => x.i)), last = top[top.length - 1], st = {}; top.forEach(x => { st[x.st] = (st[x.st] || 0) + 1; });
    top.forEach(x => { x.l.head = x.l.sec = true; x.l.small = false; });
    cand.forEach(x => { if (x.k === kind && x.path.length === 1 && !on.has(x.i) && x.l.head && !RX.known.test(x.l.t) && (x.path[0] <= last.path[0] && x.i < last.i || !st[x.st])) x.l.head = false; });
    // 2.1, 2.2: üst bölümüyle aynı numarayı taşımalı
    if (kind === 'a') { let sib = new Set(), at = null; for (const x of cand.filter(x => x.k === 'a')) {
      if (x.path.length === 1) { if (on.has(x.i)) { at = x.path[0]; sib = new Set(); } continue; }
      const key = x.path.join('.'), pre = [...x.path.slice(0, -1), x.path[x.path.length - 1] - 1].join('.');
      if (at !== null && x.path[0] !== at) { if (x.path[0] < 1 || x.path[0] > last.path[0] + 1) x.l.head = false; if (x.l.head) sib.add(key); continue; }
      if (at === null) continue;
      if (/\p{L}{3}[.!?]\s+\p{Lu}/u.test(x.l.t) && x.l.x1 - x.l.x > wide * .85) continue; // satır içinde başlayan metin
      if (!x.l.head && signs(x.i) >= 3 && (x.path[x.path.length - 1] === 1 || sib.has(pre))) { x.l.head = true; x.l.small = false; }
      if (x.l.head) { sib.add(key); x.l.sec = true; }
    } }
  }
  // numarasız başlıklar: ilk sayfada ancak metin başladıktan sonra (yazar adları başlık sanılmasın)
  let body = lines.findIndex((l, i) => prose(l) && prose(lines[i + 1]) && prose(lines[i + 2])); if (body < 0) return;
  const lab = lines.findIndex(l => RX.abs.test(l.t)), from = lab >= 0 && lab < body ? lab : body; // "Abstract" yazıyorsa metnin hemen üstündeki ilk başlık da aranır
  for (let i = lines.length - 1; i > from; i--) {
    const l = lines[i]; if (l.head || l.note || l.table || l.t.length < 4 || l.t.length > 100 || refAt >= 0 && i > refAt && !(l.h > size * .97 && l.font !== font)) continue;
    if (l.h < size * .9 || l.h > size * 1.6 || /[.,;:]$/.test(l.t) || !/^["'“‘]?[\p{Lu}\d]/u.test(l.t) || !/\p{L}{3}/u.test(l.t) || ratio(l.t) < .8 || l.t.includes(';') || l.t.split(' ').length > 16 || NOHEAD.test(l.t) || /^\d/.test(l.t) && !/^\d{3,}/.test(l.t) || RX.abs.test(l.t) || RX.kw.test(l.t)) continue;
    let b = i, [n, d, j] = down(i); if (row(i)) continue;
    const styled = x => x.font !== font || caps(x.t) || centred(x);
    while (n && b - i < 2 && !n.head && !n.note && n.font === l.font && Math.abs(n.h - l.h) < l.h * .06 && d < Math.max(lead * 1.15, l.h * 1.5) && styled(l) && styled(n) && !/[.,;:]$/.test(n.t) && (caps(l.t) === caps(n.t)) && n.x1 - n.x < wide * .9) { b = j; [n, d, j] = down(b); }
    if (i < body && !(j === body && (l.font !== font || caps(l.t)))) continue;
    if (!n || d > lead * 4 || n.table || !(prose(n) && /^["'“‘(\[]?[\p{Lu}\d]/u.test(n.t) || n.head && !RX.ref.test(n.t) && (n.font !== l.font || Math.abs(n.h - l.h) > .3 || /^\d/.test(n.t)))) continue;
    if (l.font !== font && n.font === l.font && !n.head) continue; // aynı yazı tipiyle süren metin
    const p = before(i), u = up(i), s = signs(i, b); if (!p) continue;
    const done = p.head || DONE.test(p.t), apart = u === null || u > lead * 1.6; if (!done && !(apart && !prose(p) && s >= 5)) continue;
    if (s < (done && Math.abs(p.h - size) < size * .1 && ratio(p.t) > .7 || p.head ? 3 : 4) || p.head && p.font === l.font && Math.abs(p.h - l.h) < .3 && s < 5) continue;
    if (l.x1 - l.x > wide * .9 && l.font === font && !caps(l.t)) continue;
    if (/\p{L}{3}[.!?]\s+["“]?\p{Lu}/u.test(l.t) || b === i && l.x1 - l.x > wide * .8 && d < lead * 1.2 && !caps(l.t) && !n.head && !titled(l.t.split(' ').slice(-4).join(' '))) continue; // kalın başlayıp aynı satırda süren paragraf
    if (RX.kw.test(p.t) || /(?:-|\s(?:the|an?|of|in|on|at|and|or|for|to|by|with|from|is|are))$|%/i.test(lines[b].t)) continue;
    for (let k = i; k <= b; k++) if (!lines[k].note) { lines[k].head = true; lines[k].small = false; if (k > i) lines[k].cont = true; }
  }
  // ikinci satıra taşan başlık
  lines.forEach((l, i) => {
    if (!l.head || l.roman || l.glued) return; const [n, d, j] = down(i); if (!n || j !== i + 1 || n.head && (RX.num.test(n.t) || RX.known.test(n.t)) || n.note || n.table || /[.:]$/.test(l.t) || d > Math.max(l.h, n.h) * 1.55 || l.t.length < 15) return;
    if (n.font !== l.font && !(Math.abs(n.h - l.h) < .3 && l.h > size * 1.1) || Math.abs(n.h - l.h) > l.h * (caps(l.t) && caps(n.t) ? .3 : .06) || /[.,;:]$/.test(n.t) || n.x1 - n.x > wide * .95 && !caps(n.t)) return;
    const [m, d2] = down(j), word = (n.x1 - n.x) * n.t.split(' ')[0].length / n.t.length, overflow = l.x1 + word + l.h * .3 > edge(l) + wide * .97 || centred(l) && centred(n) || n.x > l.x + l.h * .8;
    if (!overflow && !n.head || !(l.font !== font || caps(l.t) && caps(n.t) || !m || d2 > d * 1.3) || m && !m.head && m.font === n.font && Math.abs(m.h - n.h) < .3 && d2 < d * 1.12) return;
    n.head = n.cont = true; n.small = false;
  });
}
// Künyeli kapak: "Title: ... / Author: ... / Source: ... / Published by: ..."
const TLAB = /^(?:(?:article|paper|chapter|essay|report|document) )?title\s*:/i, LAB = /^(?:(?:article|paper|chapter|essay|report|document|book|journal) )?(?:title|sub-?title|authors?|author\(s\)|editors?|editor\(s\)|source|journal|publication|published(?: by| in| on)?|publisher|date|year|volume|vol|issue|pages?|pp|doi|issn|isbn|(?:stable |permanent )?(?:url|link)|abstract|summary|key\s?-?words?|citation|to cite[^:]{0,30}|language|affiliation|institution|copyright|license|accessed)\s*:/i;
function titleRecord(pg) {
  const a = pg.findIndex(l => TLAB.test(l.t)); if (a < 0) return null;
  const others = pg.map((l, i) => i !== a && Math.abs(i - a) < 14 && /^(?:author|source|journal|publi|editor|doi|date|volume|citation)/i.test(l.t) && LAB.test(l.t) ? i : -1).filter(i => i >= 0);
  if (!others.length) return null; // yanında yazar/kaynak satırı yoksa künye değildir
  const got = [pg[a].t.replace(TLAB, '').trim()].filter(Boolean); let e = a + 1;
  for (; e < pg.length && got.length < 6; e++) { const l = pg[e], q = pg[e - 1]; if (LAB.test(l.t) || got.length && l.y - q.y > Math.max(l.h, q.h) * 2.6) break; got.push(l.t); }
  const title = got.join(' ').trim(); return title.length > 5 && title.length < 400 ? { title, last: pg[Math.max(e - 1, ...others)] } : null;
}
function skipCovers(lines, size) {
  let fp = lines[0]?.p ?? 0, title = '', sure = false; const last = lines[lines.length - 1]?.p ?? 0;
  let authors = '';
  for (let k = 0; k < 3 && fp < last; k++) {
    // kapakta yazılma sırası karışık olabilir: yukarıdan aşağı diz
    const pg = lines.filter(l => l.p === fp).sort((a, b) => a.y - b.y || a.x - b.x), nx = lines.filter(l => l.p === fp + 1), ab = L => L.findIndex(l => RX.abs.test(l.t)), here = ab(pg), next = ab(nx), js = pg.some(l => /stable url:|jstor/i.test(l.t));
    if (!nx.length || here >= 0 && next < 0 && pg.slice(here).reduce((n, l) => n + l.t.length, 0) > 500 && !js) break;
    const rec = titleRecord(pg); if (rec && !js && here < 0 && pg.reduce((n, l) => n + l.t.length, 0) < 1800) { title = rec.title; sure = true; const n = pg.find(l => /^authors?(?:\(s\))?\s*:/i.test(l.t)); if (n) authors = n.t.replace(/^[^:]*:/, ''); fp++; continue; }
    const sign = pg.some(l => COVER.test(l.t)), chars = pg.reduce((n, l) => n + l.t.length, 0), wide = l => l.t.split(' ').length > 2;
    const big = L => { const c = L.filter(l => !COVER.test(l.t) && !FRONT.test(l.t) && l.t.split(' ').length > 1), mx = Math.max(0, ...c.map(l => l.h)), a = L.findIndex(l => l.h === mx && c.includes(l)); let b = a; while (L[b + 1] && Math.abs(L[b + 1].h - mx) < mx * .03 && b - a < 5) b++; return a >= 0 && mx > size * 1.15 ? L.slice(a, b + 1).map(l => l.t).join(' ') : ''; };
    if (!sign) { // imzasız kapak: az yazı var, asıl başlık sonraki sayfada
      const top = nx.filter(l => l.y < l.ph * .6), t0 = big(pg), t1 = big(top);
      const plain = here < 0 && chars < 1500 && (next > 0 && next < 45 && nx.slice(0, next).some(l => l.h > size * 1.15 && wide(l)) || t1.split(' ').length > 2 && t0 && nx.reduce((n, l) => n + l.t.length, 0) > 1500 && share(bag(t1), bag(t0)) >= .6 && share(bag(t0), bag(t1)) >= .6 || chars < 600 && t1.split(' ').length > 2 && (!t0 || /journal|university|volume|\bvol\b|proceedings|institute|\bpress\b|repository|library|issn|review of/i.test(t0)));
      if (k || !plain) break;
    }
    const lab = re => pg.findIndex(l => re.test(l.t)), ct = lab(TLAB), au = lab(/^(?:(?:chapter |report |book )?(?:author|editor)\(s\)|reviewed work\(s\)|source):/i);
    if (js) { const n = lab(/author\(s\):/i); if (n >= 0) authors = pg[n].t.replace(/^.*?\(s\):/, ''); }
    if (js && ct >= 0) { let e = ct + 1; while (pg[e] && !/^[\p{L}() ]{4,24}:/u.test(pg[e].t) && e - ct < 5) e++; title = pg.slice(ct, e).map(l => l.t).join(' ').replace(/^[^:]*:\s*/, ''); sure = true; }
    else if (js && au > 0) {
      let a = au - 1; while (a > 0 && Math.abs(pg[a - 1].h - pg[au - 1].h) < pg[au - 1].h * .06 && pg[a].y - pg[a - 1].y < pg[a].h * 2.2) a--;
      const seen = bag(nx.slice(0, 60).map(l => l.t).join(' ')); while (a < au - 1 && share(bag(pg[a].t), seen) < .3 && share(bag(pg.slice(a + 1, au).map(l => l.t).join(' ')), seen) >= .6) a++; // yayıncı adı satırı
      title = pg.slice(a, au).map(l => l.t).join(' '); sure = true;
    } else if (!title) title = big(pg);
    fp++;
  }
  return { fp, title: title.replace(/(\p{L})- (?!(?:and|or|und|to|versus|vs)\b)(\p{Ll})/gu, '$1$2').trim(), sure, authors };
}
// Elsevier düzeni: sayfanın başında dergi bandı ("Contents lists available at ScienceDirect", dergi adı, "journal homepage") durur ve
// dergi adı çoğu kez makale adından iridir. Makale adı bandın altındaki iri yazıdır; onun altında ARTICLE INFO (Keywords) ile ABSTRACT yan yanadır.
const BAND = /^contentslists?available|journalhomepage|^(?:availableonlineat:?)?(?:https?:\/\/)?(?:www\.)?sciencedirect(?:\.com)?$|^science.?direct.?$|elsevier\.(?:com|nl)\/(?:locate|wps|inca)|^elsevier$/;
const CITE = /^(\p{Lu}[^\d]{4,90}?),?\s+(?:vol\.?\s*)?[A-Z]?\d{1,4}\s*(?:\([\d–/-]{1,7}\)\s*)?\((?:19|20)\d\d\)\s*\S*\d/u;
const COPY = /(?:^|\s+)(?:\(c\)|[^\s\d.!?]{1,2})?\s?(?:19|20)\d\d\s+(?:The Authors?\.?\s*)?(?:Published by\s+)?(?:Elsevier|Academic Press)(?=[\s.,]*(?:$|B\.? ?V|Ltd|Inc|Science|Gmbh|Masson|SAS|Editora|Espa|on behalf|All rights|This is|\()).{0,160}$/i;
function masthead(lines, fp, size) {
  const pg = lines.filter(l => l.p === fp), sq = l => l.t.replace(/\s/g, '').toLowerCase(), sign = pg.filter(l => l.y < l.ph * .35 && BAND.test(sq(l)));
  if (!sign.length) return null;
  let low = Math.max(...sign.map(l => l.y)) + 2; const mid = l => (l.x + l.x1) / 2, cl = sign.find(l => /^contentslist/.test(sq(l)));
  const cite = pg.find(l => l.y < l.ph * .2 && CITE.test(l.t)), J = cite && bag(cite.t.match(CITE)[1]), words = l => l.t.split(' ').length, edge = Math.min(...pg.map(l => l.x));
  const big = pg.filter(l => l.y > low && l.y < l.ph * .6 && l.h > size * 1.15 && /\p{L}{2}/u.test(l.t)).sort((a, b) => a.y - b.y);
  // bandın son satırı okunmamışsa dergi adı altta kalır: künyedeki adla aynıysa ya da "Contents lists" satırıyla ortalıysa banda aittir
  while (big.length > 1 && big[0].y - low < 60 && big[1].y - big[0].y > big[0].h * .5 && (J && share(bag(big[0].t), J) > .99 || cl && Math.abs(mid(big[0]) - mid(cl)) < 6 && big[0].y - cl.y < 60 && (Math.abs(mid(big[1]) - mid(cl)) > 12 || big[1].x < edge + 4 && big[0].x > edge + 20))) low = big.shift().y + 2;
  if (!big.some(l => words(l) > 1)) return null;
  // ARTICLE INFO ile ABSTRACT yan yana
  const ab = pg.find(l => l.y > big[0].y && /^(?:abstract|summary)$/.test(sq(l))), info = pg.find(l => l.y > big[0].y && /^article(?:info(?:rmation)?|history:?)?$/.test(sq(l))), two = ab && info && ab.x > info.x + 60 && Math.abs(ab.y - info.y) < 45;
  const top = two ? Math.min(ab.y, info.y) - 3 : ab ? ab.y - 3 : 0, mx = Math.max(...big.map(l => l.h)), byRow = L => { const rows = []; [...L].sort((a, b) => a.y - b.y).forEach(l => { const r = rows[rows.length - 1]; if (r && l.y - r[0].y < Math.max(l.h, r[0].h) * .5) r.push(l); else rows.push([l]); }); return rows.flatMap(r => r.sort((a, b) => a.x - b.x)); };
  const front = byRow(pg.filter(l => l.y > low && (top ? l.y < top : Math.abs(l.h - mx) < mx * .03))); let left = [], right = [];
  if (two) {
    const under = pg.filter(l => l.y > ab.y + 3); let end = Math.min(Infinity, ...under.filter(l => l.x < ab.x - 20 && (l.x1 > ab.x + 10 || INTRO.test(l.t) || RX.num.test(l.t))).map(l => l.y));
    const last = Math.max(ab.y, ...under.filter(l => l.x > ab.x - 14 && l.x < ab.x + 24 && l.y < end).map(l => l.y)); end = Math.min(end, ...under.filter(l => l.x < ab.x - 20 && l.y > last + 3 && l.h > size * .96).map(l => l.y));
    const zone = pg.filter(l => l.y >= top && l.y < end - 2), byY = (a, b) => a.y - b.y; left = zone.filter(l => l.x < ab.x - 14).sort(byY); right = zone.filter(l => l.x >= ab.x - 14 && (l.y < last + 1 || COPY.test(l.t))).sort(byY);
    // dar sütunda alt satıra taşan anahtar kelime
    left.forEach((l, i) => { const q = left[i - 1]; if (q && l.y - q.y < q.h * 1.9 && q.x1 - q.x > (ab.x - info.x) * .5 && q.x1 + (l.x1 - l.x) * l.t.split(' ')[0].length / l.t.length + q.h * .3 > ab.x - 12) l.wrap = true; });
  }
  const put = new Set([...front, ...left, ...right]);
  return { title: Math.min(...front.map(l => l.y)), end: top || null, lines: [...put, ...pg.filter(l => l.y > low && !put.has(l)), ...lines.filter(l => l.p !== fp)] };
}
// "Abstract" yazmayan makalede özet: başlıktan sonra, ilk bölüm başlığından önce gelen başlıksız kısa yazı.
// Bir bölüm başlığının (Introduction...) altındaki yazı hiçbir zaman özet sayılmaz. İlk üç sayfada yeni bir başlık (ya da Keywords) gelmiyorsa
// başlıksız yazı makalenin kendi girişidir; başlık gelse de yazı uzunsa ve özet ayrı dizilmemişse yine giriştir.
function opening(lines, from, { size, font, fp, used, authors }) {
  const mid = a => [...a].sort((x, y) => x - y)[a.length >> 1] || 0, who = bag(authors), dys = [], ws = [];
  lines.forEach((l, i) => { const p = lines[i - 1]; if (p && p.p === l.p && l.y > p.y && l.y - p.y < size * 3) dys.push(l.y - p.y); if (l.p > fp && l.t.length > 30) ws.push(l.x1 - l.x); });
  const lead = mid(dys) || size * 1.2, wide = ws.sort((a, b) => a - b)[Math.floor(ws.length * .8)] || 0;
  const place = /universit|department|college|institut|school|\bpress\b|\bby\b|@|\d{4,}/i, note = l => l.y > l.ph * .62 && (l.h < size * .93 || l.y > l.ph * .82) && /^(?:[*†‡§]|\d{1,2}[.)]?\s?\p{L}|[a-d]\s)/u.test(l.t);
  const paras = []; let cur = null, ended = false, names = 0, foot = -1, unit = 1, long = null; // iki sütunlu makalede her sütun ayrı bir sayfa sayılır
  const good = p => p && p.n >= 150;
  for (let i = from; i < lines.length && lines[i].p <= fp + 2 && i < from + 420; i++) {
    const l = lines[i], q = lines[i - 1], nx = lines[i + 1]; if (used.has(i)) { if (paras.some(good)) { ended = 'intro'; break; } cur = null; continue; } if (l.note || l.table) continue;
    if (l.t.length > 25) { if (long && (long.p !== l.p || l.y < long.y - size * 2 && l.x > long.x + l.pw * .25)) unit++; long = l; } if (unit > 3) break;
    if (foot === l.p && l.y > l.ph * .62) continue; if (note(l)) { foot = l.p; continue; }
    const dy = q && q.p === l.p ? l.y - q.y : null, room = dy === null || dy < 0 || dy > lead * 1.35, alone = room && (!nx || nx.p !== l.p || nx.y - l.y > lead * 1.2 || nx.y < l.y || Math.abs(nx.h - l.h) > l.h * .12), short = l.t.length < 80 && !/[.,;:]$/.test(l.t.replace(/^[\dIVX]+\.$/, ''));
    if (short && (RX.known.test(l.t) || RX.ref.test(l.t) || RX.num.test(l.t) || alone && /^(?:[IVX]{1,4}|\d)\.?$/.test(l.t))) { ended = INTRO.test(l.t) ? 'intro' : true; break; }
    const caps = /\p{Lu}{3}/u.test(l.t) && !/\p{Ll}/u.test(l.t);
    if (short && alone && (l.head || caps) && l.t.length > 3) {
      if (paras.some(good)) { ended = true; break; }
      const name = place.test(l.t) || (who.size ? share(bag(l.t), who) >= .5 : names++ < 2); if (!name) { ended = true; break; } cur = null; continue;
    }
    if (short && alone && dy !== null && l.font !== font && l.t.length > 3 && l.t.split(' ').length < 14 && paras.some(good) && nx?.font !== l.font) { ended = true; break; }
    const start = !cur || room || Math.abs(l.h - q.h) > size * .13 || q.t.length > 10 && /[.!?]["'”)]?$/.test(q.t) && l.x - q.x > size * .7 && l.x - q.x < size * 5;
    if (start && !(cur && dy !== null && dy < 0 && !/[.!?]["'”)]?$/.test(q.t)) && !(cur && dy === null && !/[.!?]["'”)]?$/.test(q.t) && Math.abs(l.h - q.h) < size * .13)) { cur = { idx: [], n: 0 }; paras.push(cur); }
    cur.idx.push(i); cur.n += l.t.length + 1;
  }
  const bad = /@|\breceived\b|\bdisclaim|\bwarrant(?:y|ies)\b|copyright|©|all rights reserved|\b(?:thank|grateful|indebted|gratitude)\b|\bis (?:an? |the )?(?:\w+ ){0,3}(?:professor|lecturer|director|fellow|student|economist|researcher)\b|\btrademarks?\b|^\W*(?:to cite|citation:|source:)/i;
  let c = paras.filter(good).map(p => ({ ...p, text: join(p.idx.map(k => lines[k])).text })).filter(p => /[.!?]/.test(p.text) && (p.text.match(/\p{L}/gu) || []).length / p.text.length > .65 && !/\.{6}/.test(p.text) && !bad.test(p.text.slice(0, 260)));
  if (!c.length || !ended) return null;
  // ayrı dizilmiş mi: kendisinden sonraki paragrafa göre küçük, dar ya da başka yazı tipi (sayfalar arası tarama farkına aldanma)
  const feat = (L) => ({ h: mid(L.map(l => l.h)), w: Math.max(...L.map(l => l.x1)) - Math.min(...L.map(l => l.x)), f: L.filter(l => l.font === font).length / L.length, n: L.length });
  const differs = (p, q) => {
    const P = p.idx.map(k => lines[k]), all = q.idx.map(k => lines[k]), same = all.filter(l => l.p === P[P.length - 1].p), Q = same.length ? same : all, a = feat(P), b = feat(Q);
    return a.h < b.h * (same.length ? .95 : .88) || P.length > 2 && b.n > 1 && a.w < b.w * .93 || a.f < .2 && b.f > .8;
  };
  const rest = paras.filter(p => p.n >= 60), at = p => rest.findIndex(q => q.idx[0] === p.idx[0]), total = rest.filter(p => p.idx[0] >= c[0].idx[0]).reduce((n, p) => n + p.n, 0);
  let take = null;
  for (let k = 0; k < c.length && !take; k++) { const nx = rest[at(c[k]) + 1]; const all = c.slice(0, k + 1); if (nx && differs(c[k], nx) && all.filter(p => differs(p, nx)).reduce((n, p) => n + p.n, 0) > all.reduce((n, p) => n + p.n, 0) * .5) take = all; } // araya giren küçük puntolu alıntı, öncesini özet yapmaz
  if (!take || take.reduce((n, p) => n + p.n, 0) > 3000) { const other = c.every(p => feat(p.idx.map(k => lines[k])).f < .2); if (total > (ended === 'intro' || other ? 3000 : 1800)) return null; take = c; } // Introduction ya da Keywords'ün hemen önündeki yazı uzun da olsa özettir
  while (take.length > 1 && take.reduce((n, p) => n + p.n, 0) > 3000) take.pop();
  if (take[0].n > 3000) return null;
  // aradaki ve hemen önceki kısa paragraflar da özete aittir
  const a0 = take[0].idx[0], z0 = take[take.length - 1].idx.at(-1), F = lines[a0], fits = p => p.idx.every(k => lines[k].font === F.font && Math.abs(lines[k].h - F.h) < F.h * .05);
  let part = paras.filter(p => p.idx[0] >= a0 && p.idx.at(-1) <= z0); const pre = paras[paras.findIndex(p => p.idx[0] === a0) - 1]; if (pre && pre.n > 40 && pre.idx.length > 1 && fits(pre) && /[.!?]["'”’)]?$/.test(lines[pre.idx.at(-1)].t) && lines[pre.idx[0]].p === F.p) part.unshift(pre);
  if (part.reduce((n, p) => n + p.n, 0) > 3000 || !part.every(fits)) part = take;
  return { text: part.map(p => join(p.idx.map(k => lines[k])).text).join(' '), idx: part.flatMap(p => p.idx) };
}
// Taramada bozulmuş etiketler: "ABSTRAC T.", "A B S T R A C T", "ABSTRAGT", "KEY WORDS:" -> doğru yazım
const LABELS = ['ABSTRACT', 'KEYWORDS', 'SUMMARY'];
function near(a, b) { // en çok bir harf farkı
  if (a === b) return true; if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++; let x = a.length, y = b.length; while (x > i && y > i && a[x - 1] === b[y - 1]) { x--; y--; } return x - i <= 1 && y - i <= 1;
}
function fixLabel(t) {
  const lone = t.length < 22;
  for (const exact of [true, false]) for (const w of LABELS) for (const n of exact ? [w.length] : [w.length, w.length + 1, w.length - 1]) { // boşlukları atlayarak n harf al
    let i = 0, k = 0, got = ''; while (i < t.length && k < n) { const c = t[i++]; if (/[\p{L}\d|!]/u.test(c)) { got += c; k++; } else if (!/[\s'’`.,-]/.test(c)) break; }
    const G = got.toUpperCase().replace(/0/g, 'O').replace(/[1|!]/g, 'I').replace(/5/g, 'S'); if (k < n || !(exact ? G === w : near(G, w))) continue;
    const rest = t.slice(i), caps = (got.match(/\p{Lu}/gu) || []).length; if (/^[\p{L}\d]/u.test(rest)) continue; // sözcük burada bitmiyor
    const mark = /^\s*[.:—–-]/.test(rest), alone = lone && !/\p{L}/u.test(rest);
    if (!alone && caps < n - 1 && !(mark && /^\p{Lu}/u.test(got) && (exact || !/\s/.test(t.slice(0, i))))) continue;
    if (!alone && !mark && !(exact && caps === n && /\s/.test(t.slice(0, i))) && !/^\s+[\p{Lu}'‘“"]/u.test(rest)) continue;
    return w[0] + w.slice(1).toLowerCase() + (alone ? '' : (mark ? '' : ':') + rest);
  }
  return t;
}
// Özetteki tarama hataları: "wayfinite" -> "way finite", "communica tion" -> "communication", "I65I" -> "1651", "cornmerce" -> "commerce".
// Kanıt yoksa dokunma: sözcük sözlükte yok, makalede başka yerde geçmiyor ve tek bir makul okunuş var.
let dict = null;
function setWords(packed) { // [sık, seyrek]; her sözcük: öncekiyle ortak harf sayısı + kalan
  if (dict || !packed) return; dict = packed.map(s => { const o = new Set(); let p = ''; for (const m of s.matchAll(/([A-Z\[-`])([a-z]*)/g)) { p = p.slice(0, m[1].charCodeAt(0) - 65) + m[2]; o.add(p); } return o; });
}
const TINY = new Set('a of in to by on as is it an or at we be no so he if do up us my'.split(' ')), PRE = /^(?:re|un|non|anti|counter|inter|intra|post|pre|sub|super|self|multi|micro|macro|over|under|out|down|up|after|fore|by|on|in|co|de|dis|mis|ex|pro|trans|bio|eco|neo|geo|semi|hyper|cyber|meta|para|proto|pseudo|quasi|ultra)$/, SUF = /^(?:like|wise|hood|ship|less|able|ible|ward|wards|man|men|ness|ism|ist|ists|isms|ing|ings|ed|er|ers|or|ors|al|ally|ly|ion|ions|ity|ment|ments|age|ages|ant|ants|ate|ates|est|ics|work|works|book|books|chain|ware|ability|puts|put|set|sets|time|point|points|plane|planes)$/;
const MIX = [['rn', 'm'], ['m', 'rn'], ['cl', 'd'], ['li', 'h'], ['ii', 'u'], ['vv', 'w'], ['tl', 'd'], ['ri', 'n'], ['1', 'l'], ['1', 'i'], ['0', 'o'], ['5', 's'], ['c', 'e'], ['e', 'c'], ['l', 'i'], ['i', 'l'], ['h', 'b'], ['b', 'h'], ['n', 'u'], ['u', 'n'], ['f', 's'], ['t', 'l'], ['o', 'c']];
const YEAR = t => { const y = t.replace(/[Il|i]/g, '1').replace(/[Oo]/g, '0'); return /^(?:1[4-9]\d\d|20[0-2]\d)$/.test(y) ? y : null; };
function mendText(text, all) {
  if (!text || !dict) return text;
  const [often, rare] = dict, base = w => w.toLowerCase().replace(/['’]s?$/, ''), known = w => { const b = base(w); return often.has(b) || rare.has(b) || /^[ai]$/.test(b); };
  const cnt = new Map(); for (const m of all.matchAll(/\p{L}+(?:['’]\p{L}+)?/gu)) { const b = base(m[0]); cnt.set(b, (cnt.get(b) || 0) + 1); }
  const seen = w => cnt.get(base(w)) || 0;
  // yıllar: harfe dönmüş rakamlar
  const years = t => t.replace(/(?<![\p{L}\d])[\dIl|iOo]{4}(?=s?(?![\p{L}\d]))/gu, m => /\d/.test(m) && /[^\d]/.test(m) && YEAR(m) || m);
  const flat = years(all.replace(/\s+/g, ' ')); let t = years(text);
  // son rakamı düşmüş yıl ("I65 Navigation Act"): makalenin kendisi aynı sözlerle tam yılı veriyorsa
  t = t.replace(/(?<![\p{L}\d])[Il]([5-9]\d)(?=\s+(\p{L}+(?:\s+\p{L}+)?))/gu, (m, d, next) => {
    const c = {}; for (const x of flat.matchAll(new RegExp('(?<!\\d)(1' + d + '\\d)\\s+' + next.replace(/\s+/g, '\\s+'), 'gi'))) c[x[1]] = (c[x[1]] || 0) + 1;
    if (/\s/.test(next)) for (const x of flat.matchAll(new RegExp(next.replace(/\s+/g, '\\s+') + '\\s+(?:of|in)\\s+(1' + d + '\\d)(?!\\d)', 'gi'))) c[x[1]] = (c[x[1]] || 0) + 1; // "the Navigation Act of 1651"
    const k = Object.keys(c); return k.length === 1 ? k[0] : m;
  });
  // bölünmüş sözcük: iki parçadan en az biri sözcük değil, birleşince sözcük
  t = t.replace(/(?<![\p{L}\d'’-])(\p{L}{1,14}) (\p{Ll}{2,14})(?![\p{L}\d'’-])/gu, (m, a, b) => known(b) && (known(a) || a.length < 2 || TINY.has(b) || a.length + b.length < 6) || TINY.has(a.toLowerCase()) && known(b) || a.length + b.length < 4 || !often.has((a + b).toLowerCase()) || /^\p{Lu}/u.test(a) && !often.has(a.toLowerCase()) && seen(a) > 1 ? m : a + b);
  return t.replace(/(?<![\p{L}\d'’/._:@%-])[\p{L}\d]{4,}(?![\p{L}\d/_@-]|[.:]\p{L})/gu, (w, at) => {
    const l = w.toLowerCase(); if (/^\d+\p{L}{0,2}$/u.test(w) || known(w) || seen(w) > 2) return w;
    const cap = /^\p{Lu}/u.test(w), start = at === 0 || /[.!?]["'”’)]*\s*$/.test(t.slice(0, at)); if (/^\p{Lu}{2,}/u.test(w)) return w;
    // yapışmış iki sözcük; ikincisi özel ad olabilir: ofSheffield
    const hump = w.match(/^(\p{Ll}+)(\p{Lu}\p{Ll}{2,})$/u); if (hump && known(hump[1]) && (TINY.has(hump[1].toLowerCase()) || hump[1].length > 2) && (known(hump[2]) || seen(hump[2]) > 1)) return hump[1] + ' ' + hump[2];
    if (cap && !start) return w; // özel ad
    const same = x => cap ? x[0].toUpperCase() + x.slice(1) : x, fix = new Set();
    for (const [a, b] of MIX) for (let i = l.indexOf(a); i >= 0; i = l.indexOf(a, i + 1)) { if (/\d/.test(a) && !/[a-z]/.test(l[i + 1] || '')) continue; const x = l.slice(0, i) + b + l.slice(i + a.length); if (often.has(x)) fix.add(x); }
    const pick = [...fix].sort((x, y) => seen(y) - seen(x)); if (l.length > 4 && pick.length && (pick.length === 1 && (seen(pick[0]) || l.length > 6) || seen(pick[0]) > 1 && seen(pick[0]) > 3 * (seen(pick[1] || '') || 0))) return same(pick[0]);
    if (cap) return w; const cut = []; if (/^[a-z]+$/.test(l)) for (let i = 1; i < l.length - 1; i++) {
      const a = l.slice(0, i), b = l.slice(i), small = TINY.has(a) || TINY.has(b); if (!(a.length < 3 ? TINY.has(a) : often.has(a)) || !(b.length < 3 ? TINY.has(b) : often.has(b)) || PRE.test(a) && !(TINY.has(a) && seen(b) > 1 && !/^(?:re|co|de)$/.test(a)) || SUF.test(b)) continue;
      const sa = seen(a), sb = seen(b);
      if (small ? TINY.has(a) ? b.length > 3 && sb && l.length > 6 : a.length > 4 && sa && /^(?:of|in|to|is|as)$/.test(b) : sa && sb && seen(w) < 2 && Math.max(a.length, b.length) > 4 && l.length > 8) cut.push([a, b, Math.min(sa, sb) + Math.min(a.length, b.length) * 2]);
    }
    cut.sort((x, y) => y[2] - x[2]); return cut.length ? same(cut[0][0] + ' ' + cut[0][1]) : w;
  }).replace(/(\p{L}) (['’])(?=[\s.,;:)]|$)/gu, '$1$2').replace(/(\p{L}) ([,.;:?!])(?=\s|$)/gu, '$1$2');
}
function parse(lines, isPdf) {
  lines.forEach(l => l.t = unspace(l.t.normalize('NFC').replace(/ﬁ/g, 'fi').replace(/ﬂ/g, 'fl').replace(/\u00ad/g, '').replace(/\b(?:([B-HJ-Z]|I(?= NTRO| MPLE| NTER)) (\p{Lu}{3,})|(A) (BSTRACT|CKNOWLEDG\w+|NALYSIS|PPROACH|LGORITHMS?|RCHITECTURE|PPENDIX))(?!\p{L})/gu, '$1$2$3$4')));
  hyph = new Set(); lines.forEach(l => { for (const m of l.t.matchAll(/(?<!\p{L})(\p{L}+)(?=(-\p{L}{3,}))/gu)) hyph.add((m[1] + m[2]).toLowerCase()); });
  lines.forEach(l => l.t = l.t.replace(/^(\d+(?:\.\d+)*)\s*\|\s*(?=\p{L})/u, '$1 '));
  let fp = 0, cover = null, ocr = false, band = null;
  if (isPdf) {
    lines = lines.filter(l => !STAMP.test(l.t) && !/^[_\s]{6,}$/.test(l.t)); realSize(lines); ocr = steady(lines);
    const hs = {}; lines.forEach(l => { const k = Math.round(l.h * 2) / 2; hs[k] = (hs[k] || 0) + l.t.length; });
    cover = skipCovers(lines, +Object.entries(hs).sort((a, b) => b[1] - a[1])[0]?.[0] || 10); const p0 = lines[0]?.p ?? 0; fp = cover.fp; if (fp > p0) lines = lines.filter(l => l.p >= fp); else cover = null;
    lines = dropContents(lines, fp);
    lines.forEach(l => { if (l.p <= fp + 2 && !RX.abs.test(l.t) && !RX.kw.test(l.t)) { const t = fixLabel(l.t); if (t !== l.t && /[\p{Lu}]{4}/u.test(l.t) && !/^(?:\S ){5}/.test(l.t)) ocr = true; l.t = t; } });
    band = masthead(lines, fp, +Object.entries(hs).sort((a, b) => b[1] - a[1])[0]?.[0] || 10); if (band) lines = band.lines;
    lines = mendRows(lines);
    const v = vocabOf(lines); lines.forEach(l => { l.t = respace(fixLigatures(l.t, v), v); });
    // dergi bandı: "journal homepage" ya da "Contents lists" satırına komşu iri yazı
    const mast = lines.filter(l => l.p === fp && /journal ?homepage|contents ?lists? ?available/i.test(l.t));
    lines = lines.filter(l => !(l.p === fp && (FRONT.test(l.t) || l.t.length < 110 && l.t.replace(COPY, '') === '' || /^\S*available ?online\S*$/i.test(l.t) || /^(?=.*\p{L}{12})\S{24,}$/u.test(l.t) && !/-$/.test(l.t) || mast.some(m => m !== l && Math.abs(m.y - l.y) < 48 && l.h > m.h * 1.3 && l.y < l.ph * .3 && l.y < Math.max(...mast.map(x => x.y)) + 4))));
  }
  const mode = k => { const c = {}; lines.forEach(l => { const v = k(l); c[v] = (c[v] || 0) + l.t.length; }); return Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0]; };
  const size = +mode(l => Math.round(l.h * 2) / 2) || 10, font = mode(l => l.font); if (isPdf) evenPages(lines, size);
  lines.forEach((l, i) => {
    const pr = lines[i - 1];
    if (isPdf) {
      const dy = pr && pr.p === l.p ? l.y - pr.y : null;
      l.jump = dy === null || dy < -size;                       // yeni sayfa ya da sütun
      l.gap = dy !== null && dy > Math.max(l.h, pr.h) * 1.75;
      l.ind = pr && !l.jump && l.x - pr.x > size * .7 && l.x - pr.x < size * 5;
    }
    const short = l.t.length < 95 && !/[,;]$/.test(l.t);
    l.head = l.glued || short && (RX.known.test(l.t) || RX.ref.test(l.t) || RX.app.test(l.t) && l.t.length < 70 ||
      (isPdf ? (RX.num.test(l.t) && (l.h > size * 1.04 || l.font !== font || l.gap && (/\p{Lu}{4}/u.test(l.t) && !/\p{Ll}/u.test(l.t) || l.t.length < 70 && lines[i + 1]?.p === l.p && lines[i + 1].y - l.y > Math.max(l.h, lines[i + 1].h) * 1.75))) || (l.h > size * 1.12 && /^\P{Ll}/u.test(l.t) && /\p{L}{3}/u.test(l.t))
             : l.gap && (RX.num.test(l.t) || (l.t.length < 70 && !/[.!?:]$/.test(l.t) && (!lines[i + 1] || lines[i + 1].gap)))));
    l.small = l.h < size * .88;
  });
  if (isPdf) lines.forEach((l, i) => {
    // aynı puntoda uzun akış başlık değildir (gövdesinden iri dizilmiş özet)
    if (l.head && !RX.known.test(l.t) && !RX.ref.test(l.t) && !RX.num.test(l.t) && !(l.font !== font && /^supplementary (?:data|materials?)$/i.test(l.t))) { let a = i, b = i; const s = x => x && x.p === l.p && Math.abs(x.h - l.h) < .2; while (s(lines[a - 1])) a--; while (s(lines[b + 1])) b++; if (b - a > 5) l.head = false; }
    { const p = lines[i - 1], caps = x => /\p{Lu}{3}/u.test(x) && !/\p{Ll}/u.test(x); if (!l.head && p?.head && RX.num.test(p.t) && caps(p.t) && caps(l.t) && !l.gap && !l.jump && l.t.length < 80) { l.head = true; l.cont = true; } }
    // iki satıra taşan numaralı başlık
    const p = lines[i - 1]; if (!l.head && p?.head && /^\d/.test(p.t) && p.t.length > 25 && l.font === p.font && l.font !== font && Math.abs(l.h - p.h) < .2 && !l.gap && !l.jump && l.t.length < 80 && !/[.!?]$/.test(l.t)) { l.head = true; l.cont = true; }
  });
  if (isPdf) { markTables(lines, size); markLegends(lines, font); markNotes(lines, size, fp); lines.forEach(l => { if (l.note) { l.small = true; l.head = false; } }); markRomans(lines); findHeads(lines, size, font, fp); }
  const lang = detectLang(lines.map(l => l.t).join(' '));

  // başlık: ilk sayfanın üst yarısındaki en büyük punto
  let title = '', titleEnd = -1;
  const first = lines.filter(l => l.p === fp && (!isPdf || l.y < (band?.end || l.ph * .6))).slice(0, 60);
  if (isPdf && first.length) {
    // dergi adı bandı başlıktan büyük olabilir: kısa ise bir sonraki puntoya bak
    const ok = l => l.t.length > 5 && !/^(arxiv|contents lists|journal of|proceedings of)|\bjournal$|instruction file/i.test(l.t), cand = first.filter(ok);
    const hs = [...new Set(cand.map(l => l.h))].sort((a, b) => b - a).filter(x => x > size * 1.15);
    const words = x => cand.filter(l => Math.abs(l.h - x) < x * .03).map(l => l.t).join(' ').split(' ').length;
    const mx = (!band && words(hs[0]) < 4 && hs.slice(1, 4).find(x => x > hs[0] * .6 && x > size * 1.3 && words(x) >= 5)) || hs[0] || Math.max(...cand.map(l => l.h), 0);
    const i = lines.findIndex(l => Math.abs(l.h - mx) <= mx * .03 && ok(l)); let j = i;
    while (lines[j + 1] && Math.abs(lines[j + 1].h - mx) <= mx * .03 && j - i < 5 && !(mx < size * 1.08 && (lines[j + 1].font !== lines[j].font || lines[j + 1].y - lines[j].y > mx * 1.7))) j++; // başlık metinle aynı puntodaysa yazı tipi ya da aralık değişince biter
    if (i >= 0) { title = lines.slice(i, j + 1).map(l => l.t).join(' ').replace(/(\p{L})- (?!(?:and|or|und|to|versus|vs)\b)(\p{Ll})/gu, '$1$2'); titleEnd = j; }
  } else if (lines[0] && !RX.abs.test(lines[0].t)) { title = lines[0].t; titleEnd = 0; }

  if (cover?.title.length > 5) { // kapaktaki başlık, ilk sayfada yeri bulunursa ya da JSTOR künyesinden geliyorsa güvenilirdir
    const c = bag(cover.title), at = lines.slice(0, 60).map((l, i) => { const b = bag(l.t); return l.p === fp && b.size && share(b, c) >= .6 && (b.size > 1 || c.size < 4) ? i : -1; }).filter(i => i >= 0);
    let e = at[0] ?? -1; for (const i of at.slice(1)) if (i - e <= 2 && share(c, bag(lines.slice(at[0], e + 1).map(l => l.t).join(' '))) < .9) e = i; const found = at.length && share(c, bag(lines.slice(at[0], e + 1).map(l => l.t).join(' '))) >= .5;
    while (found && lines[e + 1] && Math.abs(lines[e + 1].h - lines[e].h) < lines[e].h * .07 && share(bag(lines[e + 1].t), c) >= .6) e++; // başlığın tek kelimelik son satırı
    if (found) titleEnd = e; if (cover.sure || found && share(bag(title), c) < .6) { title = cover.title; if (!found) titleEnd = cover.sure && !(lines[titleEnd]?.h > size * 1.15) ? -1 : Math.max(-1, Math.min(titleEnd, 12)); }
  } else if (isPdf && !cover) { // künye makalenin kendi ilk sayfasındaysa
    const rec = titleRecord(lines.filter(l => l.p === fp)); if (rec) { title = rec.title; titleEnd = lines.indexOf(rec.last); }
  }

  title = title.replace(/\s*[*†‡§¶∗]+$/, '');

  if (isPdf && title.length > 12) { const n = t => t.toLowerCase().replace(/[^\p{L}\d]/gu, ''), T = n(title); lines.forEach((l, i) => { if (i > titleEnd && l.head && !l.sec && n(l.t).length > 9 && (T === n(l.t) || T.startsWith(n(l.t)) && lines[i + 1]?.cont && T.startsWith(n(l.t + lines[i + 1].t)))) { l.head = false; l.small = true; } }); }

  // özet(ler) ve anahtar kelimeler
  const used = new Set(), absts = []; let kws = [], lastFront = titleEnd;
  // başlık, özet ve anahtar kelimeler ilk üç sayfada aranır; hepsi aynı sayfada olmak zorunda değil
  let scan = Math.min(lines.length, 260); if (isPdf) { const e = lines.findIndex(l => l.p > fp + 2); scan = Math.min(e < 0 ? lines.length : e, 700); }
  const label = (l, re) => !isPdf || l.p === fp || l.head || l.font !== font || l.t.replace(re, '') === '' || re === RX.kw && /^[^:]{4,22}[:.—–]/.test(l.t) || re === RX.abs && /^\p{L}+\s*[:.—–]/u.test(l.t);
  const DASH = /\s[–—-]\s/;
  // bölümlü özet: Purpose / Methods / Results / Conclusions alt başlıkları özetin içindedir; bitişi Keywords ya da Introduction belirler
  const PART = /^(?:background(?: and (?:aims?|objectives?|purpose))?|context|objectives?|aims?|purpose|importance|motivation|design(?:[\/ ,&]+\p{L}+){0,3}|setting|participants|patients|materials? and methods|methods?|methodology|main (?:outcome|results?).{0,30}|interventions?|measure(?:ment)?s|results?|findings|conclusions?|discussion|(?:research |practical |theoretical |social )?(?:limitations?|implications?|limitations?\/implications?)|originality(?:\/value)?|value|significance|interpretation)\s*[:.]?$/iu;
  const inParts = k => { let n = 1; for (let q = k + 1; q < Math.min(scan, k + 70); q++) { const x = lines[q]; if (x.note) continue; if (RX.kw.test(x.t) || x.head && INTRO.test(x.t)) return n > 1 || !/^(?:background|methods?|results?|discussion)/i.test(lines[k].t); if (PART.test(x.t)) n++; else if (x.head) return false; } return false; };
  for (let i = titleEnd + 1; i < scan; i++) {
    if (used.has(i) || lines[i].note) continue;
    const t = lines[i].t;
    if (RX.kw.test(t) && t.length < 400 && label(lines[i], RX.kw)) {
      const rest = t.replace(RX.kw, ''), got = rest ? [rest] : []; used.add(i); let j = i + 1;
      for (; j < scan && got.length < 9; j++) {
        const l = lines[j], prev = got[got.length - 1] || ''; if (l.note) continue; const more = /[,;·•–—|]$/.test(prev);
        if (l.head || RX.abs.test(l.t) || RX.kw.test(l.t) || /^jel\b/i.test(l.t) || (l.jump && got.length && !more) || (l.gap && got.length) || l.t.length > 160) break;
        if (l.wrap && got.length) { got[got.length - 1] = /-$/.test(prev) ? prev.slice(0, /^\p{Ll}/u.test(l.t) ? -1 : undefined) + l.t : prev + ' ' + l.t; used.add(j); continue; }
        if (/[.]$/.test(prev) || (got.length && /[,;]/.test(got.join('')) && !/[,;·•–—|-]$/.test(prev) && prev.length < 60 && !/^\p{Ll}/u.test(l.t))) break;
        got.push(l.t); used.add(j);
      }
      const joined = got.join('\n').replace(/-\n(?=\p{Ll})/gu, '');
      const list = (/[,;·•|]/.test(joined) ? joined.replace(/\n/g, ' ').split(/[,;·•|]/) : DASH.test(joined.replace(/\n/g, ' ')) ? joined.replace(/\n/g, ' ').split(DASH) : joined.split('\n'))
        .map(k => k.replace(/^[\s\d.)]*(?=\p{L})|[\s.]+$/gu, '').trim()).map(k => k.replace(/\s*\(\d{2,5}\)$/, '')).filter(k => k.length > 1 && k.length < 70 && !/^key\s?words?\s?\d$/i.test(k));
      if (list.length) kws.push({ list, lang: detectLang(list.join(' ') + t.slice(0, 30)) === 'tr' || /^anahtar/i.test(t) ? 'tr' : 'en' });
      lastFront = Math.max(lastFront, j - 1);
    } else if (RX.abs.test(t) && !(isPdf && /^summary/i.test(t) && lines[i].p > fp + 1) && label(lines[i], RX.abs) && (t.length > 40 || t.replace(RX.abs, '') === '' || lines[i].head)) {
      const rest = t.replace(RX.abs, ''), idx = rest ? [i] : []; used.add(i); let j = i + 1, n = rest.length;
      const base = lines[j]?.h || size, close = k => { for (let q = k; q < Math.min(scan, k + 30); q++) { if (lines[q].note) continue; if (RX.kw.test(lines[q].t) || lines[q].head && INTRO.test(lines[q].t)) return true; if (lines[q].head) return false; } return false; };
      // aralıklı paragraflardan oluşan etiketli özet: sıradaki başlığa dek yazı aynı biçimdeyse ve toplamı kısaysa devam et
      const whole = (k, sum) => { const h = lines[k].h, f = lines[idx[0] ?? k].font; let same = 0, all = 0; for (let q = k; q < scan; q++) { const x = lines[q]; if (x.note) continue; if (x.head) return RX.num.test(x.t) || RX.known.test(x.t) ? same > all * .8 : false; if (Math.abs(x.h - h) > h * .05 || (sum += x.t.length) > (rest ? 3300 : 4600)) return false; all++; if (x.font === f) same++; } return false; };
      let prev = null, parts = false;
      for (; j < scan && n < 4500; j++) {
        const l = lines[j]; if (l.note) continue; // dipnot: özet sonraki sayfada sürebilir
        if (isPdf && l.t.length < 45 && PART.test(l.t) && (parts ||= inParts(j))) { idx.push(j); lines[j].t = l.t.replace(/[\s:.]*$/, ':'); prev = l; used.add(j); n += l.t.length; continue; }
        if (prev && prev.p !== l.p && n > 300 && /[.!?]["'”)]?$/.test(prev.t) && !close(j)) break;
        if (RX.kw.test(l.t) || /^(categories and subject|general terms|ccs concepts|acm reference|jel (codes?|class)|(?:\d{4} )?(?:acm|mathematics) (?:computing |subject )*classification|(?:pacs|msc)\b|abbreviations?:)/i.test(l.t) || (RX.abs.test(l.t) && l.t.length < 12) || (l.head && n > 80) || RX.known.test(l.t) && n > 150) break;
        if (isPdf && n > 200 && Math.abs(l.h - base) > base * .07 && /[.!?]$/.test(prev?.t || '')) break;
        if (n > 400 && l.gap && !parts && /[.!?]$/.test(prev?.t || '') && !whole(j, n)) break;
        idx.push(j); prev = l; used.add(j); n += l.t.length;
      }
      const text = join(idx.map(k => k === i ? { ...lines[k], t: rest } : lines[k])).text.replace(COPY, '');
      if (text.length > 80) absts.push({ text, lang: detectLang(text) });
      lastFront = Math.max(lastFront, j - 1);
    }
  }
  let guessed = false; const pick = a => a.find(x => x.lang === lang) || a[0];
  if (!absts.length && isPdf) { // "Abstract" başlığı yok: makalenin başındaki başlıksız kısa yazılar
    const o = opening(lines, titleEnd + 1, { size, font, fp, used, authors: cover?.authors || '' });
    if (o) { guessed = true; absts.push({ text: o.text, lang: detectLang(o.text) }); o.idx.forEach(k => used.add(k)); lastFront = Math.max(lastFront, o.idx[o.idx.length - 1]); }
  }
  if (!absts.length && isPdf) { // etiketsiz özet: başlıkla anahtar kelimeler/giriş arasındaki en uzun aynı puntolu blok
    let end = lines.findIndex((l, i) => i > titleEnd && (RX.kw.test(l.t) || l.head && INTRO.test(l.t))); if (end < 0 || end > 120 || lines[end].p > fp + 2) end = 0;
    let best = [], run = [];
    for (let i = titleEnd + 1; i < end; i++) { run = run.length && Math.abs(lines[i].h - lines[run[run.length - 1]].h) < .3 && !lines[i].head ? [...run, i] : [i]; if (run.length > best.length) best = run; }
    const text = join(best.map(k => lines[k])).text;
    if (text.length > 350 && text.length < 4000 && !/\.{6}/.test(text) && !/\bdisclaim|\bwarrant(?:y|ies)\b|all rights reserved/i.test(text.slice(0, 400))) { guessed = true; absts.push({ text, lang: detectLang(text) }); best.forEach(k => used.add(k)); lastFront = Math.max(lastFront, best[best.length - 1]); }
  }
  let abstract = pick(absts)?.text || '', keywords = pick(kws)?.list || [];

  // gövde
  const blocks = [], sents = []; let refs = false, app = false, start = absts.length || kws.length ? lastFront + 1 : titleEnd + 1, sec = '';
  // özet yoksa: başlığın altındaki, boşlukla ayrılmış yazar satırı ilk cümleye yapışmasın
  if (isPdf && !absts.length) for (let n = 0; n < 4; n++) { const l = lines[start], q = lines[start + 1]; if (l && q && l.p === fp && q.gap && l.t.length < 90 && !/[.!?:]$/.test(l.t) && !RX.known.test(l.t) && !RX.num.test(l.t) && (!/\p{Ll}/u.test(l.t) || /^by\s/i.test(l.t) || cover?.authors && share(bag(l.t), bag(cover.authors)) >= .5)) start++; else break; }
  // özet, sütun sırası yüzünden girişten sonra geldiyse girişi kaybetme
  const intro = lines.findIndex((l, i) => l.head && (!isPdf || l.p <= fp + 4) && INTRO.test(l.t));
  if (intro > 0 && intro < start) start = intro;
  let buf = [], bufKind = '', side = []; const roms = lines.filter(l => l.roman), lostOne = isPdf && roms[0]?.t.replace('.', '') === 'II' ? lines.findIndex((l, i) => i >= start && !l.note && !used.has(i)) : -1;
  const preIntro = isPdf && absts.length && intro > 0 ? intro : -1;
  const flush = () => {
    if (!buf.length) return;
    const { text, map } = join(buf), letters = (text.match(/\p{L}/gu) || []).length;
    if ((text.length > 2 || bufKind === 'h' && buf[0].roman) && (bufKind === 'h' || letters > 2)) {
      const kind = bufKind === 'p' && (letters / text.length < .55 || text.length < 25 && !/[.!?:]$/.test(text)) ? 'n' : bufKind, from = sents.length;
      const cuts = kind === 'h' ? [[0, text.length]] : sentences(text);
      for (const [a, b] of cuts) {
        const r = isPdf ? map.filter(m => m.a < b && m.b > a).map(({ l, a: la, b: lb }) => {
          const f0 = Math.max(0, (a - la) / (lb - la)), f1 = Math.min(1, (b - la) / (lb - la)), W = l.x1 - l.x;
          return [l.p, (l.x + W * f0) / l.pw, (l.y - l.h) / l.ph, (l.x + W * f1) / l.pw, (l.y + l.h * .3) / l.ph].map((v, i) => i ? Math.round(v * 1000) : v);
        }) : [];
        sents.push({ t: text.slice(a, b), b: blocks.length, r });
      }
      if (kind === 'h') sec = text;
      blocks.push({ k: kind, a: from, z: sents.length, sec, p: buf[0].p });
    }
    buf = [];
    if (side.length) { buf = side; side = []; bufKind = 'n'; flush(); }
  };
  if (lostOne > 0) { // taramanın okumadığı "I": "II" var ve metin belirgin bir boşluktan sonra başlıyor
    const l = lines[lostOne], q = lines[lostOne - 1]; if (q.p === l.p && l.y - q.y > l.h * 3 && l.p < roms[0].p + 1) { buf = [{ ...l, t: 'I', roman: true, head: true, y: (l.y + q.y) / 2, x: l.x + (l.x1 - l.x) * .48, x1: l.x + (l.x1 - l.x) * .52 }]; bufKind = 'h'; flush(); }
  }
  for (let i = start; i < lines.length; i++) {
    const l = lines[i]; if (used.has(i)) continue;
    if (l.head) {
      if (RX.ref.test(l.t)) { flush(); refs = true; continue; }
      if (refs && (RX.app.test(l.t) || l.sec)) refs = false; // bölüm numarası kaynakçadan sonra sürüyorsa metin de sürüyordur
    }
    if (refs) continue;
    if (l.head) app = RX.app.test(l.t) || app && !RX.known.test(l.t);
    const kind = l.head ? 'h' : app || l.small || i < preIntro ? 'n' : 'p', last = buf[buf.length - 1];
    if (last) {
      const ended = /[.!?:]["'”)\]]*(?:\s?\[[\d, –-]+\])?$/.test(last.t);
      if (kind === 'n' && bufKind === 'p' && !ended) { // paragrafın ortasına giren dipnot: paragrafı bölme, dipnotu sonrasına koy
        const q = lines.slice(i, i + 60).find(x => !x.small);
        if (q && !q.head && (l.note || /^\p{Ll}/u.test(q.t))) { side.push(l); continue; }
      }
      if (kind !== bufKind || (kind === 'h' && !l.cont && (isPdf ? l.gap || l.font !== last.font && !last.cont || /^\d+(\.\d+)*\.?\s/.test(l.t) || Math.abs(l.h - last.h) > .6 : true)) || (kind !== 'h' && (l.gap && (ended || !isPdf) || (l.jump || l.ind) && ended))) flush();
    }
    if (!buf.length) {
      bufKind = kind;
    }
    buf.push(l);
  }
  flush();
  if (!abstract && !isPdf) { // yapıştırılan metin: ilk başlıktan önceki başlıksız yazı
    const c = blocks[0]; if (c?.k === 'p') { const t = sents.slice(c.a, c.z).map(x => x.t).join(' '); if (t.length > 150 && t.length < 2600) { abstract = t; guessed = true; } }
  }
  // taranmış makalede özetin bozuk okunmuş sözcükleri
  if (isPdf && lang === 'en' && dict) {
    const all = lines.map(l => l.t).join('\n'); ocr ||= (all.match(/(?<![\p{L}\d])(?:[Il]\d{3}|1[\dIlo]*[Ilo][\dIlo]*\d|[Ili]\d[\dIlo]{2})(?![\p{L}\d])/gu) || []).filter(t => t.length === 4).length > 2;
    // başlıklarda aralığı kaymış ya da bağlaşık harfi bozuk sözcükler: "AVAI LABILITY", "conmicts"
    const has = w => dict[0].has(w.toLowerCase()) || dict[1].has(w.toLowerCase());
    blocks.forEach(b => { if (b.k === 'h') for (let k = b.a; k < b.z; k++) { const x = sents[k]; x.t = x.t.replace(/(?<!\p{L})(\p{Lu}{2,}) (\p{Lu}{2,})(?!\p{L})/gu, (m, a, c) => (!has(a) || !has(c)) && dict[0].has((a + c).toLowerCase()) ? a + c : m).replace(/(?<!\p{L})\p{L}{5,}(?!\p{L})/gu, w => { if (has(w) || /^\p{Lu}/u.test(w)) return w; for (const f of ['fl', 'fi', 'ff']) { const y = w.replace('m', f); if (y !== w && dict[0].has(y)) return y; } return w; }); } });
    if (ocr) { abstract = mendText(abstract, all); keywords = keywords.map(k => mendText(k, all)); }
  }
  return { title: title.slice(0, 300) || 'Untitled paper', abstract, keywords, guessed, lang, blocks, sents, cover: !!cover };
}
let hyph = new Set(); // belgede satır içinde tireli geçen bileşikler: task-technology
function join(ls) {
  let text = ''; const map = [];
  ls.forEach((l, i) => {
    if (i) { if (/\p{L}-$/u.test(text) && /^(?!(?:and|or|und)\s)\p{Ll}/u.test(l.t)) { const pair = (text.match(/\p{L}+-$/u)[0] + l.t.match(/^\p{Ll}+/u)[0]).toLowerCase(); if (!/^\p{Ll}+-/u.test(l.t) && !hyph.has(pair)) { text = text.slice(0, -1); map[map.length - 1].b--; } } else text += ' '; }
    const a = text.length; text += l.t; map.push({ l, a, b: text.length });
  });
  return { text, map };
}

// ---- metinden anahtar kelime adayları
function autoKeywords(doc, n = 12) {
  const c = new Map(), boost = new Set(tokens(doc.title + ' ' + doc.abstract, doc.lang).map(t => t.s).filter(Boolean));
  for (const s of doc.sents) {
    const tk = tokens(s.t, doc.lang);
    for (let i = 0; i < tk.length; i++) for (let k = 1; k <= 3 && i + k <= tk.length; k++) {
      const g = tk.slice(i, i + k);
      if (g.some(x => !x.s || /\d/.test(x.s) || x.w.length < 3) || (k === 1 && g[0].w.length < 5)) break;
      if (k > 1 && /[^\s-]/.test(s.t.slice(g[k - 2].b, g[k - 1].a))) break;
      const key = g.map(x => x.s).join(' '), e = c.get(key) || { n: 0, f: {}, k, key };
      const w = lower(s.t.slice(g[0].a, g[k - 1].b), doc.lang); e.n++; e.f[w] = (e.f[w] || 0) + 1; c.set(key, e);
    }
  }
  const out = [];
  for (const e of [...c.values()].filter(e => e.n >= 3).map(e => ({ ...e, sc: e.n * e.k ** 1.9 * (e.key.split(' ').every(x => boost.has(x)) ? 2.2 : 1) })).sort((a, b) => b.sc - a.sc)) {
    if (out.some(o => (' ' + o.key + ' ').includes(' ' + e.key + ' ') || (' ' + e.key + ' ').includes(' ' + o.key + ' '))) continue;
    out.push({ key: e.key, w: Object.entries(e.f).sort((a, b) => b[1] - a[1])[0][0], n: e.n });
    if (out.length >= n) break;
  }
  return out;
}

// terimin metindeki yerleri: [[a,b],...]
function findTerm(tk, term, l) {
  const q = tokens(term, l).map(t => t.s || lower(t.w, l)); if (!q.length) return [];
  const out = [];
  for (let i = 0; i + q.length <= tk.length; i++) if (q.every((s, j) => (tk[i + j].s || lower(tk[i + j].w, l)) === s)) out.push([tk[i].a, tk[i + q.length - 1].b]);
  return out;
}

// "human resource management (HRM)" -> kısaltma çözümü
function abbrs(doc) {
  const out = new Map(), n = {};
  for (const t of [doc.abstract, ...doc.sents.map(s => s.t)]) for (const m of t.matchAll(/((?:[\p{L}]+[\s-]+){1,7})\(([\p{Lu}][\p{L}]{1,6}?)s?\)/gu)) {
    const ab = m[2], up = ab.replace(/\P{Lu}/gu, ''); if (up.length < 2) continue;
    const ws = m[1].split(/[\s-]+/).filter(Boolean), L = up.toLowerCase(); let i = ws.length - 1, k = L.length - 1;
    for (; i >= 0 && k >= 0; i--) if (ws[i][0].toLowerCase() === L[k]) k--; else if (!STOP.en.has(ws[i].toLowerCase())) break;
    if (k < 0) { const p = ws.slice(i + 1).join(' '); n[ab] = 1; if (!out.has(ab)) out.set(ab, p); }
  }
  return [...out].map(([ab, phrase]) => ({ ab, phrase, key: flat(phrase, doc.lang).trim() }));
}
// terimin kendisi ve kısaltması; çakışan yerler bir kez sayılır
function findUse(doc, i, term) {
  const t = doc.sents[i].t, r = findTerm(doc.tk[i], term, doc.lang), a = (doc.abbr ||= abbrs(doc)).find(x => x.key === flat(term, doc.lang).trim());
  if (a) for (const m of t.matchAll(new RegExp(`(?<![\\p{L}\\d])${a.ab}s?(?![\\p{L}\\d])`, 'gu'))) if (t[m.index - 1] !== '(' || !r.length) r.push([m.index, m.index + m[0].length]);
  return r.sort((x, y) => x[0] - y[0]);
}

// ---- özet <-> metin bağlantıları
const cue = t => {
  t = t.toLowerCase();
  if (/\b(aim|propose|present|objective|purpose|investigate|examine)|amaç|amac|incele|öner(il|iyor)/.test(t)) return 'intro';
  if (/\b(sample|participants|method|dataset|collected|trained|measured|we use)|örneklem|katılımcı|yöntem|veri(ler)?\b|desen|uygulan/.test(t)) return 'method';
  if (/\b(results?|found|outperform|achiev|show(s|ed)? that|significant|increase|decrease)|bulgu|anlamlı|artır|azal|yüksel|düş/.test(t)) return 'result';
  if (/\b(conclu|suggest|implication|future)|sonuç|öneri|gösterm/.test(t)) return 'end';
  return '';
};
function link(doc, full) {
  const l = doc.lang, abs = sentences(doc.abstract).map(([a, b]) => doc.abstract.slice(a, b));
  const ab = new Map(abbrs(doc).map(x => [x.ab, x.phrase])), abRx = ab.size && new RegExp(`(\\()?(?<![\\p{L}\\d])(${[...ab.keys()].join('|')})s?(?![\\p{L}\\d])(\\))?`, 'gu');
  const feats = t => { t = t.replace(/\([^()]*\b(?:19|20)\d{2}[^()]*\)/g, ' '); if (abRx) t = t.replace(abRx, (m, a, k, b) => a && b ? ' ' : ab.get(k)); const m = new Map(), tk = tokens(t, l).filter(x => x.s); tk.forEach((x, i) => { m.set(x.s, (m.get(x.s) || 0) + 1); if (i) { const k = tk[i - 1].s + '_' + x.s; m.set(k, (m.get(k) || 0) + .7); } }); return m; };
  const body = doc.sents.map((s, i) => ({ i, b: doc.blocks[s.b] })).filter(({ i, b }) => b.k === 'p' && doc.sents[i].t.length > 45 && tokens(doc.sents[i].t, l).filter(x => x.s).length > 4 && !(doc.guessed && doc.abstract.includes(doc.sents[i].t)));
  const F = body.map(({ i }) => feats(doc.sents[i].t)), df = new Map();
  F.forEach(m => m.forEach((_, k) => df.set(k, (df.get(k) || 0) + 1)));
  const N = F.length || 1, idf = k => Math.log(1 + N / (df.get(k) || .7)) * (/^\d/.test(k) && k.length > 1 ? 1.5 : 1);
  const vec = m => { let n = 0; const v = new Map(); m.forEach((c, k) => { const x = (1 + Math.log(Math.max(c, .5))) * idf(k); v.set(k, x); n += x * x; }); return { v, n: Math.sqrt(n) || 1 }; };
  const V = F.map(vec);
  return abs.map(t => {
    const q = vec(feats(t)), role = cue(t);
    const sc = V.map((d, j) => {
      let dot = 0, hit = 0; q.v.forEach((x, k) => { const y = d.v.get(k); if (y) { dot += x * y; if (!k.includes('_')) hit++; } });
      if (hit < 2) return { i: body[j].i, s: 0 };
      return { i: body[j].i, s: dot / (q.n * Math.max(d.n, 6)) + (role && roleOf(body[j].b.sec) === role ? .03 : 0) };
    }).sort((a, b) => b.s - a.s);
    if (full) return { t, sc };
    const best = sc[0]?.s || 0;
    return { t, links: sc.slice(0, 5).filter((x, k) => x.s >= .1 && (k === 0 || (x.s >= .14 && x.s >= best * .5))).map(x => ({ i: x.i, s: Math.min(1, x.s), lv: x.s > .3 ? 3 : x.s > .2 ? 2 : 1 })) };
  });
}

// özetin bütünü + anahtar kelimeler -> metindeki ilgili yerler, en ilgiliden başlayarak
function relate(doc, keywords, liked = []) {
  if (!doc.abstract) doc = { ...doc, abstract: [doc.title, ...keywords].join(', ') };
  const S = new Map(); // cümle -> {s, a: özetin en yakın parçası}
  link(doc, true).forEach(({ sc }, a) => { const best = sc[0]?.s || 1; sc.forEach(({ i, s }, r) => { const o = S.get(i) || { i, m: 0, sum: 0, a, top: false }; o.sum += s; if (s > o.m) { o.m = s; o.a = a; } if (r < 2 && s >= .14 && s >= best * .5) o.top = true; S.set(i, o); }); });
  const out = [];
  for (const o of S.values()) {
    const kw = keywords.filter(k => findUse(doc, o.i, k).length);
    const like = o.m >= .07 ? liked.filter(k => !keywords.includes(k) && findUse(doc, o.i, k).length) : [], s = Math.min(3, like.length) * .04 + o.m + Math.min(.12, (o.sum - o.m) * .12) + Math.min(3, kw.length) * .035 + (o.top ? .05 : 0);
    if (o.m >= (like.length ? .07 : .09) && o.m < .93 && s >= .17) out.push({ i: o.i, a: o.a, s, kw, like, lv: s > .38 ? 3 : s > .25 ? 2 : 1 });
  }
  return out.sort((x, y) => y.s - x.s);
}

// kelime değerlendirmesi: toplam, metnin 24 dilimine dağılım, özette var mı
const SLICES = 24;
function rateKeywords(doc, tks, keywords) {
  doc.tk = tks; const at = tokens(doc.title + ' ' + doc.abstract, doc.lang), N = doc.sents.length || 1;
  return keywords.map(k => {
    const per = Array(SLICES).fill(0), hits = [];
    doc.sents.forEach((s, i) => { if (doc.blocks[s.b].k === 'h') return; const f = findUse(doc, i, k); if (f.length) { hits.push(i); per[Math.floor(i / N * SLICES)] += f.length; } });
    const n = per.reduce((a, b) => a + b, 0), spread = per.filter(Boolean).length / SLICES;
    return { k, n, per, hits, abs: findTerm(at, k, doc.lang).length > 0, ab: doc.abbr?.find(x => x.key === flat(k, doc.lang).trim())?.ab, grade: n >= 8 && spread >= .4 ? 'omurga' : n >= 3 ? 'yerel' : 'zayif' };
  });
}
// yazarın vermediği, metinde çok geçen kelimeler
const DULL = new Set('research study article author literature example result approach paper work section number case set value propose consider provide include discuss base present make making need important different general specific various possible several related current existing further due given year university journal conference press international review state term type level part way form point order process'.split(' ').map(w => stem(w, 'en')));
function extraKeywords(doc, keywords, n = 10) {
  const own = keywords.map(k => flat(k, doc.lang)), inOwn = k => own.some(o => o.includes(' ' + k + ' '));
  return autoKeywords(doc, 60).filter(x => !inOwn(x.key) && !x.key.split(' ').every(s => DULL.has(s) || inOwn(s)) && !(x.key.split(' ').length === 1 && DULL.has(x.key))).slice(0, n).map(x => x.w);
}

// kökler " a b | c " biçiminde önbelleğe alınır; yüzlerce makalede her çizimde yeniden bölünmez
const idxCache = new WeakMap(), termCache = new Map();
const flat = (t, l) => ' ' + tokens(t, l).map(x => x.s || lower(x.w, l)).join(' ') + ' ';
const index = m => {
  const sig = m.title + '|' + m.abstract.length + '|' + m.keywords.join('|') + (m.top || []).length; let x = idxCache.get(m);
  if (!x || x.sig !== sig) { x = { sig, kw: m.keywords.map(k => flat(k, m.lang)).join('|'), ti: flat(m.title, m.lang), ab: flat(m.abstract, m.lang), top: (m.top || []).map(k => flat(k.w, m.lang)).join('|') }; idxCache.set(m, x); }
  return x;
};
const termKey = (t, l) => { const k = l + t; if (!termCache.has(k)) termCache.set(k, flat(t, l)); return termCache.get(k); };
function scoreTerms(m, terms) {
  const x = index(m); let s = 0; const hit = [];
  for (const t of terms) {
    const k = termKey(t, m.lang); if (!k.trim()) continue;
    const v = (x.kw.includes(k) ? 3 : 0) + (x.ti.includes(k) ? 2 : 0) + (x.ab.includes(k) ? 1 : 0) + (x.top.includes(k) ? 1 : 0);
    if (v) { s += v; hit.push(t); }
  }
  return { s, hit };
}
// kategori yoksa: ortak anahtar kelimelerden en çok 14 küme
function autoGroups(ms) {
  const cand = new Map(), byStem = new Map();
  for (const m of ms) {
    for (const k of m.keywords.length ? m.keywords : (m.top || []).slice(0, 5).map(x => x.w)) { const key = termKey(k, m.lang).trim(); if (key && !cand.has(key)) cand.set(key, k); }
    const x = index(m); for (const s of new Set((x.kw + x.ti + x.ab + x.top).split(/[ |]+/))) byStem.has(s) ? byStem.get(s).push(m) : byStem.set(s, [m]);
  }
  let sets = [...cand].map(([key, k]) => ({ k, ids: key.split(' ').map(s => byStem.get(s) || []).sort((a, b) => a.length - b.length)[0].filter(m => scoreTerms(m, [k]).s >= 2).map(m => m.id) })).filter(x => x.ids.length > 1);
  const left = new Set(ms.map(m => m.id)), out = [];
  while (left.size && out.length < 14) {
    sets = sets.map(x => ({ k: x.k, ids: x.ids.filter(i => left.has(i)) })).filter(x => x.ids.length > 1).sort((a, b) => b.ids.length - a.ids.length || b.k.length - a.k.length);
    const b = sets[0]; if (!b) break;
    out.push({ id: 'g:' + b.k, name: b.k, ids: b.ids }); b.ids.forEach(i => left.delete(i));
  }
  if (left.size) out.push({ id: 'g:', name: out.length ? 'Other papers' : 'All papers', ids: [...left] });
  return out;
}
const Core = { setWords, detectLang, tokens, sentences, widen, spills, pdfLines, textLines, parse, autoKeywords, findTerm, findUse, link, relate, extraKeywords, rateKeywords, scoreTerms, autoGroups, roleOf };
if (typeof module !== 'undefined') module.exports = { ...Core, fixLabel, mendText }; else self.Core = Core;
}
