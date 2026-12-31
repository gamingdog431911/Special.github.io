(() => {
  'use strict';
  window.SS3D = window.SS3D || {};

  window.SS3D.initTextures = function() {
    if (typeof THREE === 'undefined') return null;

  // ===== PROCEDURAL TEXTURES (r128 Safe, NO roundRect) =====
  function makeTex(w, h, drawFn, rx, ry) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    drawFn(ctx, w, h);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx || 1, ry || 1);
    return tex;
  }

  const TEX = {
    asphalt: makeTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#333a45'; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 1400; i++) {
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.12)';
        ctx.fillRect(Math.random() * w, Math.random() * h, 3, 3);
      }
      ctx.fillStyle = 'rgba(250, 204, 21, 0.72)';
      ctx.fillRect(w * 0.47, 14, 6, 86);
      ctx.fillRect(w * 0.47, 142, 6, 86);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(8, 0, 4, h);
      ctx.fillRect(w - 12, 0, 4, h);
    }, 6, 10),
    steelFloor: makeTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#2b3440'; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(148,163,184,0.22)'; ctx.lineWidth = 2;
      ctx.strokeRect(2, 2, w - 4, h - 4);
      ctx.strokeRect(w / 2, 0, 1, h); ctx.strokeRect(0, h / 2, w, 1);
      ctx.fillStyle = 'rgba(255,255,255,0.09)';
      for (let y = 16; y < h; y += 32) {
        for (let x = 16; x < w; x += 32) {
          ctx.fillRect(x - 4, y - 1, 8, 2);
          ctx.fillRect(x - 1, y - 4, 2, 8);
        }
      }
    }, 8, 8),
    wallPanel: makeTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#536070'; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 650; i++) {
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.07)';
        ctx.fillRect(Math.random() * w, Math.random() * h, 4, 4);
      }
      ctx.strokeStyle = 'rgba(15,23,42,0.45)'; ctx.lineWidth = 3;
      ctx.strokeRect(2, 2, w - 4, h - 4);
      ctx.beginPath(); ctx.moveTo(0, h * 0.5); ctx.lineTo(w, h * 0.5); ctx.stroke();
      ctx.fillStyle = '#334155'; ctx.fillRect(0, h * 0.78, w, h * 0.22);
      ctx.fillStyle = '#eab308'; ctx.fillRect(0, h * 0.76, w, 6);
    }, 4, 1),
    bunkerConcrete: makeTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#5c646d'; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) {
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.09)';
        ctx.fillRect(Math.random() * w, Math.random() * h, 3, 3);
      }
      ctx.strokeStyle = 'rgba(15,23,42,0.38)'; ctx.lineWidth = 3;
      for (let y = 0; y < h; y += 64) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(15,23,42,0.45)';
      for (let y = 32; y < h; y += 64) {
        for (let x = 32; x < w; x += 64) {
          ctx.beginPath(); ctx.arc(x, y, 3.5, 0, Math.PI * 2); ctx.fill();
        }
      }
    }, 3, 2),
    brickWindow: makeTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#7c2d12'; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(214,211,209,0.55)'; ctx.lineWidth = 2;
      for (let y = 0; y < h; y += 24) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
        const off = (y / 24) % 2 === 0 ? 0 : 24;
        for (let x = off; x < w; x += 48) {
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 24); ctx.stroke();
        }
      }
      const drawWin = (wx, wy, lit) => {
        ctx.fillStyle = '#334155'; ctx.fillRect(wx - 4, wy - 4, 56, 68);
        ctx.fillStyle = lit ? '#fde68a' : '#1e293b'; ctx.fillRect(wx, wy, 48, 58);
        ctx.fillStyle = lit ? 'rgba(255,255,255,0.45)' : 'rgba(148,163,184,0.18)';
        ctx.fillRect(wx + 4, wy + 4, 18, 22);
        ctx.fillStyle = '#475569';
        ctx.fillRect(wx + 22, wy, 4, 58); ctx.fillRect(wx, wy + 27, 48, 4);
        ctx.fillStyle = '#94a3b8'; ctx.fillRect(wx - 6, wy + 58, 60, 7);
      };
      drawWin(34, 34, true);
      drawWin(162, 34, false);
      drawWin(34, 148, false);
      drawWin(162, 148, true);
    }, 2, 1),
    containerGreen: makeTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#3f5336'; ctx.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 16) {
        ctx.fillStyle = 'rgba(0,0,0,0.24)'; ctx.fillRect(x, 0, 5, h);
        ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(x + 5, 0, 3, h);
      }
      ctx.fillStyle = 'rgba(254,240,138,0.82)'; ctx.font = 'bold 24px sans-serif';
      ctx.fillText('SUPPLY-B', 18, 62);
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, h - 18, w, 18);
    }, 1, 1),
    sandbag: makeTex(128, 128, (ctx, w, h) => {
      ctx.fillStyle = '#9c845d'; ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 32) {
        const off = (y / 32) % 2 === 0 ? 0 : 32;
        for (let x = -32 + off; x < w + 32; x += 64) {
          ctx.fillStyle = '#b1976d'; ctx.fillRect(x + 3, y + 3, 58, 26);
          ctx.strokeStyle = '#5c4b32'; ctx.lineWidth = 3; ctx.strokeRect(x + 2, y + 2, 60, 28);
        }
      }
      for (let i = 0; i < 300; i++) {
        ctx.fillStyle = 'rgba(60,45,25,0.12)';
        ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
      }
    }, 2, 1),
    ventDuct: makeTex(128, 128, (ctx, w, h) => {
      ctx.fillStyle = '#475569'; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 6; ctx.strokeRect(3, 3, w - 6, h - 6);
      for (let y = 16; y < h - 12; y += 14) {
        ctx.fillStyle = '#0f172a'; ctx.fillRect(12, y, w - 24, 7);
        ctx.fillStyle = '#64748b'; ctx.fillRect(12, y + 7, w - 24, 3);
      }
    }, 1, 1),
    barrelRed: makeTex(128, 128, (ctx, w, h) => {
      ctx.fillStyle = '#991b1b'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#e5e7eb'; ctx.fillRect(0, 46, w, 28);
      ctx.fillStyle = '#7f1d1d'; ctx.fillRect(0, 36, w, 6); ctx.fillRect(0, 82, w, 6);
      ctx.fillStyle = '#111827'; ctx.font = 'bold 14px monospace';
      ctx.fillText('FLAMMABLE', 16, 65);
    }, 1, 1),
    barrelBlue: makeTex(128, 128, (ctx, w, h) => {
      ctx.fillStyle = '#1d4ed8'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#facc15'; ctx.fillRect(0, 48, w, 22);
      ctx.fillStyle = '#1e3a8a'; ctx.fillRect(0, 36, w, 6); ctx.fillRect(0, 82, w, 6);
    }, 1, 1),
    teamRedSign: makeTex(256, 64, (ctx, w, h) => {
      ctx.fillStyle = '#111827'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#dc2626'; ctx.fillRect(0, 0, w, 8); ctx.fillRect(0, h - 8, w, 8);
      ctx.fillStyle = '#fca5a5'; ctx.font = 'bold 28px sans-serif';
      ctx.fillText('RED BASE ▸', 42, 43);
    }, 1, 1),
    teamBlueSign: makeTex(256, 64, (ctx, w, h) => {
      ctx.fillStyle = '#111827'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#2563eb'; ctx.fillRect(0, 0, w, 8); ctx.fillRect(0, h - 8, w, 8);
      ctx.fillStyle = '#93c5fd'; ctx.font = 'bold 28px sans-serif';
      ctx.fillText('BLUE BASE ▸', 34, 43);
    }, 1, 1),
    wantedPoster: makeTex(128, 128, (ctx, w, h) => {
      ctx.fillStyle = '#e7dec8'; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#78350f'; ctx.lineWidth = 5; ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.fillStyle = '#991b1b'; ctx.font = 'bold 20px sans-serif'; ctx.fillText('WANTED', 20, 30);
      ctx.fillStyle = '#1f2937'; ctx.fillRect(32, 38, 64, 54);
      ctx.fillStyle = '#cbd5e1'; ctx.beginPath(); ctx.arc(64, 58, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(46, 74, 36, 16);
      ctx.fillStyle = '#451a03'; ctx.font = 'bold 12px monospace'; ctx.fillText('SECTOR-02', 28, 112);
    }, 1, 1),
    cageMesh: makeTex(128, 128, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(148,163,184,0.65)'; ctx.lineWidth = 3;
      for (let i = -h; i < w + h; i += 22) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + h, h); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i - h, h); ctx.stroke();
      }
      ctx.strokeStyle = '#475569'; ctx.lineWidth = 8; ctx.strokeRect(2, 2, w - 4, h - 4);
    }, 4, 2),
    concrete: makeTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#64748b'; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) {
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
        ctx.fillRect(Math.random() * w, Math.random() * h, 4, 4);
      }
      ctx.strokeStyle = 'rgba(0,0,0,0.16)'; ctx.lineWidth = 2;
      ctx.strokeRect(2, 2, w - 4, h - 4);
    }, 10, 12),
    containerRed: makeTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#991b1b'; ctx.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 16) {
        ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(x, 0, 5, h);
        ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(x + 5, 0, 3, h);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.78)'; ctx.font = 'bold 28px sans-serif';
      ctx.fillText('SS-04', 24, 62);
    }, 1, 1),
    containerBlue: makeTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#1e3a8a'; ctx.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 16) {
        ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(x, 0, 5, h);
        ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(x + 5, 0, 3, h);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.78)'; ctx.font = 'bold 26px sans-serif';
      ctx.fillText('K-ARMY', 20, 62);
    }, 1, 1),
    brick: makeTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#7c2d12'; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#d6d3d1'; ctx.lineWidth = 3;
      for (let y = 0; y < h; y += 32) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
        const off = (y / 32) % 2 === 0 ? 0 : 32;
        for (let x = off; x < w; x += 64) {
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 32); ctx.stroke();
        }
      }
    }, 3, 2),
    wood: makeTex(128, 128, (ctx, w, h) => {
      ctx.fillStyle = '#854d0e'; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#422006'; ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, w - 6, h - 6);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w, h); ctx.moveTo(w, 0); ctx.lineTo(0, h); ctx.stroke();
    }, 1, 1),
    hazard: makeTex(128, 128, (ctx, w, h) => {
      ctx.fillStyle = '#eab308'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#111827';
      for (let i = -h; i < w + h; i += 32) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 16, 0); ctx.lineTo(i - 48, h); ctx.lineTo(i - 64, h); ctx.closePath(); ctx.fill();
      }
    }, 1, 3),
    bulletHole: makeTex(64, 64, (ctx, w, h) => {
      const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 26);
      g.addColorStop(0, 'rgba(5,5,5,0.96)');
      g.addColorStop(0.45, 'rgba(35,35,35,0.78)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }, 1, 1),
    knifeSlash: makeTex(64, 64, (ctx, w, h) => {
      ctx.save(); ctx.translate(32, 32); ctx.rotate(-0.65);
      const g = ctx.createLinearGradient(-28, 0, 28, 0);
      g.addColorStop(0, 'rgba(15,15,15,0)');
      g.addColorStop(0.25, 'rgba(15,15,15,0.9)');
      g.addColorStop(0.5, 'rgba(210,220,235,0.88)');
      g.addColorStop(0.75, 'rgba(15,15,15,0.9)');
      g.addColorStop(1, 'rgba(15,15,15,0)');
      ctx.fillStyle = g; ctx.fillRect(-28, -2.5, 56, 5);
      ctx.restore();
    }, 1, 1),
    // M4A1 KAC RAS ribbed handguard texture
    m4Handguard: makeTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#181c22'; ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 14) {
        ctx.fillStyle = '#0d1015'; ctx.fillRect(0, y, w, 5);
        ctx.fillStyle = '#2c333f'; ctx.fillRect(0, y + 5, w, 3);
      }
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(0, 0, 18, h); ctx.fillRect(w - 18, 0, 18, h);
    }, 1, 1),
    // Colt M1911A1 blued steel slide with rear vertical serrations & rollmarks
    m1911Slide: makeTex(256, 128, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#2a3547'); g.addColorStop(0.5, '#19212e'); g.addColorStop(1, '#101620');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      // Rear vertical cocking serrations
      for (let x = 186; x < 238; x += 6) {
        ctx.fillStyle = 'rgba(0,0,0,0.72)'; ctx.fillRect(x, 10, 3, h - 20);
        ctx.fillStyle = 'rgba(180,205,235,0.22)'; ctx.fillRect(x + 3, 10, 1.5, h - 20);
      }
      // Subtle factory rollmark lines
      ctx.fillStyle = 'rgba(185,205,225,0.28)';
      ctx.font = 'bold 9px monospace';
      ctx.fillText('COLT AUTOMATIC CAL .45', 38, 56);
      ctx.font = '7px monospace';
      ctx.fillText('PATENTED APR 20 1897', 42, 70);
    }, 1, 1),
    // Colt M1911A1 classic checkered walnut double-diamond wood grip
    m1911Grip: makeTex(128, 256, (ctx, w, h) => {
      ctx.fillStyle = '#5c2c18'; ctx.fillRect(0, 0, w, h);
      // Wood grain streaks
      for (let i = 0; i < 40; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(35,14,6,0.25)' : 'rgba(130,68,38,0.18)';
        ctx.fillRect(Math.random() * w, 0, 2 + Math.random() * 4, h);
      }
      // Crisp diamond checkering
      ctx.strokeStyle = 'rgba(26,10,4,0.68)'; ctx.lineWidth = 1.6;
      for (let i = -h; i < w + h; i += 9) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + h * 0.6, h); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i - h * 0.6, h); ctx.stroke();
      }
      // Double-diamond smooth mahogany bosses + grip screws
      const drawDiamond = (cx, cy) => {
        ctx.fillStyle = '#6c351d';
        ctx.beginPath();
        ctx.moveTo(cx, cy - 26); ctx.lineTo(cx + 22, cy); ctx.lineTo(cx, cy + 26); ctx.lineTo(cx - 22, cy);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#331509'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#1b2028';
        ctx.beginPath(); ctx.arc(cx, cy, 8, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#64748b'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(cx - 6, cy - 2); ctx.lineTo(cx + 6, cy + 2); ctx.stroke();
      };
      drawDiamond(w * 0.5, h * 0.23);
      drawDiamond(w * 0.5, h * 0.77);
      ctx.strokeStyle = '#3b190b'; ctx.lineWidth = 6; ctx.strokeRect(3, 3, w - 6, h - 6);
    }, 1, 1),
    // M67 Frag Grenade olive drab spherical body with yellow stenciled band
    m67Body: makeTex(512, 256, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#445339'); g.addColorStop(0.5, '#4f6043'); g.addColorStop(1, '#3b4831');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 650; i++) {
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
        ctx.fillRect(Math.random() * w, Math.random() * h, 3, 3);
      }
      ctx.fillStyle = '#c8be4e';
      ctx.font = 'bold 20px monospace';
      ctx.fillText('GRENADE HAND FRAG DELAY   COMP B', 18, 126);
      ctx.font = 'bold 16px monospace';
      ctx.fillText('LOT-00L05-03   M67   COMP B', 34, 152);
    }, 1, 1),
    // M84 Stun Grenade perforated cylinder with green center band & alpha vent cutouts
    m84Shell: makeTex(512, 256, (ctx, w, h) => {
      ctx.fillStyle = '#3b4236'; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 500; i++) {
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.07)';
        ctx.fillRect(Math.random() * w, Math.random() * h, 4, 4);
      }
      // Bright green center identification band (matching photo)
      ctx.fillStyle = '#3ea15c';
      ctx.fillRect(0, 86, w, 84);
      // Slight wear scuffs on green band
      ctx.fillStyle = 'rgba(59,66,54,0.35)';
      for (let i = 0; i < 36; i++) {
        ctx.fillRect(Math.random() * w, 86 + Math.random() * 80, 12, 4);
      }
      // 3 horizontal rows x 6 columns of circular vent holes (bevel ring + alpha punch-out)
      const rows = [46, 128, 210];
      const cols = 6;
      for (const ry of rows) {
        for (let c = 0; c < cols; c++) {
          const rx = (c + 0.5) * (w / cols);
          ctx.beginPath(); ctx.arc(rx, ry, 23, 0, Math.PI * 2);
          ctx.fillStyle = '#1f241c'; ctx.fill();
        }
      }
      ctx.globalCompositeOperation = 'destination-out';
      for (const ry of rows) {
        for (let c = 0; c < cols; c++) {
          const rx = (c + 0.5) * (w / cols);
          ctx.beginPath(); ctx.arc(rx, ry, 18.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalCompositeOperation = 'source-over';
    }, 1, 1),
    // M84 upper hexagonal nut stencil
    m84HexTop: makeTex(256, 64, (ctx, w, h) => {
      ctx.fillStyle = '#394034'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(195,205,185,0.45)';
      ctx.font = 'bold 12px monospace';
      ctx.fillText('STUN GRENADE', 18, 30);
      ctx.fillText('S/N 001677', 150, 30);
      ctx.font = 'bold 10px monospace';
      ctx.fillText('M84 FLASH', 26, 46);
    }, 1, 1)
  };

  const MAT = {
    gunmetal: new THREE.MeshStandardMaterial({ color: 0x262b33, metalness: 0.78, roughness: 0.34 }),
    polymer: new THREE.MeshStandardMaterial({ color: 0x181b20, metalness: 0.15, roughness: 0.75 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.88, roughness: 0.25 }),
    awmGreen: new THREE.MeshStandardMaterial({ color: 0x4b5d3b, metalness: 0.12, roughness: 0.72 }),
    walnut: new THREE.MeshStandardMaterial({ color: 0x6b3e26, metalness: 0.08, roughness: 0.65 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.88, roughness: 0.24 }),
    copper: new THREE.MeshStandardMaterial({ color: 0xb87333, metalness: 0.85, roughness: 0.28 }),
    glove: new THREE.MeshStandardMaterial({ color: 0x1f242c, roughness: 0.85 }),
    sleeve: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 }),
    redShell: new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 }),
    m4Metal: new THREE.MeshStandardMaterial({ color: 0x22272f, metalness: 0.78, roughness: 0.32 }),
    m4Dark: new THREE.MeshStandardMaterial({ color: 0x15181d, metalness: 0.28, roughness: 0.72 }),
    m4Handguard: new THREE.MeshStandardMaterial({ map: TEX.m4Handguard, metalness: 0.22, roughness: 0.68 }),
    m4Mag: new THREE.MeshStandardMaterial({ color: 0x2d343e, metalness: 0.82, roughness: 0.34 }),
    bluedSteel: new THREE.MeshStandardMaterial({ color: 0x1b2432, metalness: 0.88, roughness: 0.24 }),
    m1911Slide: new THREE.MeshStandardMaterial({ map: TEX.m1911Slide, metalness: 0.84, roughness: 0.26 }),
    m1911Grip: new THREE.MeshStandardMaterial({ map: TEX.m1911Grip, metalness: 0.06, roughness: 0.60 }),
    m67Body: new THREE.MeshStandardMaterial({ map: TEX.m67Body, metalness: 0.22, roughness: 0.68 }),
    m67Olive: new THREE.MeshStandardMaterial({ color: 0x4d5d40, metalness: 0.28, roughness: 0.66 }),
    m67Fuze: new THREE.MeshStandardMaterial({ color: 0x616c4a, metalness: 0.44, roughness: 0.54 }),
    m84Metal: new THREE.MeshStandardMaterial({ color: 0x394034, metalness: 0.52, roughness: 0.58 }),
    m84HexTop: new THREE.MeshStandardMaterial({ map: TEX.m84HexTop, metalness: 0.50, roughness: 0.58 }),
    m84Shell: new THREE.MeshStandardMaterial({ map: TEX.m84Shell, metalness: 0.48, roughness: 0.56, transparent: true, alphaTest: 0.45, side: THREE.DoubleSide }),
    decalBullet: new THREE.MeshBasicMaterial({ map: TEX.bulletHole, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
    decalSlash: new THREE.MeshBasicMaterial({ map: TEX.knifeSlash, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
  };

    window.SS3D.TEX = TEX;
    window.SS3D.MAT = MAT;
    return { TEX, MAT };
  };
})();
