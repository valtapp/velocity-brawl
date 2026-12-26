(function () {
  "use strict";

  const OFF = {
    BATTLE_GET_OWN_CHARACTER: 0x10AD684,
    GAMEOBJ_TEAM_FIELD: 0x40,
    CHAR_RADIUS_OFFSET: 0x2AC,
    CHAR_SPEED_OFFSET: 0x26C,
    PROJ_NAME_PTR_OFFSET: 0x68,

    BATTLE_TICK: 0x10AB670,
    GAMEOBJ_GET_DATA: 0xFD9F1C,
    GAMEOBJ_GET_X: 0xFDA2D4,
    GAMEOBJ_GET_Y: 0xFDA2DC,
    GAMEOBJ_GET_GLOBAL_ID: 0xFDA280,
    BATTLE_GET_OWN_TEAM: 0x10AD2DC,
    PROJECTILE_DATA_GET_SPEED: 0xF665AC,
    PROJECTILE_DATA_GET_RADIUS: 0xF665BC,
    BATTLESCREEN_UPDATE_MOVE_INPUT: 0xC3C0E0,
    PROJECTILE_ANGLE_FIELD: 0x214,
  };

  const GET_DATA_NAME_ADDR = 0xF1FCC8;
  const PROJECTILE_SPAWN_ADDR = 0xFEDE44;
  const MAP_FLIP_FLAG_OFFSET = 0x151A0B0;

  const DIRECTION_SAMPLES = 21;
  const ARRIVE_RADIUS = 10;
  const EXTRA_REACH = 80;
  const DEG2RAD = Math.PI / 180;

  let enabled = false;
  let installed = false;
  let base = null;
  let getDataName = null;
  let natives = null;
  let ownTeam = -1;
  let battle = null;
  let escapeTarget = null;
  let joystick = null;
  let hookListeners = [];
  let mapFlipByte = -1;
  let debug = false;

  const entries = new Map();

  function nowMs() { return Date.now(); }

  function readGameString(strPtr) {
    if (!strPtr || strPtr.isNull()) return "Unknown";
    try {
      const len = strPtr.add(4).readU32();
      if (len > 0 && len < 128) {
        const chars = strPtr.add(8).readPointer();
        if (!chars.isNull()) {
          const s = chars.readUtf8String(len);
          if (s) return s;
        }
      }
    } catch (_) {}
    return "Unknown";
  }

  function lookupProjectileRange(name) {
    if (!name) return 0;
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = (Math.imul(hash, 31) + name.charCodeAt(i)) | 0;
    }
    switch (hash) {
      case 1352659647: return 2700;
      case 1307244879: return 2700;
      case 1901434923: return 3300;
      case 765122235:  return 3300;
      case 1597951196: return 3300;
      case -2024348200: return 3300;
      case 2058461370: return 3000;
      case -1558156728: return 3000;
      case -1097215834: return 2700;
      case -1332090989: return 2700;
      case 338796632:  return 3000;
      case -833065936: return 3000;
      case -2024259143: return 2700;
      case 2049403589: return 3000;
      case 448109873:  return 1000;
      case 966964125:  return 1000;
      case 374589381:  return 3595;
      case -546604495: return 5000;
      case -582987036: return 2000;
      case -1589318333: return 2800;
      case -832841694: return 2700;
      case 1060031415: return 2700;
      case 1772689845: return 2700;
      case -1395393162: return 2900;
      case 761734665:  return 2400;
      case 331066436:  return 3000;
      case 1698629424: return 3200;
      case 468885531:  return 3000;
      case 1315193448: return 2900;
      case 1336404820: return 4000;
      case 119357850:  return 4000;
      case -1497253087: return 2600;
      case 551166117:  return 2600;
      case 421347241:  return 2600;
      case -1020339399: return 3000;
      case 651498435:  return 1500;
      case 1899713446: return 2800;
      case -372783594: return 2300;
      case -429233223: return 1000;
      case 1179748175: return 2500;
      case -1978658446: return 2500;
      case -541736846: return 2000;
      case 539832610:  return 2000;
      case 856866552:  return 3000;
      case -882442208: return 3000;
      case -877504944: return 3000;
      case 1634133536: return 3000;
      case -898325356: return 2300;
      case -1423747200: return 2500;
      case 2041177656: return 2900;
      case 184513030:  return 2800;
      case 184513031:  return 2800;
      case 184513032:  return 2800;
      case -1266011612: return 2700;
      case 274696410:  return 2700;
      case 1359952164: return 2700;
      case -1228322610: return 2000;
      case 190792891:  return 2500;
      case -952968846: return 2500;
      case -142532784: return 2000;
      case -1789616893: return 2600;
      case -3892103:   return 2700;
      case -805881854: return 2500;
      case 1978743698: return 2500;
      case 2084876387: return 2500;
    }
    return 0;
  }

  function minClearance(relX, relY, velX, velY, duration, radius) {
    const speedSq = velX * velX + velY * velY;
    if (speedSq < 1e-10) return Math.sqrt(relX * relX + relY * relY) - radius;
    const closestTime = -(relX * velX + relY * velY) / speedSq;
    let t;
    if (closestTime < 0) t = 0;
    else if (closestTime > duration) t = duration;
    else t = closestTime;
    const cx = relX + velX * t;
    const cy = relY + velY * t;
    return Math.sqrt(cx * cx + cy * cy) - radius;
  }

  function chooseEscapePoint(snapshots, x, y, radius, speed, samples) {
    const threats = [];
    for (let i = 0; i < snapshots.length; i++) {
      const s = snapshots[i];
      const vx = Math.cos(s.heading) * s.speed;
      const vy = Math.sin(s.heading) * s.speed;
      const timeLeft = s.speed > 0 ? Math.max(0, (s.range - s.travelled) / s.speed) : 0;
      threats.push({
        relX: x - s.x, relY: y - s.y,
        velX: vx, velY: vy,
        timeLeft, combinedRadius: s.radius + radius,
      });
    }
    let bestClear = -Infinity;
    let bestAngle = 0;
    for (let d = 0; d < samples; d++) {
      const ang = (d / samples) * 2 * Math.PI;
      const cs = Math.cos(ang), sn = Math.sin(ang);
      let minClear = Infinity;
      for (let ti = 0; ti < threats.length; ti++) {
        const t = threats[ti];
        const clear = minClearance(
          t.relX, t.relY,
          cs * speed - t.velX,
          sn * speed - t.velY,
          t.timeLeft,
          t.combinedRadius
        );
        if (clear < minClear) minClear = clear;
      }
      if (minClear > bestClear) {
        bestClear = minClear;
        bestAngle = Math.atan2(sn, cs);
      }
    }
    return bestAngle * 180 / Math.PI;
  }

  function updateEscapeTarget() {
    const ownCharacter = natives.readMemory(base + OFF.BATTLE_GET_OWN_CHARACTER, "pointer");
    if (!ownCharacter || ownCharacter.isNull()) return;

    const ownTeamId = natives.readMemory(ownCharacter + OFF.CHAR_SPEED_OFFSET + 0x238, "int");
    if (ownTeamId === -1) return;

    const ownX = natives.readMemory(ownCharacter + OFF.CHAR_SPEED_OFFSET + 0x240, "float");
    const ownY = natives.readMemory(ownCharacter + OFF.CHAR_SPEED_OFFSET + 0x244, "float");

    const snapshots = [];
    for (let i = 0; i < 10; i++) {
      const enemyCharacter = natives.readMemory(base + OFF.BATTLE_GET_OWN_CHARACTER + 0x10 * i, "pointer");
      if (!enemyCharacter || enemyCharacter.isNull()) continue;

      const enemyTeam = natives.readMemory(enemyCharacter + OFF.CHAR_SPEED_OFFSET + 0x238, "int");
      if (enemyTeam === ownTeamId) continue;

      const enemyX = natives.readMemory(enemyCharacter + OFF.CHAR_SPEED_OFFSET + 0x240, "float");
      const enemyY = natives.readMemory(enemyCharacter + OFF.CHAR_SPEED_OFFSET + 0x244, "float");

      const heading = natives.readMemory(enemyCharacter + OFF.CHAR_SPEED_OFFSET + 0x248, "float");
      const speed = natives.readMemory(enemyCharacter + OFF.CHAR_SPEED_OFFSET + 0x24C, "float");
      const range = lookupProjectileRange("Unknown");

      snapshots.push({
        x: enemyX, y: enemyY,
        heading: heading, speed: speed,
        range: range, travelled: 0,
      });
    }

    const escapeAngle = chooseEscapePoint(snapshots, ownX, ownY, 20, 30, DIRECTION_SAMPLES);
    escapeTarget = {
      x: ownX + Math.cos(escapeAngle * DEG2RAD) * 50,
      y: ownY + Math.sin(escapeAngle * DEG2RAD) * 50,
    };
  }

  function onBattleTick() {
    updateEscapeTarget();
    if (escapeTarget) {
      const ownCharacter = natives.readMemory(base + OFF.BATTLE_GET_OWN_CHARACTER, "pointer");
      if (!ownCharacter || ownCharacter.isNull()) return;

      const ownX = natives.readMemory(ownCharacter + OFF.CHAR_SPEED_OFFSET + 0x240, "float");
      const ownY = natives.readMemory(ownCharacter + OFF.CHAR_SPEED_OFFSET + 0x244, "float");

      const deltaX = escapeTarget.x - ownX;
      const deltaY = escapeTarget.y - ownY;
      const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);

      if (distance > ARRIVE_RADIUS) {
        const speed = natives.readMemory(ownCharacter + OFF.CHAR_SPEED_OFFSET + 0x26C, "float");
        const moveInput = natives.readMemory(base + OFF.BATTLESCREEN_UPDATE_MOVE_INPUT, "pointer");
        if (moveInput) {
          natives.writeMemory(moveInput + 0x10, deltaX / speed, "float");
          natives.writeMemory(moveInput + 0x14, deltaY / speed, "float");
        }
      }
    }
  }

  function onProjectileSpawn(proj) {
    const projNamePtr = natives.readMemory(proj + OFF.PROJ_NAME_PTR_OFFSET, "pointer");
    const projName = readGameString(projNamePtr);
    const projSpeed = natives.readMemory(proj + OFF.PROJECTILE_DATA_GET_SPEED, "float");
    const projRadius = natives.readMemory(proj + OFF.PROJECTILE_DATA_GET_RADIUS, "float");

    entries.set(projName, { speed: projSpeed, radius: projRadius });
  }

  function install() {
    if (installed) return;
    base = natives.getModuleBase("game.exe");
    getDataName = natives.getFunctionAddress(GET_DATA_NAME_ADDR);
    natives.hookFunction(getDataName, "before", (args) => {
      const dataPtr = args[0];
      const namePtr = natives.readMemory(dataPtr + OFF.PROJ_NAME_PTR_OFFSET, "pointer");
      const name = readGameString(namePtr);
      entries.set(name, { speed: 0, radius: 0 });
    });

    natives.hookFunction(PROJECTILE_SPAWN_ADDR, "after", (args) => {
      const proj = args[0];
      onProjectileSpawn(proj);
    });

    natives.hookFunction(OFF.BATTLE_TICK, "after", () => {
      onBattleTick();
    });

    installed = true;
  }

  function enable() {
    if (!enabled) {
      install();
      enabled = true;
    }
  }

  function disable() {
    if (enabled) {
      enabled = false;
    }
  }

  function toggle() {
    if (enabled) {
      disable();
    } else {
      enable();
    }
  }

  function setDebug(value) { debug = value; }
  function getDebug() { return debug; }
  function setMapFlipByte(value) { mapFlipByte = value; }
  function getMapFlipByte() { return mapFlipByte; }

  function addHookListener(listener) { hookListeners.push(listener); }
  function removeHookListener(listener) {
    const index = hookListeners.indexOf(listener);
    if (index !== -1) hookListeners.splice(index, 1);
  }
  function getHookListeners() { return hookListeners; }
  function getEntries() { return entries; }
  function getNowMs() { return nowMs(); }
  function getReadGameString(strPtr) { return readGameString(strPtr); }
  function getLookupProjectileRange(name) { return lookupProjectileRange(name); }
  function getMinClearance(relX, relY, velX, velY, duration, radius) {
    return minClearance(relX, relY, velX, velY, duration, radius);
  }
  function getChooseEscapePoint(snapshots, x, y, radius, speed, samples) {
    return chooseEscapePoint(snapshots, x, y, radius, speed, samples);
  }

  // Export API
  const API = {
    enable,
    disable,
    toggle,
    install,
    setDebug,
    getDebug,
    setMapFlipByte,
    getMapFlipByte,
    addHookListener,
    removeHookListener,
    getHookListeners,
    getEntries,
    getNowMs,
    getReadGameString,
    getLookupProjectileRange,
    getMinClearance,
    getChooseEscapePoint,
    updateEscapeTarget,
    onBattleTick,
    onProjectileSpawn,
    OFF,
  };

  // Auto-enable on load
  if (typeof natives !== "undefined" && natives) {
    enable();
  }

  // Expose globally
  if (typeof globalThis !== "undefined") {
    globalThis.AvoidProjectiles = API;
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = API;
  }
})();