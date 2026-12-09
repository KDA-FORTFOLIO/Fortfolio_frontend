// 마을 땅 규칙: 섹터마다 네모 구역 하나, 같은 섹터 종목은 그 안의 건물 수. village.js 가 쓴다.
const TILE={energy:0,materials:1,industrial:2,mobility:3,it:4,finance:5,consumer:6,health:7,media:8};
const hasTile=s=>Object.prototype.hasOwnProperty.call(TILE,s);

const GRID = 8;          // 섬은 8×8 블록
const CELL = 2.6;        // 블록 한 변
const ROAD = 1.0;        // 도로 폭
const PAD = 0.67;        // 블록 경계 → 업종색 바닥
const MAX_ASPECT = 1.8;  // 보이는 구역의 가로세로 비 상한
const MIN_SIDE = 2;      // 구역의 최소 한 변(블록)
const MIN_CELLS = 4;     // 가장 작은 구역 = 2×2 블록(6.25%)
const MAX_PER_ZONE = 6;
const MIN_FOOT = 2.2;    // 건물 바닥 한 변의 하한
const PLAZA_COST = .05;  // 광장 한 블록의 벌점
const UNIT = [1, 1.28, 1.62];
const CAP = [4.2, 6.4, 10.4];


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

// 비중 내림차순의 연속 구간을 직선 도로로 나눈다. 구역은 모두 네모, 빈 구간(i==j)은 광장.
function solve(goal) {
    const memo = new Map();
    function best(i, j, w, h) {
        const key = (((i * 16 + j) * 16 + w) * 16) + h;
        const hit = memo.get(key);
        if (hit !== undefined) return hit;
        if (i === j) return Math.min(w, h) < MIN_SIDE ? null : {cost: w * h * .02, type: 'plaza'};
        let out = null;
        const take = c => { if (!out || c.cost < out.cost - 1e-9) out = c; };
        for (const axis of ['x', 'z']) { // 광장으로 한 줄 이상 떼어 내기
            const long = axis === 'x' ? w : h;
            for (let a = MIN_SIDE; a < long; a++) {
                const p = best(i, j, axis === 'x' ? a : w, axis === 'z' ? a : h);
                const q = best(j, j, axis === 'x' ? w - a : w, axis === 'z' ? h - a : h);
                if (p && q) take({cost: p.cost + q.cost, type: 'split', axis, a, p, q});
            }
        }
        if (j - i === 1) {
            if (Math.min(w, h) >= MIN_SIDE && visibleAspect(w, h) <= MAX_ASPECT) take({cost: (w * h - goal[i]) ** 2 / goal[i], type: 'leaf', i, w, h});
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
        }
        memo.set(key, out);
        return out;
    }
    return best(0, goal.length, GRID, GRID);
}

function layoutZones(zones) {
    const list = [...zones].filter(z => z.weight > 0).sort((a, b) => b.weight - a.weight || a.sector.localeCompare(b.sector));
    if (!list.length) return [];
    const goal = targets(list.map(z => z.weight));
    const sum = goal.reduce((a, b) => a + b, 0);
    let tree, score = Infinity;
    // 구역 전체를 조금씩 줄여 가며 풀고, 구역끼리의 비율이 가장 맞는 안을 고른다
    for (const scale of [1, .94, .88, .82, .76]) {
        const found = solve(goal.map(g => Math.max(MIN_CELLS, g * scale)));
        if (!found) continue;
        const area = Array(list.length).fill(0);
        (function walk(n) { if (n.type === 'leaf') area[n.i] = n.w * n.h; if (n.type === 'split') { walk(n.p); walk(n.q); } })(found);
        const used = area.reduce((a, b) => a + b, 0);
        const value = area.reduce((a, n, i) => a + (n - goal[i] / sum * used) ** 2 / goal[i], 0) + (GRID * GRID - used) * PLAZA_COST;
        if (value < score) { score = value; tree = found; }
    }
    if (!tree) throw new Error('구역을 나눌 수 없음');
    const out = list.map(z => ({...z}));
    (function paint(node, x, z, w, h) {
        if (node.type === 'split') {
            const alongX = node.axis === 'x';
            paint(node.p, x, z, alongX ? node.a : w, alongX ? h : node.a);
            paint(node.q, x + (alongX ? node.a : 0), z + (alongX ? 0 : node.a), alongX ? w - node.a : w, alongX ? h : h - node.a);
        } else if (node.type === 'plaza') {
            // 긴 광장은 블록 여러 개로 끊는다
            const alongX = w >= h, long = Math.max(w, h), n = Math.max(1, Math.round(long / Math.min(w, h) / 1.5));
            for (let i = 0; i < n; i++) {
                const a = Math.round(long * i / n), b = Math.round(long * (i + 1) / n);
                const box = alongX ? {x: x + a, z, w: b - a, h} : {x, z: z + a, w, h: b - a};
                const cells = [];
                for (let p = box.x; p < box.x + box.w; p++) for (let q = box.z; q < box.z + box.h; q++) cells.push([p, q]);
                out.push({plaza: true, ...box, cells});
            }
        } else if (node.type === 'leaf') {
            const cells = [];
            for (let i = x; i < x + node.w; i++) for (let k = z; k < z + node.h; k++) cells.push([i, k]);
            Object.assign(out[node.i], {x, z, w: node.w, h: node.h, cells});
        }
    })(tree, 0, 0, GRID, GRID);
    return out;
}


// 구역을 d 만큼 안으로 들인 월드 좌표 네모 [x0, z0, x1, z1]
const bounds = (zone, d) => [toWorld(zone.x) + d, toWorld(zone.z) + d, toWorld(zone.x + zone.w) - d, toWorld(zone.z + zone.h) - d];

