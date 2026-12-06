// 마을 땅 규칙: 섹터마다 구역 하나(네모 또는 ㄱ자), 빈 구역 없음, 같은 섹터 종목은 그 안의 건물 수. village.js 가 쓴다.
(() => {
const GRID = 8;          // 섬은 8×8 블록
const CELL = 2.6;        // 블록 한 변
const ROAD = 1.0;        // 도로 폭
const PAD = 0.67;        // 블록 경계 → 업종색 바닥
const MAX_ASPECT = 1.8;  // 보이는 구역의 가로세로 비 상한
const MIN_SIDE = 2;      // 구역의 최소 한 변(블록)
const MIN_CELLS = 4;     // 가장 작은 구역 = 2×2 블록(6.25%)
const MAX_PER_ZONE = 6;
const MIN_FOOT = 2.2;    // 건물 바닥 한 변의 하한
const LONG_COST = 12;    // 가로세로 비가 상한을 넘을 때의 벌점
const BEND_COST = 1.2;   // ㄱ자 구역의 벌점
const GAP = .3;           // 이웃 건물 사이
const MAX_STRETCH = 1.7;  // 건물 바닥의 가로세로 비 상한


const sizeClass = w => (w < 10 ? 0 : w <= 25 ? 1 : 2);
const visibleSide = cells => cells * CELL - ROAD;
const visibleAspect = (w, h) => visibleSide(Math.max(w, h)) / visibleSide(Math.min(w, h));
const toWorld = n => (n - GRID / 2) * CELL;

// ── 구역 ────────────────────────────────────────────
function targets(weights) {
    const total = weights.reduce((a, b) => a + b, 0);
    const floor = new Set();
    for (;;) {
        const free = weights.reduce((a, w, i) => a + (floor.has(i) ? 0 : w), 0);
        const unit = (GRID * GRID - floor.size * MIN_CELLS) / (free || total);
        const i = weights.findIndex((w, k) => !floor.has(k) && w * unit < MIN_CELLS);
        if (i < 0) return weights.map((w, k) => (floor.has(k) ? MIN_CELLS : w * unit));
        floor.add(i);
    }
}

// 비중 내림차순의 연속 구간을 나눠 섬을 빈틈없이 채운다. 직선 도로로 둘로 가르거나,
// 뒤 구간이 앞쪽 모서리 네모를 갖고 가장 큰 구역이 나머지를 ㄱ자로 두른다.
function solve(goal, counts) {
    const memo = new Map();
    function best(i, j, w, h) {
        const key = (((i * 16 + j) * 16 + w) * 16) + h;
        const hit = memo.get(key);
        if (hit !== undefined) return hit;
        let out = null;
        const take = c => { if (!out || c.cost < out.cost - 1e-9) out = c; };
        const miss = (area, k) => (area - goal[k]) ** 2 / goal[k];
        if (j - i === 1) {
            if (Math.min(w, h) >= MIN_SIDE) take({cost: miss(w * h, i) + Math.max(0, visibleAspect(w, h) - MAX_ASPECT) * LONG_COST, type: 'leaf', i, w, h});
        } else {
            for (let k = i + 1; k < j; k++) {
                for (const axis of ['x', 'z']) {
                    const long = axis === 'x' ? w : h;
                    for (let a = MIN_SIDE; a <= long - MIN_SIDE; a++) {
                        const p = best(i, k, axis === 'x' ? a : w, axis === 'z' ? a : h);
                        if (!p) continue;
                        const q = best(k, j, axis === 'x' ? w - a : w, axis === 'z' ? h - a : h);
                        if (q) take({cost: p.cost + q.cost, type: 'split', axis, a, p, q});
                    }
                }
            }
            // 종목이 하나뿐인 구역은 ㄱ자의 팔이 비어 보여서 벌점을 더 준다
            for (let a = MIN_SIDE; a <= w - MIN_SIDE; a++) {
                for (let b = MIN_SIDE; b <= h - MIN_SIDE; b++) {
                    const q = best(i + 1, j, a, b);
                    if (q) take({cost: miss(w * h - a * b, i) + q.cost + (counts[i] > 1 ? BEND_COST : BEND_COST * 3), type: 'corner', i, a, b, q});
                }
            }
        }
        memo.set(key, out);
        return out;
    }
    return best(0, goal.length, GRID, GRID);
}

function layoutZones(zones) {
    const list = [...zones].filter(z => z.weight > 0).sort((a, b) => b.weight - a.weight || a.sector.localeCompare(b.sector));
    if (!list.length) return [];
    const tree = solve(targets(list.map(z => z.weight)), list.map(z => z.count));
    if (!tree) throw new Error('구역을 나눌 수 없음');
    const out = list.map(z => ({...z}));
    const fill = (i, x, z, w, h, notch) => {
        const cells = [];
        for (let p = x; p < x + w; p++) for (let q = z; q < z + h; q++) if (!notch || p < x + w - notch.w || q < z + h - notch.h) cells.push([p, q]);
        Object.assign(out[i], {x, z, w, h, cells, notch});
    };
    (function paint(node, x, z, w, h) {
        if (node.type === 'split') {
            const alongX = node.axis === 'x';
            paint(node.p, x, z, alongX ? node.a : w, alongX ? h : node.a);
            paint(node.q, x + (alongX ? node.a : 0), z + (alongX ? 0 : node.a), alongX ? w - node.a : w, alongX ? h : h - node.a);
        } else if (node.type === 'corner') {
            fill(node.i, x, z, w, h, {w: node.a, h: node.b});
            paint(node.q, x + w - node.a, z + h - node.b, node.a, node.b);
        } else fill(node.i, x, z, w, h, null);
    })(tree, 0, 0, GRID, GRID);
    return out;
}


// 구역을 d 만큼 안으로 들인 월드 좌표 네모 [x0, z0, x1, z1]
const bounds = (zone, d) => [toWorld(zone.x) + d, toWorld(zone.z) + d, toWorld(zone.x + zone.w) - d, toWorld(zone.z + zone.h) - d];

// ── 건물 자리 ───────────────────────────────────────
// 구역을 종목 비중대로 부지로 나누고, 건물은 부지를 꽉 채운다
function lots(values, x, z, w, d) {
    const unit = w * d / values.reduce((a, b) => a + b, 0), out = [];
    const rest = [...values];
    while (rest.length) {
        const side = Math.min(w, d);
        const worst = row => { const a = row.reduce((p, c) => p + c, 0) * unit; return Math.max(...row.map(v => Math.max(side * side * v * unit / a / a, a * a / (side * side * v * unit)))); };
        let n = 1;
        while (n < rest.length && worst(rest.slice(0, n + 1)) <= worst(rest.slice(0, n))) n++;
        const row = rest.splice(0, n), thick = row.reduce((a, b) => a + b, 0) * unit / side;
        let at = 0;
        for (const v of row) {
            const long = v * unit / thick;
            out.push(w >= d ? {x, z: z + at, w: thick, d: long} : {x: x + at, z, w: long, d: thick});
            at += long;
        }
        if (w >= d) { x += thick; w -= thick; } else { z += thick; d -= thick; }
    }
    return out;
}

function combine(rest) {
    const weight = rest.reduce((a, s) => a + s.weight, 0);
    const count = rest.reduce((a, s) => a + s.count, 0);
    return {
        name: `외 ${count}종목`, sector: rest[0].sector, weight, count, merged: true,
        change: rest.some(s => s.change != null) ? rest.reduce((a, s) => a + s.weight * (s.change || 0), 0) / weight : null,
    };
}

// ㄱ자를 네모 둘로 나누는 두 가지 방법. 안쪽 이음선은 여백을 한 번만 준다
function arms(zone) {
    const inset = PAD + .12, {x, z, w, h, notch: n} = zone;
    const rect = (a, b, c, d, seam) => ({x: toWorld(a) + (seam === 'x' ? 0 : inset), z: toWorld(b) + (seam === 'z' ? 0 : inset),
        w: (c - a) * CELL - inset * (seam === 'x' ? 1 : 2), d: (d - b) * CELL - inset * (seam === 'z' ? 1 : 2)});
    return [
        [rect(x, z, x + w, z + h - n.h), rect(x, z + h - n.h, x + w - n.w, z + h, 'z')],
        [rect(x, z, x + w - n.w, z + h), rect(x + w - n.w, z, x + w, z + h - n.h, 'x')],
    ];
}

// 한 채면 가장 넓게 앉는 팔에, 여러 채면 넓은 팔부터 큰 종목을 놓고 두 팔을 비중만큼 채운다
function bentLots(zone, values) {
    const side = r => Math.min(r.w, r.d);
    if (values.length === 1) return [arms(zone).flat().reduce((m, r) => (side(r) > side(m) + 1e-6 || (side(r) > side(m) - 1e-6 && r.w * r.d > m.w * m.d) ? r : m))];
    let out, score = -1;
    for (const pair of arms(zone)) {
        const rooms = [...pair].sort((a, b) => b.w * b.d - a.w * a.d);
        const area = rooms.map(r => r.w * r.d), all = values.reduce((a, b) => a + b, 0);
        const want = area.map(a => a / (area[0] + area[1]) * all), got = [[], []];
        values.forEach((v, i) => {
            const left = k => want[k] - got[k].reduce((a, j) => a + values[j], 0);
            const empty = got.findIndex(g => !g.length);
            got[i === values.length - 1 && empty >= 0 ? empty : left(0) >= left(1) ? 0 : 1].push(i);
        });
        const found = Array(values.length);
        got.forEach((g, k) => lots(g.map(i => values[i]), rooms[k].x, rooms[k].z, rooms[k].w, rooms[k].d).forEach((l, n) => { found[g[n]] = l; }));
        const small = Math.min(...found.map(side));
        if (small > score) { score = small; out = found; }
    }
    return out;
}

// 큰 것은 뒤, 작은 것은 앞. 6채를 넘거나 부지가 너무 작아지면 작은 종목부터 합친다.
function placeZone(zone, stocks) {
    const [x0, z0, x1, z1] = bounds(zone, PAD + .12);
    let list = stocks.map(s => ({...s, count: 1})).sort((a, b) => b.weight - a.weight);
    for (;;) {
        // 비중 차이가 커도 부지가 길쭉해지지 않게 차이를 줄인다
        const top = list[0].weight;
        const values = list.map(s => Math.max(s.weight, top * .25) ** .75);
        const found = zone.notch ? bentLots(zone, values) : lots(values, x0, z0, x1 - x0, z1 - z0);
        const small = Math.min(...found.map(l => Math.min(l.w, l.d))) < MIN_FOOT + GAP;
        if (list.length <= MAX_PER_ZONE && (!small || list.length === 1)) {
            return found.map((l, i) => {
                const w = l.w - GAP, d = l.d - GAP;
                return {...list[i], size: list[i].merged ? 0 : sizeClass(list[i].weight),
                    x: l.x + l.w / 2, z: l.z + l.d / 2, w: Math.min(w, d * MAX_STRETCH), d: Math.min(d, w * MAX_STRETCH)};
            });
        }
        const n = Math.min(MAX_PER_ZONE, list.length - 1);
        list = [...list.slice(0, n - 1), combine(list.slice(n - 1))];
    }
}

// hold: [이름, 업종, 비중, 등락률?]
const plans = new Map();
function planVillage(hold) {
    const rows = hold.filter(h => h[2] > 0).map(([name, sector, weight, change]) =>
        ({name, sector: hasTile(sector) ? sector : 'etf', weight: Math.round(weight * 10) / 10 || .1, change: change == null ? null : Math.round(change * 10) / 10}));
    const key = JSON.stringify(rows);
    if (!plans.has(key)) {
        const bySector = new Map();
        for (const row of rows) { if (!bySector.has(row.sector)) bySector.set(row.sector, []); bySector.get(row.sector).push(row); }
        const zones = layoutZones([...bySector].map(([sector, list]) => ({sector, count: list.length, weight: list.reduce((a, s) => a + s.weight, 0)})));
        for (const zone of zones) zone.buildings = placeZone(zone, bySector.get(zone.sector));
        plans.set(key, zones);
        if (plans.size > 40) plans.delete(plans.keys().next().value);
    }
    return plans.get(key);
}

// 도로: 서로 다른 구역(또는 바깥)을 가르는 블록 경계선
function roadNetwork(zones) {
    const owner = new Map();
    zones.forEach((z, i) => z.cells.forEach(c => owner.set(String(c), i)));
    const at = (x, z) => owner.get(String([x, z])) ?? -1;
    const edges = [];
    for (let x = 0; x <= GRID; x++) for (let z = 0; z < GRID; z++) if (at(x - 1, z) !== at(x, z)) edges.push({axis: 'z', x, z});
    for (let z = 0; z <= GRID; z++) for (let x = 0; x < GRID; x++) if (at(x, z - 1) !== at(x, z)) edges.push({axis: 'x', x, z});
    const nodes = new Map();
    const mark = (x, z, dir) => { const k = `${x},${z}`; if (!nodes.has(k)) nodes.set(k, {x, z, dirs: []}); nodes.get(k).dirs.push(dir); };
    for (const e of edges) {
        if (e.axis === 'x') { mark(e.x, e.z, [1, 0]); mark(e.x + 1, e.z, [-1, 0]); } else { mark(e.x, e.z, [0, 1]); mark(e.x, e.z + 1, [0, -1]); }
    }
    return {edges, nodes: [...nodes.values()]};
}

globalThis.VillageLayout = {GRID, CELL, ROAD, PAD, visibleAspect, bounds, planVillage, roadNetwork};
})();
