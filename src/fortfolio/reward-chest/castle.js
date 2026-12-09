// Castle chest (design 1). The body and the barrel lid are real 3D boxes drawn with one oblique
// projection, so the straps, rivets and seam stay aligned as the lid turns about the rear hinge.
//   state.lid   0 (closed) … 1 (open)  – lid angle, 0…OPEN radians around the back hinge
//   state.latch 0 … 1                  – the clasp tongue flips up before the lid moves

export const CASTLE_SIZE = { width: 420, height: 370, top: 70 };

const W = 212, D = 112, H = 82;       // body: width, depth, height
const S = 8, RISE = 31, T = 6;        // lid: skirt height, arch rise, wall thickness
const KX = .46, KY = .39;             // oblique depth vector (one unit of depth moves right KX, up KY)
const OX = 78, OY = 302;              // front-left-bottom corner of the body on the canvas
const FLOOR = 12, STRAP = 3;
const OPEN = 2.13;                    // 122°, where the open hinges come to a stop
const STRAPS = [[26, 48], [W - 48, W - 26]];
const CLASP_X = W / 2;
const SHADE_LIGHT = [-.3, .8, -.52];

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const hex = color => [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
const mix = (a, b, t) => {
  const [r1, g1, b1] = hex(a), [r2, g2, b2] = hex(b);
  return `rgb(${Math.round(r1 + (r2 - r1) * t)},${Math.round(g1 + (g2 - g1) * t)},${Math.round(b1 + (b2 - b1) * t)})`;
};
const ramp = (colors, t) => {
  const x = clamp(t) * (colors.length - 1), i = Math.min(Math.floor(x), colors.length - 2);
  return mix(colors[i], colors[i + 1], x - i);
};
const proj = (x, y, z) => [OX + x + KX * z, OY - y - KY * z];
const lightSource = proj(W / 2, H - 12, D / 2);
const artPercent = ([x, y]) => [
  `${x / CASTLE_SIZE.width * 100}%`,
  `${(y - CASTLE_SIZE.top) / (CASTLE_SIZE.height - CASTLE_SIZE.top) * 100}%`,
];
const [burstX, burstY] = artPercent(lightSource);
const [nearLeft, frontLip] = artPercent(proj(0, H, 0));
const [nearRight] = artPercent(proj(W, H, 0));
const [farRight, sideLip] = artPercent(proj(W, H, D));
// Mask the beams below the projected front and side lips, letting them cross the open lid.
export const CASTLE_LIGHT_LAYOUT = `--burst-x:${burstX};--burst-y:${burstY};--burst-mask:polygon(
  -250% -250%, 350% -250%, 350% 250%,
  ${farRight} 250%, ${farRight} ${sideLip}, ${nearRight} ${frontLip},
  ${nearLeft} ${frontLip}, ${nearLeft} 250%, -250% 250%
)`;

// A surface is turned toward the camera when its normal points toward -view = (KX, KY, -1).
const faces = (ny, nz, nx = 0, margin = .004) => nx * KX + ny * KY - nz > margin;

// Lid profile in (z, y): a vertical skirt that turns into a squared-off barrel arch.
const arch = (() => {
  const outer = [{ z: 0, y: 0 }, { z: 0, y: S }];
  for (let i = 1; i < 30; i++) {
    const a = Math.PI * i / 30, c = Math.cos(a);
    outer.push({ z: D / 2 * (1 - Math.sign(c) * Math.abs(c) ** (2 / 2.7)), y: S + RISE * Math.sin(a) ** (2 / 2.7) });
  }
  outer.push({ z: D, y: S }, { z: D, y: 0 });
  outer.forEach((p, k) => {
    const a = outer[Math.max(k - 1, 0)], b = outer[Math.min(k + 1, outer.length - 1)];
    const tz = b.z - a.z, ty = b.y - a.y, len = Math.hypot(tz, ty) || 1;
    p.nz = -ty / len;
    p.ny = tz / len;
  });
  const inner = outer.map(p => ({ z: p.z - p.nz * T, y: p.y - p.ny * T, nz: -p.nz, ny: -p.ny }));
  inner[0].y = inner[inner.length - 1].y = 0;
  return { outer, inner, last: outer.length - 1 };
})();

// Rotate a lid-local point about the hinge (the back top edge of the body).
const lidTurn = th => {
  const c = Math.cos(th), s = Math.sin(th);
  return {
    pt: (x, y, z) => { const dz = z - D; return [x, H + (-dz * s + y * c), D + (dz * c + y * s)]; },
    vec: (ny, nz) => [-nz * s + ny * c, nz * c + ny * s],
  };
};

export function paintCastle(canvas, rank, palette, emblem, state = {}) {
  const lid = clamp(state.lid ?? 0, 0, 1.2), latch = clamp(state.latch ?? 0);
  const th = lid * OPEN;
  const glow = clamp(lid * 1.4);
  const density = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.round(CASTLE_SIZE.width * density);
  const height = Math.round(CASTLE_SIZE.height * density);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(density, 0, 0, density, 0, 0);
  ctx.clearRect(0, 0, CASTLE_SIZE.width, CASTLE_SIZE.height);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const [light, mid, metal, dark, edge] = palette;
  const shell = [dark, metal, mid, light];
  const strap = [metal, mid, light, light];
  const hole = [edge, dark, metal, mid];
  const turn = lidTurn(th);
  const gold = rank === 0 || rank === 2 || rank === 5;

  const trace = rings => {
    ctx.beginPath();
    for (const ring of rings) {
      ring.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.closePath();
    }
  };
  const vgrad = (ys, stops) => {
    const g = ctx.createLinearGradient(0, Math.min(...ys), 0, Math.max(...ys) + .01);
    stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
    return g;
  };
  // faces: [{ rings, fill }] – outline first, fills after, so only the outer silhouette keeps the outline.
  const paint = (list, outline = 4.4) => {
    ctx.strokeStyle = edge;
    ctx.lineWidth = outline;
    for (const f of list) { trace(f.rings); ctx.stroke(); }
    for (const f of list) {
      trace(f.rings);
      ctx.fillStyle = f.fill;
      ctx.fill('evenodd');
      ctx.strokeStyle = f.fill;
      ctx.lineWidth = .9;
      ctx.stroke();
      ctx.strokeStyle = edge;
      ctx.lineWidth = outline;
    }
  };
  const face = (pts3, fill) => {
    const ring = pts3.map(p => proj(...p));
    return { rings: [ring], fill: typeof fill === 'function' ? fill(ring.map(p => p[1])) : fill };
  };
  const line = (pts3, color = light, width = 1.4) => {
    ctx.beginPath();
    pts3.forEach((p, i) => i ? ctx.lineTo(...proj(...p)) : ctx.moveTo(...proj(...p)));
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  };
  // Draw a small flat shape lying on a plane: basis vectors are the screen images of the plane axes.
  const onPlane = (origin, ua, va, fn) => {
    ctx.save();
    ctx.transform(ua[0], ua[1], va[0], va[1], origin[0], origin[1]);
    fn();
    ctx.restore();
  };
  const front = (x, y, z, fn) => onPlane(proj(x, y, z), [1, 0], [0, -1], fn);
  const side = (x, y, z, fn) => onPlane(proj(x, y, z), [KX, -KY], [0, -1], fn);
  const stud = (x, y, z, r = 2.9) => front(x, y, z, () => {
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = light; ctx.fill();
    ctx.strokeStyle = dark; ctx.lineWidth = 1.3; ctx.stroke();
  });
  const sideStud = (x, y, z, r = 2.9) => side(x, y, z, () => {
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = mid; ctx.fill();
    ctx.strokeStyle = dark; ctx.lineWidth = 1.3; ctx.stroke();
  });
  // Plane frame along the outside curve of the lid.
  const lidFrame = (k, lift) => {
    const p = arch.outer[k];
    const [, wy, wz] = turn.pt(0, p.y + lift * p.ny, p.z + lift * p.nz);
    const [dy, dz] = turn.vec(p.nz, -p.ny);
    const n = turn.vec(p.ny, p.nz);
    return {
      origin: [OX + CLASP_X + KX * wz, OY - wy - KY * wz],
      va: [KX * dz, -(dy + KY * dz)],
      visible: faces(n[0], n[1]),
    };
  };
  const drawBodyInterior = () => {
    if (th <= .015) return;
    const wall = (pts, tint) => face(pts, ys => vgrad(ys, [ramp(hole, tint), edge]));
    paint([
      wall([[T, FLOOR, D - T], [W - T, FLOOR, D - T], [W - T, H, D - T], [T, H, D - T]], .47),
      wall([[T, FLOOR, T], [T, FLOOR, D - T], [T, H, D - T], [T, H, T]], .22),
    ], 2.6);

    ctx.save();
    trace([[proj(T, H, T), proj(W - T, H, T), proj(W - T, H, D - T), proj(T, H, D - T)]]);
    ctx.clip();
    const [lx, ly] = lightSource;
    ctx.translate(lx, ly);
    ctx.scale(1, .44);
    const spill = ctx.createRadialGradient(0, 0, 0, 0, 0, 113);
    spill.addColorStop(0, '#fff9e4');
    spill.addColorStop(.27, light);
    spill.addColorStop(.64, `${mid}91`);
    spill.addColorStop(1, `${mid}00`);
    ctx.globalAlpha = glow;
    ctx.fillStyle = spill;
    ctx.fillRect(-113, -113, 226, 226);
    ctx.restore();
  };

  const drawBody = () => {
    drawBodyInterior();
    const list = [
      face([[0, 0, 0], [W, 0, 0], [W, H, 0], [0, H, 0]], ys => vgrad(ys, [ramp(shell, .74), ramp(shell, .52), ramp(shell, .3)])),
      face([[W, 0, 0], [W, 0, D], [W, H, D], [W, H, 0]], ys => vgrad(ys, [ramp(shell, .44), ramp(shell, .29), ramp(shell, .15)])),
    ];
    if (th > .015) {
      // Rim of the open box: the same thickness as the lid wall
      list.push({
        rings: [
          [[0, H, 0], [W, H, 0], [W, H, D], [0, H, D]].map(p => proj(...p)),
          [[T, H, T], [W - T, H, T], [W - T, H, D - T], [T, H, D - T]].map(p => proj(...p)),
        ],
        fill: ramp(shell, .66),
      });
    }
    paint(list);
    if (th > .015) {
      for (const [xa, xb] of STRAPS) {
        paint([face([[xa, H, D - 11], [xb, H, D - 11], [xb, H, D - 1], [xa, H, D - 1]], ramp(strap, .48))], 2);
        const axle = [[xa + 2, H + 1, D], [xb - 2, H + 1, D]];
        line(axle, edge, 5);
        line(axle, ramp(strap, .53), 2.8);
      }
    }
    // Contact shadow right under the lid and a plinth band at the foot
    ctx.save();
    trace([[proj(0, H, 0), proj(W, H, 0), proj(W, H - 6, 0), proj(0, H - 6, 0)]]);
    ctx.fillStyle = vgrad([proj(0, H, 0)[1], proj(0, H - 6, 0)[1]], ['rgba(40,20,20,.34)', 'rgba(40,20,20,0)']);
    ctx.fill();
    ctx.restore();
    paint([
      face([[0, 0, 0], [W, 0, 0], [W, 9, 0], [0, 9, 0]], ys => vgrad(ys, [ramp(strap, .45), ramp(shell, .3)])),
      face([[W, 0, 0], [W, 0, D], [W, 9, D], [W, 9, 0]], ys => vgrad(ys, [ramp(shell, .38), ramp(shell, .12)])),
    ], 3.4);
    line([[1, 9, 0], [W - 1, 9, 0]], light, 1.2);
    line([[W, 9, 1], [W, 9, D - 1]], mid, 1.2);

    // The front and side insets share the same upper and lower rails.
    paint([face([[58, 17, 0], [W - 58, 17, 0], [W - 58, H - 20, 0], [58, H - 20, 0]], ys => vgrad(ys, [ramp(shell, .24), ramp(shell, .06)]))], 3);
    line([[60, H - 22, 0], [W - 60, H - 22, 0]], mid, 1.2);
    paint([face([[W, 17, 14], [W, 17, D - 14], [W, H - 20, D - 14], [W, H - 20, 14]],
      ys => vgrad(ys, [ramp(shell, .27), ramp(shell, .14)]))], 2.5);
    line([[W, H - 23, 17], [W, H - 23, D - 17]], ramp(shell, .57), 1.2);
    line([[W, H * .42, 17], [W, H * .42, D - 17]], ramp(shell, .33), 1.05);

    // Straps run flush down the front, one band each
    for (const [xa, xb] of STRAPS) {
      paint([
        face([[xa, 0, -STRAP], [xb, 0, -STRAP], [xb, H, -STRAP], [xa, H, -STRAP]], ys => vgrad(ys, [ramp(strap, .82), ramp(strap, .5), ramp(strap, .2)])),
        face([[xb, 0, -STRAP], [xb, 0, 0], [xb, H, 0], [xb, H, -STRAP]], ramp(strap, .08)),
      ], 3.6);
      line([[xa + 3, 11, -STRAP], [xa + 3, H - 3, -STRAP]], light, 1.2);
      stud((xa + xb) / 2, 17, -STRAP);
      stud((xa + xb) / 2, H - 15, -STRAP);
    }
    for (const z of [8, D - 8]) sideStud(W, H / 2, z, 2.5);

    // Latch plate under the clasp, and the emblem shield
    paint([face([[CLASP_X - 19, H - 31, -STRAP], [CLASP_X + 19, H - 31, -STRAP], [CLASP_X + 19, H - 3, -STRAP], [CLASP_X - 19, H - 3, -STRAP]],
      ys => vgrad(ys, [ramp(strap, .7), ramp(strap, .3)]))], 3.4);
    front(CLASP_X, H - 20, -STRAP, () => {
      ctx.beginPath(); ctx.arc(0, 0, 4.3, 0, Math.PI * 2); ctx.moveTo(-2, 2); ctx.lineTo(2, 2); ctx.lineTo(3.4, 11); ctx.lineTo(-3.4, 11); ctx.closePath();
      ctx.fillStyle = edge; ctx.fill();
    });
    front(CLASP_X, 36, 0, () => {
      const k = rank >= 4 ? .94 : .78, shield = 'M0 -23 21 -15V1Q20 17 0 25Q-20 17 -21 1V-15Z';
      ctx.scale(k, k);
      const grad = ctx.createLinearGradient(0, -24, 0, 25);
      grad.addColorStop(0, light); grad.addColorStop(.5, mid); grad.addColorStop(1, metal);
      const outline = new Path2D(shield);
      ctx.fillStyle = grad; ctx.fill(outline);
      ctx.strokeStyle = edge; ctx.lineWidth = 2.8; ctx.stroke(outline);
      ctx.scale(.78, .78);
      const inner = ctx.createLinearGradient(0, -24, 0, 25);
      inner.addColorStop(0, mid); inner.addColorStop(1, metal);
      ctx.fillStyle = inner; ctx.fill(outline);
      ctx.strokeStyle = light; ctx.lineWidth = 1.4; ctx.stroke(outline);
      const mark = new Path2D(emblem);
      if (gold) { ctx.fillStyle = light; ctx.fill(mark); }
      ctx.strokeStyle = edge; ctx.lineWidth = 2.25; ctx.stroke(mark);
    });
  };

  // ---------------------------------------------------------------- lid
  const lidPt = (x, p) => proj(...turn.pt(x, p.y, p.z));
  const strip = (path, k, xa, xb, fill) => ({
    rings: [[lidPt(xa, path[k]), lidPt(xb, path[k]), lidPt(xb, path[k + 1]), lidPt(xa, path[k + 1])]],
    fill,
  });
  const shadeOf = (p, q, margin) => {
    const ny = (p.ny + q.ny) / 2, nz = (p.nz + q.nz) / 2;
    const [ry, rz] = turn.vec(ny, nz);
    return { visible: faces(ry, rz, 0, margin), t: clamp((SHADE_LIGHT[1] * ry + SHADE_LIGHT[2] * rz) / .8) };
  };

  const drawLid = () => {
    const open = th > .02;
    const list = [];
    const lining = [];
    const [rimY, rimZ] = turn.vec(-1, 0);
    const showInterior = open && faces(rimY, rimZ);
    if (showInterior) {
      list.push({ rings: [arch.inner.map(p => lidPt(T, p))], fill: ramp(hole, .22) });
      for (let k = 0; k < arch.last; k++) {
        const depth = shadeOf(arch.inner[k], arch.inner[k + 1]);
        if (!depth.visible) continue;
        const position = (k + .5) / arch.last;
        const reflected = .11 + depth.t * .16 + glow * (.09 + position * .28);
        const panel = strip(arch.inner, k, T, W - T, ramp(hole, reflected));
        lining.push(panel.rings[0]);
        list.push(panel);
      }
    }
    for (let k = 0; k < arch.last; k++) {
      const s = shadeOf(arch.outer[k], arch.outer[k + 1]);
      if (!s.visible) continue;
      const skirt = k === 0 || k === arch.last - 1;
      list.push(strip(arch.outer, k, 0, W, skirt ? ramp(strap, .5 + s.t * .3) : ramp(shell, .06 + s.t * .66)));
    }

    const endCap = arch.outer.map(p => lidPt(W, p));
    list.push({ rings: [endCap], fill: vgrad(endCap.map(p => p[1]), [ramp(shell, .35), ramp(shell, .12)]) });
    if (showInterior) {
      const edgeAt = (x, z) => lidPt(x, { y: 0, z });
      list.push({
        rings: [
          [edgeAt(0, 0), edgeAt(W, 0), edgeAt(W, D), edgeAt(0, D)],
          [edgeAt(T, T), edgeAt(W - T, T), edgeAt(W - T, D - T), edgeAt(T, D - T)],
        ],
        fill: vgrad([lidPt(0, { y: 0, z: 0 })[1], lidPt(0, { y: 0, z: D })[1]], [ramp(shell, .44), ramp(shell, .63)]),
      });
    }
    paint(list);

    if (lining.length) {
      // The light in the box reflects off the lower part of the curved lining.
      const [x, y] = lidPt(W / 2, { y: 6, z: D - T });
      const reflection = ctx.createRadialGradient(x, y, 4, x, y, 101);
      reflection.addColorStop(0, `${light}73`);
      reflection.addColorStop(.53, `${mid}47`);
      reflection.addColorStop(1, `${mid}00`);
      ctx.save();
      trace(lining);
      ctx.clip();
      ctx.globalAlpha = glow;
      ctx.fillStyle = reflection;
      ctx.fillRect(x - 101, y - 101, 202, 202);
      ctx.restore();
    } else if (!showInterior) {
      // Keep a single bevel line on the outside of the end cap.
      ctx.beginPath();
      arch.outer.slice(1, -1).forEach((p, i) => {
        const pt = lidPt(W, { z: p.z - p.nz * 4, y: p.y - p.ny * 4 });
        if (i === 0) ctx.moveTo(...pt); else ctx.lineTo(...pt);
      });
      ctx.strokeStyle = ramp(shell, .60);
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }

    // Straps over the lid, the same width and flush with the straps on the body
    for (const [xa, xb] of STRAPS) {
      const off = arch.outer.map(p => ({ z: p.z + p.nz * STRAP, y: p.y + p.ny * STRAP, ny: p.ny, nz: p.nz }));
      const parts = [];
      for (let k = 0; k < arch.last; k++) {
        const s = shadeOf(arch.outer[k], arch.outer[k + 1], .12);
        if (s.visible) parts.push(strip(off, k, xa, xb, ramp(strap, .12 + s.t * .88)));
      }
      for (let k = 0; k < arch.last; k++) {
        if (!shadeOf(arch.outer[k], arch.outer[k + 1], .12).visible) continue;
        parts.push({ rings: [[lidPt(xb, off[k]), lidPt(xb, off[k + 1]), lidPt(xb, arch.outer[k + 1]), lidPt(xb, arch.outer[k])]], fill: ramp(strap, .06) });
      }
      paint(parts, 3.2);
      const cx = (xa + xb) / 2;
      // Rivets sit on the strap at the same height as the body ones
      for (const k of [4, 20]) {
        const f = lidFrame(k, STRAP);
        if (!f.visible) continue;
        onPlane(f.origin, [1, 0], f.va, () => {
          ctx.beginPath(); ctx.arc(cx - CLASP_X, 0, 2.9, 0, Math.PI * 2);
          ctx.fillStyle = light; ctx.fill();
          ctx.strokeStyle = dark; ctx.lineWidth = 1.3; ctx.stroke();
        });
      }
    }

    // Clasp tongue: crosses the seam from the lid down onto the latch plate
    drawClasp();
  };

  // The clasp tongue hangs from the lid: it flips out first, then keeps hanging while the lid swings up
  // and folds behind the lid once it stands upright.
  const drawClasp = () => {
    const hang = clamp((th - .2) / .5);
    const fold = clamp((th - 1) / .4);
    if (fold >= 1) return;
    const swing = latch * .75 * (1 - hang) - th * hang;
    const c = Math.cos(swing), s = Math.sin(swing);
    const zBase = -STRAP - 1.6, pivot = 20, scale = 1 - fold;
    const map = (u, v) => {
      const dy = (v - pivot) * scale;
      return proj(...turn.pt(CLASP_X + u * scale, pivot + dy * c, zBase + dy * s));
    };
    const shape = [[-15, 20], [15, 20], [18, -6], [11, -22], [-11, -22], [-18, -6]];
    const ring = shape.map(([u, v]) => map(u, v));
    const grad = ctx.createLinearGradient(0, Math.min(...ring.map(p => p[1])), 0, Math.max(...ring.map(p => p[1])) + .01);
    grad.addColorStop(0, ramp(strap, .95)); grad.addColorStop(1, ramp(strap, .35));
    trace([ring]);
    ctx.fillStyle = grad; ctx.fill();
    ctx.strokeStyle = edge; ctx.lineWidth = 3; ctx.stroke();
    trace([[[-10, 14], [10, 14], [12, -4], [6, -15], [-6, -15], [-12, -4]].map(([u, v]) => map(u, v))]);
    ctx.strokeStyle = ramp(strap, .1); ctx.lineWidth = 1.3; ctx.stroke();
    const [kx, ky] = map(0, -2);
    ctx.beginPath();
    ctx.ellipse(kx, ky, 3.5 * scale, 3.5 * scale, 0, 0, Math.PI * 2);
    ctx.moveTo(...map(-1.6, -4)); ctx.lineTo(...map(1.6, -4)); ctx.lineTo(...map(2.8, -12)); ctx.lineTo(...map(-2.8, -12));
    ctx.closePath();
    ctx.fillStyle = edge; ctx.fill();
  };

  if (th >= Math.PI / 2) { drawLid(); drawBody(); }
  else { drawBody(); drawLid(); }
}
