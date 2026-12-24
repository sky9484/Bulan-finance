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
  const iso = {
    portfolio: () => mini(slab(-42, -42, -24, 38, 38, 44, C.sage) + slab(4, -42, -24, 38, 38, 22, C.moon) + slab(-42, 4, -24, 38, 38, 26, C.teal) + slab(4, 4, -24, 38, 38, 12, C.paper), '-75 -73 150 150'),
    activity: () => mini(slab(-34, -44, -14, 68, 88, 14, C.sage) + cert(-30, -40, 0, 60, 80, 8, (w, h) => [15, 31, 47].map((y, i) => `<circle cx="14" cy="${y}" r="5" fill="${['var(--t1)', 'var(--y1)', 'var(--l2)'][i]}"/>` + bar(25, y - 4, [42, 30, 38][i], 8)).join('')), '-70 -65 140 140'),
    tools: () => mini(cert(-34, -46, -12, 68, 92, 18, (w) => `<rect x="9" y="8" width="${w - 18}" height="17" rx="2" fill="var(--l1)" ${line}/>` + [0, 1, 2, 3].map(i => [0, 1].map(j => `<rect x="${9 + i * 19.5}" y="${32 + j * 16}" width="14" height="11" rx="2" fill="${i === 3 ? 'var(--t1)' : 'var(--ink)'}"/>`).join('')).join('')), '-72 -69 144 144'),
    funds: () => mini([0, 1, 2].map(i => cert(-32, -44, -26 + i * 18, 64, 88, 7, (w, h) => i === 2 ? frame(w, h, 5) + bar(13, 17, 30, 9) + bar(13, 34, 20, 9, 'var(--t1)') + `<g transform="translate(${w - 25} ${h / 2 + 3})">${plain(15)}</g>` : '', [C.ox, C.teal, C.paper][i])).join(''), '-68 -64 137 137'),
    stocks: () => mini(slab(-46, -26, -34, 92, 52, 7, C.sage) + slab(-38, -13, -27, 20, 26, 22, C.moon) + slab(-10, -13, -27, 20, 26, 44, C.teal) + slab(18, -13, -27, 20, 26, 68, C.ox), '-65 -49 130 130'),
    vault: () => mini(slab(-36, -36, -40, 72, 72, 62, C.teal) + `<g transform="${m.left(-36, 36, 22)}"><rect x="8" y="8" width="56" height="46" rx="4" fill="var(--s0)" ${line}/><g transform="translate(36 31)">${full(20, line)}</g></g>` + coin(0, 0, 22, 22, C.moon, 9), '-69 -60 139 139'),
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
    bank: () => mini(slab(-44, -40, -40, 88, 80, 8, C.cream) + cyl(-32, -27, -32, 6.5, 40, C.paper, 4) + slab(-24, -20, -32, 48, 40, 38, C.ox) + ([[32, -27], [-32, 27], [32, 0], [0, 27], [32, 27]] as Pt[]).map(([x, y]) => cyl(x, y, -32, 6.5, 40, C.paper, 4)).join('') + slab(-44, -40, 8, 88, 80, 10, C.teal) + slab(-33, -29, 18, 66, 58, 7, C.cream), '-76 -64 152 152'),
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
    o += `<g transform="${m.left(-104, 104, 96)}"><rect x="13" y="13" width="182" height="142" rx="8" fill="none" stroke="${ON2}" stroke-opacity=".5" vector-effect="non-scaling-stroke"/><g transform="translate(108 80)">${door(54, 10)}</g></g>`;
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
  return { badge, medal, glow, hero, pocket, iso, press, sealer, step, icon, vault, first, foot, moon };
})();
export type IsoName = keyof typeof Art.iso;
