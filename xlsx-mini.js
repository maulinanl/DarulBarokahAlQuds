/* Pembuat berkas .xlsx sederhana (tanpa library luar). XLSX.simpan('nama.xlsx', [{ nama:'Sheet', baris:[[...], ...] }])
   Baris pertama dicetak tebal. Teks disimpan sebagai teks biasa (aman dari rumus berbahaya seperti =CMD). */
(function () {
    var T = null;
    function crc(b) {
        if (!T) { T = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; T[n] = c >>> 0; } }
        var r = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) r = T[(r ^ b[i]) & 255] ^ (r >>> 8); return (r ^ 0xFFFFFFFF) >>> 0;
    }
    function u8(s) { return new TextEncoder().encode(s); }
    function esc(s) { return String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function kol(i) { var s = ''; for (i++; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; }
    function sheet(baris) {
        var lebar = [], x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetData>';
        baris.forEach(function (r, i) {
            x += '<row r="' + (i + 1) + '">';
            r.forEach(function (v, j) {
                var ref = kol(j) + (i + 1), s = i === 0 ? ' s="1"' : '';
                lebar[j] = Math.max(lebar[j] || 8, Math.min(48, String(v == null ? '' : v).length + 2));
                if (v === null || v === undefined || v === '') return;
                if (typeof v === 'number' && isFinite(v)) x += '<c r="' + ref + '"' + s + '><v>' + v + '</v></c>';
                else x += '<c r="' + ref + '"' + s + ' t="inlineStr"><is><t xml:space="preserve">' + esc(v) + '</t></is></c>';
            });
            x += '</row>';
        });
        var cols = '<cols>' + lebar.map(function (w, j) { return '<col min="' + (j + 1) + '" max="' + (j + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('') + '</cols>';
        return x.replace('</sheetViews>', '</sheetViews>' + cols).replace('<sheetData>', '<sheetData>') + '</sheetData></worksheet>';
    }
    function zip(files) {
        var parts = [], cen = [], off = 0;
        files.forEach(function (f) {
            var nm = u8(f.n), d = u8(f.d), c = crc(d);
            var h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true);
            h.setUint32(14, c, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, nm.length, true);
            parts.push(new Uint8Array(h.buffer), nm, d);
            var e = new DataView(new ArrayBuffer(46)); e.setUint32(0, 0x02014b50, true); e.setUint16(4, 20, true); e.setUint16(6, 20, true); e.setUint16(8, 0x0800, true);
            e.setUint32(16, c, true); e.setUint32(20, d.length, true); e.setUint32(24, d.length, true); e.setUint16(28, nm.length, true); e.setUint32(42, off, true);
            cen.push(new Uint8Array(e.buffer), nm); off += 30 + nm.length + d.length;
        });
        var cl = 0; cen.forEach(function (c) { cl += c.length; });
        var z = new DataView(new ArrayBuffer(22)); z.setUint32(0, 0x06054b50, true); z.setUint16(8, files.length, true); z.setUint16(10, files.length, true); z.setUint32(12, cl, true); z.setUint32(16, off, true);
        return new Blob(parts.concat(cen, [new Uint8Array(z.buffer)]), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    }
    window.XLSX = {
        buat: function (lembar) {
            var H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', N = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
            var f = [
                { n: '[Content_Types].xml', d: H + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + lembar.map(function (_, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join('') + '</Types>' },
                { n: '_rels/.rels', d: H + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
                { n: 'xl/workbook.xml', d: H + '<workbook ' + N + ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + lembar.map(function (s, i) { return '<sheet name="' + esc(String(s.nama).replace(/[\[\]:*?\/\\]/g, ' ').slice(0, 31)) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets></workbook>' },
                { n: 'xl/_rels/workbook.xml.rels', d: H + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + lembar.map(function (_, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('') + '<Relationship Id="rId' + (lembar.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
                { n: 'xl/styles.xml', d: H + '<styleSheet ' + N + '><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><name val="Arial"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>' }
            ];
            lembar.forEach(function (s, i) { f.push({ n: 'xl/worksheets/sheet' + (i + 1) + '.xml', d: sheet(s.baris) }); });
            return zip(f);
        },
        simpan: function (nama, lembar) {
            var a = document.createElement('a'), u = URL.createObjectURL(XLSX.buat(lembar));
            a.href = u; a.download = nama; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 2000);
        }
    };
})();
