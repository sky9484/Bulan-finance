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
  const C: Record<"paper" | "cream" | "rose" | "ox" | "teal" | "mint" | "sage" | "moon", Faces> = {
    paper: ['#ffffff', 'var(--p1)', 'var(--p2)'],
    cream: ['var(--s0)', 'var(--s1)', 'var(--s2)'], // the logo's own colour: the traditional side of the moon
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

  // The Bulan logo, traced from the owner's own drawing: a full moon crossed by two rivers. Its radius is 50 around 0,0.
  // app/icon.svg and public/brand/bulan.svg are the same shape. It's one flat colour: sand on green, or green on light.
  const LOGO = 'M-49.98 1.49H-22.71C-15.97 1.49 -13.8 -3.17 -8.8 -8.12C-4.16 -12.71 .95 -15.78 8.38 -15.78H47.44A50 50 0 0 0 -49.98 1.49ZM-49.02 9.86H-11.65C-6.59 9.86 -4.04 7.27 -1.46 3.69C1.68 -.66 5.41 -6.08 13.21 -6.08H49.63A50 50 0 0 1 48.91 10.39H6.9C2.37 10.39 -.79 11.91 -3.54 14.64C-5.34 16.42 -7.23 17.3 -10.18 17.3H-46.91A50 50 0 0 1 -49.02 9.86ZM-39.96 30.05H-20.83C-16.34 30.05 -13.76 28.09 -11.29 25.01C-8.64 21.69 -5.88 20.22 -1.13 20.22H45.73A50 50 0 0 1 -39.96 30.05Z';
  const logo = (r: number, fill = 'var(--s0)') => `<path d="${LOGO}" transform="scale(${n(r / 50)})" fill="${fill}"/>`;
  // The logo on a green plate with a gold ring, for doors, coins and stamps
  const full = (r: number, edge = '') => `<circle r="${n(r)}" fill="var(--y1)" ${edge}/><circle r="${n(r * .87)}" fill="var(--o2)" ${edge}/>${logo(r * .66)}`;
  // Too small for the logo: a plain coin with a rim
  const plain = (r: number) => `<circle r="${n(r)}" fill="var(--y0)" ${line}/><circle r="${n(r * .6)}" fill="none" stroke="var(--y2)" stroke-width="1.6"/>`;
  // The stamp on a certificate: the logo inside a fine engraved ring
  const stamp = (R: number) => seal(R, 26, .06, 3, INK, .8, .75) + full(R * .72, line);
  // The logo by itself. It takes the colour of the text around it.
  const moon = (size = 32) => `<svg width="${size}" height="${size}" viewBox="-50 -50 100 100" aria-hidden="true"><path d="${LOGO}" fill="currentColor"/></svg>`;
  // The moon rising: the logo with its light around it
  const rise = (x: number, y: number, r: number) => `<g transform="translate(${n(x)} ${n(y)})"><circle r="${n(r * 1.5)}" fill="url(#moonlight)"/>${logo(r)}</g>`;
  // Straight out of a wall that faces left, or one that faces right
  const outL = (i: number) => `translate(${n(-i)} ${n(i)})`, outR = (i: number) => `translate(${n(i)} ${n(i)})`;
  // A shape with thickness on a wall: its outline first, then its side, then its face
  const relief = (shape: (extra: string) => string, out: (i: number) => string, from: number, to: number, side: string, face: string) => {
    const at = (i: number, extra: string) => `<g transform="${out(i)}">${shape(extra)}</g>`; let o = at(from, `fill="${side}" ${line}`);
    for (let i = from; i < to; i += 1.5) o += at(i, `fill="${side}" stroke="${INK}" stroke-width="1.6"`);
    for (let i = from; i < to; i += 1.5) o += at(i, `fill="${side}"`);
    return o + at(to, `fill="${face}" ${line}`);
  };
  const box = (x: number, y: number, w: number, h: number, r = 2) => (extra: string) => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${r}" ${extra}/>`;
  const round = (r: number) => (extra: string) => `<circle r="${n(r)}" ${extra}/>`;
  // A round vault door on a wall that faces left. The logo sits in the middle of it.
  function door(r: number, t = 9) {
    const G = C.moon, h = r * .24, bolt = (a: number) => { const q = (a * 45 + 22.5) * Math.PI / 180; return `<circle cx="${n(r * .84 * Math.cos(q))}" cy="${n(r * .84 * Math.sin(q))}" r="${n(r * .08)}" fill="${G[1]}" ${line}/>`; };
    const hinge = (y: number) => relief(box(-r * 1.2, y - h / 2, r * .6, h), outL, 0, t * .8, G[2], G[1]) + relief(box(-r * 1.3, y - h, h * .9, h * 2, 3), outL, 0, t, G[2], G[0]);
    return hinge(-r * .46) + hinge(r * .46) + relief(round(r), outL, 0, t, C.cream[2], C.cream[0]) +
      `<g transform="${outL(t)}">${[0, 1, 2, 3, 4, 5, 6, 7].map(bolt).join('')}<circle r="${n(r * .67)}" fill="var(--o2)" ${line}/>${logo(r * .5)}</g>` +
      relief(box(r * .52, -h / 2, r * .7, h), outL, t, t + 6, G[2], G[1]) + relief(box(r * 1.08, -h * .8, h, h * 1.6), outL, t, t + 9, G[2], G[0]);
  }
  // The DeFi side: a strongbox that runs by itself
  function strongbox(x: number, y: number, w: number, h: number) {
    const z = 15, top = z + h;
    let o = slab(x - 20, y - 20, 0, w + 40, w + 40, z, C.cream, 12, false) + slab(x, y, z, w, w, h, [C.cream[0], C.cream[0], C.sage[2]], 0);
    o += `<g transform="${m.left(x, y + w, top)}">${box(12, 14, w - 24, h - 24, 4)(`fill="var(--o2)" ${line}`)}<path d="M12 14H${w - 12}V20H18V${h - 10}H12Z" fill="var(--sh)" fill-opacity=".45"/><g transform="translate(${n(w * .53)} ${n(h * .5)})">${door(h * .395)}</g></g>`;
    o += `<g transform="${m.right(x + w, y + w, top)}">${box(14, 14, w - 28, h - 24, 4)(`fill="var(--l1)" ${line}`)}<path d="M14 14H${w - 14}V20H20V${h - 10}H14Z" fill="var(--sh)" fill-opacity=".25"/>${[.32, .7].map(v => relief(box(6, h * v - 7, 17, 15, 2), outR, 0, 6, C.moon[2], C.moon[1])).join('')}</g>`;
    return o + slab(x - 9, y - 9, top, w + 18, w + 18, 11, [C.cream[0], C.teal[0], C.teal[1]], 6, false) + `<rect x="9" y="9" width="${w}" height="${w}" rx="3" transform="${m.flat(x - 9, y - 9, top + 11)}" fill="none" ${line} stroke-opacity=".6"/>`;
  }
  // The TradFi side: a bank with columns. The certificate it issues floats above its roof.
  function bank(x: number, y: number, W: number, D: number, H: number) {
    const F = 18, xs = [16, W / 2, W - 16], ys = [16, 16 + (D - 32) / 3, 16 + (D - 32) * 2 / 3, D - 16];
    let o = slab(x - 17, y - 17, 0, W + 34, D + 34, 9, C.cream, 0) + slab(x - 7, y - 7, 9, W + 14, D + 14, 9, C.paper, 0);
    const parts: [number, string][] = [[W / 2 + D / 2 + 1, slab(x + W * .32, y + D * .3, F, W * .36, D * .4, H * .62, C.ox, 0)]];
    for (const a of xs) for (const b of ys) parts.push([a + b, slab(x + a - 11, y + b - 11, F, 22, 22, 5, C.paper, 0) + cyl(x + a, y + b, F + 5, 8.5, H - 11, C.paper, 5) + slab(x + a - 11, y + b - 11, F + H - 6, 22, 22, 6, C.paper, 0)]);
    o += parts.sort((p, q) => p[0] - q[0]).map(p => p[1]).join('');
    return o + slab(x - 8, y - 8, F + H, W + 16, D + 16, 12, C.teal, 0) + slab(x + 3, y + 3, F + H + 12, W - 6, D - 6, 7, C.cream, 0);
  }
  // Half a moon: its flat edge follows the river. Turned by 45 it's the right side, and by 225 the left one.
  const RIVER = 'M-49.91 3H-17C-9.5 3 -4.6 .6 -1.34 -3C1.9 -6.6 5 -9 13 -9H49.18A50 50 0 0 0 -49.91 3Z';
  function half(turned: number, R: number, h: number, c: Faces, id: string) {
    const at = (z: number, extra: string) => `<path d="${RIVER}" transform="${m.flat(0, 0, z)} rotate(${turned}) scale(${n(R / 50)})" ${extra}/>`;
    let o = `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${turned > 90 ? -50 : 50}" y2="${turned > 90 ? 50 : -50}"><stop stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></linearGradient>` + at(-h, `fill="${c[2]}" ${line}`);
    for (let z = -h; z < 0; z += 2) o += at(z, `fill="url(#${id})"`);
    return o + at(0, `fill="${c[0]}" ${line}`);
  }
  const crater = (x: number, y: number, r: number, c: Faces) => `<g transform="${m.flat(x, y, 0)}"><circle r="${r}" fill="${c[1]}"/><circle cx="${n(r * .12)}" cy="${n(r * .12)}" r="${n(r * .86)}" fill="${c[0]}"/></g>`;
  const words = (x: number, y: number, t: string, size: number, fill: string, way: 'top' | 'flat') => `<g transform="${m[way](x, y, 0)}">${T(0, 0, t, size, { serif: 1, w: 600, fill })}</g>`;
  const NIGHT: Faces = ['var(--o0)', 'var(--o1)', 'var(--o2)'];
  // Light comes up through the river, and Bulan is the coin that joins the two sides.
  const river = (R: number, h: number) => `<circle r="${R - 4}" transform="${m.flat(0, 0, -h + 1)}" fill="var(--y0)"/><path d="M-48.9 6H-15C-7.5 6 -3.2 3.4 0 0C3.2 -3.4 7.5 -6 15 -6H48.9" transform="${m.flat(0, 0, -h + 1)} rotate(45) scale(${n(R / 50)})" fill="none" stroke="#fff6de" stroke-width="2.6" stroke-opacity=".85"/>`;
  const keystone = (r: number) => cyl(6, 6, 0, r, 11, C.moon, 0) + `<g transform="${m.flat(6, 6, 11)}"><g transform="rotate(-45)">${full(r * .84, line)}</g></g>`;
  const paper = (name: string, w: number, h: number) => frame(w, h, 6) + T(18, 34, name, n(w * .079), { serif: 1, w: 600 }) + T(17, 78, 'You hold', 13) + bar(17, 87, 80, 20) + `<g transform="translate(${w - 47} ${h - 48})">${stamp(35)}</g>`;
  function hero() {
    const R = 350, h = 30;
    let o = `<ellipse cx="0" cy="150" rx="470" ry="236" fill="url(#moonshade)"/>` + river(R, h);
    // DeFi
    let a = half(225, R, h, NIGHT, 'wall-a') + crater(-300, 70, 26, NIGHT) + crater(-214, 262, 20, NIGHT) + crater(96, 268, 30, NIGHT) + crater(-30, 330, 12, NIGHT) + strongbox(-218, 22, 152, 130);
    a += stack(-8, 128, 0, 5, 19, C.moon) + stack(38, 156, 0, 2, 19, C.cream) + stack(-6, 176, 0, 3, 19, C.teal) + words(-116, 292, 'DeFi', 58, 'var(--s0)', 'flat');
    [232, 300, 368].forEach((y, k) => { if (k) a += slab(-187, y - 30, 11, 10, 32, 8, C.moon, 0); a += slab(-200, y, 0, 38, 38, 32, k % 2 ? C.cream : C.ox, 0) + `<g transform="${m.left(-200, y + 38, 32)}">${bar(8, 11, 22, 9, k % 2 ? 'var(--y1)' : 'var(--s0)')}</g>`; });
    // TradFi
    let b = half(45, R, h, C.cream, 'wall-b') + crater(40, -312, 22, C.cream) + crater(256, 8, 24, C.cream) + crater(-84, -258, 34, C.cream) + crater(196, 58, 13, C.cream) + bank(52, -240, 138, 184, 86);
    b += words(264, -34, 'TradFi', 52, 'var(--ink)', 'top');
    b += shadow(64, -228, 123, 114, 160, 0, .24) + `<g class="float">` + cert(42, -250, 184, 154, 200, 7, (w, d) => paper('Money Market Fund', w, d)) + '</g>';
    o += `<g class="side-b">${b}</g><g class="side-a">${a}</g><g class="key">${keystone(40)}</g>`;
    o += `<g class="float b">` + cert(338, -104, -14, 78, 124, 6, (w, d) => frame(w, d, 5, ON2) + T(15, 38, 'Yes', 30, { fill: ON2, serif: 1, w: 600 }) + T(15, 59, 'Holds 1,000 or more', 10.6, { fill: ON2, w: 600 }), C.teal) + `</g>`;
    return wrap('-520 -384 1000 700', 'Isometric drawing of a moon in two halves with a river of light between them. On the left half, marked DeFi, stands a round-door vault with coins and a chain of blocks. On the right half, marked TradFi, stands a bank with columns, and a fund certificate floats above it with its amount covered. A coin with the Bulan logo joins the two sides.', o, 'hero-art');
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
    total: (sum = '42,000') => wrap(V, 'One sheet showing only the total for the day', slab(-64, -86, -50, 128, 172, 12, C.sage) + cert(-58, -80, -12, 116, 160, 8, (w, h) => frame(w, h, 7) + T(18, 36, 'All orders', 18, { w: 600 }) + T(18, 80, sum, 38, { serif: 1, w: 600 }))),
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
  const icon = {
    funds: () => wrap(V, '', [0, 1, 2].map(i => cert(-58, -80, -54 + i * 36, 116, 160, 8, (w, h) => frame(w, h, 7, i ? INK : ON2) + (i === 2 ? T(20, 42, 'Fund', 27, { serif: 1, w: 600 }) + bar(20, 62, 50, 18) + `<g transform="translate(${w - 46} ${h / 2 + 4})">${stamp(34)}</g>` : ''), [C.teal, C.sage, C.paper][i])).join('')),
    order: () => wrap(V, '', shadow(-50, -72, -44, 100, 146) + envelope(-46, -64, 12, C.sage) + stack(74, -40, -44, 3, 22, C.moon)),
    save: () => wrap(V, '', slab(-90, -60, -64, 180, 120, 12, C.sage) + stack(-54, -2, -52, 2, 27, C.moon) + stack(2, -2, -52, 5, 27, C.moon) + stack(58, -2, -52, 9, 27, C.moon)),
    borrow: () => wrap(V, '', slab(-92, -62, -62, 184, 124, 12, C.sage) + slab(-74, -42, -50, 82, 84, 74, C.ox) + slab(-78, -46, 24, 90, 92, 10, C.paper) + `<g transform="${m.left(-74, 42, 24)}">${padlock(41, 34, 1.15)}</g>` + stack(58, 18, -50, 4, 25, C.moon)),
    loop: () => wrap('-160 -124 320 239', '', cyl(0, 0, -44, 86, 12, C.sage) + raised(turn(200, 335), 0, 0, -32, 13, C.teal) + coin(0, 0, -32, 25, C.moon, 26) + raised(turn(20, 155), 0, 0, -32, 13, C.ox)),
    vault: () => wrap(VB, '', slab(-88, -88, -86, 176, 176, 12, C.sage) + slab(-64, -64, -74, 128, 128, 96, C.teal) + `<g transform="${m.left(-64, 64, 22)}"><g transform="translate(64 48)">${full(36, line)}</g></g><g transform="${m.right(64, 64, 22)}">${T(64, 60, 'USDT', 33, { fill: ON2, serif: 1, w: 600, a: 'middle' })}</g>` + stack(-28, 14, 22, 2, 26, C.paper) + stack(26, -18, 22, 5, 26, C.moon)),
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
  const safe = (c: Faces, on: Faces, sign: string) => `<g>${slab(-36, -36, -40, 72, 72, 62, c)}<g transform="${m.left(-36, 36, 22)}"><rect x="8" y="8" width="56" height="46" rx="4" fill="var(--s0)" ${line}/><g transform="translate(36 31)">${full(20, line)}</g></g>${cyl(0, 0, 22, 25, 11, on, 8)}<g transform="${m.top(-25, 25, 33)}">${T(25, 38, sign, 36, { w: 800, a: 'middle' })}</g></g>`;
  const iso = {
    portfolio: () => mini(slab(-42, -42, -24, 38, 38, 44, C.sage) + slab(4, -42, -24, 38, 38, 22, C.moon) + slab(-42, 4, -24, 38, 38, 26, C.teal) + slab(4, 4, -24, 38, 38, 12, C.paper), '-75 -73 150 150'),
    activity: () => mini(slab(-34, -44, -14, 68, 88, 14, C.sage) + cert(-30, -40, 0, 60, 80, 8, (w, h) => [15, 31, 47].map((y, i) => `<circle cx="14" cy="${y}" r="5" fill="${['var(--t1)', 'var(--y1)', 'var(--l2)'][i]}"/>` + bar(25, y - 4, [42, 30, 38][i], 8)).join('')), '-70 -65 140 140'),
    tools: () => mini(cert(-34, -46, -12, 68, 92, 18, (w) => `<rect x="9" y="8" width="${w - 18}" height="17" rx="2" fill="var(--l1)" ${line}/>` + [0, 1, 2, 3].map(i => [0, 1].map(j => `<rect x="${9 + i * 19.5}" y="${32 + j * 16}" width="14" height="11" rx="2" fill="${i === 3 ? 'var(--t1)' : 'var(--ink)'}"/>`).join('')).join('')), '-72 -69 144 144'),
    funds: () => mini([0, 1, 2].map(i => cert(-32, -44, -26 + i * 18, 64, 88, 7, (w, h) => i === 2 ? frame(w, h, 5) + bar(13, 17, 30, 9) + bar(13, 34, 20, 9, 'var(--t1)') + `<g transform="translate(${w - 25} ${h / 2 + 3})">${plain(15)}</g>` : '', [C.ox, C.teal, C.paper][i])).join(''), '-68 -64 137 137'),
    stocks: () => mini(slab(-46, -26, -34, 92, 52, 7, C.sage) + slab(-38, -13, -27, 20, 26, 22, C.moon) + slab(-10, -13, -27, 20, 26, 44, C.teal) + slab(18, -13, -27, 20, 26, 68, C.ox), '-65 -49 130 130'),
    vault: () => mini(slab(-36, -36, -40, 72, 72, 62, C.teal) + `<g transform="${m.left(-36, 36, 22)}"><rect x="8" y="8" width="56" height="46" rx="4" fill="var(--s0)" ${line}/><g transform="translate(36 31)">${full(20, line)}</g></g>` + coin(0, 0, 22, 22, C.moon, 9), '-69 -60 139 139'),
    // one moon in two halves: code on the left, a bank on the right, and the light between them
    both: () => mini(cyl(0, 0, -30, 46, 5, C.moon) + half(45, 50, 26, C.cream, 'both-b') + half(225, 50, 26, C.ox, 'both-a') + stack(-19, 21, 0, 3, 15, C.moon) + slab(8, -34, 0, 28, 28, 4, C.paper) + [[11, -31], [28, -31], [11, -14], [28, -14]].map(([x, y]) => col(x + 3, y + 3, 4, 17, C.paper)).join('') + slab(6, -36, 21, 32, 32, 7, C.teal), '-66 -66 132 132'),
    // payday: our moon lying full on its stand, with the coins it pays out
    moon: () => mini(slab(-44, -44, -34, 88, 88, 9, C.teal) + cyl(-3, -3, -25, 36, 13, C.moon, 0) + `<g transform="${m.flat(-3, -3, -12)}"><g transform="rotate(-45)">${full(31, line)}</g></g>` + coin(32, 32, -25, 13, C.moon, 7) + coin(32, 32, -17, 13, C.moon, 7), '-79 -62 157 157'),
    // two grown-ups and a child, on one piece of ground
    family: () => mini(slab(-46, -30, -34, 92, 60, 8, C.sage) + ([[-24, -8, 15, 34, C.teal], [24, -8, 15, 30, C.ox], [2, 14, 11, 19, C.moon]] as [number, number, number, number, Faces][]).map(([x, y, r, h, c]) => { const [hx, hy] = P(x, y, -26 + h + r * .55); return cyl(x, y, -26, r, h, c, 6) + `<circle cx="${n(hx)}" cy="${n(hy)}" r="${n(r * .78)}" fill="var(--s0)" ${line}/>`; }).join(''), '-74 -66 148 148'),
    // three towers, and the middle one is the one that fits
    fit: () => mini(slab(-46, -30, -36, 92, 60, 8, C.sage) + cyl(-26, -4, -28, 15, 26, C.cream, 6) + cyl(24, 6, -28, 15, 20, C.ox, 6) + cyl(0, 0, -28, 17, 50, C.teal, 7) + `<g transform="${m.flat(0, 0, 22)}"><path d="M-8 0l6 7L10 -8" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" transform="rotate(-45)"/></g>`, '-78 -66 156 156'),
    // a wide sand floor that carries a small, bold pile
    floor: () => mini(slab(-46, -46, -40, 92, 92, 26, C.cream) + slab(-46, -46, -14, 92, 92, 5, C.paper) + cyl(6, 6, -9, 18, 10, C.ox, 8) + cyl(6, 6, 1, 18, 10, C.moon, 8) + cyl(6, 6, 11, 18, 10, C.ox, 8), '-84 -66 168 168'),
    // a chest with a drawer for each answer, and one of them open
    papers: () => mini(slab(-34, -30, -42, 68, 60, 66, C.cream) + `<g transform="${m.left(-34, 30, 24)}">${[4, 25, 46].map((y, i) => i === 1 ? '' : `<rect x="5" y="${y}" width="58" height="17" rx="2" fill="var(--s0)" ${line}/><circle cx="34" cy="${y + 8.5}" r="3.4" fill="var(--y1)" ${line}/>`).join('')}</g>` + slab(-29, 30, -18, 58, 24, 17, C.teal) + cert(-24, 34, 1, 48, 17, 3, () => '', C.paper) + `<g transform="${m.left(-29, 54, -1)}"><circle cx="29" cy="8.5" r="3.6" fill="var(--y0)" ${line}/></g>` + slab(-34, -30, 24, 68, 60, 5, C.moon), '-82 -66 156 156'),
    // the same box in other colours, one for each coin a vault can hold
    usdcvault: () => mini(safe(C.sage, C.paper, '$'), '-69 -63 139 139'),
    btcvault: () => mini(safe(C.moon, C.teal, '₿'), '-69 -63 139 139'),
    bnbvault: () => mini(safe(C.ox, C.moon, 'B'), '-69 -63 139 139'),
    solvault: () => mini(safe(C.cream, C.sage, 'S'), '-69 -63 139 139'),
    yield: () => mini(slab(-36, -36, -36, 72, 72, 66, C.paper) + `<g transform="${m.left(-36, 36, 30)}">${T(36, 52, '%', 54, { w: 800, a: 'middle' })}</g><g transform="${m.right(36, 36, 30)}"><path d="M11 52L28 35l12 9L61 17" fill="none" stroke="var(--t2)" stroke-width="7" stroke-linejoin="round"/></g>` + slab(-36, -36, 30, 72, 72, 5, C.moon), '-74 -73 148 148'),
    lend: () => mini(slab(-50, -32, -30, 100, 64, 8, C.sage) + [0, 1, 2, 3, 4].map(i => coin(-22, 0, -22 + i * 10, 22, C.moon, 9)).join('') + [0, 1].map(i => coin(27, 0, -22 + i * 10, 20, C.teal, 9)).join(''), '-74 -65 147 147'),
    loop: () => mini(cyl(0, 0, -24, 38, 10, C.sage) + `<g transform="translate(0 1) scale(.52)">${raised(turn(200, 335), 0, 0, 28, 14, C.teal)}${coin(0, 0, 28, 26, C.moon, 30)}${raised(turn(20, 155), 0, 0, 28, 14, C.ox)}</g>`, '-72 -76 144 144'),
    pools: () => mini(cyl(0, 0, -26, 44, 24, C.paper) + disc(-2, 38, 'var(--l1)') + `<ellipse cx="-4" cy="6" rx="24" ry="12" fill="none" stroke="#fff" stroke-width="2.5" stroke-opacity=".8"/>` + coin(-12, 12, 4, 16, C.moon, 8) + coin(14, -14, 14, 16, C.teal, 8), '-68 -58 137 137'),
    add: () => mini(slab(-40, -40, -30, 80, 80, 14, C.sage) + raised(spin(plus(32, 11)), 0, 0, -14, 20, C.teal), '-72 -55 144 144'),
    send: () => mini(slab(-40, -40, -30, 80, 80, 14, C.sage) + raised(poly([[-10, 32], [-10, -3], [-25, -3], [0, -34], [25, -3], [10, -3], [10, 32]]), 0, 0, -14, 20, C.ox), '-72 -55 144 144'),
    swap: () => mini(`<g transform="scale(.62)">${raised(across(62, 1), -36, -36, -30, 15, C.ox)}${coin(-50, 50, -34, 36, C.moon, 22)}${coin(50, -50, -34, 36, C.sage, 22)}${raised(across(62, -1), 40, 40, -30, 15, C.teal)}</g>`, '-85 -70 170 170'),
    certificate: () => mini(shadow(-32, -46, -34, 64, 92, 4, .3) + cert(-34, -48, -4, 68, 96, 9, (w, h) => frame(w, h, 5) + bar(14, 18, 34, 10) + bar(14, 36, 24, 10, 'var(--l2)') + `<g transform="translate(${w - 27} ${h / 2 + 2})">${stamp(20)}</g>`), '-74 -60 147 147'),
    sealed: () => mini(slab(-34, -26, -40, 68, 52, 46, C.sage) + `<g transform="${m.left(-34, 26, 6)}"><circle cx="34" cy="18" r="9" fill="${INK}"/><path d="M34 20v15" stroke="${INK}" stroke-width="8"/></g><g transform="${m.left(-34, 4, 6)}"><path d="M16 0V-20a18 18 0 0 1 36 0V0" fill="none" stroke="${INK}" stroke-width="13"/><path d="M16 1V-20a18 18 0 0 1 36 0V1" fill="none" stroke="var(--y1)" stroke-width="10"/></g>`, '-72 -72 144 144'),
    access: () => mini(slab(-42, -42, -28, 84, 84, 10, C.sage) + raised('M-26 -26a17 17 0 0 1 28 14L30 16v14H16l-5-6-7 0 0-7-10-10a17 17 0 0 1-20-33z', 0, 0, -18, 15, C.moon) + `<circle cx="-15" cy="-15" r="6" transform="${m.flat(0, 0, -3)}" fill="var(--l2)" ${line}/>`, '-75 -55 150 150'),
    profile: () => mini(slab(-48, -28, -30, 96, 56, 9, C.sage) + [0, 1, 2].map(i => coin(-22, 0, -21 + i * 10, 21, C.moon, 9)).join('') + [0, 1, 2].map(i => coin(23, 0, -21 + i * 10, 21, C.teal, 9)).join('') + slab(-14, -5, 12, 28, 10, 6, C.paper), '-70 -58 140 140'),
    manager: () => mini(cert(-38, -50, -34, 76, 100, 8, (w, h) => bar(12, h - 24, 34, 8) + bar(12, h - 42, 22, 8, 'var(--l2)')) + slab(-22, -26, -26, 44, 44, 14, C.ox) + cyl(0, -4, -12, 8, 26, C.teal) + cyl(0, -4, 14, 14, 10, C.teal), '-79 -58 157 157'),
    settings: () => mini(raised(gear(), 0, 0, -20, 20, C.sage) + disc(0, 15, 'var(--deep)'), '-79 -69 159 159'),
    more: () => mini([[-30, 30, C.moon], [0, 0, C.sage], [30, -30, C.teal]].map(([x, y, c]) => slab((x as number) - 13, (y as number) - 13, -14, 26, 26, 26, c as Faces)).join(''), '-77 -76 154 154'),
    halal: () => mini(slab(-40, -40, -26, 80, 80, 18, C.ox) + `<g transform="${m.top(-40, 40, -8)}">${crescentStar(41, 40, 66)}</g>`, '-72 -55 144 144'),
    // products
    bank: () => mini(slab(-44, -40, -40, 88, 80, 8, C.cream) + cyl(-32, -27, -32, 6.5, 40, C.paper, 4) + slab(-24, -20, -32, 48, 40, 38, C.ox) + ([[32, -27], [-32, 27], [32, 0], [0, 27], [32, 27]] as Pt[]).map(([x, y]) => cyl(x, y, -32, 6.5, 40, C.paper, 4)).join('') + slab(-44, -40, 8, 88, 80, 10, C.teal) + slab(-33, -29, 18, 66, 58, 7, C.cream), '-76 -64 152 152'),
    money: () => mini(slab(-46, -46, -36, 92, 92, 7, C.sage) + [0, 1, 2].map(i => coin(-20, -20, -29 + i * 10, 19, C.moon, 9)).join('') + [0, 1, 2, 3, 4].map(i => coin(22, -20, -29 + i * 10, 19, C.moon, 9)).join('') + [0, 1].map(i => coin(-20, 22, -29 + i * 10, 19, C.moon, 9)).join('') + [0, 1, 2].map(i => coin(22, 22, -29 + i * 10, 19, C.moon, 9)).join(''), '-82 -58 164 164'),
    bond: () => mini(slab(-44, -44, -38, 88, 88, 7, C.sage) + slab(-37, -37, -31, 74, 74, 5, C.paper) + slab(-20, -20, -26, 40, 40, 36, C.ox) + [[-28, -28], [0, -28], [28, -28], [-28, 0], [28, 0], [-28, 28], [0, 28], [28, 28]].sort((a, b) => a[0] + a[1] - b[0] - b[1]).map(([x, y]) => col(x, y, -26, 36, C.paper)).join('') + slab(-40, -40, 10, 80, 80, 8, C.teal) + slab(-27, -27, 18, 54, 54, 7, C.moon), '-79 -67 157 157'),
    shariah: () => mini(slab(-38, -38, -38, 76, 76, 60, C.ox) + `<g transform="${m.left(-38, 38, 22)}">${crescentStar(39, 30, 58)}</g><g transform="${m.right(38, 38, 22)}"><path d="M12 48L30 32l12 8 20-24" fill="none" stroke="var(--y0)" stroke-width="6" stroke-linejoin="round"/></g>` + slab(-38, -38, 22, 76, 76, 6, C.moon), '-73 -68 147 147'),
    shariahcash: () => mini(slab(-38, -38, -40, 76, 76, 54, C.ox) + `<g transform="${m.left(-38, 38, 14)}">${crescentStar(39, 27, 54)}</g>` + slab(-16, -38, 14, 32, 76, 3, C.sage) + [0, 1, 2].map(i => coin(0, 2, 17 + i * 9, 18, C.moon, 8)).join(''), '-69 -58 138 138'),
    bitcoin: () => mini(slab(-44, -44, -34, 88, 88, 9, C.sage) + cyl(0, 0, -25, 38, 24, C.moon, 12) + `<g transform="${m.top(-38, 38, -1)}"><circle cx="38" cy="38" r="31" fill="none" ${line}/>${T(38, 57, '₿', 54, { w: 700, a: 'middle' })}</g>`, '-79 -55 157 157'),
    order: () => mini(slab(-44, -32, -34, 88, 64, 8, C.sage) + cert(-30, -44, -8, 60, 88, 9, (w, h) => frame(w, h, 5, '#fff') + bar(14, h / 2 - 6, 32, 12, '#fff') + `<g transform="translate(${w - 23} ${h / 2})">${plain(14)}</g>`, C.ox), '-68 -51 137 137'),
    // what we promise, and what we check
    wallet: () => mini(slab(-40, -4, -30, 68, 7, 64, C.paper) + bar(0, 0, 0) + slab(-34, 5, -30, 68, 7, 56, C.sage) + slab(-46, 12, -34, 92, 26, 54, C.teal, 0) + `<g transform="${m.left(-46, 38, 20)}"><path d="M6 6H86V48H6Z" fill="none" ${line} stroke-opacity=".55" stroke-dasharray="4 3"/><path d="M52 17H92V37H52a10 10 0 0 1 0-20Z" fill="var(--o0)" ${line}/><circle cx="56" cy="27" r="5" fill="var(--y0)" ${line}/></g>`, '-78 -66 146 146'),
    cover: () => mini(shadow(-34, -48, -36, 68, 96, 4, .3) + cert(-36, -50, -10, 72, 100, 8, (w, h) => frame(w, h, 5) + bar(13, 17, 58, 14) + bar(13, 41, 26, 7, 'var(--l2)')) + slab(2, 0, -2, 34, 26, 25, C.moon, 3, false) + `<g transform="${m.left(2, 26, 23)}"><circle cx="17" cy="10" r="4.6" fill="${INK}"/><path d="M17 11v8" stroke="${INK}" stroke-width="4.4"/></g><g transform="${m.left(2, 14, 23)}"><path d="M8 1V-9a9 9 0 0 1 18 0V1" fill="none" stroke="${INK}" stroke-width="8"/><path d="M8 2V-9a9 9 0 0 1 18 0V2" fill="none" stroke="var(--s1)" stroke-width="5.4"/></g>`, '-76 -62 150 150'),
    shield: () => mini(slab(-34, -16, -46, 68, 34, 8, C.sage) + [0, 1, 2, 3, 4].map((i) => `<path d="M0 -6L36 8V36C36 58 19 70 0 78C-19 70 -36 58 -36 36V8Z" transform="${m.left(0, -7 + i * 3, 44)}" fill="${i === 4 ? 'var(--s0)' : 'var(--s2)'}" ${line}/>`).join('') + `<g transform="${m.left(0, 5, 44)}"><path d="M0 2L28 13V36C28 53 14 62 0 69C-14 62 -28 53 -28 36V13Z" fill="var(--o0)" ${line}/><path d="M-14 36L-3 48L16 22" fill="none" stroke="var(--y0)" stroke-width="8.5" stroke-linejoin="round" stroke-linecap="round"/></g>`, '-72 -68 144 144'),
    card: () => mini(shadow(-34, -50, -30, 68, 100, 6, .28) + slab(-34, -50, -6, 68, 100, 8, C.cream, 9, false) + `<g transform="${m.top(-34, 50, 2)}"><rect y="13" width="100" height="13" fill="var(--ink)"/>${bar(12, 36, 44, 8, 'var(--s2)')}${bar(12, 50, 28, 6, 'var(--s2)')}<circle cx="78" cy="48" r="9" fill="var(--t0)" ${line}/><circle cx="88" cy="48" r="9" fill="var(--y0)" fill-opacity=".9" ${line}/></g>`, '-72 -60 144 144'),
    chain: () => mini(slab(-15, -60, -22, 34, 34, 28, C.teal) + slab(-3, -26, -13, 10, 14, 9, C.moon, 0, false) + slab(-15, -14, -22, 34, 34, 28, C.sage) + slab(-3, 20, -13, 10, 14, 9, C.moon, 0, false) + slab(-15, 32, -22, 34, 34, 28, C.ox), '-76 -62 152 152'),
    ask: () => mini(slab(-44, -30, -26, 88, 60, 12, C.ox, 12, false) + `<g transform="${m.top(-44, 30, -14)}"><g fill="var(--s0)"><circle cx="17" cy="44" r="6"/><circle cx="31" cy="44" r="6"/><circle cx="45" cy="44" r="6"/></g></g>` + `<g transform="translate(16 -26)"><path d="M0 -26C3 -8 8 -3 26 0C8 3 3 8 0 26C-3 8 -8 3 -26 0C-8 -3 -3 -8 0 -26Z" fill="var(--y0)" ${line}/></g>`, '-74 -66 148 148'),
  };
  /** A round floor with one soft shade around its edge */
  function floor(R: number, h: number, c: Faces, id: string) {
    const at = (z: number, extra: string) => `<circle r="${R}" transform="${m.flat(0, 0, z)}" ${extra}/>`, rx = n(R * 1.2247);
    let o = `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${-rx}" x2="${rx}" y1="0" y2="0"><stop stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></linearGradient>`;
    o += `<path d="M${-rx} 0V${h}A${rx} ${n(R * .7071)} 0 0 0 ${rx} ${h}V0Z" fill="url(#${id})" ${line}/>`;
    return o + at(0, `fill="${c[0]}" ${line}`);
  }
  /**
   * A moving belt from a wall out to a port. `way` is the side it leaves on. Its ribs and whatever rides on it are groups the
   * page can move, and both are cut so they never show through the wall.
   */
  function belt(id: string, way: 'in' | 'out', from: number, to: number, load: string) {
    const w = 31, z = 14, q = (along: number, across: number, up = z) => (way === 'in' ? P(across, along, up) : P(along, across, up));
    const top = [q(from, -w), q(from, w), q(to, w), q(to, -w)], sky = z + 46;
    let o = way === 'in' ? slab(-w, from, 0, 2 * w, to - from, z, C.sage, 0, false) : slab(from, -w, 0, to - from, 2 * w, z, C.sage, 0, false);
    let ribs = '';
    for (let a = from - 40; a <= to + 40; a += 20) ribs += `<path d="M${s([...q(a, -w), ...q(a, w)])}" fill="none" stroke="var(--l2)" stroke-width="2.4"/>`;
    o += `<clipPath id="${id}-top"><polygon points="${pts(top)}"/></clipPath><g clip-path="url(#${id}-top)"><g class="ribs-${way}">${ribs}</g></g>`;
    // the port at the far end, where the line from a card arrives
    const e = 13;
    o += way === 'in' ? slab(-w - 4, to, -2, 2 * w + 8, e, z + 5, C.moon, 0, false) : slab(to, -w - 4, -2, e, 2 * w + 8, z + 5, C.moon, 0, false);
    o += `<clipPath id="${id}-air"><polygon points="${pts([q(from, -w, sky), q(from, w, sky), q(from, w), q(to, w), q(to, -w), q(to, -w, sky)])}"/></clipPath>`;
    return o + `<g clip-path="url(#${id}-air)"><g class="load-${way}">${load}</g></g>`;
  }
  /** A dark opening at the foot of a wall, with light inside it */
  const mouth = (x: number, H: number) => `<path d="M${x - 35} ${H}V${H - 38}a35 26 0 0 1 70 0V${H}Z" fill="var(--o2)" ${line}/><path d="M${x - 26} ${H}V${H - 34}a26 19 0 0 1 52 0V${H}Z" fill="var(--y0)" fill-opacity=".9"/><path d="M${x - 26} ${H}V${H - 34}a26 19 0 0 1 52 0V${H - 30}a26 19 0 0 0-52 0V${H}Z" fill="var(--y2)" fill-opacity=".55"/>`;
  /**
   * One building, two jobs. Things ride in on the left belt and out on the right one. `words` are on its right wall, `top` is
   * what stands on the roof, and the floor is a moon, like the first picture on the page.
   */
  const SIDE = 156, TALL = 150;
  function station(o: { id: string; ground: Faces; words: [string, string]; top: string; comes: string; goes: string }) {
    const W = SIDE, H = TALL, a = -W / 2, g = o.ground;
    const panel = (fill: string, dark: number) => `<rect x="11" y="11" width="${W - 22}" height="${H - 23}" rx="5" fill="${fill}" ${line}/><path d="M11 16a5 5 0 0 1 5-5H${W - 16}a5 5 0 0 1 5 5H17V${H - 12}H11Z" fill="var(--sh)" fill-opacity="${dark}"/>`;
    const walls = slab(a - 12, a - 12, 0, W + 24, W + 24, 12, C.cream, 10, false) + slab(a, a, 12, W, W, H - 12, [C.cream[0], C.cream[0], C.cream[1]], 0)
      + `<g transform="${m.left(a, a + W, H)}">${panel('var(--o2)', .45)}<g transform="translate(${W / 2} 45)">${relief(round(28), outL, 0, 7, C.moon[2], C.moon[0])}<g transform="${outL(7)}"><circle r="22" fill="var(--o2)" ${line}/>${logo(16.5)}</g></g>${mouth(W / 2, H)}</g>`
      + `<g transform="${m.right(a + W, a + W, H)}">${panel('var(--l1)', .2)}${T(W / 2, 44, o.words[0], 25, { serif: 1, w: 600, a: 'middle' })}${T(W / 2, 67, o.words[1], 17, { w: 600, a: 'middle' })}${mouth(W / 2, H)}</g>`;
    const roof = slab(a - 8, a - 8, H, W + 16, W + 16, 12, C.teal, 6, false) + `<rect x="9" y="9" width="${W - 2}" height="${W - 2}" rx="3" transform="${m.flat(a - 8, a - 8, H + 12)}" fill="none" ${line} stroke-opacity=".55"/>` + slab(-38, -38, H + 12, 76, 76, 8, C.cream, 4, false);
    return `<ellipse cx="0" cy="66" rx="292" ry="150" fill="url(#moonshade)"/>` + floor(208, 24, g, `${o.id}-floor`) + crater(-120, -78, 20, g) + crater(26, -160, 16, g) + crater(-150, 44, 13, g) + crater(150, 128, 18, g) + crater(112, 164, 9, g)
      + walls + roof + `<g class="token">${o.top}</g>` + belt(`${o.id}-in`, 'in', W / 2, 236, o.comes) + belt(`${o.id}-out`, 'out', W / 2, 236, o.goes);
  }
  // Add money: a coin goes in, and what it became comes out as a certificate
  function treasury() {
    const token = `<g class="float">${cyl(0, 0, TALL + 34, 33, 11, C.moon, 9)}<g transform="${m.flat(0, 0, TALL + 45)}"><g transform="rotate(-45)">${full(29, line)}</g></g></g>`;
    return wrap('-290 -262 580 448', 'Isometric treasury on a jade moon. A coin rides in on the left belt, and a certificate rides out on the right one. Its side reads: your USDT on BNB.', station({
      id: 'add', ground: NIGHT, words: ['Your USDT', 'on BNB'], top: token, comes: coin(0, 214, 14, 21, C.moon, 9),
      goes: cert(196, -20, 14, 34, 42, 5, (w, h) => frame(w, h, 3.5) + `<g transform="translate(${w / 2} ${h / 2})">${full(10, line)}</g>`),
    }), 'vault-art');
  }
  // Seal an order: your slip goes in with its amount showing, and comes out covered. Only a whole number is ever drawn.
  function sealer(amount: number) {
    const say = Math.max(0, Math.min(999_999_999, Math.floor(amount) || 0)).toLocaleString('en-US'), B = TALL + 20;
    const lock = slab(-26, -20, B, 52, 40, 36, C.moon, 5, false) + `<g transform="${m.left(-26, 20, B + 36)}"><circle cx="26" cy="15" r="6.5" fill="${INK}"/><path d="M26 16v11" stroke="${INK}" stroke-width="6"/></g><g transform="${m.left(-26, 4, B + 36)}"><path d="M13 1V-15a13 13 0 0 1 26 0V1" fill="none" stroke="${INK}" stroke-width="10.5"/><path d="M13 2V-15a13 13 0 0 1 26 0V2" fill="none" stroke="var(--s1)" stroke-width="7.6"/></g>`;
    return wrap('-262 -250 524 436', 'Isometric sealing block. Your order goes in on the left with its amount showing, and comes out on the right with the amount covered.', station({
      id: 'seal', ground: C.sage, words: ['Sealed', 'with Zama'], top: lock,
      comes: cert(-26, 168, 14, 52, 66, 5, (w, h) => frame(w, h, 4) + T(w / 2, 27, say, say.length > 7 ? 11 : say.length > 5 ? 15 : 19, { serif: 1, w: 600, a: 'middle' }) + T(w / 2, 41, 'USDT', 10.5, { w: 600, a: 'middle' })),
      goes: cert(184, -30, 14, 48, 60, 5, (w, h) => frame(w, h, 4, ON2) + bar(10, h / 2 - 6, 26, 12, ON2) + `<g transform="translate(${w - 15} ${h / 2})">${plain(8.5)}</g>`, C.teal),
    }), 'sealer');
  }

  // The press: sealed orders go in, one total shows, certificates come out.
  // Each named group is one piece, so the page can put them together one by one. `more` pieces only show while it runs.
  function press() {
    const g = (name: string, inner: string) => `<g class="${name}">${inner}</g>`;
    /** What's on the belt may only be seen between two places along it: never through the tower or the press. */
    const seen = (id: string, from: number, to: number) => `<clipPath id="${id}"><path d="M${[[from, 40, 44], [from, 146, 44], [from, 146, 36], [to, 146, 36], [to, 146, 44], [to, 40, 44]].map(([x, y, z]) => s(P(x, y, z))).join('L')}Z"/></clipPath>`;
    let tower = slab(14, 18, 8, 116, 150, 92, C.sage) + `<g transform="${m.left(14, 168, 100)}">${T(58, 42, 'Sealed', 29, { serif: 1, w: 600, a: 'middle' })}${T(58, 68, 'orders in', 20, { w: 600, a: 'middle' })}</g>` + slab(26, 30, 100, 92, 126, 5, C.paper);
    for (let i = 0; i < 3; i++) tower += envelope(30, 34, 109 + i * 20, i === 2 ? C.ox : C.paper);
    tower += `<g class="float">` + envelope(26, 30, 212) + `</g>`;
    let belt = slab(130, 42, 8, 500, 102, 30, C.mint);
    for (let i = 0; i < 20; i++) belt += `<path d="M${s(P(142 + i * 25, 144, 38))}V${(P(142 + i * 25, 144, 38)[1] + 30).toFixed(1)}" ${line} stroke-opacity=".5"/>`;
    const small = (x: number, inner: (w: number, h: number) => string, c?: Faces) => cert(x, 54, 38, 58, 78, 5, inner, c);
    const sealed = (x: number, dark: boolean) => small(x, (w, h) => bar(14, h / 2 - 8, 48, 16, dark ? '#fff' : undefined), dark ? C.ox : undefined);
    const paid = (x: number) => small(x, (w, h) => `<g transform="translate(${w / 2} ${h / 2})">${full(19, line)}</g>`);
    const frameOf = slab(286, 14, 8, 26, 158, 146, C.ox) + slab(420, 14, 8, 26, 158, 146, C.ox) + slab(312, 14, 74, 108, 158, 80, C.ox) + slab(278, 6, 154, 176, 174, 14, C.rose)
      + `<g transform="${m.left(286, 172, 154)}"><rect x="10" y="10" width="140" height="64" fill="#fff" stroke="${INK}" vector-effect="non-scaling-stroke"/>${T(80, 31, 'Today’s total', 18, { a: 'middle', w: 600 })}<g class="pp-total">${T(80, 64, '42,000', 33, { a: 'middle', serif: 1, w: 600 })}</g></g>` + cyl(366, 93, 168, 20, 44, C.paper, 6);
    let pile = slab(640, 34, -14, 118, 156, 12, C.teal);
    for (let i = 0; i < 4; i++) pile += cert(646, 40, 2 + i * 9, 106, 144, 6, (w, h) => frame(w, h, 6) + (i === 3 ? T(17, 40, 'Yours', 23, { serif: 1, w: 600 }) + bar(17, 56, 46, 18) + `<g transform="translate(${w - 40} ${h / 2 + 2})">${stamp(30)}</g>` : ''));
    const o = g('pp-floor', shadow(-14, -14, -14, 700, 236, 0, .3) + slab(-20, -20, -14, 690, 226, 14, C.paper) + slab(-6, -6, 0, 662, 198, 8, C.rose))
      + g('pp-in', tower) + g('pp-belt', belt)
      + seen('press-in', 130, 300) + `<g clip-path="url(#press-in)">${g('pp-go', g('more', sealed(6, false) + sealed(76, true)) + sealed(146, false) + sealed(216, true))}</g>`
      + g('pp-body', frameOf) + g('pp-coin', cyl(366, 93, 212, 58, 14, C.moon, 12) + `<g transform="${m.flat(366, 93, 226)}"><circle r="43" fill="none" ${line}/>${full(30, line)}</g>`)
      + seen('press-out', 446, 660) + `<g clip-path="url(#press-out)">${g('pp-out', g('more', paid(392)) + paid(470) + paid(548))}</g>` + g('pp-pile', pile);
    return wrap('-200 -250 880 760', 'Isometric printing press. Sealed orders with hidden amounts go in on the left. The press shows only the total for the day. Fund certificates come out on the right.', o, 'press-art');
  }
  /**
   * What the signing window shows at each stage. The parts that move are groups the page can animate: `scan` looks the slip
   * over, `trip` is the slip on its way, and `beat` is the part that waits.
   */
  const slip = (x: number, y: number, z: number, c = C.paper) => cert(x, y, z, 58, 82, 6, (w, h) => frame(w, h, 4.5) + bar(12, 14, 40, 8) + bar(12, 27, 28, 6, 'var(--l2)') + bar(12, 39, 34, 6, 'var(--l2)'), c);
  const glass = `<g class="scan"><g transform="${m.flat(10, 6, 34)}"><circle r="25" fill="#fff" fill-opacity=".34"/><circle r="25" fill="none" stroke="${INK}" stroke-width="10.5"/><circle r="25" fill="none" stroke="var(--y0)" stroke-width="7"/></g>${slab(37, 0, 29, 36, 11, 8, C.teal, 0, false)}</g>`;
  const plate = (x: number, y: number, r = 34) => cyl(x, y, -30, r + 8, 9, C.moon, 0) + cyl(x, y, -21, r, 13, NIGHT, 0) + `<g transform="${m.flat(x, y, -8)}"><g transform="rotate(-45)">${logo(r * .74)}</g></g>`;
  const purse = (x: number, y: number) => `<g transform="translate(${s(P(x, y, 0))}) scale(1.02)">${iso.wallet().replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g>`;
  const path = (x0: number, y0: number, x1: number, y1: number) => `<path class="dots" d="M${s(P(x0, y0, -30))}L${s(P(x1, y1, -30))}" fill="none" stroke="var(--s0)" stroke-width="3" stroke-dasharray="1 9" stroke-linecap="round"/>`;
  const scene = (label: string, body: string) => wrap('-150 -92 300 184', label, body, 'scene');
  const sign = {
    review: () => scene('A slip under a magnifying glass', shadow(-50, -52, -40, 88, 112, 6, .5) + slip(-42, -46, -12) + glass),
    sealing: () => scene('A slip whose amount is being covered', shadow(-50, -52, -40, 88, 112, 6, .5) + cert(-42, -46, -12, 64, 92, 7, (w, h) => frame(w, h, 5) + bar(12, 16, 54, 14) + bar(12, 40, 30, 7, 'var(--l2)')) + `<g class="beat">${slab(6, -6, 18, 34, 27, 25, C.moon, 3, false)}<g transform="${m.left(6, 21, 43)}"><circle cx="17" cy="10" r="4.6" fill="${INK}"/><path d="M17 11v8" stroke="${INK}" stroke-width="4.4"/></g><g transform="${m.left(6, 9, 43)}"><path d="M8 1V-9a9 9 0 0 1 18 0V1" fill="none" stroke="${INK}" stroke-width="8"/><path d="M8 2V-9a9 9 0 0 1 18 0V2" fill="none" stroke="var(--s1)" stroke-width="5.4"/></g></g>`),
    signing: () => scene('Bulan’s request on its way to your wallet', path(-46, 56, 40, -46) + `<g class="beat">${plate(-54, 58, 31)}</g>` + purse(60, -62) + `<g class="trip">${cert(-66, 42, 2, 34, 48, 5, (w, h) => frame(w, h, 3.5) + bar(8, 10, 24, 6) + bar(8, 20, 16, 5, 'var(--l2)'))}</g>`),
    pending: () => scene('Blocks being added to BNB Chain', [[-62, 62, C.teal], [-22, 22, C.sage], [18, -18, C.cream]].map(([x, y, c], i) => slab((x as number) - 17, (y as number) - 17, -30, 34, 34, 28, c as Faces) + (i < 2 ? slab((x as number) + 17, (y as number) - 23, -20, 9, 9, 8, C.moon, 0, false) : '')).join('') + `<g class="beat">${slab(41, -75, -30, 34, 34, 28, NIGHT)}<g transform="${m.flat(58, -58, -2)}"><g transform="rotate(-45)">${logo(11)}</g></g></g>`),
    success: () => scene('A finished slip with a tick on it', shadow(-54, -58, -40, 96, 124, 6, .5) + cert(-46, -56, -14, 76, 112, 8, (w, h) => frame(w, h, 6) + bar(15, 19, 46, 10) + bar(15, 37, 30, 8, 'var(--l2)')) + `<g class="tick">${cyl(16, -22, -4, 25, 8, C.moon, 9)}<g transform="${m.flat(16, -22, 4)}"><path transform="rotate(-45)" d="M-13 1L-4 11L14 -11" fill="none" stroke="var(--o1)" stroke-width="6.5" stroke-linejoin="round" stroke-linecap="round"/></g></g>`),
    error: () => scene('A slip that came back', shadow(-50, -52, -40, 88, 112, 6, .5) + slip(-42, -46, -12, C.rose) + slab(-2, -10, -5, 34, 34, 34, C.teal, 3, false) + `<g transform="${m.left(-2, 24, 29)}"><path d="M17 6V20" stroke="${INK}" stroke-width="6" stroke-linecap="round"/><circle cx="17" cy="28" r="3.6" fill="${INK}"/></g>`),
  };
  /** The four things between anybody else and your money, lifted apart so you can see each one. The wallet is on top. */
  function layers() {
    const D = 172, H = D / 2, GAP = 104, h = 15;
    const lock = (x: number, y: number, z: number) => slab(x, y, z, 34, 27, 25, C.moon, 3, false) + `<g transform="${m.left(x, y + 27, z + 25)}"><circle cx="17" cy="10" r="4.6" fill="${INK}"/><path d="M17 11v8" stroke="${INK}" stroke-width="4.4"/></g><g transform="${m.left(x, y + 15, z + 25)}"><path d="M8 1V-9a9 9 0 0 1 18 0V1" fill="none" stroke="${INK}" stroke-width="8"/><path d="M8 2V-9a9 9 0 0 1 18 0V2" fill="none" stroke="var(--s1)" stroke-width="5.4"/></g>`;
    const ticked = (x: number, y: number, z: number) => cyl(x, y, z, 21, 7, C.moon, 9) + `<g transform="${m.flat(x, y, z + 7)}"><path transform="rotate(-45)" d="M-11 1L-3.5 9L12 -9" fill="none" stroke="var(--o1)" stroke-width="5.6" stroke-linejoin="round" stroke-linecap="round"/></g>`;
    const lens = (x: number, y: number, z: number) => `<g transform="${m.flat(x, y, z + 6)}"><circle r="21" fill="#fff" fill-opacity=".4"/><circle r="21" fill="none" stroke="${INK}" stroke-width="9"/><circle r="21" fill="none" stroke="var(--y0)" stroke-width="5.8"/></g>` + slab(x + 23, y - 5, z + 2, 32, 10, 7, C.teal, 0, false);
    const sheet = (i: number, c: Faces, top: string, more = '') => `<g class="layer l${i}">${slab(-H, -H, i * GAP, D, D, h, c, 14)}<g transform="${m.flat(-H, -H, i * GAP + h)}">${top}</g>${more}</g>`;
    const post = (x: number, y: number) => `<path d="M${s(P(x, y, 0))}L${s(P(x, y, GAP * 3))}" fill="none" stroke="var(--s0)" stroke-opacity=".6" stroke-width="2" stroke-dasharray="1 7" stroke-linecap="round"/>`;
    const block = (x: number, y: number, c: Faces) => slab(x, y, h, 25, 25, 21, c, 0, false), edge = (g: number, f = INK) => `<rect x="${g}" y="${g}" width="${D - 2 * g}" height="${D - 2 * g}" rx="8" fill="none" stroke="${f}" stroke-width="1.2"/>`;
    const o = shadow(-H - 12, -H - 12, -34, D + 60, D + 60, 20, .45) + post(H - 8, -H + 8) + post(-H + 8, H - 8)
      + sheet(0, NIGHT, edge(9, 'var(--s0)'), [[-70, 48, C.moon], [-32, 48, C.sage], [6, 48, C.moon], [48, 48, C.cream], [48, 6, C.moon], [48, -32, C.sage], [48, -70, C.moon]].sort((a, b) => (a[0] as number) + (a[1] as number) - (b[0] as number) - (b[1] as number)).map(([x, y, c]) => block(x as number, y as number, c as Faces)).join(''))
      + sheet(1, C.paper, edge(9) + bar(20, D - 48, 74, 11) + bar(20, D - 31, 50, 8, 'var(--l2)') + bar(D - 34, 22, 10, 62) + bar(D - 50, 22, 8, 40, 'var(--l2)'), lock(36, 40, GAP + h))
      + sheet(2, C.sage, edge(9), lens(-34, 56, GAP * 2 + h) + ticked(56, -34, GAP * 2 + h) + ticked(54, 54, GAP * 2 + h))
      + sheet(3, C.moon, edge(9) + `<g transform="translate(${H} ${H})"><circle r="62" fill="none" stroke="${INK}" stroke-width="1.2" stroke-dasharray="3 5"/></g>`, `<g transform="translate(${s(P(0, 0, GAP * 3 + h + 34))}) scale(1.42)">${iso.wallet().replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g>`);
    return wrap('-206 -470 412 642', 'Four floating layers. On top, your wallet. Under it the checks, then our contracts, then BNB with its blocks.', o, 'layers-art');
  }
  // The certificate you could hold first
  function first(name: string, kind: string) {
    const o = rise(206, -158, 88) + shadow(-118, -168, -96, 236, 336, 0, .34) + `<g class="float">` + cert(-118, -168, 0, 236, 336, 9, (w, h) =>
      frame(w, h, 10) + T(30, 56, name, 25, { serif: 1, w: 600 }) + T(30, 84, kind, 18) + T(30, 146, 'You hold', 20) + bar(30, 160, 140, 34) + `<g transform="translate(${w - 76} ${h - 76})">${stamp(54)}</g>`) + `</g>`;
    return wrap('-330 -275 660 520', `Isometric certificate for the ${name}, held by you, with its amount covered. Beside it, the Bulan moon.`, o, 'first-art');
  }
  // The hero for a phone: the same two halves with one thing on each, and bigger words
  function pocket() {
    const R = 300, h = 28;
    let a = half(225, R, h, NIGHT, 'wall-c') + crater(-250, 60, 22, NIGHT) + crater(70, 236, 26, NIGHT) + strongbox(-192, 14, 146, 126) + stack(12, 104, 0, 4, 19, C.moon) + words(-124, 250, 'DeFi', 62, 'var(--s0)', 'flat');
    let b = half(45, R, h, C.cream, 'wall-d') + crater(-70, -216, 28, C.cream) + crater(166, 76, 17, C.cream) + bank(32, -216, 124, 158, 84);
    b += words(226, 20, 'TradFi', 54, 'var(--ink)', 'top') + `<g class="float">` + cert(18, -232, 178, 146, 188, 7, (w, d) => paper('Money Market Fund', w, d)) + '</g>';
    return wrap('-390 -352 780 590', 'A moon in two halves with a river of light between them. On the half marked DeFi stands a vault. On the half marked TradFi stands a bank with a fund certificate above it, its amount covered. A coin with the Bulan logo joins the two.', `<ellipse cx="0" cy="130" rx="390" ry="200" fill="url(#moonshade)"/>` + river(R, h) + `<g class="side-b">${b}</g><g class="side-a">${a}</g><g class="key">${keystone(38)}</g>`, 'pocket-art');
  }
  function foot() {
    let o = ''; const all: [number, number, number][] = [];
    for (let i = 0; i < 7; i++) for (let j = 0; j < 3; j++) all.push([i * 150 + (j % 2) * 40, -j * 175, (i * 3 + j * 5) % 4]);
    all.sort((a, b) => a[0] + a[1] - b[0] - b[1]).forEach(([x, y, t]) => { o += cert(x, y, t * 14, 108, 150, 7, (w, h) => frame(w, h, 7, t === 1 ? '#fff' : INK) + `<g transform="translate(${w / 2} ${h / 2})">${full(32, line)}</g>`, [C.paper, C.ox, C.sage, C.rose][t]); });
    return wrap('120 40 900 420', '', o, 'foot-art');
  }
  // The rising moon, for the corner of a card
  const glow = () => wrap('-150 -150 300 300', '', rise(0, 0, 100));
  /** The coin that joins the two sides, seen from the front */
  const medal = () => `<svg viewBox="-52 -52 104 104" aria-hidden="true">${full(50, line)}</svg>`;
  const badge = () => `<svg viewBox="-52 -52 104 104" aria-hidden="true">${stamp(50)}</svg>`;
  /**
   * Your money's trip through the vault in one picture: four stops on a belt that goes down, up and down again, so it stays wide and low.
   * The page says where the money is with data-at, and the styles light that stop and carry the money there. `shut` belongs to the private version.
   */
  function journey() {
    const A = 250, G = 62, S: Pt[] = [[0, 0], [A, 0], [A, -A], [2 * A, -A]], L = A - 2 * G + 12;
    const belt = (i: number) => { const [a, b] = [S[i], S[i + 1]], flat = a[1] === b[1], x = flat ? a[0] + G - 6 : a[0] - 17, y = flat ? a[1] - 17 : b[1] + G - 6;
      const p = flat ? P(x + 6, a[1], -4) : P(a[0], y + L - 6, -4), q = flat ? P(x + L - 6, a[1], -4) : P(a[0], y + 6, -4);
      return slab(x, y, -13, flat ? L : 34, flat ? 34 : L, 9, C.cream, 0, false) + `<path class="ribs" d="M${s(p)}L${s(q)}" fill="none" stroke="#fff" stroke-width="7" stroke-dasharray="9 9"/>`; };
    const put = (svg: string, i: number, dx: number, up: number, size: number) => { const [x, y] = P(...S[i]); return svg.replace('<svg ', `<svg x="${n(x + dx - size / 2)}" y="${n(y - up - size / 2)}" width="${size}" height="${size}" `); };
    const badge = (i: number) => { const [x, y] = P(S[i][0] + G - 15, S[i][1] + G - 15); return `<g transform="translate(${n(x)} ${n(y)})"><circle r="16" fill="${INK}"/>${T(0, 7, String(i + 1), 20, { w: 700, a: 'middle', fill: '#fff' })}</g>`; };
    const halt = (i: number, body: string) => { const [x, y] = S[i], pad = (c: Faces) => slab(x - G, y - G, -14, 2 * G, 2 * G, 14, c, 16, false);
      return `<g class="halt" data-i="${i}">${pad(C.sage)}<g class="lit">${pad(C.moon)}</g>${body}${badge(i)}</g>`; };
    const grow = [-30, 0, 30].map((k, i) => stack(A + k, -A - k, 0, 2 + i * 3, 19, C.moon)).join('');
    const home = (own: string, size: number, i: number, dx: number) => `<g class="open">${put(iso.wallet(), i, dx, 32, 122)}</g><g class="shut">${put(own, i, dx, 30, size)}</g>`;
    const o = halt(0, home(iso.sealed(), 116, 0, 0)) + halt(2, grow) + belt(0) + belt(1) + belt(2) + halt(1, strongbox(A - 36, -36, 72, 82)) + halt(3, stack(2 * A + 34, -A - 34, 0, 6, 17, C.moon) + home(iso.sealed(), 106, 3, -22));
    const note = cert(-25, -36, 126, 50, 72, 6, (w, h) => frame(w, h, 4) + T(11, 31, 'USDT', 18, { serif: 1, w: 600 }));
    const parcel = slab(-20, -20, 126, 40, 40, 34, C.sage) + `<g transform="${m.left(-20, 20, 160)}"><circle cx="20" cy="14" r="5.5" fill="${INK}"/><path d="M20 14v11" stroke="${INK}" stroke-width="5"/></g>`;
    return wrap('-120 -190 890 404', '', o + `<g class="carry"><g class="bob"><g class="open">${note}</g><g class="shut">${parcel}</g></g></g>`, 'journeypic');
  }

  return { journey, badge, medal, glow, treasury, layers, sign, hero, pocket, iso, press, sealer, step, icon, first, foot, moon };
})();
export type IsoName = keyof typeof Art.iso;
