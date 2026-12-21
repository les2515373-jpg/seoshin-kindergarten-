// 비품 대장 전체를 엑셀로 받기: 예전 비품대장과 같은 칸에 사진까지. 브라우저 안에서 만든다. (2026-12-21)
const u8 = (s) => new TextEncoder().encode(s);

// 압축하지 않는 zip. files: [[이름, Uint8Array 또는 글]]
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
function zip(files) {
  const parts = [], dir = []; let at = 0;
  for (const [name, body] of files) {
    const d = typeof body === 'string' ? u8(body) : body, nm = u8(name);
    let c = -1; for (const b of d) c = CRC[(c ^ b) & 255] ^ (c >>> 8); c = (c ^ -1) >>> 0;
    const head = (mid) => {
      const v = new DataView(new ArrayBuffer(mid ? 46 : 30)); let p = 0;
      const w2 = (x) => { v.setUint16(p, x, true); p += 2; }, w4 = (x) => { v.setUint32(p, x, true); p += 4; };
      w4(mid ? 0x02014b50 : 0x04034b50); if (mid) w2(20);
      w2(20); w2(0x800); w2(0); w2(0); w2(0x5A21); w4(c); w4(d.length); w4(d.length); w2(nm.length); w2(0);
      if (mid) { w2(0); w2(0); w2(0); w4(0); w4(at); }
      return new Uint8Array(v.buffer);
    };
    dir.push(head(true), nm); const l = head(false); parts.push(l, nm, d); at += l.length + nm.length + d.length;
  }
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
  e.setUint32(12, dir.reduce((n, x) => n + x.length, 0), true); e.setUint32(16, at, true);
  const all = [...parts, ...dir, new Uint8Array(e.buffer)], o = new Uint8Array(all.reduce((n, x) => n + x.length, 0));
  let p = 0; for (const x of all) { o.set(x, p); p += x.length; } return o;
}
function jpgSize(b) {
  for (let i = 2; i < b.length - 9;) {
    if (b[i] !== 255 || b[i + 1] === 255) { i++; continue; }
    const m = b[i + 1]; if (m >= 0xC0 && m <= 0xCF && ![0xC4, 0xC8, 0xCC].includes(m)) return [b[i + 7] * 256 + b[i + 8], b[i + 5] * 256 + b[i + 6]];
    i += 2 + b[i + 2] * 256 + b[i + 3];
  }
  return [4, 3];
}

