import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorldProjection, invertWarRoomBase, projectWarRoomBase } from './worldWarRoomProjection';

test('worldWarRoomProjection aligns major world landmarks within 3px on 1376x768 and inverts cleanly', () => {
  const landmarks: Array<[string, number, number, number, number]> = [
    ['Port Said', 32.3, 31.26, 785, 301],
    ['Gibraltar', -5.6, 36.0, 647, 278],
    ['Hormuz', 56.3, 26.6, 872, 321],
    ['Cape Comorin', 77.55, 8.08, 948, 403],
    ['Florida Tip', -80.3, 25.2, 372, 326],
    ['Point Barrow', -156.5, 71.3, 99, 102],
    ['Sao Roque', -35.2, -5.5, 538, 456],
    ['Tokyo', 139.8, 35.6, 1179, 268],
    ['Cape Byron', 153.6, -28.6, 1231, 541]
  ];

  for (const [name, lon, lat, expectedX, expectedY] of landmarks) {
    const [px, py] = projectWarRoomBase(lon, lat);
    const err = Math.hypot(px - expectedX, py - expectedY);
    assert.ok(err < 3, `${name} projection error ${err.toFixed(2)}px should be < 3px`);
    const [invLon, invLat] = invertWarRoomBase(px, py);
    assert.ok(Math.hypot(invLon - lon, invLat - lat) < 0.02, `${name} inverse should round-trip accurately`);
  }

  const proj1920 = createWorldProjection(1920, 1080);
  const cairoPx = proj1920([31.2, 30.0])!;
  const cairoInv = proj1920.invert!(cairoPx)!;
  assert.ok(Math.hypot(cairoInv[0] - 31.2, cairoInv[1] - 30.0) < 0.02);
});
