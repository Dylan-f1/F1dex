/**
 * Piste résidente : copie de l'objet piste du JS, sur laquelle tournent les noyaux du décor (lib/noyau.js).
 */
export class PisteNoyau {
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        PisteNoyauFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_pistenoyau_free(ptr, 0);
    }
    /**
     * `blocked` de lib/circuit-features.js.
     * @param {number} index
     * @param {number} sign
     * @param {Float64Array | number[]} offsets
     * @param {number} clearance
     * @returns {boolean}
     */
    equipement_bloque(index, sign, offsets, clearance) {
        const val2 = +index;
        const val3 = +sign;
        const val4 = +clearance;
        const ptr0 = passArrayF64ToWasm0(offsets, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.pistenoyau_equipement_bloque(this.__wbg_ptr, val2, val3, ptr0, len0, val4);
        return ret !== 0;
    }
    /**
     * Boucle principale de la grille du terrain (lib/terrain.js) : `columns * rows` valeurs, puis autant de
     * distances. Sans tunnel : `tunnel_from > tunnel_to`.
     * @param {number} min_x
     * @param {number} min_z
     * @param {number} cell
     * @param {number} columns
     * @param {number} rows
     * @param {boolean} street
     * @param {number} tunnel_from
     * @param {number} tunnel_to
     * @returns {Float64Array}
     */
    grille_terrain(min_x, min_z, cell, columns, rows, street, tunnel_from, tunnel_to) {
        const ret = wasm.pistenoyau_grille_terrain(this.__wbg_ptr, min_x, min_z, cell, columns, rows, street, tunnel_from, tunnel_to);
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * `points` à plat [x0, z0, …] ; `heights` = altitudes du relief aux points, vide si la piste est plate.
     * @param {Float64Array | number[]} points
     * @param {Float64Array | number[]} cumulative
     * @param {Float64Array | number[]} curvature
     * @param {number} length
     * @param {number} width
     * @param {number} spacing
     * @param {Float64Array | number[]} heights
     */
    constructor(points, cumulative, curvature, length, width, spacing, heights) {
        const val5 = +length;
        const val6 = +width;
        const val7 = +spacing;
        let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3;
        try {
            ptr0 = passArrayF64ToWasm0(points, wasm.__wbindgen_malloc);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArrayF64ToWasm0(cumulative, wasm.__wbindgen_malloc);
            len1 = WASM_VECTOR_LEN;
            ptr2 = passArrayF64ToWasm0(curvature, wasm.__wbindgen_malloc);
            len2 = WASM_VECTOR_LEN;
            ptr3 = passArrayF64ToWasm0(heights, wasm.__wbindgen_malloc);
            len3 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr3) { wasm.__wbindgen_free(ptr3, len3 * 8, 8); }
            if (ptr2) { wasm.__wbindgen_free(ptr2, len2 * 8, 8); }
            if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 8, 8); }
            if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 8, 8); }
            throw e;
        }
        const ret = wasm.pistenoyau_new(ptr0, len0, ptr1, len1, ptr2, len2, val5, val6, val7, ptr3, len3);
        this.__wbg_ptr = ret;
        PisteNoyauFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * `makeNearest(track)(x, z, limit)` de lib/circuit-scenery.js.
     * @param {number} x
     * @param {number} z
     * @param {number} limit
     * @returns {number}
     */
    plus_proche(x, z, limit) {
        const ret = wasm.pistenoyau_plus_proche(this.__wbg_ptr, x, z, limit);
        return ret;
    }
    /**
     * Boucle intérieure de `blocked` de lib/pit-lane.js.
     * @param {number} index
     * @param {number} sign
     * @param {number} p
     * @param {number} need
     * @returns {boolean}
     */
    voie_bloquee(index, sign, p, need) {
        const ret = wasm.pistenoyau_voie_bloquee(this.__wbg_ptr, index, sign, p, need);
        return ret !== 0;
    }
}
if (Symbol.dispose) PisteNoyau.prototype[Symbol.dispose] = PisteNoyau.prototype.free;

/**
 * Polygone résident (port, tunnel) : `inPolygon` et `edgeDistance` de lib/harbour.js.
 */