const COLS = [['물품번호', 8], ['물품명', 24], ['모델명', 22], ['구입년월일', 12], ['구입처', 14], ['가격', 12], ['구입수량', 8], ['사용처', 14], ['망실파손 년월일', 14], ['폐기처분 승인일시', 14], ['현재량', 8], ['비고', 26], ['사진', 17]];
// rows: 비품들, photo: { 번호: Uint8Array }
function xlsx(rows, photo, title) {
  const M = 'http://schemas.openxmlformats.org/', R = M + 'officeDocument/2006/relationships', PK = M + 'package/2006/', A = M + 'drawingml/2006/', S = M + 'spreadsheetml/2006/main';
  const top = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', last = rows.length + 2;
  const x = (s) => String(s == null ? '' : s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const L = (i) => String.fromCharCode(65 + i);
  const s = (i, r, v, st) => `<c r="${L(i)}${r}" s="${st}" t="inlineStr"><is><t xml:space="preserve">${x(v)}</t></is></c>`;
  const n = (i, r, v, st) => (v == null ? `<c r="${L(i)}${r}" s="${st}"/>` : `<c r="${L(i)}${r}" s="${st}"><v>${Number(v)}</v></c>`);
  const rel = (list) => `${top}<Relationships xmlns="${PK}relationships">${list.map(([t, to], i) => `<Relationship Id="rId${i + 1}" Type="${R}/${t}" Target="${to}"/>`).join('')}</Relationships>`;
  let body = `<row r="1" ht="30" customHeight="1">${s(0, 1, title, 1)}</row><row r="2" ht="30" customHeight="1">${COLS.map(([t], i) => s(i, 2, t, 2)).join('')}</row>`; const img = [];
  rows.forEach((d, k) => {
    const r = k + 3, p = photo[d.no]; if (p) img.push([r, p]);
    const note = [d.note, d.priceNote && `가격 메모: ${d.priceNote}`, need(d) && '수량 확인 필요'].filter(Boolean).join(' / ');
    body += `<row r="${r}"${p ? ' ht="78" customHeight="1"' : ''}>${n(0, r, d.no, 3)}${s(1, r, d.name, 4)}${s(2, r, d.model, 4)}${s(3, r, d.bought, 3)}${s(4, r, d.shop, 4)}${n(5, r, d.price, 5)}${n(6, r, d.qty, 3)}${s(7, r, d.place, 4)}${s(8, r, d.lost, 4)}${s(9, r, d.okd, 4)}${n(10, r, d.now, 3)}${s(11, r, note, 4)}<c r="M${r}" s="3"/></row>`;
  });
  const al = (h) => `<alignment horizontal="${h}" vertical="center" wrapText="1"/>`;
  const xf = (f, fill, b, h, num = 0) => `<xf numFmtId="${num}" fontId="${f}" fillId="${fill}" borderId="${b}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">${al(h)}</xf>`;
  const font = (sz, b) => `<font>${b ? '<b/>' : ''}<sz val="${sz}"/><name val="맑은 고딕"/></font>`;
  const side = (t) => `<${t} style="thin"><color auto="1"/></${t}>`;
  const type = (part, t) => `<Override PartName="${part}" ContentType="application/vnd.openxmlformats-officedocument.${t}+xml"/>`;
  const files = [
    ['[Content_Types].xml', `${top}<Types xmlns="${PK}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpeg" ContentType="image/jpeg"/>${type('/xl/workbook.xml', 'spreadsheetml.sheet.main')}${type('/xl/worksheets/sheet1.xml', 'spreadsheetml.worksheet')}${type('/xl/styles.xml', 'spreadsheetml.styles')}${img.length ? type('/xl/drawings/drawing1.xml', 'drawing') : ''}</Types>`],
    ['_rels/.rels', rel([['officeDocument', 'xl/workbook.xml']])],
    ['xl/workbook.xml', `${top}<workbook xmlns="${S}" xmlns:r="${R}"><sheets><sheet name="비품대장" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">비품대장!$A$2:$M$${last}</definedName><definedName name="_xlnm.Print_Titles" localSheetId="0">비품대장!$2:$2</definedName></definedNames></workbook>`],
    ['xl/_rels/workbook.xml.rels', rel([['worksheet', 'worksheets/sheet1.xml'], ['styles', 'styles.xml']])],
    ['xl/styles.xml', `${top}<styleSheet xmlns="${S}"><fonts count="3">${font(10)}${font(16, 1)}${font(10, 1)}</fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEDEDED"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>${side('left')}${side('right')}${side('top')}${side('bottom')}<diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6">${xf(0, 0, 0, 'left')}${xf(1, 0, 0, 'center')}${xf(2, 2, 1, 'center')}${xf(0, 0, 1, 'center')}${xf(0, 0, 1, 'left')}${xf(0, 0, 1, 'right', 3)}</cellXfs></styleSheet>`],
    ['xl/worksheets/sheet1.xml', `${top}<worksheet xmlns="${S}" xmlns:r="${R}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0"><pane ySplit="2" topLeftCell="A3" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="24" customHeight="1"/><cols>${COLS.map(([, w], i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${body}</sheetData><autoFilter ref="A2:M${last}"/><mergeCells count="1"><mergeCell ref="A1:M1"/></mergeCells><pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToHeight="0"/>${img.length ? '<drawing r:id="rId1"/>' : ''}</worksheet>`],
  ];
  if (img.length) {
    const E = 9525;   // 화면 점 하나
    const pic = ([r, p], i) => {
      const [w, h] = jpgSize(p), k = Math.min(112 / w, 96 / h), cx = Math.round(w * k * E), cy = Math.round(h * k * E);
      return `<xdr:oneCellAnchor><xdr:from><xdr:col>12</xdr:col><xdr:colOff>${4 * E}</xdr:colOff><xdr:row>${r - 1}</xdr:row><xdr:rowOff>${4 * E}</xdr:rowOff></xdr:from><xdr:ext cx="${cx}" cy="${cy}"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${i + 2}" name="사진 ${i + 1}"/><xdr:cNvPicPr/></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId${i + 1}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>`;
    };
    files.push(['xl/worksheets/_rels/sheet1.xml.rels', rel([['drawing', '../drawings/drawing1.xml']])],
      ['xl/drawings/_rels/drawing1.xml.rels', rel(img.map((_, i) => ['image', `../media/image${i + 1}.jpeg`]))],
      ['xl/drawings/drawing1.xml', `${top}<xdr:wsDr xmlns:xdr="${A}spreadsheetDrawing" xmlns:a="${A}main" xmlns:r="${R}">${img.map(pic).join('')}</xdr:wsDr>`],
      ...img.map(([, p], i) => [`xl/media/image${i + 1}.jpeg`, p]));
  }
  return zip(files);
}

$('xls').onclick = async () => {
  const b = $('xls'); b.disabled = true; say($('xlsMsg'), '엑셀을 만드는 중… 사진이 있어 조금 걸려요.');
  try {
    const rows = items.filter((x) => !x.off).sort((p, q) => p.no - q.no), photo = {}, got = {}; let miss = 0;
    for (const id of new Set(rows.filter((x) => x.pic).map((x) => x.pic.id))) got[id] = await pics(id).catch(() => { miss++; return {}; });
    for (const x of rows) { const p = x.pic && (got[x.pic.id][x.no] || [])[0]; if (p) photo[x.no] = bytes(p); }
    saveAs(xlsx(rows, photo, `서신어린이집 비품대장 (${dot()})`), `비품대장(놀이터)(${dot().slice(2)}).xlsx`);
    say($('xlsMsg'), miss ? '사진을 다 불러오지 못해 몇 장이 빠졌어요. 다시 받아 보세요.' : `${rows.length}가지를 엑셀로 받았어요.`, miss ? 'err' : 'ok');
  } catch (e) { say($('xlsMsg'), e.message, 'err'); }
  b.disabled = false;
};
