import test from 'node:test';
import assert from 'node:assert/strict';
import { containsPoint, distanceToPath, getRegionLayout, isTerrainWalkable } from './layouts';

for (let region = 0; region < 8; region++) {
  test(`region ${region}: connected roads, clear spawn and reachable objectives`, () => {
    const layout = getRegionLayout(region);
    const { bounds, spawn, cottage } = layout;
    assert.ok(bounds.maxX - bounds.minX >= 60 && bounds.maxX - bounds.minX <= 90);
    assert.ok(bounds.maxZ - bounds.minZ >= 60 && bounds.maxZ - bounds.minZ <= 90);
    assert.deepEqual(layout.challenges.map(target => target.id), Array.from({ length: 6 }, (_, i) => `crystal-${i}`));
    const walkable = (x: number, z: number) => isTerrainWalkable(layout, x, z) &&
      !(Math.abs(x - cottage.x) < 2.35 && Math.abs(z - cottage.z) < 2.05);
    assert.ok(walkable(spawn.x, spawn.z));
    for (const target of layout.challenges) assert.ok(Math.hypot(spawn.x - target.x, spawn.z - target.z) > 4);
    for (const segment of layout.paths) {
      const [ax, az, bx, bz] = segment;
      assert.ok((ax === bx) !== (az === bz), 'roads are nonzero axis-aligned segments');
      const steps = Math.ceil(Math.hypot(bx - ax, bz - az) * 4);
      for (let step = 0; step <= steps; step++) {
        const x = ax + (bx - ax) * step / steps;
        const z = az + (bz - az) * step / steps;
        assert.ok(walkable(x, z), `road blocked at ${x}, ${z}`);
        assert.ok(walkable(x + (az === bz ? 0 : 1), z + (ax === bx ? 0 : 1)), 'road has room for navigation grid');
        assert.ok(walkable(x - (az === bz ? 0 : 1), z - (ax === bx ? 0 : 1)), 'road has room on both sides');
      }
    }
    const width = bounds.maxX - bounds.minX + 1;
    const depth = bounds.maxZ - bounds.minZ + 1;
    const cell = (x: number, z: number) => (z - bounds.minZ) * width + x - bounds.minX;
    const visited = new Uint8Array(width * depth);
    const queue: number[] = [cell(spawn.x, spawn.z)];
    visited[queue[0]] = 1;
    for (let head = 0; head < queue.length; head++) {
      const current = queue[head];
      const x = current % width + bounds.minX;
      const z = Math.floor(current / width) + bounds.minZ;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const nz = z + dz;
        if (!containsPoint(bounds, nx, nz) || !walkable(nx, nz)) continue;
        const next = cell(nx, nz);
        if (!visited[next]) { visited[next] = 1; queue.push(next); }
      }
    }
    for (const target of [...layout.challenges, layout.portal]) {
      assert.equal(visited[cell(target.x, target.z)], 1, `unreachable target at ${target.x}, ${target.z}`);
      assert.ok(layout.paths.some(segment => distanceToPath(target.x, target.z, segment) === 0));
    }
    let blockedWater = 0;
    for (let x = bounds.minX + 1; x < bounds.maxX; x++) {
      for (let z = bounds.minZ + 1; z < bounds.maxZ; z++) {
        if (!layout.water.some(water => containsPoint(water, x, z))) continue;
        if (!layout.bridges.some(bridge => containsPoint(bridge, x, z))) {
          assert.equal(isTerrainWalkable(layout, x, z), false, 'unbridged water must block movement');
          blockedWater++;
        }
      }
    }
    assert.ok(blockedWater > 20, 'rivers remain physical barriers, not just decoration');
  });
}

test('all eight regions have independently arranged routes and rivers', () => {
  const layouts = Array.from({ length: 8 }, (_, index) => getRegionLayout(index));
  assert.equal(new Set(layouts.map(layout => JSON.stringify(layout.paths))).size, 8);
  assert.equal(new Set(layouts.map(layout => JSON.stringify(layout.water))).size, 8);
  assert.equal(new Set(layouts.map(layout => JSON.stringify(layout.challenges))).size, 8);
});
