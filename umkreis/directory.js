/* Classical script for file://, CommonJS for the offline test suite. */
(function (scope) {
  'use strict';
  const R = 6371008.8;
  const rad = Math.PI / 180;
  const MAX_RECORDS = 250, MAX_BYTES = 256 * 1024;
  const numeral = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 });

  function distance(a, b) {
    const s = Math.sin((b.lat - a.lat) * rad / 2);
    const t = Math.sin((b.lng - a.lng) * rad / 2);
    const h = s * s + t * t * Math.cos(a.lat * rad) * Math.cos(b.lat * rad);
    return 2 * R * Math.asin(Math.sqrt(Math.max(0, Math.min(1, h))));
  }

  // Azimuthal equidistant projection centered on the current search origin.
  // Local coordinates in metres, easting x, southing y (SVG orientation).
  function project(origin, p) {
    const a = origin.lat * rad, b = p.lat * rad, d = (p.lng - origin.lng) * rad;
    const bearing = Math.atan2(Math.sin(d) * Math.cos(b),
      Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(d));
    const metres = distance(origin, p);
    return { x: Math.sin(bearing) * metres, y: -Math.cos(bearing) * metres };
  }

  function unproject(origin, x, y) {
    if (x === 0 && y === 0) return { lat: origin.lat, lng: origin.lng };
    const a = origin.lat * rad, t = Math.atan2(x, -y), d = Math.hypot(x, y) / R;
    const b = Math.asin(Math.min(1, Math.max(-1,
      Math.sin(a) * Math.cos(d) + Math.cos(a) * Math.sin(d) * Math.cos(t))));
    // This form remains defined when the search starts at a pole.
    const delta = Math.atan2(Math.sin(t) * Math.sin(d),
      Math.cos(a) * Math.cos(d) - Math.sin(a) * Math.sin(d) * Math.cos(t));
    return { lat: b / rad, lng: ((origin.lng + delta / rad + 540) % 360) - 180 };
  }

  function nearest(items, origin, metres, filters = []) {
    return items
      .filter(p => filters.every(tag => p.tags.includes(tag)))
      .map(p => ({ ...p, metres: distance(origin, p) }))
      .filter(p => p.metres <= metres + 1e-6)
      .sort((a, b) => a.metres - b.metres || a.id - b.id);
  }

  function format(metres) {
    if (metres > 0 && metres < .5) return '< 1 m';
    return metres >= 1000 ? numeral.format(metres / 1000) + ' km' : Math.round(metres) + ' m';
  }

  // Parse records rather than splitting on line breaks. Quoted cells may
  // contain the separator, doubled quote marks and embedded newlines.
  function records(text) {
    const src = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    const header = src.trimStart().split('\n', 1)[0];
    const separator = header.includes(';') ? ';' : ',';
    const out = [];
    let line = 1, start = 1, row = [], cell = '', state = 'plain';
    const bad = msg => { throw new Error('Zeile ' + line + ' · ' + msg); };
    for (let i = 0; i <= src.length; i++) {
      const c = i === src.length ? '\n' : src[i];
      if (state === 'quoted') {
        if (c === '"') {
          if (src[i + 1] === '"') { cell += '"'; i++; }
          else state = 'closed';
        } else {
          if (i === src.length) bad('Anführungszeichen nicht geschlossen.');
          if (c === '\n') line++;
          cell += c;
        }
      } else if (c === separator || c === '\n') {
        row.push(cell.trim());
        if (row.length > 10) bad('Zu viele Spalten. Bitte Trennzeichen prüfen.');
        state = 'plain';
        cell = '';
        if (c === '\n') {
          if (row.length > 1 || row[0]) out.push({ line: start, values: row });
          if (out.length > MAX_RECORDS + 1) bad('Höchstens ' + MAX_RECORDS + ' Einträge pro Datei.');
          row = [];
          start = ++line;
        }
      } else if (state === 'closed') {
        if (!/[ \t]/.test(c)) bad('Unerwartetes Zeichen nach dem Anführungszeichen.');
      } else if (c === '"') {
        if (cell.trim()) bad('Anführungszeichen mitten im Feld.');
        cell = '';
        state = 'quoted';
      } else cell += c;
    }
    return out;
  }

  const aliases = {
    name: ['name'], lat: ['breite', 'lat', 'latitude'], lng: ['laenge', 'länge', 'lon', 'lng', 'longitude'],
    note: ['hinweis', 'note'], tags: ['merkmale', 'tags'],
  };

  function coordinate(value, bound, field) {
    if (!/^[+-]?\d+(?:[.,]\d+)?$/.test(value)) throw new Error(field + ' als Dezimalzahl angeben.');
    const n = Number(value.replace(',', '.'));
    if (Math.abs(n) > bound) throw new Error(field + ' muss zwischen −' + bound + ' und ' + bound + ' liegen.');
    return n;
  }

  function parseCSV(text) {
    if (new TextEncoder().encode(text).length > MAX_BYTES) throw new Error('Datei größer als 256 KB.');
    const [header, ...body] = records(text);
    if (!header || !body.length) throw new Error('Kopfzeile und mindestens eine Datenzeile erforderlich.');
    const keys = header.values.map(value =>
      Object.keys(aliases).find(key => aliases[key].includes(value.toLowerCase())));
    if (keys.includes(undefined) || new Set(keys).size !== keys.length ||
        ['name', 'lat', 'lng'].some(k => !keys.includes(k))) {
      throw new Error('Spalten prüfen. Erforderlich sind Name, Breite, Laenge. Optional sind Hinweis und Merkmale.');
    }
    const items = [], issues = [], duplicate = new Set(), tags = new Set();
    for (const { line, values } of body) {
      try {
        if (values.length !== keys.length) throw new Error('Spaltenzahl passt nicht zur Kopfzeile.');
        if (values.some(v => /[\x00-\x08\x0b-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(v))) {
          throw new Error('Ungültiges Steuerzeichen.');
        }
        const data = Object.fromEntries(keys.map((key, index) => [key, values[index].replace(/\s+/gu, ' ')]));
        if (!data.name || data.name.length > 80) throw new Error('Name mit 1 bis 80 Zeichen angeben.');
        if (data.note?.length > 160) throw new Error('Hinweis auf 160 Zeichen kürzen.');
        const lat = coordinate(data.lat, 90, 'Breite'), lng = coordinate(data.lng, 180, 'Länge');
        const id = JSON.stringify([lat, lng, data.name.toLowerCase()]);
        if (duplicate.has(id)) throw new Error('Doppelter Eintrag mit gleichem Namen und Ort.');
        const flags = [...new Set((data.tags || '').split('|').map(f => f.trim()).filter(Boolean))];
        if (flags.some(f => f.length > 24)) throw new Error('Merkmale auf je 24 Zeichen kürzen.');
        if (new Set([...tags, ...flags]).size > 6) throw new Error('Höchstens sechs verschiedene Merkmale pro Datei.');
        flags.forEach(f => tags.add(f));
        items.push({ id: line, name: data.name, note: data.note || '', tags: flags, lat, lng });
        duplicate.add(id);
      } catch (error) {
        issues.push('Zeile ' + line + ' · ' + error.message);
      }
    }
    return { items, issues, tags: [...tags] };
  }

  const api = { distance, project, unproject, nearest, format, parseCSV, MAX_BYTES };
  if (typeof module !== 'undefined') module.exports = api;
  else scope.Directory = api;
})(globalThis);
