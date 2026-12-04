export interface Point { x: number; z: number }
export interface Rectangle { minX: number; maxX: number; minZ: number; maxZ: number }
export type PathSegment = [number, number, number, number];
export interface RegionLayout {
  bounds: Rectangle;
  spawn: Point;
  challenges: (Point & { id: string })[];
  portal: Point;
  paths: PathSegment[];
  water: Rectangle[];
  bridges: Rectangle[];
  cottage: Point;
}

export function containsPoint(rectangle: Rectangle, x: number, z: number, padding = 0): boolean {
  return x >= rectangle.minX - padding && x <= rectangle.maxX + padding &&
    z >= rectangle.minZ - padding && z <= rectangle.maxZ + padding;
}

export function distanceToPath(x: number, z: number, segment: PathSegment): number {
  const dx = segment[2] - segment[0];
  const dz = segment[3] - segment[1];
  const t = Math.max(0, Math.min(1, ((x - segment[0]) * dx + (z - segment[1]) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - segment[0] - t * dx, z - segment[1] - t * dz);
}

/** Water collision includes the avatar footprint, even while jumping. */
export function isTerrainWalkable(layout: RegionLayout, x: number, z: number): boolean {
  if (!containsPoint(layout.bounds, x, z, -0.65)) return false;
  for (const water of layout.water) {
    if (!containsPoint(water, x, z, 0.35)) continue;
    let bridged = false;
    for (const bridge of layout.bridges) {
      if (containsPoint(bridge, x, z, -0.35)) { bridged = true; break; }
    }
    if (!bridged) return false;
  }
  return true;
}

function layout(
  width: number, depth: number, trail: [number, number][], targets: [number, number][],
  water: Rectangle[], cottage: Point, branches: [number, number][][] = [],
): RegionLayout {
  const paths: PathSegment[] = [];
  for (const points of [trail, ...branches]) {
    for (let i = 1; i < points.length; i++) paths.push([...points[i - 1], ...points[i]]);
  }
  const bridges: Rectangle[] = [];
  for (const [ax, az, bx, bz] of paths) {
    for (const river of water) {
      if (az === bz && az >= river.minZ && az <= river.maxZ && Math.max(ax, bx) >= river.minX && Math.min(ax, bx) <= river.maxX) {
        bridges.push({ minX: river.minX - 0.9, maxX: river.maxX + 0.9, minZ: az - 1.7, maxZ: az + 1.7 });
      } else if (ax === bx && ax >= river.minX && ax <= river.maxX && Math.max(az, bz) >= river.minZ && Math.min(az, bz) <= river.maxZ) {
        bridges.push({ minX: ax - 1.7, maxX: ax + 1.7, minZ: river.minZ - 0.9, maxZ: river.maxZ + 0.9 });
      }
    }
  }
  const last = trail[trail.length - 1];
  return {
    bounds: { minX: -width / 2, maxX: width / 2, minZ: -depth / 2, maxZ: depth / 2 },
    spawn: { x: trail[0][0], z: trail[0][1] },
    challenges: targets.map(([x, z], i) => ({ id: `crystal-${i}`, x, z })),
    portal: { x: last[0], z: last[1] }, paths, water, bridges, cottage,
  };
}

const LAYOUTS: RegionLayout[] = [
  // Meadow: a winding trail crosses the central brook twice.
  layout(64, 64,
    [[-25, 25], [-25, 15], [-25, -14], [-9, -14], [-9, -25], [20, -25], [20, -5], [8, -5], [8, 19], [25, 19], [25, 26]],
    [[-25, 15], [-25, -14], [-9, -14], [20, -25], [20, -5], [8, 19]],
    [{ minX: -3, maxX: 1, minZ: -32, maxZ: 32 }], { x: -12, z: 12 }),
  // Birch woods: branching paths around an elbow-shaped river.
  layout(72, 64,
    [[-28, 24], [-18, 24], [-18, 5], [-18, -20], [0, -20], [25, -20], [25, 8], [25, 25]],
    [[-18, 24], [-18, 5], [-28, -20], [0, -20], [25, -20], [25, 8]],
    [{ minX: -36, maxX: 14, minZ: -5, maxZ: -1 }, { minX: 10, maxX: 14, minZ: -1, maxZ: 32 }],
    { x: -29, z: 10 }, [[[-18, -20], [-28, -20]], [[-18, 5], [0, 5], [0, -20]]]),
  // Mountain pass: three long valleys, with a southern loop.
  layout(68, 76,
    [[-27, 30], [-27, 18], [-27, -25], [0, -25], [0, 4], [25, 4], [25, -29], [25, 29]],
    [[-27, 18], [-27, -25], [0, -25], [0, 4], [25, 4], [25, -29]],
    [{ minX: -14, maxX: -10, minZ: -38, maxZ: 38 }, { minX: 12, maxX: 16, minZ: -38, maxZ: 12 }],
    { x: -4, z: 17 }, [[[0, 4], [0, 27], [25, 27]]]),
  // Desert: a wide oasis enclosed by a perimeter caravan route.
  layout(80, 64,
    [[-32, 24], [-22, 24], [-22, 0], [-32, 0], [-32, -24], [0, -24], [29, -24], [29, 0], [29, 23], [7, 23], [7, 12]],
    [[-22, 24], [-32, 0], [-32, -24], [0, -24], [29, -24], [29, 23]],
    [{ minX: -13, maxX: 16, minZ: -13, maxZ: 5 }, { minX: 5, maxX: 9, minZ: 5, maxZ: 32 }],
    { x: -7, z: 18 }, [[[29, 0], [16, 0]]]),
  // Magic forest: a cross-shaped stream divides four connected groves.
  layout(72, 72,
    [[-28, 28], [-18, 28], [-18, 14], [18, 14], [28, 14], [28, -20], [10, -20], [-18, -20], [-28, -20], [-28, -29]],
    [[-18, 28], [-18, 14], [18, 14], [28, -20], [10, -20], [-18, -20]],
    [{ minX: -5, maxX: -1, minZ: -36, maxZ: 36 }, { minX: -36, maxX: 36, minZ: -5, maxZ: -1 }],
    { x: 13, z: 25 }, [[[-18, 14], [-18, -20]], [[10, -20], [10, 14]]]),
  // Tundra: a staircase across three alternating glacial channels.
  layout(64, 84,
    [[-25, 34], [-13, 34], [-13, 20], [23, 20], [23, 3], [-23, 3], [-23, -15], [12, -15], [12, -33], [25, -33]],
    [[-13, 34], [23, 20], [23, 3], [-23, 3], [-23, -15], [12, -33]],
    [{ minX: -32, maxX: 12, minZ: 25, maxZ: 29 }, { minX: -9, maxX: 32, minZ: 9, maxZ: 13 }, { minX: -32, maxX: 3, minZ: -9, maxZ: -5 }],
    { x: 1, z: -25 }),
  // Mushroom marsh: separate pools and a central causeway with side spurs.
  layout(84, 68,
    [[-34, 26], [-23, 26], [-23, 12], [-6, 12], [-6, -8], [-29, -8], [-29, -25], [14, -25], [14, -8], [32, -8], [32, 19], [17, 19], [17, 27]],
    [[-23, 26], [-6, 12], [-29, -8], [-29, -25], [14, -25], [32, 19]],
    [{ minX: -19, maxX: -10, minZ: 4, maxZ: 21 }, { minX: -19, maxX: 4, minZ: -19, maxZ: -13 }, { minX: 9, maxX: 25, minZ: 1, maxZ: 11 }],
    { x: -34, z: 9 }, [[[-6, 12], [4, 12], [4, -25]]]),
  // Sky garden: a ring canal surrounds a central courtyard and radial paths.
  layout(80, 80,
    [[-32, 31], [-20, 31], [-20, 0], [0, 0], [0, -27], [27, -27], [27, 0], [27, 27], [0, 27], [0, 9]],
    [[-20, 31], [-20, 0], [0, -27], [27, -27], [27, 0], [27, 27]],
    [{ minX: -13, maxX: 13, minZ: -17, maxZ: -13 }, { minX: -13, maxX: 13, minZ: 13, maxZ: 17 }, { minX: -17, maxX: -13, minZ: -17, maxZ: 17 }, { minX: 13, maxX: 17, minZ: -17, maxZ: 17 }],
    { x: -30, z: -27 }, [[[0, 0], [27, 0]], [[-20, 0], [-20, -27], [0, -27]]]),
  // Coral coast: a tidal channel and eastern lagoon, linked by a beach loop.
  layout(84, 76,
    [[-34, 28], [-22, 28], [-22, 12], [14, 12], [14, -24], [-24, -24], [-24, -12], [-34, -12], [-34, -30], [23, -30], [23, -18]],
    [[-22, 28], [-22, 12], [14, 12], [14, -24], [-24, -24], [34, 28]],
    [{ minX: -42, maxX: 29, minZ: -6, maxZ: 0 }, { minX: 29, maxX: 42, minZ: -38, maxZ: 8 }],
    { x: 0, z: 24 }, [[[14, 12], [34, 12], [34, 28]]]),
  // Jungle: two tributaries frame a temple clearing with a northern bypass.
  layout(80, 88,
    [[-31, 35], [-19, 35], [-19, 17], [-31, 17], [-31, -30], [-7, -30], [-7, -12], [17, -12], [17, 15], [30, 15], [30, 34]],
    [[-19, 35], [-31, 17], [-31, -30], [-7, -12], [17, -12], [30, 15]],
    [{ minX: -15, maxX: -10, minZ: -20, maxZ: 44 }, { minX: 4, maxX: 9, minZ: -44, maxZ: 23 }],
    { x: -1, z: 8 }, [[[-7, -30], [30, -30], [30, 15]]]),
  // Volcano: three lava fingers are crossed by broad basalt bridges.
  layout(88, 80,
    [[-35, 34], [-23, 34], [-23, 19], [27, 19], [27, 2], [-27, 2], [-27, -17], [20, -17], [20, -31], [35, -31]],
    [[-23, 34], [27, 19], [27, 2], [-27, 2], [-27, -17], [20, -31]],
    [{ minX: -44, maxX: 13, minZ: 24, maxZ: 28 }, { minX: -12, maxX: 44, minZ: 9, maxZ: 14 }, { minX: -44, maxX: 8, minZ: -10, maxZ: -5 }],
    { x: -8, z: -28 }, [[[20, -17], [35, -17], [35, 19], [27, 19]]]),
  // Robot city: offset cooling canals between connected city avenues.
  layout(88, 88,
    [[-35, 35], [-23, 35], [-23, 16], [0, 16], [0, -18], [-28, -18], [-28, -33], [29, -33], [29, -8], [29, 21], [13, 21], [13, 35]],
    [[-23, 35], [-23, 16], [0, -18], [-28, -33], [29, -33], [29, 21]],
    [{ minX: -16, maxX: -11, minZ: -44, maxZ: 7 }, { minX: 10, maxX: 15, minZ: -22, maxZ: 10 }, { minX: -44, maxX: 44, minZ: -3, maxZ: 2 }],
    { x: -7, z: 29 }, [[[-23, 16], [-23, -18]], [[0, 16], [29, 16]]]),
  // Moon: sealed blue ice basins and a long research-base circuit.
  layout(90, 78,
    [[-36, 30], [-24, 30], [-24, 12], [-6, 12], [-6, -12], [-31, -12], [-31, -29], [13, -29], [13, -12], [34, -12], [34, 25], [13, 25], [13, 32]],
    [[-24, 30], [-6, 12], [-31, -12], [-31, -29], [13, -29], [34, 25]],
    [{ minX: -20, maxX: -12, minZ: 3, maxZ: 21 }, { minX: -18, maxX: 3, minZ: -23, maxZ: -17 }, { minX: 18, maxX: 27, minZ: -4, maxZ: 14 }],
    { x: 3, z: 1 }, [[[-6, 12], [7, 12], [7, -29]], [[13, 25], [13, 6], [34, 6]]]),
  // Rainbow castle: two moats and a garden canal, with a central crossroads.
  layout(88, 84,
    [[-35, 33], [-23, 33], [-23, 7], [0, 7], [0, -29], [30, -29], [30, -9], [30, 27], [8, 27], [8, 35]],
    [[-23, 33], [-23, 7], [0, -29], [30, -29], [30, -9], [30, 27]],
    [{ minX: -16, maxX: 16, minZ: -19, maxZ: -14 }, { minX: -16, maxX: 16, minZ: 16, maxZ: 21 }, { minX: -16, maxX: -11, minZ: -14, maxZ: 16 }, { minX: 11, maxX: 16, minZ: -14, maxZ: 16 }, { minX: -44, maxX: -23, minZ: -9, maxZ: -4 }],
    { x: -5, z: -5 }, [[[-23, 7], [-23, -29], [0, -29]], [[0, 7], [30, 7]]]),
];

export function getRegionLayout(index: number): RegionLayout {
  return LAYOUTS[Math.max(0, Math.min(LAYOUTS.length - 1, Math.floor(Number.isFinite(index) ? index : 0)))];
}
