/**
 * Isometric drawing kit. x runs down-right, y runs down-left, z runs up. Every function returns SVG markup built
 * only from the constants in this file, never from user input, so it is safe to inline. Coordinates are rounded
 * so the server and the browser produce the same string.
 */
type Pt = [number, number];
type Faces = [string, string, string]; // top, left, right
type TextOpts = { fill?: string; w?: number; serif?: 1; a?: "start" | "middle" | "end" };

export const Art = (() => {
  const CX = Math.cos(Math.PI / 6);
  const P = (x: number, y: number, z = 0): Pt => [(x - y) * CX, (x + y) / 2 - z];
  const n = (v: number) => Math.round(v * 100) / 100;
  const s = (p: number[]) => p.map(v => v.toFixed(1)).join(' ');
  const pts = (a: number[][]) => a.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ');
  const INK = 'var(--ink)', ON2 = 'var(--on2)';
  const C: Record<"paper" | "rose" | "ox" | "teal" | "mint" | "sage" | "moon", Faces> = {
    paper: ['#ffffff', 'var(--p1)', 'var(--p2)'],
    rose: ['var(--r0)', 'var(--r1)', 'var(--r2)'],
    ox: ['var(--o0)', 'var(--o1)', 'var(--o2)'],
    teal: ['var(--t0)', 'var(--t1)', 'var(--t2)'],
    mint: ['var(--m0)', 'var(--m1)', 'var(--m2)'],
    sage: ['var(--l0)', 'var(--l1)', 'var(--l2)'], // sealed: only you can read it
    moon: ['var(--y0)', 'var(--y1)', 'var(--y2)'], // earning
  };
  const line = `stroke="${INK}" stroke-width="1.2" stroke-linejoin="round" vector-effect="non-scaling-stroke"`;
  const m = {
    // reads up and to the right on a flat top; origin is the left corner
    top: (x: number, y: number, z: number) => `matrix(.866 -.5 .866 .5 ${s(P(x, y, z))})`,
    flat: (x: number, y: number, z: number) => `matrix(.866 .5 -.866 .5 ${s(P(x, y, z))})`,
    left: (x: number, y: number, z: number) => `matrix(.866 .5 0 1 ${s(P(x, y, z))})`,
    right: (x: number, y: number, z: number) => `matrix(.866 -.5 0 1 ${s(P(x, y, z))})`,
  };
  const arc = (cx: number, cy: number, r: number, a: number, b: number, n = 5) => Array.from({ length: n + 1 }, (_, i): Pt => { const t = (a + (b - a) * i / n) * Math.PI / 180; return [cx + r * Math.cos(t), cy + r * Math.sin(t)]; });

  function slab(x: number, y: number, z: number, w: number, d: number, h: number, c = C.paper, r = 0, hatch = true) {
    const up = (p: Pt) => P(x + p[0], y + p[1], z + h), dn = (p: Pt) => P(x + p[0], y + p[1], z);
    const L = [...arc(r, d - r, r, 135, 90), ...arc(w - r, d - r, r, 90, 45)];
    const R = [...arc(w - r, d - r, r, 45, 0), ...arc(w - r, r, r, 0, -45)];
    const face = (a: Pt[], f: string) => `<polygon points="${pts([...a.map(up), ...a.map(dn).reverse()])}" fill="${f}" ${line}/>`;
    const poly = pts([...R.map(up), ...R.map(dn).reverse()]);
    return face(L, c[1]) + face(R, c[2]) + (hatch ? `<polygon points="${poly}" fill="url(#hatch)"/>` : '') +
      `<rect width="${w}" height="${d}" rx="${r}" transform="${m.flat(x, y, z + h)}" fill="${c[0]}" ${line}/>`;
  }
  function cyl(x: number, y: number, z: number, R: number, h: number, c = C.paper, flutes = 0) {
    const [a, b] = P(x, y, z + h).map(n), rx = n(R * 1.2247), ry = n(R * .7071), lo = n(b + h);
    let o = `<path d="M${n(a - rx)} ${b}V${lo}A${rx} ${ry} 0 0 0 ${n(a + rx)} ${lo}V${b}Z" fill="${c[1]}" ${line}/>` +
      `<path d="M${n(a + rx * .12)} ${b}V${n(lo + ry)}A${rx} ${ry} 0 0 0 ${n(a + rx)} ${lo}V${b}Z" fill="${c[2]}"/>`;
    for (let i = 1; i < flutes; i++) { const t = Math.PI * i / flutes, u = a + rx * Math.cos(t), v = ry * Math.sin(t); o += `<path d="M${u.toFixed(1)} ${(b + v).toFixed(1)}v${h}" ${line} stroke-opacity=".55"/>`; }
    return o + `<path d="M${n(a - rx)} ${b}V${lo}A${rx} ${ry} 0 0 0 ${n(a + rx)} ${lo}V${b}" fill="none" ${line}/><ellipse cx="${a}" cy="${b}" rx="${rx}" ry="${ry}" fill="${c[0]}" ${line}/>`;
  }
  function rosette(R: number, k: number, a: number, rings: number, N = 220) {
    let o = '';
    for (let j = 0; j < rings; j++) {
      const r0 = R * (1 - j * .085); const d: string[] = [];
      for (let i = 0; i <= N; i++) { const t = 2 * Math.PI * i / N, r = r0 * (1 - a + a * Math.cos(k * t + j * .42)); d.push((r * Math.cos(t)).toFixed(1) + ' ' + (r * Math.sin(t)).toFixed(1)); }
      o += 'M' + d.join('L') + 'Z';
    }
    return o;
  }
  const seal = (R: number, k: number, a: number, rings: number, col = INK, w = .7, op = 1) => `<path d="${rosette(n(R), k, a, rings, Math.min(220, k * 10))}" fill="none" stroke="${col}" stroke-width="${w}" stroke-opacity="${op}" vector-effect="non-scaling-stroke"/>`;
  function coin(x: number, y: number, z: number, R = 24, c = C.mint, h = 8) {
    return cyl(x, y, z, R, h, c, 7) + `<g transform="${m.flat(x, y, z + h)}"><circle r="${n(R * .74)}" fill="none" ${line}/><circle r="${n(R * .36)}" fill="${c[1]}" ${line}/></g>`;
  }
  const stack = (x: number, y: number, z: number, count: number, R: number, c: Faces) => Array.from({ length: count }, (_, i) => coin(x, y, z + i * 9, R, c)).join('');
  const T = (x: number, y: number, t: string, size: number, o: TextOpts = {}) => `<text x="${x}" y="${y}" font-size="${size}" fill="${o.fill || INK}" font-weight="${o.w || 500}" ${o.serif ? `font-family="var(--serif)"` : ''} text-anchor="${o.a || 'start'}">${t}</text>`;
  const bar = (x: number, y: number, w: number, h = 12, f = INK) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"/>`;
  const frame = (w: number, h: number, g = 7, col = INK) => `<rect x="${g}" y="${g}" width="${w - 2 * g}" height="${h - 2 * g}" fill="none" stroke="${col}" stroke-width="1" vector-effect="non-scaling-stroke"/>`;
  const shadow = (x: number, y: number, z: number, w: number, d: number, r = 4, op = .16) => `<rect width="${w}" height="${d}" rx="${r}" transform="${m.flat(x, y, z)}" fill="var(--sh)" fill-opacity="${op}"/>`;
  const wrap = (box: string, label: string, body: string, cls = '') => `<svg class="${cls}" viewBox="${box}" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'} font-family="var(--sans)">${body}</svg>`;

  // A flat certificate: long side runs along y so text reads up and to the right
  function cert(x: number, y: number, z: number, w: number, d: number, h: number, inner: (w: number, h: number) => string, c = C.paper) {
    return slab(x, y, z, w, d, h, c, 0) + `<g transform="${m.top(x, y + d, z + h)}">${inner(d, w)}</g>`;
  }

  // The crescent and 14-point star, in the exact proportions of the Malaysian flag. 4080 x 2880, centred on 3360, 1920.
  const CRESCENT_STAR = 'M4200 720l107 732 414-613-222 706 639-373-506 540 738-59-690 267 690 267-738-59 506 540-639-373 222 706-414-613-107 732-107-732-414 613 222-706-639 373 506-540-738 59 690-267-690-267 738 59-506-540 639 373-222-706 414 613zM3600 750a1280 1280 0 1 0 0 2340 1440 1440 0 1 1 0-2340z';
  const crescentStar = (cx: number, cy: number, w: number, fill = '#fc0') => `<path fill="${fill}" transform="translate(${cx} ${cy}) scale(${(w / 4080).toFixed(5)}) translate(-3360 -1920)" d="${CRESCENT_STAR}"/>`;
  // Small pictures for lists: one clear idea each, readable at 40 px

  // The Bulan moon is full, and a calm woman's face looks out of it, like the portrait on a banknote. She's our own drawing
  // and isn't a figure from any religion. This small version is for the logo, and app/icon.svg and public/brand/face.svg are
  // the same shapes. public/brand/moon.svg is the large one. Moon radius: 50.
  const FACE = '<path fill="#0f3a30" d="M0 -39C-22.7 -39.8 -34 -26 -34 -6.6C-34 11.2 -37 19 -41.5 27.9A50 50 0 0 0 41.5 27.9C37 19 34 11.2 34 -6.6C34 -26 22.7 -39.8 0 -39Z"/><path fill="#1f6552" d="M-8.9 22V37C-10.5 43.6 -15 45 -19 46.25A50 50 0 0 0 19 46.25C15 45 10.5 43.6 8.9 37V22Z"/><path fill="#164c3d" d="M0 22H8.9V37C10.5 43.6 15 45 19 46.25A50 50 0 0 1 0 50Z"/><path fill="#1f6552" d="M0 -29.3C13 -29.3 21.1 -19.5 21.1 -5.8C21.1 12.9 9.7 29.9 0 29.9C-9.7 29.9 -21.1 12.9 -21.1 -5.8C-21.1 -19.5 -13 -29.3 0 -29.3Z"/><path fill="#2f836b" d="M0 -29.3C-13 -29.3 -21.1 -19.5 -21.1 -5.8C-21.1 12.9 -9.7 29.9 0 29.9Z"/><path fill="none" stroke="#f3c874" stroke-width="4" d="M-23.1 -11.4C-19.4 -23.6 -9.7 -30.1 0 -30.1C9.7 -30.1 19.4 -23.6 23.1 -11.4"/><path fill="#f3c874" d="M3.2 0C6.2 -5.8 13.4 -6.3 17.5 -1.4C13.8 3.1 6.8 3.6 3.2 0ZM-3.2 0C-6.2 -5.8 -13.4 -6.3 -17.5 -1.4C-13.8 3.1 -6.8 3.6 -3.2 0ZM-9.7 33.1C-4 36.8 4 36.8 9.7 33.1V37.5C4 41.2 -4 41.2 -9.7 37.5Z"/><path fill="none" stroke="#0a2a22" stroke-width="2.1" stroke-linecap="round" d="M2.9 .1C6.5 4 13.8 3.6 17.8 -1.4M-2.9 .1C-6.5 4 -13.8 3.6 -17.8 -1.4"/><g fill="#f3c874"><circle cx="25.1" cy="16.1" r="4.9"/><circle cx="-25.1" cy="16.1" r="4.9"/></g><path fill="#dc8e50" d="M-7 19C-3.7 16.1 -1.6 16.1 0 17.2C1.6 16.1 3.7 16.1 7 19C3.6 23.9 -3.6 23.9 -7 19Z"/>';
  const full = (r: number, edge = '') => `<circle r="${n(r)}" fill="var(--y0)"/><image href="/brand/face.svg" x="${n(-r)}" y="${n(-r)}" width="${n(r * 2)}" height="${n(r * 2)}"/><circle r="${n(r)}" fill="none" ${edge}/>`;
  // Too small for a face: a plain coin with a rim
  const plain = (r: number) => `<circle r="${n(r)}" fill="var(--y0)" ${line}/><circle r="${n(r * .6)}" fill="none" stroke="var(--y2)" stroke-width="1.6"/>`;
  // The stamp on a certificate: the moon inside a fine engraved ring
  const stamp = (R: number) => seal(R, 26, .06, 3, INK, .8, .75) + full(R * .72, line);
  // The logo and the tab icon: the moon as a thick coin
  const moon = (size = 32) => `<svg width="${size}" height="${size}" viewBox="-61 -53 114 114" aria-hidden="true"><path fill="var(--t1, #dc8e50)" d="M-35.4 -35.4L-43.4 -27.4A50 50 0 0 0 27.4 43.4L35.4 35.4Z"/><circle r="50" fill="var(--y0, #ffdf94)"/>${FACE}</svg>`;
  // The large moon with its light and its wreath of rice. The file leaves room for the light, so the moon is two thirds of its width.
  const lady = (x: number, y: number, r: number) => `<image href="/brand/moon.svg" x="${n(x - r * 1.5)}" y="${n(y - r * 1.5)}" width="${n(r * 3)}" height="${n(r * 3)}"/>`;
  function hero() {
    let o = lady(322, -262, 132); const W = 250, D = 330;
    o += shadow(-26, -26, 0, W + 92, D + 92, 0, .32);
    o += slab(-30, -30, 0, W + 60, D + 60, 16, C.rose) + slab(-14, -14, 16, W + 28, D + 28, 16, C.paper);
    const F = 32, H = 126;
    const cols: Pt[] = []; for (const x of [28, 125, 222]) for (const y of [28, 119, 211, 302]) cols.push([x, y]);
    const items: [number, () => string][] = [...cols.map(([x, y]): [number, () => string] => [x + y, () => slab(x - 18, y - 18, F, 36, 36, 7, C.paper) + cyl(x, y, F + 7, 14, H - 16, C.paper, 6) + slab(x - 18, y - 18, F + H - 9, 36, 36, 9, C.paper)]),
      [125 + 165 + 1, () => slab(83, 103, F, 84, 124, 74, C.ox)]];
    items.sort((a, b) => a[0] - b[0]).forEach(i => o += i[1]());
    // roof
    o += slab(-10, -10, F + H, W + 20, D + 20, 18, C.teal) + slab(6, 6, F + H + 18, W - 12, D - 12, 10, C.mint);
    o += shadow(14, 14, F + H + 28, W - 28, D - 28, 0, .26);
    // the certificate, floating
    o += `<g class="float">` + cert(-8, -8, F + H + 84, W + 16, D + 16, 8, (w, h) =>
      frame(w, h, 10) + T(32, 62, 'Money Market Fund', 28.5, { serif: 1, w: 600 }) + T(30, 150, 'You hold', 22) + bar(30, 168, 150, 36) +
      `<g transform="translate(${w - 88} ${h - 88})">${stamp(66)}</g>`) + `</g>`;
    // chain of blocks in front, running to the door
    [396, 478, 560].forEach((y, i) => { if (i) o += slab(116, y - 26, 16, 12, 26, 10, C.moon); o += slab(94, y, 0, 56, 56, 44, i % 2 ? C.paper : C.ox) + `<g transform="${m.left(94, y + 56, 44)}">${bar(12, 16, 32, 11, i % 2 ? INK : '#fff')}</g>`; });
    // coins on the right
    o += stack(340, 60, 0, 5, 30, C.moon) + stack(404, 78, 0, 2, 30, C.paper) + stack(352, 136, 0, 3, 30, C.teal);
    // proof card
    o += shadow(330, 206, 0, 124, 200, 0, .3) + `<g class="float b">` + cert(330, 206, 74, 124, 200, 7, (w, h) =>
      frame(w, h, 8, ON2) + T(24, 60, 'Yes', 46, { fill: ON2, serif: 1, w: 600 }) + T(24, 94, 'Holds 1,000 or more', 17, { fill: ON2 }), C.teal) + `</g>`;
    return wrap('-440 -440 945 875', 'Isometric drawing of a small treasury building. Above it shines a full moon with a calm woman’s face, her eyes closed. A fund certificate floats above the roof with the amount covered by a solid bar. A card beside the building says: yes, holds 1,000 or more.', o, 'hero-art');
  }

  // An order: a covered amount and a stamp
  const order = (w: number, h: number, col = INK) => frame(w, h, 6, col) + bar(18, h / 2 - 9, w * .42, 18, col) + `<g transform="translate(${n(w - 30)} ${n(h / 2)})">${plain(17)}</g>`;
  const envelope = (x: number, y: number, z: number, c = C.paper) => cert(x, y, z, 86, 126, 8, (w, h) => order(w, h, c === C.ox ? '#fff' : INK), c);
  const V = '-182 -130 364 272', VB = '-205 -128 410 306';
  const step = {
    put: () => wrap(V, 'A deposit slip for 500 USDT beside a stack of coins', shadow(-56, -78, -44, 112, 156) + cert(-54, -78, 10, 108, 156, 7, (w, h) => frame(w, h, 7) + T(18, 60, '500', 44, { serif: 1, w: 600 }) + T(18, 88, 'USDT', 20, { w: 600 })) + stack(80, -40, -44, 3, 24, C.moon)),
    out: () => wrap(V, 'Stacks of coins back in your wallet', slab(-70, -84, -56, 140, 168, 14, C.ox) + slab(-60, -74, -42, 120, 148, 4, C.sage) + stack(-14, -34, -38, 7, 28, C.moon) + stack(6, 36, -38, 4, 28, C.paper)),
    seal: () => wrap(V, 'An order with its amount covered by a solid bar', shadow(-50, -72, -44, 100, 146) + envelope(-46, -64, 12) + stack(74, -40, -44, 3, 22, C.moon)),
    batch: () => wrap(V, 'Several sealed orders stacked in one tray', slab(-66, -86, -56, 132, 172, 16, C.sage) + [0, 1, 2, 3].map(i => envelope(-44, -63, -38 + i * 22, i === 3 ? C.ox : C.paper)).join('')),
    total: () => wrap(V, 'One sheet showing only the total for the day', slab(-64, -86, -50, 128, 172, 12, C.sage) + cert(-58, -80, -12, 116, 160, 8, (w, h) => frame(w, h, 7) + T(18, 36, 'All orders', 18, { w: 600 }) + T(18, 80, '42,000', 38, { serif: 1, w: 600 }))),
    units: () => wrap(V, 'A fund certificate in the holder’s wallet', slab(-66, -86, -54, 132, 172, 14, C.ox) + slab(-58, -78, -40, 116, 156, 4, C.sage) + cert(-56, -76, 10, 112, 152, 7, (w, h) => frame(w, h, 7) + T(18, 40, 'Yours', 22, { serif: 1, w: 600 }) + bar(18, 58, 52, 18) + `<g transform="translate(${w - 42} ${h / 2 + 4})">${stamp(32)}</g>`)),
  };
  // A thick shape lying flat: the path is in floor units, and it's raised by h
  const raised = (d: string, x: number, y: number, z: number, h: number, c: Faces) => `<path d="${d}" transform="${m.flat(x, y, z)}" fill="${c[2]}" ${line}/>` + Array.from({ length: h - 1 }, (_, i) => `<path d="${d}" transform="${m.flat(x, y, z + i + 1)}" fill="${c[2]}"/>`).join('') + `<path d="${d}" transform="${m.flat(x, y, z + h)}" fill="${c[0]}" ${line}/>`;
  const poly = (a: Pt[]) => 'M' + a.map(p => s(p)).join('L') + 'Z';
  const at = (r: number, deg: number): Pt => [r * Math.cos(deg * Math.PI / 180), r * Math.sin(deg * Math.PI / 180)];
  // A curved arrow from angle a to angle b, and a straight one along the screen's left to right
  const turn = (a: number, b: number, r0 = 46, r1 = 74) => poly([...arc(0, 0, r1, a, b, 14), at(r1 + 15, b), at((r0 + r1) / 2, b + 30), at(r0 - 15, b), ...arc(0, 0, r0, b, a, 14)]);
  const across = (L: number, dir: 1 | -1) => { const q = Math.SQRT1_2, p = (u: number, v: number): Pt => [(u * dir + v) * q, (-u * dir + v) * q]; return poly([p(-L, -7), p(L - 26, -7), p(L - 26, -19), p(L, 0), p(L - 26, 19), p(L - 26, 7), p(-L, 7)]); };
  const padlock = (x: number, y: number, k: number) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-11 -2v-9a11 11 0 0 1 22 0v9" fill="none" stroke="#fff" stroke-width="6"/><rect x="-18" y="-3" width="36" height="28" rx="4" fill="var(--y0)" ${line}/><circle cy="9" r="4" fill="${INK}"/><path d="M0 9v8" stroke="${INK}" stroke-width="3.5"/></g>`;
  const wheel = (r: number) => `<circle r="${r}" fill="#fff" ${line}/><circle r="${n(r * .78)}" fill="var(--m0)" ${line}/>${[0, 60, 120].map(a => `<path d="M${n(-r * .6)} 0H${n(r * .6)}" transform="rotate(${a})" stroke="${INK}" stroke-width="${n(r * .13)}" stroke-linecap="round"/>`).join('')}<circle r="${n(r * .2)}" fill="var(--y0)" ${line}/>`;
  const icon = {
    funds: () => wrap(V, '', [0, 1, 2].map(i => cert(-58, -80, -54 + i * 36, 116, 160, 8, (w, h) => frame(w, h, 7, i ? INK : ON2) + (i === 2 ? T(20, 42, 'Fund', 27, { serif: 1, w: 600 }) + bar(20, 62, 50, 18) + `<g transform="translate(${w - 46} ${h / 2 + 4})">${stamp(34)}</g>` : ''), [C.teal, C.sage, C.paper][i])).join('')),
    order: () => wrap(V, '', shadow(-50, -72, -44, 100, 146) + envelope(-46, -64, 12, C.sage) + stack(74, -40, -44, 3, 22, C.moon)),
    save: () => wrap(V, '', slab(-90, -60, -64, 180, 120, 12, C.sage) + stack(-54, -2, -52, 2, 27, C.moon) + stack(2, -2, -52, 5, 27, C.moon) + stack(58, -2, -52, 9, 27, C.moon)),
    borrow: () => wrap(V, '', slab(-92, -62, -62, 184, 124, 12, C.sage) + slab(-74, -42, -50, 82, 84, 74, C.ox) + slab(-78, -46, 24, 90, 92, 10, C.paper) + `<g transform="${m.left(-74, 42, 24)}">${padlock(41, 34, 1.15)}</g>` + stack(58, 18, -50, 4, 25, C.moon)),
    loop: () => wrap('-160 -124 320 239', '', cyl(0, 0, -44, 86, 12, C.sage) + raised(turn(200, 335), 0, 0, -32, 13, C.teal) + coin(0, 0, -32, 25, C.moon, 26) + raised(turn(20, 155), 0, 0, -32, 13, C.ox)),
    vault: () => wrap(VB, '', slab(-88, -88, -86, 176, 176, 12, C.sage) + slab(-64, -64, -74, 128, 128, 96, C.teal) + `<g transform="${m.left(-64, 64, 22)}"><g transform="translate(64 48)">${wheel(36)}</g></g><g transform="${m.right(64, 64, 22)}">${T(64, 60, 'USDT', 33, { fill: ON2, serif: 1, w: 600, a: 'middle' })}</g>` + stack(-28, 14, 22, 2, 26, C.paper) + stack(26, -18, 22, 5, 26, C.moon)),
    yield: () => wrap(V, '', shadow(-60, -86, -50, 120, 172) + cert(-60, -86, -6, 120, 172, 9, (w, h) => `<rect width="${w}" height="30" fill="${C.ox[0]}" ${line}/>` + [30, w - 30].map(x => `<circle cx="${x}" cy="15" r="6" fill="#fff" ${line}/>`).join('') + T(22, 96, '%', 72, { w: 700 }) + bar(104, 52, 48, 15) + bar(104, 78, 32, 15, 'var(--t0)')) + stack(96, 34, -50, 3, 24, C.moon)),
    cash: () => wrap(VB, '', slab(-88, -88, -86, 176, 176, 12, C.sage) + slab(-64, -64, -74, 128, 128, 88, C.ox) + `<g transform="${m.left(-64, 64, 14)}">${crescentStar(64, 44, 88)}</g>` + slab(-26, -64, 14, 52, 128, 3, C.sage) + stack(0, 4, 17, 5, 28, C.moon)),
    halal: () => wrap(V, '', shadow(-60, -86, -50, 120, 172) + cert(-60, -86, -6, 120, 172, 9, (w, h) => `<rect width="74" height="${h}" fill="${C.ox[2]}" ${line}/>` + crescentStar(37, h / 2, 66) + bar(90, 26, 62, 13) + bar(90, 53, 44, 13, 'var(--t0)') + bar(90, 80, 56, 13), C.paper) + stack(96, 34, -50, 3, 24, C.moon)),
    prove: () => wrap(VB, '', shadow(-64, -98, -60, 128, 196) + cert(-64, -98, 0, 128, 196, 8, (w, h) => frame(w, h, 8) + T(24, 66, 'Yes', 52, { serif: 1, w: 600 }) + bar(24, 84, 64, 18) + `<g transform="translate(${w - 52} ${h / 2})">${stamp(36)}</g>`, C.paper)),
    swap: () => wrap('-160 -124 320 239', '', raised(across(66, 1), -44, -44, -30, 11, C.ox) + coin(-54, 54, -34, 38, C.moon, 20) + coin(54, -54, -34, 38, C.sage, 20) + raised(across(66, -1), 48, 48, -30, 11, C.teal)),
  };
  /**
   * Isometric icons, one per product and screen. Each is a single bold object, so it still reads at 30 px in the menu
   * and looks finished at 90 px on a card.
   */
  const gear = () => { const a: Pt[] = []; for (let i = 0; i < 8; i++) { const c = i * 45; a.push(at(33, c - 15), at(45, c - 9), at(45, c + 9), at(33, c + 15)); } return poly(a); };
  const plus = (L: number, w: number) => poly([[-w, -L], [w, -L], [w, -w], [L, -w], [L, w], [w, w], [w, L], [-w, L], [-w, w], [-L, w], [-L, -w], [-w, -w]]);
  const spin = (d: string) => d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, a, b) => `${n((+a - +b) * Math.SQRT1_2)} ${n((+a + +b) * Math.SQRT1_2)}`);
  const disc = (z: number, r: number, f: string) => `<circle r="${r}" transform="${m.flat(0, 0, z)}" fill="${f}" ${line}/>`;
  const col = (x: number, y: number, z: number, h: number, c: Faces) => slab(x - 5, y - 5, z, 10, 10, h, c, 0);
  const mini = (body: string, box = '-64 -64 128 128') => wrap(box, '', body, 'mini');
  const iso = {
    portfolio: () => mini(slab(-42, -42, -24, 38, 38, 44, C.sage) + slab(4, -42, -24, 38, 38, 22, C.moon) + slab(-42, 4, -24, 38, 38, 26, C.teal) + slab(4, 4, -24, 38, 38, 12, C.paper), '-75 -73 150 150'),
    activity: () => mini(slab(-34, -44, -14, 68, 88, 14, C.sage) + cert(-30, -40, 0, 60, 80, 8, (w, h) => [15, 31, 47].map((y, i) => `<circle cx="14" cy="${y}" r="5" fill="${['var(--t1)', 'var(--y1)', 'var(--l2)'][i]}"/>` + bar(25, y - 4, [42, 30, 38][i], 8)).join('')), '-70 -65 140 140'),
    tools: () => mini(cert(-34, -46, -12, 68, 92, 18, (w) => `<rect x="9" y="8" width="${w - 18}" height="17" rx="2" fill="var(--l1)" ${line}/>` + [0, 1, 2, 3].map(i => [0, 1].map(j => `<rect x="${9 + i * 19.5}" y="${32 + j * 16}" width="14" height="11" rx="2" fill="${i === 3 ? 'var(--t1)' : 'var(--ink)'}"/>`).join('')).join('')), '-72 -69 144 144'),
    funds: () => mini([0, 1, 2].map(i => cert(-32, -44, -26 + i * 18, 64, 88, 7, (w, h) => i === 2 ? frame(w, h, 5) + bar(13, 17, 30, 9) + bar(13, 34, 20, 9, 'var(--t1)') + `<g transform="translate(${w - 25} ${h / 2 + 3})">${plain(15)}</g>` : '', [C.ox, C.teal, C.paper][i])).join(''), '-68 -64 137 137'),
    stocks: () => mini(slab(-46, -26, -34, 92, 52, 7, C.sage) + slab(-38, -13, -27, 20, 26, 22, C.moon) + slab(-10, -13, -27, 20, 26, 44, C.teal) + slab(18, -13, -27, 20, 26, 68, C.ox), '-65 -49 130 130'),
    vault: () => mini(slab(-36, -36, -40, 72, 72, 62, C.teal) + `<g transform="${m.left(-36, 36, 22)}"><rect x="8" y="8" width="56" height="46" rx="4" fill="#fff" ${line}/><g transform="translate(36 31)">${wheel(18)}</g></g>` + coin(0, 0, 22, 22, C.moon, 9), '-69 -60 139 139'),
    yield: () => mini(slab(-36, -36, -36, 72, 72, 66, C.paper) + `<g transform="${m.left(-36, 36, 30)}">${T(36, 52, '%', 54, { w: 800, a: 'middle' })}</g><g transform="${m.right(36, 36, 30)}"><path d="M11 52L28 35l12 9L61 17" fill="none" stroke="var(--t2)" stroke-width="7" stroke-linejoin="round"/></g>` + slab(-36, -36, 30, 72, 72, 5, C.moon), '-74 -73 148 148'),
    lend: () => mini(slab(-50, -32, -30, 100, 64, 8, C.sage) + [0, 1, 2, 3, 4].map(i => coin(-22, 0, -22 + i * 10, 22, C.moon, 9)).join('') + [0, 1].map(i => coin(27, 0, -22 + i * 10, 20, C.teal, 9)).join(''), '-74 -65 147 147'),
    loop: () => mini(cyl(0, 0, -24, 38, 10, C.sage) + `<g transform="translate(0 1) scale(.52)">${raised(turn(200, 335), 0, 0, 28, 14, C.teal)}${coin(0, 0, 28, 26, C.moon, 30)}${raised(turn(20, 155), 0, 0, 28, 14, C.ox)}</g>`, '-72 -76 144 144'),
    pools: () => mini(cyl(0, 0, -26, 44, 24, C.paper) + disc(-2, 38, 'var(--l1)') + `<ellipse cx="-4" cy="6" rx="24" ry="12" fill="none" stroke="#fff" stroke-width="2.5" stroke-opacity=".8"/>` + coin(-12, 12, 4, 16, C.moon, 8) + coin(14, -14, 14, 16, C.teal, 8), '-68 -58 137 137'),
    add: () => mini(slab(-40, -40, -30, 80, 80, 14, C.sage) + raised(spin(plus(32, 11)), 0, 0, -14, 20, C.teal), '-72 -55 144 144'),
    swap: () => mini(`<g transform="scale(.62)">${raised(across(62, 1), -36, -36, -30, 15, C.ox)}${coin(-50, 50, -34, 36, C.moon, 22)}${coin(50, -50, -34, 36, C.sage, 22)}${raised(across(62, -1), 40, 40, -30, 15, C.teal)}</g>`, '-85 -70 170 170'),
    certificate: () => mini(shadow(-32, -46, -34, 64, 92, 4, .3) + cert(-34, -48, -4, 68, 96, 9, (w, h) => frame(w, h, 5) + bar(14, 18, 34, 10) + bar(14, 36, 24, 10, 'var(--l2)') + `<g transform="translate(${w - 27} ${h / 2 + 2})">${stamp(20)}</g>`), '-74 -60 147 147'),
    sealed: () => mini(slab(-34, -26, -40, 68, 52, 46, C.sage) + `<g transform="${m.left(-34, 26, 6)}"><circle cx="34" cy="18" r="9" fill="${INK}"/><path d="M34 20v15" stroke="${INK}" stroke-width="8"/></g><g transform="${m.left(-34, 4, 6)}"><path d="M16 0V-20a18 18 0 0 1 36 0V0" fill="none" stroke="${INK}" stroke-width="13"/><path d="M16 1V-20a18 18 0 0 1 36 0V1" fill="none" stroke="var(--y1)" stroke-width="10"/></g>`, '-72 -72 144 144'),
    access: () => mini(slab(-42, -42, -28, 84, 84, 10, C.sage) + raised('M-26 -26a17 17 0 0 1 28 14L30 16v14H16l-5-6-7 0 0-7-10-10a17 17 0 0 1-20-33z', 0, 0, -18, 15, C.moon) + `<circle cx="-15" cy="-15" r="6" transform="${m.flat(0, 0, -3)}" fill="var(--l2)" ${line}/>`, '-75 -55 150 150'),
    manager: () => mini(cert(-38, -50, -34, 76, 100, 8, (w, h) => bar(12, h - 24, 34, 8) + bar(12, h - 42, 22, 8, 'var(--l2)')) + slab(-22, -26, -26, 44, 44, 14, C.ox) + cyl(0, -4, -12, 8, 26, C.teal) + cyl(0, -4, 14, 14, 10, C.teal), '-79 -58 157 157'),
    settings: () => mini(raised(gear(), 0, 0, -20, 20, C.sage) + disc(0, 15, 'var(--deep)'), '-79 -69 159 159'),
    more: () => mini([[-30, 30, C.moon], [0, 0, C.sage], [30, -30, C.teal]].map(([x, y, c]) => slab((x as number) - 13, (y as number) - 13, -14, 26, 26, 26, c as Faces)).join(''), '-77 -76 154 154'),
    halal: () => mini(slab(-40, -40, -26, 80, 80, 18, C.ox) + `<g transform="${m.top(-40, 40, -8)}">${crescentStar(41, 40, 66)}</g>`, '-72 -55 144 144'),
    // products
    money: () => mini(slab(-46, -46, -36, 92, 92, 7, C.sage) + [0, 1, 2].map(i => coin(-20, -20, -29 + i * 10, 19, C.moon, 9)).join('') + [0, 1, 2, 3, 4].map(i => coin(22, -20, -29 + i * 10, 19, C.moon, 9)).join('') + [0, 1].map(i => coin(-20, 22, -29 + i * 10, 19, C.moon, 9)).join('') + [0, 1, 2].map(i => coin(22, 22, -29 + i * 10, 19, C.moon, 9)).join(''), '-82 -58 164 164'),
    bond: () => mini(slab(-44, -44, -38, 88, 88, 7, C.sage) + slab(-37, -37, -31, 74, 74, 5, C.paper) + slab(-20, -20, -26, 40, 40, 36, C.ox) + [[-28, -28], [0, -28], [28, -28], [-28, 0], [28, 0], [-28, 28], [0, 28], [28, 28]].sort((a, b) => a[0] + a[1] - b[0] - b[1]).map(([x, y]) => col(x, y, -26, 36, C.paper)).join('') + slab(-40, -40, 10, 80, 80, 8, C.teal) + slab(-27, -27, 18, 54, 54, 7, C.moon), '-79 -67 157 157'),
    shariah: () => mini(slab(-38, -38, -38, 76, 76, 60, C.ox) + `<g transform="${m.left(-38, 38, 22)}">${crescentStar(39, 30, 58)}</g><g transform="${m.right(38, 38, 22)}"><path d="M12 48L30 32l12 8 20-24" fill="none" stroke="var(--y0)" stroke-width="6" stroke-linejoin="round"/></g>` + slab(-38, -38, 22, 76, 76, 6, C.moon), '-73 -68 147 147'),
    shariahcash: () => mini(slab(-38, -38, -40, 76, 76, 54, C.ox) + `<g transform="${m.left(-38, 38, 14)}">${crescentStar(39, 27, 54)}</g>` + slab(-16, -38, 14, 32, 76, 3, C.sage) + [0, 1, 2].map(i => coin(0, 2, 17 + i * 9, 18, C.moon, 8)).join(''), '-69 -58 138 138'),
    bitcoin: () => mini(slab(-44, -44, -34, 88, 88, 9, C.sage) + cyl(0, 0, -25, 38, 24, C.moon, 12) + `<g transform="${m.top(-38, 38, -1)}"><circle cx="38" cy="38" r="31" fill="none" ${line}/>${T(38, 57, '₿', 54, { w: 700, a: 'middle' })}</g>`, '-79 -55 157 157'),
    order: () => mini(slab(-44, -32, -34, 88, 64, 8, C.sage) + cert(-30, -44, -8, 60, 88, 9, (w, h) => frame(w, h, 5, '#fff') + bar(14, h / 2 - 6, 32, 12, '#fff') + `<g transform="translate(${w - 23} ${h / 2})">${plain(14)}</g>`, C.ox), '-68 -51 137 137'),
  };
  function vault() {
    let o = shadow(-150, -150, -96, 300, 300, 0, .3) + slab(-140, -140, -96, 280, 280, 14, C.sage) + slab(-122, -122, -82, 244, 244, 10, C.paper) + slab(-104, -104, -72, 208, 208, 168, C.teal);
    // round door on the left face
    o += `<g transform="${m.left(-104, 104, 96)}"><rect x="13" y="13" width="182" height="142" rx="8" fill="none" stroke="${ON2}" stroke-opacity=".5" vector-effect="non-scaling-stroke"/><g transform="translate(104 84)">${wheel(60)}</g></g>`;
    o += `<g transform="${m.right(104, 104, 96)}">${T(104, 84, 'Your USDT', 35, { fill: ON2, serif: 1, w: 600, a: 'middle' })}${T(104, 118, 'on BNB', 23, { fill: ON2, w: 600, a: 'middle' })}</g>`;
    o += slab(-50, -8, 96, 100, 16, 3, C.ox) + `<g class="float">${coin(-60, -60, 128, 28, C.moon)}${coin(58, -30, 150, 28, C.sage)}${coin(-6, 44, 124, 28, C.paper)}</g>`;
    return wrap('-262 -232 524 474', 'Isometric strongbox. Coins from other chains drop in at the top. Its side reads: your USDT on BNB.', o, 'vault-art');
  }

  // The sealing block: an order drops in, nothing readable comes out
  function sealer() {
    let o = slab(-114, -114, -88, 228, 228, 12, C.sage) + slab(-98, -98, -76, 196, 196, 12, C.paper) + slab(-80, -80, -64, 160, 160, 112, C.teal);
    o += `<g transform="${m.left(-80, 80, 48)}"><g transform="translate(80 56)">${full(37, line)}</g></g><g transform="${m.right(80, 80, 48)}">${T(80, 58, 'Sealed', 36, { serif: 1, w: 600, a: 'middle' })}${T(80, 85, 'with Zama', 19, { w: 600, a: 'middle' })}</g>`;
    o += slab(-64, -64, 48, 128, 128, 6, C.paper) + slab(-10, -56, 54, 20, 112, 2, C.ox);
    o += `<g class="env"><g class="float">${cert(-40, -60, 104, 80, 120, 7, (w, h) => order(w, h))}</g></g>`;
    return wrap('-205 -205 410 410', 'Isometric sealing block. An order goes in at the top and its amount is covered.', o, 'sealer');
  }

  // The press: sealed orders go in, one total shows, certificates come out
  function press(total = '42,000') {
    let o = shadow(-14, -14, -14, 700, 236, 0, .3) + slab(-20, -20, -14, 690, 226, 14, C.paper) + slab(-6, -6, 0, 662, 198, 8, C.rose);
    // intake tower
    o += slab(14, 18, 8, 116, 150, 92, C.sage) + `<g transform="${m.left(14, 168, 100)}">${T(58, 42, 'Sealed', 29, { serif: 1, w: 600, a: 'middle' })}${T(58, 68, 'orders in', 20, { w: 600, a: 'middle' })}</g>`;
    o += slab(26, 30, 100, 92, 126, 5, C.paper);
    for (let i = 0; i < 3; i++) o += envelope(30, 34, 109 + i * 20, i === 2 ? C.ox : C.paper);
    o += `<g class="float">` + envelope(26, 30, 212) + `</g>`;
    // belt
    o += slab(130, 42, 8, 500, 102, 30, C.mint);
    for (let i = 0; i < 20; i++) o += `<path d="M${s(P(142 + i * 25, 144, 38))}V${(P(142 + i * 25, 144, 38)[1] + 30).toFixed(1)}" ${line} stroke-opacity=".5"/>`;
    const small = (x: number, inner: (w: number, h: number) => string, c?: Faces) => cert(x, 54, 38, 58, 78, 5, inner, c);
    o += small(146, (w, h) => bar(14, h / 2 - 8, 48, 16)) + small(216, (w, h) => bar(14, h / 2 - 8, 48, 16, '#fff'), C.ox);
    // press body with the public total on its face
    o += slab(286, 14, 8, 26, 158, 146, C.ox) + slab(420, 14, 8, 26, 158, 146, C.ox) + slab(312, 14, 74, 108, 158, 80, C.ox) + slab(278, 6, 154, 176, 174, 14, C.rose);
    o += `<g transform="${m.left(286, 172, 154)}"><rect x="10" y="10" width="140" height="64" fill="#fff" stroke="${INK}" vector-effect="non-scaling-stroke"/>${T(80, 31, 'Today’s total', 18, { a: 'middle', w: 600 })}${T(80, 64, total || 'Waiting', 33, { a: 'middle', serif: 1, w: 600 })}</g>`;
    o += cyl(366, 93, 168, 20, 44, C.paper, 6) + cyl(366, 93, 212, 58, 14, C.moon, 12) + `<g transform="${m.flat(366, 93, 226)}"><circle r="43" fill="none" ${line}/>${full(30, line)}</g>`;
    // certificates out
    const out = (x: number) => small(x, (w, h) => `<g transform="translate(${w / 2} ${h / 2})">${full(19, line)}</g>`);
    o += out(470) + out(548);
    o += slab(640, 34, -14, 118, 156, 12, C.teal);
    for (let i = 0; i < 4; i++) o += cert(646, 40, 2 + i * 9, 106, 144, 6, (w, h) => frame(w, h, 6) + (i === 3 ? T(17, 40, 'Yours', 23, { serif: 1, w: 600 }) + bar(17, 56, 46, 18) + `<g transform="translate(${w - 40} ${h / 2 + 2})">${stamp(30)}</g>` : ''));
    return wrap('-200 -250 880 760', `Isometric printing press. Sealed orders with hidden amounts go in on the left. The press shows only the total for the day${total ? `, ${total}` : ', which is still waiting'}. Fund certificates come out on the right.`, o, 'press-art');
  }
  // The certificate you could hold first
  function first(name: string, kind: string) {
    const o = lady(206, -158, 88) + shadow(-118, -168, -96, 236, 336, 0, .34) + `<g class="float">` + cert(-118, -168, 0, 236, 336, 9, (w, h) =>
      frame(w, h, 10) + T(30, 56, name, 25, { serif: 1, w: 600 }) + T(30, 84, kind, 18) + T(30, 146, 'You hold', 20) + bar(30, 160, 140, 34) + `<g transform="translate(${w - 76} ${h - 76})">${stamp(54)}</g>`) + `</g>`;
    return wrap('-330 -275 660 520', `Isometric certificate for the ${name}, held by you, with its amount covered. Beside it, the Bulan moon.`, o, 'first-art');
  }
  // The hero for a phone: one certificate, the moon, and the answer someone else gets
  function pocket() {
    const o = lady(-134, -118, 72) + shadow(-92, -128, -90, 184, 256, 0, .34) + `<g class="float">` + cert(-92, -128, 0, 184, 256, 8, (w, h) =>
      frame(w, h, 8) + T(23, 46, 'Money Market Fund', 20, { serif: 1, w: 600 }) + T(22, 100, 'You hold', 17) + bar(22, 112, 104, 30) + `<g transform="translate(${w - 60} ${h - 62})">${stamp(43)}</g>`) + `</g>` +
      stack(-120, 92, -90, 3, 20, C.moon) + stack(-74, 126, -90, 2, 20, C.paper) +
      `<g class="float b">` + cert(84, 36, -46, 84, 130, 6, (w, h) => frame(w, h, 6, ON2) + T(15, 42, 'Yes', 33, { fill: ON2, serif: 1, w: 600 }) + T(15, 65, 'Holds 1,000+', 14.5, { fill: ON2, w: 600 }), C.teal) + `</g>`;
    return wrap('-240 -215 480 385', 'Isometric fund certificate with its amount covered. Beside it shines a full moon with a calm woman’s face, her eyes closed. A small card beside it says: yes, holds 1,000 or more.', o, 'pocket-art');
  }
  function foot() {
    let o = ''; const all: [number, number, number][] = [];
    for (let i = 0; i < 7; i++) for (let j = 0; j < 3; j++) all.push([i * 150 + (j % 2) * 40, -j * 175, (i * 3 + j * 5) % 4]);
    all.sort((a, b) => a[0] + a[1] - b[0] - b[1]).forEach(([x, y, t]) => { o += cert(x, y, t * 14, 108, 150, 7, (w, h) => frame(w, h, 7, t === 1 ? '#fff' : INK) + `<g transform="translate(${w / 2} ${h / 2})">${full(32, line)}</g>`, [C.paper, C.ox, C.sage, C.rose][t]); });
    return wrap('120 40 900 420', '', o, 'foot-art');
  }
  // The moon with its light, for the corner of a card
  const glow = () => wrap('-150 -150 300 300', '', lady(0, 0, 100));
  const badge = () => `<svg viewBox="-52 -52 104 104" aria-hidden="true">${stamp(50)}</svg>`;
  return { badge, glow, hero, pocket, iso, press, sealer, step, icon, vault, first, foot, moon };
})();
export type IsoName = keyof typeof Art.iso;
