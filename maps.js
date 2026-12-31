(() => {
  'use strict';
  window.SS3D = window.SS3D || {};

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  window.SS3D.createMapSystem = function(scene, mapGroup, gameState) {
    const TEX = window.SS3D.TEX;

  // ===== MAP COLLIDERS, RAMPS, WAYPOINTS & STRICT LINE-OF-SIGHT OCCLUSION =====
  let colliders = [];
  let occlusionMeshes = [];
  let ramps = [];
  let waypoints = [];
  let redSpawns = [];
  let blueSpawns = [];

  function clearGroup(grp) {
    while (grp.children.length) grp.remove(grp.children[0]);
  }
  function addBox(x, y, z, w, h, d, mat, isSolid = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    mapGroup.add(m);
    if (isSolid) {
      colliders.push({ minX: x - w / 2, maxX: x + w / 2, minY: y - h / 2, maxY: y + h / 2, minZ: z - d / 2, maxZ: z + d / 2 });
      occlusionMeshes.push(m);
    }
    return m;
  }
  function addRamp(x, z, w, l, y0, y1, dirAxis, mat) {
    const h = Math.abs(y1 - y0);
    const len = Math.sqrt(l * l + h * h);
    const m = new THREE.Mesh(new THREE.BoxGeometry(dirAxis === 'z' ? w : len, 0.35, dirAxis === 'z' ? len : w), mat);
    m.position.set(x, (y0 + y1) / 2 - 0.15, z);
    const ang = Math.atan2(y1 - y0, l);
    if (dirAxis === 'z') m.rotation.x = -ang;
    else m.rotation.z = ang;
    mapGroup.add(m);
    occlusionMeshes.push(m);
    ramps.push({ x, z, w, l, y0, y1, dirAxis });
  }

  // Analytical Ray-AABB slab intersection + Raycaster check against ramps/sloped meshes
  const _losRay = new THREE.Raycaster();
  const _losDir = new THREE.Vector3();

  function rayIntersectsAABB(ox, oy, oz, dx, dy, dz, maxDist, b) {
    let tmin = 0;
    let tmax = maxDist;
    if (Math.abs(dx) < 1e-8) {
      if (ox < b.minX || ox > b.maxX) return false;
    } else {
      const inv = 1 / dx;
      let t1 = (b.minX - ox) * inv, t2 = (b.maxX - ox) * inv;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      if (t1 > tmin) tmin = t1;
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return false;
    }
    if (Math.abs(dy) < 1e-8) {
      if (oy < b.minY || oy > b.maxY) return false;
    } else {
      const inv = 1 / dy;
      let t1 = (b.minY - oy) * inv, t2 = (b.maxY - oy) * inv;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      if (t1 > tmin) tmin = t1;
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return false;
    }
    if (Math.abs(dz) < 1e-8) {
      if (oz < b.minZ || oz > b.maxZ) return false;
    } else {
      const inv = 1 / dz;
      let t1 = (b.minZ - oz) * inv, t2 = (b.maxZ - oz) * inv;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      if (t1 > tmin) tmin = t1;
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return false;
    }
    return tmin >= 0.05 && tmin < maxDist;
  }

  function hasLineOfSight(from, to) {
    _losDir.subVectors(to, from);
    const dist = _losDir.length();
    if (dist < 0.2) return true;
    _losDir.multiplyScalar(1 / dist);
    const maxDist = Math.max(0.05, dist - 0.15);

    for (let i = 0; i < colliders.length; i++) {
      if (rayIntersectsAABB(from.x, from.y, from.z, _losDir.x, _losDir.y, _losDir.z, maxDist, colliders[i])) {
        return false;
      }
    }
    if (occlusionMeshes.length > 0) {
      _losRay.set(from, _losDir);
      _losRay.near = 0.05;
      _losRay.far = maxDist;
      const hits = _losRay.intersectObjects(occlusionMeshes, false);
      if (hits.length > 0 && hits[0].distance < maxDist) return false;
    }
    return true;
  }

  function buildMap(mapId) {
    clearGroup(mapGroup);
    colliders = [];
    occlusionMeshes = [];
    ramps = [];
    waypoints = [];

    const floorMat = new THREE.MeshStandardMaterial({ map: TEX.concrete, roughness: 0.9 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.88 });
    const redCont = new THREE.MeshStandardMaterial({ map: TEX.containerRed, roughness: 0.65 });
    const blueCont = new THREE.MeshStandardMaterial({ map: TEX.containerBlue, roughness: 0.65 });
    const brickMat = new THREE.MeshStandardMaterial({ map: TEX.brick, roughness: 0.88 });
    const woodMat = new THREE.MeshStandardMaterial({ map: TEX.wood, roughness: 0.85 });
    const hazMat = new THREE.MeshStandardMaterial({ map: TEX.hazard, roughness: 0.6 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5, roughness: 0.6 });

    if (mapId === 'warehouse') {
      gameState.mapW = 72; gameState.mapL = 96;
      scene.background = new THREE.Color(0x8aa4bc); scene.fog.color.setHex(0x8aa4bc);
      addBox(0, -0.5, 0, 72, 1, 96, floorMat, false);
      addBox(0, 6, -48.5, 72, 12, 1, wallMat);
      addBox(0, 6, 48.5, 72, 12, 1, wallMat);
      addBox(-36.5, 6, 0, 1, 12, 96, wallMat);
      addBox(36.5, 6, 0, 1, 12, 96, wallMat);

      addBox(-10, 2.2, -14, 6, 4.4, 15, redCont);
      addBox(10, 2.2, 14, 6, 4.4, 15, blueCont);
      addBox(12, 2.2, -16, 6, 4.4, 14, blueCont);
      addBox(-12, 2.2, 16, 6, 4.4, 14, redCont);
      addBox(0, 2.2, 0, 12, 4.4, 6, redCont);
      addBox(-2, 1.1, -28, 3, 2.2, 3, woodMat);
      addBox(4, 1.1, 28, 3, 2.2, 3, woodMat);
      addBox(24, 1.5, 0, 5, 3, 10, woodMat);
      addBox(-28, 3.3, 0, 8, 0.4, 34, metalMat);
      addRamp(-28, 22, 6, 10, 0, 3.5, 'z', metalMat);
      addRamp(-28, -22, 6, 10, 3.5, 0, 'z', metalMat);

      redSpawns = [new THREE.Vector3(-12, 1.75, 40), new THREE.Vector3(0, 1.75, 41), new THREE.Vector3(12, 1.75, 40), new THREE.Vector3(22, 1.75, 38)];
      blueSpawns = [new THREE.Vector3(-12, 1.75, -40), new THREE.Vector3(0, 1.75, -41), new THREE.Vector3(12, 1.75, -40), new THREE.Vector3(-22, 1.75, -38)];
      waypoints = [
        new THREE.Vector3(0, 0, 32), new THREE.Vector3(0, 0, -32), new THREE.Vector3(-20, 0, 28), new THREE.Vector3(20, 0, 28),
        new THREE.Vector3(-20, 0, -28), new THREE.Vector3(20, 0, -28), new THREE.Vector3(0, 0, 12), new THREE.Vector3(0, 0, -12),
        new THREE.Vector3(-28, 3.5, 0), new THREE.Vector3(24, 0, 14), new THREE.Vector3(24, 0, -14)
      ];
    } else if (mapId === 'alley') {
      gameState.mapW = 76; gameState.mapL = 100;
      scene.background = new THREE.Color(0x9cb4c9); scene.fog.color.setHex(0x9cb4c9);
      addBox(0, -0.5, 0, 76, 1, 100, floorMat, false);
      addBox(0, 7, -50.5, 76, 14, 1, brickMat);
      addBox(0, 7, 50.5, 76, 14, 1, brickMat);
      addBox(-38.5, 7, 0, 1, 14, 100, brickMat);
      addBox(38.5, 7, 0, 1, 14, 100, brickMat);

      addBox(-16, 4.5, 0, 14, 9, 26, brickMat);
      addBox(18, 4.5, -12, 14, 9, 18, brickMat);
      addBox(18, 4.5, 16, 14, 9, 16, brickMat);
      addBox(0, 1.5, -26, 8, 3, 4, woodMat);
      addBox(0, 1.5, 26, 8, 3, 4, woodMat);
      addBox(2, 1.2, 0, 4, 2.4, 4, woodMat);

      redSpawns = [new THREE.Vector3(-14, 1.75, 42), new THREE.Vector3(0, 1.75, 43), new THREE.Vector3(14, 1.75, 42), new THREE.Vector3(26, 1.75, 40)];
      blueSpawns = [new THREE.Vector3(-14, 1.75, -42), new THREE.Vector3(0, 1.75, -43), new THREE.Vector3(14, 1.75, -42), new THREE.Vector3(-26, 1.75, -40)];
      waypoints = [
        new THREE.Vector3(0, 0, 34), new THREE.Vector3(0, 0, -34), new THREE.Vector3(-30, 0, 0), new THREE.Vector3(31, 0, 0),
        new THREE.Vector3(0, 0, 14), new THREE.Vector3(0, 0, -14), new THREE.Vector3(-26, 0, 26), new THREE.Vector3(26, 0, -26)
      ];
    } else if (mapId === 'sniper') {
      gameState.mapW = 66; gameState.mapL = 124;
      scene.background = new THREE.Color(0x7ca2c4); scene.fog.color.setHex(0x7ca2c4);
      addBox(0, -0.5, 0, 66, 1, 124, floorMat, false);
      addBox(0, 8, -62.5, 66, 16, 1, wallMat);
      addBox(0, 8, 62.5, 66, 16, 1, wallMat);
      addBox(-33.5, 8, 0, 1, 16, 124, wallMat);
      addBox(33.5, 8, 0, 1, 16, 124, wallMat);

      addBox(0, 1.4, 0, 66, 2.8, 3, hazMat);
      addBox(0, 3.8, 44, 34, 0.5, 14, wallMat);
      addRamp(-22, 44, 8, 12, 0, 4.0, 'x', metalMat);
      addBox(0, 4.8, 37.5, 10, 1.5, 1.2, woodMat);
      addBox(-12, 4.8, 37.5, 6, 1.5, 1.2, woodMat);
      addBox(12, 4.8, 37.5, 6, 1.5, 1.2, woodMat);

      addBox(0, 3.8, -44, 34, 0.5, 14, wallMat);
      addRamp(22, -44, 8, 12, 4.0, 0, 'x', metalMat);
      addBox(0, 4.8, -37.5, 10, 1.5, 1.2, woodMat);
      addBox(-12, 4.8, -37.5, 6, 1.5, 1.2, woodMat);
      addBox(12, 4.8, -37.5, 6, 1.5, 1.2, woodMat);

      addBox(-16, 1.1, 18, 8, 2.2, 2.5, woodMat);
      addBox(16, 1.1, -18, 8, 2.2, 2.5, woodMat);

      redSpawns = [new THREE.Vector3(-12, 1.75, 54), new THREE.Vector3(0, 5.8, 45), new THREE.Vector3(12, 1.75, 54), new THREE.Vector3(0, 1.75, 55)];
      blueSpawns = [new THREE.Vector3(-12, 1.75, -54), new THREE.Vector3(0, 5.8, -45), new THREE.Vector3(12, 1.75, -54), new THREE.Vector3(0, 1.75, -55)];
      waypoints = [
        new THREE.Vector3(-16, 0, 26), new THREE.Vector3(16, 0, 26), new THREE.Vector3(-16, 0, -26), new THREE.Vector3(16, 0, -26),
        new THREE.Vector3(0, 4.0, 44), new THREE.Vector3(0, 4.0, -44)
      ];
    } else {
      gameState.mapW = 60; gameState.mapL = 60;
      scene.background = new THREE.Color(0x1e293b); scene.fog.color.setHex(0x1e293b);
      addBox(0, -0.5, 0, 60, 1, 60, floorMat, false);
      addBox(0, 5, -30.5, 60, 10, 1, wallMat);
      addBox(0, 5, 30.5, 60, 10, 1, wallMat);
      addBox(-30.5, 5, 0, 1, 10, 60, wallMat);
      addBox(30.5, 5, 0, 1, 10, 60, wallMat);

      addBox(0, 1.2, 0, 16, 2.4, 16, metalMat);
      addRamp(0, 12, 6, 8, 2.4, 0, 'z', metalMat);
      addRamp(0, -12, 6, 8, 0, 2.4, 'z', metalMat);
      addRamp(12, 0, 6, 8, 2.4, 0, 'x', metalMat);
      addRamp(-12, 0, 6, 8, 0, 2.4, 'x', metalMat);

      addBox(-16, 4, -16, 3.2, 8, 3.2, hazMat);
      addBox(16, 4, -16, 3.2, 8, 3.2, hazMat);
      addBox(-16, 4, 16, 3.2, 8, 3.2, hazMat);
      addBox(16, 4, 16, 3.2, 8, 3.2, hazMat);

      redSpawns = [new THREE.Vector3(-10, 1.75, 24), new THREE.Vector3(0, 1.75, 25), new THREE.Vector3(10, 1.75, 24), new THREE.Vector3(18, 1.75, 22)];
      blueSpawns = [new THREE.Vector3(-10, 1.75, -24), new THREE.Vector3(0, 1.75, -25), new THREE.Vector3(10, 1.75, -24), new THREE.Vector3(-18, 1.75, -22)];
      waypoints = [
        new THREE.Vector3(0, 2.4, 0), new THREE.Vector3(-20, 0, 0), new THREE.Vector3(20, 0, 0),
        new THREE.Vector3(0, 0, 20), new THREE.Vector3(0, 0, -20)
      ];
    }
  }

  function getGroundHeight(x, z, curY) {
    let h = 0;
    for (const r of ramps) {
      const hw = r.dirAxis === 'z' ? r.w / 2 : r.l / 2;
      const hl = r.dirAxis === 'z' ? r.l / 2 : r.w / 2;
      if (x >= r.x - hw && x <= r.x + hw && z >= r.z - hl && z <= r.z + hl) {
        const t = r.dirAxis === 'z' ? (z - (r.z - hl)) / r.l : (x - (r.x - hw)) / r.l;
        const rh = lerp(r.y0, r.y1, clamp(t, 0, 1));
        if (rh <= curY + 1.2) h = Math.max(h, rh);
      }
    }
    for (const c of colliders) {
      if (x >= c.minX - 0.35 && x <= c.maxX + 0.35 && z >= c.minZ - 0.35 && z <= c.maxZ + 0.35) {
        if (c.maxY <= curY + 0.7) h = Math.max(h, c.maxY);
      }
    }
    return h;
  }

  function resolveCollisions(pos, radius, eyeH) {
    const halfW = gameState.mapW / 2 - 0.8;
    const halfL = gameState.mapL / 2 - 0.8;
    pos.x = clamp(pos.x, -halfW, halfW);
    pos.z = clamp(pos.z, -halfL, halfL);
    const feetY = pos.y - eyeH;
    for (const c of colliders) {
      if (feetY >= c.maxY - 0.45 || pos.y <= c.minY) continue;
      const cx = clamp(pos.x, c.minX, c.maxX);
      const cz = clamp(pos.z, c.minZ, c.maxZ);
      const dx = pos.x - cx, dz = pos.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < radius * radius) {
        const d = Math.sqrt(d2) || 0.001;
        const push = radius - d;
        pos.x += (dx / d) * push;
        pos.z += (dz / d) * push;
      }
    }
  }

    return {
      clearGroup,
      buildMap,
      getGroundHeight,
      resolveCollisions,
      hasLineOfSight,
      get colliders() { return colliders; },
      get occlusionMeshes() { return occlusionMeshes; },
      get ramps() { return ramps; },
      get waypoints() { return waypoints; },
      get redSpawns() { return redSpawns; },
      get blueSpawns() { return blueSpawns; }
    };
  };
})();
