/*
 * Kettenau is an entirely fictional street network. Its own drawing units
 * represent four metres, centred on Marktplatz. Real CSV points always use
 * the neutral distance grid instead. No external tile provider or geocoder.
 */
(function () {
  'use strict';
  const world = { lat: 0, lng: 0 };
  const { project, unproject, format } = Directory;
  function location(x, y) { return unproject(world, x * 4, y * 4); }
  const starts = [
    ['Marktplatz', 0, 0], ['Westbahnhof', -220, -36], ['Werftinsel', 223, 28],
    ['Gartenstadt', 60, 242], ['Eichenhain', -102, -190], ['Radstadion', 312, -107]
  ].map(([name, x, y]) => ({ name, ...location(x, y) }));
  const amenities = ['Pumpe', 'Werkzeug', 'Flickzeug'];
  const stations = [
    ['Kornspeicher', 52, -47, '123', 'Unter dem Vordach am kleinen Innenhof.'],
    ['Lindenbogen', -78, 38, '12', 'An der Ecke vor dem Torbogen.'],
    ['Kesselhaus', 91, 42, '13', 'An der Backsteinwand neben dem Eingang.'],
    ['Radforum', -62, -119, '123', 'Links von den überdachten Stellplätzen.'],
    ['Inselsteg', 173, -15, '2', 'Am östlichen Ende der Brücke.'],
    ['Gleisgarten', -174, -41, '123', 'Vor der Einfahrt in den Fahrradpark.'],
    ['Uferwiese', -22, 185, '12', 'Auf der Südseite des Uferwegs.'],
    ['Nordbad', 65, -202, '23', 'Neben dem Seiteneingang zum Schwimmbad.'],
    ['Ringpark', -352, 24, '123', 'Am Weg in Richtung Spielplatz.'],
    ['Hafenhalle', 313, -24, '12', 'An der Nordwand der alten Werfthalle.'],
    ['Obstgarten', 160, 272, '1', 'Hinter der Infotafel am Gartentor.'],
    ['Oberweide', -239, -278, '23', 'Unter dem Dach der Rastbank.'],
    ['Bahnterrassen', -292, 249, '13', 'Unter der westlichen Rampe.'],
    ['Deichweg', 383, -250, '123', 'An der Einmündung des Deichwegs.'],
    ['Speichenring', 70, 422, '123', 'Am Zugang zur Radrennbahn.'],
    ['Wassermühle', -475, 210, '12', 'Rechts neben der Mühle.'],
    ['Aussichtsturm', -55, -579, '123', 'An der Aussichtsplattform.'],
    ['Seegärten', 494, 350, '12', 'Hinter dem Eingang zum Seepark.'],
    ['Sandfeld', -530, -358, '3', 'Am Rand der Streuobstwiese.'],
    ['Ostring', 694, 53, '123', 'Neben den Fahrradständern.']
  ].map(([name, x, y, flags, note], i) => ({
    name, id: i + 1, note, ...location(x, y),
    tags: amenities.filter((_, n) => flags.includes(n + 1))
  }));

  const river = 'M-2600 -620C-1900 -560 -1380 450 -860 328S-540 257 -430 180C-371 139 -339 122 -296 125S-216 163 -166 161S-67 115 -17 104C58 88 100 104 136 41S134 -100 186 -149S314 -115 406 -179S585 -221 723 -293S1072 -272 1319 -528S1804 -254 2540 -300';
  const canal = 'M61 91C183 65 192 115 289 45S410 -33 432 -96Q449 -140 517 -220';
  const rail = 'M-1395 -1044L-482 -414Q-380 -348 -333 -276L-261 -169Q-233 -126 -221 -50L-198 101Q-184 186 -227 325L-363 779L-822 1639';
  const ring = 'M-189 87Q-219 -36 -181 -99L-135 -160Q-111 -189 -73 -189L60 -189Q121 -189 134 -138L159 -80L178 31L111 145Q66 210 -40 198Q-167 184 -189 87Z';
  const city = [
    ['-19 0 0 0','M-660 -240L-391 -458L-270 -343L-197 -89L-149 235L-504 188Z'],
    ['12 1 1 2','M-265 -386L-57 -427L57 -316L38 -153L-44 -52L-170 -2L-216 -57Z'],
    ['-8 0 2 0','M-207 -67L-64 -103L11 -96L109 60L-152 183L-193 88Z'],
    ['22 1 2 1','M-78 -114L38 -272L261 -237L182 59L-37 108Z'],
    ['-12 0 1 3','M104 -82L195 -167L503 -274L583 -50L390 58L93 172Z'],
    ['-18 0 2 2','M-223 289L-85 91L161 69L210 415L-108 543Z'],
    ['15 1 0 1','M118 160L292 22L496 -25L552 209L366 338L213 356Z'],
    ['-27 0 0 3','M-533 179L-306 150L-139 217L-201 507L-524 411Z']
  ];
  const parks = [
    'M-210 -151L-173 -246L-125 -251L-61 -227L-74 -166L-134 -122L-167 -110Z',
    'M-418 -88L-312 -111L-289 -17L-253 26L-264 83L-372 94L-437 54Z',
    'M-165 -61Q-136 -94 -120 -60L-103 -10L-152 7Z',
    'M-80 126Q-53 93 9 102L93 90L105 135L63 181L-29 204L-89 164Z',
    'M243 -155L333 -164L359 -85L287 -60L240 -87Z',
    'M216 136L286 100L393 128L358 234L302 257L206 210Z',
    'M40 -300L124 -334L191 -254L140 -200L60 -210Z',
    'M-446 289L-391 247L-284 283L-332 386L-426 368Z',
    'M-4 -141L18 -149L44 -123L17 -94L-5 -104Z',
    'M57 -47L84 -58L106 -8L74 -4Z',
    'M-26 5L-64 8L-62 31L-30 30Z',
    'M-42 250L10 225L24 280L-5 307L-36 289Z',
    'M-307 97L-248 85L-239 110L-262 144L-319 137Z'
  ];
  const mainRoads = [
    ring,
    'M-1598 192L-433 31L-215 -9L-111 2L4 -8L80 -27L152 -43L288 -69L440 -73L840 -113L1649 -48',
    'M-288 -1695L-221 -702L-25 -308L-47 -192L-4 -3L19 99L55 212L64 312L180 712L330 1521',
    'M-803 -879L-362 -267L-257 -190L-177 -111L-73 -55L-5 -10L141 79L267 160L375 245L970 425L1551 931',
    'M-1353 1288L-497 487L-310 286L-189 87L-114 64L-1 -5L96 -107L183 -157L457 -311L1029 -957',
    'M-870 -26L-446 -90L-301 -133L-181 -99L-47 -86L47 -99L133 -137L220 -212L280 -395L728 -770',
    'M-19 460Q-124 319 -166 255L-267 30L-293 -71L-294 -190L-242 -321L-70 -353L121 -316L306 -232L398 -104Q458 50 364 187L268 262L68 319L-125 320L-293 275L-480 130L-521 -2L-540 -123L-402 -354L-241 -321',
    'M-322 223L-201 177L-96 158L-6 153L79 160L187 209L340 219L406 165L912 39',
    'M327 -306L261 -172L225 -110L235 92L265 169L365 423L420 832',
    'M-557 106L-438 99L-322 89L-189 87L-117 121L-62 81L16 78L79 55L118 23L135 -16',
    'M-168 -586L-119 -293L-139 -231L-104 -157L-103 -100L-54 -5L-49 90L-16 185L-4 216L-11 360'
  ];
  const paths = [
    'M-404 156C-351 115 -328 92 -260 107S-198 149 -142 134S-51 88 -8 80S102 79 124 29S111 -98 169 -164',
    'M-346 -92L-327 -40L-379 22L-341 84M-428 -15Q-361 29 -294 -22M-405 47L-302 15',
    'M-200 -164L-142 -190L-133 -237M-167 -113L-138 -192L-70 -185',
    'M-54 128Q-9 129 65 181M3 111L-20 177L 65 136L92 116M242 -91L274 -130L333 -123',
    'M227 146L285 194L343 158L335 225M270 218L272 160L376 142'
  ];
  const quarters = [
    [-318, -192, 'WESTFELD'], [-102, -281, 'NORDHOF'], [226, -231, 'DEICHVIERTEL'],
    [268, 11, 'WERFTINSEL'], [-15, 54, 'ALTSTADT'], [-121, 251, 'SÜDRING'],
    [192, 202, 'GARTENSTADT'], [-334, 245, 'MÜHLENAU'], [473, 72, 'HÖHENWEG'],
    [-536, -86, 'KUPFERBERG'], [26, 489, 'BIRKENFELD'], [450, 413, 'SEEGÄRTEN'],
    [24, -492, 'SANDHANG'], [-532, -412, 'WESTHEIDE']
  ];
  const labels = [
    [-309, 11, 'Ringpark', -9], [-137, -194, 'Eichenhain', -14], [-15, 148, 'Uferwiese', -4],
    [292, -124, 'Radstadion', -10], [306, 178, 'Lindenpark', -11],
    [-272, 137, 'Velau', 19, 'water'], [154, -97, 'Velau', -73, 'water'],
    [252, 69, 'Werftkanal', -28, 'water'], [-34, 109, 'Velau', -22, 'water'],
    [-224, -21, 'Westbahnhof', 82, 'rail'], [-98, -72, 'Kesselstraße', 29, 'street'],
    [76, -87, 'Am Bogen', -45, 'street'], [-121, -5, 'Westallee', 3, 'street'],
    [89, 39, 'Lange Gasse', 32, 'street'], [201, -58, 'Hafenweg', -10, 'street'],
    [-34, -128, 'Nordring', 77, 'street'], [-146, 70, 'Mühlweg', -19, 'street'],
    [41, 206, 'Gartenring', -10, 'street'], [193, 108, 'Werftstraße', 33, 'street']
  ];

  function pattern(n, spec) {
    const [angle, wide, variant, offset] = spec.split(' ').map(Number);
    const w = 40 + wide * 17 + offset * 3, h = 30 + variant * 5;
    let seed = 41 + n * 117;
    function random() { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }
    let blocks = '', roads = '';
    for (let i = 0; i < 3; i++) {
      const x = i * w, y = i * h;
      roads += 'M' + (x + 1) + ' 0v' + (3 * h) + ' M0 ' + (y + 1) + 'h' + (3 * w);
      for (let j = 0; j < 3; j++) {
        const a = i * w, b = j * h;
        for (const z of [4, h - 9]) {
          for (let block = 4; block < w - 9;) {
            const len = Math.min(w - block - 2, 5 + Math.floor(12 * random()));
            const depth = 4 + Math.floor(random() * 4);
            if (random() > .15) blocks += 'M' + (a + block) + ' ' + (b + z) + 'h' + len + 'v' + depth + 'h-' + len + 'Z';
            block += len + Math.round(1 + 3 * random());
          }
        }
        if (random() > .2) blocks += 'M' + (a + 5) + ' ' + (b + 10) + 'h6v' + (h - 17) + 'h-6Z';
        if (random() > .15) blocks += 'M' + (a + w - 11) + ' ' + (b + 10) + 'h7v' + (h - 17) + 'h-7Z';
      }
    }
    return '<pattern id="block' + n + '" patternUnits="userSpaceOnUse" width="' + (w * 3) + '" height="' +
      (h * 3) + '" patternTransform="rotate(' + angle + ')"><rect width="100%" height="100%" fill="#edeae1"/><path d="' +
      blocks + '" fill="#dcd8ce"/><path d="' + roads + '" stroke="#fffefb" stroke-width="3.1"/></pattern>';
  }

  const lines = (d, color, width, attr = '') =>
    '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + width + '" ' + attr + '/>';

  function artwork() {
    const routes = mainRoads.join(' ');
    return '<defs>' + city.map(([spec], i) => pattern(i, spec)).join('') +
      '<pattern id="leaves" width="32" height="32" patternUnits="userSpaceOnUse">' +
      '<rect width="32" height="32" fill="#c6dfb1"/><g fill="#accd98"><circle cx="5" cy="5" r="2"/><circle cx="21" cy="11" r="2.8"/>' +
      '<circle cx="9" cy="22" r="2.3"/><circle cx="25" cy="29" r="1.5"/></g></pattern>' +
      '<pattern id="land" width="175" height="210" patternUnits="userSpaceOnUse" patternTransform="rotate(17)">' +
      '<rect width="175" height="210" fill="#e1e9cb"/><path d="M66 4h109v85H66ZM2 70h58v91H2Z" fill="#d5e5bf"/>' +
      '<path d="M0 0H63V210M0 0V210M0 166H175M63 93H175M0 2H175" stroke="#fdfcf4" stroke-width="4" fill="none"/></pattern>' +
      '</defs><rect x="-5000" y="-5000" width="10000" height="10000" fill="url(#land)"/>' +
      city.map(([, d], i) => '<path d="' + d + '" fill="url(#block' + i + ')"/>').join('') +
      parks.map(d => '<path d="' + d + '" fill="url(#leaves)"/>').join('') +
      lines(paths.join(' '), '#f9f8eb', 2.4) +
      '<g transform="translate(309 -100) rotate(-13)"><rect x="-30" y="-15" width="60" height="30" rx="15" fill="#b5cd9d" stroke="#f7f5e8" stroke-width="5"/>' +
      '<path d="M-21 -10h42v20h-42ZM0 -10v20" fill="none" stroke="white" opacity=".8"/></g>' +
      '<path d="M-410 -70q36 -8 45 13t26 9q13 13 -14 28t-30 -8t-27 -42M243 198q33 -13 45 -6t1 25t-40 -1Z" fill="#9bd1df"/>' +
      lines(river, '#cee1c5', 48) + lines(canal, '#d6e5ca', 23) +
      lines(river, '#83bfcf', 36) + lines(river, '#9ed3e5', 33) + lines(canal, '#a0d4e4', 15) +
      lines(rail, '#f9f6ec', 12) + lines(rail, '#939187', 5) + lines(rail, '#f4f2e9', 3) +
      lines(rail, '#939187', 3, 'stroke-dasharray="4.5 4.5"') +
      lines(routes, '#d9d4c7', 7.8, 'stroke-linejoin="round"') +
      lines(routes, '#fffefa', 6.1, 'stroke-linejoin="round"') +
      lines(paths[0], '#fcf9eb', 2.2, 'stroke-dasharray="4 2"') +
      '<path d="M-17 -20h27v29h-27Z" fill="#f3e7d4" stroke="#fff" stroke-width="3"/>';
  }
  let layer;
  function paint(surface, origin, scale, width, height, demo) {
    if (surface.dataset.style !== String(demo)) {
      surface.dataset.style = demo;
      surface.innerHTML = demo ?
        '<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' + artwork() + '</svg><div class="map-labels"></div>' :
        '<div class="graticule"></div>';
      layer = surface.firstElementChild;
    }
    const bar = document.getElementById('scale');
    const unit = [1, 2, 5].flatMap(n => [1, 10, 100, 1000, 10000, 100000].map(k => n * k))
      .filter(n => n * scale <= 85).sort((a, b) => b - a)[0] || 1;
    bar.style.width = unit * scale + 'px';
    bar.textContent = format(unit);
    if (!demo) {
      layer.style.setProperty('--step', unit * scale + 'px');
      return;
    }
    const { x, y } = project(world, origin);
    const k = scale * 4;
    layer.setAttribute('viewBox', [(x - width / scale / 2) / 4, (y - height / scale / 2) / 4,
      width / k, height / k].join(' '));
    const box = document.createDocumentFragment();
    for (const [px, py, text, rotation, kind = 'park'] of [
      ...quarters.map(a => [...a, 0, 'quarter']), ...labels]) {
      const left = width / 2 + (4 * px - x) * scale, top = height / 2 + (4 * py - y) * scale;
      if (left < 18 || left > width - 18 || top < 14 || top > height - 14) continue;
      if ((kind === 'street' && k < 1.1) || (kind !== 'quarter' && k < .82) ||
          (k < .42 && kind === 'quarter' && text !== 'ALTSTADT')) continue;
      const span = document.createElement('span');
      span.textContent = text;
      span.className = kind;
      span.style.left = left + 'px';
      span.style.top = top + 'px';
      span.style.transform = 'translate(-50%, -50%) rotate(' + rotation + 'deg)';
      box.append(span);
    }
    surface.lastElementChild.replaceChildren(box);
  }
  window.Atlas = { starts, amenities, stations, paint, world };
})();