// ── 건물 자리 ───────────────────────────────────────
const gap = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.z - b.z)) - (a.s + b.s) / 2;
const fits = ([x0, z0, x1, z1], x, z, s) => x - s / 2 >= x0 - 1e-6 && z - s / 2 >= z0 - 1e-6 && x + s / 2 <= x1 + 1e-6 && z + s / 2 <= z1 + 1e-6;

function pack(area, sizes, space) {
    const done = [];
    for (const s of sizes) {
        let best = null;
        for (let x = area[0] + s / 2; x <= area[2] - s / 2 + 1e-6; x += .2) {
            for (let z = area[1] + s / 2; z <= area[3] - s / 2 + 1e-6; z += .2) {
                const c = {x, z, s};
                if (done.some(d => gap(c, d) < space)) continue;
                const score = x + z + .15 * Math.abs(x - z);
                if (!best || score < best.score) best = {...c, score};
            }
        }
        if (!best) return null;
        done.push(best);
    }
    return done;
}

function relax(area, spots, space) {
    const edge = c => Math.min(c.x - c.s / 2 - area[0], c.z - c.s / 2 - area[1], area[2] - c.x - c.s / 2, area[3] - c.z - c.s / 2);
    const cost = (c, me) => spots.reduce((sum, o, i) => (i === me ? sum : sum + 3 * Math.exp(-1.5 * Math.max(0, gap(c, o)))),
        3 * Math.exp(-(spots.length === 1 ? .35 : 2.2) * Math.max(0, edge(c))));
    const steps = [[.15, 0], [-.15, 0], [0, .15], [0, -.15], [.15, .15], [-.15, -.15], [.15, -.15], [-.15, .15]];
    for (let round = 0; round < 70; round++) {
        spots.forEach((c, i) => {
            let best = cost(c, i), move = null;
            for (const [dx, dz] of steps) {
                const n = {...c, x: c.x + dx, z: c.z + dz};
                if (!fits(area, n.x, n.z, n.s) || spots.some((o, k) => k !== i && gap(n, o) < space)) continue;
                const v = cost(n, i);
                if (v < best - 1e-4) { best = v; move = n; }
            }
            if (move) Object.assign(c, {x: move.x, z: move.z});
        });
    }
}

function combine(rest) {
    const weight = rest.reduce((a, s) => a + s.weight, 0);
    const count = rest.reduce((a, s) => a + s.count, 0);
    return {
        name: `외 ${count}종목`, sector: rest[0].sector, weight, count, merged: true,
        change: rest.some(s => s.change != null) ? rest.reduce((a, s) => a + s.weight * (s.change || 0), 0) / weight : null,
        members: rest.flatMap(s => s.members ?? [s.name]),
    };
}

// 큰 것은 뒤, 작은 것은 앞. 6채를 넘거나 너무 작아지면 그 구역의 작은 종목부터 합친다.
function placeZone(zone, stocks) {
    const area = bounds(zone, PAD + .08);
    let list = stocks.map(s => ({...s, count: 1})).sort((a, b) => b.weight - a.weight);
    const mergeTail = n => { list = [...list.slice(0, n - 1), combine(list.slice(n - 1))]; };
    if (list.length > MAX_PER_ZONE) mergeTail(MAX_PER_ZONE);
    for (;;) {
        const classes = list.map(s => (s.merged ? 0 : sizeClass(s.weight)));
        const space = .24;
        const sizesAt = k => classes.map(c => Math.min(CAP[c], k * UNIT[c]));
        let lo = 0, hi = 11, found = null;
        for (let n = 0; n < 11; n++) {
            const k = (lo + hi) / 2;
            const spots = pack(area, sizesAt(k), space);
            if (spots) { lo = k; found = spots; } else hi = k;
        }
        if (found && (Math.min(...found.map(s => s.s)) >= MIN_FOOT || list.length === 1)) {
            const slim = found.map(s => ({...s, s: Math.max(Math.min(s.s, MIN_FOOT), s.s * .96)}));
            relax(area, slim, space);
            // 건물 무리를 구역 가운데로
            for (const [k, lo, hi] of [['x', 0, 2], ['z', 1, 3]]) {
                const move = (area[lo] + area[hi] - Math.min(...slim.map(c => c[k] - c.s / 2)) - Math.max(...slim.map(c => c[k] + c.s / 2))) / 2;
                slim.forEach(c => { c[k] += move; });
            }
            return slim.map((spot, i) => ({...list[i], size: classes[i], x: spot.x, z: spot.z, s: spot.s}));
        }
        if (list.length === 1) throw new Error('건물 자리가 없음');
        mergeTail(list.length - 1);
    }
}

// hold: [이름, 업종, 비중, 등락률?]
const plans = new Map();
function planVillage(hold) {
    const rows = hold.filter(h => h[2] > 0).map(([name, sector, weight, change]) =>
        ({name, sector: hasTile(sector) ? sector : 'industrial', weight: Math.round(weight * 10) / 10 || .1, change: change == null ? null : Math.round(change * 10) / 10}));
    const key = JSON.stringify(rows);
    if (!plans.has(key)) {
        const bySector = new Map();
        for (const row of rows) { if (!bySector.has(row.sector)) bySector.set(row.sector, []); bySector.get(row.sector).push(row); }
        const zones = layoutZones([...bySector].map(([sector, list]) => ({sector, weight: list.reduce((a, s) => a + s.weight, 0)})));
        for (const zone of zones) zone.buildings = zone.plaza ? [] : placeZone(zone, bySector.get(zone.sector));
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

export { GRID, CELL, ROAD, PAD, TILE, hasTile, bounds, planVillage, roadNetwork };
