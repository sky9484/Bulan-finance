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
  const C: Record<"paper" | "rose" | "ox" | "teal" | "mint" | "lilac" | "moon", Faces> = {
    paper: ['#ffffff', 'var(--p1)', 'var(--p2)'],
    rose: ['var(--r0)', 'var(--r1)', 'var(--r2)'],
    ox: ['var(--o0)', 'var(--o1)', 'var(--o2)'],
    teal: ['var(--t0)', 'var(--t1)', 'var(--t2)'],
    mint: ['var(--m0)', 'var(--m1)', 'var(--m2)'],
    lilac: ['var(--l0)', 'var(--l1)', 'var(--l2)'], // sealed: only you can read it
    moon: ['var(--y0)', 'var(--y1)', 'var(--y2)'], // earning
  };
  const line = `stroke="${INK}" stroke-width="1" stroke-linejoin="round" vector-effect="non-scaling-stroke"`;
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
  function coin(x: number, y: number, z: number, R = 24, c = C.mint, k = 10, h = 8) {
    return cyl(x, y, z, R, h, c, 9) + `<g transform="${m.flat(x, y, z + h)}">${seal(R * .78, k, .18, 3, c === C.ox ? '#fff' : c === C.teal ? ON2 : INK, .7, .8)}</g>`;
  }
  const stack = (x: number, y: number, z: number, count: number, R: number, c: Faces, k: number) => Array.from({ length: count }, (_, i) => coin(x, y, z + i * 9, R, c, k)).join('');
  const T = (x: number, y: number, t: string, size: number, o: TextOpts = {}) => `<text x="${x}" y="${y}" font-size="${size}" fill="${o.fill || INK}" font-weight="${o.w || 500}" ${o.serif ? `font-family="var(--serif)"` : ''} text-anchor="${o.a || 'start'}">${t}</text>`;
  const bar = (x: number, y: number, w: number, h = 12, f = INK) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"/>`;
  const frame = (w: number, h: number, g = 7, col = INK) => `<rect x="${g}" y="${g}" width="${w - 2 * g}" height="${h - 2 * g}" fill="none" stroke="${col}" stroke-width="1" vector-effect="non-scaling-stroke"/>`;
  const shadow = (x: number, y: number, z: number, w: number, d: number, r = 4, op = .16) => `<rect width="${w}" height="${d}" rx="${r}" transform="${m.flat(x, y, z)}" fill="var(--sh)" fill-opacity="${op}"/>`;
  const path = (a: [number, number, number][], col = INK, dash = '6 7', w = 1.6) => `<polyline points="${pts(a.map(p => P(...p)))}" fill="none" stroke="${col}" stroke-width="${w}" stroke-dasharray="${dash}" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`;
  const wrap = (box: string, label: string, body: string, cls = '') => `<svg class="${cls}" viewBox="${box}" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'} font-family="var(--sans)">${body}</svg>`;

  // A flat certificate: long side runs along y so text reads up and to the right
  function cert(x: number, y: number, z: number, w: number, d: number, h: number, inner: (w: number, h: number) => string, c = C.paper) {
    return slab(x, y, z, w, d, h, c, 0) + `<g transform="${m.top(x, y + d, z + h)}">${inner(d, w)}</g>`;
  }

  // The crescent and 14-point star, in the exact proportions of the Malaysian flag. 4080 x 2880, centred on 3360, 1920.
  const CRESCENT_STAR = 'M4200 720l107 732 414-613-222 706 639-373-506 540 738-59-690 267 690 267-738-59 506 540-639-373 222 706-414-613-107 732-107-732-414 613 222-706-639 373 506-540-738 59 690-267-690-267 738 59-506-540 639 373-222-706 414 613zM3600 750a1280 1280 0 1 0 0 2340 1440 1440 0 1 1 0-2340z';
  const crescentStar = (cx: number, cy: number, w: number, fill = '#fc0') => `<path fill="${fill}" transform="translate(${cx} ${cy}) scale(${(w / 4080).toFixed(5)}) translate(-3360 -1920)" d="${CRESCENT_STAR}"/>`;
  // Small pictures for lists: one clear idea each, readable at 40 px
  const tile = (fill: string, body: string) => `<svg viewBox="0 0 48 48" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round"><rect x=".75" y=".75" width="46.5" height="46.5" rx="11" fill="${fill}" stroke="${INK}" stroke-width="1.5"/>${body}</svg>`;
  const pen = `stroke="${INK}" stroke-width="1.5"`;
  const emblem = {
    // Shariah
    shariah: () => tile('var(--deep)', crescentStar(24, 24, 36)),
    // Money market fund: the engraved coin
    money: () => tile('#fce0c6', `<circle cx="24" cy="24" r="17" fill="#fff" ${pen}/><g transform="translate(24 24)"><path d="${rosette(13.6, 10, .22, 3, 160)}" fill="none" stroke="${INK}" stroke-width=".9"/><circle r="3" fill="var(--t2)"/></g>`),
    // Government bond fund: a public building
    bond: () => tile('#fce0c6', `<path d="M24 8.5L40 17.5H8Z" fill="var(--t0)" ${pen}/>${[11, 18.5, 26, 33.5].map(x => `<rect x="${x}" y="20.5" width="3.5" height="13" fill="#fff" ${pen}/>`).join('')}<rect x="8" y="36.5" width="32" height="4" rx="1" fill="#fff" ${pen}/>`),
    // Stablecoin Vault: a safe with a dollar coin in front
    vault: () => tile('#fce0c6', `<path d="M12 36v4M30 36v4" stroke="${INK}" stroke-width="4"/><rect x="6.5" y="7" width="30" height="29.5" rx="4" fill="var(--t1)" ${pen}/><rect x="11" y="11.5" width="21" height="20.5" rx="2.5" fill="#fff" ${pen}/><path d="M6.5 15.5h2.5M6.5 28h2.5" stroke="${INK}" stroke-width="3"/><path d="M20.5 13.5v14M13.5 20.5h14M15.6 15.6l9.8 9.8M25.4 15.6l-9.8 9.8" ${pen}/><circle cx="20.5" cy="20.5" r="3.8" fill="var(--t0)" ${pen}/><circle cx="34" cy="33.5" r="9.6" fill="var(--y0)" ${pen}/><path d="M37.2 30.6c-.7-1.1-1.8-1.6-3.2-1.6-1.8 0-3.1.8-3.1 2.2 0 3.1 6.3 1.5 6.3 4.5 0 1.4-1.4 2.3-3.2 2.3-1.5 0-2.7-.6-3.4-1.7M34 27.2v12.6" fill="none" stroke="${INK}" stroke-width="1.7"/>`),
  };

  // The Bulan moon: a coin seen at an angle, lit on one side. One lit crescent, one dark face, one edge.
  const LIT = 'M44.9 22A50 50 0 1 1 5.8 -49.7A41 41 0 1 0 44.9 22Z';
  // One colour, for engraving on a drawing, 100 x 100
  const mark = () => `<path transform="translate(57 45)" d="M42.5 26.4A50 50 0 1 1 -1.7 -50A40 40 0 1 0 42.5 26.4Z"/>`;
  // Full colour, for the header and the tab icon
  const moon = (size = 32) => `<svg width="${size}" height="${size}" viewBox="-67 -55 122 122" aria-hidden="true"><path fill="var(--t2, #b06a32)" d="M-24.8 -43.4L-38.8 -35.4A50 50 0 0 0 -49.4 43.4L-35.4 35.4Z"/><path fill="var(--t1, #dc8e50)" d="M-49.4 43.4A50 50 0 0 0 10.8 51.4L24.8 43.4L-35.4 35.4Z"/><circle r="50" fill="var(--o0, #2f7461)"/><path fill="var(--y0, #ffdf94)" d="${LIT}"/></svg>`;
  // The same moon, very large, rising behind a drawing
  const rising = (x: number, y: number, r: number, id: string) => `<g transform="translate(${x} ${y}) scale(${n(r / 50)})"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2f7863"/><stop offset="1" stop-color="#174d3f"/></linearGradient></defs><circle r="50" fill="url(#${id})"/><g fill="#123f33" fill-opacity=".5"><circle cx="-28" cy="-18" r="5"/><circle cx="-37" cy="4" r="3"/><circle cx="30" cy="-30" r="4"/><circle cx="-14" cy="-37" r="2.6"/><circle cx="35" cy="14" r="5.5"/></g><path fill="var(--y0)" d="M-4.4 -49.8A50 50 0 0 1 28.7 41A52.5 52.5 0 0 0 -4.4 -49.8Z"/></g>`;
  function hero() {
    let o = rising(28, -92, 262, 'moon-hero'); const W = 250, D = 330;
    o += shadow(-26, -26, 0, W + 92, D + 92, 0, .32);
    o += slab(-30, -30, 0, W + 60, D + 60, 14, C.rose) + slab(-16, -16, 14, W + 32, D + 32, 14, C.paper) + slab(-4, -4, 28, W + 8, D + 8, 12, C.rose);
    const F = 40, H = 128;
    const cols: Pt[] = []; for (const x of [22, 91, 159, 228]) for (const y of [22, 117, 213, 308]) cols.push([x, y]);
    const inside: Pt[] = [[125, 165]];
    const items: [number, () => string][] = [...cols.map(([x, y]): [number, () => string] => [x + y, () => slab(x - 15, y - 15, F, 30, 30, 6, C.paper) + cyl(x, y, F + 6, 11, H - 14, C.paper, 8) + slab(x - 15, y - 15, F + H - 8, 30, 30, 8, C.paper)]),
      ...inside.map(([x, y]): [number, () => string] => [x + y + 1, () => slab(x - 42, y - 62, F, 84, 124, 64, C.ox)])];
    items.sort((a, b) => a[0] - b[0]).forEach(i => o += i[1]());
    // roof
    o += slab(-8, -8, F + H, W + 16, D + 16, 16, C.teal) + slab(4, 4, F + H + 16, W - 8, D - 8, 10, C.mint);
    o += shadow(6, 6, F + H + 26, W - 12, D - 12, 0, .3);
    // the certificate, floating
    o += `<g class="float">` + cert(-14, -14, F + H + 66, W + 28, D + 28, 7, (w, h) =>
      frame(w, h, 9) + frame(w, h, 14) +
      `<g transform="translate(${w - 88} ${h / 2 + 6})">${seal(76, 14, .2, 6, INK, .7, .7)}<circle r="34" fill="#fff" stroke="${INK}" vector-effect="non-scaling-stroke"/><g transform="scale(.54) translate(-50 -50)" fill="${INK}">${mark()}</g></g>` +
      T(34, 58, 'Shariah Income Fund', 25, { serif: 1, w: 600 }) + T(34, 82, 'Held in your own wallet', 13.5) +
      T(34, 128, 'Units you hold', 13) + bar(34, 138, 148, 22) +
      T(34, 194, 'Unit price', 13) + T(34, 220, '1.0240', 23, { serif: 1, w: 600 }) + T(34, 249, 'BNB testnet', 12)
    ) + `</g>`;
    // chain of blocks in front, running to the door
    const by = [392, 474, 556];
    let blocks = '';
    by.forEach((y, i) => { if (i) blocks += slab(113, y - 26, 14, 14, 26, 10, C.teal); blocks += slab(92, y, 0, 56, 56, 42, i % 2 ? C.paper : C.ox) + `<g transform="${m.left(92, y + 56, 42)}">${bar(11, 15, 34, 9, i % 2 ? INK : '#fff')}</g>`; });
    o += blocks;
    // coins on the right
    o += stack(338, 70, 0, 5, 27, C.mint, 10) + stack(398, 58, 0, 2, 27, C.paper, 12) + stack(372, 128, 0, 3, 27, C.teal, 8);
    // proof card
    o += shadow(330, 212, 0, 118, 190, 0, .3) + `<g class="float b">` + cert(330, 212, 74, 118, 190, 6, (w, h) =>
      frame(w, h, 7, ON2) + T(18, 34, 'Holds at least 1,000 USDT', 12.5, { fill: ON2 }) + T(18, 72, 'Yes', 34, { fill: ON2, serif: 1, w: 600 }) + T(18, 98, 'The amount stays hidden', 11.5, { fill: ON2 }), C.teal) + `</g>`;
    return wrap('-450 -365 880 800', 'Isometric drawing of a small treasury building with a full moon rising behind it. Its roof is a fund certificate with the amount covered by a solid bar. Blocks lead up to it, and a card beside it says: holds at least 1,000 USDT, yes.', o, 'hero-art');
  }

  const envelope = (x: number, y: number, z: number, c = C.paper) => cert(x, y, z, 86, 126, 7, (w, h) => frame(w, h, 5, c === C.ox ? '#fff' : INK) + bar(18, 36, 58, 13, c === C.ox ? '#fff' : INK) + `<g transform="translate(${w - 26} ${h / 2})">${seal(17, 9, .22, 3, c === C.ox ? '#fff' : INK)}</g>`, c);
  const V = '-182 -130 364 272', VB = '-205 -128 410 306';
  const step = {
    put: () => wrap(V, 'A deposit slip for 500 USDT beside a stack of coins', shadow(-50, -66, -44, 100, 140) + cert(-46, -66, 14, 96, 136, 6, (w, h) => frame(w, h, 5) + T(16, 32, 'Deposit', 11.5) + T(16, 62, '500', 28, { serif: 1, w: 600 }) + T(16, 80, 'USDT', 11.5)) + coin(66, -40, -44, 20, C.mint, 10) + coin(66, -40, -35, 20, C.mint, 10)),
    out: () => wrap(V, 'Stacks of coins back in your wallet', slab(-66, -84, -52, 132, 168, 12, C.mint) + stack(-14, -36, -40, 7, 25, C.teal, 10) + stack(4, 30, -40, 4, 25, C.paper, 12)),
    seal: () => wrap(V, 'An order with its amount covered by a solid bar', shadow(-50, -66, -44, 100, 140) + envelope(-46, -64, 14) + coin(66, -40, -44, 20, C.mint, 10) + coin(66, -40, -35, 20, C.mint, 10)),
    batch: () => wrap(V, 'Several sealed orders stacked in one tray', slab(-66, -84, -52, 132, 168, 16, C.lilac) + [0, 1, 2, 3, 4].map(i => envelope(-44, -63, -34 + i * 17, i === 4 ? C.ox : C.paper)).join('')),
    total: () => wrap(V, 'One sheet showing only the total for the day', slab(-60, -78, -46, 120, 156, 10, C.rose) + cert(-54, -72, -8, 108, 144, 7, (w, h) => frame(w, h, 6) + T(18, 32, 'Today, all orders', 11.5) + T(18, 63, '42,000', 28, { serif: 1, w: 600 }) + T(18, 86, 'USDT, one payment', 11.5))),
    units: () => wrap(V, 'A fund certificate in the holder’s wallet', shadow(-56, -78, -48, 116, 156) + slab(-60, -80, -48, 120, 160, 12, C.lilac) + cert(-56, -76, 14, 112, 152, 6, (w, h) => frame(w, h, 6) + `<g transform="translate(${w - 40} ${h / 2})">${seal(32, 12, .2, 5)}</g>` + T(16, 32, 'Your units', 12) + bar(16, 42, 50, 13) + T(16, 84, 'Price 1.0240', 11.5))),
  };
  const icon = {
    funds: () => wrap(V, '', [0, 1, 2].map(i => cert(-54 , -76, -50 + i * 34, 108, 152, 6, (w, h) => frame(w, h, 6) + (i === 2 ? `<g transform="translate(${w / 2} ${h / 2})">${seal(42, 18, .2, 6)}</g>` : ''), [C.moon, C.rose, C.paper][i])).join('')),
    order: () => wrap(V, '', shadow(-50, -66, -44, 100, 140) + cert(-46, -64, 14, 86, 126, 7, (w, h) => frame(w, h, 5) + bar(18, 36, 58, 13) + `<g transform="translate(${w - 26} ${h / 2})">${seal(17, 9, .22, 3)}</g>`, C.lilac) + coin(66, -40, -44, 20, C.paper, 10) + coin(66, -40, -35, 20, C.paper, 10)),
    save: () => wrap(V, '', slab(-84, -58, -58, 168, 116, 10, C.rose) + stack(-52, -4, -48, 2, 23, C.mint, 10) + stack(0, -4, -48, 5, 23, C.mint, 10) + stack(52, -4, -48, 9, 23, C.moon, 10)),
    borrow: () => wrap(V, '', slab(-86, -52, -56, 172, 104, 10, C.paper) + slab(-68, -36, -46, 66, 72, 58, C.ox) + `<g transform="${m.left(-68, 36, 12)}">${bar(16, 22, 34, 10, '#fff')}</g>` + slab(-2, -6, -30, 26, 12, 8, C.teal) + stack(52, 0, -46, 4, 24, C.mint, 10)),
    loop: () => wrap(V, '', [86, 62, 38].map((r, i) => cyl(0, 0, -56 + i * 26, r, 18, [C.rose, C.moon, C.teal][i], 14)).join('') + coin(0, 0, 22, 22, C.paper, 9)),
    vault: () => wrap(VB, '', slab(-84, -84, -84, 168, 168, 10, C.paper) + slab(-62, -62, -74, 124, 124, 88, C.teal) + `<g transform="${m.left(-62, 62, 14)}"><circle cx="62" cy="44" r="31" fill="#fff" stroke="${INK}" vector-effect="non-scaling-stroke"/><g transform="translate(62 44)">${seal(24, 12, .2, 4)}<circle r="6" fill="${INK}"/></g></g><g transform="${m.right(62, 62, 14)}">${bar(20, 26, 84, 13, ON2)}${T(20, 62, 'USDT', 18, { fill: ON2, serif: 1, w: 600 })}</g>` + stack(-24, 16, 14, 3, 22, C.paper, 10) + stack(24, -16, 14, 5, 22, C.moon, 8)),
    cash: () => wrap(VB, '', slab(-84, -84, -84, 168, 168, 10, C.rose) + slab(-62, -62, -74, 124, 124, 70, C.ox) + `<g transform="${m.left(-62, 62, -4)}">${crescentStar(62, 35, 78)}</g>` + slab(-20, -62, -4, 40, 124, 3, C.moon) + cert(-50, -66, 26, 100, 132, 6, (w, h) => frame(w, h, 6) + `<g transform="translate(${w - 40} ${h / 2})">${seal(30, 14, .2, 5)}</g>` + T(16, 32, 'Units', 13) + bar(16, 42, 44, 12))),
    prove: () => wrap(VB, '', shadow(-58, -92, -60, 116, 184) + cert(-58, -92, 0, 116, 184, 7, (w, h) => frame(w, h, 7, ON2) + T(18, 34, 'Holds at least 1,000', 13, { fill: ON2 }) + T(18, 74, 'Yes', 36, { fill: ON2, serif: 1, w: 600 }) + bar(18, 88, 62, 11, ON2), C.lilac)),
    swap: () => wrap(V, '', slab(-92, -50, -46, 84, 100, 12, C.ox) + slab(8, -50, -46, 84, 100, 12, C.teal) + coin(-50, 0, -34, 27, C.paper, 12) + coin(50, 0, -34, 27, C.mint, 8) + path([[-50, 0, 30], [-50, 0, 44], [50, 0, 44], [50, 0, 10]], INK)),
  };
  function vault() {
    const c = C.teal;
    let o = shadow(-150, -150, -96, 300, 300, 0, .3) + slab(-140, -140, -96, 280, 280, 14, C.paper) + slab(-122, -122, -82, 244, 244, 10, C.rose) + slab(-104, -104, -72, 208, 208, 168, c);
    // round door on the left face
    o += `<g transform="${m.left(-104, 104, 96)}"><rect x="12" y="12" width="184" height="144" fill="none" stroke="${ON2}" stroke-opacity=".5" vector-effect="non-scaling-stroke"/><circle cx="104" cy="84" r="60" fill="var(--m0)" stroke="${INK}" vector-effect="non-scaling-stroke"/><circle cx="104" cy="84" r="51" fill="#fff" stroke="${INK}" vector-effect="non-scaling-stroke"/><g transform="translate(104 84)">${seal(46, 14, .2, 6)}<circle r="12" fill="${INK}"/>${[0, 60, 120].map(a => `<path d="M-27 0H27" transform="rotate(${a})" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`).join('')}</g></g>`;
    o += `<g transform="${m.right(104, 104, 96)}">${T(28, 62, 'Your USDT', 27, { fill: ON2, serif: 1, w: 600 })}${T(28, 90, 'in your own wallet', 15.5, { fill: ON2 })}${T(28, 111, 'on BNB', 15.5, { fill: ON2 })}</g>`;
    o += slab(-46, -7, 96, 92, 14, 3, C.ox) + `<g class="float">${coin(-60, -60, 128, 26, C.paper, 10)}${coin(56, -30, 150, 26, C.mint, 8)}${coin(-6, 40, 122, 26, C.paper, 12)}</g>`;
    return wrap('-262 -232 524 474', 'Isometric strongbox. Coins from other chains drop in at the top. Its side reads: your USDT, in your own wallet, on BNB.', o, 'vault-art');
  }

  // The sealing block: an order drops in, nothing readable comes out
  function sealer() {
    let o = slab(-112, -112, -86, 224, 224, 12, C.paper) + slab(-96, -96, -74, 192, 192, 10, C.rose) + slab(-80, -80, -64, 160, 160, 112, C.lilac);
    o += `<g transform="${m.left(-80, 80, 48)}"><rect x="11" y="11" width="138" height="90" fill="none" stroke="${INK}" stroke-opacity=".45" vector-effect="non-scaling-stroke"/><g transform="translate(49 25) scale(.62)" fill="${INK}">${mark()}</g></g><g transform="${m.right(80, 80, 48)}">${T(20, 48, 'Sealed', 27, { serif: 1, w: 600 })}${T(20, 72, 'with Zama', 15)}</g>`;
    o += slab(-66, -66, 48, 132, 132, 5, C.moon) + slab(-9, -58, 53, 18, 116, 2, C.ox);
    o += `<g class="env"><g class="float">${cert(-36, -56, 104, 72, 112, 6, (w, h) => frame(w, h, 5) + bar(15, 32, 50, 13) + `<g transform="translate(${w - 24} ${h / 2})">${seal(16, 9, .22, 3)}</g>`)}</g></g>`;
    return wrap('-205 -205 410 410', 'Isometric sealing block. An order goes in at the top and its amount is covered.', o, 'sealer');
  }

  // The press: sealed orders go in, one total shows, certificates come out
  function press(total = '42,000') {
    let o = shadow(-14, -14, -14, 700, 236, 0, .3) + slab(-20, -20, -14, 690, 226, 14, C.paper) + slab(-6, -6, 0, 662, 198, 8, C.rose);
    // intake tower
    o += slab(14, 18, 8, 116, 150, 92, C.lilac) + `<g transform="${m.left(14, 168, 100)}">${T(14, 34, 'Sealed', 19, { serif: 1, w: 600 })}${T(14, 56, 'orders in', 13)}</g>`;
    o += slab(26, 30, 100, 92, 126, 5, C.paper);
    for (let i = 0; i < 4; i++) o += cert(30, 34, 109 + i * 15, 84, 118, 6, (w, h) => frame(w, h, 5, i === 3 ? '#fff' : INK) + bar(16, 34, 52, 13, i === 3 ? '#fff' : INK) + `<g transform="translate(${w - 26} ${h / 2})">${seal(17, 9, .22, 3, i === 3 ? '#fff' : INK)}</g>`, i === 3 ? C.ox : C.paper);
    o += `<g class="float">` + cert(26, 30, 214, 84, 118, 6, (w, h) => frame(w, h, 5) + bar(16, 34, 52, 13) + `<g transform="translate(${w - 26} ${h / 2})">${seal(17, 9, .22, 3)}</g>`) + `</g>`;
    // belt
    o += slab(130, 42, 8, 500, 102, 30, C.mint);
    for (let i = 0; i < 20; i++) o += `<path d="M${s(P(142 + i * 25, 144, 38))}V${(P(142 + i * 25, 144, 38)[1] + 30).toFixed(1)}" ${line} stroke-opacity=".5"/>`;
    const small = (x: number, inner: (w: number, h: number) => string, c?: Faces) => cert(x, 54, 38, 58, 78, 5, inner, c);
    o += small(146, (w, h) => frame(w, h, 4) + bar(12, 24, 34, 10)) + small(216, (w, h) => frame(w, h, 4, '#fff') + bar(12, 24, 34, 10, '#fff'), C.ox);
    // press body with the public total on its face
    o += slab(286, 14, 8, 26, 158, 146, C.ox) + slab(420, 14, 8, 26, 158, 146, C.ox) + slab(312, 14, 74, 108, 158, 80, C.ox) + slab(278, 6, 154, 176, 174, 14, C.rose);
    o += `<g transform="${m.left(286, 172, 154)}"><rect x="10" y="10" width="140" height="64" fill="#fff" stroke="${INK}" vector-effect="non-scaling-stroke"/>${T(80, 30, 'Today’s total', 12.5, { a: 'middle' })}${T(80, 60, total || 'Waiting', 27, { a: 'middle', serif: 1, w: 600 })}</g>`;
    o += cyl(366, 93, 168, 20, 44, C.paper, 8) + cyl(366, 93, 212, 58, 12, C.moon, 16) + `<g transform="${m.flat(366, 93, 224)}">${seal(45, 12, .2, 5, ON2)}</g>`;
    // certificates out
    const out = (x: number, k: number) => small(x, (w, h) => frame(w, h, 4) + `<g transform="translate(${w / 2} ${h / 2})">${seal(22, k, .2, 4)}</g>`);
    o += out(470, 18) + out(548, 12);
    o += slab(640, 34, -14, 118, 156, 12, C.teal);
    for (let i = 0; i < 4; i++) o += cert(646, 40, 2 + i * 9, 106, 144, 6, (w, h) => frame(w, h, 6) + (i === 3 ? `<g transform="translate(${w - 40} ${h / 2})">${seal(32, 18, .2, 6)}</g>` + T(15, 30, 'Your units', 12) + bar(15, 40, 46, 12) + T(15, 80, 'Price 1.0240', 11) : ''));
    return wrap('-200 -250 880 760', `Isometric printing press. Sealed orders with hidden amounts go in on the left. The press shows only the total for the day${total ? `, ${total}` : ', which is still waiting'}. Fund certificates come out on the right.`, o, 'press-art');
  }
  // The certificate you could hold first
  function first(name: string, kind: string, petals: number) {
    const o = rising(30, -58, 205, 'moon-end') + shadow(-118, -168, -96, 236, 336, 0, .34) + `<g class="float">` + cert(-118, -168, 0, 236, 336, 8, (w, h) =>
      frame(w, h, 9) + frame(w, h, 14) + `<g transform="translate(${w - 80} ${h / 2 + 8})">${seal(62, petals, .2, 6, INK, .7, .7)}<circle r="29" fill="#fff" stroke="${INK}" vector-effect="non-scaling-stroke"/><g transform="scale(.44) translate(-50 -50)" fill="${INK}">${mark()}</g></g>` +
      T(32, 50, name, 21, { serif: 1, w: 600 }) + T(32, 72, kind, 13.5) + T(32, 122, 'Units you hold', 13) + bar(32, 132, 128, 22) + T(32, 186, 'Held by', 13) + T(32, 209, 'You', 20, { serif: 1, w: 600 })) + `</g>`;
    return wrap('-330 -275 660 520', `Isometric certificate for the ${name}, held by you, with its amount covered. A moon rises behind it.`, o, 'first-art');
  }
  // The hero for a phone: one certificate, the moon, and the answer someone else gets
  function pocket() {
    const o = rising(20, -52, 150, 'moon-pocket') + shadow(-92, -128, -90, 184, 256, 0, .34) + `<g class="float">` + cert(-92, -128, 0, 184, 256, 7, (w, h) =>
      frame(w, h, 7) + frame(w, h, 11) + `<g transform="translate(${w - 62} ${h / 2 + 4})">${seal(48, 18, .2, 5, INK, .7, .7)}<circle r="23" fill="#fff" stroke="${INK}" vector-effect="non-scaling-stroke"/><g transform="scale(.35) translate(-50 -50)" fill="${INK}">${mark()}</g></g>` +
      T(24, 42, 'Shariah Income Fund', 17.5, { serif: 1, w: 600 }) + T(24, 60, 'Held in your own wallet', 11.5) + T(24, 98, 'Units you hold', 11.5) + bar(24, 106, 100, 18) + T(24, 150, 'BNB testnet', 11.5)) + `</g>` +
      stack(-120, 92, -90, 3, 18, C.mint, 10) + stack(-76, 124, -90, 2, 18, C.moon, 8) +
      `<g class="float b">` + cert(88, 40, -46, 78, 124, 5, (w, h) => frame(w, h, 5, ON2) + T(12, 23, 'Holds at least 1,000', 9.5, { fill: ON2 }) + T(12, 52, 'Yes', 25, { fill: ON2, serif: 1, w: 600 }), C.teal) + `</g>`;
    return wrap('-240 -215 480 385', 'Isometric fund certificate with its amount covered, floating in front of a full moon. A small card beside it says: holds at least 1,000, yes.', o, 'pocket-art');
  }
  function foot() {
    let o = ''; const all: [number, number, number][] = [];
    for (let i = 0; i < 7; i++) for (let j = 0; j < 3; j++) all.push([i * 150 + (j % 2) * 40, -j * 175, (i * 3 + j * 5) % 4]);
    all.sort((a, b) => a[0] + a[1] - b[0] - b[1]).forEach(([x, y, t], n) => { o += cert(x, y, t * 14, 108, 150, 7, (w, h) => frame(w, h, 6, t === 1 ? '#fff' : INK) + `<g transform="translate(${w / 2} ${h / 2})">${seal(40, [18, 12, 8, 14][t], .2, 5, t === 1 ? '#fff' : INK)}</g>`, [C.paper, C.ox, C.lilac, C.rose][t]); });
    return wrap('120 40 900 420', '', o, 'foot-art');
  }
  const flat = (k: number, col = 'currentColor', w = .5, rings = 9) => `<svg class="ros" viewBox="-100 -100 200 200" aria-hidden="true"><path d="${rosette(98, k, .2, rings, 320)}" fill="none" stroke="${col}" stroke-width="${w}"/></svg>`;
  return { hero, pocket, emblem, press, sealer, step, icon, vault, first, foot, moon, mark, flat };
})();
