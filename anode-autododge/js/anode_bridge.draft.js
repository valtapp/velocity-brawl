// anode_bridge.draft.js
// BROUILLON — NE PAS CHARGER TEL QUEL DANS L'APK.
// Montre comment le script du mod (QuickJS + Frida) appellerait le moteur Anode
// une fois l'option "Anode" choisie dans Auto Dodge.
//
// Pré-requis dans l'APK (phase d'intégration, après validation) :
//   - lib/arm64-v8a/libanode_autododge.so (compilé depuis anode-autododge/)
//   - une clé de config pour le choix du moteur, par ex. dodgeEngine: "velocity" | "anode"
//
// Le mod possède déjà un helper qui fait dlopen + dlsym (voir dans le script :
// "const dlopenFn = libc ? ... dlopen ..." autour de la ligne 683 du script extrait).

const AnodeBridge = (function () {
  let lib = null;
  let api = null;

  function load() {
    if (lib) return true;
    // chemin réel du .so extrait par Android (extractNativeLibs=true)
    const path =
      "/data/app/~~" /* à résoudre via ApplicationInfo.nativeLibraryDir */ +
      "/lib/arm64/libanode_autododge.so";
    // Le helper du mod (cf. sup) renvoie un objet avec findExportByName().
    lib = __loadNativeLibrary("libanode_autododge.so"); // helper existant du mod
    if (!lib) return false;
    const P = "pointer";
    api = {
      create: new NativeFunction(lib.getExportByName("anode_engine_create"), P, []),
      destroy: new NativeFunction(lib.getExportByName("anode_engine_destroy"), "void", [P]),
      setMap: new NativeFunction(lib.getExportByName("anode_engine_set_map"), "int", [
        P, "int", "int", "int", "int", "int", "int", P, P, "int", "int",
      ]),
      setOwn: new NativeFunction(lib.getExportByName("anode_engine_set_own"), "void", [
        P, "double", "double", "double", "double",
      ]),
      setBounds: new NativeFunction(lib.getExportByName("anode_engine_set_bounds"), "void", [
        P, "int", "double", "double", "double", "double",
      ]),
      setThreats: new NativeFunction(lib.getExportByName("anode_engine_set_threats"), "int", [
        P, P, "int", P, "int", "int",
      ]),
      plan: new NativeFunction(lib.getExportByName("anode_engine_plan"), "int", [
        P, P, "int", "int",
      ]),
      hasResult: new NativeFunction(lib.getExportByName("anode_engine_has_result"), "int", [P]),
      resX: new NativeFunction(lib.getExportByName("anode_engine_result_x"), "double", [P]),
      resY: new NativeFunction(lib.getExportByName("anode_engine_result_y"), "double", [P]),
      resHit: new NativeFunction(lib.getExportByName("anode_engine_result_hit_tick"), "double", [P]),
      resMode: new NativeFunction(lib.getExportByName("anode_engine_result_mode"), "int", [P]),
    };
    return true;
  }

  // Example d'utilisation par l'autododge (Anode sélectionné) :
  //   const a = AnodeBridge.create();
  //   AnodeBridge.update(a, world);   // world = données lues par le mod (voir INTEGRATION.md)
  //   const p = AnodeBridge.target(a); // -> {x, y} point cible à suivre
  function create() {
    if (!load()) return null;
    return api.create();
  }

  // world :
  //   tilesX, tilesY, originX, originY, strideX, strideY,
  //   tileFlags (ArrayBuffer de tilesX*tilesY octets),
  //   subtileMasks (ArrayBuffer de strideX*strideY uint16),
  //   ownX, ownY, speed, radius,
  //   threats: Float64Array (14 doubles par projectile),
  //   areas: Float64Array (9 doubles par zone) ou null,
  //   horizon: nombre de ticks (<= 40)
  function update(handle, world) {
    if (!api || !handle) return 0;
    const flags = Memory.alloc(world.tileFlags.byteLength);
    flags.writeByteArray(world.tileFlags);
    const masks = Memory.alloc(world.subtileMasks.byteLength);
    masks.writeByteArray(world.subtileMasks);
    api.setMap(
      handle, world.tilesX, world.tilesY, world.originX, world.originY,
      world.strideX, world.strideY, flags, masks, 1, 1,
    );
    api.setOwn(handle, world.ownX, world.ownY, world.speed, world.radius);
    api.setBounds(handle, 0, 0, 0, 0, 0);
    let threatsPtr = NULL;
    let areasPtr = NULL;
    if (world.threats && world.threats.length) {
      threatsPtr = Memory.alloc(world.threats.byteLength);
      threatsPtr.writeByteArray(world.threats);
    }
    if (world.areas && world.areas.length) {
      areasPtr = Memory.alloc(world.areas.byteLength);
      areasPtr.writeByteArray(world.areas);
    }
    const areaCount = world.areas ? world.areas.length / 9 : 0;
    api.setThreats(
      handle, threatsPtr, world.threats ? world.threats.length / 14 : 0,
      areasPtr, areaCount, world.horizon || 20,
    );
    // route candidate : à fournir depuis les routes du mod (format 288 octets décrit dans INTEGRATION.md)
    const routes = Memory.alloc(288 * (world.candidates ? world.candidates.length : 0));
    if (world.candidates) {
      for (let i = 0; i < world.candidates.length; i++) {
        routes.add(i * 288).writeByteArray(world.candidates[i]);
      }
    }
    return api.plan(handle, routes, world.candidates ? world.candidates.length : 0, 1);
  }

  function target(handle) {
    if (!api || !handle || !api.hasResult(handle)) return null;
    return {
      x: api.resX(handle),
      y: api.resY(handle),
      hitTick: api.resHit(handle),
      mode: api.resMode(handle),
    };
  }

  return { create, update, target, destroy: (h) => api && api.destroy(h) };
})();
