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

    function addCylinderProp(x, y, z, rTop, rBot, h, segs, mat, isSolid = true) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, segs), mat);
      m.position.set(x, y, z);
      mapGroup.add(m);
      if (isSolid) {
        const r = Math.max(rTop, rBot);
        colliders.push({ minX: x - r, maxX: x + r, minY: y - h / 2, maxY: y + h / 2, minZ: z - r, maxZ: z + r });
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
      return m;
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

      // Visual-only decoration group (zero bullet-raycast or collision overhead)
      const decorGroup = new THREE.Group();
      mapGroup.add(decorGroup);

      const addDecorBox = (x, y, z, w, h, d, mat, rx, ry, rz) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        m.position.set(x, y, z);
        if (rx) m.rotation.x = rx;
        if (ry) m.rotation.y = ry;
        if (rz) m.rotation.z = rz;
        decorGroup.add(m);
        return m;
      };
      const addDecorCyl = (x, y, z, rTop, rBot, h, segs, mat, rx, rz) => {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, segs), mat);
        m.position.set(x, y, z);
        if (rx) m.rotation.x = rx;
        if (rz) m.rotation.z = rz;
        decorGroup.add(m);
        return m;
      };

      // Shared Tactical Materials
      const floorMat = new THREE.MeshStandardMaterial({ map: TEX.concrete, roughness: 0.9 });
      const asphaltMat = new THREE.MeshStandardMaterial({ map: TEX.asphalt, roughness: 0.92 });
      const steelFloorMat = new THREE.MeshStandardMaterial({ map: TEX.steelFloor, metalness: 0.45, roughness: 0.58 });
      const wallPanelMat = new THREE.MeshStandardMaterial({ map: TEX.wallPanel, roughness: 0.84 });
      const bunkerWallMat = new THREE.MeshStandardMaterial({ map: TEX.bunkerConcrete, roughness: 0.86 });
      const wallMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.88 });
      const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.48 });
      const beamMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.58, roughness: 0.55 });
      const redCont = new THREE.MeshStandardMaterial({ map: TEX.containerRed, roughness: 0.62 });
      const blueCont = new THREE.MeshStandardMaterial({ map: TEX.containerBlue, roughness: 0.62 });
      const greenCont = new THREE.MeshStandardMaterial({ map: TEX.containerGreen, roughness: 0.66 });
      const brickMat = new THREE.MeshStandardMaterial({ map: TEX.brick, roughness: 0.88 });
      const brickWinMat = new THREE.MeshStandardMaterial({ map: TEX.brickWindow, roughness: 0.85 });
      const woodMat = new THREE.MeshStandardMaterial({ map: TEX.wood, roughness: 0.84 });
      const sandbagMat = new THREE.MeshStandardMaterial({ map: TEX.sandbag, roughness: 0.92 });
      const hazMat = new THREE.MeshStandardMaterial({ map: TEX.hazard, roughness: 0.6 });
      const ventMat = new THREE.MeshStandardMaterial({ map: TEX.ventDuct, metalness: 0.55, roughness: 0.45 });
      const barrelRedMat = new THREE.MeshStandardMaterial({ map: TEX.barrelRed, metalness: 0.52, roughness: 0.48 });
      const barrelBlueMat = new THREE.MeshStandardMaterial({ map: TEX.barrelBlue, metalness: 0.52, roughness: 0.48 });
      const redSignMat = new THREE.MeshBasicMaterial({ map: TEX.teamRedSign });
      const blueSignMat = new THREE.MeshBasicMaterial({ map: TEX.teamBlueSign });
      const posterMat = new THREE.MeshBasicMaterial({ map: TEX.wantedPoster });
      const cageMat = new THREE.MeshBasicMaterial({ map: TEX.cageMesh, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide });
      const glowWarmMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
      const glowRedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
      const glowBlueMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
      const glowAmberMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
      const floorLineMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
      const redLineMat = new THREE.MeshBasicMaterial({ color: 0xdc2626 });
      const blueLineMat = new THREE.MeshBasicMaterial({ color: 0x2563eb });
      const trimMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.75 });
      const skylineMat = new THREE.MeshBasicMaterial({ color: 0x334155 });

      // Detailed Shipping Container helper (solid body + decorative corner posts & roof ribs)
      const addContainer = (x, y, z, w, h, d, mat) => {
        addBox(x, y, z, w, h, d, mat, true);
        // Corner steel frames & roof rim
        addDecorBox(x - w / 2, y, z - d / 2, 0.28, h + 0.12, 0.28, darkSteelMat);
        addDecorBox(x + w / 2, y, z - d / 2, 0.28, h + 0.12, 0.28, darkSteelMat);
        addDecorBox(x - w / 2, y, z + d / 2, 0.28, h + 0.12, 0.28, darkSteelMat);
        addDecorBox(x + w / 2, y, z + d / 2, 0.28, h + 0.12, 0.28, darkSteelMat);
        addDecorBox(x, y + h / 2 + 0.08, z, w + 0.12, 0.16, d + 0.12, darkSteelMat);
      };

      // Steel Handrail helper (decorative railing on walkways/bridges)
      const addRailing = (x, y, z, len, axis) => {
        if (axis === 'z') {
          addDecorBox(x, y + 0.95, z, 0.1, 0.1, len, beamMat);
          addDecorBox(x, y + 0.50, z, 0.08, 0.08, len, beamMat);
          for (let pz = z - len / 2; pz <= z + len / 2 + 0.01; pz += Math.max(2.5, len / 6)) {
            addDecorBox(x, y + 0.5, pz, 0.12, 1.0, 0.12, darkSteelMat);
          }
        } else {
          addDecorBox(x, y + 0.95, z, len, 0.1, 0.1, beamMat);
          addDecorBox(x, y + 0.50, z, len, 0.08, 0.08, beamMat);
          for (let px = x - len / 2; px <= x + len / 2 + 0.01; px += Math.max(2.5, len / 6)) {
            addDecorBox(px, y + 0.5, z, 0.12, 1.0, 0.12, darkSteelMat);
          }
        }
      };

      // Hanging industrial ceiling lamp
      const addCeilingLamp = (x, y, z, glowMat) => {
        addDecorCyl(x, y + 0.55, z, 0.05, 0.05, 1.1, 6, darkSteelMat);
        addDecorBox(x, y, z, 1.9, 0.22, 0.65, darkSteelMat);
        addDecorBox(x, y - 0.12, z, 1.65, 0.06, 0.45, glowMat || glowWarmMat);
      };

      // Streetlight / Floodlight pole
      const addLampPole = (x, z, h, armDirX, glowMat) => {
        addDecorCyl(x, h / 2, z, 0.14, 0.22, h, 8, darkSteelMat);
        addDecorBox(x + armDirX * 1.1, h - 0.2, z, 2.2, 0.16, 0.16, darkSteelMat);
        addDecorBox(x + armDirX * 1.9, h - 0.34, z, 0.95, 0.14, 0.45, glowMat || glowWarmMat);
      };

      // ================================================================
      // 1. SA WAREHOUSE (스페셜솔져 & 서든어택 대표 웨어하우스 스타일)
      // ================================================================
      if (mapId === 'warehouse') {
        gameState.mapW = 72; gameState.mapL = 96;
        scene.background = new THREE.Color(0x7c96b0); scene.fog.color.setHex(0x7c96b0);
        addBox(0, -0.5, 0, 72, 1, 96, floorMat, false);

        // Perimeter concrete warehouse walls with industrial steel columns
        addBox(0, 6.5, -48.5, 72, 13, 1, wallPanelMat);
        addBox(0, 6.5, 48.5, 72, 13, 1, wallPanelMat);
        addBox(-36.5, 6.5, 0, 1, 13, 96, wallPanelMat);
        addBox(36.5, 6.5, 0, 1, 13, 96, wallPanelMat);
        for (let z = -40; z <= 40; z += 16) {
          addDecorBox(-35.6, 6.5, z, 0.9, 13, 0.9, darkSteelMat);
          addDecorBox(35.6, 6.5, z, 0.9, 13, 0.9, darkSteelMat);
          // Overhead steel warehouse roof truss & skylights
          addDecorBox(0, 12.6, z, 72, 0.55, 0.55, darkSteelMat);
          addDecorBox(-14, 12.9, z, 10, 0.12, 3.2, glowWarmMat);
          addDecorBox(14, 12.9, z, 10, 0.12, 3.2, glowWarmMat);
          addCeilingLamp(-12, 11.4, z, glowWarmMat);
          addCeilingLamp(12, 11.4, z, glowWarmMat);
        }
        // Longitudinal ceiling girders
        addDecorBox(-20, 12.3, 0, 0.45, 0.45, 96, beamMat);
        addDecorBox(0, 12.3, 0, 0.45, 0.45, 96, beamMat);
        addDecorBox(20, 12.3, 0, 0.45, 0.45, 96, beamMat);

        // Iconic SA Warehouse RED & BLUE Base Partition Walls (2 Doors + Overhead Vent Ducts / 환풍구)
        // Red Base Partition (z = 33) - Left door at x=-15, Right door at x=+15, Overhead vent duct at x=0
        addBox(-28, 3.5, 33, 16, 7, 1.4, bunkerWallMat);
        addBox(0, 3.5, 33, 18, 7, 1.4, bunkerWallMat);
        addBox(28, 3.5, 33, 16, 7, 1.4, bunkerWallMat);
        addBox(-15, 5.4, 33, 10, 3.2, 1.6, darkSteelMat); // Left door lintel (minY=3.8, walkable underneath!)
        addBox(15, 5.4, 33, 10, 3.2, 1.6, darkSteelMat);  // Right door lintel
        addDecorBox(0, 6.2, 32.1, 6.2, 1.5, 0.15, redSignMat);
        addDecorBox(-15, 3.7, 32.1, 9.2, 0.25, 0.2, glowRedMat);
        addDecorBox(15, 3.7, 32.1, 9.2, 0.25, 0.2, glowRedMat);
        // Overhead Steel Air Ventilation Duct (환풍구) running from Red Base toward Mid
        addDecorBox(0, 8.2, 26, 3.2, 2.2, 16, beamMat);
        addDecorBox(0, 8.2, 17.9, 2.6, 1.8, 0.2, ventMat);
        addDecorBox(0, 8.2, 34.1, 2.6, 1.8, 0.2, ventMat);

        // Blue Base Partition (z = -33) - Mirror structure
        addBox(-28, 3.5, -33, 16, 7, 1.4, bunkerWallMat);
        addBox(0, 3.5, -33, 18, 7, 1.4, bunkerWallMat);
        addBox(28, 3.5, -33, 16, 7, 1.4, bunkerWallMat);
        addBox(-15, 5.4, -33, 10, 3.2, 1.6, darkSteelMat);
        addBox(15, 5.4, -33, 10, 3.2, 1.6, darkSteelMat);
        addDecorBox(0, 6.2, -32.1, 6.2, 1.5, 0.15, blueSignMat);
        addDecorBox(-15, 3.7, -32.1, 9.2, 0.25, 0.2, glowBlueMat);
        addDecorBox(15, 3.7, -32.1, 9.2, 0.25, 0.2, glowBlueMat);
        addDecorBox(0, 8.2, -26, 3.2, 2.2, 16, beamMat);
        addDecorBox(0, 8.2, -17.9, 2.6, 1.8, 0.2, ventMat);
        addDecorBox(0, 8.2, -34.1, 2.6, 1.8, 0.2, ventMat);

        // Central Corrugated Shipping Containers (iconic Warehouse CQB maze)
        addContainer(-10, 2.2, -14, 6, 4.4, 15, redCont);
        addContainer(10, 2.2, 14, 6, 4.4, 15, blueCont);
        addContainer(12, 2.2, -16, 6, 4.4, 14, blueCont);
        addContainer(-12, 2.2, 16, 6, 4.4, 14, redCont);
        addContainer(0, 2.2, 0, 12, 4.4, 6, greenCont);
        // Stacked upper container props for vertical industrial silhouette
        addDecorBox(-10, 5.6, -16, 3.2, 2.2, 3.2, woodMat);
        addDecorBox(10, 5.6, 16, 3.2, 2.2, 3.2, woodMat);

        // Tactical Wooden Ammo Crates & Oil Barrels
        addBox(-2, 1.1, -24, 3, 2.2, 3, woodMat);
        addBox(3.5, 1.1, 24, 3, 2.2, 3, woodMat);
        addBox(24, 1.5, 0, 5, 3, 10, woodMat);
        addBox(24, 3.8, -1.5, 3.2, 1.6, 3.2, woodMat);
        addCylinderProp(19.5, 0.85, 6.5, 0.65, 0.65, 1.7, 12, barrelRedMat, true);
        addCylinderProp(19.5, 0.85, -6.5, 0.65, 0.65, 1.7, 12, barrelBlueMat, true);
        addCylinderProp(-19.5, 0.85, 22, 0.65, 0.65, 1.7, 12, barrelRedMat, true);
        addCylinderProp(-19.5, 0.85, -22, 0.65, 0.65, 1.7, 12, barrelBlueMat, true);

        // Left Elevated Steel Catwalk with I-Beam Supports & Handrails
        addBox(-28, 3.3, 0, 8, 0.4, 32, steelFloorMat);
        addRamp(-28, 21, 6, 10, 0, 3.5, 'z', steelFloorMat);
        addRamp(-28, -21, 6, 10, 3.5, 0, 'z', steelFloorMat);
        addRailing(-24.1, 3.5, 0, 31, 'z');
        addBox(-26.2, 4.4, 0, 3.6, 1.6, 1.2, sandbagMat); // Mid catwalk sniper cover
        for (let cz = -14; cz <= 14; cz += 7) {
          addDecorBox(-24.4, 1.65, cz, 0.45, 3.3, 0.45, darkSteelMat);
          addDecorBox(-31.6, 1.65, cz, 0.45, 3.3, 0.45, darkSteelMat);
        }

        // Floor Caution & Team Zone Markings
        addDecorBox(0, 0.02, 31, 68, 0.03, 0.45, redLineMat);
        addDecorBox(0, 0.02, -31, 68, 0.03, 0.45, blueLineMat);
        addDecorBox(0, 0.02, 0, 68, 0.03, 0.35, floorLineMat);
        addDecorBox(-21, 0.02, 0, 0.35, 0.03, 62, floorLineMat);
        addDecorBox(20, 0.02, 0, 0.35, 0.03, 62, floorLineMat);

        redSpawns = [new THREE.Vector3(-12, 1.75, 41), new THREE.Vector3(0, 1.75, 42), new THREE.Vector3(12, 1.75, 41), new THREE.Vector3(22, 1.75, 40)];
        blueSpawns = [new THREE.Vector3(-12, 1.75, -41), new THREE.Vector3(0, 1.75, -42), new THREE.Vector3(12, 1.75, -41), new THREE.Vector3(-22, 1.75, -40)];
        waypoints = [
          new THREE.Vector3(-15, 0, 33), new THREE.Vector3(15, 0, 33), new THREE.Vector3(-15, 0, -33), new THREE.Vector3(15, 0, -33),
          new THREE.Vector3(-20, 0, 26), new THREE.Vector3(20, 0, 26), new THREE.Vector3(-20, 0, -26), new THREE.Vector3(20, 0, -26),
          new THREE.Vector3(0, 0, 11), new THREE.Vector3(0, 0, -11), new THREE.Vector3(-28, 3.5, 6), new THREE.Vector3(-28, 3.5, -6),
          new THREE.Vector3(29, 0, 12), new THREE.Vector3(29, 0, -12)
        ];

      // ================================================================
      // 2. ALLEY (스페셜솔져 백스트리트 & 할렘 도심 골목 스타일)
      // ================================================================
      } else if (mapId === 'alley') {
        gameState.mapW = 76; gameState.mapL = 100;
        scene.background = new THREE.Color(0x88a4be); scene.fog.color.setHex(0x88a4be);
        addBox(0, -0.5, 0, 76, 1, 100, asphaltMat, false);

        // Perimeter Urban Brick Walls with Rooftop Parapets & Window Facades
        addBox(0, 7.5, -50.5, 76, 15, 1, brickWinMat);
        addBox(0, 7.5, 50.5, 76, 15, 1, brickWinMat);
        addBox(-38.5, 7.5, 0, 1, 15, 100, brickWinMat);
        addBox(38.5, 7.5, 0, 1, 15, 100, brickWinMat);
        addDecorBox(0, 15.2, -50.5, 77, 0.8, 1.5, trimMat);
        addDecorBox(0, 15.2, 50.5, 77, 0.8, 1.5, trimMat);
        addDecorBox(-38.5, 15.2, 0, 1.5, 0.8, 101, trimMat);
        addDecorBox(38.5, 15.2, 0, 1.5, 0.8, 101, trimMat);

        // Multi-Story Alley Buildings with Windows, Cornices, Awnings & AC Units
        const addUrbanBuilding = (x, z, w, h, d) => {
          addBox(x, h / 2, z, w, h, d, brickWinMat, true);
          addDecorBox(x, h + 0.35, z, w + 0.6, 0.7, d + 0.6, trimMat);
          addDecorBox(x, h + 1.1, z - d * 0.25, 2.2, 1.2, 2.2, darkSteelMat); // Rooftop HVAC unit
          // Metal shop awning on lower facade
          addDecorBox(x + (x < 0 ? w / 2 + 0.7 : -w / 2 - 0.7), 3.6, z, 1.5, 0.25, d * 0.65, darkSteelMat);
          // Classic Backstreet "WANTED" Posters on building walls
          addDecorBox(x + (x < 0 ? w / 2 + 0.08 : -w / 2 - 0.08), 2.1, z + d * 0.22, 0.08, 1.6, 1.3, posterMat);
          addDecorBox(x + (x < 0 ? w / 2 + 0.08 : -w / 2 - 0.08), 2.1, z - d * 0.22, 0.08, 1.6, 1.3, posterMat);
        };
        addUrbanBuilding(-16, 0, 14, 10, 26);
        addUrbanBuilding(18, -13, 14, 11, 18);
        addUrbanBuilding(18, 16, 14, 9.5, 16);

        // Sidewalk Curbs along outer alleys
        addDecorBox(-36, 0.12, 0, 4.5, 0.24, 96, trimMat);
        addDecorBox(36, 0.12, 0, 4.5, 0.24, 96, trimMat);

        // Street Barricades, Crates, Dumpsters & Oil Drums
        addBox(0, 1.2, -26, 8, 2.4, 3.2, sandbagMat);
        addBox(0, 1.2, 26, 8, 2.4, 3.2, sandbagMat);
        addBox(1.5, 1.2, 0, 4.2, 2.4, 4.2, woodMat);
        addBox(1.5, 3.1, 0.4, 2.2, 1.4, 2.2, woodMat);
        addBox(-29, 1.0, 16, 3.6, 2.0, 2.4, greenCont); // Alley dumpster
        addBox(-29, 1.0, -16, 3.6, 2.0, 2.4, greenCont);
        addBox(30, 1.1, 2, 3.6, 2.2, 3.2, woodMat);
        addCylinderProp(-6.5, 0.85, 14, 0.65, 0.65, 1.7, 12, barrelRedMat, true);
        addCylinderProp(-6.5, 0.85, -14, 0.65, 0.65, 1.7, 12, barrelBlueMat, true);
        addCylinderProp(8.5, 0.85, 22, 0.65, 0.65, 1.7, 12, barrelRedMat, true);
        addCylinderProp(8.5, 0.85, -22, 0.65, 0.65, 1.7, 12, barrelBlueMat, true);

        // Warm Streetlights, Overhead Cables & Team Base Signs
        addLampPole(-35.5, 28, 8.5, 1, glowWarmMat);
        addLampPole(-35.5, -28, 8.5, 1, glowWarmMat);
        addLampPole(35.5, 28, 8.5, -1, glowWarmMat);
        addLampPole(35.5, -28, 8.5, -1, glowWarmMat);
        addLampPole(-7.5, 35, 8.5, 1, glowWarmMat);
        addLampPole(7.5, -35, 8.5, -1, glowWarmMat);
        // Overhead power lines spanning across main street
        addDecorBox(0, 9.2, 18, 74, 0.08, 0.08, darkSteelMat);
        addDecorBox(0, 9.5, -18, 74, 0.08, 0.08, darkSteelMat);
        addDecorBox(0, 8.8, 0, 22, 0.08, 0.08, darkSteelMat);
        addDecorBox(0, 6.0, 49.8, 7, 1.6, 0.2, redSignMat);
        addDecorBox(0, 6.0, -49.8, 7, 1.6, 0.2, blueSignMat);

        // Distant Skyline Silhouettes
        addDecorBox(-22, 20, -64, 18, 40, 12, skylineMat);
        addDecorBox(18, 24, -66, 22, 48, 12, skylineMat);
        addDecorBox(0, 18, 64, 24, 36, 12, skylineMat);

        redSpawns = [new THREE.Vector3(-14, 1.75, 42), new THREE.Vector3(0, 1.75, 43), new THREE.Vector3(14, 1.75, 42), new THREE.Vector3(26, 1.75, 40)];
        blueSpawns = [new THREE.Vector3(-14, 1.75, -42), new THREE.Vector3(0, 1.75, -43), new THREE.Vector3(14, 1.75, -42), new THREE.Vector3(-26, 1.75, -40)];
        waypoints = [
          new THREE.Vector3(0, 0, 34), new THREE.Vector3(0, 0, -34), new THREE.Vector3(-30, 0, 0), new THREE.Vector3(31, 0, 10),
          new THREE.Vector3(31, 0, -10), new THREE.Vector3(0, 0, 14), new THREE.Vector3(0, 0, -14), new THREE.Vector3(-26, 0, 26),
          new THREE.Vector3(26, 0, -26), new THREE.Vector3(12, 0, 2)
        ];

      // ================================================================
      // 3. STAIRWAY (스페셜솔져 #1 대표 인기맵 - 중앙 다리 & 대칭 오르막/내리막)
      // ================================================================
      } else if (mapId === 'stairway') {
        gameState.mapW = 58; gameState.mapL = 88;
        scene.background = new THREE.Color(0x82a0bc); scene.fog.color.setHex(0x82a0bc);
        addBox(0, -0.5, 0, 58, 1, 88, floorMat, false);

        // Perimeter Concrete Courtyard Walls with Industrial Pilasters
        addBox(0, 6.5, -44.5, 58, 13, 1, bunkerWallMat);
        addBox(0, 6.5, 44.5, 58, 13, 1, bunkerWallMat);
        addBox(-29.5, 6.5, 0, 1, 13, 88, bunkerWallMat);
        addBox(29.5, 6.5, 0, 1, 13, 88, bunkerWallMat);
        for (let z = -36; z <= 36; z += 12) {
          addDecorBox(-28.7, 6.5, z, 0.8, 13, 0.8, darkSteelMat);
          addDecorBox(28.7, 6.5, z, 0.8, 13, 0.8, darkSteelMat);
        }

        // Iconic Stairway Elevated Central Bridge (중앙 다리 - height 3.6m, walkable underneath & on top!)
        addBox(0, 3.4, 0, 40, 0.4, 10, steelFloorMat); // minY=3.2 (clear headroom underneath!), maxY=3.6
        addBox(-24, 3.4, 0, 10, 0.4, 24, bunkerWallMat); // Left upper balcony deck
        addBox(24, 3.4, 0, 10, 0.4, 24, bunkerWallMat);  // Right upper balcony deck

        // Bridge Support Pillars (underneath, leaving wide central & side tunnels)
        addBox(-14, 1.6, -4.2, 1.4, 3.2, 1.4, bunkerWallMat);
        addBox(-14, 1.6, 4.2, 1.4, 3.2, 1.4, bunkerWallMat);
        addBox(14, 1.6, -4.2, 1.4, 3.2, 1.4, bunkerWallMat);
        addBox(14, 1.6, 4.2, 1.4, 3.2, 1.4, bunkerWallMat);

        // Signature Stairway Mirror Ramps: Left uphill from Red (z: +24 -> +12), Right uphill from Blue (z: -24 -> -12), plus opposite descents!
        addRamp(-24, 18, 8.5, 12, 3.6, 0, 'z', steelFloorMat);  // Red left uphill onto Left Balcony
        addRamp(-24, -18, 8.5, 12, 0, 3.6, 'z', steelFloorMat); // Blue right uphill onto Left Balcony
        addRamp(24, 18, 8.5, 12, 3.6, 0, 'z', steelFloorMat);   // Red right uphill onto Right Balcony
        addRamp(24, -18, 8.5, 12, 0, 3.6, 'z', steelFloorMat);  // Blue left uphill onto Right Balcony

        // Bridge Tactical Parapet Cover & Guardrails (head-peek sniper / rifle positions)
        addBox(-7, 4.35, 4.5, 6, 1.5, 0.9, bunkerWallMat);
        addBox(7, 4.35, 4.5, 6, 1.5, 0.9, bunkerWallMat);
        addBox(-7, 4.35, -4.5, 6, 1.5, 0.9, bunkerWallMat);
        addBox(7, 4.35, -4.5, 6, 1.5, 0.9, bunkerWallMat);
        addBox(0, 4.3, 0, 3.2, 1.4, 3.2, woodMat); // Center bridge crate
        addRailing(0, 3.6, 4.85, 8, 'x');
        addRailing(0, 3.6, -4.85, 8, 'x');
        addRailing(-19.2, 3.6, 8.5, 7, 'z');
        addRailing(-19.2, 3.6, -8.5, 7, 'z');
        addRailing(19.2, 3.6, 8.5, 7, 'z');
        addRailing(19.2, 3.6, -8.5, 7, 'z');

        // Lower Courtyard Tactical Cover & Team Base Arches
        addBox(-8, 1.2, 22, 6, 2.4, 2.2, sandbagMat);
        addBox(8, 1.2, 22, 6, 2.4, 2.2, sandbagMat);
        addBox(-8, 1.2, -22, 6, 2.4, 2.2, sandbagMat);
        addBox(8, 1.2, -22, 6, 2.4, 2.2, sandbagMat);
        addBox(0, 1.1, 13, 3.6, 2.2, 3.6, woodMat);
        addBox(0, 1.1, -13, 3.6, 2.2, 3.6, woodMat);
        addCylinderProp(-12, 0.85, 29, 0.65, 0.65, 1.7, 12, barrelRedMat, true);
        addCylinderProp(12, 0.85, -29, 0.65, 0.65, 1.7, 12, barrelBlueMat, true);

        // Overhead Steel Arch Truss over Central Bridge + Floodlights + Team Signs
        addDecorBox(0, 9.6, -4.5, 58, 0.6, 0.6, darkSteelMat);
        addDecorBox(0, 9.6, 4.5, 58, 0.6, 0.6, darkSteelMat);
        addCeilingLamp(-10, 9.0, 0, glowWarmMat);
        addCeilingLamp(10, 9.0, 0, glowWarmMat);
        addLampPole(-27, 30, 9, 1, glowWarmMat);
        addLampPole(27, -30, 9, -1, glowWarmMat);
        addDecorBox(0, 6.2, 43.8, 7.5, 1.7, 0.2, redSignMat);
        addDecorBox(0, 6.2, -43.8, 7.5, 1.7, 0.2, blueSignMat);
        addDecorBox(0, 0.02, 30, 54, 0.03, 0.4, redLineMat);
        addDecorBox(0, 0.02, -30, 54, 0.03, 0.4, blueLineMat);

        redSpawns = [new THREE.Vector3(-10, 1.75, 36), new THREE.Vector3(0, 1.75, 37), new THREE.Vector3(10, 1.75, 36), new THREE.Vector3(18, 1.75, 35)];
        blueSpawns = [new THREE.Vector3(-10, 1.75, -36), new THREE.Vector3(0, 1.75, -37), new THREE.Vector3(10, 1.75, -36), new THREE.Vector3(-18, 1.75, -35)];
        waypoints = [
          new THREE.Vector3(0, 3.6, 3), new THREE.Vector3(-24, 3.6, 0), new THREE.Vector3(24, 3.6, 0),
          new THREE.Vector3(-24, 0, 26), new THREE.Vector3(24, 0, 26), new THREE.Vector3(-24, 0, -26), new THREE.Vector3(24, 0, -26),
          new THREE.Vector3(0, 0, 0), new THREE.Vector3(-10, 0, 14), new THREE.Vector3(10, 0, -14)
        ];

      // ================================================================
      // 4. BUNKER (스페셜솔져 클랜전·고수 최고 인기맵 - 고지대 레드 vs 지하 요새 블루)
      // ================================================================
      } else if (mapId === 'bunker') {
        gameState.mapW = 64; gameState.mapL = 92;
        scene.background = new THREE.Color(0x6d7f91); scene.fog.color.setHex(0x6d7f91);
        addBox(0, -0.5, 0, 64, 1, 92, floorMat, false);

        // Reinforced Military Bunker Perimeter Walls
        addBox(0, 7, -46.5, 64, 14, 1, bunkerWallMat);
        addBox(0, 7, 46.5, 64, 14, 1, bunkerWallMat);
        addBox(-32.5, 7, 0, 1, 14, 92, bunkerWallMat);
        addBox(32.5, 7, 0, 1, 14, 92, bunkerWallMat);

        // RED TEAM UPPER ELEVATED BUNKER DECK (y = 3.4m, iconic high-ground advantage & head-glitch slopes!)
        addBox(0, 1.7, 34, 62, 3.4, 22, bunkerWallMat); // Solid elevated terrace from z=23 to z=45
        // Twin wide sloped concrete ramps descending into Central Occupation Zone (z: 23 -> 11)
        addRamp(-18, 17, 10, 12, 0, 3.4, 'z', bunkerWallMat);
        addRamp(18, 17, 10, 12, 0, 3.4, 'z', bunkerWallMat);
        // Upper Bunker Head-Glitch Concrete Parapets & Sandbags along edge (z = 23.4)
        addBox(0, 4.15, 23.4, 14, 1.5, 1.2, bunkerWallMat);
        addBox(-27, 4.15, 23.4, 7, 1.5, 1.2, sandbagMat);
        addBox(27, 4.15, 23.4, 7, 1.5, 1.2, sandbagMat);
        addBox(-8, 4.3, 31, 3.4, 1.8, 3.4, woodMat);
        addBox(8, 4.3, 31, 3.4, 1.8, 3.4, woodMat);
        // Heavy Concrete Pillbox Canopy over Red Spawn
        addDecorBox(0, 8.6, 39, 44, 0.9, 12, darkSteelMat);
        addDecorBox(-20, 6.0, 34, 1.4, 5.2, 1.4, bunkerWallMat);
        addDecorBox(20, 6.0, 34, 1.4, 5.2, 1.4, bunkerWallMat);
        addDecorBox(0, 7.6, 32.8, 7.5, 1.6, 0.2, redSignMat);
        addCeilingLamp(-10, 7.9, 38, glowRedMat);
        addCeilingLamp(10, 7.9, 38, glowRedMat);

        // BLUE TEAM LOWER FORTIFIED BUNKER (2 Heavy Exits + Tactical Reload Cover Pillars)
        addBox(-26, 3.5, -24, 12, 7, 2.2, bunkerWallMat);
        addBox(0, 3.5, -24, 16, 7, 2.2, bunkerWallMat);
        addBox(26, 3.5, -24, 12, 7, 2.2, bunkerWallMat);
        addBox(-14, 5.3, -24, 12, 3.4, 2.4, darkSteelMat); // Left wide bunker exit (minY=3.6)
        addBox(14, 5.3, -24, 12, 3.4, 2.4, darkSteelMat);  // Right wide bunker exit
        addDecorBox(0, 6.1, -22.7, 7.5, 1.6, 0.2, blueSignMat);
        addDecorBox(-14, 3.5, -22.7, 11, 0.25, 0.2, glowBlueMat);
        addDecorBox(14, 3.5, -22.7, 11, 0.25, 0.2, glowBlueMat);
        // Blue interior bunker roof overhang & fluorescent bunker lights
        addDecorBox(0, 7.2, -35, 62, 0.8, 22, darkSteelMat);
        addCeilingLamp(-14, 6.5, -33, glowBlueMat);
        addCeilingLamp(14, 6.5, -33, glowBlueMat);
        addBox(-14, 1.2, -31, 4.2, 2.4, 2.2, sandbagMat); // Spawn protection cover inside Blue bunker
        addBox(14, 1.2, -31, 4.2, 2.4, 2.2, sandbagMat);

        // CENTRAL OCCUPATION ZONE ("중앙 점령" - Bunker's iconic mid control battleground)
        addBox(0, 1.6, -2, 10, 3.2, 5.5, greenCont);
        addBox(-16, 1.25, -4, 5.5, 2.5, 4.5, bunkerWallMat);
        addBox(16, 1.25, -4, 5.5, 2.5, 4.5, bunkerWallMat);
        addBox(-9, 1.0, -14, 5, 2.0, 2.0, sandbagMat);
        addBox(9, 1.0, -14, 5, 2.0, 2.0, sandbagMat);
        addBox(0, 1.1, 8, 5, 2.2, 3, woodMat);
        addCylinderProp(-24, 0.85, 4, 0.65, 0.65, 1.7, 12, barrelRedMat, true);
        addCylinderProp(24, 0.85, 4, 0.65, 0.65, 1.7, 12, barrelBlueMat, true);
        addCylinderProp(-6.5, 0.85, 0.5, 0.65, 0.65, 1.7, 12, barrelRedMat, true);
        addCylinderProp(6.5, 0.85, 0.5, 0.65, 0.65, 1.7, 12, barrelBlueMat, true);

        // Courtyard Hazard Lines & Perimeter Floodlights
        addDecorBox(0, 0.02, -2, 56, 0.03, 0.4, floorLineMat);
        addLampPole(-30, 6, 10, 1, glowWarmMat);
        addLampPole(30, 6, 10, -1, glowWarmMat);
        addLampPole(-30, -14, 10, 1, glowWarmMat);
        addLampPole(30, -14, 10, -1, glowWarmMat);

        // Red spawns on high bunker deck (y = 3.4 + 1.75 = 5.15), Blue spawns in lower fortified bunker
        redSpawns = [new THREE.Vector3(-12, 5.15, 39), new THREE.Vector3(0, 5.15, 40), new THREE.Vector3(12, 5.15, 39), new THREE.Vector3(22, 5.15, 37)];
        blueSpawns = [new THREE.Vector3(-12, 1.75, -39), new THREE.Vector3(0, 1.75, -40), new THREE.Vector3(12, 1.75, -39), new THREE.Vector3(22, 1.75, -37)];
        waypoints = [
          new THREE.Vector3(-18, 3.4, 26), new THREE.Vector3(18, 3.4, 26), new THREE.Vector3(0, 3.4, 28),
          new THREE.Vector3(-18, 0, 8), new THREE.Vector3(18, 0, 8), new THREE.Vector3(-8, 0, -2), new THREE.Vector3(8, 0, -2),
          new THREE.Vector3(-14, 0, -24), new THREE.Vector3(14, 0, -24), new THREE.Vector3(-25, 0, -12), new THREE.Vector3(25, 0, -12)
        ];

      // ================================================================
      // 5. SNIPER ARENA (스페셜솔져 #1 저격 인기맵 - 크로스 카운터 스타일)
      // ================================================================
      } else if (mapId === 'sniper') {
        gameState.mapW = 66; gameState.mapL = 124;
        scene.background = new THREE.Color(0x7398ba); scene.fog.color.setHex(0x7398ba);
        addBox(0, -0.5, 0, 66, 1, 124, floorMat, false);

        addBox(0, 8, -62.5, 66, 16, 1, wallPanelMat);
        addBox(0, 8, 62.5, 66, 16, 1, wallPanelMat);
        addBox(-33.5, 8, 0, 1, 16, 124, wallPanelMat);
        addBox(33.5, 8, 0, 1, 16, 124, wallPanelMat);

        // Central Hazard Dividing Trench Wall + Warning Beacons
        addBox(0, 1.4, 0, 66, 2.8, 3, hazMat);
        for (let bx = -24; bx <= 24; bx += 12) {
          addDecorBox(bx, 3.05, 0, 0.55, 0.5, 0.55, darkSteelMat);
          addDecorBox(bx, 3.4, 0, 0.35, 0.25, 0.35, glowAmberMat);
        }

        // RED 2-Story Sniper Fortress (Cross Counter 2층 요새)
        addBox(0, 3.8, 44, 34, 0.5, 14, bunkerWallMat); // maxY = 4.05
        addRamp(-22, 44, 8, 12, 0, 4.05, 'x', steelFloorMat);
        // Sniper shooting embrasures (window slits with sandbag/wood cover)
        addBox(0, 4.85, 37.5, 10, 1.6, 1.2, sandbagMat);
        addBox(-12, 4.85, 37.5, 6, 1.6, 1.2, woodMat);
        addBox(12, 4.85, 37.5, 6, 1.6, 1.2, woodMat);
        // Fortress Structural Pillars & Cantilevered Roof Canopy
        addBox(-16.2, 2.0, 38, 1.4, 3.8, 1.4, bunkerWallMat);
        addBox(16.2, 2.0, 38, 1.4, 3.8, 1.4, bunkerWallMat);
        addBox(-16.2, 2.0, 50, 1.4, 3.8, 1.4, bunkerWallMat);
        addBox(16.2, 2.0, 50, 1.4, 3.8, 1.4, bunkerWallMat);
        addDecorBox(0, 8.6, 44, 36, 0.65, 15.5, darkSteelMat);
        addDecorBox(-16.2, 6.3, 38, 0.8, 4.6, 0.8, darkSteelMat);
        addDecorBox(16.2, 6.3, 38, 0.8, 4.6, 0.8, darkSteelMat);
        addDecorBox(-16.2, 6.3, 50, 0.8, 4.6, 0.8, darkSteelMat);
        addDecorBox(16.2, 6.3, 50, 0.8, 4.6, 0.8, darkSteelMat);
        addDecorBox(0, 8.2, 36.1, 8, 1.6, 0.2, redSignMat);
        addRailing(16.8, 4.05, 44, 13, 'z');

        // BLUE 2-Story Sniper Fortress (Mirror)
        addBox(0, 3.8, -44, 34, 0.5, 14, bunkerWallMat);
        addRamp(22, -44, 8, 12, 4.05, 0, 'x', steelFloorMat);
        addBox(0, 4.85, -37.5, 10, 1.6, 1.2, sandbagMat);
        addBox(-12, 4.85, -37.5, 6, 1.6, 1.2, woodMat);
        addBox(12, 4.85, -37.5, 6, 1.6, 1.2, woodMat);
        addBox(-16.2, 2.0, -38, 1.4, 3.8, 1.4, bunkerWallMat);
        addBox(16.2, 2.0, -38, 1.4, 3.8, 1.4, bunkerWallMat);
        addBox(-16.2, 2.0, -50, 1.4, 3.8, 1.4, bunkerWallMat);
        addBox(16.2, 2.0, -50, 1.4, 3.8, 1.4, bunkerWallMat);
        addDecorBox(0, 8.6, -44, 36, 0.65, 15.5, darkSteelMat);
        addDecorBox(-16.2, 6.3, -38, 0.8, 4.6, 0.8, darkSteelMat);
        addDecorBox(16.2, 6.3, -38, 0.8, 4.6, 0.8, darkSteelMat);
        addDecorBox(-16.2, 6.3, -50, 0.8, 4.6, 0.8, darkSteelMat);
        addDecorBox(16.2, 6.3, -50, 0.8, 4.6, 0.8, darkSteelMat);
        addDecorBox(0, 8.2, -36.1, 8, 1.6, 0.2, blueSignMat);
        addRailing(-16.8, 4.05, -44, 13, 'z');

        // Lower Ground Tactical Sniper Cover & Containers
        addBox(-16, 1.15, 18, 8, 2.3, 2.6, sandbagMat);
        addBox(16, 1.15, -18, 8, 2.3, 2.6, sandbagMat);
        addContainer(22, 1.8, 22, 5.5, 3.6, 10, redCont);
        addContainer(-22, 1.8, -22, 5.5, 3.6, 10, blueCont);

        // Floodlight Towers & Skyline
        addLampPole(-30, 28, 13, 1, glowWarmMat);
        addLampPole(30, 28, 13, -1, glowWarmMat);
        addLampPole(-30, -28, 13, 1, glowWarmMat);
        addLampPole(30, -28, 13, -1, glowWarmMat);
        addDecorBox(-20, 20, -78, 24, 40, 12, skylineMat);
        addDecorBox(22, 26, -80, 20, 52, 12, skylineMat);

        redSpawns = [new THREE.Vector3(-12, 1.75, 55), new THREE.Vector3(0, 5.8, 45), new THREE.Vector3(12, 1.75, 55), new THREE.Vector3(0, 1.75, 56)];
        blueSpawns = [new THREE.Vector3(-12, 1.75, -55), new THREE.Vector3(0, 5.8, -45), new THREE.Vector3(12, 1.75, -55), new THREE.Vector3(0, 1.75, -56)];
        waypoints = [
          new THREE.Vector3(-16, 0, 26), new THREE.Vector3(10, 0, 26), new THREE.Vector3(-10, 0, -26), new THREE.Vector3(16, 0, -26),
          new THREE.Vector3(0, 4.05, 44), new THREE.Vector3(0, 4.05, -44)
        ];

      // ================================================================
      // 6. KNIFE ARENA (스페셜솔져 매드케이지 & 검투사 칼전 아레나 스타일)
      // ================================================================
      } else {
        gameState.mapW = 60; gameState.mapL = 60;
        scene.background = new THREE.Color(0x162032); scene.fog.color.setHex(0x162032);
        addBox(0, -0.5, 0, 60, 1, 60, steelFloorMat, false);

        // Industrial Cage Walls + Translucent Upper Chain-Link Fencing
        addBox(0, 3.2, -30.5, 60, 6.4, 1, wallPanelMat);
        addBox(0, 3.2, 30.5, 60, 6.4, 1, wallPanelMat);
        addBox(-30.5, 3.2, 0, 1, 6.4, 60, wallPanelMat);
        addBox(30.5, 3.2, 0, 1, 6.4, 60, wallPanelMat);
        addDecorBox(0, 8.8, -30.2, 60, 4.8, 0.15, cageMat);
        addDecorBox(0, 8.8, 30.2, 60, 4.8, 0.15, cageMat);
        addDecorBox(-30.2, 8.8, 0, 0.15, 4.8, 60, cageMat);
        addDecorBox(30.2, 8.8, 0, 0.15, 4.8, 60, cageMat);

        // Overhead Gladiator Arena Steel Truss & Dramatic Spotlights
        addDecorBox(0, 11.2, -14, 60, 0.6, 0.6, darkSteelMat);
        addDecorBox(0, 11.2, 0, 60, 0.6, 0.6, darkSteelMat);
        addDecorBox(0, 11.2, 14, 60, 0.6, 0.6, darkSteelMat);
        addDecorBox(-14, 11.2, 0, 0.6, 0.6, 60, darkSteelMat);
        addDecorBox(14, 11.2, 0, 0.6, 0.6, 60, darkSteelMat);
        addCeilingLamp(0, 10.4, 0, glowAmberMat);
        addCeilingLamp(-12, 10.4, 12, glowRedMat);
        addCeilingLamp(12, 10.4, 12, glowRedMat);
        addCeilingLamp(-12, 10.4, -12, glowBlueMat);
        addCeilingLamp(12, 10.4, -12, glowBlueMat);

        // Central Elevated Gladiator Combat Ring with Hazard Trim & 4-Way Steel Ramps
        addBox(0, 1.2, 0, 16, 2.4, 16, steelFloorMat);
        addDecorBox(0, 2.42, 0, 15.6, 0.04, 0.35, floorLineMat);
        addDecorBox(0, 2.42, 0, 0.35, 0.04, 15.6, floorLineMat);
        addDecorBox(0, 2.25, 8.08, 16.2, 0.32, 0.16, hazMat);
        addDecorBox(0, 2.25, -8.08, 16.2, 0.32, 0.16, hazMat);
        addDecorBox(8.08, 2.25, 0, 0.16, 0.32, 16.2, hazMat);
        addDecorBox(-8.08, 2.25, 0, 0.16, 0.32, 16.2, hazMat);

        addRamp(0, 12, 6, 8, 2.4, 0, 'z', steelFloorMat);
        addRamp(0, -12, 6, 8, 0, 2.4, 'z', steelFloorMat);
        addRamp(12, 0, 6, 8, 2.4, 0, 'x', steelFloorMat);
        addRamp(-12, 0, 6, 8, 0, 2.4, 'x', steelFloorMat);

        // Corner Hazard Steel Pillars with Neon Team Strips
        const corners = [[-16, -16, glowBlueMat], [16, -16, glowBlueMat], [-16, 16, glowRedMat], [16, 16, glowRedMat]];
        for (const [cx, cz, nMat] of corners) {
          addBox(cx, 4.5, cz, 3.2, 9, 3.2, hazMat);
          addDecorBox(cx, 9.2, cz, 3.8, 0.5, 3.8, darkSteelMat);
          addDecorBox(cx, 4.5, cz + (cz > 0 ? -1.66 : 1.66), 0.35, 7.2, 0.1, nMat);
        }

        // Madcage-style Perimeter Pipes, Logs & Steel Barrels
        addDecorCyl(-28.8, 4.2, 0, 0.45, 0.45, 56, 10, beamMat, Math.PI / 2, 0);
        addDecorCyl(28.8, 4.2, 0, 0.45, 0.45, 56, 10, beamMat, Math.PI / 2, 0);
        addCylinderProp(-24, 0.85, 8, 0.65, 0.65, 1.7, 12, barrelRedMat, true);
        addCylinderProp(24, 0.85, 8, 0.65, 0.65, 1.7, 12, barrelRedMat, true);
        addCylinderProp(-24, 0.85, -8, 0.65, 0.65, 1.7, 12, barrelBlueMat, true);
        addCylinderProp(24, 0.85, -8, 0.65, 0.65, 1.7, 12, barrelBlueMat, true);
        addDecorBox(0, 4.8, 29.8, 7, 1.6, 0.2, redSignMat);
        addDecorBox(0, 4.8, -29.8, 7, 1.6, 0.2, blueSignMat);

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