export class PolygoneNoyau {
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        PolygoneNoyauFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_polygonenoyau_free(ptr, 0);
    }
    /**
     * @param {number} x
     * @param {number} z
     * @returns {boolean}
     */
    dedans(x, z) {
        const ret = wasm.polygonenoyau_dedans(this.__wbg_ptr, x, z);
        return ret !== 0;
    }
    /**
     * @param {number} x
     * @param {number} z
     * @returns {number}
     */
    distance_bord(x, z) {
        const ret = wasm.polygonenoyau_distance_bord(this.__wbg_ptr, x, z);
        return ret;
    }
    /**
     * `sommets` à plat [x0, z0, x1, z1, …].
     * @param {Float64Array | number[]} sommets
     */
    constructor(sommets) {
        const ptr0 = passArrayF64ToWasm0(sommets, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.polygonenoyau_new(ptr0, len0);
        this.__wbg_ptr = ret;
        PolygoneNoyauFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
}
if (Symbol.dispose) PolygoneNoyau.prototype[Symbol.dispose] = PolygoneNoyau.prototype.free;

/**
 * Tracé construit, gardé dans la mémoire du WASM. Le JS lit ses tableaux (copies) puis appelle `free()`.
 */
export class Trace {
    static __wrap(ptr) {
        const obj = Object.create(Trace.prototype);
        obj.__wbg_ptr = ptr;
        TraceFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        TraceFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_trace_free(ptr, 0);
    }
    /**
     * [minX, maxX, minZ, maxZ, radius].
     * @returns {Float64Array}
     */
    bounds() {
        const ret = wasm.trace_bounds(this.__wbg_ptr);
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * @returns {boolean}
     */
    get clockwise() {
        const ret = wasm.trace_clockwise(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * Abscisses curvilignes : `points().length / 2 + 1` valeurs, la dernière est la longueur du tour.
     * @returns {Float64Array}
     */
    cumulative() {
        const ret = wasm.trace_cumulative(this.__wbg_ptr);
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * @returns {Float64Array}
     */
    curvature() {
        const ret = wasm.trace_curvature(this.__wbg_ptr);
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * @returns {number}
     */
    get length() {
        const ret = wasm.trace_length(this.__wbg_ptr);
        return ret;
    }
    /**
     * [x, z] du décalage retiré, ou tableau vide pour le circuit fictif.
     * @returns {Float64Array}
     */
    origin() {
        const ret = wasm.trace_origin(this.__wbg_ptr);
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * Points à plat : [x0, z0, x1, z1, …].
     * @returns {Float64Array}
     */
    points() {
        const ret = wasm.trace_points(this.__wbg_ptr);
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * @returns {Float64Array}
     */
    relief_bend() {
        const ret = wasm.trace_relief_bend(this.__wbg_ptr);
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * [min, max] du relief, ou tableau vide.
     * @returns {Float64Array}
     */
    relief_bornes() {
        const ret = wasm.trace_relief_bornes(this.__wbg_ptr);
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * Relief (lib/relief.js) : `false` si la piste est plate ou le profil inutilisable.
     * @returns {boolean}
     */
    get relief() {
        const ret = wasm.trace_relief(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {Float64Array}
     */
    relief_grade() {
        const ret = wasm.trace_relief_grade(this.__wbg_ptr);
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * @returns {Float64Array}
     */
    relief_heights() {
        const ret = wasm.trace_relief_heights(this.__wbg_ptr);
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * @returns {number}
     */
    get spacing() {
        const ret = wasm.trace_spacing(this.__wbg_ptr);
        return ret;
    }
}
if (Symbol.dispose) Trace.prototype[Symbol.dispose] = Trace.prototype.free;

/**
 * Repères d'une voie des stands : `nearLane` de lib/pit-lane.js.
 */
export class ZoneNoyau {
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        ZoneNoyauFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_zonenoyau_free(ptr, 0);
    }
    /**
     * `reperes` à plat [x0, z0, half0, x1, …].
     * @param {Float64Array | number[]} reperes
     */
    constructor(reperes) {
        const ptr0 = passArrayF64ToWasm0(reperes, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.zonenoyau_new(ptr0, len0);
        this.__wbg_ptr = ret;
        ZoneNoyauFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * @param {number} x
     * @param {number} z
     * @param {number} margin
     * @returns {boolean}
     */
    proche(x, z, margin) {
        const ret = wasm.zonenoyau_proche(this.__wbg_ptr, x, z, margin);
        return ret !== 0;
    }
}
if (Symbol.dispose) ZoneNoyau.prototype[Symbol.dispose] = ZoneNoyau.prototype.free;

/**
 * `buildCircuitTrack` : `svg` = points SVG à plat [x0, y0, x1, y1, …] (dixièmes de mètre), `relief` = profil
 * d'altitudes (lib/relief-data.js) ou `undefined`. `undefined` si le tracé est inutilisable.
 * @param {Float64Array | number[]} svg
 * @param {Float64Array | number[] | null} [relief]
 * @returns {Trace | undefined}
 */
export function construire_circuit(svg, relief) {
    let ptr0, len0, ptr1, len1;
    try {
        ptr0 = passArrayF64ToWasm0(svg, wasm.__wbindgen_malloc);
        len0 = WASM_VECTOR_LEN;
        ptr1 = isLikeNone(relief) ? 0 : passArrayF64ToWasm0(relief, wasm.__wbindgen_malloc);
        len1 = WASM_VECTOR_LEN;
    } catch (e) {
        if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 8, 8); }
        if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 8, 8); }
        throw e;
    }
    const ret = wasm.construire_circuit(ptr0, len0, ptr1, len1);
    return ret === 0 ? undefined : Trace.__wrap(ret);
}

/**
 * `buildDriveTrack` : `controle` = points de contrôle à plat [x0, z0, …] en mètres.
 * @param {Float64Array | number[]} controle
 * @param {Float64Array | number[] | null} [relief]
 * @returns {Trace | undefined}
 */
export function construire_fictif(controle, relief) {
    let ptr0, len0, ptr1, len1;
    try {
        ptr0 = passArrayF64ToWasm0(controle, wasm.__wbindgen_malloc);
        len0 = WASM_VECTOR_LEN;
        ptr1 = isLikeNone(relief) ? 0 : passArrayF64ToWasm0(relief, wasm.__wbindgen_malloc);
        len1 = WASM_VECTOR_LEN;
    } catch (e) {
        if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 8, 8); }
        if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 8, 8); }
        throw e;
    }
    const ret = wasm.construire_fictif(ptr0, len0, ptr1, len1);
    return ret === 0 ? undefined : Trace.__wrap(ret);
}

/**
 * Version du noyau, pour vérifier dans la console que le bon `.wasm` est chargé.
 * @returns {string}
 */
export function version() {
    let deferred1_0;
    let deferred1_1;
    try {
        const ret = wasm.version();
        deferred1_0 = ret[0];
        deferred1_1 = ret[1];
        return getStringFromWasm0(ret[0], ret[1]);
    } finally {
        wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
    }
}
function __wbg_get_imports() {
    const import0 = {
        __proto__: null,
        __wbg___wbindgen_throw_4c88d8bf264fd984: function(arg0, arg1) {
            throw new Error(getStringFromWasm0(arg0, arg1));
        },
        __wbindgen_init_externref_table: function() {
            const table = wasm.__wbindgen_externrefs;
            table.set(0, undefined);
            table.set(1024, undefined);
            table.set(1025, null);
            table.set(1026, true);
            table.set(1027, false);
        },
    };
    return {
        __proto__: null,
        "./paddock_noyau_bg.js": import0,
    };
}

const PisteNoyauFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_pistenoyau_free(ptr, 1));
const PolygoneNoyauFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_polygonenoyau_free(ptr, 1));
const TraceFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_trace_free(ptr, 1));
const ZoneNoyauFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_zonenoyau_free(ptr, 1));

function getArrayF64FromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return getFloat64ArrayMemory0().subarray(ptr / 8, ptr / 8 + len);
}

let cachedFloat64ArrayMemory0 = null;
function getFloat64ArrayMemory0() {
    if (cachedFloat64ArrayMemory0 === null || cachedFloat64ArrayMemory0.byteLength === 0) {
        cachedFloat64ArrayMemory0 = new Float64Array(wasm.memory.buffer);
    }
    return cachedFloat64ArrayMemory0;
}

function getStringFromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return decodeText(getUint8ArrayMemory0().subarray(ptr, ptr + len));
}

let cachedUint8ArrayMemory0 = null;
function getUint8ArrayMemory0() {
    if (cachedUint8ArrayMemory0 === null || cachedUint8ArrayMemory0.byteLength === 0) {
        cachedUint8ArrayMemory0 = new Uint8Array(wasm.memory.buffer);
    }
    return cachedUint8ArrayMemory0;
}

function isLikeNone(x) {
    return x === undefined || x === null;
}

function passArrayF64ToWasm0(arg, malloc) {
    const ptr = malloc(arg.length * 8, 8) >>> 0;
    getFloat64ArrayMemory0().set(arg, ptr / 8);
    WASM_VECTOR_LEN = arg.length;
    return ptr;
}

let cachedTextDecoder = new TextDecoder('utf-8', { ignoreBOM: true });
cachedTextDecoder.decode();
const MAX_SAFARI_DECODE_BYTES = 2146435072;
let numBytesDecoded = 0;
function decodeText(bytes) {
    numBytesDecoded += bytes.length;
    if (numBytesDecoded >= MAX_SAFARI_DECODE_BYTES) {
        cachedTextDecoder = new TextDecoder('utf-8', { ignoreBOM: true });
        cachedTextDecoder.decode();
        numBytesDecoded = bytes.length;
    }
    return cachedTextDecoder.decode(bytes);
}

let WASM_VECTOR_LEN = 0;

let wasmModule, wasmInstance, wasm;
function __wbg_finalize_init(instance, module) {
    wasmInstance = instance;
    wasm = instance.exports;
    wasmModule = module;
    cachedFloat64ArrayMemory0 = null;
    cachedUint8ArrayMemory0 = null;
    wasm.__wbindgen_start();
    return wasm;
}

async function __wbg_load(module, imports) {
    if (typeof Response === 'function' && module instanceof Response) {
        if (!module.ok) {
            throw new Error(`failed to fetch Wasm: ${module.status} ${module.statusText} fetching '${module.url}'`);
        }

        if (typeof WebAssembly.instantiateStreaming === 'function') {
            try {
                return await WebAssembly.instantiateStreaming(module, imports);
            } catch (e) {
                const validResponse = expectedResponseType(module.type);

                if (validResponse && module.headers.get('Content-Type') !== 'application/wasm') {
                    console.warn("`WebAssembly.instantiateStreaming` failed because your server does not serve Wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n", e);

                } else { throw e; }
            }
        }

        const bytes = await module.arrayBuffer();
        return await WebAssembly.instantiate(bytes, imports);
    } else {
        const instance = await WebAssembly.instantiate(module, imports);

        if (instance instanceof WebAssembly.Instance) {
            return { instance, module };
        } else {
            return instance;
        }
    }

    function expectedResponseType(type) {
        switch (type) {
            case 'basic': case 'cors': case 'default': return true;
        }
        return false;
    }
}

function initSync(module) {
    if (wasm !== undefined) return wasm;


    if (module !== undefined) {
        if (Object.getPrototypeOf(module) === Object.prototype) {
            ({module} = module)
        } else {
            console.warn('using deprecated parameters for `initSync()`; pass a single object instead')
        }
    }

    const imports = __wbg_get_imports();
    if (!(module instanceof WebAssembly.Module)) {
        module = new WebAssembly.Module(module);
    }
    const instance = new WebAssembly.Instance(module, imports);
    return __wbg_finalize_init(instance, module);
}

let __wbg_init_promise;
async function __wbg_init(module_or_path) {
    if (wasm !== undefined) return wasm;
    if (__wbg_init_promise === undefined) {
        __wbg_init_promise = __wbg_init_once(module_or_path);
        __wbg_init_promise.catch(() => { __wbg_init_promise = undefined; });
    }
    return __wbg_init_promise;
}

async function __wbg_init_once(module_or_path) {

    if (module_or_path !== undefined) {
        if (Object.getPrototypeOf(module_or_path) === Object.prototype) {
            ({module_or_path} = module_or_path)
        } else {
            console.warn('using deprecated parameters for the initialization function; pass a single object instead')
        }
    }


    const imports = __wbg_get_imports();

    if (typeof module_or_path === 'string' || (typeof Request === 'function' && module_or_path instanceof Request) || (typeof URL === 'function' && module_or_path instanceof URL)) {
        module_or_path = fetch(module_or_path);
    }

    const { instance, module } = await __wbg_load(await module_or_path, imports);

    return __wbg_finalize_init(instance, module);
}

export { initSync, __wbg_init as default };
