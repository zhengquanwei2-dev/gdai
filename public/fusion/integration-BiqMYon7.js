import { r as e, t } from "./rolldown-runtime-pfdKPVNg.js";
import { a as n, i as r, o as i, s as a, t as o } from "./react-DTzIYlX0.js";
import { t as s } from "./non-secure-C_VM7BFu.js";
// node_modules/@assistant-ui/core/dist/utils/id.js
var c = /* @__PURE__ */ e(a(), 1), l = s("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz", 7), u = "__error__", d = (e) => e.startsWith(u);
// node_modules/@assistant-ui/core/dist/adapters/attachment.js
function f(e, t) {
	if (t === "*") return !0;
	let n = t.split(",").map((e) => e.trim().toLowerCase()), r = e.name.toLowerCase(), i = e.type.split(";", 1)[0].trim().toLowerCase();
	for (let e of n) {
		if (e.startsWith(".") && r.endsWith(e) || e.includes("/") && e === i) return !0;
		if (e.endsWith("/*")) {
			let t = e.split("/")[0];
			if (i.startsWith(`${t}/`)) return !0;
		}
	}
	return !1;
}
function p(e) {
	let t = l();
	return e.type === "image" ? {
		id: t,
		type: "image",
		name: e.filename ?? "image",
		content: [e],
		status: { type: "complete" }
	} : e.type === "file" ? {
		id: t,
		type: "document",
		name: e.filename ?? "document",
		contentType: e.mimeType,
		content: [e],
		status: { type: "complete" }
	} : e.type === "audio" ? {
		id: t,
		type: "audio",
		name: `audio.${e.audio.format}`,
		contentType: `audio/${e.audio.format}`,
		content: [e],
		status: { type: "complete" }
	} : {
		id: t,
		type: "data",
		name: e.name,
		content: [e],
		status: { type: "complete" }
	};
}
function m(e) {
	let t = [];
	for (let n of e) n.type !== "text" && t.push(p(n));
	return t;
}
// node_modules/@assistant-ui/core/dist/utils/notify-event-listeners.js
var h = (e, t, n) => {
	let r = (e) => {
		console.error(`[assistant-ui] ${n} listener threw an error`, e);
	};
	for (let n of e) try {
		let e = n(typeof t == "function" ? t() : t);
		e !== null && (typeof e == "object" || typeof e == "function") && "then" in e && typeof e.then == "function" && Promise.resolve(e).catch(r);
	} catch (e) {
		r(e);
	}
}, g = (e) => e.content.filter((e) => e.type === "text").map((e) => e.text).join("\n\n"), _ = (e, ...t) => Object.assign(Object.create(null), e, ...t);
// node_modules/@assistant-ui/core/dist/utils/json/is-json.js
function v(e) {
	return typeof e == "object" && !!e && !Array.isArray(e);
}
function y(e, t = 0) {
	return t > 100 ? !1 : e === null || typeof e == "string" || typeof e == "boolean" ? !0 : typeof e == "number" ? !Number.isNaN(e) && Number.isFinite(e) : Array.isArray(e) ? e.every((e) => y(e, t + 1)) : v(e) ? Object.entries(e).every(([e, n]) => typeof e == "string" && y(n, t + 1)) : !1;
}
// node_modules/@assistant-ui/core/dist/utils/json/is-json-equal.js
var b = 100, x = (e, t, n) => {
	if (e === t) return !0;
	if (n > b || e == null || t == null) return !1;
	if (Array.isArray(e)) return !Array.isArray(t) || e.length !== t.length ? !1 : e.every((e, r) => x(e, t[r], n + 1));
	if (Array.isArray(t) || !v(e) || !v(t)) return !1;
	let r = Object.keys(e), i = Object.keys(t);
	return r.length === i.length && r.every((r) => Object.hasOwn(t, r) && x(e[r], t[r], n + 1));
}, S = (e, t) => !y(e) || !y(t) ? !1 : x(e, t, 0), C = (e) => e, w = /* @__PURE__ */ new Set([
	"$$typeof",
	"nodeType",
	"then",
	"__v_raw",
	"__v_isRef",
	"__v_isReactive",
	"__v_isReadonly",
	"__v_isShallow",
	"__v_skip"
]), T = (e, t) => {
	if (e === Symbol.toStringTag) return t;
	if (typeof e != "symbol") {
		if (e === "toJSON") return () => t;
		if (!w.has(e)) return !1;
	}
}, E = class {
	getOwnPropertyDescriptor(e, t) {
		let n = this.get(e, t);
		if (n !== void 0) return {
			value: n,
			writable: !1,
			enumerable: !0,
			configurable: !0
		};
	}
	set() {
		return !1;
	}
	setPrototypeOf() {
		return !1;
	}
	defineProperty() {
		return !1;
	}
	deleteProperty() {
		return !1;
	}
	preventExtensions() {
		return !1;
	}
}, D = Symbol("assistant-ui.store.clientId"), O = Symbol("assistant-ui.store.instanceTag"), k = /* @__PURE__ */ new WeakSet(), A = /* @__PURE__ */ new Set([
	"call",
	"apply",
	"bind"
]), j = (e, t) => {
	let n = new Proxy((() => {}), {
		apply: () => (t(), n),
		get: (n, r) => A.has(r) ? Reflect.get(n, r) : r === "source" ? e.source : r === "query" ? e.query : r === "name" ? e.name : r === D ? I(t()) : t()[r],
		has: (e, n) => n === "source" || n === "query" || n === "name" || n === D || n in t(),
		ownKeys: () => Reflect.ownKeys(t()),
		getOwnPropertyDescriptor: (e, n) => {
			if (typeof n != "symbol" && n in t()) return {
				value: t()[n],
				writable: !1,
				enumerable: !0,
				configurable: !0
			};
		}
	});
	return k.add(n), n;
}, M = (e, t) => {
	let n = () => {
		throw Error(e);
	}, r = new Proxy((() => {}), {
		apply: n,
		get: (e, r) => {
			if (A.has(r)) return Reflect.get(e, r);
			if (r === "source" || r === "query") return null;
			if (r === "name") return t;
			if (r === D) return n();
			let i = T(r, "AssistantClientAccessor");
			return i === !1 ? n() : i;
		},
		has: (e, t) => t === "source" || t === "query" || t === "name",
		ownKeys: () => [],
		getOwnPropertyDescriptor: () => void 0
	});
	return k.add(r), r;
}, N = (e) => {
	if (k.has(e)) return !1;
	let t = e[D];
	return t !== void 0 && t !== e;
}, P = (e) => e?.source != null, F = (e) => e?.source === null, I = (e) => e[D] ?? e, ee = (e) => e[O] ?? I(e), L = (e) => e === "optional" || e === "subscribe" || e === "on" || e === "__proto__" || typeof e == "symbol", te = (e) => {
	let t = [];
	for (let n in e) L(n) || t.push(n);
	return t;
}, ne = class extends E {
	#e;
	constructor(e) {
		super(), this.#e = e;
	}
	get(e, t) {
		let n = T(t, "OptionalAssistantClient");
		if (n !== !1) return n;
		if (L(t)) return;
		let r = this.#e[t];
		return P(r) ? r : void 0;
	}
	ownKeys() {
		return te(this.#e);
	}
	has(e, t) {
		return !L(t) && t in this.#e;
	}
}, re = (e) => new Proxy({}, new ne(e)), ie = null;
function ae(e, t) {
	e.currentIndex = 0, e.wipContextDeps = null, e.wipCommitCallbacks = [];
	let n = ie;
	ie = e;
	try {
		if (t(), e.isFirstRender = !1, e.cells.length !== e.currentIndex) throw Error(`Rendered ${e.currentIndex} hooks but expected ${e.cells.length}. Hooks must be called in the exact same order in every render.`);
	} finally {
		ie = n;
	}
}
function R() {
	if (!ie) throw Error("No resource fiber available");
	return ie;
}
function z() {
	return ie;
}
// node_modules/@assistant-ui/tap/dist/core/helpers/env.js
var oe = (() => {
	try {
		return !1;
	} catch {
		return !1;
	}
})(), se = (e, t) => ({
	onError: t,
	version: 0,
	committedVersion: 0,
	dispatchUpdate: e,
	changelog: [],
	committedLog: [],
	unsettledCount: 0,
	rollbackCallbacks: []
}), ce = (e) => {
	e.committedVersion = e.version;
	for (let t of e.changelog) t.logged = !1, t.settled || (t.settled = !0, e.unsettledCount--), e.committedLog.push(t);
	e.changelog.length = 0, e.unsettledCount === 0 && (e.committedLog.length = 0), e.rollbackCallbacks.length = 0;
}, le = (e, t) => {
	let n = e.version > t;
	if (e.version = t, n) {
		for (let t = 0; t < e.rollbackCallbacks.length; t++) e.rollbackCallbacks[t]();
		if (e.rollbackCallbacks.length = 0, t <= e.committedVersion) {
			let n = [];
			for (; e.committedVersion - n.length > t;) {
				let t = e.committedLog.pop();
				if (t === void 0) {
					if (oe) throw Error("tap: committed history is shorter than the replay base.");
					break;
				}
				pe(t.fiber, t.cell), t.cell.workInProgress = t.prevState, n.push({
					record: t,
					prevState: t.prevState,
					eagerState: t.eagerState,
					hasEagerState: t.hasEagerState
				});
			}
			if (n.length > 0) {
				let t = e.committedVersion;
				fe(e, () => {
					for (let t = n.length - 1; t >= 0; t--) {
						let r = n[t];
						r.record.prevState = r.prevState, r.record.eagerState = r.eagerState, r.record.hasEagerState = r.hasEagerState, e.committedLog.push(r.record);
					}
					e.committedVersion = t;
				});
			}
			e.committedVersion = t;
			for (let t of e.changelog) t.logged = !1;
			e.changelog.length = 0;
		} else {
			for (; e.committedVersion + e.changelog.length > t;) e.changelog.pop().logged = !1;
			for (let t = 0; t < e.changelog.length; t++) ue(e.changelog[t]);
			ce(e);
		}
	}
}, ue = (e) => {
	pe(e.fiber, e.cell), e.queued || (e.queued = !0, (e.cell.queue ??= []).push(e));
}, de = (e, t) => {
	e.wipCommitCallbacks.push(t);
}, fe = (e, t) => {
	e.rollbackCallbacks.push(t);
}, pe = (e, t) => {
	t.isDirty || (t.isDirty = !0, e.markDirty?.(), fe(e.root, () => {
		if (t.queue !== null) {
			for (let e of t.queue) e.queued = !1;
			t.queue = null;
		}
		t.workInProgress = t.current, t.isDirty = !1;
	}));
}, me = () => {
	throw Error("Rendered more hooks than during the previous render. Hooks must be called in the exact same order in every render.");
}, he = () => {
	throw Error("Hook order changed between renders");
}, ge = (e) => ({
	type: e,
	setup: void 0,
	setupDeps: void 0,
	cleanup: void 0,
	deps: null,
	generation: 0
});
function _e(e, t, n) {
	let r = R(), i = r.currentIndex++, a = r.cells[i], o = a === void 0 ? ge(n) : a.type === n ? a : he();
	if (a === void 0 && (r.isFirstRender || me(), r.cells[i] = o, n === "insertion" ? (r.insertionCells ??= []).push(o) : r.effectCells.push(o)), o.deps !== null && !!t != !!o.deps) throw Error("useEffect called with and without dependencies across re-renders");
	let s = r.isRefreshing;
	de(r, () => {
		o.setup = e, o.setupDeps = t, s && (o.deps = null), o.generation++;
	});
}
function ve(e, t) {
	_e(e, t, "effect");
}
// node_modules/@assistant-ui/tap/dist/react-hooks/useRef.js
function ye(e) {
	let t = R(), n = t.currentIndex++, r = t.cells[n];
	if (r === void 0) {
		t.isFirstRender || me();
		let r = { current: e };
		return t.cells[n] = {
			type: "ref",
			ref: r
		}, r;
	}
	return r.type === "ref" ? r.ref : he();
}
// node_modules/@assistant-ui/tap/dist/core/context.js
var be = Symbol("tap.Context.defaultValue"), xe = (e) => e, Se = /* @__PURE__ */ new Map(), Ce = /* @__PURE__ */ new Set(), we = () => new Map(Se), Te = (e, t) => {
	let n = Se;
	Se = e;
	try {
		return t();
	} finally {
		Se = n;
	}
}, Ee = (e, t) => {
	e[be] = t;
}, De = (e) => typeof e == "object" && !!e && be in e, Oe = (e) => typeof e == "object" && !!e && "$$typeof" in e && e.$$typeof === Symbol.for("react.context"), ke = (e) => De(e) || Oe(e), Ae = (e) => {
	if (!De(e)) {
		if (Oe(e)) Ee(e, e._currentValue ?? e._currentValue2);
		else throw Error("A tap resource's `use()` only accepts a tap context.");
	}
}, je = (e, t, n) => {
	if (typeof e != "object" || !e) throw Error("useContextProvider only accepts a React context.");
	Ae(e);
	let r = e, i = R(), a = ye(void 0), o = a.current === void 0 || !Object.is(a.current.value, t);
	ve(() => {
		a.current = { value: t };
	}, [t]);
	let s = Se.get(r), c = s !== void 0 || Se.has(r);
	Se.set(r, {
		value: t,
		source: i
	});
	try {
		return Me(r, o, n);
	} finally {
		c ? Se.set(r, s) : Se.delete(r);
	}
}, Me = (e, t, n) => {
	let r = Ce.has(e);
	t ? Ce.add(e) : Ce.delete(e);
	try {
		return n();
	} finally {
		r ? Ce.add(e) : Ce.delete(e);
	}
}, Ne = (e) => {
	Ae(e);
	let t = e, n = Pe(t, e), r = R();
	return (r.wipContextDeps ??= /* @__PURE__ */ new Map()).set(t, n.source), n.value;
}, Pe = (e, t) => Se.get(e) ?? {
	value: xe(t)[be],
	source: null
}, Fe = (e, t, n, r) => {
	if (!r) return n;
	let i = n;
	for (let [n, a] of r) a !== t && a !== e && (i ??= /* @__PURE__ */ new Map()).set(n, a);
	return i;
}, Ie = (e, t = e.wipContextDeps) => {
	let n = z();
	n && t && (n.wipContextDeps = Fe(n, e, n.wipContextDeps, t));
}, Le = () => Ce.size > 0, Re = (e) => {
	if (!e.contextDeps || !Le()) return !1;
	for (let t of Ce.keys()) if (e.contextDeps.has(t)) return !0;
	return !1;
}, ze = (e, t, n) => {
	if (e.isNeverMounted) throw Error("Resource updated before mount");
	let r = !1, i = !0;
	e.root.unsettledCount++, e.root.dispatchUpdate(() => (r || (r = !0, n && e.root.changelog.length === 0 && !t.cell.isDirty && !t.hasEagerState && (t.prevState = t.cell.workInProgress, t.eagerState = n(t.cell.workInProgress, t.action), t.hasEagerState = !0, i = !Object.is(t.cell.current, t.eagerState), !i && !t.settled && (t.settled = !0, e.root.unsettledCount--))), i), () => (r = !0, i = !0, ue(t), t.logged || (t.logged = !0, e.root.changelog.push(t)), !0));
}, Be = (e, t, n, r, i) => {
	let a = r ? r(n) : n;
	oe && e.devStrictMode && r && r(n);
	let o = {
		type: "reducer",
		workInProgress: a,
		current: a,
		isDirty: !1,
		queue: null,
		renderQueue: null,
		reducer: t,
		dispatch: (n) => {
			let r = z();
			if (r !== null) {
				if (r !== e) throw Error("Cannot update a resource while rendering a different resource.");
				(e.renderPendingCells ??= /* @__PURE__ */ new Set()).add(o), (o.renderQueue ??= []).push(n);
			} else ze(e, {
				fiber: e,
				cell: o,
				action: n,
				hasEagerState: !1,
				eagerState: void 0,
				prevState: o.current,
				settled: !1,
				queued: !1,
				logged: !1
			}, i ? t : void 0);
		}
	};
	return o;
};
function Ve(e, t, n, r) {
	let i = R(), a = i.currentIndex++, o = i.cells[a], s = (() => {
		if (o !== void 0) return o.type === "reducer" ? o : he();
		i.isFirstRender || me();
		let s = Be(i, e, t, n, r);
		return i.cells[a] = s, s;
	})(), c = s.queue;
	if (c !== null) {
		let t = e === s.reducer;
		for (let n = 0; n < c.length; n++) {
			let r = c[n];
			!r.hasEagerState || !t || !Object.is(r.prevState, s.workInProgress) ? (r.prevState = s.workInProgress, r.eagerState = e(s.workInProgress, r.action), r.hasEagerState = !0, oe && i.devStrictMode && (r.eagerState = e(s.workInProgress, r.action))) : oe && i.devStrictMode && e(s.workInProgress, r.action), r.queued = !1, s.workInProgress = r.eagerState;
		}
		s.queue = null;
	}
	if (s.reducer = e, s.renderQueue !== null) {
		let t = s.workInProgress;
		for (let n of s.renderQueue) t = e(t, n);
		s.renderQueue = null, i.renderPendingCells?.delete(s), Object.is(t, s.workInProgress) || (pe(i, s), s.workInProgress = t);
	}
	return s.isDirty && de(i, () => {
		s.current = s.workInProgress, s.isDirty = !1;
	}), [s.workInProgress, s.dispatch];
}
function He(e, t, n) {
	return Ve(e, t, n, !1);
}
// node_modules/@assistant-ui/tap/dist/react-hooks/useState.js
var Ue = (e, t) => typeof t == "function" ? t(e) : t, We = (e) => e === void 0 ? void 0 : typeof e == "function" ? e() : e;
function Ge(e) {
	return Ve(Ue, e, We, !0);
}
// node_modules/@assistant-ui/tap/dist/hooks/utils/depsShallowEqual.js
var Ke = (e, t) => {
	oe && e.length !== t.length && console.error(`The final argument passed to a hook changed size between renders. The order and size of this array must remain constant.

Previous: [${e.join(", ")}]\nIncoming: [${t.join(", ")}]`);
	for (let n = 0; n < e.length && n < t.length; n++) if (!Object.is(e[n], t[n])) return !1;
	return !0;
}, qe = (e, t) => {
	de(e, () => {
		t.current = t.wip, t.currentDeps = t.wipDeps, t.wipIsRefreshing = !1, t.isDirty = !1;
	});
}, Je = (e, t) => {
	let n = R(), r = n.currentIndex++, i = n.cells[r];
	if (i === void 0) {
		n.isFirstRender || me();
		let a = e();
		return oe && n.devStrictMode && e(), i = {
			type: "memo",
			current: a,
			currentDeps: t,
			wip: a,
			wipDeps: t,
			wipIsRefreshing: !1,
			isDirty: !1
		}, n.cells[r] = i, a;
	}
	i.type !== "memo" && he();
	let a = i;
	if (a.wipIsRefreshing && !n.isRefreshing && (a.wip = a.current, a.wipDeps = a.currentDeps, a.wipIsRefreshing = !1, a.isDirty = !1), !n.isRefreshing && Ke(a.wipDeps, t)) return a.isDirty && qe(n, a), a.wip;
	let o = e();
	return oe && n.devStrictMode && e(), a.wip = o, a.wipDeps = t, a.wipIsRefreshing = n.isRefreshing, a.isDirty || (a.isDirty = !0, fe(n.root, () => {
		a.wip = a.current, a.wipDeps = a.currentDeps, a.wipIsRefreshing = !1, a.isDirty = !1;
	})), qe(n, a), o;
}, Ye = (e, t) => Je(() => e, t);
// node_modules/@assistant-ui/tap/dist/react-hooks/useInsertionEffect.js
function Xe(e, t) {
	_e(e, t, "insertion");
}
// node_modules/@assistant-ui/tap/dist/react-hooks/useEffectEvent.js
var Ze = (e) => ((...t) => {
	if (oe && z()) throw Error("useEffectEvent cannot be called during render");
	return e.current(...t);
});
function Qe(e) {
	let t = R(), n = ye(e);
	return n.current !== e && de(t, () => {
		n.current = e;
	}), ye(Ze(n)).current;
}
// node_modules/@assistant-ui/tap/dist/core/helpers/thenable.js
var $e = (e) => typeof e == "object" && !!e && typeof e.then == "function", et = () => {}, tt = (e) => {
	let t = e;
	switch (typeof t.status == "string" ? t.status !== "fulfilled" && t.status !== "rejected" && e.then(et, et) : (t.status = "pending", e.then((e) => {
		t.status === "pending" && (t.status = "fulfilled", t.value = e);
	}, (e) => {
		t.status === "pending" && (t.status = "rejected", t.reason = e);
	})), t.status) {
		case "fulfilled": return t.value;
		case "rejected": throw t.reason;
		default: throw e;
	}
}, nt = (e) => $e(e) ? tt(e) : Ne(e), rt = !1, it = (e) => e + 1, at = (e, t, n) => () => {
	try {
		if (Object.is(e, t())) return n.current = 0, !1;
	} catch {}
	return !0;
}, ot = (e, t, n, r) => {
	let i = ye(0), a = Qe(at(t, n, i));
	ve(() => e(() => {
		a() && r();
	}), [e, r]), ve(() => {
		if (a()) {
			if (++i.current > 50) throw i.current = 0, Error("Maximum update depth exceeded. The result of getSnapshot should be cached to avoid an infinite loop.");
			r();
		}
	}, [
		e,
		t,
		n,
		r
	]);
}, st = (e, t, n = t) => {
	let r = R().isNeverMounted, i = r ? n() : t();
	!oe || rt || r && n !== t || Object.is(i, t()) || (rt = !0, console.error("The result of getSnapshot should be cached to avoid an infinite loop"));
	let [, a] = He(it, 0);
	return ot(e, i, t, a), i;
}, ct = (e, t) => {}, lt = 0, ut = () => {
	let e = ye(null);
	return e.current ??= `:tap${lt++}:`, e.current;
}, dt = (e, t, n) => {
	let r = () => {
		if (!e) return;
		let n = t();
		if (typeof e == "function") {
			let t = e(n);
			return typeof t == "function" ? t : () => e(null);
		}
		return e.current = n, () => {
			e.current = null;
		};
	};
	n == null ? ve(r) : ve(r, [...n, e]);
}, ft = c.default;
function pt(e) {
	let t = (0, c.useRef)(e);
	return (0, c.useInsertionEffect)(() => {
		t.current = e;
	}), (0, c.useCallback)(((...e) => t.current(...e)), []);
}
var mt = ft.useEffectEvent ?? pt;
// node_modules/@assistant-ui/tap/dist/react-shim/index.js
a();
var ht = () => z() !== null, B = c.default, V = (e) => ht() ? Ge(e) : B.useState(e), gt = (e, t, n) => ht() ? He(e, t, n) : B.useReducer(e, t, n), H = (e) => ht() ? ye(e) : B.useRef(e), U = (e, t) => ht() ? Je(e, t) : B.useMemo(e, t), _t = (e, t) => ht() ? Ye(e, t) : B.useCallback(e, t), W = (e, t) => ht() ? ve(e, t) : B.useEffect(e, t), vt = (e, t) => ht() ? ve(e, t) : B.useLayoutEffect(e, t), yt = (e) => ht() ? Qe(e) : mt(e), bt = (e, t, n) => ht() ? st(e, t, n) : B.useSyncExternalStore(e, t, n), xt = (e, t) => ht() ? void 0 : B.useDebugValue(e, t), St = (e, t) => ht() ? Xe(e, t) : B.useInsertionEffect(e, t), Ct = (e, t, n) => ht() ? dt(e, t, n) : B.useImperativeHandle(e, t, n), { Activity: wt, Component: Tt, Profiler: Et, PureComponent: Dt, StrictMode: Ot, ViewTransition: kt, act: At, addTransitionType: jt, cache: Mt, cacheSignal: Nt, captureOwnerStack: Pt, createFactory: Ft, createRef: It, startTransition: Lt, unstable_act: Rt, unstable_useCacheRefresh: zt, useActionState: Bt, useOptimistic: Vt, useTransition: Ht, version: Ut, __CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE: Wt, __COMPILER_RUNTIME: Gt, __SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED: Kt } = B, qt = (e) => B.forwardRef(e), Jt = (e, t) => B.memo(e, t), Yt = B.Fragment, Xt = (...e) => B.createElement(...e), Zt = (...e) => B.cloneElement(...e), Qt = (e) => B.isValidElement(e);
B.Children, B.Suspense;
var $t = (e) => {
	let t = B.createContext(e);
	return Ee(t, e), t;
}, en = (e) => {
	if (ht() && ke(e)) return nt(e);
	if (B.use) return B.use(e);
	if (ke(e)) return B.useContext(e);
	throw Error("React.use() requires React 19 outside a tap resource.");
}, tn = (e) => ht() && ke(e) ? nt(e) : B.useContext(e), nn = Symbol.for("react.memo_cache_sentinel"), rn = (e) => Array(e).fill(nn), an = (e, t) => {
	let n = e.memoCache, r = n.workInProgress;
	if (r === null) {
		let t = n.current;
		r = t === null ? [] : t.map((e) => e.slice()), n.workInProgress = r, fe(e.root, () => {
			n.workInProgress = null, n.refreshedIndices = null;
		});
	}
	let i = n.index++, a = r[i];
	return n.refreshedIndices?.has(i) && !e.isRefreshing && (n.refreshedIndices.delete(i), a = n.current?.[i]?.slice() ?? rn(t), r[i] = a), a === void 0 || e.isRefreshing ? (a = rn(t), r[i] = a, e.isRefreshing && (n.refreshedIndices ??= /* @__PURE__ */ new Set()).add(i)) : oe && a.length !== t && console.error(`Expected a constant size argument for each invocation of c(). The previous cache was allocated with size ${a.length} but size ${t} was requested.`), a;
}, on = (e) => an(R(), e), sn = (e, t) => {
	if (e.length !== 0) {
		if (e.length === 1) throw e[0];
		for (let t of e) console.error(t);
		throw AggregateError(e, t);
	}
}, cn = 50, ln = {
	schedulers: /* @__PURE__ */ new Set(),
	tasks: [],
	notifies: [],
	isScheduled: !1
}, un = null, dn, fn = class {
	_isDirty = !1;
	_task;
	onError;
	constructor(e, t) {
		this._task = e, this.onError = t;
	}
	get isDirty() {
		return this._isDirty;
	}
	markDirty() {
		if (un && (un.get(this) ?? 0) >= cn) throw Error("Maximum update depth exceeded. This can happen when a resource repeatedly calls setState inside useEffect.");
		this._isDirty = !0, ln.schedulers.add(this), hn();
	}
	runTask() {
		un?.set(this, (un.get(this) ?? 0) + 1), this._isDirty = !1, this._task();
	}
	settle() {
		this._isDirty = !1;
	}
}, pn = new fn(() => {
	let e = ln.tasks.splice(0), t = [];
	for (let { run: n, onError: r } of e) try {
		n();
	} catch (e) {
		if (dn && r) try {
			r(e);
		} catch (e) {
			t.push(e);
		}
		else t.push(e);
	}
	sn(t, "Errors occurred while running scheduled tasks");
}), mn = (e, t) => {
	un === null ? e() : ln.notifies.push({
		run: e,
		onError: t
	});
}, hn = () => {
	ln.isScheduled || (ln.isScheduled = !0, _n());
}, gn = (e = !1) => {
	let t = un, n = dn, r = [];
	un = /* @__PURE__ */ new Map(), dn = e ? r : void 0;
	try {
		for (let t of ln.schedulers) if (ln.schedulers.delete(t), t.isDirty) try {
			t.runTask();
		} catch (n) {
			if (e && t.onError) try {
				t.onError(n);
			} catch (e) {
				r.push(e);
			}
			else r.push(n);
		}
	} finally {
		if (un = t, dn = n, ln.schedulers.clear(), ln.isScheduled = !1, un === null) {
			let t = ln.notifies;
			for (; t.length > 0;) {
				let { run: n, onError: i } = t.shift();
				try {
					n();
				} catch (t) {
					if (e && i) try {
						i(t);
					} catch (e) {
						r.push(e);
					}
					else r.push(t);
				}
			}
		}
	}
	sn(r, "Errors occurred during flushSync");
}, _n = (() => {
	if (typeof MessageChannel < "u") {
		let e = null, t;
		return () => {
			if (!e) {
				let n = new MessageChannel();
				n.port1.onmessage = () => {
					e?.unref?.(), gn(!0);
				}, e = n.port1, t = n.port2;
			}
			e.ref?.(), t.postMessage(null);
		};
	}
	return () => setTimeout(() => gn(!0), 0);
})(), vn = (e) => {
	if (un !== null) return oe && console.warn("flushTapSync was called from inside a render or commit. The flush is deferred until the current pass completes."), e();
	let t = ln;
	ln = {
		schedulers: /* @__PURE__ */ new Set(),
		tasks: [],
		notifies: [],
		isScheduled: !0
	};
	try {
		let t = e();
		return gn(), t;
	} finally {
		let e = ln;
		ln = t;
		for (let t of e.tasks) ln.tasks.push(t);
		if (ln.tasks.length > 0 && pn.markDirty(), e.schedulers.size > 0) {
			for (let t of e.schedulers) ln.schedulers.add(t);
			hn();
		}
	}
};
// node_modules/@assistant-ui/tap/dist/core/helpers/commit.js
function yn(e) {
	if (e.length === 0) return;
	let t;
	for (let n = 0; n < e.length; n++) try {
		e[n]();
	} catch (e) {
		(t ??= []).push(e);
	}
	t !== void 0 && sn(t, "Errors during commit");
}
function bn(e) {
	let t = e.setup, n = e.setupDeps, r = e.generation, i;
	try {
		let e = t();
		if (e !== void 0 && typeof e != "function") throw Error(`An effect function must either return a cleanup function or nothing. Received: ${typeof e}`);
		i = e;
	} finally {
		e.generation === r ? (e.cleanup = i, e.deps = n) : i?.();
	}
}
var xn = (e) => e.setup === void 0 ? !1 : e.deps === null || e.setupDeps === void 0 || !Ke(e.deps, e.setupDeps);
function Sn(e, t) {
	let n;
	for (let t of e) xn(t) && (n ??= []).push(t);
	if (n === void 0) return t;
	for (let e of n) if (e.deps = null, e.cleanup !== void 0) try {
		e.cleanup();
	} catch (e) {
		(t ??= []).push(e);
	} finally {
		e.cleanup = void 0;
	}
	for (let e of n) try {
		bn(e);
	} catch (e) {
		(t ??= []).push(e);
	}
	return t;
}
function Cn(e, t = !0) {
	let n;
	e.insertionCells !== null && t && (n = Sn(e.insertionCells, n)), n = Sn(e.effectCells, n), n !== void 0 && sn(n, "Errors during commit");
}
function wn(e) {
	let t;
	for (let n of e) if (n.deps = null, n.cleanup) try {
		n.cleanup?.();
	} catch (e) {
		(t ??= []).push(e);
	} finally {
		n.cleanup = void 0;
	}
	t !== void 0 && sn(t, "Errors during cleanup");
}
// node_modules/@assistant-ui/tap/dist/core/react-dispatcher.js
var Tn = {
	useState: Ge,
	useReducer: He,
	useRef: ye,
	useMemo: Je,
	useCallback: Ye,
	useEffect: ve,
	useLayoutEffect: ve,
	useInsertionEffect: Xe,
	useEffectEvent: Qe,
	useContext: Ne,
	use: nt,
	useSyncExternalStore: st,
	useDebugValue: ct,
	useId: ut,
	useImperativeHandle: dt,
	useMemoCache: on
}, En = c.default, Dn = En.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE ?? En.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED, On = Dn == null ? null : "H" in Dn ? {
	get current() {
		return Dn.H;
	},
	set current(e) {
		Dn.H = e;
	}
} : "ReactCurrentDispatcher" in Dn ? {
	get current() {
		return Dn.ReactCurrentDispatcher.current;
	},
	set current(e) {
		Dn.ReactCurrentDispatcher.current = e;
	}
} : null;
function kn(e) {
	if (!On) return e();
	let t = On.current;
	On.current = Tn;
	try {
		return e();
	} finally {
		On.current = t;
	}
}
// node_modules/@assistant-ui/tap/dist/core/ResourceFiber.js
function An(e, t, n = void 0, r) {
	return {
		hook: e,
		root: t,
		markDirty: n,
		devStrictMode: r,
		cells: [],
		effectCells: [],
		insertionCells: null,
		hostCells: null,
		contextDeps: null,
		wipContextDeps: null,
		wipCommitCallbacks: null,
		memoCache: {
			current: null,
			workInProgress: null,
			refreshedIndices: null,
			index: 0
		},
		renderPendingCells: null,
		currentIndex: 0,
		isRefreshing: !1,
		isFirstRender: !0,
		isMounted: !1,
		isReleased: !1,
		isNeverMounted: !0
	};
}
function jn(e) {
	e.wipCommitCallbacks = null, e.wipContextDeps = null, e.memoCache.workInProgress = null, e.memoCache.refreshedIndices = null;
}
function Mn(e, t, n) {
	try {
		t ? (e.isReleased = !0, e.insertionCells !== null && wn(e.insertionCells)) : e.isMounted && (e.isMounted = !1, wn(e.effectCells));
	} catch (e) {
		(n ??= []).push(e);
	}
	if (e.hostCells !== null) {
		for (let r of e.hostCells) if (r.fiber !== null && (n = Mn(r.fiber, t, n)), r.fibers !== null) for (let { fiber: e } of r.fibers.values()) n = Mn(e, t, n);
	}
	return n;
}
function Nn(e, t = !0) {
	let n;
	t && (n = Mn(e, !0, n)), n = Mn(e, !1, n), n !== void 0 && sn(n, "Errors during cleanup");
}
function Pn(e) {
	let t;
	for (let n of e) n.isReleased && (t = Mn(n, !0, t));
	for (let n of e) t = Mn(n, !1, t);
	t !== void 0 && sn(t, "Errors during cleanup");
}
function Fn(e, t) {
	if (e.renderPendingCells !== null) {
		for (let t of e.renderPendingCells) t.renderQueue = null;
		e.renderPendingCells.clear();
	}
	let n = 0, r, i = e.isRefreshing;
	e.isRefreshing = i || (z()?.isRefreshing ?? !1);
	try {
		do {
			if (++n > 25) throw Error("Too many re-renders. tap limits the number of renders to prevent an infinite loop.");
			e.memoCache.index = 0, ae(e, () => {
				r = kn(() => e.hook(...t));
			});
		} while ((e.renderPendingCells?.size ?? 0) > 0);
	} catch (t) {
		throw jn(e), t;
	} finally {
		e.isRefreshing = i;
	}
	return Ie(e), r;
}
function In(e) {
	let t = e.wipCommitCallbacks;
	e.wipCommitCallbacks = null;
	let n = oe && !e.isMounted && e.devStrictMode === "root";
	e.isMounted = !0, e.isNeverMounted = !1, t !== null && (e.contextDeps = e.wipContextDeps, ce(e.root), e.memoCache.workInProgress !== null && (e.memoCache.current = e.memoCache.workInProgress, e.memoCache.workInProgress = null, e.memoCache.refreshedIndices = null), yn(t)), n && (Cn(e, t !== null), Nn(e, !1), e.isMounted = !0), Cn(e, !n && t !== null);
}
// node_modules/@assistant-ui/tap/dist/hooks/utils/useDevStrictMode.js
var Ln = () => {
	let e = R();
	return e.devStrictMode ? e.isFirstRender ? "child" : "root" : null;
}, Rn = () => null, zn = () => {
	if (!oe) return Rn;
	let e = H(0);
	V(() => e.current++);
	let t = e.current === 2, n = H(!1), r = H(!0);
	return r.current = !0, W(() => {
		c.default.version?.startsWith("18.") && (r.current || (n.current = !0), r.current = !1);
	}, []), () => t || n.current ? "child" : null;
}, Bn = () => z() ? Ln : zn(), Vn = (e) => {
	let t = R(), n = t.currentIndex++, r = t.cells[n], i;
	if (r === void 0) {
		t.isFirstRender || me();
		let r = e instanceof Map;
		i = {
			type: "host",
			fiber: r ? null : e,
			fibers: r ? e : null
		}, t.cells[n] = i, (t.hostCells ??= []).push(i);
	} else r.type !== "host" && he(), i = r;
	return i.fibers === null && i.fiber !== e && de(t, () => {
		i.fiber = e;
	}), i;
}, Hn = (e, t) => {
	if (!(e instanceof Map)) return t(e);
	for (let { fiber: n } of e.values()) t(n);
}, Un = (e) => {
	e.isReleased = !1;
}, Wn = (e) => {
	e.isReleased = !0, e.isMounted || queueMicrotask(() => {
		e.isReleased && Nn(e, !0);
	});
}, Gn = (e) => {
	St(() => (Hn(e, Un), () => Hn(e, Wn)), [e]), W(() => () => {
		Pn(e instanceof Map ? Array.from(e.values(), ({ fiber: e }) => e) : [e]);
	}, [e]);
}, Kn = (e) => z() ? Vn(e) : (Gn(e), null), qn = () => {
	let e = H(0), t = e.current, n = R();
	return {
		version: t,
		markDirty: U(() => () => {
			e.current++, n.markDirty?.();
		}, [n]),
		root: n.root
	};
}, Jn = () => {
	let [e] = V(() => se((e, t) => {
		let i = !1;
		r((t) => (i = !e(), i ? t : t + 1)), i || n(() => e() && t());
	})), [t, n] = gt((t, n) => (le(e, t), t + +!!n()), 0), [, r] = V(0);
	return le(e, t), {
		root: e,
		version: t,
		markDirty: void 0
	};
}, Yn = () => {
	let e = Bn(), t = z() === null, n = t ? e() : null, { root: r, version: i, markDirty: a } = t ? Jn() : qn();
	return {
		version: i,
		createFiber: _t((i, o, s) => An(i, r, s ? () => {
			s(), a?.();
		} : a, t ? n : e()), [])
	};
}, Xn = (e) => e(), Zn = (e) => {
	let t = [];
	for (let n of e) try {
		n();
	} catch (e) {
		t.push(e);
	}
	sn(t, "Errors occurred while notifying Tap root subscribers");
}, Qn = (e, t, n, r) => {
	let i = new fn(() => c.handleUpdate(), r), a = [], o = se((e, t) => {
		(a.length !== 0 || e()) && (a.push(t), i.markDirty());
	}, r), s = An(Xn, o, void 0, t), c = {
		scheduler: i,
		queue: a,
		fiber: s,
		subscribers: /* @__PURE__ */ new Set(),
		pendingHostRender: !1,
		isMounted: !1,
		hasRendered: !1,
		committedRender: e,
		context: /* @__PURE__ */ new Map(),
		value: void 0,
		applyQueue: () => {
			le(o, o.committedVersion);
			for (let e of a) oe && s.devStrictMode && e(), e();
			return le(o, o.committedVersion + o.changelog.length), a.length;
		},
		publish: (e, t) => {
			i.isDirty || o.committedVersion !== t || c.value === e || (c.value = e, mn(() => Zn(c.subscribers), r));
		},
		finishFlush: (e, t, n) => {
			ce(o), a.splice(0, n), c.pendingHostRender = !1, a.length === 0 && i.settle(), c.isMounted && In(s), c.publish(e, t);
		},
		handleUpdate: () => {
			let e = c.applyQueue(), t;
			try {
				oe && s.devStrictMode && Te(c.context, () => Fn(s, [c.committedRender])), t = Te(c.context, () => Fn(s, [c.committedRender]));
			} catch (e) {
				if (le(o, o.committedVersion), $e(e)) {
					let t = () => {
						c.isMounted && i.markDirty();
					};
					e.then(t, t);
					return;
				}
				if (c.isMounted) {
					c.pendingHostRender = !0, n((e) => e + 1);
					return;
				}
				throw e;
			}
			if (i.isDirty) throw Error("Scheduler is dirty, this should never happen");
			c.finishFlush(t, o.version, e);
		}
	};
	return c;
}, $n = (e) => {
	let t = z() === null, n = z()?.root.onError, [, r] = V(0), i = Bn(), a = H(null), o = a.current ??= Qn(e, i(), r, n), s = we(), c = o.scheduler.isDirty || o.pendingHostRender ? o.applyQueue() : 0, l = Te(s, () => Fn(o.fiber, [e])), u = {
		render: e,
		context: s,
		value: l,
		drained: c,
		wip: o.fiber.wipCommitCallbacks,
		version: o.fiber.root.version,
		processed: !1
	};
	return o.hasRendered || (o.hasRendered = !0, o.committedRender = e, o.context = s, o.value = l), W(() => (o.isMounted = !0, () => {
		o.isMounted = !1;
	}), [o]), Kn(o.fiber), W(() => {
		oe && t && (o.fiber.devStrictMode ??= i()), u.processed ? o.fiber.isMounted || (In(o.fiber), o.queue.length && !o.scheduler.isDirty && o.scheduler.markDirty()) : (u.processed = !0, o.committedRender = u.render, o.context = u.context, o.fiber.wipCommitCallbacks === u.wip ? u.drained > 0 && o.fiber.root.version === u.version ? o.finishFlush(u.value, u.version, u.drained) : (In(o.fiber), o.publish(u.value, u.version)) : o.scheduler.isDirty || o.handleUpdate());
	}), U(() => ({
		getValue: () => o.value,
		subscribe: (e) => (o.subscribers.add(e), () => o.subscribers.delete(e))
	}), [o]);
};
// node_modules/@assistant-ui/tap/dist/core/resource.js
function G(e) {
	return (...t) => ({
		hook: e,
		args: t
	});
}
// node_modules/@assistant-ui/tap/dist/core/withKey.js
function er(e, t, n) {
	return typeof t == "function" ? (...n) => er(e, t(...n)) : n ? {
		...t,
		key: e,
		deps: n
	} : {
		...t,
		key: e
	};
}
// node_modules/@assistant-ui/tap/dist/hooks/useResource.js
var tr = (e, t) => ({
	fiber: e,
	key: t,
	currentDeps: null,
	current: null,
	wipDeps: null,
	wip: null
});
function nr(e) {
	let { version: t, createFiber: n } = Yn(), r = H(null), i = r.current ??= tr(n(e.hook, e.key), e.key), a = U(() => i.fiber.hook === e.hook && i.key === e.key && !i.fiber.isReleased ? i.fiber : n(e.hook, e.key), [
		i,
		e.hook,
		e.key,
		n
	]);
	i.wipDeps = i.currentDeps, i.wip = i.current;
	let o = [
		a,
		t,
		e.args
	];
	(z()?.isRefreshing || Re(a) || i.currentDeps === null || !Ke(i.currentDeps, o)) && (i.wipDeps = o, i.wip = { value: Fn(a, e.args) });
	let s = i.wip, c = Kn(a);
	return W(() => {
		if (i.currentDeps = i.wipDeps, i.current = i.wip, i.fiber = a, i.key = e.key, In(a), c !== null) return () => {
			c.fiber !== a && Nn(a, !0);
		};
	}, [
		i,
		c,
		a,
		e.key,
		s
	]), s.value;
}
// node_modules/@assistant-ui/tap/dist/hooks/utils/useRenderMemo.js
var rr = (e, t, n) => {
	let r = H(null), i = r.current ??= {
		currentDeps: null,
		current: null
	}, a = !n && i.currentDeps && Ke(i.currentDeps, t) ? i.current : e();
	return W(() => {
		i.currentDeps = t, i.current = a;
	}), a;
}, ir = (e, t) => {
	let n = e.get(t);
	n && (n.isDirty = !0);
}, ar = (e, t) => !e.isDirty && !Re(e.fiber) && (e.committedElement === t || t.deps !== void 0 && e.committedDeps !== void 0 && Ke(e.committedDeps, t.deps)), or = (e) => {
	if (!Le()) return !1;
	for (let { fiber: t } of e.values()) if (Re(t)) return !0;
	return !1;
};
function sr(e) {
	let [t] = V(() => /* @__PURE__ */ new Map()), { version: n, createFiber: r } = Yn(), i = z()?.isRefreshing ?? !1, a = or(t), o = !1, s = rr(() => {
		let n = /* @__PURE__ */ new Set(), a = [], s = 0;
		for (let c = 0; c < e.length; c++) {
			let l = e[c], u = l.key;
			if (u === void 0) throw Error(`useResources did not provide a key for array at index ${c}`);
			if (n.has(u)) throw Error(`Duplicate key ${u} in useResources`);
			n.add(u);
			let d = t.get(u);
			if (!d) {
				let e = r(l.hook, l.key, () => ir(t, u));
				d = {
					fiber: e,
					next: {
						value: Fn(e, l.args),
						deps: l.deps,
						element: l
					},
					isDirty: !1,
					committedDeps: void 0,
					committedElement: void 0,
					committedValue: void 0
				}, s++, t.set(u, d);
			} else if (d.fiber.hook !== l.hook) {
				let e = r(l.hook, l.key, () => ir(t, u)), n = Fn(e, l.args);
				d.next = {
					value: n,
					deps: l.deps,
					element: l,
					remount: e
				}, o = !0;
			} else if (!i && ar(d, l)) typeof d.next == "object" && jn(d.fiber), d.fiber.contextDeps && Ie(d.fiber, d.fiber.contextDeps), d.next = "skip";
			else {
				let e = Fn(d.fiber, l.args);
				d.next = {
					value: e,
					deps: l.deps,
					element: l
				};
			}
			a.push(typeof d.next == "object" ? d.next.value : d.committedValue);
		}
		if (t.size > a.length - s) for (let e of t.keys()) n.has(e) || (t.get(e).next = "delete", o = !0);
		return a;
	}, [
		e,
		t,
		r,
		n
	], i || a);
	return Kn(t), W(() => {
		if (o) {
			let e = [];
			for (let [n, r] of t.entries()) {
				let i = r.next;
				i === "delete" ? (e.push(r.fiber), t.delete(n)) : i !== "skip" && i.remount && (e.push(r.fiber), r.fiber = i.remount);
			}
			for (let t of e) t.isReleased = !0;
			Pn(e);
		}
		for (let e of t.values()) {
			let t = e.next;
			t === "skip" ? !e.fiber.isNeverMounted && !e.fiber.isMounted && In(e.fiber) : t !== "delete" && (In(e.fiber), e.committedDeps = t.deps, e.committedElement = t.element, e.committedValue = t.value, e.isDirty = !1, e.next = "skip");
		}
	}, [
		s,
		t,
		o
	]), i ? s.slice() : s;
}
// node_modules/@assistant-ui/tap/dist/hooks/useTapHost.js
var cr = (e) => e(), lr = (e) => {
	let { createFiber: t } = Yn(), [n] = V(() => t(cr, void 0)), r = Fn(n, [e]);
	Kn(n);
	let i = !1, a = () => {
		i && n.isMounted || (i = !0, In(n));
	};
	return W(a), {
		value: r,
		effects: a
	};
}, ur = () => () => {}, dr = "You are using a component or hook that requires an AuiProvider. Wrap your component in an <AuiProvider> component.", fr = class extends E {
	#e;
	#t;
	#n;
	#r;
	constructor(e, t, n) {
		super(), this.#e = e, this.#t = t, this.#n = n;
	}
	get(e, t) {
		if (t === "subscribe" || t === "on") return ur;
		if (t === "optional") return this.#r ??= re(this.#n());
		let n = T(t, this.#e);
		return n === !1 ? M(this.#t(String(t)), String(t)) : n;
	}
	ownKeys() {
		return [
			"subscribe",
			"on",
			"optional"
		];
	}
	getOwnPropertyDescriptor(e, t) {
		if (t !== "optional") return super.getOwnPropertyDescriptor(e, t);
		let n = this.get(e, t);
		if (n !== void 0) return {
			value: n,
			writable: !1,
			enumerable: !1,
			configurable: !0
		};
	}
	has(e, t) {
		return t === "subscribe" || t === "on" || t === "optional";
	}
}, pr = ((e, t) => {
	let n = new Proxy({}, new fr(e, t, () => n));
	return n;
})("DefaultAssistantClient", () => dr), mr = () => new Proxy({}, { get(e, t) {
	let n = T(t, "AssistantClient");
	return n === !1 ? M(`The current scope does not have a "${String(t)}" property.`, String(t)) : n;
} }), hr = $t(pr), gr = () => {}, _r = /* @__PURE__ */ new WeakMap(), vr = (e) => _r.get(e) ?? gr, yr = (e, t) => {
	_r.set(e, t);
}, br = () => tn(hr), xr = (e, t) => je(hr, e, t), Sr = Symbol("assistant-ui.transform-scopes");
function Cr(e, t) {
	let n = e;
	if (n[Sr]) throw Error("transformScopes is already attached to this resource");
	n[Sr] = t;
}
function wr(e) {
	return e[Sr];
}
// node_modules/@assistant-ui/store/dist/types/events.js
var Tr = (e) => typeof e == "string" ? {
	scope: e.split(".")[0],
	event: e
} : {
	scope: e.scope,
	event: e.event
}, Er = c.default.__COMPILER_RUNTIME?.c ?? ((e) => (0, c.useMemo)(() => {
	let t = rn(e);
	return t[nn] = !0, t;
}, [])), Dr = () => z() !== null, K = (e) => Dr() ? on(e) : Er(e), Or = Symbol("assistant-ui.store.clientIndex"), kr = (e) => e[Or], Ar = $t([]), jr = () => en(Ar), Mr = (e, t) => {
	let n = K(3), r = jr(), i;
	return n[0] !== e || n[1] !== r ? (i = [...r, e], n[0] = e, n[1] = r, n[2] = i) : i = n[2], je(Ar, i, t);
}, Nr = $t(null), Pr = Symbol("aui.scope-effect-unapplied"), Fr = (e, t) => je(Nr, e, t), Ir = () => {
	let e = en(Nr);
	if (!e) throw Error("AssistantTapContext is not available");
	return e;
}, Lr = () => Ir().clientRef, Rr = () => en(Nr)?.invalidate, zr = () => en(Nr) !== null, Br = () => {
	let e = K(5), t = en(Nr)?.markChanged, n;
	e[0] === t ? n = e[1] : (n = t ? {
		readers: /* @__PURE__ */ new Set(),
		version: 0
	} : void 0, e[0] = t, e[1] = n);
	let r = n, i;
	return e[2] !== t || e[3] !== r ? (i = {
		signal: r,
		markChanged: t
	}, e[2] = t, e[3] = r, e[4] = i) : i = e[4], i;
}, Vr = (e, t, n, r) => {
	let i = K(8), a;
	i[0] !== e || i[1] !== n || i[2] !== t ? (a = () => {
		if (e === void 0) return;
		let r = e.current;
		if (r === null) throw Error("useAssistantScopeEffect ran before the client was committed. This is likely an internal bug in assistant-ui.");
		let i = () => {
			let n = e.current?.[t];
			return n !== void 0 && P(n) ? ee(n) : void 0;
		}, a = Pr, o, s = (e) => {
			if (o?.(), o = void 0, a = Pr, e !== void 0) {
				let e = n();
				o = typeof e == "function" ? e : void 0;
			}
			a = e;
		};
		s(i());
		let c = r.subscribe(() => {
			let e = i();
			e !== a && s(e);
		});
		return () => {
			c(), o?.();
		};
	}, i[0] = e, i[1] = n, i[2] = t, i[3] = a) : a = i[3];
	let o;
	i[4] !== e || i[5] !== r || i[6] !== t ? (o = [
		e,
		t,
		...r
	], i[4] = e, i[5] = r, i[6] = t, i[7] = o) : o = i[7], W(a, o);
}, Hr = (e, t, n) => {
	let { clientRef: r } = Ir();
	Vr(r, e, t, n);
}, Ur = () => {
	let e = K(3), { emit: t } = Ir(), n = jr(), r;
	return e[0] !== n || e[1] !== t ? (r = (e, r) => {
		t(e, r, n);
	}, e[0] = n, e[1] = t, e[2] = r) : r = e[2], yt(r);
}, Wr = [], Gr = -1, Kr = null, qr = (e) => {
	Kr && (e ? Kr.signals.includes(e) || (Kr.signals.push(e), Kr.versions.push(e.version)) : Kr.untracked = !0);
}, Jr = (e) => {
	Gr++;
	let t = Wr[Gr] ??= {
		signals: [],
		versions: [],
		untracked: !1
	};
	t.signals.length = 0, t.versions.length = 0, t.untracked = !1;
	let n = Kr;
	Kr = t;
	try {
		return {
			value: e(),
			signals: [...t.signals],
			untracked: t.untracked
		};
	} finally {
		Kr = n, Gr--, n && (n.untracked ||= t.untracked, t.signals.forEach(qr));
	}
}, Yr = (e, t) => e.length === t.length && e.every((e) => t.includes(e)), Xr = (e, t) => {
	Gr++;
	let n = Wr[Gr] ??= {
		signals: [],
		versions: [],
		untracked: !1
	};
	n.signals.length = 0, n.versions.length = 0, n.untracked = !1;
	let r = Kr;
	Kr = n;
	try {
		let r = e(), i = t.current;
		if (n.untracked || n.signals.length === 0) t.current = null;
		else if (i && Yr(i.signals, n.signals)) for (let e = 0; e < i.signals.length; e++) i.versions[e] = i.signals[e].version;
		else t.current = {
			signals: [...n.signals],
			versions: [...n.versions]
		};
		return r;
	} finally {
		Kr = r, Gr--, r && (r.untracked ||= n.untracked, n.signals.forEach(qr));
	}
}, Zr = (e, t) => {
	let n = H(null), r = H(null), i = zr(), a = bt(U(() => (t) => {
		let i, a, o = !1, s = () => {
			let t = n.current, r = t?.signals ?? null;
			if (i !== void 0 && (i === null || r === null ? i === r : Yr(i, r))) return !1;
			let o = !1;
			if (i) for (let e of i) r?.includes(e) || e.readers.delete(c);
			return t === null ? a ??= e(c) : (a?.(), a = void 0, t.signals.forEach((e, n) => {
				i?.includes(e) || (o ||= e.version !== t.versions[n], e.readers.add(c));
			})), i = r && [...r], o;
		};
		function c() {
			o || (t(), s());
		}
		s();
		let l = () => {
			s() && t();
		};
		return r.current = l, () => {
			if (o = !0, a?.(), i) for (let e of i) e.readers.delete(c);
			r.current === l && (r.current = null);
		};
	}, [e]), i ? t : () => Xr(t, n), t);
	return W(() => {
		r.current?.();
	}), a;
}, Qr = Symbol("assistant-ui.store.getValue"), $r = Symbol("assistant-ui.store.signal"), ei = (e) => e[$r], ti = (e) => {
	let t = jr().at(-1), n = t && ei(t), r = Rr();
	W(() => {
		if (n && r && e) return e(() => r(n));
	}, [
		e,
		n,
		r
	]);
}, ni = (e) => {
	let t = e[Qr];
	if (!t) throw Error("Client scope contains a non-client resource. Ensure your Derived get() returns a client created with useClientResource(), not a plain resource.");
	return qr(ei(e)), t.getState?.();
}, ri = /* @__PURE__ */ new Map();
function ii(e) {
	let t = ri.get(e);
	return t || (t = function(...t) {
		if (!this || typeof this != "object") throw Error(`Method "${String(e)}" called without proper context. This may indicate the function was called incorrectly.`);
		let n = this[Qr];
		if (!n) throw Error(`Method "${String(e)}" called on invalid client proxy. Ensure you are calling this method on a valid client instance.`);
		let r = n[e];
		if (!r) throw Error(`Method "${String(e)}" is not implemented.`);
		if (typeof r != "function") throw Error(`"${String(e)}" is not a function.`);
		return qr(this[$r]), r(...t);
	}, ri.set(e, t)), t;
}
var ai = class extends E {
	boundFns;
	cachedReceiver;
	outputRef;
	tagRef;
	index;
	signal;
	self;
	constructor(e, t, n, r) {
		super(), this.outputRef = e, this.tagRef = t, this.index = n, this.signal = r;
	}
	get(e, t, n) {
		if (t === Qr) return this.outputRef.current;
		if (t === $r) return this.signal;
		if (t === Or) return this.index;
		if (t === D) return this.self;
		if (t === O) return this.tagRef.current;
		let r = T(t, "ClientProxy");
		if (r !== !1) return r;
		let i = this.outputRef.current[t];
		if (typeof i == "function") {
			if (n === void 0) return i;
			this.boundFns && this.cachedReceiver === n || (this.boundFns = /* @__PURE__ */ new Map(), this.cachedReceiver = n);
			let e = this.boundFns.get(t);
			return e || (e = ii(t).bind(n), this.boundFns.set(t, e)), e;
		}
		return i;
	}
	ownKeys() {
		return Object.keys(this.outputRef.current);
	}
	has(e, t) {
		return t === Qr || t === $r || t === Or || t === D || t === O || t in this.outputRef.current;
	}
}, oi = (e) => {
	let t = H(null), n = H(null), r = U(() => ({}), [e.hook, e.key]), i = jr().length, { signal: a, markChanged: o } = Br(), s = U(() => {
		let e = new ai(t, n, i, a), r = new Proxy({}, e);
		return e.self = r, r;
	}, [i, a]), c = Mr(s, function() {
		return nr(e);
	});
	return t.current || (t.current = c, n.current = r), W(() => {
		let e = t.current !== c || n.current !== r;
		t.current = c, n.current = r, e && a && o(a);
	}), {
		methods: s,
		state: c.getState?.(),
		key: e.key
	};
}, si = G(oi), ci = 0, li = 0, ui = (e) => {
	ci++, li++;
	try {
		return e();
	} finally {
		li--, ci++;
	}
}, di = (e) => {
	let t, n = /* @__PURE__ */ new Map(), r = -1, i = (t) => {
		if (li === 0) return ni(e[t]());
		if (r !== ci) n.clear(), r = ci;
		else {
			let e = n.get(t);
			if (e) return e.signals.forEach(qr), e.untracked && qr(void 0), e.state;
		}
		let { value: i, signals: a, untracked: o } = Jr(() => ni(e[t]()));
		return n.set(t, {
			state: i,
			signals: a,
			untracked: o
		}), i;
	};
	class a extends E {
		get(t, n) {
			let r = T(n, "OptionalAssistantState");
			if (r !== !1) return r;
			let a = n;
			if (!L(a) && P(e[a])) return i(a);
		}
		ownKeys() {
			return te(e);
		}
		has(t, n) {
			return !L(n) && n in e;
		}
	}
	class o extends E {
		get(e, n) {
			let r = T(n, "AssistantState");
			if (r !== !1) return r;
			if (n === "optional") return t ??= new Proxy({}, new a());
			let o = n;
			if (!L(o)) return i(o);
		}
		ownKeys() {
			return [...te(e), "optional"];
		}
		has(t, n) {
			return n === "optional" || !L(n) && n in e;
		}
	}
	return new Proxy({}, new o());
}, fi = /* @__PURE__ */ new WeakMap(), pi = (e) => {
	let t = fi.get(e);
	return t || (t = di(e), fi.set(e, t)), t;
}, mi = $t(void 0), hi = (e, t) => {
	let n = en(mi);
	return je(mi, e ?? n, t);
}, gi = (e, t) => {
	if (Array.isArray(e) !== Array.isArray(t)) return !1;
	if (Array.isArray(e) && Array.isArray(t)) {
		if (e.length !== t.length) return !1;
		for (let n = 0; n < e.length; n++) if (!Object.is(e[n], t[n])) return !1;
		return !0;
	}
	let n = Object.keys(e);
	return n.length === Object.keys(t).length && n.every((n) => Object.hasOwn(t, n) && Object.is(e[n], t[n]));
}, _i = Symbol("assistant-ui.derived-hook"), vi = (e) => {
	e[_i] = !0;
}, yi = (e) => e[_i] === !0, bi = (e) => {
	try {
		e();
	} catch (e) {
		console.error("NotificationManager: subscriber callback error", e);
	}
}, xi = (e) => {
	console.error("NotificationManager: event listener error", e);
}, Si = (e, t, n) => {
	try {
		let r = e(t, n);
		r !== null && (typeof r == "object" || typeof r == "function") && typeof r.then == "function" && Promise.resolve(r).catch(xi);
	} catch (e) {
		xi(e);
	}
}, Ci = () => {
	let e = /* @__PURE__ */ new Map(), t = /* @__PURE__ */ new Set(), n = /* @__PURE__ */ new Set(), r = /* @__PURE__ */ new Set();
	return {
		on(n, r) {
			let i = r;
			if (n === "*") return t.add(i), () => t.delete(i);
			let a = e.get(n);
			return a || (a = /* @__PURE__ */ new Set(), e.set(n, a)), a.add(i), () => {
				a.delete(i), a.size === 0 && e.get(n) === a && e.delete(n);
			};
		},
		emit(n, r, i) {
			(e.has(n) || t.size !== 0) && queueMicrotask(() => {
				let a = e.get(n);
				if (a) for (let e of a) Si(e, r, i);
				if (t.size > 0) {
					let e = {
						event: n,
						payload: r
					};
					for (let n of t) Si(n, e, i);
				}
			});
		},
		subscribe(e) {
			return n.add(e), () => n.delete(e);
		},
		markChanged(e) {
			e.version++, r.add(e);
		},
		invalidate(e) {
			e.version++, ui(() => {
				for (let t of [...e.readers]) bi(t);
			});
		},
		notifySubscribers() {
			ui(() => {
				for (let e of n) bi(e);
				if (r.size === 0) return;
				let e = /* @__PURE__ */ new Set();
				for (let t of r) for (let n of t.readers) e.add(n);
				r.clear();
				for (let t of e) bi(t);
			});
		}
	};
}, wi = () => V(Ci)[0], Ti = () => {
	let [e] = V(() => ({
		controller: new AbortController(),
		generation: 0
	}));
	return St(() => {
		let t = ++e.generation;
		return () => queueMicrotask(() => {
			e.generation === t && e.controller.abort();
		});
	}, [e]), e.controller.signal;
}, Ei = (e) => {
	let t = U(() => ({}), []);
	return t.v !== void 0 && gi(t.v, e) ? t.v : (t.v = e, e);
}, Di = (e) => {
	let t = K(2), n = H(void 0), r;
	return t[0] === e ? r = t[1] : (r = (t) => {
		let r = e(t);
		return n.current !== void 0 && gi(n.current, r) ? n.current : (n.current = r, r);
	}, t[0] = e, t[1] = r), r;
}, Oi = (() => {
	try {
		return !1;
	} catch {
		return !1;
	}
})(), ki = (e, t) => {
	let n = { ...e }, r = /* @__PURE__ */ new Set(), i = !0;
	for (; i;) {
		i = !1;
		for (let e of Object.values(n)) {
			if (r.has(e.hook)) continue;
			r.add(e.hook);
			let a = wr(e.hook);
			if (a) {
				a(n, t), i = !0;
				break;
			}
		}
	}
	return n;
}, Ai = (e) => yi(e.hook), ji = (e) => {
	if (!Ai(e)) return {
		source: "root",
		query: {}
	};
	let t = e.args[0];
	return {
		source: t.source,
		query: t.query ?? {}
	};
}, Mi = Symbol.for("aui.event-receiver-ref"), Ni = (e, t) => {
	let n = e === pr ? mr() : e, r = Object.create(n);
	Object.assign(r, t);
	let i;
	return Object.defineProperty(r, "optional", {
		get: () => i ??= re(r),
		enumerable: !1
	}), r;
}, Pi = ({ notifications: e, clientRef: t }) => U(() => ({
	subscribe: e.subscribe,
	on: function(n, r) {
		if (!this) throw Error("const { on } = useAui() is not supported. Use aui.on() instead.");
		let { scope: i, event: a } = Tr(n), o = n[Mi];
		if (i !== "*" && !o && F(this[i])) throw Error(`Scope "${i}" is not available. Use { scope: "*", event: "${a}" } to listen globally.`);
		let s = e.on(a, (e, n) => {
			if (i === "*") return r(e);
			let a = ((o ?? t).current ?? this)[i];
			if (!P(a)) return;
			let s = I(a);
			if (s === n[kr(s)]) return r(e);
		});
		if (i !== "*") {
			if (o) {
				if (t.parent === pr) return s;
			} else if (F(t.parent[i])) return s;
		}
		let c = t.parent.on(n, r);
		return () => {
			s(), c();
		};
	}
}), [e, t]), Fi = (e) => {
	let t = K(5), n;
	t[0] === e ? n = t[1] : (n = ji(e), t[0] = e, t[1] = n);
	let { source: r, query: i } = n, a = Ei(i), o;
	return t[2] !== r || t[3] !== a ? (o = {
		source: r,
		query: a
	}, t[2] = r, t[3] = a, t[4] = o) : o = t[4], Ei(o);
}, Ii = (e) => N(e) ? () => (qr(void 0), e) : () => e, Li = (e, t) => {
	let n = K(3), r;
	return n[0] !== t || n[1] !== e ? (r = t ? e : si(e), n[0] = t, n[1] = e, n[2] = r) : r = n[2], nr(r);
}, Ri = G((e, t) => {
	let n = br(), r = Ai(t), i = Li(t, r), a = r ? i : i.methods, o = Fi(t), s = U(() => j({
		name: e,
		...o
	}, Ii(a)), [
		e,
		o,
		a
	]);
	return n[e] = s, s;
}), zi = (e) => {
	let t = K(2), n;
	return t[0] === e ? n = t[1] : (n = e.map(Zi), t[0] = e, t[1] = n), sr(n);
}, Bi = (e, t) => {
	let n = Ei(t), r = U(() => ({}), []);
	return r.deps !== n && (r.deps = n, r.client = e), r.client;
}, Vi = ({ parent: e, entries: t, clientRef: n, notifications: r }) => {
	let i = Ni(e, Pi({
		notifications: r,
		clientRef: n
	}));
	return { client: Bi(i, [e, ...Fr(U(() => ({
		clientRef: n,
		emit: r.emit,
		markChanged: r.markChanged,
		invalidate: r.invalidate
	}), [
		n,
		r.emit,
		r.markChanged,
		r.invalidate
	]), function() {
		return xr(i, function() {
			return zi(t);
		});
	})]) };
}, Hi = ({ parent: e, entries: t, destroySignal: n }) => {
	let r = H({
		parent: e,
		current: null
	}).current, { value: i, effects: a } = lr(function() {
		let i = wi(), { client: a } = hi(n, function() {
			return Vi({
				parent: e,
				entries: t,
				clientRef: r,
				notifications: i
			});
		});
		return W(() => e.subscribe(i.notifySubscribers), [e, i]), W(() => i.notifySubscribers()), a;
	});
	return St(() => {
		r.parent = e, r.current = i;
	}, [
		i,
		e,
		r
	]), {
		client: i,
		effects: a
	};
}, Ui = !1, Wi = () => {
	Ui || (Ui = !0, console.warn("[assistant-ui] useAui({ ... }) is deprecated. Build the scopes with AuiConfig({ ... }) and pass them as <AssistantRuntimeProvider config={config}> or <AuiProvider extends={useAui()} config={config}>. See https://www.assistant-ui.com/docs/migrations/v0-15"));
}, Gi = ({ parent: e, entries: t, destroySignal: n }) => {
	let r = H({
		parent: e,
		current: null
	}).current, { value: i, effects: a } = lr(function() {
		let i = wi(), a = $n(function() {
			return hi(n, function() {
				return Vi({
					parent: e,
					entries: t,
					clientRef: r,
					notifications: i
				});
			});
		}), o = bt(a.subscribe, () => a.getValue().client, () => a.getValue().client);
		return W(() => {
			let t = () => vn(() => {
				r.current = a.getValue().client, i.notifySubscribers();
			}), n = a.subscribe(t), o = e.subscribe(t);
			return () => {
				n(), o();
			};
		}, [
			a,
			e,
			i
		]), o;
	});
	return St(() => {
		r.parent = e, r.current = i;
	}, [
		i,
		e,
		r
	]), {
		client: i,
		effects: a
	};
}, Ki = (e, t, n, r) => {
	let { get: i } = r.args[0], a = Zr(e.subscribe, () => i(e)), o = Fi(r), s = U(() => j({
		name: n,
		...o
	}, Ii(a)), [
		n,
		o,
		a
	]);
	return t[n] = s, s;
}, qi = (e, t) => {
	if (Oi) {
		let [e] = V(() => t.map(([e]) => e).join(",")), n = t.find(([, e]) => !Ai(e));
		if (n) throw Error(`Scope "${n[0]}" is a root scope but this useAui mounted derived-only; remount with a new key to change scope kinds.`);
		let r = t.map(([e]) => e).join(",");
		if (r !== e) throw Error(`A derived-only config mounted scopes [${e}] but now has [${r}]; remount with a new key to change the scope set.`);
	}
	let n = H({
		parent: e,
		current: null
	}).current, r = Ni(e, {
		subscribe: e.subscribe,
		on: function(t, r) {
			if (!this) throw Error("const { on } = useAui() is not supported. Use aui.on() instead.");
			let { scope: i, event: a } = Tr(t);
			if (i === "*") return e.on(t, r);
			let o = t[Mi];
			if (!o && F(this[i])) throw Error(`Scope "${i}" is not available. Use { scope: "*", event: "${a}" } to listen globally.`);
			return e.on({
				scope: i,
				event: a,
				[Mi]: o ?? n
			}, r);
		}
	}), i = Bi(r, [e, ...t.map(([t, n]) => Ki(e, r, t, n))]);
	return St(() => {
		n.parent = e, n.current = i;
	}, [
		i,
		e,
		n
	]), i;
}, Ji = (e, t) => {
	let n = K(8), r;
	n[0] !== t || n[1] !== e ? (r = Object.entries(ki(t, e)), n[0] = t, n[1] = e, n[2] = r) : r = n[2];
	let i = r, a;
	n[3] === i ? a = n[4] : (a = () => i.length === 0 || i.some(Qi), n[3] = i, n[4] = a);
	let [o] = V(a), s;
	return n[5] !== i || n[6] !== o ? (s = {
		entries: i,
		rooted: o
	}, n[5] = i, n[6] = o, n[7] = s) : s = n[7], s;
}, Yi = (e, t, n, r) => {
	let { entries: i, rooted: a } = Ji(e, t);
	return a ? n({
		parent: e,
		entries: i,
		destroySignal: r
	}) : { client: qi(e, i) };
}, Xi = (e, t, n) => Yi(e, t, Hi, n);
function q(e) {
	let t = br();
	if (e) {
		Oi && Wi();
		let { client: n, effects: r } = Yi(t, e, Gi, Ti());
		return r && yr(n, r), n;
	}
	return t;
}
function Zi(e) {
	let [t, n] = e;
	return er(t, Ri(t, n));
}
function Qi(e) {
	let [, t] = e;
	return !Ai(t);
}
// node_modules/@assistant-ui/store/dist/useAuiState.js
var J = (e) => {
	let t = K(5), n = q(), r;
	t[0] === n ? r = t[1] : (r = pi(n), t[0] = n, t[1] = r);
	let i = r, a;
	t[2] !== i || t[3] !== e ? (a = () => e(i), t[2] = i, t[3] = e, t[4] = a) : a = t[4];
	let o = Zr(n.subscribe, a);
	if (typeof o == "object" && o && (o === i || o === i.optional)) throw Error("You tried to return the entire AssistantState. This is not supported due to technical limitations.");
	return xt(o), o;
}, $i = (e) => {
	let t = K(3), { get: n } = e, r = q(), i;
	return t[0] !== r || t[1] !== n ? (i = () => n(r), t[0] = r, t[1] = n, t[2] = i) : i = t[2], J(i);
};
vi($i);
var ea = G($i), ta = (e) => {
	if (e.key === void 0) throw Error("useClientLookup: Element has no key");
	return e.key;
};
function na(e) {
	let t = K(12), n;
	t[0] === e ? n = t[1] : (n = e.map(aa), t[0] = e, t[1] = n);
	let r = sr(n), i;
	t[2] === e ? i = t[3] : (i = e.reduce(ia, Object.create(null)), t[2] = e, t[3] = i);
	let a = i, o;
	t[4] === r ? o = t[5] : (o = r.map(ra), t[4] = r, t[5] = o);
	let s = o, c;
	t[6] !== a || t[7] !== r ? (c = (e) => {
		if ("index" in e) {
			if (e.index < 0 || e.index >= r.length) throw Error(`useClientLookup: index ${e.index} out of bounds (length: ${r.length}) (ignore if recovered)`);
			return r[e.index].methods;
		}
		let t = a[e.key];
		if (t === void 0) throw Error(`useClientLookup: key "${e.key}" not found (ignore if recovered)`);
		return r[t].methods;
	}, t[6] = a, t[7] = r, t[8] = c) : c = t[8];
	let l;
	return t[9] !== s || t[10] !== c ? (l = {
		state: s,
		get: c
	}, t[9] = s, t[10] = c, t[11] = l) : l = t[11], l;
}
function ra(e) {
	return e.state;
}
function ia(e, t, n) {
	return e[ta(t)] = n, e;
}
function aa(e) {
	return er(ta(e), si(e), e.deps);
}
// node_modules/@assistant-ui/store/dist/utils/viewport-scroll.js
var oa = (e, t = 0) => t === 0 ? Math.abs(e.scrollHeight - e.scrollTop - e.clientHeight) <= 1 || e.scrollHeight <= e.clientHeight : e.scrollHeight - t - e.scrollTop - e.clientHeight <= 1 || e.scrollHeight - t <= e.clientHeight, sa = (e, t = 0) => t === 0 ? e.scrollHeight > e.clientHeight + 1 : e.scrollHeight - t > e.clientHeight + 1, ca = (e) => e.nodeType === Node.ELEMENT_NODE, la = (e, t) => {
	let n = [], r = typeof ResizeObserver < "u" ? new ResizeObserver(() => t()) : null;
	if (r) {
		r.observe(e);
		for (let t of e.children) r.observe(t);
		n.push(() => r.disconnect());
	}
	if (typeof MutationObserver < "u") {
		let i = new MutationObserver((n) => {
			if (r) {
				for (let t of n) if (t.target === e) {
					for (let e of t.addedNodes) ca(e) && r.observe(e);
					for (let e of t.removedNodes) ca(e) && r.unobserve(e);
				}
			}
			n.some((e) => e.type !== "attributes" || e.attributeName !== "style") && t();
		});
		i.observe(e, {
			childList: !0,
			subtree: !0,
			attributes: !0,
			characterData: !0
		}), n.push(() => i.disconnect());
	}
	return () => {
		for (let e of n) e();
	};
}, ua = "[data-message-id]", da = "[aria-expanded], summary", fa = "textarea, select, [contenteditable]:not([contenteditable='false']), input:not([type='checkbox']):not([type='radio']):not([type='button']):not([type='submit']):not([type='reset']):not([type='image']):not([type='range']):not([type='file']):not([type='color'])", pa = /* @__PURE__ */ new Set([
	" ",
	"ArrowUp",
	"ArrowDown",
	"PageUp",
	"PageDown",
	"Home",
	"End"
]), ma = /* @__PURE__ */ new Set([
	"ArrowUp",
	"PageUp",
	"Home"
]), ha = (e) => {
	let t = e.closest(da);
	if (!t) return !1;
	if (t.tagName === "SUMMARY") return t.parentElement?.hasAttribute("open") === !1;
	let n = t.getAttribute("aria-haspopup");
	return t.getAttribute("aria-expanded") === "false" && (n === null || n === "false") && t.getAttribute("role") !== "combobox";
}, ga = (e) => ma.has(e.key) || e.key === " " && e.shiftKey, _a = (e, t) => e.getBoundingClientRect().top - t.getBoundingClientRect().top, va = (e) => {
	let t = e.querySelector(ua), n = t?.dataset.messageId;
	return t && n ? {
		id: n,
		offset: _a(t, e)
	} : null;
}, ya = (e) => {
	let { top: t, bottom: n } = e.getBoundingClientRect(), r = null;
	for (let i of e.querySelectorAll(ua)) {
		let e = i.getBoundingClientRect();
		if (e.bottom <= t) continue;
		if (e.top >= n) break;
		let a = i.dataset.messageId;
		if (a) {
			if (e.top >= t) return {
				id: a,
				offset: e.top - t
			};
			r ??= {
				id: a,
				offset: e.top - t
			};
		}
	}
	return r;
}, ba = (e, t) => {
	for (let n of e.querySelectorAll(ua)) if (n.dataset.messageId === t) return n;
	return null;
}, xa = (e) => {
	let t = null, n = null, r = null, i = !0, a = !0, o = !1, s = !1, c = !1, l = null, u = null, d = 0, f = 0, p = /* @__PURE__ */ new Map(), m = !1, h = !1, g = 0, _ = 0, v = 0, y = 0, b = null, x = null, S = null, C = 0, w = (e) => {
		if (!t) return !1;
		let n = ba(t, e.id);
		if (!n) return !1;
		let r = _a(n, t) - e.offset;
		return C = t.scrollTop + r, Math.abs(r) >= 1 && t.scrollTo({
			top: C,
			behavior: "instant"
		}), C = t.scrollTop, !0;
	}, T = (t) => {
		t !== i && (i = t, e.onAtBottomChange(t));
	}, E = () => {
		b !== null && (cancelAnimationFrame(b), b = null);
	}, D = () => {
		c = !1, l !== null && (cancelAnimationFrame(l), l = null);
	}, O = () => {
		c = !0, l !== null && cancelAnimationFrame(l), l = requestAnimationFrame(() => {
			l = requestAnimationFrame(() => {
				l = null, c = !1;
			});
		});
	}, k = (e = "auto") => {
		t && (a = !0, o = !1, s = !1, D(), r = e, S = null, t.scrollTo?.({
			top: t.scrollHeight,
			behavior: e
		}), g = t.scrollTop, _ = t.scrollHeight, j());
	}, A = (e) => {
		r = e, typeof requestAnimationFrame < "u" && (E(), b = requestAnimationFrame(() => {
			b = null, k(e);
		}));
	}, j = ({ preserveFollow: n = !1, insetShrank: i = !1, userScroll: c = !1 } = {}) => {
		if (!t) return;
		S && Math.abs(t.scrollTop - C) >= 1 && (S = null);
		let { autoScroll: l, holdFollow: u } = e.getOptions(), f = oa(t, d), p = t.clientHeight, m = Math.max(0, _ - p), h = Math.min(g, m), v = t.scrollTop < h && t.scrollHeight >= _, y = c && t.scrollHeight >= _ && t.scrollTop < g && t.scrollTop > m, b = v || y;
		u || f || l && (n || r !== null || o || !b && !i) || (a = !1), r !== null && !f && g < t.scrollTop || (f ? (sa(t, d) && (r = null, o && s && (o = !1), s = !1), a = !0) : b && (r = null, E(), a = !1), (f || r === null) && T(f)), g = t.scrollTop, _ = t.scrollHeight, x = va(t);
	}, M = () => j({ userScroll: c }), N = () => {
		if (b !== null) return;
		let { autoScroll: t, holdFollow: n } = e.getOptions();
		r && n ? r = null : r ? k(r) : !n && t && a && !o ? k("instant") : S && !w(S) && (S = null);
	}, P = () => {
		if (!t) return;
		for (let e of p.values()) e.measure && (e.height = e.measure());
		let e = R(), { scrollHeight: n, clientHeight: r } = t;
		n === v && r === y ? e !== null && (e && N(), j({ insetShrank: !e })) : (v = n, y = r, e === !1 && j({ insetShrank: !0 }), N(), j({ insetShrank: e === !1 }));
	}, F = () => {
		(r !== null || b !== null) && (r = null, E(), j({ preserveFollow: !0 }));
	}, I = (e) => {
		e.key !== "Enter" && !pa.has(e.key) || e.target?.closest?.(fa) || F();
	}, ee = (e) => {
		let t = e.target;
		t?.closest?.(ua) && !t.closest(fa) && ha(t) && (o = !0, s = !1, r = null, E());
	}, L = (e) => e.touches?.[0]?.clientY ?? null, te = (e) => {
		for (let n = e instanceof Element ? e : null; n && n !== t; n = n.parentElement) if (n.scrollTop > 0 && /^(auto|scroll)$/.test(getComputedStyle(n).overflowY)) return !0;
		return !1;
	}, ne = (e) => {
		let n = !1;
		if (e.type === "keydown") {
			let t = e;
			if (!pa.has(t.key) || e.target?.closest?.(fa)) return;
			n = ga(t);
		} else if (e.type === "pointerdown") {
			if (e.target !== t) return;
		} else if (e.type === "wheel") n = e.deltaY < 0;
		else if (e.type === "touchmove") {
			let t = L(e);
			n = t !== null && u !== null && t > u, u = t;
		}
		n && !te(e.target) ? O() : D(), s = !0;
	}, re = (e) => {
		u = L(e);
	}, ie = () => {
		S = null;
	}, ae = () => {
		m ? e.getOptions().scrollToBottomOnInitialize && !h && (h = !0, r === null && A("instant")) : h = !1;
	}, R = () => {
		let t = f;
		for (let e of p.values()) t += e.height;
		if (d === t) return null;
		let n = t > d;
		return d = t, e.onContentInsetChange?.(t), n;
	}, z = () => {
		let e = R();
		if (e === null) return;
		let n = t !== null && (t.scrollHeight !== v || t.clientHeight !== y);
		!e && n && j({ insetShrank: !0 }), (e || n) && N(), j({ insetShrank: !e }), t && (v = t.scrollHeight, y = t.clientHeight);
	};
	return {
		attach: (e) => {
			n?.(), t = e, r = null, g = e.scrollTop, _ = e.scrollHeight, v = 0, y = 0, h = !1, a = !0, o = !1, s = !1, D(), u = null, x = null, S = null, C = e.scrollTop, T(!0);
			let i = la(e, P);
			e.addEventListener("scroll", M), e.addEventListener("pointerdown", F), e.addEventListener("wheel", F, { passive: !0 }), e.addEventListener("touchstart", F, { passive: !0 }), e.addEventListener("keydown", I), e.addEventListener("click", ee, !0);
			for (let t of [
				"pointerdown",
				"wheel",
				"touchmove",
				"keydown"
			]) e.addEventListener(t, ne, { passive: !0 });
			e.addEventListener("touchstart", re, { passive: !0 });
			for (let t of [
				"pointerdown",
				"wheel",
				"touchstart",
				"keydown"
			]) e.addEventListener(t, ie, { passive: !0 });
			ae(), d > 0 && N();
			let c = () => {
				if (n === c) {
					i(), e.removeEventListener("scroll", M), e.removeEventListener("pointerdown", F), e.removeEventListener("wheel", F), e.removeEventListener("touchstart", F), e.removeEventListener("keydown", I), e.removeEventListener("click", ee, !0);
					for (let t of [
						"pointerdown",
						"wheel",
						"touchmove",
						"keydown"
					]) e.removeEventListener(t, ne);
					e.removeEventListener("touchstart", re);
					for (let t of [
						"pointerdown",
						"wheel",
						"touchstart",
						"keydown"
					]) e.removeEventListener(t, ie);
					E(), D(), t === e && (t = null), n = null;
				}
			};
			return n = c, c;
		},
		get isAtBottom() {
			return i;
		},
		scrollToBottom: k,
		messagesPrepended: (n) => {
			if (!t || e.getOptions().autoScroll && a && !o || r !== null) return;
			let i = x;
			if (i?.id === n && w(i)) S = ya(t) ?? i;
			else {
				let e = t.scrollHeight - (_ - g);
				Math.abs(t.scrollTop - e) >= 1 && t.scrollTo({
					top: e,
					behavior: "instant"
				});
			}
			g = t.scrollTop, _ = t.scrollHeight;
		},
		setContentInset: (e) => {
			f !== e && (f = e, z());
		},
		registerContentInset: (e) => {
			let t = Symbol(), n = {
				height: 0,
				measure: e
			};
			return p.set(t, n), {
				setHeight: (e) => {
					p.has(t) && n.height !== e && (n.height = e, z());
				},
				unregister: () => {
					p.delete(t) && z();
				}
			};
		},
		setHasMessages: (e) => {
			m = e, ae();
		},
		runStarted: () => {
			S = null, o = !1, s = !1, e.getOptions().scrollToBottomOnRunStart && A("auto");
		},
		threadSwitched: () => {
			S = null, o = !1, s = !1, D(), e.getOptions().scrollToBottomOnThreadSwitch && A("instant");
		},
		dispose: () => {
			n?.(), E();
		}
	};
}, Sa = Symbol("skip-update"), Ca = (e, ...t) => {
	let n = [];
	for (let r of e) try {
		r(...t);
	} catch (e) {
		n.push(e);
	}
	if (n.length === 1) throw n[0];
	if (n.length > 1) {
		for (let e of n) console.error(e);
		throw AggregateError(n);
	}
}, wa = (e) => {
	Ca(e);
}, Ta = (e, t) => {
	try {
		e();
	} catch (e) {
		console.error("[assistant-ui] Subscription rollback cleanup threw", e);
	}
	throw t;
}, Ea = (e, t) => e === void 0 || t === void 0 ? e === t : gi(e, t), Da = class {
	_subscribers = /* @__PURE__ */ new Set();
	subscribe(e) {
		return this._subscribers.add(e), () => this._subscribers.delete(e);
	}
	waitForUpdate() {
		return new Promise((e) => {
			let t = this.subscribe(() => {
				t(), e();
			});
		});
	}
	_notifySubscribers() {
		Ca(this._subscribers);
	}
}, Oa = class {
	_subscriptions = /* @__PURE__ */ new Set();
	_connection;
	get isConnected() {
		return !!this._connection;
	}
	notifySubscribers(e, t) {
		t ? h(this._subscriptions, e, t) : Ca(this._subscriptions, e);
	}
	_updateConnection() {
		if (this._subscriptions.size > 0) {
			if (this._connection) return;
			this._connection = this._connect();
		} else {
			let e = this._connection;
			this._connection = void 0, e?.();
		}
	}
	subscribe(e) {
		this._subscriptions.add(e);
		try {
			this._updateConnection();
		} catch (t) {
			throw this._subscriptions.delete(e), t;
		}
		return () => {
			this._subscriptions.delete(e), this._updateConnection();
		};
	}
}, ka = class extends Oa {
	get path() {
		return this.binding.path;
	}
	binding;
	constructor(e) {
		super(), this.binding = e;
		let t = e.getState();
		if (t === Sa) throw Error("Entry not available in the store");
		this._previousState = t;
	}
	_previousState;
	getState = () => (this.isConnected || this._syncState(), this._previousState);
	_syncState() {
		let e = this.binding.getState();
		return e === Sa || Ea(e, this._previousState) ? !1 : (this._previousState = e, !0);
	}
	_connect() {
		let e = this.binding.subscribe(() => {
			this._syncState() && this.notifySubscribers();
		});
		try {
			return this._syncState(), e;
		} catch (t) {
			throw Ta(e, t);
		}
	}
}, Aa = class extends Oa {
	get path() {
		return this.binding.path;
	}
	binding;
	constructor(e) {
		super(), this.binding = e;
	}
	_previousStateDirty = !0;
	_previousState;
	getState = () => {
		if (!this.isConnected || this._previousStateDirty) {
			let e = this.binding.getState();
			e === Sa || this._previousState !== void 0 && Ea(e, this._previousState) || (this._previousState = e), this._previousStateDirty = !1;
		}
		if (this._previousState === void 0) throw Error("Entry not available in the store");
		return this._previousState;
	};
	_connect() {
		let e = this.binding.subscribe(() => {
			this._previousStateDirty = !0, this.notifySubscribers();
		});
		return this._previousStateDirty = !0, e;
	}
}, ja = class extends Oa {
	get path() {
		return this.binding.path;
	}
	binding;
	constructor(e) {
		super(), this.binding = e;
	}
	getState() {
		return this.binding.getState();
	}
	outerSubscribe(e) {
		return this.binding.subscribe(e);
	}
	_connect() {
		let e = () => {
			this.notifySubscribers();
		}, t = this.binding.getState(), n = t?.subscribe(e), r = () => {
			let r = this.binding.getState();
			if (r === t) return;
			t = r;
			let i = n;
			n = void 0;
			try {
				i?.();
			} finally {
				n = r?.subscribe(e), e();
			}
		}, i;
		try {
			i = this.outerSubscribe(r);
		} catch (e) {
			throw Ta(() => n?.(), e);
		}
		return () => wa([() => i(), () => n?.()]);
	}
}, Ma = class extends Oa {
	config;
	constructor(e) {
		super(), this.config = e;
	}
	getState() {
		return this.config.binding.getState();
	}
	outerSubscribe(e) {
		return this.config.binding.subscribe(e);
	}
	_connect() {
		let e = `Runtime event "${this.config.event}"`, t = (t) => {
			this.notifySubscribers(t, e);
		}, n = this.config.binding.getState(), r = n?.unstable_on(this.config.event, t), i = () => {
			let e = this.config.binding.getState();
			if (e === n) return;
			n = e;
			let i = r;
			r = void 0;
			try {
				i?.();
			} finally {
				r = e?.unstable_on(this.config.event, t), this.config.notifyOnRebind && t({});
			}
		}, a;
		try {
			a = this.outerSubscribe(i);
		} catch (e) {
			throw Ta(() => r?.(), e);
		}
		return () => wa([() => a(), () => r?.()]);
	}
}, Na = "\n\n", Pa = (e) => e >= 55296 && e <= 56319, Fa = (e, t) => {
	let n = "";
	for (let { system: r } of e) {
		let e = n ? Na : "", i = t - n.length - e.length, a = i < r.length && Pa(r.charCodeAt(i - 1)) ? i - 1 : i;
		if (a <= 0 || (n += e + r.slice(0, a), r.length > a)) break;
	}
	return n;
}, Ia = (e, t) => {
	if (t.mergeSystem) {
		if (t.maxSystemLength !== void 0) throw Error("Pass either maxSystemLength or mergeSystem, not both. Apply the cap inside mergeSystem instead.");
		return t.mergeSystem(e);
	}
	return t.maxSystemLength === void 0 ? e.map((e) => e.system).join(Na) : Fa(e, t.maxSystemLength);
}, La = (e) => {
	if (!e.overwrite) return e;
	let { overwrite: t, ...n } = e;
	return n;
}, Ra = (e, t = {}) => {
	let n = Array.from(e).map((e) => e.getModelContext()).sort((e, t) => (t.priority ?? 0) - (e.priority ?? 0)), r = _(), i = [], a = n.reduce((e, t) => {
		let n = t.priority ?? 0;
		if (t.system && i.push({
			system: t.system,
			priority: n
		}), t.tools) for (let [i, a] of Object.entries(t.tools)) {
			let t = e.tools !== void 0 && Object.hasOwn(e.tools, i) ? e.tools[i] : void 0;
			if (t && t !== a) {
				let o = r[i];
				if (o === n) {
					if (!a.overwrite) throw Error(`You tried to define a tool with the name ${i}, but it already exists.`);
					e.tools[i] = La(a);
					continue;
				}
				let s = o > n ? t : a, c = o > n ? a : t;
				e.tools[i] = La({
					...c,
					...s
				}), r[i] = Math.max(o, n);
			} else e.tools ||= _(), e.tools[i] = La(a), Object.hasOwn(r, i) || (r[i] = n);
		}
		return t.config && (e.config = {
			...t.config,
			...e.config
		}), t.callSettings && (e.callSettings = {
			...t.callSettings,
			...e.callSettings
		}), t.unstable_composerMetadata && (e.unstable_composerMetadata = {
			...t.unstable_composerMetadata,
			...e.unstable_composerMetadata
		}), e;
	}, {}), o = Ia(i, t);
	return o && (a.system = o), a;
}, za = class {
	_providers = /* @__PURE__ */ new Map();
	_providerUnsubscribes = /* @__PURE__ */ new Map();
	_getMergeOptions;
	constructor(e = () => ({})) {
		this._getMergeOptions = e;
	}
	getModelContext() {
		return Ra(new Set(this._providers.values()), this._getMergeOptions());
	}
	registerModelContextProvider(e) {
		let t = Symbol();
		this._providers.set(t, e);
		let n;
		try {
			n = e.subscribe?.(() => {
				this.notifySubscribers();
			});
		} catch (e) {
			this._providers.delete(t);
			try {
				this.notifySubscribers();
			} catch (e) {
				console.error(e);
			}
			throw e;
		}
		this._providerUnsubscribes.set(t, n), this.notifySubscribers();
		let r = !1;
		return () => {
			if (r) return;
			r = !0, this._providers.delete(t);
			let e = this._providerUnsubscribes.get(t);
			this._providerUnsubscribes.delete(t);
			let n = !1, i, a = (e) => {
				try {
					e();
				} catch (e) {
					n ? console.error(e) : (n = !0, i = e);
				}
			};
			if (e && a(e), a(() => this.notifySubscribers()), n) throw i;
		};
	}
	_subscribers = /* @__PURE__ */ new Set();
	notifySubscribers() {
		Ca(this._subscribers);
	}
	subscribe(e) {
		return this._subscribers.add(e), () => {
			this._subscribers.delete(e);
		};
	}
}, Ba = "application/octet-stream";
function Va(e, t = Ba) {
	let n = e.match(/^data:([^;,]*)(?:;[^;,]+)*;base64,([\s\S]*)$/i);
	return n ? {
		mimeType: n[1] ? n[1].toLowerCase() : t,
		data: n[2].replace(/%([\da-f]{2})/gi, (e, t) => String.fromCharCode(Number.parseInt(t, 16))).replace(/[\t\n\r ]/g, "")
	} : null;
}
// node_modules/@assistant-ui/core/dist/runtime/utils/tool-interactions.js
var Ha = {
	entries: 32,
	payloadLength: 16384,
	logLength: 65536
}, Ua = 64, Wa = (e) => {
	let t = Object.getPrototypeOf(e);
	return t === Object.prototype || t === null;
}, Ga = (e, t, n) => {
	if (e === null) return !0;
	switch (typeof e) {
		case "string":
		case "boolean": return !0;
		case "number": return Number.isFinite(e);
		case "object": break;
		default: return !1;
	}
	if (n > Ua || t.has(e)) return !1;
	t.add(e);
	let r = Array.isArray(e) ? e.every((e) => Ga(e, t, n + 1)) : Wa(e) && Object.values(e).every((e) => Ga(e, t, n + 1));
	return t.delete(e), r;
}, Ka = (e) => typeof e == "object" && !!e && !Array.isArray(e), qa = (e) => e === "action" || e === "human-response";
function Ja(e, t = Date.now()) {
	let { type: n, payload: r } = e;
	if (!qa(n)) throw Error(`Unknown tool interaction type: ${String(n)}`);
	if (!Ga(r, /* @__PURE__ */ new Set(), 0)) throw Error("A tool interaction payload must be plain JSON.");
	if (n === "action" && !Ka(r)) throw Error("An action interaction payload must be a JSON object.");
	let i = JSON.stringify(r);
	if (i.length > Ha.payloadLength) throw Error(`A tool interaction payload is limited to ${Ha.payloadLength} characters of JSON.`);
	return {
		type: n,
		occurredAt: t,
		payload: JSON.parse(i)
	};
}
function Ya(e, t) {
	let n = [...e?.entries ?? [], t], r = e?.omitted ?? 0;
	for (; n.length > 1 && (n.length > Ha.entries || JSON.stringify(n).length > Ha.logLength);) n.shift(), r += 1;
	return r > 0 ? {
		entries: n,
		omitted: r
	} : { entries: n };
}
var Xa = (e) => {
	if (!Ka(e)) return;
	let { type: t, occurredAt: n, payload: r } = e;
	if (qa(t) && typeof n == "number" && Number.isFinite(n) && Ga(r, /* @__PURE__ */ new Set(), 0)) return t === "action" ? Ka(r) ? {
		type: t,
		occurredAt: n,
		payload: r
	} : void 0 : {
		type: t,
		occurredAt: n,
		payload: r
	};
};
function Za(e) {
	if (!Ka(e)) return;
	let { entries: t, omitted: n } = e, r = Array.isArray(t) ? t.flatMap((e) => {
		let t = Xa(e);
		return t ? [t] : [];
	}) : [], i = typeof n == "number" && Number.isInteger(n) && n > 0 ? n : 0;
	for (; r.length > 1 && (r.length > Ha.entries || JSON.stringify(r).length > Ha.logLength);) r.shift(), i += 1;
	if (r.length !== 0 || i !== 0) return i > 0 ? {
		entries: r,
		omitted: i
	} : { entries: r };
}
// node_modules/@assistant-ui/core/dist/runtime/utils/stored-message-parts.js
var Qa = (e, t) => {
	let n = {
		text: (e) => typeof e.text == "string",
		reasoning: (e) => typeof e.text == "string" || typeof e.unstable_summary == "string",
		image: (e) => typeof e.image == "string",
		file: (e) => typeof e.data == "string" && typeof e.mimeType == "string",
		audio: (e) => v(e.audio) && typeof e.audio.data == "string" && typeof e.audio.format == "string",
		data: (e) => typeof e.name == "string",
		source: (e) => typeof e.id == "string" && (e.sourceType === "url" ? typeof e.url == "string" : e.sourceType === "document" && typeof e.title == "string" && typeof e.mediaType == "string"),
		"generative-ui": (e) => v(e.spec),
		"tool-call": (e) => typeof e.toolCallId == "string" && typeof e.toolName == "string" && v(e.args) && typeof e.argsText == "string",
		...e
	};
	return (e) => v(e) && typeof e.type == "string" && (Object.hasOwn(n, e.type) ? n[e.type](e) : t(e.type));
}, $a = Qa({}, () => !0), eo = (e) => typeof e == "string", to = {
	file: {
		filename: eo,
		sourceType: (e) => e === "url" || e === "id"
	},
	image: { filename: eo },
	source: {
		title: eo,
		filename: eo
	}
}, no = (e) => {
	let t = e, n = typeof t.type == "string" && Object.hasOwn(to, t.type) ? to[t.type] : {}, r = Object.entries(n).filter(([e, n]) => t[e] !== void 0 && !n(t[e])).map(([e]) => e);
	if (r.length === 0) return e;
	let i = { ...t };
	for (let e of r) delete i[e];
	return i;
};
Qa({
	reasoning: (e) => (e.text === void 0 || typeof e.text == "string") && (e.unstable_summary === void 0 || typeof e.unstable_summary == "string") && (typeof e.text == "string" || typeof e.unstable_summary == "string"),
	"tool-call": (e) => typeof e.toolCallId == "string" && typeof e.toolName == "string" && (e.args === void 0 || v(e.args)) && (e.argsText === void 0 || typeof e.argsText == "string") && (e.args !== void 0 || e.argsText !== void 0)
}, (e) => e.startsWith("data-"));
// node_modules/assistant-stream/dist/utils/AsyncIterableStream.js
function ro() {
	let e = this.getReader(), t = !1, n = Promise.resolve(), r = (e) => {
		let t = n.then(e);
		return n = t.then(() => void 0, () => void 0), t;
	}, i = async (n) => {
		if (!t) {
			t = !0;
			try {
				return e.cancel(n);
			} finally {
				e.releaseLock();
			}
		}
	}, a = {
		next: () => r(async () => {
			if (t) return {
				done: !0,
				value: void 0
			};
			try {
				let n = await e.read();
				return n.done && (t = !0, e.releaseLock()), n;
			} catch (n) {
				throw t = !0, e.releaseLock(), n;
			}
		}),
		return: (e) => r(async () => (await i(e), {
			done: !0,
			value: e
		})),
		throw: (e) => r(async () => {
			throw await i(void 0), e;
		}),
		[Symbol.asyncIterator]() {
			return this;
		}
	}, o = Symbol.asyncDispose;
	return o && Object.defineProperty(a, o, {
		value: async () => {
			await a.return();
		},
		writable: !0,
		configurable: !0
	}), a;
}
function io(e) {
	return e[Symbol.asyncIterator] ??= ro, e;
}
// node_modules/assistant-stream/dist/utils/json/fix-json.js
var ao = /[0-9a-fA-F]/;
function oo(e) {
	let t = ["ROOT"], n = -1, r = null, i = 0, a = [], o;
	function s() {
		o !== void 0 && (a.push(JSON.parse(`"${o}"`)), o = void 0);
	}
	function c(e, i, a) {
		switch (e) {
			case "\"":
				n = i, t.pop(), t.push(a), t.push("INSIDE_STRING"), s();
				break;
			case "f":
			case "t":
			case "n":
				n = i, r = i, t.pop(), t.push(a), t.push("INSIDE_LITERAL");
				break;
			case "-":
				t.pop(), t.push(a), t.push("INSIDE_NUMBER"), s();
				break;
			case "0":
			case "1":
			case "2":
			case "3":
			case "4":
			case "5":
			case "6":
			case "7":
			case "8":
			case "9":
				n = i, t.pop(), t.push(a), t.push("INSIDE_NUMBER"), s();
				break;
			case "{":
				n = i, t.pop(), t.push(a), t.push("INSIDE_OBJECT_START"), s();
				break;
			case "[": n = i, t.pop(), t.push(a), t.push("INSIDE_ARRAY_START"), s();
		}
	}
	function l(e, r) {
		switch (e) {
			case ",":
				t.pop(), t.push("INSIDE_OBJECT_AFTER_COMMA");
				break;
			case "}": n = r, t.pop(), o = a.pop();
		}
	}
	function u(e, r) {
		switch (e) {
			case ",":
				t.pop(), t.push("INSIDE_ARRAY_AFTER_COMMA"), o = (Number(o) + 1).toString();
				break;
			case "]": n = r, t.pop(), o = a.pop();
		}
	}
	for (let s = 0; s < e.length; s++) {
		let d = e[s];
		switch (t[t.length - 1]) {
			case "ROOT":
				c(d, s, "FINISH");
				break;
			case "INSIDE_OBJECT_START":
				switch (d) {
					case "\"":
						t.pop(), t.push("INSIDE_OBJECT_KEY"), o = "";
						break;
					case "}": n = s, t.pop(), o = a.pop();
				}
				break;
			case "INSIDE_OBJECT_AFTER_COMMA":
				d === "\"" && (t.pop(), t.push("INSIDE_OBJECT_KEY"), o = "");
				break;
			case "INSIDE_OBJECT_KEY":
				switch (d) {
					case "\"":
						t.pop(), t.push("INSIDE_OBJECT_AFTER_KEY");
						break;
					case "\\":
						t.push("INSIDE_STRING_ESCAPE"), o += d;
						break;
					default: o += d;
				}
				break;
			case "INSIDE_OBJECT_AFTER_KEY":
				d === ":" && (t.pop(), t.push("INSIDE_OBJECT_BEFORE_VALUE"));
				break;
			case "INSIDE_OBJECT_BEFORE_VALUE":
				c(d, s, "INSIDE_OBJECT_AFTER_VALUE");
				break;
			case "INSIDE_OBJECT_AFTER_VALUE":
				l(d, s);
				break;
			case "INSIDE_STRING":
				switch (d) {
					case "\"":
						t.pop(), n = s, o = a.pop();
						break;
					case "\\":
						t.push("INSIDE_STRING_ESCAPE");
						break;
					default: n = s;
				}
				break;
			case "INSIDE_ARRAY_START":
				d === "]" ? (n = s, t.pop(), o = a.pop()) : (o = "0", c(d, s, "INSIDE_ARRAY_AFTER_VALUE"));
				break;
			case "INSIDE_ARRAY_AFTER_VALUE":
				switch (d) {
					case ",":
						t.pop(), t.push("INSIDE_ARRAY_AFTER_COMMA"), o = (Number(o) + 1).toString();
						break;
					case "]":
						n = s, t.pop(), o = a.pop();
						break;
					default: n = s;
				}
				break;
			case "INSIDE_ARRAY_AFTER_COMMA":
				c(d, s, "INSIDE_ARRAY_AFTER_VALUE");
				break;
			case "INSIDE_STRING_ESCAPE": {
				t.pop();
				let e = t[t.length - 1];
				d === "u" ? (t.push("INSIDE_STRING_UNICODE_ESCAPE"), i = 0) : e === "INSIDE_STRING" && (n = s), e === "INSIDE_OBJECT_KEY" && (o += d);
				break;
			}
			case "INSIDE_STRING_UNICODE_ESCAPE": {
				let e = t[t.length - 2];
				if (!ao.test(d)) {
					t.pop(), s--;
					break;
				}
				i++, i === 4 && (t.pop(), e === "INSIDE_STRING" && (n = s)), e === "INSIDE_OBJECT_KEY" && (o += d);
				break;
			}
			case "INSIDE_NUMBER":
				switch (d) {
					case "0":
					case "1":
					case "2":
					case "3":
					case "4":
					case "5":
					case "6":
					case "7":
					case "8":
					case "9":
						n = s;
						break;
					case "e":
					case "E":
					case "-":
					case "+":
					case ".": break;
					case ",":
						t.pop(), o = a.pop(), t[t.length - 1] === "INSIDE_ARRAY_AFTER_VALUE" && u(d, s), t[t.length - 1] === "INSIDE_OBJECT_AFTER_VALUE" && l(d, s);
						break;
					case "}":
						t.pop(), o = a.pop(), t[t.length - 1] === "INSIDE_OBJECT_AFTER_VALUE" && l(d, s);
						break;
					case "]":
						t.pop(), o = a.pop(), t[t.length - 1] === "INSIDE_ARRAY_AFTER_VALUE" && u(d, s);
						break;
					default: t.pop(), o = a.pop();
				}
				break;
			case "INSIDE_LITERAL": {
				let i = e.substring(r, s + 1);
				!"false".startsWith(i) && !"true".startsWith(i) && !"null".startsWith(i) ? (t.pop(), t[t.length - 1] === "INSIDE_OBJECT_AFTER_VALUE" ? l(d, s) : t[t.length - 1] === "INSIDE_ARRAY_AFTER_VALUE" && u(d, s)) : n = s;
				break;
			}
		}
	}
	let d = e.slice(0, n + 1);
	for (let n = t.length - 1; n >= 0; n--) switch (t[n]) {
		case "INSIDE_STRING":
			d += "\"";
			break;
		case "INSIDE_OBJECT_KEY":
		case "INSIDE_OBJECT_AFTER_KEY":
		case "INSIDE_OBJECT_AFTER_COMMA":
		case "INSIDE_OBJECT_START":
		case "INSIDE_OBJECT_BEFORE_VALUE":
		case "INSIDE_OBJECT_AFTER_VALUE":
			d += "}";
			break;
		case "INSIDE_ARRAY_START":
		case "INSIDE_ARRAY_AFTER_COMMA":
		case "INSIDE_ARRAY_AFTER_VALUE":
			d += "]";
			break;
		case "INSIDE_LITERAL": {
			let t = e.substring(r, e.length);
			"true".startsWith(t) ? d += "true".slice(t.length) : "false".startsWith(t) ? d += "false".slice(t.length) : "null".startsWith(t) && (d += "null".slice(t.length));
		}
	}
	return [d, a];
}
// node_modules/assistant-stream/dist/utils/json/parse-partial-json-object.js
var so = /* @__PURE__ */ e((/* @__PURE__ */ t(((e, t) => {
	var n = typeof Buffer < "u", r = /"(?:_|\\u005[Ff])(?:_|\\u005[Ff])(?:p|\\u0070)(?:r|\\u0072)(?:o|\\u006[Ff])(?:t|\\u0074)(?:o|\\u006[Ff])(?:_|\\u005[Ff])(?:_|\\u005[Ff])"\s*:/, i = /"(?:c|\\u0063)(?:o|\\u006[Ff])(?:n|\\u006[Ee])(?:s|\\u0073)(?:t|\\u0074)(?:r|\\u0072)(?:u|\\u0075)(?:c|\\u0063)(?:t|\\u0074)(?:o|\\u006[Ff])(?:r|\\u0072)"\s*:/;
	function a(e, t, a) {
		a == null && typeof t == "object" && t && (a = t, t = void 0), n && Buffer.isBuffer(e) && (e = e.toString()), e && e.charCodeAt(0) === 65279 && (e = e.slice(1));
		let s = JSON.parse(e, t);
		if (typeof s != "object" || !s) return s;
		let c = a && a.protoAction || "error", l = a && a.constructorAction || "error";
		if (c === "ignore" && l === "ignore") return s;
		if (c !== "ignore" && l !== "ignore") {
			if (r.test(e) === !1 && i.test(e) === !1) return s;
		} else if (c !== "ignore" && l === "ignore") {
			if (r.test(e) === !1) return s;
		} else if (i.test(e) === !1) return s;
		return o(s, {
			protoAction: c,
			constructorAction: l,
			safe: a && a.safe
		});
	}
	function o(e, { protoAction: t = "error", constructorAction: n = "error", safe: r } = {}) {
		let i = [e];
		for (; i.length;) {
			let e = i;
			i = [];
			for (let a of e) {
				if (t !== "ignore" && Object.prototype.hasOwnProperty.call(a, "__proto__")) {
					if (r === !0) return null;
					if (t === "error") throw SyntaxError("Object contains forbidden prototype property");
					delete a.__proto__;
				}
				if (n !== "ignore" && Object.prototype.hasOwnProperty.call(a, "constructor") && a.constructor !== null && typeof a.constructor == "object" && Object.prototype.hasOwnProperty.call(a.constructor, "prototype")) {
					if (r === !0) return null;
					if (n === "error") throw SyntaxError("Object contains forbidden prototype property");
					delete a.constructor;
				}
				for (let e in a) {
					let t = a[e];
					t && typeof t == "object" && i.push(t);
				}
			}
		}
		return e;
	}
	function s(e, t, n) {
		let { stackTraceLimit: r } = Error;
		Error.stackTraceLimit = 0;
		try {
			return a(e, t, n);
		} finally {
			Error.stackTraceLimit = r;
		}
	}
	t.exports = s, t.exports.default = s, t.exports.parse = s, t.exports.safeParse = function(e, t) {
		let { stackTraceLimit: n } = Error;
		Error.stackTraceLimit = 0;
		let r;
		try {
			r = a(e, t, { safe: !0 });
		} catch {
			r = void 0;
		} finally {
			Error.stackTraceLimit = n;
		}
		return r;
	}, t.exports.scan = o;
})))(), 1), co = Symbol("aui.parse-partial-json-object.meta"), lo = (e) => e?.[co], uo = (e) => {
	if (e.length === 0) return { [co]: {
		state: "partial",
		partialPath: []
	} };
	try {
		let t = so.default.parse(e);
		if (typeof t != "object" || !t) throw Error("argsText is expected to be an object");
		return t[co] = {
			state: "complete",
			partialPath: []
		}, t;
	} catch {
		try {
			let [t, n] = oo(e), r = so.default.parse(t);
			if (typeof r != "object" || !r) throw Error("argsText is expected to be an object");
			return r[co] = {
				state: "partial",
				partialPath: n
			}, r;
		} catch {
			return;
		}
	}
}, fo = (e, t, n) => {
	if (typeof e != "object" || !e) return t.state;
	if (t.state === "complete") return "complete";
	if (n.length === 0) return t.state;
	let [r, ...i] = n;
	if (!Object.hasOwn(e, r)) return "partial";
	let [a, ...o] = t.partialPath;
	return r === a ? fo(e[r], {
		state: "partial",
		partialPath: o
	}, i) : "complete";
}, po = (e, t) => {
	let n = lo(e);
	if (!n) throw Error("unable to determine object state");
	return fo(e, n, t.map(String));
}, mo = Symbol.for("assistant-stream.json-parser-backends.v1"), ho = globalThis, go = (e) => ho[mo]?.at(-1)?.factory(e), _o = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/, vo = /^-?$|^-?(?:0|[1-9]\d*)(?:\.\d*)?$|^-?(?:0|[1-9]\d*)(?:\.\d+)?[eE][+-]?\d*$/, yo = /^[\t\n\r ]$/, bo = /^[0-9a-fA-F]$/, xo = {
	"\"": "\"",
	"\\": "\\",
	"/": "/",
	b: "\b",
	f: "\f",
	n: "\n",
	r: "\r",
	t: "	"
}, So = (e) => typeof e == "object" && !!e, Co = (e, t, n) => {
	if (t === "__proto__" || t === "constructor" && So(n) && Object.hasOwn(n, "prototype")) throw Error("Unsafe argument key");
	e[t] = n;
}, wo = (e) => {
	if (Array.isArray(e)) return [...e];
	let t = {};
	for (let n of Object.keys(e)) Co(t, n, e[n]);
	return t;
}, To = (e, t, n, r) => {
	let i = (e, a) => {
		let o = r.has(e) ? e : wo(e);
		r.add(o);
		let s = t[a];
		if (a === t.length - 1) return Co(o, s, n), So(n) && r.add(n), o;
		let c = o[s];
		if (!So(c)) throw Error("Invalid incremental JSON path");
		return Co(o, s, i(c, a + 1)), o;
	};
	return i(e, 0);
}, Eo = (e, t, n) => {
	let r = uo("");
	for (let t of Object.keys(e)) Co(r, t, e[t]);
	let i = lo(r);
	return i.state = t, i.partialPath = n.map(String), r;
}, Do = (e) => {
	let t = [e];
	for (; t.length > 0;) {
		let e = t.pop();
		for (let n of Object.keys(e)) {
			let r = e[n];
			if (!So(r)) continue;
			let i = wo(r);
			Co(e, n, i), t.push(i);
		}
	}
	return e;
}, Oo = class e {
	backend;
	text;
	mode = "start";
	root = {};
	frames = [];
	token;
	args;
	publishedArgs;
	ownedContainers;
	constructor(e) {
		this.args = e, this.publishedArgs = e;
	}
	static from(t = "", n = uo("")) {
		return e.create(t, n, !0);
	}
	static create(t, n, r) {
		let i = new e(n);
		t.length !== 0 && (i.text = {
			length: t.length,
			previous: void 0,
			value: t
		});
		let a = t.trimEnd().endsWith("}") ? uo(t) : void 0;
		if (a && lo(a)?.state === "complete") return i.args = a, i.publishedArgs = a, i.mode = "complete", i;
		if (r) try {
			if (i.backend = go({
				text: t,
				fallback: n,
				createSnapshot: (e, t, n) => Do(Eo(e, t, [...n]))
			}), i.backend) return i.publishedArgs = i.backend.currentArgs, i;
		} catch {
			i.backend = void 0;
		}
		return i.consumeDelta(t, !0), i.args = i.snapshot(n), i.args !== n && (i.publishedArgs = i.mode === "fallback" ? i.args : void 0), i;
	}
	get currentTextLength() {
		return this.text?.length ?? 0;
	}
	get currentArgs() {
		return this.publishedArgs ??= Do(this.args);
	}
	append(t) {
		if (t.length === 0) return this;
		if (this.backend) {
			let n, r;
			try {
				n = this.backend.append(t), r = n?.currentArgs;
			} catch {
				n = void 0;
			}
			if (!n) return e.create(this.accumulatedText() + t, this.currentArgs, !1);
			let i = new e(this.args);
			return i.backend = n, i.publishedArgs = r, i.text = {
				length: this.currentTextLength + t.length,
				previous: this.text,
				value: t
			}, i;
		}
		if (this.currentTextLength === 0) return e.create(t, this.args, !1);
		if (this.mode === "complete") {
			let n = e.create(this.accumulatedText() + t, this.args, !1);
			return n.args === this.args && (n.publishedArgs = this.currentArgs), n;
		}
		let n = this.clone(), r = this.args;
		return n.consumeDelta(t), n.text = {
			length: (this.text?.length ?? 0) + t.length,
			previous: this.text,
			value: t
		}, n.args = n.snapshot(r), n.publishedArgs = n.args === r ? this.currentArgs : n.mode === "fallback" ? n.args : void 0, n;
	}
	clone() {
		let t = new e(this.args);
		return t.text = this.text, t.mode = this.mode, t.root = this.root, t.frames = this.frames.map((e) => ({
			...e,
			path: [...e.path]
		})), t.token = this.token ? {
			...this.token,
			..."path" in this.token && this.token.path ? { path: [...this.token.path] } : void 0
		} : void 0, t;
	}
	snapshot(e) {
		return this.mode === "fallback" ? uo(this.accumulatedText()) ?? e : this.mode === "start" ? e : Eo(this.root, this.mode === "complete" ? "complete" : "partial", this.partialPath());
	}
	accumulatedText() {
		let e = [];
		for (let t = this.text; t; t = t.previous) e.push(t.value);
		return e.reverse().join("");
	}
	partialPath() {
		return this.mode === "complete" ? [] : this.token && (this.token.kind === "number" || this.token.kind === "string" && this.token.role === "value") ? this.token.path : this.frames.at(-1)?.path ?? [];
	}
	isFallback() {
		return this.mode === "fallback";
	}
	consumeDelta(e, t = !1) {
		if (!this.isFallback()) {
			this.ownedContainers = t ? /* @__PURE__ */ new Set([this.root]) : /* @__PURE__ */ new Set();
			for (let t of e) if (this.consumeCharacter(t), this.isFallback()) break;
			!this.isFallback() && this.token?.kind === "string" && this.token.role === "value" ? this.writeValue(this.token.path, this.token.value) : !this.isFallback() && this.token?.kind === "number" && _o.test(this.token.value) && this.writeValue(this.token.path, Number(this.token.value)), this.ownedContainers = void 0;
		}
	}
	consumeCharacter(e) {
		let t = !0;
		for (; t && this.mode !== "fallback";) {
			if (t = !1, this.token) {
				t = this.consumeToken(e);
				continue;
			}
			if (this.mode === "complete") {
				yo.test(e) || (this.mode = "fallback");
				continue;
			}
			if (this.mode === "start") {
				if (yo.test(e)) continue;
				if (e !== "{") {
					this.mode = "fallback";
					continue;
				}
				this.mode = "parsing", this.frames.push({
					kind: "object",
					path: [],
					state: "first-key-or-end"
				});
				continue;
			}
			let n = this.frames.at(-1);
			n ? n.kind === "object" ? this.consumeObjectCharacter(n, e) : this.consumeArrayCharacter(n, e) : this.mode = "fallback";
		}
	}
	consumeObjectCharacter(e, t) {
		if (!yo.test(t)) switch (e.state) {
			case "first-key-or-end":
				t === "}" ? this.closeContainer() : t === "\"" ? (e.state = "key", this.startKeyString()) : this.mode = "fallback";
				break;
			case "key":
				t === "\"" ? this.startKeyString() : this.mode = "fallback";
				break;
			case "colon":
				t === ":" ? e.state = "value" : this.mode = "fallback";
				break;
			case "value":
				this.startValue(t, [...e.path, e.key]);
				break;
			case "comma-or-end": t === "," ? (e.state = "key", e.key = void 0) : t === "}" ? this.closeContainer() : this.mode = "fallback";
		}
	}
	consumeArrayCharacter(e, t) {
		if (!yo.test(t)) switch (e.state) {
			case "first-value-or-end":
				t === "]" ? this.closeContainer() : (e.state = "value", this.startValue(t, [...e.path, e.index]));
				break;
			case "value":
				this.startValue(t, [...e.path, e.index]);
				break;
			case "comma-or-end": t === "," ? (e.index += 1, e.state = "value") : t === "]" ? this.closeContainer() : this.mode = "fallback";
		}
	}
	startValue(e, t) {
		if (e === "{") this.writeValue(t, {}), this.frames.push({
			kind: "object",
			path: t,
			state: "first-key-or-end"
		});
		else if (e === "[") this.writeValue(t, []), this.frames.push({
			kind: "array",
			path: t,
			state: "first-value-or-end",
			index: 0
		});
		else if (e === "\"") this.writeValue(t, ""), this.startValueString(t);
		else if (e === "t" || e === "f" || e === "n") {
			let n = e === "t" ? "true" : e === "f" ? "false" : "null";
			this.writeValue(t, n === "true" || n !== "false" && null), this.token = {
				kind: "literal",
				value: n,
				offset: 1
			};
		} else e === "-" || e >= "0" && e <= "9" ? (this.token = {
			kind: "number",
			path: t,
			value: e
		}, _o.test(e) && this.writeValue(t, Number(e))) : this.mode = "fallback";
	}
	startKeyString() {
		this.token = {
			kind: "string",
			role: "key",
			value: "",
			escape: "none",
			unicode: ""
		};
	}
	startValueString(e) {
		this.token = {
			kind: "string",
			role: "value",
			path: e,
			value: "",
			escape: "none",
			unicode: ""
		};
	}
	consumeToken(e) {
		let t = this.token;
		return t.kind === "string" ? this.consumeString(t, e) : t.kind === "number" ? this.consumeNumber(t, e) : this.consumeLiteral(t, e);
	}
	consumeString(e, t) {
		if (e.escape === "unicode") return bo.test(t) ? (e.unicode += t, e.unicode.length === 4 && (e.value += String.fromCharCode(Number.parseInt(e.unicode, 16)), e.escape = "none", e.unicode = ""), !1) : (this.mode = "fallback", !1);
		if (e.escape === "single") {
			if (t === "u") return e.escape = "unicode", !1;
			let n = xo[t];
			return n === void 0 ? this.mode = "fallback" : (e.value += n, e.escape = "none"), !1;
		}
		if (t === "\\") return e.escape = "single", !1;
		if (t.charCodeAt(0) < 32) return this.mode = "fallback", !1;
		if (t !== "\"") return e.value += t, !1;
		if (this.token = void 0, e.role === "key") {
			let t = this.frames.at(-1);
			if (!t || t.kind !== "object" || e.value === "__proto__" || e.value === "prototype" && t.path.at(-1) === "constructor") return this.mode = "fallback", !1;
			t.key = e.value, t.state = "colon";
		} else this.writeValue(e.path, e.value), this.finishValue();
		return !1;
	}
	consumeNumber(e, t) {
		if (t >= "0" && t <= "9" || t === "e" || t === "E" || t === "+" || t === "-" || t === ".") {
			let n = e.value + t;
			return vo.test(n) ? (e.value = n, _o.test(e.value) && this.writeValue(e.path, Number(e.value)), !1) : (this.mode = "fallback", !1);
		}
		return _o.test(e.value) ? (this.token = void 0, this.finishValue(), !0) : (this.mode = "fallback", !1);
	}
	consumeLiteral(e, t) {
		return t === e.value[e.offset] ? (e.offset += 1, e.offset === e.value.length && (this.token = void 0, this.finishValue()), !1) : (this.mode = "fallback", !1);
	}
	finishValue() {
		let e = this.frames.at(-1);
		!e || e.state !== "value" ? this.mode = "fallback" : e.state = "comma-or-end";
	}
	closeContainer() {
		this.frames.pop(), this.frames.length === 0 ? this.mode = "complete" : this.finishValue();
	}
	writeValue(e, t) {
		try {
			this.root = To(this.root, e, t, this.ownedContainers ?? /* @__PURE__ */ new Set());
		} catch {
			this.mode = "fallback";
		}
	}
}, ko = s("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz", 7), Ao = (e, t) => new ReadableStream({
	start(n) {
		return e.start?.(t(n));
	},
	pull(n) {
		return e.pull?.(t(n));
	},
	cancel(t) {
		return e.cancel?.(t);
	}
}), jo = (e, t) => {
	let n;
	return [Ao({
		start(e) {
			n = e;
		},
		cancel(e) {
			return t?.(n, e);
		}
	}, e), n];
}, Mo = class {
	value = -1;
	up() {
		return ++this.value;
	}
}, No = class extends TransformStream {
	constructor(e) {
		super({ transform(t, n) {
			let r = (e) => n.enqueue({
				...t,
				path: [e, ...t.path]
			});
			return typeof e == "number" ? r(e) : e.value === void 0 ? e.promise.then(r) : r(e.value);
		} });
	}
};
TransformStream;
var Po = (e) => {
	let t = new Mo(), n = /* @__PURE__ */ new Map();
	return (r) => {
		r.type === "part-start" && r.path.length === 0 && n.set(t.up(), e());
		let [i, ...a] = r.path;
		if (i === void 0) return r;
		let o = n.get(i);
		if (o === void 0) throw Error("Path not found");
		return {
			...r,
			path: [o, ...a]
		};
	};
}, Fo = () => {
	let e, t, n = new Promise((n, r) => {
		e = n, t = r;
	});
	if (!e || !t) throw Error("Failed to create promise");
	return {
		promise: n,
		resolve: e,
		reject: t
	};
}, Io = () => {
	let e = /* @__PURE__ */ new Set(), t = [], n = /* @__PURE__ */ new Set(), r = 0, i = 0, a, o = 0, s = /* @__PURE__ */ new Set(), c = new Mo(), l = !1, u = !1, d = !1, f, p, m, h = 0, g, _, v = (e) => {
		for (let t of e.holds) t.reached.resolve();
		e.holds = [];
	}, y = () => {
		p = void 0;
		for (let e of s) e.reference.value = -1, e.resolve(-1);
		if (s.clear(), !_) {
			let i = [...e];
			e.clear(), t = [], n.clear(), r = 0;
			for (let e of i) e.written && (e.written.onWrite = void 0), e.orderedFinish?.delivered.resolve(), v(e);
			_ = Promise.all(i.map(async (e) => {
				try {
					await e.reader.cancel().catch(() => void 0), await e.pipeTask;
				} finally {
					e.reader.releaseLock();
				}
			})).then(() => void 0);
		}
		return _;
	}, b = (e) => {
		u || d || (d = !0, console.error(e), y(), f.error(e), g?.reject(e), g = void 0);
	}, x = (e) => {
		e.written && e.delivered >= e.written.count && (e.idleAt = i);
	}, S = (e) => {
		e.delivered < e.written.count - 1 || (e.inBusy || (e.inBusy = !0, n.add(e)), a && i > e.idleAt && (e.gate = e.gate ? Promise.all([e.gate, a]).then(() => void 0) : a));
	}, C = (t) => {
		e.delete(t), n.delete(t), t.written && (t.written.onWrite = void 0, r--);
	}, w = (n) => {
		n.promise ||= n.reader.read().then(async ({ done: r, value: i }) => {
			if (!(u || d)) {
				if (r) n.orderedFinish?.delivered.resolve(), C(n), n.reader.releaseLock(), v(n), l && e.size === 0 && h === 0 && f.close();
				else {
					if (n.gate && (await n.gate, n.gate = void 0, u || d)) return;
					for (; n.holds[0] && n.delivered >= n.holds[0].writtenBefore;) if (await n.holds[0].flushed, n.holds.shift(), u || d) return;
					if (i.type === "part-finish" && n.orderedFinish && (await n.orderedFinish.previous(), u || d)) return;
					f.enqueue(n.pathMapper?.(i) ?? i), n.delivered++, x(n);
					for (let e of n.holds) n.delivered >= e.writtenBefore && e.reached.resolve();
					i.type === "part-finish" && n.orderedFinish?.delivered.resolve();
				}
				n.promise = void 0, r || t.push(n), g?.resolve(), g = void 0;
			}
		}).catch((e) => {
			n.promise = void 0, b(e);
		});
	}, T = new ReadableStream({
		start(e) {
			f = e;
		},
		pull() {
			g = Fo();
			let e = t;
			t = [], e.length > 1 && e.sort((e, t) => e.seq - t.seq);
			for (let t of e) w(t);
			return g.promise;
		},
		async cancel() {
			u = !0;
			let e = y();
			g?.resolve(), g = void 0, await e;
		}
	}), E = (e, t) => {
		let n = {
			writtenBefore: e.written.count,
			reached: Fo(),
			flushed: t
		};
		return e.delivered >= n.writtenBefore && n.reached.resolve(), e.holds.push(n), n.reached.promise;
	}, D = (t, o) => {
		let _ = t.type === "part-start" || t.type === "step-finish" || t.type === "message-finish" || t.type === "error";
		if ((e.size > 0 || _) && (p = void 0), !p) {
			let t = [];
			p = t, h++;
			let o = m, v = _ && r > 0, y = o || v ? Fo() : void 0, x = [];
			if (y && v) for (let e of n) e.delivered < e.written.count ? x.push(E(e, y.promise)) : (n.delete(e), e.inBusy = !1);
			y && (m = y.promise), v && (i++, a = y.promise), Promise.resolve().then(async () => {
				if (o && await o, x.length > 0 && await Promise.all(x), h--, p === t && (p = void 0), !(u || d)) {
					for (let { chunk: e, partIndex: n } of t) {
						if (e.type === "part-start" && e.path.length === 0) {
							let e = c.up();
							n && (s.delete(n), n.reference.value = e, n.resolve(e));
						}
						f.enqueue(e);
					}
					l && e.size === 0 && h === 0 && f.close(), g?.resolve(), g = void 0;
				}
			}).catch(b).finally(() => {
				y && (y.resolve(), m === y.promise && (m = void 0));
			});
		}
		p.push({
			chunk: t,
			partIndex: o
		}), _ && (p = void 0);
	};
	return {
		readable: T,
		isSealed() {
			return l;
		},
		isCancelled() {
			return u;
		},
		isErrored() {
			return d;
		},
		seal() {
			l || u || d || (l = !0, e.size === 0 && h === 0 && f.close());
		},
		addStream: (t, a, s) => {
			let f = a?.catch(() => void 0);
			if (u || d) {
				t.cancel().catch(() => void 0);
				return;
			}
			if (l) throw t.cancel().catch(() => void 0), Error("Cannot add streams after the run callback has settled.");
			p = void 0;
			let h = {
				seq: o++,
				reader: t.getReader(),
				pipeTask: f,
				orderedFinish: s?.orderedFinish,
				written: s?.written,
				delivered: 0,
				idleAt: i,
				inBusy: !1,
				gate: m,
				holds: [],
				pathMapper: s?.pathTransform === "merge" ? Po(() => c.up()) : void 0
			};
			e.add(h);
			let { written: g } = h;
			g && (r++, g.onWrite = () => S(h), g.count > 0 && (h.inBusy = !0, n.add(h))), w(h);
		},
		enqueuePartStart(e) {
			if (u || d) return {
				value: -1,
				promise: Promise.resolve(-1)
			};
			if (l) throw Error("Cannot add streams after the run callback has settled.");
			let t = Fo(), n = {
				value: void 0,
				promise: t.promise
			}, r = {
				reference: n,
				resolve: t.resolve
			};
			return s.add(r), D(e, r), n;
		},
		enqueue(e) {
			if (!(u || d)) {
				if (l) throw Error("Cannot add streams after the run callback has settled.");
				D(e);
			}
		}
	};
}, Lo = (e) => e instanceof TypeError, Ro = (e, t, n) => {
	try {
		e.enqueue(t);
	} catch (e) {
		if (!Lo(e)) throw e;
		n?.(e);
	}
}, zo = (e) => {
	try {
		e.close();
	} catch (e) {
		if (!Lo(e)) throw e;
	}
}, Bo = class {
	_controller;
	_strict;
	_isClosed = !1;
	_ignoreAppends = !1;
	_warnedDropped = !1;
	constructor(e, t = {}) {
		this._controller = e, this._strict = t.strict ?? !0;
	}
	append(e, t) {
		if (this._ignoreAppends) return this;
		let n = {
			type: "text-delta",
			path: [],
			textDelta: e,
			...t != null && { providerMetadata: t }
		};
		if (this._isClosed) {
			if (this._strict) throw TypeError("Cannot append to a closed TextStreamController");
			return Ro(this._controller, n, this._warnDroppedAfterClose), this;
		}
		return Ro(this._controller, n), this;
	}
	_warnDroppedAfterClose = (e) => {
		this._warnedDropped || (this._warnedDropped = !0, console.error(`Dropped text delta for closed stream: ${String(e)}`));
	};
	close(e) {
		this._isClosed || (this._isClosed = !0, Ro(this._controller, {
			type: "part-finish",
			path: [],
			...e != null && { providerMetadata: e }
		}), zo(this._controller));
	}
	__internal_close() {
		this._isClosed || (this._ignoreAppends = !0, this.close());
	}
	__internal_truncate() {
		this._isClosed || (this._ignoreAppends = !0, this._isClosed = !0, zo(this._controller));
	}
}, Vo = Symbol.for("aui.tool-response"), Ho = "<no result>", Uo = class e {
	get [Vo]() {
		return !0;
	}
	artifact;
	result;
	isError;
	isPreliminary;
	modelContent;
	messages;
	constructor(e) {
		e.artifact !== void 0 && (this.artifact = e.artifact);
		let t = e.result;
		this.result = t === void 0 ? Ho : t, this.isError = e.isError ?? !1, e.isPreliminary && (this.isPreliminary = !0), e.modelContent !== void 0 && (this.modelContent = e.modelContent), e.messages !== void 0 && (this.messages = e.messages);
	}
	static [Symbol.hasInstance](e) {
		return typeof e == "object" && !!e && Vo in e;
	}
	static toResponse(t) {
		return t instanceof e ? t : new e({ result: t === void 0 ? Ho : t });
	}
}, Wo = class {
	_isClosed = !1;
	_hasArgsText = !1;
	_argsTextState = "open";
	_controller;
	_argsTextController;
	_options;
	constructor(e, t = {}) {
		this._controller = e, this._options = t, this._argsTextController = new Bo({
			enqueue: (e) => {
				if (this._argsTextState !== "open") throw TypeError("Cannot append to finished tool-call args");
				e.type === "text-delta" ? (this._hasArgsText = !0, this._controller.enqueue(e)) : (this._argsTextState = "finishing", queueMicrotask(() => this._finishArgsText()));
			},
			close: () => {}
		}, { strict: this._options.strict });
	}
	_finishArgsText() {
		this._argsTextState === "finishing" && (this._argsTextState = "finished", this._hasArgsText || Ro(this._controller, {
			type: "text-delta",
			textDelta: "{}",
			path: []
		}), Ro(this._controller, {
			type: "tool-call-args-text-finish",
			path: []
		}));
	}
	get argsText() {
		return this._argsTextController;
	}
	async setResponse(e) {
		if (this._isClosed) return;
		let t = e.result;
		Ro(this._controller, {
			type: "result",
			path: [],
			...e.artifact === void 0 ? {} : { artifact: e.artifact },
			result: t === void 0 ? Ho : t,
			isError: e.isError ?? !1,
			...e.isPreliminary ? { isPreliminary: !0 } : {},
			...e.modelContent === void 0 ? {} : { modelContent: e.modelContent },
			...e.messages === void 0 ? {} : { messages: e.messages }
		}), e.isPreliminary ? (this._argsTextController.close(), this._finishArgsText()) : await this.close();
	}
	setApproval(e) {
		Ro(this._controller, {
			type: "tool-call-approval",
			path: [],
			approval: e
		});
	}
	async close() {
		this._isClosed || (this._isClosed = !0, this._options.onClose?.(), this._argsTextController.close(), this._finishArgsText(), Ro(this._controller, {
			type: "part-finish",
			path: []
		}), zo(this._controller));
	}
	__internal_truncate() {
		this._isClosed || (this._isClosed = !0, this._finishArgsText(), this._argsTextController.__internal_truncate(), this._argsTextState = "finished", zo(this._controller));
	}
}, Go = (e) => {
	let t = {
		count: 0,
		onWrite: void 0
	}, [n, r] = jo((n) => e({
		get desiredSize() {
			return n.desiredSize;
		},
		enqueue(e) {
			n.enqueue(e), t.count++, t.onWrite?.();
		},
		close() {
			n.close();
		},
		error(e) {
			n.error(e);
		}
	}));
	return [
		n,
		r,
		t
	];
}, Ko = class e {
	_state;
	_parentId;
	constructor(e, t = {}) {
		this._state = e || {
			strict: t.strict ?? !0,
			merger: Io(),
			openInputs: /* @__PURE__ */ new Set(),
			lastToolCallFinish: Promise.resolve()
		};
	}
	get __internal_isClosed() {
		return this._state.merger.isSealed() || this._state.merger.isCancelled() || this._state.merger.isErrored();
	}
	get __internal_isCancelled() {
		return this._state.merger.isCancelled();
	}
	__internal_getReadable() {
		return this._state.merger.readable;
	}
	__internal_endOpenInputs() {
		this._state.append = void 0;
		for (let e of this._state.openInputs) e();
		this._state.openInputs.clear();
	}
	__internal_subscribeToClose(e) {
		this._state.closeSubscriber = e;
	}
	_addTransformedStream(e, t, n) {
		if (e.locked) throw TypeError("Cannot merge a stream that is already locked to a reader.");
		let r = e.pipeTo(t.writable).catch(async (e) => {
			throw await t.writable.abort(e).catch(() => void 0), e;
		});
		return this._state.merger.addStream(t.readable, r, n), r;
	}
	_trackOpenInput(e, t) {
		let { openInputs: n } = this._state;
		n.add(t);
		let r = () => n.delete(t);
		e.then(r, r);
	}
	_addPart(e, t, n, r, i) {
		this._state.append && (this._state.append.controller.close(), this._state.append = void 0);
		let a = this._state.merger.enqueuePartStart({
			type: "part-start",
			part: e,
			path: []
		}), o = this._addTransformedStream(t, new No(a), {
			orderedFinish: i,
			written: n
		});
		r && this._trackOpenInput(o, r);
	}
	merge(e) {
		this._addTransformedStream(e, new TransformStream(), { pathTransform: "merge" });
	}
	appendText(e) {
		(this._state.append?.kind !== "text" || this._state.append.parentId !== this._parentId) && (this._state.append = {
			kind: "text",
			parentId: this._parentId,
			controller: this.addTextPart()
		}), this._state.append.controller.append(e);
	}
	appendReasoning(e, t) {
		(t !== void 0 || this._state.append?.kind !== "reasoning" || this._state.append.parentId !== this._parentId) && (this._state.append = {
			kind: "reasoning",
			parentId: this._parentId,
			controller: this.addReasoningPart(t)
		}), (t === void 0 || e.length !== 0) && this._state.append.controller.append(e);
	}
	addTextPart(e) {
		let [t, n, r] = Go((e) => new Bo(e, { strict: this._state.strict }));
		return this._addPart(this._withParentIdOption({
			type: "text",
			...e
		}), t, r, () => n.__internal_close()), n;
	}
	addReasoningPart(e) {
		let [t, n, r] = Go((e) => new Bo(e, { strict: this._state.strict }));
		return this._addPart(this._withParentIdOption({
			type: "reasoning",
			...e
		}), t, r, () => n.__internal_close()), n;
	}
	addToolCallPart(e) {
		let t = typeof e == "string" ? { toolName: e } : e, n = t.toolName, r = t.toolCallId ?? ko(), i = Fo(), a = Promise.resolve(), [o, s, c] = Go((e) => new Wo(e, {
			strict: this._state.strict,
			onClose: () => {
				a = this._state.lastToolCallFinish, this._state.lastToolCallFinish = i.promise;
			}
		}));
		return this._addPart({
			type: "tool-call",
			toolName: n,
			toolCallId: r,
			...t.providerExecuted && { providerExecuted: !0 },
			...this._parentId && { parentId: this._parentId }
		}, o, c, () => s.__internal_truncate(), {
			previous: () => a,
			delivered: i
		}), t.argsText !== void 0 && (s.argsText.append(t.argsText), s.argsText.close()), t.args !== void 0 && (s.argsText.append(JSON.stringify(t.args)), s.argsText.close()), t.response !== void 0 && s.setResponse(t.response), s;
	}
	_finishedPartStream() {
		return new ReadableStream({ start(e) {
			e.enqueue({
				type: "part-finish",
				path: []
			}), e.close();
		} });
	}
	_withParentIdOption(e) {
		return this._parentId ? {
			...e,
			parentId: this._parentId
		} : e;
	}
	appendSource(e) {
		this._addPart(this._withParentIdOption(e), this._finishedPartStream(), {
			count: 1,
			onWrite: void 0
		});
	}
	appendFile(e) {
		this._addPart(this._withParentIdOption(e), this._finishedPartStream(), {
			count: 1,
			onWrite: void 0
		});
	}
	appendData(e) {
		this._addPart(this._withParentIdOption(e), this._finishedPartStream(), {
			count: 1,
			onWrite: void 0
		});
	}
	enqueue(e) {
		this._state.merger.enqueue(e);
	}
	withParentId(t) {
		let n = new e(this._state);
		return n._parentId = t, n;
	}
	close() {
		this._state.append?.controller?.close(), this._state.merger.seal(), this._state.closeSubscriber?.();
	}
};
function qo(e, t = {}) {
	let n = new Ko(void 0, t);
	return (async () => {
		try {
			await e(n);
		} catch (e) {
			n.__internal_isClosed ? n.__internal_isCancelled || console.error(e) : (n.enqueue({
				type: "error",
				path: [],
				error: String(e)
			}), n.__internal_endOpenInputs());
		} finally {
			n.__internal_isClosed || n.close();
		}
	})(), n.__internal_getReadable();
}
function Jo(e = {}) {
	let { resolve: t, promise: n } = Fo(), r;
	return [qo((e) => (r = e, r.__internal_subscribeToClose(t), n), e), r];
}
// node_modules/assistant-stream/dist/core/utils/stream/AssistantMetaTransformStream.js
var Yo = class extends TransformStream {
	constructor() {
		let e = [];
		super({ transform(t, n) {
			if (t.type === "part-start") {
				if (t.path.length !== 0) {
					n.error(/* @__PURE__ */ Error("Nested parts are not supported"));
					return;
				}
				e.push(t.part), n.enqueue(t);
			} else if (t.type === "text-delta" || t.type === "result" || t.type === "part-finish" || t.type === "tool-call-args-text-finish" || t.type === "tool-call-approval") {
				if (t.path.length !== 1) {
					n.error(/* @__PURE__ */ Error(`${t.type} chunks must have a path of length 1`));
					return;
				}
				let r = t.path[0];
				if (r < 0 || r >= e.length) {
					n.error(/* @__PURE__ */ Error(`Invalid path index: ${r}`));
					return;
				}
				let i = e[r];
				n.enqueue({
					...t,
					meta: i
				});
			} else n.enqueue(t);
		} });
	}
}, Xo = (e, t, n) => {
	if (e?.startsWith("data-")) return {
		type: "data",
		name: e.substring(5),
		data: t,
		...typeof n == "string" && { id: n }
	};
}, Zo = (e) => typeof e == "string", Qo = (e) => $a(e) ? no(e) : null, $o = (e, t, n) => {
	let { role: r, id: i, createdAt: a, attachments: o, status: s, metadata: c } = e, u = {
		id: i ?? t,
		createdAt: a ?? /* @__PURE__ */ new Date()
	}, d = typeof e.content == "string" ? [{
		type: "text",
		text: e.content
	}] : e.content, f = ({ image: e, ...t }) => typeof e == "string" ? Va(e)?.mimeType.startsWith("image/") || /^(https:\/\/|blob:)/i.test(e) ? no({
		...t,
		image: e
	}) : (console.warn("Invalid image data format detected"), null) : null;
	if (r !== "user" && o?.length) throw Error("attachments are only supported for user messages");
	if (r !== "assistant" && s) throw Error("status is only supported for assistant messages");
	if (r !== "assistant" && c?.steps) throw Error("metadata.steps is only supported for assistant messages");
	switch (r) {
		case "assistant": return {
			...u,
			role: r,
			content: d.map((e) => {
				let t = e.type;
				switch (t) {
					case "text": return !Zo(e.text) || !e.text.trim() ? null : e;
					case "reasoning": {
						let t = Zo(e.text) ? e.text : "", n = Zo(e.unstable_summary) ? e.unstable_summary : void 0, r = typeof e.unstable_redacted == "boolean" ? e.unstable_redacted : void 0;
						if (r !== !0 && !t.trim() && !n?.trim()) return null;
						if (t === e.text && n === e.unstable_summary && r === e.unstable_redacted) return e;
						let { unstable_summary: i, unstable_redacted: a, ...o } = e;
						return {
							...o,
							text: t,
							...n !== void 0 && { unstable_summary: n },
							...r !== void 0 && { unstable_redacted: r }
						};
					}
					case "file":
					case "source": return Qo(e);
					case "image": return f(e);
					case "data": return Qo(e);
					case "generative-ui": return e;
					case "tool-call": {
						let { parentId: t, messages: n, unstable_interactions: r, ...i } = e, a = Za(r), o = {
							...i,
							toolCallId: e.toolCallId || `tool-${l()}`,
							...t !== void 0 && { parentId: t },
							...n !== void 0 && { messages: n },
							...a !== void 0 && { unstable_interactions: a }
						};
						return e.args ? {
							...o,
							args: e.args,
							argsText: e.argsText ?? JSON.stringify(e.args)
						} : {
							...o,
							args: uo(e.argsText ?? "") ?? {},
							argsText: e.argsText ?? ""
						};
					}
					case "audio": throw Error(`Unsupported assistant message part type: ${t}`);
					default: {
						let n = t, r = Xo(n, e.data, e.id);
						if (r) return r;
						throw Error(`Unsupported assistant message part type: ${n}`);
					}
				}
			}).filter((e) => !!e),
			status: s ?? n,
			metadata: {
				...c?.runId !== void 0 && { runId: c.runId },
				unstable_state: c?.unstable_state ?? null,
				unstable_annotations: c?.unstable_annotations ?? [],
				unstable_data: c?.unstable_data ?? [],
				custom: c?.custom ?? {},
				steps: c?.steps ?? [],
				...c?.timing && { timing: c.timing },
				...c?.submittedFeedback && { submittedFeedback: c.submittedFeedback },
				...c?.isOptimistic && { isOptimistic: !0 },
				...c?.modality && { modality: c.modality }
			}
		};
		case "user": return {
			...u,
			role: r,
			content: d.filter((e) => e.type !== "text" || Zo(e.text)).map((e) => {
				let t = e.type;
				switch (t) {
					case "file":
					case "image":
					case "audio":
					case "data": return Qo(e);
					case "text": return e;
					case "reasoning":
					case "source":
					case "generative-ui":
					case "tool-call": throw Error(`Unsupported user message part type: ${t}`);
					default: {
						let n = t, r = Xo(n, e.data, e.id);
						if (r) return r;
						throw Error(`Unsupported user message part type: ${n}`);
					}
				}
			}).filter((e) => e !== null),
			attachments: (o ?? []).map((e) => ({
				...e,
				content: (e.content ?? []).map((e) => Xo(e.type, e.data, "id" in e ? e.id : void 0) || Qo(e)).filter((e) => e !== null)
			})),
			metadata: {
				custom: c?.custom ?? {},
				...c?.isOptimistic && { isOptimistic: !0 },
				...c?.modality && { modality: c.modality }
			}
		};
		case "system":
			if (d.length !== 1 || d[0].type !== "text") throw Error("System messages must have exactly one text message part.");
			let [e] = d;
			return {
				...u,
				role: r,
				content: Zo(e.text) ? [e] : [{
					...e,
					text: ""
				}],
				metadata: { custom: c?.custom ?? {} }
			};
		default: throw Error(`Unknown message role: ${r}`);
	}
}, es = Symbol("innerMessage"), ts = Symbol("innerMessages"), ns = [], rs = (e, t) => {
	es in e || (e[es] = t);
}, is = (e) => {
	let t = "messages" in e && !("type" in e && e.type === "tool-call") ? e.messages : e, n = t[ts] || t[es];
	return n ? Array.isArray(n) ? n : (t[ts] = [n], t[ts]) : ns;
}, as = "__external_store_fallback_", os = (e, t) => {
	let n = /* @__PURE__ */ new Set(), r = [];
	for (let i = e.length - 1; i >= 0; i--) {
		let a = e[i];
		n.has(a.id) ? t(a.id) : (n.add(a.id), r.push(a));
	}
	return r.length === e.length ? e : r.reverse();
}, ss = Object.freeze({ type: "complete" }), cs = Object.freeze({ type: "running" }), ls = Object.freeze({
	cancelled: Object.freeze({
		type: "incomplete",
		reason: "cancelled"
	}),
	length: Object.freeze({
		type: "incomplete",
		reason: "length"
	}),
	"content-filter": Object.freeze({
		type: "incomplete",
		reason: "content-filter"
	}),
	other: Object.freeze({
		type: "incomplete",
		reason: "other"
	}),
	error: Object.freeze({
		type: "incomplete",
		reason: "error"
	})
}), us = (e) => {
	let t = e.status;
	if (!t || typeof t != "object") return;
	let { type: n } = t;
	if (n === "running") return cs;
	if (n === "complete") return ss;
	if (n !== "incomplete") return;
	let { reason: r } = t;
	return ls[r === "cancelled" || r === "length" || r === "content-filter" || r === "other" || r === "error" ? r : "other"];
}, ds = (e) => e.interrupt != null || e.approval != null && e.approval.approved === void 0 && e.approval.resolution === void 0, fs = (e, t, n) => {
	if (e.role !== "assistant") return ss;
	if (n.type === "tool-call") return n.result === void 0 || n.isPreliminary || ds(n) ? e.status : ss;
	if (e.status.type === "running") {
		let e = us(n);
		if (e) return e;
	}
	let r = t === Math.max(0, e.content.length - 1);
	return e.status.type === "requires-action" ? ss : r ? e.status : ss;
}, ps = (e) => e.type === "tool-call" && e.result === void 0, ms = (e) => {
	if (e.type !== "tool-call" || e.result !== void 0) return !1;
	let t = e.messages?.at(-1);
	return t?.role === "assistant" && t.status.type === "running";
}, hs = (e) => e.type === "tool-call" && ds(e), gs = Symbol("autoStatus"), _s = Object.freeze(Object.assign({ type: "running" }, { [gs]: !0 })), vs = Object.freeze(Object.assign({
	type: "complete",
	reason: "unknown"
}, { [gs]: !0 })), ys = Object.freeze(Object.assign({
	type: "incomplete",
	reason: "cancelled"
}, { [gs]: !0 })), bs = Object.freeze(Object.assign({
	type: "requires-action",
	reason: "tool-calls"
}, { [gs]: !0 })), xs = Object.freeze(Object.assign({
	type: "requires-action",
	reason: "interrupt"
}, { [gs]: !0 })), Ss = (e) => e[gs] === !0, Cs = (e, t, n, r, i, a, o) => e && i != null ? Object.assign({
	type: "incomplete",
	reason: "error",
	error: i
}, { [gs]: !0 }) : e && t ? _s : n ? xs : o && !a ? _s : r ? bs : a ? ys : vs, ws = (e) => Cs(!1, !1, typeof e != "string" && e.some(hs), typeof e != "string" && e.some(ps)), Ts = (e, t, n) => Cs(t, n, typeof e != "string" && e.some(hs), typeof e != "string" && e.some(ps), void 0, void 0, typeof e != "string" && e.some(ms)), Es = {
	fromArray: (e) => {
		let t = e.map((e) => $o(e, e.id ?? l(), ws(e.content)));
		return { messages: t.map((e, n) => ({
			parentId: n > 0 ? t[n - 1].id : null,
			message: e
		})) };
	},
	fromBranchableArray: (e, t) => ({
		...t?.headId === void 0 ? void 0 : { headId: t.headId },
		messages: e.map(({ message: e, parentId: t }) => {
			if (!e.id) throw Error("ExportedMessageRepository.fromBranchableArray: Each message must have an 'id' field set.");
			return {
				parentId: t,
				message: $o(e, e.id, ws(e.content))
			};
		})
	})
}, Ds = (e) => {
	let t = e;
	for (; t.next;) t = t.next;
	return "current" in t ? t : null;
}, Os = (e, t) => {
	let n = new Set(e.map((e) => e.message.id)), r = /* @__PURE__ */ new Set(), i = /* @__PURE__ */ new Map(), a = [];
	for (let o of e) {
		let { parentId: e } = o;
		if (e !== null && n.has(e) && !r.has(e) && !t(e)) {
			let t = i.get(e);
			t ? t.push(o) : i.set(e, [o]);
		} else for (let e = a.push(o) - 1; e < a.length; e++) {
			let { id: t } = a[e].message;
			if (r.has(t)) continue;
			r.add(t);
			let n = i.get(t);
			n && (i.delete(t), a.push(...n));
		}
	}
	for (let e of i.values()) a.push(...e);
	return a;
}, ks = class {
	_value = null;
	func;
	constructor(e) {
		this.func = e;
	}
	get value() {
		return this._value === null && (this._value = this.func()), this._value;
	}
	dirty() {
		this._value = null;
	}
}, As = class {
	messages = /* @__PURE__ */ new Map();
	head = null;
	root = {
		children: [],
		next: null
	};
	updateLevels(e, t) {
		let n = [{
			message: e,
			level: t
		}];
		for (; n.length > 0;) {
			let e = n.pop();
			e.message.level = e.level;
			for (let t of e.message.children) {
				let r = this.messages.get(t);
				r && n.push({
					message: r,
					level: e.level + 1
				});
			}
		}
	}
	selectPathTo(e) {
		for (let t = e; t; t = t.prev) (t.prev ?? this.root).next = t;
	}
	performOp(e, t, n) {
		let r = t.prev ?? this.root, i = e ?? this.root;
		if (n !== "relink" || r !== i) {
			if (n === "relink") {
				for (let n = e; n; n = n.prev) if (n.current.id === t.current.id) throw Error("MessageRepository(performOp/relink): A message with the same id already exists in the parent tree. This error occurs if the same message id is found multiple times. This is likely an internal bug in assistant-ui.");
			}
			if (n !== "link" && (r.children = r.children.filter((e) => e !== t.current.id), r.next === t)) {
				let e = r.children.at(-1), t = e ? this.messages.get(e) : null;
				if (t === void 0) throw Error("MessageRepository(performOp/cut): Fallback sibling message not found. This is likely an internal bug in assistant-ui.");
				r.next = t;
			}
			if (n !== "cut") {
				i.children = [...i.children, t.current.id], t.prev = e, Ds(t) === this.head ? this.selectPathTo(t) : i.next === null && (i.next = t, this.head === i && (this.head = Ds(t)));
				let n = e ? e.level + 1 : 0;
				this.updateLevels(t, n);
			}
		}
	}
	_messages = new ks(() => {
		let e = Array((this.head?.level ?? -1) + 1);
		for (let t = this.head; t; t = t.prev) e[t.level] = t.current;
		return e;
	});
	get headId() {
		return this.head?.current.id ?? null;
	}
	get canonicalHeadId() {
		let e = this.head;
		for (; e?.current.metadata?.isOptimistic;) e = e.prev;
		return e?.current.id ?? null;
	}
	getMessages(e) {
		if (e === void 0 || e === this.head?.current.id) return this._messages.value;
		let t = this.messages.get(e);
		if (!t) throw Error("MessageRepository(getMessages): Head message not found. This is likely an internal bug in assistant-ui.");
		let n = Array(t.level + 1);
		for (let e = t; e; e = e.prev) n[e.level] = e.current;
		return n;
	}
	addOrUpdateMessage(e, t) {
		let n = this.messages.get(t.id), r = e ? this.messages.get(e) : null;
		if (r === void 0) throw Error("MessageRepository(addOrUpdateMessage): Parent message not found. This is likely an internal bug in assistant-ui.");
		if (n) {
			this.performOp(r, n, "relink"), n.current = t, this._messages.dirty();
			return;
		}
		let i = {
			prev: r,
			current: t,
			next: null,
			children: [],
			level: r ? r.level + 1 : 0
		};
		this.messages.set(t.id, i), this.performOp(r, i, "link"), this.head === r && (this.head = i, this.selectPathTo(i)), this._messages.dirty();
	}
	getMessage(e) {
		let t = this.messages.get(e);
		if (!t) throw Error("MessageRepository(updateMessage): Message not found. This is likely an internal bug in assistant-ui.");
		return {
			parentId: t.prev?.current.id ?? null,
			message: t.current,
			index: t.level
		};
	}
	deleteMessage(e, t) {
		let n = this.messages.get(e);
		if (!n) throw Error("MessageRepository(deleteMessage): Message not found. This is likely an internal bug in assistant-ui.");
		let r = t === void 0 ? n.prev : t === null ? null : this.messages.get(t);
		if (r === void 0) throw Error("MessageRepository(deleteMessage): Replacement not found. This is likely an internal bug in assistant-ui.");
		for (let e = r; e; e = e.prev) if (e === n) throw Error("MessageRepository(deleteMessage): Replacement is the deleted message or one of its descendants. This is likely an internal bug in assistant-ui.");
		for (let e of n.children) {
			let t = this.messages.get(e);
			if (!t) throw Error("MessageRepository(deleteMessage): Child message not found. This is likely an internal bug in assistant-ui.");
			this.performOp(r, t, "relink");
		}
		this.performOp(null, n, "cut"), this.messages.delete(e), this.head === n && (this.head = Ds(r ?? this.root)), this._messages.dirty();
	}
	hasChildren(e) {
		return (this.messages.get(e)?.children.length ?? 0) > 0;
	}
	getBranches(e) {
		let t = this.messages.get(e);
		if (!t) throw Error("MessageRepository(getBranches): Message not found. This is likely an internal bug in assistant-ui.");
		let { children: n } = t.prev ?? this.root;
		return n;
	}
	evictOffBranchOptimisticMessages(e, t) {
		if (!e) return;
		let n = /* @__PURE__ */ new Set();
		for (let e = t; e; e = e.prev) n.add(e.current.id);
		let r = [];
		for (let t = e; t && !n.has(t.current.id); t = t.prev) t.current.metadata?.isOptimistic && r.push(t.current.id);
		for (let e of r) this.messages.has(e) && this.deleteMessage(e);
	}
	switchToBranch(e) {
		let t = this.messages.get(e);
		if (!t) throw Error("MessageRepository(switchToBranch): Branch not found. This is likely an internal bug in assistant-ui.");
		let n = this.head;
		this.selectPathTo(t), this.head = Ds(t), this.evictOffBranchOptimisticMessages(n, this.head), this._messages.dirty();
	}
	setHead(e, t) {
		if (e === null) {
			this.clear();
			return;
		}
		let n = this.messages.get(e);
		if (!n) throw Error(`MessageRepository(${t ? "resetHead" : "import"}): Branch not found. This is likely an internal bug in assistant-ui.`);
		let r = this.head;
		if (t && n.children.length > 0) {
			let e = [...n.children];
			for (; e.length > 0;) {
				let t = e.pop(), n = this.messages.get(t);
				if (n) {
					for (let t of n.children) e.push(t);
					this.messages.delete(t);
				}
			}
			n.children = [], n.next = null;
		}
		this.head = n, this.selectPathTo(n), this.evictOffBranchOptimisticMessages(r, this.head), this._messages.dirty();
	}
	resetHead(e) {
		this.setHead(e, !0);
	}
	clear() {
		this.messages.clear(), this.head = null, this.root = {
			children: [],
			next: null
		}, this._messages.dirty();
	}
	export() {
		let e = [], t = [...this.root.children].reverse();
		for (; t.length > 0;) {
			let n = this.messages.get(t.pop());
			if (!n) continue;
			for (let e = n.children.length - 1; e >= 0; e--) t.push(n.children[e]);
			if (n.current.metadata?.isOptimistic) continue;
			let r = n.prev;
			for (; r && r.current.metadata?.isOptimistic;) r = r.prev;
			e.push({
				message: n.current,
				parentId: r?.current.id ?? null
			});
		}
		return {
			headId: this.exportedHeadId(),
			messages: e
		};
	}
	exportedHeadId() {
		let e = this.head;
		for (; e?.current.metadata?.isOptimistic;) e = e.prev;
		if (e === this.head) return e?.current.id ?? null;
		for (;;) {
			let t = this.exportedChild(e ?? this.root);
			if (!t) return e?.current.id ?? null;
			e = t;
		}
	}
	exportedChild(e) {
		let t = e.next;
		if (t) {
			if (!t.current.metadata?.isOptimistic) return t;
			let e = this.exportedChild(t);
			if (e) return e;
		}
		let n = t ? e.children.indexOf(t.current.id) : e.children.length, r = [...e.children.slice(0, n).reverse(), ...e.children.slice(n + 1).reverse()];
		for (let e of r) {
			let t = this.messages.get(e);
			if (!t) continue;
			if (!t.current.metadata?.isOptimistic) return t;
			let n = this.exportedChild(t);
			if (n) return n;
		}
		return null;
	}
	snapshot() {
		let e = new Map(this.messages), t = this.head, n = this.root, r = n.children.slice(), i = n.next, a = Array.from(e.values(), (e) => ({
			node: e,
			prev: e.prev,
			next: e.next,
			current: e.current,
			level: e.level,
			children: e.children.slice()
		}));
		return () => {
			for (let { node: e, ...t } of a) Object.assign(e, t);
			n.children = r, n.next = i, this.root = n, this.messages = e, this.head = t, this._messages.dirty();
		};
	}
	import({ headId: e, messages: t }) {
		if (t.length === 0) {
			this.setHead(e ?? null, !1);
			return;
		}
		let n = this.snapshot();
		try {
			let n = Os(t, (e) => this.messages.has(e));
			for (let { message: e, parentId: t } of n) this.addOrUpdateMessage(t, e);
			let r = e ?? n.at(-1)?.message.id ?? null;
			this.setHead(r, !1);
		} catch (e) {
			throw n(), e;
		}
	}
}, js = (e) => {
	new As().import(e);
}, Ms = (e, t) => {
	js(t), e.clear(), e.import(t);
}, Ns = /* @__PURE__ */ new WeakMap(), Ps = (e) => {
	let t = Ns.get(e);
	if (t) return t;
	let n = /* @__PURE__ */ new Map(), r = e.map((e) => {
		let t = e.type === "tool-call" ? e.toolCallId : "id" in e ? e.id : void 0;
		if (!t) return;
		let r = `${e.type}:${t}`;
		return n.set(r, (n.get(r) ?? 0) + 1), r;
	}), i = e.map((e, t) => {
		let i = r[t];
		return i && n.get(i) === 1 ? i : `${e.type}@${t}`;
	});
	return Ns.set(e, i), i;
}, Fs = (e) => e.isComposing || e.keyCode === 229, Is = /* @__PURE__ */ new WeakMap(), Ls = (e, t) => {
	let n = Is.get(e);
	return n || (n = new Set(e.map((e) => e.id)), Is.set(e, n)), n.has(t);
}, Rs = (e) => {
	let t = /* @__PURE__ */ new Map();
	return e.map((e) => {
		let n = JSON.stringify([
			e.title,
			e.label,
			e.prompt
		]), r = t.get(n) ?? 0;
		return t.set(n, r + 1), r === 0 ? n : `${n}:${r}`;
	});
}, zs = class {
	cache = /* @__PURE__ */ new WeakMap();
	convertMessages(e, t) {
		return e.map((e, n) => {
			let r = t(this.cache.get(e), e, n);
			return this.cache.set(e, r), r;
		});
	}
}, Bs = (e, t) => {
	if (e.length !== t.length) return !1;
	for (let n = 0; n < e.length; n++) if (e[n] !== t[n]) return !1;
	return !0;
};
Object.freeze({});
// node_modules/@assistant-ui/core/dist/types/message.js
var Vs = "ui://", Hs = (e) => !!e?.startsWith(Vs), Us = (e) => e.display === "text" || e.display !== "questions" && e.allowFreeform === !0, Ws = {
	"allow-once": !0,
	"allow-always": !0,
	"reject-once": !1,
	"reject-always": !1
}, Gs = (e, t) => {
	let n = e.questions ?? [];
	if (n.length === 0) throw Error(`Tool approval "${e.id}" has display "questions" but declares no questions`);
	let r = /* @__PURE__ */ new Set();
	for (let t of n) {
		if (r.has(t.id)) throw Error(`Tool approval "${e.id}" declares question "${t.id}" more than once`);
		r.add(t.id);
	}
	for (let n of Object.keys(t)) if (!r.has(n)) throw Error(`Tool approval "${e.id}" has no question with id "${n}"`);
	for (let r of n) {
		let n = Object.hasOwn(t, r.id) ? t[r.id] : void 0, i = n?.optionIds ?? [], a = n?.text;
		if (!Array.isArray(i) || a !== void 0 && typeof a != "string") throw Error(`Question "${r.id}" takes optionIds as an array and text as a string`);
		if (i.length === 0 && (a === void 0 || a.trim() === "")) throw Error(`Tool approval "${e.id}" is missing an answer to question "${r.id}"`);
		if (i.length > 1 && !r.multiple) throw Error(`Question "${r.id}" takes one option, not ${i.length}`);
		if (new Set(i).size !== i.length) throw Error(`Question "${r.id}" lists an option more than once`);
		for (let e of i) if (!r.options?.some((t) => t.id === e)) throw Error(`Question "${r.id}" has no option with id "${e}"`);
		if (a !== void 0 && (r.options?.length ?? 0) > 0 && !r.allowFreeform) throw Error(`Question "${r.id}" does not accept a typed answer; it must declare allowFreeform`);
	}
}, Ks = (e, t) => {
	let n = t.reason;
	if ("answers" in t) {
		if ("approved" in t || "optionId" in t || "text" in t) throw Error(`Tool approval "${e.id}" takes its answers alone, without approved, optionId or text`);
		return Gs(e, t.answers), {
			approvalId: e.id,
			approved: !0,
			answers: t.answers,
			...n != null && { reason: n }
		};
	}
	if ("approved" in t && t.approved === !1 && !("optionId" in t) && t.text === void 0) return {
		approvalId: e.id,
		approved: !1,
		...n != null && { reason: n }
	};
	throw Error(`Tool approval "${e.id}" asks questions; respond with answers, or with approved: false to dismiss it`);
}, qs = (e, t) => {
	if (e.display === "questions") return Ks(e, t);
	if ("answers" in t) throw Error(`Tool approval "${e.id}" asks no questions; answers only resolve a display "questions" request`);
	let n = t.text;
	if (n !== void 0 && !Us(e)) throw Error(`Tool approval "${e.id}" does not accept a free-form answer; the request must declare display "text" or allowFreeform`);
	let r, i;
	if ("optionId" in t) {
		let n = e.options?.find((e) => e.id === t.optionId);
		if (!n) throw Error(`Tool approval has no option with id "${t.optionId}"`);
		if ("approved" in t) r = t.approved;
		else {
			if (!Object.hasOwn(Ws, n.kind)) throw Error(`Tool approval option "${n.id}" has a custom kind "${n.kind}"; respond with an explicit approved value instead`);
			r = Ws[n.kind];
		}
		i = n.id;
	} else if ("approved" in t) r = t.approved;
	else {
		if (e.display !== "text" && e.display !== "select") throw Error(`Tool approval "${e.id}" is a decision, not a question; respond with an explicit approved value, optionally alongside the answer`);
		r = !0;
	}
	return {
		approvalId: e.id,
		approved: r,
		...i !== void 0 && { optionId: i },
		...n !== void 0 && { text: n },
		...t.reason != null && { reason: t.reason }
	};
}, Js = (e) => "content" in e && !("lastModified" in e), Ys = (e) => e.status.type === "complete", Xs = class {
	_generation = 0;
	begin() {
		return this._generation++, this.current();
	}
	current() {
		let e = this._generation;
		return { isCurrent: () => e === this._generation };
	}
	invalidate() {
		this._generation++;
	}
};
// node_modules/@assistant-ui/core/dist/runtime/utils/tool-call-tree.js
function* Zs(e, t) {
	let n = [{
		type: "messages",
		values: e,
		index: 0
	}], r, i = (e) => {
		if (!r) {
			r = /* @__PURE__ */ new WeakSet();
			for (let e of n) e.type === "messages" && r.add(e.values);
		}
		return !r.has(e.values) && (r.add(e.values), n.push(e), !0);
	};
	for (; n.length > 0;) {
		let e = n[n.length - 1];
		if (e.index >= e.values.length) {
			n.pop(), e.type === "messages" && r?.delete(e.values);
			continue;
		}
		if (e.type === "messages") {
			let t = e.values[e.index++];
			if (t?.role !== "assistant" || !Array.isArray(t.content)) continue;
			n.push({
				type: "content",
				values: t.content,
				messageId: t.id,
				index: 0
			});
			continue;
		}
		let a = e.values[e.index++];
		a && a.type === "tool-call" && (yield {
			part: a,
			messageId: e.messageId
		}, a.messages?.length && t?.shouldDescend?.(a) !== !1 && i({
			type: "messages",
			values: a.messages,
			index: 0
		}));
	}
}
// node_modules/@assistant-ui/core/dist/runtime/base/base-assistant-runtime-core.js
var Qs = class {
	_contextProvider = new za();
	registerModelContextProvider(e) {
		return this._contextProvider.registerModelContextProvider(e);
	}
	getModelContextProvider() {
		return this._contextProvider;
	}
}, $s = class {
	get path() {
		return this._core.path;
	}
	_core;
	constructor(e) {
		this._core = e, this.__internal_bindMethods();
	}
	__internal_bindMethods() {
		this.getState = this.getState.bind(this), this.remove = this.remove.bind(this), this.subscribe = this.subscribe.bind(this);
	}
	getState() {
		return this._core.getState();
	}
	subscribe(e) {
		return this._core.subscribe(e);
	}
}, ec = class extends $s {
	_composerApi;
	constructor(e, t) {
		super(e), this._composerApi = t;
	}
	remove() {
		let e = this._composerApi.getState();
		if (!e) throw Error("Composer is not available");
		return e.removeAttachment(this.getState().id);
	}
}, tc = class extends ec {
	get source() {
		return "thread-composer";
	}
}, nc = class extends ec {
	get source() {
		return "edit-composer";
	}
}, rc = class extends $s {
	get source() {
		return "message";
	}
	remove() {
		throw Error("Message attachments cannot be removed");
	}
}, ic = Object.freeze([]), ac = Object.freeze({}), oc = (e) => Object.freeze({
	type: "thread",
	isEditing: e?.isEditing ?? !1,
	canCancel: e?.canCancel ?? !1,
	canSend: e?.canSend ?? !1,
	isEmpty: e?.isEmpty ?? !0,
	attachments: e?.attachments ?? ic,
	text: e?.text ?? "",
	role: e?.role ?? "user",
	runConfig: e?.runConfig ?? ac,
	attachmentAccept: e?.attachmentAccept ?? "",
	dictation: e?.dictation,
	lastDictationEnd: e?.lastDictationEnd,
	quote: e?.quote,
	queue: e?.queue ?? ic,
	submission: e?.submission,
	inTransit: e?.inTransit ?? ic,
	value: e?.text ?? ""
}), sc = (e) => Object.freeze({
	type: "edit",
	isEditing: e?.isEditing ?? !1,
	canCancel: e?.canCancel ?? !1,
	canSend: e?.canSend ?? !1,
	isEmpty: e?.isEmpty ?? !0,
	text: e?.text ?? "",
	role: e?.role ?? "user",
	attachments: e?.attachments ?? ic,
	runConfig: e?.runConfig ?? ac,
	attachmentAccept: e?.attachmentAccept ?? "",
	dictation: e?.dictation,
	lastDictationEnd: e?.lastDictationEnd,
	quote: e?.quote,
	queue: e?.queue ?? ic,
	submission: e?.submission,
	inTransit: e?.inTransit ?? ic,
	parentId: e?.parentId ?? null,
	sourceId: e?.sourceId ?? null,
	value: e?.text ?? ""
}), cc = class {
	get path() {
		return this._core.path;
	}
	_core;
	constructor(e) {
		this._core = e;
	}
	__internal_bindMethods() {
		this.setText = this.setText.bind(this), this.setRunConfig = this.setRunConfig.bind(this), this.getState = this.getState.bind(this), this.subscribe = this.subscribe.bind(this), this.addAttachment = this.addAttachment.bind(this), this.reset = this.reset.bind(this), this.clearAttachments = this.clearAttachments.bind(this), this.send = this.send.bind(this), this.cancel = this.cancel.bind(this), this.steerQueueItem = this.steerQueueItem.bind(this), this.moveQueueItem = this.moveQueueItem.bind(this), this.removeQueueItem = this.removeQueueItem.bind(this), this.setRole = this.setRole.bind(this), this.getAttachmentByIndex = this.getAttachmentByIndex.bind(this), this.startDictation = this.startDictation.bind(this), this.stopDictation = this.stopDictation.bind(this), this.setQuote = this.setQuote.bind(this), this.unstable_on = this.unstable_on.bind(this);
	}
	setText(e, t) {
		let n = this._core.getState();
		if (!n) throw Error("Composer is not available");
		n.setText(e, t);
	}
	setRunConfig(e) {
		let t = this._core.getState();
		if (!t) throw Error("Composer is not available");
		t.setRunConfig(e);
	}
	addAttachment(e) {
		let t = this._core.getState();
		if (!t) throw Error("Composer is not available");
		return t.addAttachment(e);
	}
	reset() {
		let e = this._core.getState();
		if (!e) throw Error("Composer is not available");
		return e.reset();
	}
	clearAttachments() {
		let e = this._core.getState();
		if (!e) throw Error("Composer is not available");
		return e.clearAttachments();
	}
	send(e) {
		let t = this._core.getState();
		if (!t) throw Error("Composer is not available");
		t.send(e);
	}
	cancel() {
		let e = this._core.getState();
		if (!e) throw Error("Composer is not available");
		e.cancel();
	}
	steerQueueItem(e) {
		this.moveQueueItem(e, {
			lane: "steer",
			insertAfter: null
		});
	}
	moveQueueItem(e, t) {
		let n = this._core.getState();
		if (!n) throw Error("Composer is not available");
		n.moveQueueItem(e, t);
	}
	removeQueueItem(e) {
		let t = this._core.getState();
		if (!t) throw Error("Composer is not available");
		t.removeQueueItem(e);
	}
	setRole(e) {
		let t = this._core.getState();
		if (!t) throw Error("Composer is not available");
		t.setRole(e);
	}
	startDictation() {
		let e = this._core.getState();
		if (!e) throw Error("Composer is not available");
		e.startDictation();
	}
	stopDictation() {
		let e = this._core.getState();
		if (!e) throw Error("Composer is not available");
		e.stopDictation();
	}
	setQuote(e) {
		let t = this._core.getState();
		if (!t) throw Error("Composer is not available");
		t.setQuote(e);
	}
	subscribe(e) {
		return this._core.subscribe(e);
	}
	_eventSubscriptionSubjects = /* @__PURE__ */ new Map();
	unstable_on(e, t) {
		let n = this._eventSubscriptionSubjects.get(e);
		return n || (n = new Ma({
			event: e,
			binding: this._core
		}), this._eventSubscriptionSubjects.set(e, n)), n.subscribe(t);
	}
}, lc = class extends cc {
	get path() {
		return this._core.path;
	}
	get type() {
		return "thread";
	}
	_getState;
	constructor(e) {
		let t = new Aa({
			path: e.path,
			getState: () => oc(e.getState()),
			subscribe: (t) => e.subscribe(t)
		});
		super({
			path: e.path,
			getState: () => e.getState(),
			subscribe: (e) => t.subscribe(e)
		}), this._getState = t.getState.bind(t), this.__internal_bindMethods();
	}
	getState() {
		return this._getState();
	}
	getAttachmentByIndex(e) {
		return new tc(new ka({
			path: {
				...this.path,
				attachmentSource: "thread-composer",
				attachmentSelector: {
					type: "index",
					index: e
				},
				ref: `${this.path.ref}.attachments[${e}]`
			},
			getState: () => {
				let t = this.getState().attachments[e];
				return t ? {
					...t,
					source: "thread-composer"
				} : Sa;
			},
			subscribe: (e) => this._core.subscribe(e)
		}), this._core);
	}
}, uc = class extends cc {
	get path() {
		return this._core.path;
	}
	get type() {
		return "edit";
	}
	_getState;
	_beginEdit;
	constructor(e, t) {
		let n = new Aa({
			path: e.path,
			getState: () => sc(e.getState()),
			subscribe: (t) => e.subscribe(t)
		});
		super({
			path: e.path,
			getState: () => e.getState(),
			subscribe: (e) => n.subscribe(e)
		}), this._beginEdit = t, this._getState = n.getState.bind(n), this.__internal_bindMethods();
	}
	__internal_bindMethods() {
		super.__internal_bindMethods(), this.beginEdit = this.beginEdit.bind(this);
	}
	getState() {
		return this._getState();
	}
	beginEdit() {
		this._beginEdit();
	}
	getAttachmentByIndex(e) {
		return new nc(new ka({
			path: {
				...this.path,
				attachmentSource: "edit-composer",
				attachmentSelector: {
					type: "index",
					index: e
				},
				ref: `${this.path.ref}.attachments[${e}]`
			},
			getState: () => {
				let t = this.getState().attachments[e];
				return t ? {
					...t,
					source: "edit-composer"
				} : Sa;
			},
			subscribe: (e) => this._core.subscribe(e)
		}), this._core);
	}
}, dc = class extends TransformStream {
	constructor(e) {
		super();
		let t = e(super.readable);
		Object.defineProperty(this, "readable", {
			value: t,
			writable: !1
		});
	}
};
// node_modules/assistant-stream/dist/core/utils/withPromiseOrValue.js
function fc(e, t, n) {
	let r;
	try {
		let i = e();
		if (typeof i == "object" && i && "then" in i) return i.then(t, n);
		r = i;
	} catch (e) {
		n(e);
		return;
	}
	t(r);
}
// node_modules/assistant-stream/dist/core/tool/ToolCallReader.js
function pc(e, t) {
	let n = e;
	for (let e of t) {
		if (n == null || !Object.hasOwn(n, e)) return;
		n = n[e];
	}
	return n;
}
var mc = class {
	resolve;
	reject;
	disposed = !1;
	fieldPath;
	get isDisposed() {
		return this.disposed;
	}
	constructor(e, t, n) {
		this.resolve = e, this.reject = t, this.fieldPath = n;
	}
	update(e) {
		if (!this.disposed) try {
			if (po(e, this.fieldPath) === "complete") {
				let t = pc(e, this.fieldPath);
				t !== void 0 && (this.resolve(t), this.dispose());
			}
		} catch (e) {
			this.reject(e), this.dispose();
		}
	}
	end(e) {
		if (!this.disposed) try {
			let t = pc(e, this.fieldPath);
			this.resolve(t);
		} catch (e) {
			this.reject(e);
		} finally {
			this.dispose();
		}
	}
	error(e) {
		this.disposed || (this.reject(e), this.dispose());
	}
	dispose() {
		this.disposed = !0;
	}
}, hc = class {
	controller;
	disposed = !1;
	fieldPath;
	get isDisposed() {
		return this.disposed;
	}
	constructor(e, t) {
		this.controller = e, this.fieldPath = t;
	}
	update(e) {
		if (!this.disposed) try {
			let t = pc(e, this.fieldPath);
			t !== void 0 && this.controller.enqueue(t), po(e, this.fieldPath) === "complete" && (this.controller.close(), this.dispose());
		} catch (e) {
			this.controller.error(e), this.dispose();
		}
	}
	end() {
		this.disposed || (this.controller.close(), this.dispose());
	}
	error(e) {
		this.disposed || (this.controller.error(e), this.dispose());
	}
	dispose() {
		this.disposed = !0;
	}
}, gc = class {
	controller;
	disposed = !1;
	fieldPath;
	lastValue = void 0;
	get isDisposed() {
		return this.disposed;
	}
	constructor(e, t) {
		this.controller = e, this.fieldPath = t;
	}
	update(e) {
		if (!this.disposed) try {
			let t = pc(e, this.fieldPath);
			if (typeof t == "string" && t !== this.lastValue) {
				let e = t.substring(this.lastValue?.length || 0);
				this.lastValue = t, this.controller.enqueue(e);
			}
			po(e, this.fieldPath) === "complete" && (this.controller.close(), this.dispose());
		} catch (e) {
			this.controller.error(e), this.dispose();
		}
	}
	end() {
		this.disposed || (this.controller.close(), this.dispose());
	}
	error(e) {
		this.disposed || (this.controller.error(e), this.dispose());
	}
	dispose() {
		this.disposed = !0;
	}
}, _c = class {
	controller;
	disposed = !1;
	fieldPath;
	nextIndex = 0;
	get isDisposed() {
		return this.disposed;
	}
	constructor(e, t) {
		this.controller = e, this.fieldPath = t;
	}
	update(e) {
		if (!this.disposed) try {
			let t = pc(e, this.fieldPath);
			if (!Array.isArray(t)) return;
			for (; this.nextIndex < t.length && po(e, [...this.fieldPath, this.nextIndex]) === "complete"; this.nextIndex++) this.controller.enqueue(t[this.nextIndex]);
			po(e, this.fieldPath) === "complete" && (this.controller.close(), this.dispose());
		} catch (e) {
			this.controller.error(e), this.dispose();
		}
	}
	end() {
		this.disposed || (this.controller.close(), this.dispose());
	}
	error(e) {
		this.disposed || (this.controller.error(e), this.dispose());
	}
	dispose() {
		this.disposed = !0;
	}
}, vc = class {
	argTextDeltas;
	handles = /* @__PURE__ */ new Set();
	accumulatedText = "";
	parser;
	args = void 0;
	finished = !1;
	failure = void 0;
	constructor(e) {
		this.argTextDeltas = e, this.processStream();
	}
	async processStream() {
		try {
			let e = this.argTextDeltas.getReader();
			for (;;) {
				let { value: t, done: n } = await e.read();
				if (n) break;
				this.accumulatedText += t, this.handles.size !== 0 && this.parseCurrentArgs(t) && this.updateHandles();
			}
		} catch (e) {
			this.failure = { reason: e };
		} finally {
			this.finished = !0;
			for (let e of this.handles) this.settleHandle(e);
			this.handles.clear();
		}
	}
	settleHandle(e) {
		this.failure ? e.error(this.failure.reason) : e.end(this.args);
	}
	parseCurrentArgs(e) {
		if (this.parser?.currentTextLength === this.accumulatedText.length) return !1;
		let t = this.args;
		return this.parser = this.parser && e !== void 0 && this.parser.currentTextLength + e.length === this.accumulatedText.length ? this.parser.append(e) : Oo.from(this.accumulatedText, this.args), this.args = this.parser.currentArgs, this.args !== t;
	}
	updateHandles() {
		for (let e of this.handles) e.update(this.args), e.isDisposed && this.handles.delete(e);
	}
	activateHandle(e) {
		this.parseCurrentArgs(), e.update(this.args), e.isDisposed || (this.finished ? this.settleHandle(e) : this.handles.add(e));
	}
	get(...e) {
		return new Promise((t, n) => {
			let r = new mc(t, n, e);
			this.activateHandle(r);
		});
	}
	streamValues(...e) {
		let t = e, n;
		return io(new ReadableStream({
			start: (e) => {
				n = new hc(e, t), this.activateHandle(n);
			},
			cancel: () => {
				n && (n.dispose(), this.handles.delete(n));
			}
		}));
	}
	streamText(...e) {
		let t = e, n;
		return io(new ReadableStream({
			start: (e) => {
				n = new gc(e, t), this.activateHandle(n);
			},
			cancel: () => {
				n && (n.dispose(), this.handles.delete(n));
			}
		}));
	}
	forEach(...e) {
		let t = e, n;
		return io(new ReadableStream({
			start: (e) => {
				n = new _c(e, t), this.activateHandle(n);
			},
			cancel: () => {
				n && (n.dispose(), this.handles.delete(n));
			}
		}));
	}
}, yc = class {
	promise;
	constructor(e) {
		this.promise = e;
	}
	get() {
		return this.promise;
	}
}, bc = class {
	args;
	response;
	writable;
	resolve;
	argsText = "";
	constructor() {
		let e = new TransformStream();
		this.writable = e.writable, this.args = new vc(e.readable);
		let { promise: t, resolve: n } = Fo();
		this.resolve = n, this.response = new yc(t);
	}
	async appendArgsTextDelta(e) {
		let t = this.writable.getWriter();
		try {
			await t.write(e);
		} catch (e) {
			console.warn(e);
		} finally {
			t.releaseLock();
		}
		this.argsText += e;
	}
	async finishArgsText() {
		let e = this.writable.getWriter();
		try {
			await e.close();
		} catch (e) {
			console.warn(e);
		} finally {
			e.releaseLock();
		}
	}
	setResponse(e) {
		this.resolve(e);
	}
	result = { get: async () => (await this.response.get()).result };
}, xc = Symbol.for("assistant-stream.tool-execution-id"), Sc = (e, t, n, r, i) => {
	try {
		let a = t?.(n, r, i);
		Promise.resolve(a).catch((t) => {
			console.error(`[assistant-stream] ${e} callback threw an error`, t);
		});
	} catch (t) {
		console.error(`[assistant-stream] ${e} callback threw an error`, t);
	}
}, Cc = (e) => e.join(","), wc = (e, t) => {
	let n = { ...e };
	return Object.defineProperty(n, xc, {
		value: t,
		enumerable: !0
	}), n;
}, Tc = class extends dc {
	constructor(e) {
		let t = e, n = /* @__PURE__ */ new Map(), r = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Set(), a = /* @__PURE__ */ new Set(), o = /* @__PURE__ */ new Set(), s = /* @__PURE__ */ new Map(), c = /* @__PURE__ */ new Map(), l = /* @__PURE__ */ new Map(), u = !1, d = 0, f = (e, t, c) => {
			let l = t ? n.get(t) : void 0, u = () => {
				t && (n.delete(t), r.delete(t), i.delete(t), a.delete(t), o.delete(t), s.delete(Cc(e.path)));
			};
			l ? l.then(() => {
				u(), Ro(c, e);
			}) : (u(), c.enqueue(e));
		}, p = (e) => {
			for (let [t, n] of [...c]) {
				c.delete(t), !a.has(t) && !i.has(t) && n();
				let r = l.get(t);
				r && (l.delete(t), f(r, t, e));
			}
		};
		super((e) => {
			let m = new TransformStream({
				async transform(e, m) {
					let h = s.get(Cc(e.path));
					switch (e.type === "step-start" && (u = !0), (e.type === "step-finish" || e.type === "message-finish") && (u = !1, p(m)), (e.type !== "part-finish" || e.meta.type !== "tool-call") && m.enqueue(h ? wc(e, h) : e), e.type) {
						case "part-start": {
							let n = d;
							if (d += 1, e.part.type === "tool-call") {
								let i = new bc(), a = Symbol();
								s.set(String(n), a), r.set(a, i), e.part.providerExecuted && o.add(a);
								let c = t.streamCall({
									reader: i,
									toolCallId: e.part.toolCallId,
									toolName: e.part.toolName,
									executionId: a
								});
								c && Promise.resolve(c).catch((e) => {
									console.error("[assistant-stream] streamCall callback threw an error", e);
								});
							}
							break;
						}
						case "text-delta":
							if (e.meta.type === "tool-call") {
								let t = s.get(Cc(e.path)), n = t ? r.get(t) : void 0;
								if (!n) throw Error("No controller found for tool call");
								await n.appendArgsTextDelta(e.textDelta);
							}
							break;
						case "result": {
							if (e.meta.type !== "tool-call") break;
							let t = s.get(Cc(e.path)), n = t ? r.get(t) : void 0;
							if (!n) throw Error("No controller found for tool call");
							if (i.add(t), e.isPreliminary) break;
							n.setResponse(new Uo({
								result: e.result,
								artifact: e.artifact,
								isError: e.isError,
								modelContent: e.modelContent,
								messages: e.messages
							}));
							break;
						}
						case "tool-call-args-text-finish": {
							if (e.meta.type !== "tool-call") break;
							let { toolCallId: l, toolName: d } = e.meta, f = s.get(Cc(e.path)), p = f ? r.get(f) : void 0;
							if (!p) throw Error("No controller found for tool call");
							if (await p.finishArgsText(), i.has(f) || a.has(f) || o.has(f)) break;
							let h = () => {
								let r = !1, i = fc(() => {
									let e;
									try {
										e = so.default.parse(p.argsText);
									} catch (e) {
										throw Error(`Function parameter parsing failed. ${JSON.stringify(e.message)}`);
									}
									let n = t.execute({
										toolCallId: l,
										toolName: d,
										args: e,
										executionId: f
									});
									return n !== void 0 && (r = !0, Sc("onExecutionStart", t.onExecutionStart, l, d, f)), n;
								}, (n) => {
									if (r && Sc("onExecutionEnd", t.onExecutionEnd, l, d, f), n === void 0) return;
									let i = new Uo({
										artifact: n.artifact,
										result: n.result,
										isError: n.isError,
										messages: n.messages,
										modelContent: n.modelContent
									});
									p.setResponse(i), Ro(m, wc({
										type: "result",
										path: e.path,
										...i
									}, f));
								}, (n) => {
									r && Sc("onExecutionEnd", t.onExecutionEnd, l, d, f);
									let i = new Uo({
										result: String(n),
										isError: !0
									});
									p.setResponse(i), Ro(m, wc({
										type: "result",
										path: e.path,
										...i
									}, f));
								});
								i && n.set(f, i);
							};
							u ? c.set(f, h) : h();
							break;
						}
						case "tool-call-approval":
							if (e.meta.type !== "tool-call" || !h) break;
							a.add(h);
							break;
						case "part-finish":
							if (e.meta.type !== "tool-call") break;
							if (h && c.has(h)) {
								l.set(h, e);
								break;
							}
							f(e, h, m);
					}
				},
				async flush(e) {
					p(e), await Promise.all(n.values());
				}
			});
			return e.pipeThrough(new Yo()).pipeThrough(m);
		});
	}
}, Ec = Symbol.for("assistant-stream.tool-execution-id"), Dc = Symbol("assistant-stream.tool-aborted"), Oc = (e) => typeof e == "object" && !!e && "~standard" in e && e["~standard"].version === 1, kc = (e) => typeof e?.then == "function", Ac = async (e, t, n = !1) => {
	let r, i = new Promise((e) => {
		r = () => {
			n ? queueMicrotask(() => queueMicrotask(() => e(Dc))) : e(Dc);
		}, t.aborted ? r() : t.addEventListener("abort", r, { once: !0 });
	});
	try {
		return await Promise.race([e, i]);
	} finally {
		t.removeEventListener("abort", r);
	}
}, jc = () => new Uo({
	result: "Tool execution was cancelled.",
	isError: !0
}), Mc = (e) => new Uo({
	result: `Tool "${e}" is disabled.`,
	isError: !0
});
function Nc(e, t, n, r) {
	let i = e?.[n.toolName];
	return i?.disabled && (i.type === "frontend" || i.execute || i.streamCall) ? Promise.resolve(Mc(n.toolName)) : i?.execute ? (async (e) => {
		if (t.aborted) return jc();
		let a = e, o = n.args;
		if (Oc(i.parameters)) {
			let e = i.parameters["~standard"].validate(n.args), r = kc(e) ? await Ac(e, t) : e;
			if (r === Dc) return jc();
			r.issues ? a = i.experimental_onSchemaValidationError ?? (() => {
				throw Error(`Function parameter validation failed. ${JSON.stringify(r.issues)}`);
			}) : o = r.value;
		}
		if (t.aborted) return jc();
		let s = await Ac((async () => {
			let e = {
				toolCallId: n.toolCallId,
				abortSignal: t,
				human: (e) => r(n.toolCallId, e, n.executionId),
				[Ec]: n.executionId
			}, s = await a(o, e), c = Uo.toResponse(s);
			if (i.toModelOutput && !c.isError && c.modelContent === void 0) try {
				let e = await i.toModelOutput({
					toolCallId: n.toolCallId,
					input: o,
					output: c.result
				});
				return new Uo({
					result: c.result,
					artifact: c.artifact,
					isError: c.isError,
					messages: c.messages,
					modelContent: e
				});
			} catch (e) {
				console.warn(`[assistant-stream] tool "${n.toolName}" toModelOutput threw; falling back to default projection.`, e);
			}
			return c;
		})(), t, !0);
		return s === Dc ? jc() : s;
	})(i.execute) : void 0;
}
function Pc(e, t, n, r, i) {
	let a = {
		toolCallId: r.toolCallId,
		abortSignal: t,
		human: (e) => i(r.toolCallId, e, r.executionId),
		[Ec]: r.executionId
	}, o = e?.[r.toolName];
	if (!o?.disabled) return o?.streamCall?.(n, a);
}
function Fc(e, t, n, r) {
	let i = typeof e == "function" ? e : () => e, a = typeof t == "function" ? t : () => t, o = r, s = n;
	return new Tc({
		execute: (e) => Nc(i(), a(), e, s),
		streamCall: ({ reader: e, ...t }) => Pc(i(), a(), e, t, s),
		onExecutionStart: o?.onExecutionStart,
		onExecutionEnd: o?.onExecutionEnd
	});
}
// node_modules/@assistant-ui/core/dist/runtime/api/message-part-runtime.js
var Ic = class {
	get path() {
		return this.contentBinding.path;
	}
	contentBinding;
	messageApi;
	threadApi;
	interactionState;
	interactionMessageId;
	interactionThreadId;
	interactionCore;
	constructor(e, t, n) {
		this.contentBinding = e, this.messageApi = t, this.threadApi = n, this.interactionState = e.getState(), this.interactionMessageId = this.interactionState.type === "tool-call" ? t?.getState().id : void 0, this.interactionThreadId = this.interactionState.type === "tool-call" ? this.threadApi?.getStateState?.().threadId : void 0, this.interactionCore = this.interactionState.type === "tool-call" ? n?.getState() : void 0, this.__internal_bindMethods();
	}
	__internal_bindMethods() {
		this.addToolResult = this.addToolResult.bind(this), this.resumeToolCall = this.resumeToolCall.bind(this), this.respondToToolApproval = this.respondToToolApproval.bind(this), this.unstable_recordInteraction = this.unstable_recordInteraction.bind(this), this.getState = this.getState.bind(this), this.subscribe = this.subscribe.bind(this);
	}
	getState() {
		return this.contentBinding.getState();
	}
	getInteractionCore() {
		let e = this.interactionThreadId !== void 0 && this.threadApi?.getStateState?.().threadId === this.interactionThreadId ? this.threadApi.getState() : this.interactionCore;
		if (!e) throw Error("Thread API is not available");
		return e;
	}
	addToolResult(e) {
		let t = this.interactionState;
		if (t.type !== "tool-call") throw Error("Tried to add tool result to non-tool message part");
		if (!this.messageApi) throw Error("Message API is not available. This is likely a bug in assistant-ui.");
		if (!this.threadApi) throw Error("Thread API is not available");
		let n = this.interactionMessageId;
		if (n === void 0) throw Error("Message is not available");
		let r = t.toolName, i = t.toolCallId, a = Uo.toResponse(e);
		this.getInteractionCore().addToolResult({
			messageId: n,
			toolName: r,
			toolCallId: i,
			result: a.result,
			isError: a.isError,
			...a.artifact !== void 0 && { artifact: a.artifact },
			...a.modelContent !== void 0 && { modelContent: a.modelContent }
		});
	}
	resumeToolCall(e) {
		let t = this.interactionState;
		if (t.type !== "tool-call") throw Error("Tried to resume tool call on non-tool message part");
		if (!this.threadApi) throw Error("Thread API is not available");
		this.getInteractionCore().resumeToolCall({
			toolCallId: t.toolCallId,
			payload: e
		}), this.unstable_recordInteraction({
			type: "human-response",
			payload: e
		}).catch(() => {});
	}
	respondToToolApproval(e) {
		let t = this.interactionState;
		if (t.type !== "tool-call") throw Error("Tried to respond to tool approval on non-tool message part");
		if (!this.threadApi) throw Error("Thread API is not available");
		let n = this.getInteractionCore(), r = this.interactionMessageId === void 0 ? void 0 : n.getMessageById(this.interactionMessageId)?.message.content.find((e) => e.type === "tool-call" && e.toolCallId === t.toolCallId), i = r?.type === "tool-call" ? r.approval : void 0;
		if (!i || i.approved !== void 0 || i.resolution !== void 0) throw Error("Tool call has no pending approval");
		return n.respondToToolApproval(qs(i, e));
	}
	async unstable_recordInteraction(e) {
		let t = this.interactionState;
		if (t.type !== "tool-call") throw Error("Tried to record interaction on non-tool message part");
		let n = this.interactionMessageId;
		if (n === void 0) throw Error("Message is not available");
		let r = this.getInteractionCore();
		if (!r.unstable_recordToolInteraction) throw Error("Runtime does not support recording tool interactions.");
		await r.unstable_recordToolInteraction({
			messageId: n,
			toolCallId: t.toolCallId,
			interaction: Ja(e)
		});
	}
	subscribe(e) {
		return this.contentBinding.subscribe(e);
	}
}, Lc = [
	"critical",
	"warning",
	"info"
], Rc = [
	"inline",
	"toast",
	"silent",
	"dev-only"
], zc = (e) => {
	if (typeof e != "object" || !e) return !1;
	let t = e;
	return !(typeof t.code != "string" || typeof t.message != "string" || "statusCode" in t && t.statusCode !== void 0 && typeof t.statusCode != "number" || "severity" in t && t.severity !== void 0 && (typeof t.severity != "string" || !Lc.includes(t.severity)) || "display" in t && t.display !== void 0 && (typeof t.display != "string" || !Rc.includes(t.display)));
}, Bc = Symbol.for("assistant-ui.message-not-sent"), Vc = class extends Error {
	[Bc] = !0;
	constructor(e = "The message was not sent.") {
		super(e), this.name = "MessageNotSentError";
	}
}, Hc = (e) => typeof e == "object" && !!e && Bc in e, Uc = (e) => {
	if (zc(e)) return e;
	if (e instanceof Error) return {
		code: "unknown",
		message: e.message
	};
	if (typeof e == "string") return {
		code: "unknown",
		message: e
	};
	try {
		return {
			code: "unknown",
			message: `[${typeof e}] ${String(e)}`
		};
	} catch {
		return {
			code: "unknown",
			message: `[${typeof e}]`
		};
	}
}, Wc = (e, t) => {
	Promise.resolve(t).catch((t) => {
		Hc(t) || console.error(`[assistant-ui] ${e} failed`, t);
	});
}, Gc = (e, t) => {
	let n = e.content[t];
	if (!n) return Sa;
	let r = fs(e, t, n);
	return Object.freeze({
		...n,
		[es]: n[es],
		status: r
	});
}, Kc = class {
	get path() {
		return this._core.path;
	}
	_core;
	_threadBinding;
	constructor(e, t) {
		this._core = e, this._threadBinding = t, this.composer = new uc(new ja({
			path: {
				...this.path,
				ref: `${this.path.ref}.composer`,
				composerSource: "edit"
			},
			getState: this._getEditComposerRuntimeCore,
			subscribe: (e) => this._threadBinding.subscribe(e)
		}), () => this._threadBinding.getState().beginEdit(this._core.getState().id)), this.__internal_bindMethods();
	}
	__internal_bindMethods() {
		this.reload = this.reload.bind(this), this.delete = this.delete.bind(this), this.getState = this.getState.bind(this), this.subscribe = this.subscribe.bind(this), this.getMessagePartByIndex = this.getMessagePartByIndex.bind(this), this.getMessagePartByToolCallId = this.getMessagePartByToolCallId.bind(this), this.getAttachmentByIndex = this.getAttachmentByIndex.bind(this), this.unstable_getCopyText = this.unstable_getCopyText.bind(this), this.speak = this.speak.bind(this), this.stopSpeaking = this.stopSpeaking.bind(this), this.submitFeedback = this.submitFeedback.bind(this), this.switchToBranch = this.switchToBranch.bind(this);
	}
	composer;
	_getEditComposerRuntimeCore = () => this._threadBinding.getState().getEditComposer(this._core.getState().id);
	getState() {
		return this._core.getState();
	}
	delete() {
		let e = this._core.getState();
		return this._threadBinding.getState().deleteMessage(e.id);
	}
	reload(e = {}) {
		let t = this._getEditComposerRuntimeCore(), n = t ?? this._threadBinding.getState().composer, r = t ?? n, { runConfig: i = r.runConfig } = e, a = this._core.getState();
		if (a.role !== "assistant") throw Error("Can only reload assistant messages");
		Wc("Message reload", this._threadBinding.getState().startRun({
			parentId: a.parentId,
			sourceId: a.id,
			runConfig: i
		}));
	}
	speak() {
		let e = this._core.getState();
		return this._threadBinding.getState().speak(e.id);
	}
	stopSpeaking() {
		let e = this._core.getState();
		if (this._threadBinding.getState().speech?.messageId === e.id) this._threadBinding.getState().stopSpeaking();
		else throw Error("Message is not being spoken");
	}
	submitFeedback({ type: e, comment: t }) {
		let n = this._core.getState();
		this._threadBinding.getState().submitFeedback({
			messageId: n.id,
			type: e,
			...t === void 0 ? void 0 : { comment: t }
		});
	}
	switchToBranch({ position: e, branchId: t }) {
		let n = this._core.getState();
		if (t && e) throw Error("May not specify both branchId and position");
		if (!t && !e) throw Error("Must specify either branchId or position");
		let r = this._threadBinding.getState().getBranches(n.id), i = t;
		if (e === "previous" ? i = r[n.branchNumber - 2] : e === "next" && (i = r[n.branchNumber]), !i) throw Error("Branch not found");
		this._threadBinding.getState().switchToBranch(i);
	}
	unstable_getCopyText() {
		return g(this.getState());
	}
	subscribe(e) {
		return this._core.subscribe(e);
	}
	getMessagePartByIndex(e) {
		if (e < 0) throw Error("Message part index must be >= 0");
		return new Ic(new ka({
			path: {
				...this.path,
				ref: `${this.path.ref}.content[${e}]`,
				messagePartSelector: {
					type: "index",
					index: e
				}
			},
			getState: () => Gc(this.getState(), e),
			subscribe: (e) => this._core.subscribe(e)
		}), this._core, this._threadBinding);
	}
	getMessagePartByToolCallId(e) {
		return new Ic(new ka({
			path: {
				...this.path,
				ref: `${this.path.ref}.content[toolCallId=${JSON.stringify(e)}]`,
				messagePartSelector: {
					type: "toolCallId",
					toolCallId: e
				}
			},
			getState: () => {
				let t = this._core.getState(), n = t.content.findIndex((t) => t.type === "tool-call" && t.toolCallId === e);
				return n === -1 ? Sa : Gc(t, n);
			},
			subscribe: (e) => this._core.subscribe(e)
		}), this._core, this._threadBinding);
	}
	getAttachmentByIndex(e) {
		return new rc(new ka({
			path: {
				...this.path,
				ref: `${this.path.ref}.attachments[${e}]`,
				attachmentSource: "message",
				attachmentSelector: {
					type: "index",
					index: e
				}
			},
			getState: () => {
				let t = this.getState().attachments?.[e];
				return t ? {
					...t,
					source: "message"
				} : Sa;
			},
			subscribe: (e) => this._core.subscribe(e)
		}));
	}
}, qc = (e, t) => typeof t == "string" ? {
	createdAt: /* @__PURE__ */ new Date(),
	parentId: e.at(-1)?.id ?? null,
	sourceId: null,
	runConfig: {},
	role: "user",
	content: [{
		type: "text",
		text: t
	}],
	attachments: [],
	metadata: { custom: {} }
} : {
	createdAt: t.createdAt ?? /* @__PURE__ */ new Date(),
	parentId: t.parentId === void 0 ? e.at(-1)?.id ?? null : t.parentId,
	sourceId: t.sourceId ?? null,
	role: t.role ?? "user",
	content: t.content,
	attachments: t.attachments ?? [],
	metadata: t.metadata ?? { custom: {} },
	runConfig: t.runConfig ?? {},
	startRun: t.startRun
}, Jc = (e) => ({
	parentId: e.parentId ?? null,
	sourceId: e.sourceId ?? null,
	runConfig: e.runConfig ?? {},
	...e.stream ? { stream: e.stream } : {}
}), Yc = (e) => ({
	parentId: e.parentId ?? null,
	sourceId: e.sourceId ?? null,
	runConfig: e.runConfig ?? {}
}), Xc = (e) => {
	if (e.isRunning !== void 0) return e.isRunning;
	let t = e.messages.at(-1);
	return t?.role === "assistant" && t.status.type === "running";
}, Zc = (e, t) => Object.freeze({
	threadId: t.id,
	metadata: t,
	capabilities: e.capabilities,
	isDisabled: e.isDisabled,
	isSendDisabled: e.isSendDisabled,
	isLoading: e.isLoading,
	hasEarlier: e.hasEarlier ?? !1,
	isLoadingEarlier: e.isLoadingEarlier ?? !1,
	isRunning: Xc(e),
	canResume: e.canResume ?? !1,
	messages: e.messages,
	state: e.state,
	suggestions: e.suggestions,
	extras: e.extras,
	speech: e.speech,
	voice: e.voice
}), Qc = class {
	get path() {
		return this._threadBinding.path;
	}
	get __internal_threadBinding() {
		return this._threadBinding;
	}
	_threadBinding;
	_stateBinding;
	constructor(e, t) {
		let n = new ka({
			path: e.path,
			getState: () => Zc(e.getState(), t.getState()),
			subscribe: (n) => {
				let r = e.subscribe(n), i = t.subscribe(n);
				return () => wa([r, i]);
			}
		});
		this._stateBinding = n, this._threadBinding = {
			path: e.path,
			getState: () => e.getState(),
			getStateState: () => n.getState(),
			outerSubscribe: (t) => e.outerSubscribe(t),
			subscribe: (t) => e.subscribe(t)
		}, this.composer = new lc(new ja({
			path: {
				...this.path,
				ref: `${this.path.ref}.composer`,
				composerSource: "thread"
			},
			getState: () => this._threadBinding.getState().composer,
			subscribe: (e) => this._threadBinding.subscribe(e)
		})), this.__internal_bindMethods();
	}
	__internal_bindMethods() {
		this.append = this.append.bind(this), this.deleteMessage = this.deleteMessage.bind(this), this.resumeRun = this.resumeRun.bind(this), this.loadEarlier = this.loadEarlier.bind(this), this.importExternalState = this.importExternalState.bind(this), this.exportExternalState = this.exportExternalState.bind(this), this.startRun = this.startRun.bind(this), this.cancelRun = this.cancelRun.bind(this), this.unstable_notifySessionReset = this.unstable_notifySessionReset.bind(this), this.stopSpeaking = this.stopSpeaking.bind(this), this.connectVoice = this.connectVoice.bind(this), this.disconnectVoice = this.disconnectVoice.bind(this), this.muteVoice = this.muteVoice.bind(this), this.unmuteVoice = this.unmuteVoice.bind(this), this.getVoiceVolume = this.getVoiceVolume.bind(this), this.subscribeVoiceVolume = this.subscribeVoiceVolume.bind(this), this.export = this.export.bind(this), this.import = this.import.bind(this), this.reset = this.reset.bind(this), this.getMessageByIndex = this.getMessageByIndex.bind(this), this.getMessageById = this.getMessageById.bind(this), this.subscribe = this.subscribe.bind(this), this.unstable_on = this.unstable_on.bind(this), this.getModelContext = this.getModelContext.bind(this), this.getState = this.getState.bind(this);
	}
	composer;
	getState() {
		return this._threadBinding.getStateState();
	}
	append(e) {
		Wc("Message append", this._threadBinding.getState().append(qc(this._threadBinding.getState().messages, e)));
	}
	deleteMessage(e) {
		return this._threadBinding.getState().deleteMessage(e);
	}
	subscribe(e) {
		return this._stateBinding.subscribe(e);
	}
	getModelContext() {
		return this._threadBinding.getState().getModelContext();
	}
	startRun(e) {
		return this._threadBinding.getState().startRun(Yc(e));
	}
	resumeRun(e) {
		return this._threadBinding.getState().resumeRun(Jc(e));
	}
	exportExternalState() {
		return this._threadBinding.getState().exportExternalState();
	}
	importExternalState(e) {
		this._threadBinding.getState().importExternalState(e);
	}
	cancelRun() {
		this._threadBinding.getState().cancelRun();
	}
	loadEarlier() {
		return this._threadBinding.getState().loadEarlier?.() ?? Promise.resolve();
	}
	unstable_notifySessionReset() {
		this._threadBinding.getState().unstable_notifySessionReset();
	}
	stopSpeaking() {
		return this._threadBinding.getState().stopSpeaking();
	}
	connectVoice() {
		this._threadBinding.getState().connectVoice();
	}
	disconnectVoice() {
		this._threadBinding.getState().disconnectVoice();
	}
	getVoiceVolume() {
		return this._threadBinding.getState().getVoiceVolume();
	}
	subscribeVoiceVolume(e) {
		return this._threadBinding.getState().subscribeVoiceVolume(e);
	}
	muteVoice() {
		this._threadBinding.getState().muteVoice();
	}
	unmuteVoice() {
		this._threadBinding.getState().unmuteVoice();
	}
	export() {
		return this._threadBinding.getState().export();
	}
	import(e) {
		this._threadBinding.getState().import(e);
	}
	reset(e) {
		this._threadBinding.getState().reset(e);
	}
	getMessageByIndex(e) {
		if (e < 0) throw Error("Message index must be >= 0");
		return this._getMessageRuntime({
			...this.path,
			ref: `${this.path.ref}.messages[${e}]`,
			messageSelector: {
				type: "index",
				index: e
			}
		}, () => {
			let t = this._threadBinding.getState().messages, n = t[e];
			if (n) return {
				message: n,
				parentId: t[e - 1]?.id ?? null,
				index: e
			};
		});
	}
	getMessageById(e) {
		return this._getMessageRuntime({
			...this.path,
			ref: `${this.path.ref}.messages[messageId=${JSON.stringify(e)}]`,
			messageSelector: {
				type: "messageId",
				messageId: e
			}
		}, () => this._threadBinding.getState().getMessageById(e));
	}
	_getMessageRuntime(e, t) {
		return new Kc(new ka({
			path: e,
			getState: () => {
				let { message: e, parentId: n, index: r } = t() ?? {}, { messages: i, speech: a } = this._threadBinding.getState();
				if (!e || n === void 0 || r === void 0) return Sa;
				let o = this._threadBinding.getState().getBranches(e.id);
				return {
					...e,
					[es]: e[es],
					index: r,
					isLast: i.at(-1)?.id === e.id,
					parentId: n,
					branchNumber: o.indexOf(e.id) + 1,
					branchCount: o.length,
					speech: a?.messageId === e.id ? a : void 0
				};
			},
			subscribe: (e) => this._threadBinding.subscribe(e)
		}), this._threadBinding);
	}
	_eventSubscriptionSubjects = /* @__PURE__ */ new Map();
	unstable_on(e, t) {
		let n = this._eventSubscriptionSubjects.get(e);
		return n || (n = new Ma({
			event: e,
			binding: this._threadBinding,
			notifyOnRebind: e === "modelContextUpdate"
		}), this._eventSubscriptionSubjects.set(e, n)), n.subscribe(t);
	}
}, $c = Object.freeze([]), el = class {
	operations = /* @__PURE__ */ new Set();
	uploading = /* @__PURE__ */ new Map();
	start() {
		let e = {
			cancelled: !1,
			attachmentIds: /* @__PURE__ */ new Set()
		};
		return this.operations.add(e), e;
	}
	accept(e, t) {
		if (e.cancelled) return !1;
		e.attachmentIds.add(t.id);
		let n = this.uploading.get(t.id);
		return n?.operation !== e && (n || t.status.type === "running") && this.uploading.set(t.id, {
			operation: e,
			waiters: n?.waiters ?? /* @__PURE__ */ new Set()
		}), t.status.type !== "running" && this.settle(t.id, e), !0;
	}
	finish(e) {
		this.operations.delete(e);
		for (let t of e.attachmentIds) this.settle(t, e);
	}
	isCancelled(e) {
		return e.cancelled;
	}
	cancel(e) {
		for (let t of [...this.operations]) t.attachmentIds.has(e) && (t.cancelled = !0, this.operations.delete(t));
		this.settle(e);
	}
	cancelAll(e) {
		for (let t of [...this.operations]) e && [...t.attachmentIds].some((t) => e.has(t)) || (t.cancelled = !0, this.operations.delete(t));
		for (let t of [...this.uploading.keys()]) e?.has(t) || this.settle(t);
	}
	whenSendable(e) {
		let t = this.uploading.get(e);
		if (t) return new Promise((e) => t.waiters.add(e));
	}
	settle(e, t) {
		let n = this.uploading.get(e);
		if (n && !(t && n.operation !== t)) {
			this.uploading.delete(e);
			for (let e of n.waiters) e();
		}
	}
}, tl = async (e, t) => {
	if (Symbol.asyncIterator in e) {
		let n, r = !1;
		for await (let i of e) if (n === void 0 && (n = i.id), i.id !== n) r ||= (console.warn("[assistant-ui] AttachmentAdapter.add() yielded multiple attachment ids; only the first id is accepted"), !0);
		else if (!t(i)) break;
	} else t(await e);
}, nl = class {
	entries = /* @__PURE__ */ new WeakMap();
	removals = /* @__PURE__ */ new WeakMap();
	beginRemoval(e) {
		let t = this.removals.get(e);
		return t?.phase !== "pending" && (t ? t.phase = "pending" : this.removals.set(e, {
			phase: "pending",
			dispatched: !1,
			retried: !1,
			abandoned: !1
		}), !0);
	}
	abandonRemoval(e) {
		let t = this.removals.get(e);
		t && (t.abandoned = !0), this.removals.delete(e);
	}
	isRemoved(e) {
		return this.removals.has(e);
	}
	shouldRemoveOnClear(e) {
		let t = this.removals.get(e);
		return !t || t.dispatched && t.retried && t.phase === "failed";
	}
	isRemovalPending(e) {
		return this.removals.get(e)?.phase === "pending";
	}
	async remove(e, t, n) {
		let r = this.removals.get(e);
		try {
			if (!Ys(e)) {
				if (!t) throw Error("Attachments are not supported");
				await t.remove(e);
			}
			r.phase = "complete";
		} catch (e) {
			throw r.phase = "failed", n?.(e, e instanceof Error ? e.message : String(e)), this.retryDispatched(r), e;
		}
	}
	dispatchRemoval(e, t) {
		let n = this.removals.get(e);
		n && (n.dispatched = !0, n.retry = t, this.retryDispatched(n));
	}
	retryDispatched(e) {
		!e.abandoned && e.dispatched && e.phase === "failed" && !e.retried && e.retry && (e.retried = !0, e.retry());
	}
	restore(e) {
		let t = this.removals.get(e);
		if (!t || t.dispatched || t.phase !== "failed") return e;
		let n = { ...e }, r = this.entries.get(e);
		return r && this.entries.set(n, r), n;
	}
	restoreUnsent(e) {
		let t = this.removals.get(e);
		if (!(t?.dispatched || t?.phase === "complete")) return this.restore(e);
	}
	adoptFrom(e, t) {
		let n = e.removals.get(t);
		n && this.removals.set(t, n);
		let r = e.entries.get(t);
		r && this.entries.set(t, r);
	}
	isSameRemoval(e, t) {
		let n = this.removals.get(e);
		return n !== void 0 && n === this.removals.get(t);
	}
	reconcileFailures(e, t, n) {
		let r = /* @__PURE__ */ new Map();
		return n.forEach((e, n) => {
			e.status === "rejected" && r.set(t[n].id, e.reason);
		}), e.map((e) => {
			if (!r.has(e.id) || Ys(e) || this.isRemoved(e)) return e;
			let t = r.get(e.id);
			return this.transfer(e, {
				...e,
				status: {
					type: "incomplete",
					reason: "error",
					message: t instanceof Error ? t.message : String(t)
				}
			});
		});
	}
	async send(e, t, n) {
		if (Ys(e)) return e;
		let r = this.entries.get(e) ?? {};
		if (r.result) return r.result;
		if (!t) throw Error("Attachments are not supported");
		this.entries.set(e, r);
		let i = await t.send(e, n ? { signal: n } : void 0);
		return r.result = i, i;
	}
	transfer(e, t) {
		let n = this.entries.get(e);
		n && this.entries.set(t, n);
		let r = this.removals.get(e);
		return r && this.removals.set(t, r), t;
	}
}, rl = (e, t, n = () => !0) => {
	let r = /* @__PURE__ */ new Set(), i = /* @__PURE__ */ new Set();
	for (let a of e) {
		let e = t(a)?.find((e) => !a.known.has(e) && !r.has(e) && n(a, e));
		e !== void 0 && (r.add(e), i.add(a));
	}
	return {
		landed: i,
		claimed: r
	};
}, il = (e, t) => e.filter((e) => !t.landed.has(e)).map((e) => ({
	...e,
	known: /* @__PURE__ */ new Set([...e.known, ...t.claimed])
})), al = class {
	_host;
	constructor(e) {
		this._host = e;
	}
	rebase(e) {
		if (!this._dictation) return;
		this._dictationBaseText = e, this._currentInterimText = "";
		let { status: t, inputDisabled: n } = this._dictation;
		this._dictation = n ? {
			status: t,
			inputDisabled: n
		} : { status: t };
	}
	cancel() {
		if (!this._dictationSession) return;
		let e = this._activeDictationSessionId;
		this._cancellingSessionId = e;
		let t = { reason: "cancelled" };
		try {
			this._dictationSession.cancel();
		} catch (e) {
			t = {
				reason: "error",
				error: Uc(e)
			}, console.error("[assistant-ui] Dictation session cancel threw", e);
		} finally {
			this._cleanupDictation({
				sessionId: e,
				end: t
			});
		}
	}
	_dictation;
	_dictationSession;
	_stoppingDictationSession;
	_dictationUnsubscribes = [];
	_dictationBaseText = "";
	_currentInterimText = "";
	_dictationSessionIdCounter = 0;
	_activeDictationSessionId;
	_isCleaningDictation = !1;
	_lastDictationEnd;
	_cancellingSessionId;
	get dictation() {
		return this._dictation;
	}
	get lastDictationEnd() {
		return this._lastDictationEnd;
	}
	_isActiveSession(e, t) {
		return this._activeDictationSessionId === e && this._dictationSession === t;
	}
	startDictation() {
		let e = this._host.getAdapter();
		if (!e) throw Error("Dictation adapter not configured");
		if (this._dictationSession) {
			let e = this._dictationSession;
			this._cleanupDictation({ notify: !1 }), this._stopDictationSession(e);
		}
		let t = e.disableInputDuringDictation ?? !1;
		this._dictationBaseText = this._host.getText(), this._currentInterimText = "";
		let n = ++this._dictationSessionIdCounter;
		this._activeDictationSessionId = n;
		let r = [], i = () => {
			for (let e of r.splice(0)) try {
				e();
			} catch (e) {
				console.error("[assistant-ui] Dictation cleanup threw", e);
			}
		};
		this._lastDictationEnd = void 0;
		try {
			let a = e.listen();
			if (this._activeDictationSessionId !== n) {
				this._stopDictationSession(a);
				return;
			}
			this._dictationSession = a, this._dictation = {
				status: a.status,
				inputDisabled: t
			};
			try {
				this._host.notify();
			} catch (e) {
				console.error("[assistant-ui] Dictation start notification threw", e);
			}
			if (!this._isActiveSession(n, a)) return;
			let o = (e) => (r.push(e), this._isActiveSession(n, a) ? !0 : (i(), !1));
			if (!o(a.onSpeech((e) => {
				if (!this._isActiveSession(n, a)) return;
				let t = e.isFinal !== !1, r = this._dictationBaseText && !this._dictationBaseText.endsWith(" ") && e.transcript ? " " : "";
				if (t) {
					if (this._dictationBaseText = this._dictationBaseText + r + e.transcript, this._currentInterimText = "", this._host.setText(this._dictationBaseText), this._dictation) {
						let { transcript: e, ...t } = this._dictation;
						this._dictation = t;
					}
					this._host.notify();
				} else this._currentInterimText = r + e.transcript, this._host.setText(this._dictationBaseText + this._currentInterimText), this._dictation &&= {
					...this._dictation,
					transcript: e.transcript
				}, this._host.notify();
			})) || !o(a.onSpeechStart(() => {
				this._isActiveSession(n, a) && (this._dictation = {
					status: { type: "running" },
					inputDisabled: t,
					...this._dictation?.transcript && { transcript: this._dictation.transcript }
				}, this._host.notify());
			})) || !o(a.onSpeechEnd(() => {
				this._cancellingSessionId !== n && this._cleanupDictation({
					sessionId: n,
					end: { reason: "stopped" }
				});
			}))) return;
			let s = setInterval(() => {
				this._isActiveSession(n, a) && a.status.type === "ended" && this._cleanupDictation({
					sessionId: n,
					end: { reason: "stopped" }
				});
			}, 100);
			if (!o(() => clearInterval(s))) return;
			this._dictationUnsubscribes.push(...r.splice(0));
		} catch (e) {
			if (i(), this._activeDictationSessionId === n) {
				let t = this._dictationSession;
				this._cleanupDictation({
					sessionId: n,
					end: {
						reason: "error",
						error: Uc(e)
					}
				});
				try {
					t?.cancel();
				} catch (e) {
					console.error("[assistant-ui] Dictation session cancel threw", e);
				}
			}
			throw e;
		}
	}
	stopDictation() {
		if (!this._dictationSession) return;
		let e = this._dictationSession;
		if (this._stoppingDictationSession === e) return;
		this._stoppingDictationSession = e;
		let t = this._activeDictationSessionId;
		this._stopDictationSession(e, (e) => this._cleanupDictation({
			sessionId: t,
			end: e
		}));
	}
	_stopDictationSession(e, t = () => {}) {
		let n;
		try {
			n = e.stop();
		} catch (e) {
			console.error("[assistant-ui] Dictation session stop threw", e), t({
				reason: "error",
				error: Uc(e)
			});
			return;
		}
		n.then(() => t({ reason: "stopped" }), (e) => {
			console.error("[assistant-ui] Dictation session stop rejected", e), t({
				reason: "error",
				error: Uc(e)
			});
		});
	}
	_cleanupDictation(e) {
		if (e?.sessionId !== void 0 && e.sessionId !== this._activeDictationSessionId || this._isCleaningDictation || this._activeDictationSessionId === void 0) return;
		this._isCleaningDictation = !0;
		let t = (e) => {
			try {
				e();
			} catch (e) {
				console.error("[assistant-ui] Dictation cleanup threw", e);
			}
		};
		try {
			let n = e?.end;
			n !== void 0 && (t(() => {
				let e = this._dictationSession?.status;
				e?.type === "ended" && (n = e.error === void 0 ? { reason: e.reason } : {
					reason: e.reason,
					error: Uc(e.error)
				});
			}), this._lastDictationEnd = n), this._cancellingSessionId = void 0;
			let r = this._dictationUnsubscribes;
			this._dictationUnsubscribes = [], this._dictationSession = void 0, this._stoppingDictationSession = void 0, this._activeDictationSessionId = void 0, this._dictation = void 0, this._dictationBaseText = "", this._currentInterimText = "";
			for (let e of r) t(e);
			e?.notify !== !1 && t(() => this._host.notify());
		} finally {
			this._isCleaningDictation = !1;
		}
	}
}, ol = class extends Da {
	isEditing = !0;
	enrichWithComposerMetadata(e, t) {
		return t ? {
			...e,
			metadata: {
				...e.metadata,
				custom: {
					...e.metadata?.custom,
					...t
				}
			}
		} : e;
	}
	get attachmentAccept() {
		return this.getAttachmentAdapter()?.accept ?? "*";
	}
	_attachments = [];
	get attachments() {
		return this._attachments;
	}
	setAttachments(e) {
		this._attachments = e, this._notifySubscribers();
	}
	get isEmpty() {
		return !this.text.trim() && !this.sendableAttachments.length;
	}
	get sendableAttachments() {
		return this.attachments.filter((e) => !this._attachmentSends.isRemoved(e));
	}
	_text = "";
	_dictationSessionController = new al({
		getAdapter: () => this.getDictationAdapter(),
		getText: () => this._text,
		setText: (e) => this._writeText(e, "user"),
		notify: () => this._notifySubscribers()
	});
	get text() {
		return this._text;
	}
	_role = "user";
	get role() {
		return this._role;
	}
	_runConfig = {};
	get runConfig() {
		return this._runConfig;
	}
	_quote = void 0;
	get quote() {
		return this._quote;
	}
	setQuote(e) {
		this._quote !== e && (this._quote = e, this._notifySubscribers());
	}
	setText(e, t) {
		this._text !== e && (this._writeText(e, t?.origin ?? "external"), this._rebaseDictation(e), this._notifySubscribers());
	}
	_pendingTextChanges = [];
	_isFlushingTextChanges = !1;
	_notifyDepth = 0;
	_writeText(e, t) {
		this._text !== e && (this._text = e, this._pendingTextChanges.push({
			text: e,
			origin: t
		}));
	}
	_notifySubscribers() {
		this._notifyDepth++;
		try {
			super._notifySubscribers();
		} finally {
			--this._notifyDepth === 0 && this._flushTextChanges();
		}
	}
	_flushTextChanges() {
		if (!this._isFlushingTextChanges) {
			this._isFlushingTextChanges = !0;
			for (let e = this._pendingTextChanges.shift(); e; e = this._pendingTextChanges.shift()) this._notifyEventSubscribers("textChange", e);
			this._isFlushingTextChanges = !1;
		}
	}
	_rebaseDictation(e) {
		this._dictationSessionController.rebase(e);
	}
	setRole(e) {
		this._role !== e && (this._role = e, this._notifySubscribers());
	}
	setRunConfig(e) {
		this._runConfig !== e && (this._runConfig = e, this._notifySubscribers());
	}
	_submission;
	_submissionSend;
	_inTransit = [];
	_inTransitSubmissions = [];
	_sendGeneration = 0;
	_draftEpoch = 0;
	_attachmentAddOperations = new el();
	_attachmentSends = new nl();
	get submission() {
		return this._submission;
	}
	get inTransit() {
		return this._inTransitSubmissions;
	}
	get isSubmitting() {
		return this._submission !== void 0;
	}
	get detachesDraftOnSend() {
		return !0;
	}
	threadMessageIds(e) {}
	settleInTransit() {
		if (this._inTransit.length === 0) return;
		let e = rl(this._inTransit, (e) => this.threadMessageIds(e.submission.role));
		e.landed.size !== 0 && (this._setInTransit(il(this._inTransit, e)), this._notifySubscribers());
	}
	_setInTransit(e) {
		this._inTransit = e, this._inTransitSubmissions = e.map((e) => e.submission);
	}
	_leaveTransit(e) {
		let t = this._inTransit.filter((t) => t.submission !== e);
		return t.length !== this._inTransit.length && (this._setInTransit(t), !0);
	}
	_cancelAttachmentAdd(e) {
		this._attachmentAddOperations.cancel(e);
	}
	_cancelAllAttachmentAdds() {
		this._attachmentAddOperations.cancelAll();
	}
	_emptyTextAndAttachments() {
		this._attachments = [], this._writeText("", "reset"), this._rebaseDictation(""), this._notifySubscribers();
	}
	_draftUploadsToRemove() {
		return this._attachments.filter((e) => !Ys(e) && this._attachmentSends.shouldRemoveOnClear(e));
	}
	async _onClearAttachments(e) {
		let t = this.getAttachmentAdapter();
		t && await Promise.all(e.map((e) => (this._attachmentSends.beginRemoval(e), this._attachmentSends.remove(e, t))));
	}
	async reset() {
		this._cancelAllAttachmentAdds(), this._draftEpoch++, this._sendGeneration++;
		let e = this._discardSubmission();
		if (this._attachments.length === 0 && this._text === "" && this._role === "user" && Object.keys(this._runConfig).length === 0 && this._quote === void 0) {
			await e;
			return;
		}
		this._role = "user", this._runConfig = {}, this._quote = void 0;
		let t = this._onClearAttachments(this._draftUploadsToRemove());
		this._emptyTextAndAttachments(), await Promise.all([t, e]);
	}
	async clearAttachments() {
		this._draftEpoch++, this._attachmentAddOperations.cancelAll(this.detachesDraftOnSend ? new Set(this._submission?.attachments.map((e) => e.id)) : void 0);
		let e = this._draftUploadsToRemove();
		if (this.isSubmitting) for (let e of this._attachments) this._attachmentSends.beginRemoval(e);
		let t = this._onClearAttachments(e);
		this.setAttachments([]), await t;
	}
	async send(e) {
		if (!this.canSend || this.isSubmitting) return;
		this._dictationSessionController.cancel();
		let t = this.sendableAttachments;
		if (!this.text.trim() && t.length === 0) return;
		let n = {
			id: l(),
			role: this.role,
			text: this.text,
			quote: this._quote,
			attachments: t
		}, r = {
			options: e,
			runConfig: this.runConfig
		}, i = t.filter(Ys), a = i.length === t.length;
		if (a || (this._submission = n, this._submissionSend = {
			...r,
			controller: new AbortController()
		}), this.detachesDraftOnSend) {
			let e = new Set(t);
			this._attachments = this._attachments.filter((t) => !e.has(t)), this._writeText("", "send"), this._rebaseDictation(""), this._quote = void 0;
		}
		let o = ++this._sendGeneration;
		this._notifySubscribers(), a ? this._dispatch(o, n, i, r, !1) : await this._prepareSubmission(o);
	}
	async _prepareSubmission(e) {
		let t = this.getAttachmentAdapter(), n = (this._submission?.attachments ?? []).flatMap((e) => {
			let t = this._attachmentAddOperations.whenSendable(e.id);
			return t ? [t] : [];
		});
		if (n.length > 0 && (await Promise.all(n), e !== this._sendGeneration)) return;
		let r = this._submission, i = this._submissionSend;
		if (!r || !i) return;
		let a = r.attachments.filter((e) => !this._attachmentSends.isRemoved(e));
		for (let e of a) this._cancelAttachmentAdd(e.id);
		let o = await Promise.allSettled(a.map((e) => this._attachmentSends.send(e, t, i.controller.signal)));
		if (e !== this._sendGeneration) return;
		let s = o.find((e) => e.status === "rejected");
		if (s) {
			this._returnSubmissionToDraft(a, o, s.reason);
			return;
		}
		let c = o.flatMap((e, t) => this._attachmentSends.isRemoved(a[t]) || e.status === "rejected" ? [] : [e.value]), l = this._submission ?? r;
		!l.text.trim() && c.length === 0 ? (this._endSubmission(), this._returnToDraft(l)) : this._dispatch(e, l, c, i, !0);
	}
	_dispatch(e, t, n, r, i) {
		let a = {
			createdAt: /* @__PURE__ */ new Date(),
			role: t.role,
			content: t.text ? [{
				type: "text",
				text: t.text
			}] : [],
			attachments: n,
			runConfig: r.runConfig,
			metadata: { custom: { ...t.quote ? { quote: t.quote } : {} } }
		}, o = {
			...t,
			attachments: n
		}, s = new Map(t.attachments.filter((e) => !this._attachmentSends.isRemoved(e)).map((e, t) => [e, n[t]])), c = {
			...t,
			attachments: t.attachments.map((e) => s.get(e) ?? e)
		}, l = this.queue.length;
		if (i) {
			if (this._submission = void 0, this._submissionSend = void 0, !this.detachesDraftOnSend) {
				let e = new Map(t.attachments.map((e, t) => [e.id, c.attachments[t]]));
				this._attachments = this._attachments.map((t) => e.get(t.id) ?? t);
			}
			let e = this.threadMessageIds(t.role);
			e && this._setInTransit([...this._inTransit, {
				submission: o,
				known: new Set(e)
			}]);
		}
		let u = this.cleanupOwner, d = u._draftEpoch, f;
		try {
			f = this.handleSend(a, r.options);
		} catch (t) {
			console.error("[assistant-ui] Failed to send the message", t), this._leaveTransit(o), e === this._sendGeneration ? this._returnToDraft(c) : this._notifySubscribers();
			return;
		}
		if (f && f.catch((t) => {
			let n = this._leaveTransit(o);
			e === this._sendGeneration && Hc(t) ? this._returnToDraft(c) : n && this._notifySubscribers();
		}), i) for (let e of t.attachments) Ys(e) || this._attachmentSends.dispatchRemoval(e, () => void this._retrySubmittedRemoval(e, u, d));
		this._notifyEventSubscribers("send", {
			chars: t.text.length,
			attachments: n.length
		}), i && (this.queue.length > l && this._leaveTransit(o), this._notifySubscribers(), this.settleInTransit());
	}
	_returnSubmissionToDraft(e, t, n) {
		let r = this._submission;
		if (!r) return;
		let i = this._attachmentSends.reconcileFailures(r.attachments, e, t);
		this._endSubmission(), this._returnToDraft({
			...r,
			attachments: i
		}), console.error("[assistant-ui] Failed to send attachments", n);
	}
	_endSubmission() {
		this._sendGeneration++, this._submission = void 0, this._submissionSend = void 0;
	}
	__internal_dispose() {
		this._cancelAllAttachmentAdds(), this._submission && (this._submissionSend?.controller.abort(), this._endSubmission(), this._notifySubscribers());
	}
	cancelSubmission() {
		let e = this._submission;
		e && (this._submissionSend?.controller.abort(), this._endSubmission(), this._returnToDraft(e));
	}
	_returnToDraft(e) {
		if (this.detachesDraftOnSend) {
			let t = e.attachments.flatMap((e) => {
				let t = this._attachmentSends.restoreUnsent(e);
				return t ? [t] : [];
			});
			this._attachments = [...t, ...this._attachments];
			let n = [e.text, this._text].filter(Boolean).join("\n");
			this._writeText(n, "return"), this._rebaseDictation(n), this._quote = this._quote ?? e.quote;
		} else {
			let t = new Map(e.attachments.flatMap((e) => {
				let t = this._attachmentSends.restoreUnsent(e);
				return t ? [[e.id, t]] : [];
			}));
			this._attachments = this._attachments.flatMap((e) => {
				let n = this._attachmentSends.restoreUnsent(e);
				return n ? [t.get(e.id) ?? n] : [];
			});
		}
		this._notifySubscribers();
	}
	async _discardSubmission() {
		let e = this._submission;
		if (!e) return;
		this._submissionSend?.controller.abort(), this._endSubmission(), this._notifySubscribers();
		let t = this.getAttachmentAdapter();
		if (!t) return;
		let n = new Set(this._attachments.map((e) => e.id));
		await Promise.all(e.attachments.filter((e) => !Ys(e) && !n.has(e.id) && !this._attachmentSends.isRemovalPending(e)).map(async (e) => t.remove(e)));
	}
	restoreDraft(e) {
		return this._text.trim() || this._quote !== void 0 || this._attachments.length > 0 ? !1 : (this._writeText(e.text, "return"), this._rebaseDictation(e.text), this._quote = e.quote, this._attachments = e.attachments ?? [], this._notifySubscribers(), !0);
	}
	retractDraft(e) {
		let t = e.attachments === void 0 ? this._attachments.length === 0 : this._attachments === e.attachments;
		this._text === e.text && this._quote === e.quote && t && (this._writeText("", "send"), this._rebaseDictation(""), this._quote = void 0, this._attachments = [], this._notifySubscribers());
	}
	cancel() {
		this.detachesDraftOnSend || (this._dictationSessionController.cancel(), this.isSubmitting && (this._submissionSend?.controller.abort(), this._endSubmission(), this._notifySubscribers())), this.handleCancel();
	}
	get queue() {
		return $c;
	}
	moveQueueItem(e, t) {}
	removeQueueItem(e) {}
	async addAttachment(e) {
		if (Js(e)) {
			let t = this.getAttachmentAdapter();
			if (t && !f({
				name: e.name,
				type: e.contentType ?? ""
			}, t.accept)) {
				let n = `File type ${e.contentType || "unknown"} is not accepted. Accepted types: ${t.accept}`, r = Error(n);
				throw this._safeEmitAttachmentAddError("not-accepted", n, void 0, r, e.contentType), r;
			}
			let n = {
				id: e.id ?? l(),
				type: e.type ?? "document",
				name: e.name,
				contentType: e.contentType,
				content: e.content,
				status: { type: "complete" }
			};
			this._attachments = [...this._attachments, n], this._notifySubscribers(), this._notifyEventSubscribers("attachmentAdd", { ...n.contentType ? { contentType: n.contentType } : void 0 });
			return;
		}
		let t = this.getAttachmentAdapter();
		if (!t) {
			let t = "Attachments are not supported", n = /* @__PURE__ */ Error(t);
			throw this._safeEmitAttachmentAddError("no-adapter", t, void 0, n, e.type), n;
		}
		if (!f({
			name: e.name,
			type: e.type
		}, t.accept)) {
			let n = `File type ${e.type || "unknown"} is not accepted. Accepted types: ${t.accept}`, r = Error(n);
			throw this._safeEmitAttachmentAddError("not-accepted", n, void 0, r, e.type), r;
		}
		let n = this._attachmentAddOperations.start(), r = (e) => {
			if (!this._attachmentAddOperations.accept(n, e)) return !1;
			let t = this._submission, r = t?.attachments.some((t) => t.id === e.id) ?? !1;
			t && r && (this._submission = {
				...t,
				attachments: t.attachments.map((t) => t.id === e.id ? this._attachmentSends.transfer(t, e) : t)
			});
			let i = this._attachments.findIndex((t) => t.id === e.id);
			return i === -1 ? r || (this._attachments = [...this._attachments, e]) : this._attachments = [
				...this._attachments.slice(0, i),
				e,
				...this._attachments.slice(i + 1)
			], this._notifySubscribers(), !0;
		}, i;
		try {
			await tl(t.add({ file: e }), (e) => (i = e, r(e)));
		} catch (t) {
			if (this._attachmentAddOperations.isCancelled(n)) return;
			throw i && r({
				...i,
				status: {
					type: "incomplete",
					reason: "error",
					message: t instanceof Error ? t.message : String(t)
				}
			}), this._safeEmitAttachmentAddError("adapter-error", t instanceof Error ? t.message : String(t), i?.id, t instanceof Error ? t : void 0, i?.contentType || e.type), t;
		} finally {
			this._attachmentAddOperations.finish(n);
		}
		this._attachmentAddOperations.isCancelled(n) || (i?.status.type === "incomplete" && i.status.reason === "error" ? this._safeEmitAttachmentAddError("adapter-error", i.status.message ?? "Attachment upload did not complete successfully.", i.id, void 0, i.contentType || e.type) : this._notifyEventSubscribers("attachmentAdd", { ...i?.contentType ? { contentType: i.contentType } : e.type ? { contentType: e.type } : void 0 }));
	}
	_safeEmitAttachmentAddError(e, t, n, r, i) {
		try {
			this._notifyEventSubscribers("attachmentAddError", {
				reason: e,
				message: t,
				...n !== void 0 && { attachmentId: n },
				...r !== void 0 && { error: r },
				...i ? { contentType: i } : void 0
			});
		} catch (e) {
			console.error("[assistant-ui] attachmentAddError subscriber threw:", e);
		}
	}
	async removeAttachment(e) {
		let t = this._attachments.find((t) => t.id === e) ?? this._submission?.attachments.find((t) => t.id === e);
		if (!t) throw Error("Attachment not found");
		let n = this.getAttachmentAdapter();
		if (!Ys(t) && !n) throw Error("Attachments are not supported");
		if (!this._attachmentSends.beginRemoval(t)) return;
		this._cancelAttachmentAdd(e), this._notifySubscribers(), await this._attachmentSends.remove(t, n, (e, n) => {
			let r = (e) => this._attachmentSends.transfer(e, {
				...e,
				status: {
					type: "incomplete",
					reason: "error",
					message: n
				}
			}), i = this._submission;
			i && (this._submission = {
				...i,
				attachments: i.attachments.map((e) => !Ys(e) && this._attachmentSends.isSameRemoval(e, t) ? r(e) : e)
			}), this._attachments.some((e) => this._attachmentSends.isSameRemoval(e, t)) && (this._attachments = this._attachments.map((e) => !Ys(e) && this._attachmentSends.isSameRemoval(e, t) ? r(e) : e), this._submission || (this._attachments = this._attachments.map((e) => this._attachmentSends.isSameRemoval(e, t) ? this._attachmentSends.restore(e) : e))), this._notifySubscribers();
		});
		let r = this._submission;
		r && (this._submission = {
			...r,
			attachments: r.attachments.filter((e) => !this._attachmentSends.isSameRemoval(e, t))
		}), this._attachments.some((e) => this._attachmentSends.isSameRemoval(e, t)) && (this._attachments = this._attachments.filter((e) => !this._attachmentSends.isSameRemoval(e, t))), this._notifySubscribers();
	}
	get cleanupOwner() {
		return this;
	}
	_adoptCleanupFailure(e, t, n) {
		this._draftEpoch === n && (this._attachments.some((e) => e.id === t.id) || (this._attachmentSends.adoptFrom(e, t), this._attachments = [t, ...this._attachments], this._notifySubscribers()));
	}
	async _retrySubmittedRemoval(e, t, n) {
		this._attachmentSends.beginRemoval(e), await this._attachmentSends.remove(e, this.getAttachmentAdapter(), (r, i) => {
			console.error("[assistant-ui] Failed to remove sent attachment", r);
			let a = this._attachmentSends.transfer(e, {
				...e,
				status: {
					type: "incomplete",
					reason: "error",
					message: i
				}
			});
			t._adoptCleanupFailure(this._attachmentSends, a, n);
		}).catch(() => {});
	}
	get dictation() {
		return this._dictationSessionController.dictation;
	}
	get lastDictationEnd() {
		return this._dictationSessionController.lastDictationEnd;
	}
	startDictation() {
		this._dictationSessionController.startDictation();
	}
	stopDictation() {
		this._dictationSessionController.stopDictation();
	}
	_eventSubscribers = /* @__PURE__ */ new Map();
	_notifyEventSubscribers(e, t) {
		let n = this._eventSubscribers.get(e);
		n && h(n, t, `Composer runtime "${e}"`);
	}
	unstable_on(e, t) {
		let n = t, r = this._eventSubscribers.get(e);
		return r || (r = /* @__PURE__ */ new Set(), this._eventSubscribers.set(e, r)), r.add(n), () => {
			this._eventSubscribers.get(e)?.delete(n);
		};
	}
}, sl = (e) => e.capabilities?.cancel ? Xc(e) : !1, cl = class extends ol {
	get canCancel() {
		return this.isSubmitting || sl(this.runtime);
	}
	get canSend() {
		if (this.runtime.isDisabled || this.isEmpty || this.runtime.isSendDisabled || this.isSubmitting) return !1;
		let e = this.runtime.voice;
		return !e || e.canSendText && this.role === "user" && this.sendableAttachments.length === 0;
	}
	addAttachment(e) {
		return this.runtime.isDisabled ? Promise.resolve() : super.addAttachment(e);
	}
	startDictation() {
		this.runtime.isDisabled || super.startDictation();
	}
	cancel() {
		this.isSubmitting ? (this.cancelSubmission(), sl(this.runtime) && super.cancel()) : super.cancel();
	}
	threadMessageIds(e) {
		return this.runtime.messages.filter((t) => t.role === e).map((e) => e.id);
	}
	_queueCache;
	get queue() {
		let e = this.runtime.getSteerQueueItems?.() ?? $c, t = this.runtime.getQueueItems?.() ?? $c, n = this._queueCache;
		if (n && n.steer === e && n.queue === t) return n.flat;
		let r = e.length === 0 ? t : t.length === 0 ? e : [...e, ...t];
		return this._queueCache = {
			steer: e,
			queue: t,
			flat: r
		}, r;
	}
	moveQueueItem(e, t) {
		this.runtime.moveQueueItem?.(e, t);
	}
	removeQueueItem(e) {
		this.runtime.removeQueueItem?.(e);
	}
	getAttachmentAdapter() {
		return this.runtime.adapters?.attachments;
	}
	getDictationAdapter() {
		return this.runtime.adapters?.dictation;
	}
	runtime;
	constructor(e) {
		super(), this.runtime = e, this.connect();
	}
	connect() {
		let e = !1, t = this.runtime.isDisabled, n = this.runtime.isSendDisabled, r = this.runtime.voice?.canSendText, i = this.queue;
		return this.runtime.subscribe(() => {
			this.settleInTransit();
			let a = !1, o = this.canCancel;
			e !== o && (e = o, a = !0), t !== this.runtime.isDisabled && (t = this.runtime.isDisabled, a = !0), n !== this.runtime.isSendDisabled && (n = this.runtime.isSendDisabled, a = !0);
			let s = this.runtime.voice?.canSendText;
			r !== s && (r = s, a = !0), i !== this.queue && (i = this.queue, a = !0), a && this._notifySubscribers();
		});
	}
	async handleSend(e, t) {
		return this.runtime.append({
			...e,
			parentId: this.runtime.messages.at(-1)?.id ?? null,
			sourceId: null,
			startRun: t?.startRun,
			steer: t?.steer
		});
	}
	async handleCancel() {
		this.runtime.cancelRun();
	}
}, ll = class extends ol {
	get canCancel() {
		return !0;
	}
	get detachesDraftOnSend() {
		return !1;
	}
	get cleanupOwner() {
		return this.runtime.composer instanceof ol ? this.runtime.composer : this;
	}
	get canSend() {
		return !this.runtime.isDisabled && !this.isEmpty && !this.runtime.voice && !this.isSubmitting;
	}
	addAttachment(e) {
		return this.runtime.isDisabled ? Promise.resolve() : super.addAttachment(e);
	}
	startDictation() {
		this.runtime.isDisabled || super.startDictation();
	}
	getAttachmentAdapter() {
		return this.runtime.adapters?.attachments;
	}
	getDictationAdapter() {
		return this.runtime.adapters?.dictation;
	}
	_nonTextPassthrough;
	_parentId;
	_sourceId;
	runtime;
	endEditCallback;
	onMessageNotSent;
	_ended = !1;
	constructor(e, t, { parentId: n, message: r, onMessageNotSent: i }) {
		super(), this.runtime = e, this.onMessageNotSent = i;
		let a = e.voice !== void 0, o = e.isDisabled, s = e.subscribe(() => {
			let t = e.voice !== void 0, n = e.isDisabled;
			(t !== a || n !== o) && (a = t, o = n, this._notifySubscribers());
		});
		this.endEditCallback = () => {
			s(), t();
		}, this._parentId = n, this._sourceId = r.id, this.setText(g(r)), this.setRole(r.role);
		let c;
		r.role === "user" ? (c = [...r.attachments ?? [], ...m(r.content)], this._nonTextPassthrough = []) : (c = r.attachments ?? [], this._nonTextPassthrough = r.content.filter((e) => e.type !== "text")), this.setAttachments(c), this.setQuote(r.metadata.custom.quote), this.setRunConfig({ ...e.composer.runConfig });
	}
	get parentId() {
		return this._parentId;
	}
	get sourceId() {
		return this._sourceId;
	}
	async handleSend(e, t) {
		let n = this._nonTextPassthrough.length > 0 ? [...e.content, ...this._nonTextPassthrough] : e.content, r = {
			...e,
			content: n,
			parentId: this._parentId,
			sourceId: this._sourceId,
			startRun: t?.startRun
		}, i = this.runtime.append(r);
		this.handleCancel();
		try {
			await i;
		} catch (e) {
			throw Hc(e) && this.onMessageNotSent?.(r), e;
		}
	}
	handleCancel() {
		this._ended || (this._ended = !0, this.reset().catch((e) => {
			console.error("[assistant-ui] Failed to clear cancelled edit", e);
		}), this.endEditCallback(), this._notifySubscribers());
	}
};
// node_modules/@assistant-ui/core/dist/model-context/interactable-composer-metadata.js
function ul(e) {
	let t = e.metadata;
	if (!t || typeof t != "object") return;
	let n = t.custom;
	if (!n || typeof n != "object") return;
	let r = n.interactables;
	return Array.isArray(r) ? r : void 0;
}
function dl(e) {
	return `update_${e.replace(/[^a-zA-Z0-9_-]/g, "_")}`;
}
var fl = (e) => {
	if (!v(e)) return;
	let t = e.id;
	return typeof t == "string" || typeof t == "number" ? t : void 0;
};
function pl(e, t, n = []) {
	if (!v(e) || !v(t)) return t;
	let r = {
		...e,
		...t
	}, [i, ...a] = n;
	return i !== void 0 && Object.hasOwn(t, i) && (r[i] = pl(e[i], t[i], a)), r;
}
function ml(e, t, n, r) {
	let i = Array.isArray(t.set) ? [...t.set] : [...e];
	if (t.clear === !0 && (i = []), Array.isArray(t.remove) && t.remove.length > 0) {
		let e = new Set(t.remove);
		i = i.filter((t) => {
			let n = fl(t);
			return n === void 0 ? !e.has(t) : !e.has(n);
		});
	}
	let a = t.update;
	if (Array.isArray(a) && a.length > 0) {
		let e = /* @__PURE__ */ new Map();
		for (let t of a) {
			let n = fl(t);
			n !== void 0 && !Number.isNaN(n) && !e.has(n) && e.set(n, t);
		}
		let t = r?.[0] === "update" ? {
			patch: a[Number(r[1])],
			rest: r.slice(2)
		} : void 0;
		i = i.map((n) => {
			let r = fl(n);
			if (r === void 0 || !v(n)) return n;
			let i = e.get(r);
			return i ? t && i === t.patch ? pl(n, i, t.rest) : {
				...n,
				...i
			} : n;
		});
	}
	if (Array.isArray(t.add) && t.add.length > 0) {
		let e = n ? t.add.map((e) => {
			if (!v(e) || e.id !== void 0) return e;
			let t = n();
			return t === void 0 ? e : {
				...e,
				id: t
			};
		}) : t.add;
		i = [...i, ...e];
	}
	return i;
}
function hl(e, t, n) {
	if (!v(e) || !v(t)) return t;
	let r = v(n?.arrayBaseline) ? n.arrayBaseline : e, i = n?.partialPath, a = Object.entries(e);
	for (let [o, s] of Object.entries(t)) {
		let t = r[o], c = i?.[0] === o ? i.slice(1) : void 0;
		if (Array.isArray(t) && v(s)) {
			let e = n?.idFactory && (n.idKeyedFields === void 0 || n.idKeyedFields.has(o)) ? () => n.idFactory?.(o) : void 0;
			a.push([o, ml(t, s, e, c)]);
		} else c ? a.push([o, pl(e[o], s, c)]) : a.push([o, s]);
	}
	return Object.fromEntries(a);
}
function gl(e, t) {
	if (!v(e) || !v(t)) return;
	for (let n of Object.keys(e)) if (!Object.hasOwn(t, n)) return;
	let n = [];
	for (let [r, i] of Object.entries(t)) Object.hasOwn(e, r) && S(e[r], i) || n.push([r, i]);
	let r = n.length;
	if (r !== 0 && r !== Object.keys(t).length) return Object.fromEntries(n);
}
var _l = (e) => {
	if (!e || typeof e != "object") return;
	let t = e;
	return t.type === "tool-call" ? t : void 0;
}, vl = (e) => {
	if (typeof e == "string" && e.startsWith("{")) try {
		e = JSON.parse(e);
	} catch {
		return;
	}
	return v(e) ? e : void 0;
}, yl = (e, t, n) => e.toolCallId === t && (e.toolName === n || vl(e.result)?.interactable === n), bl = (e, t) => {
	if (!e.args || typeof e.args != "object") return !1;
	let n = vl(e.result);
	if (n?.success === !1) return !1;
	if (typeof n?.id == "string") return n.id === t;
	let r = e.args.id;
	return r === t || r === void 0;
}, xl = (e) => {
	let t = vl(e)?.addedItemIds;
	if (!v(t)) return;
	let n = /* @__PURE__ */ new Map();
	for (let [e, r] of Object.entries(t)) {
		if (!Array.isArray(r)) continue;
		let t = r.filter((e) => typeof e == "string");
		t.length > 0 && n.set(e, t);
	}
	if (n.size !== 0) return (e) => n.get(e)?.shift();
}, Sl = /* @__PURE__ */ new WeakMap();
function Cl(e, t, n) {
	let r = Sl.get(e);
	r || (r = /* @__PURE__ */ new Map(), Sl.set(e, r));
	let i = r.get(n);
	i || (i = /* @__PURE__ */ new Map(), r.set(n, i));
	let a = i.get(t);
	if (a) return a;
	let o = dl(n), s = [], c = () => s[s.length - 1];
	for (let r of e) if (r.role === "user") {
		let e = ul(r)?.find((e) => e.id === t);
		if (!e) continue;
		if (e.partial) {
			let t = c();
			t && s.push({
				state: hl(t.state, e.state),
				origin: "user-edit"
			});
		} else s.push({
			state: e.state,
			origin: "user-edit"
		});
	} else if (r.role === "assistant") for (let e of r.content ?? []) {
		let r = _l(e);
		if (r) {
			if (yl(r, t, n)) r.args && typeof r.args == "object" && s.push({
				state: r.args,
				origin: "create",
				toolCallId: t
			});
			else if (r.toolName === o && bl(r, t)) {
				let e = c();
				if (e) {
					let { id: t, ...n } = r.args, i = xl(r.result);
					s.push({
						state: i ? hl(e.state, n, { idFactory: i }) : hl(e.state, n),
						origin: "update",
						toolCallId: r.toolCallId
					});
				}
			}
		}
	}
	return i.set(t, s), s;
}
function wl(e, t, n) {
	let r = Cl(e, t, n), i = r[r.length - 1];
	return i ? { state: i.state } : void 0;
}
function Tl(e, t) {
	if (!e) return;
	let { interactables: n, ...r } = e, i = { ...r };
	if (Array.isArray(n)) {
		let e = [];
		for (let r of n) {
			let n = wl(t, r.id, r.name);
			if (!n) {
				e.push({
					id: r.id,
					name: r.name,
					state: r.state
				});
				continue;
			}
			if (S(r.state, n.state)) continue;
			let i = gl(n.state, r.state);
			e.push(i ? {
				id: r.id,
				name: r.name,
				state: i,
				partial: !0
			} : {
				id: r.id,
				name: r.name,
				state: r.state
			});
		}
		e.length && (i.interactables = e);
	}
	return Object.keys(i).length ? i : void 0;
}
// node_modules/@assistant-ui/core/dist/runtime/utils/thread-runtime-lifecycle.js
var El = /* @__PURE__ */ new WeakMap(), Dl = (e) => {
	let t = El.get(e);
	return t || (t = new AbortController(), El.set(e, t)), t.signal;
}, Ol = /* @__PURE__ */ new WeakMap(), kl = (e) => {
	let t = Ol.get(e);
	return t || (t = new AbortController(), Ol.set(e, t)), t;
}, Al = (e) => kl(e).signal, jl = (e) => {
	let t = El.get(e);
	t?.signal.aborted || (El.delete(e), t?.abort());
}, Ml = (e, t) => {
	try {
		e();
	} catch (e) {
		console.error(`[assistant-ui] ${t} cleanup threw while discarding a thread runtime`, e);
	}
}, Nl = (e) => {
	e.voice && Ml(() => e.disconnectVoice(), "Voice"), e.composer.dictation && Ml(() => e.composer.stopDictation(), "Dictation");
	let t = e.__internal_getEditComposers?.() ?? e.messages.map((t) => e.getEditComposer(t.id));
	for (let e of t) e?.dictation && Ml(() => e.stopDictation(), "Dictation");
	e.speech && Ml(() => e.stopSpeaking(), "Speech");
}, Pl = (e) => {
	let t = El.get(e) ?? new AbortController();
	El.set(e, t), t.abort(), kl(e).abort(), Nl(e);
}, Fl = class {
	voiceMessages = [];
	voiceGeneration = 0;
	_cachedMergedMessages = null;
	_cachedVoiceGeneration = -1;
	_cachedMergedBase = null;
	host;
	constructor(e) {
		this.host = e;
	}
	markMessagesDirty() {
		this.voiceGeneration++, this._cachedMergedMessages = null;
	}
	dropMessage(e, t) {
		let n = this.voiceMessages.findIndex((t) => t.id === e);
		n !== -1 && (this.voiceMessages.splice(n, 1), this.host.markVoiceMessagesDirty(), t && this.host.notify());
	}
	getMessages() {
		if (this.voiceMessages.length === 0) return this.host.getBaseMessages();
		let e = this.host.getBaseMessages();
		if (this._cachedVoiceGeneration !== this.voiceGeneration || this._cachedMergedBase !== e) {
			let t = new Set(e.map((e) => e.id));
			this._cachedMergedMessages = [...e, ...this.voiceMessages.filter((e) => !t.has(e.id))], this._cachedVoiceGeneration = this.voiceGeneration, this._cachedMergedBase = e;
		}
		return this._cachedMergedMessages;
	}
	replaceAssistantMessage(e, t) {
		this._currentAssistantMsg === e && (this._currentAssistantMsg = t);
	}
	isVoiceMessage(e) {
		return e !== null && this.voiceMessages.some((t) => t.id === e);
	}
	_voiceSession;
	_voiceUnsubs = [];
	voice;
	_voiceVolume = 0;
	_voiceVolumeSubscribers = /* @__PURE__ */ new Set();
	getVoiceVolume = () => this._voiceVolume;
	subscribeVoiceVolume = (e) => (this._voiceVolumeSubscribers.add(e), () => this._voiceVolumeSubscribers.delete(e));
	_toVoiceSessionState(e, t, n) {
		return {
			status: t,
			isMuted: e.isMuted,
			mode: n,
			canSendText: t.type === "running" && e.sendText !== void 0
		};
	}
	isRunActive() {
		if (this.host.isRunning()) return !0;
		let e = this.host.getBaseMessages().at(-1);
		return e?.role === "assistant" && (e.status.type === "running" || e.status.type === "requires-action");
	}
	getVoiceCommitBarrier() {
		if (!this.host.isLoading()) return;
		let e = this.host.captureGeneration();
		return (async () => {
			for (; this.host.isLoading() && !e.aborted;) await new Promise((t) => {
				let n = () => {
					r(), e.removeEventListener("abort", n), t();
				}, r = this.host.subscribe(n);
				e.addEventListener("abort", n);
			});
		})();
	}
	connectVoice() {
		let e = this.host.adapter();
		if (!e) throw Error("Voice adapter not configured");
		if (this.host.isRunActive()) throw Error("Cannot start a voice session while a run is in progress or paused on a pending tool action");
		let t = this._voiceSession !== void 0;
		try {
			this._disconnectVoice(!1);
		} catch (e) {
			console.error("[assistant-ui] Voice cleanup threw before reconnect", e);
		}
		if (this._voiceSession !== void 0) return;
		let n;
		try {
			n = e.connect({});
		} catch (e) {
			throw t && this._voiceSession === void 0 && this.host.onDisconnected(), e;
		}
		if (n.status.type === "ended") {
			try {
				n.disconnect();
			} finally {
				t && this._voiceSession === void 0 && this.host.onDisconnected();
			}
			return;
		}
		this._voiceSession = n;
		let r = [];
		this._voiceUnsubs = r;
		let i = () => {
			if (this._voiceSession === n && this._voiceUnsubs === r) return !1;
			try {
				Ca(r.splice(0));
			} catch (e) {
				console.error("[assistant-ui] Detached voice setup cleanup threw", e);
			}
			return !0;
		};
		try {
			let e = "listening";
			if (this.voice = this._toVoiceSessionState(n, n.status, e), this._voiceVolume = 0, this.host.notify(), i() || (r.push(n.onStatusChange((t) => {
				if (this._voiceSession === n) {
					if (t.type === "ended") {
						this._voiceSession = void 0, this.voice = void 0, this._voiceVolume = 0;
						try {
							Ca([
								() => this._finishVoiceAssistantMessage(!1),
								() => {
									this._voiceSession === void 0 && this.host.onDisconnected();
								},
								() => h(this._voiceVolumeSubscribers, void 0, "Voice volume"),
								() => this.host.notify()
							]);
						} finally {
							i();
						}
					} else this.voice = this._toVoiceSessionState(n, t, e), this.host.notify();
				}
			})), i()) || (r.push(n.onModeChange((t) => {
				this._voiceSession === n && (e = t, this.voice && (this.voice = {
					...this.voice,
					mode: t
				}, this.host.notify()));
			})), i()) || (r.push(n.onVolumeChange((e) => {
				this._voiceSession === n && (this._voiceVolume = e, h(this._voiceVolumeSubscribers, void 0, "Voice volume"));
			})), i())) return;
			r.push(n.onTranscript((e) => {
				this._voiceSession === n && this._handleVoiceTranscript(e);
			})), i() || this.host.onConnected();
		} catch (e) {
			if (this._voiceSession === n && this._voiceUnsubs === r) {
				try {
					this._disconnectVoice(!1);
				} catch (e) {
					console.error("[assistant-ui] Voice rollback cleanup threw", e);
				}
				t && this._voiceSession === void 0 && this.host.onDisconnected();
			} else i();
			throw e;
		}
	}
	_currentAssistantMsg = null;
	_observeVoiceCommit(e) {
		new Promise((t) => t(e())).catch((e) => {
			console.error("[assistant-ui] Voice message commit failed", e);
		});
	}
	_handleVoiceTranscript(e) {
		let t = this._voiceSession;
		if (this.host.ensureInitialized(), this._voiceSession === t) {
			if (e.role === "user") {
				if (this._finishVoiceAssistantMessage(), this._voiceSession !== t) return;
				this._currentAssistantMsg = null, e.isFinal && this._observeVoiceCommit(() => this._commitVoiceUserMessage({
					id: l(),
					role: "user",
					content: [{
						type: "text",
						text: e.text
					}],
					metadata: {
						modality: "voice",
						custom: {}
					},
					createdAt: /* @__PURE__ */ new Date(),
					attachments: []
				}));
			} else {
				let t = e.isFinal ? {
					type: "complete",
					reason: "stop"
				} : { type: "running" };
				if (!this._currentAssistantMsg) this._currentAssistantMsg = {
					id: l(),
					role: "assistant",
					content: [{
						type: "text",
						text: e.text
					}],
					metadata: {
						unstable_state: this.host.state(),
						unstable_annotations: [],
						unstable_data: [],
						steps: [],
						modality: "voice",
						custom: {}
					},
					status: t,
					createdAt: /* @__PURE__ */ new Date()
				}, this.voiceMessages.push(this._currentAssistantMsg);
				else {
					let n = this.voiceMessages.indexOf(this._currentAssistantMsg);
					if (n === -1) return;
					let r = {
						...this._currentAssistantMsg,
						content: [{
							type: "text",
							text: e.text
						}],
						status: t
					};
					this.voiceMessages[n] = r, this._currentAssistantMsg = r;
				}
				if (e.isFinal) {
					let e = this._currentAssistantMsg;
					this._observeVoiceCommit(() => this.host.commitVoiceMessage(e)), this._currentAssistantMsg = null;
				}
				this.host.markVoiceMessagesDirty(), this.host.notify();
			}
		}
	}
	_commitVoiceUserMessage(e) {
		this.voiceMessages.push(e);
		try {
			return this.host.commitVoiceMessage(e);
		} finally {
			this.host.markVoiceMessagesDirty(), this.host.notify();
		}
	}
	async appendToVoiceSession(e) {
		let t = this._voiceSession;
		if (!this.voice?.canSendText || !t?.sendText) throw Error("Cannot send a text message while a voice session is connected");
		let n = e.content.filter((e) => e.type === "text");
		if (e.role !== "user" || e.sourceId != null || e.parentId !== this.host.resolveAppendParent(this.host.messages().at(-1)?.id ?? null) || e.attachments?.length || n.length !== e.content.length || !n.some((e) => e.text.trim())) throw Error("Only a plain text user message can be sent while a voice session is connected");
		let r = this.host.enrichAppendMetadata(e);
		this.host.ensureInitialized();
		let i = this.host.captureGeneration();
		try {
			await t.sendText(g(e));
		} catch (e) {
			if (i.aborted) return;
			let t = new Vc();
			throw t.cause = e, t;
		}
		if (!i.aborted) {
			if (this._voiceSession !== t || (this._finishVoiceAssistantMessage(!1), this._voiceSession !== t)) throw new Vc("The voice session ended before the typed message was recorded");
			this._currentAssistantMsg = null, await this._commitVoiceUserMessage({
				id: l(),
				role: "user",
				content: n,
				metadata: { custom: { ...r.metadata?.custom } },
				createdAt: e.createdAt,
				attachments: []
			});
		}
	}
	_finishVoiceAssistantMessage(e = !0) {
		let t = this.voiceMessages.at(-1);
		if (t?.role === "assistant" && t.status.type === "running") {
			let n = this.voiceMessages.length - 1;
			this.voiceMessages[n] = {
				...t,
				status: {
					type: "complete",
					reason: "stop"
				}
			}, this._observeVoiceCommit(() => this.host.commitVoiceMessage(this.voiceMessages[n])), this._currentAssistantMsg = null, this.host.markVoiceMessagesDirty(), e && this.host.notify();
		}
	}
	disconnectVoice() {
		this._disconnectVoice(!0);
	}
	_disconnectVoice(e) {
		this._finishVoiceAssistantMessage(!1), this._currentAssistantMsg = null;
		let t = this._voiceUnsubs.splice(0);
		this._voiceUnsubs = [];
		let n = this._voiceSession;
		this._voiceSession = void 0, this.voice = void 0, this._voiceVolume = 0;
		let r = this.host.stopSpeakingForVoiceMessage();
		this.voiceMessages = [], this.host.markVoiceMessagesDirty();
		try {
			Ca([
				...t,
				...r ? [r] : [],
				...n ? [() => n.disconnect()] : [],
				() => h(this._voiceVolumeSubscribers, void 0, "Voice volume"),
				() => this.host.notify()
			]);
		} finally {
			e && n && this._voiceSession === void 0 && this.host.onDisconnected();
		}
	}
	muteVoice() {
		if (!this._voiceSession) throw Error("No active voice session");
		this._voiceSession.mute(), this.voice = {
			...this.voice,
			isMuted: !0
		}, this.host.notify();
	}
	unmuteVoice() {
		if (!this._voiceSession) throw Error("No active voice session");
		this._voiceSession.unmute(), this.voice = {
			...this.voice,
			isMuted: !1
		}, this.host.notify();
	}
}, Il = class extends Da {
	_isInitialized = !1;
	repository = new As();
	_voiceController = new Fl({
		adapter: () => this.adapters?.voice,
		isRunning: () => this.isRunning === !0,
		isRunActive: () => this._isRunActive(),
		isLoading: () => this.isLoading,
		getBaseMessages: () => this._getBaseMessages(),
		messages: () => this.messages,
		state: () => this.state,
		notify: () => this._notifySubscribers(),
		subscribe: (e) => this.subscribe(e),
		captureGeneration: () => Dl(this),
		ensureInitialized: () => this.ensureInitialized(),
		commitVoiceMessage: (e) => this._commitVoiceMessage(e),
		markVoiceMessagesDirty: () => this._markVoiceMessagesDirty(),
		onConnected: () => this._onVoiceConnected(),
		onDisconnected: () => this._onVoiceDisconnected(),
		enrichAppendMetadata: (e) => this.enrichAppendMetadata(e),
		resolveAppendParent: (e) => this._resolveAppendParent(e),
		stopSpeakingForVoiceMessage: () => this.speech && this._isVoiceMessage(this.speech.messageId) ? this._stopSpeaking : void 0
	});
	get _voiceMessages() {
		return this._voiceController.voiceMessages;
	}
	set _voiceMessages(e) {
		this._voiceController.voiceMessages = e;
	}
	get _voiceGeneration() {
		return this._voiceController.voiceGeneration;
	}
	set _voiceGeneration(e) {
		this._voiceController.voiceGeneration = e;
	}
	_markVoiceMessagesDirty() {
		this._voiceController.markMessagesDirty();
	}
	_getBaseMessages() {
		return this.repository.getMessages();
	}
	_commitVoiceMessage(e) {}
	_onMessageMetadataChanged(e, t) {}
	_dropVoiceMessage(e, t) {
		this._voiceController.dropMessage(e, t);
	}
	get messages() {
		return this._voiceController.getMessages();
	}
	get state() {
		let e;
		for (let t of this.messages) t.role === "assistant" && (e = t);
		return e?.metadata.unstable_state ?? null;
	}
	composer = new cl(this);
	_contextProvider;
	constructor(e) {
		super(), this._contextProvider = e, Al(this).addEventListener("abort", () => {
			this.composer.__internal_dispose();
			for (let e of this._editComposers.values()) e.__internal_dispose();
		});
	}
	getModelContext() {
		return this._contextProvider.getModelContext();
	}
	enrichAppendMetadata(e, t = e.parentId) {
		if (e.role !== "user") return e;
		let n = this.messages, r = t === null ? -1 : n.findIndex((e) => e.id === t), i = Tl(this.getModelContext().unstable_composerMetadata, n.slice(0, r + 1));
		return i ? {
			...e,
			metadata: {
				...e.metadata,
				custom: {
					...e.metadata?.custom,
					...i
				}
			}
		} : e;
	}
	_editComposers = /* @__PURE__ */ new Map();
	_editAttempts = /* @__PURE__ */ new WeakMap();
	getEditComposer(e) {
		return this._editComposers.get(e);
	}
	__internal_getEditComposers() {
		return this._editComposers.values();
	}
	_isVoiceMessage(e) {
		return this._voiceController.isVoiceMessage(e);
	}
	_resolveAppendParent(e) {
		return this._isVoiceMessage(e) ? this._getBaseMessages().at(-1)?.id ?? null : e;
	}
	beginEdit(e) {
		if (this.voice) throw Error("Cannot edit a message while a voice session is connected");
		if (this._isVoiceMessage(e)) throw Error("Voice transcript messages cannot be edited");
		if (this._editComposers.has(e)) throw Error("Edit already in progress");
		let t = this.repository.getMessage(e), n = this.repository, r = Dl(this), i = {};
		this._editAttempts.set(t.message, i);
		let a = (o, s) => {
			let c = new ll(this, () => this._editComposers.delete(e), {
				parentId: t.parentId,
				message: o,
				onMessageNotSent: (o) => {
					let s = this.getMessageById(e);
					r.aborted || this.repository !== n || this._editAttempts.get(t.message) !== i || this._editComposers.has(e) || s?.message !== t.message || s.parentId !== t.parentId || !this.messages.includes(t.message) || this.voice || a($o(o, e, {
						type: "complete",
						reason: "unknown"
					}), o.runConfig ?? {});
				}
			});
			c.setRunConfig(s), this._editComposers.set(e, c), this._notifySubscribers();
		};
		a(t.message, { ...this.composer.runConfig });
	}
	getMessageById(e) {
		try {
			return this.repository.getMessage(e);
		} catch {
			let t = this.repository.getMessages(), n = this._voiceMessages.findIndex((t) => t.id === e);
			return n === -1 ? void 0 : {
				parentId: n > 0 ? this._voiceMessages[n - 1].id : t.at(-1)?.id ?? null,
				message: this._voiceMessages[n],
				index: t.length + n
			};
		}
	}
	getBranches(e) {
		return this._voiceMessages.some((t) => t.id === e) ? [] : this.repository.getBranches(e);
	}
	switchToBranch(e) {
		this.repository.switchToBranch(e), this._notifySubscribers();
	}
	_notifyEventSubscribers(e, t) {
		let n = this._eventSubscribers.get(e);
		n && h(n, t, `Thread runtime "${e}"`);
	}
	_notifyToolApprovalAnswered(e, t, n, r) {
		this._notifyEventSubscribers("toolApprovalAnswered", {
			messageId: e,
			toolCallId: t,
			toolName: n,
			approved: r
		});
	}
	submitFeedback({ messageId: e, type: t, comment: n }) {
		let r = this.adapters?.feedback, i = this.getMessageById(e);
		if (!i) throw Error(`Message not found: ${e}`);
		let { message: a, parentId: o } = i, s = n?.trim(), c = {
			type: t,
			...s ? { comment: s } : void 0
		};
		if (r?.submit({
			message: a,
			...c
		}), a.role === "assistant") {
			let t = {
				...a,
				metadata: {
					...a.metadata,
					submittedFeedback: c
				}
			}, n = this._voiceMessages.findIndex((t) => t.id === e);
			n === -1 ? (this.repository.addOrUpdateMessage(o, t), this._onMessageMetadataChanged(a, t)) : (this._voiceMessages[n] = t, this._voiceController.replaceAssistantMessage(a, t), this._markVoiceMessagesDirty());
		}
		this._notifySubscribers();
	}
	_stopSpeaking;
	_replacingSpeech = !1;
	speech;
	speak(e) {
		let t = this.adapters?.speech;
		if (!t) throw Error("Speech adapter not configured");
		let n = this.getMessageById(e);
		if (!n) throw Error(`Message not found: ${e}`);
		let { message: r } = n;
		if (this._replacingSpeech) return;
		let i = this._stopSpeaking, a;
		try {
			this._replacingSpeech = !0;
			try {
				i?.();
			} finally {
				this._replacingSpeech = !1;
			}
			a = t.speak(g(r));
		} catch (e) {
			if (i && !this._stopSpeaking) try {
				this._notifySubscribers();
			} catch (e) {
				console.error("[assistant-ui] Speech rollback notification threw", e);
			}
			throw e;
		}
		let o, s = () => {
			this._stopSpeaking = void 0, this.speech = void 0;
			let e = o;
			o = void 0, e?.();
		}, c = () => {
			if (this._stopSpeaking === c) try {
				s();
			} finally {
				a.cancel();
			}
		}, l = () => {
			this._stopSpeaking === c && (a.status.type === "ended" ? Ca([s, () => this._notifySubscribers()]) : (this.speech = {
				messageId: e,
				status: a.status
			}, this._notifySubscribers()));
		};
		this._stopSpeaking = c;
		try {
			if (o = a.subscribe(l), this._stopSpeaking !== c) {
				o();
				return;
			}
			l();
		} catch (e) {
			if (this._stopSpeaking === c) try {
				Ca([c, () => this._notifySubscribers()]);
			} catch (e) {
				console.error("[assistant-ui] Speech rollback cleanup threw", e);
			}
			throw e;
		}
	}
	stopSpeaking() {
		if (!this._stopSpeaking) throw Error("No message is being spoken");
		Ca([this._stopSpeaking, () => this._notifySubscribers()]);
	}
	get voice() {
		return this._voiceController.voice;
	}
	set voice(e) {
		this._voiceController.voice = e;
	}
	getVoiceVolume = () => this._voiceController.getVoiceVolume();
	subscribeVoiceVolume = (e) => this._voiceController.subscribeVoiceVolume(e);
	_onVoiceConnected() {}
	_onVoiceDisconnected() {}
	_isRunActive() {
		return this._voiceController.isRunActive();
	}
	_getVoiceCommitBarrier() {
		return this._voiceController.getVoiceCommitBarrier();
	}
	connectVoice() {
		this._voiceController.connectVoice();
	}
	async _appendToVoiceSession(e) {
		return this._voiceController.appendToVoiceSession(e);
	}
	disconnectVoice() {
		this._voiceController.disconnectVoice();
	}
	muteVoice() {
		this._voiceController.muteVoice();
	}
	unmuteVoice() {
		this._voiceController.unmuteVoice();
	}
	ensureInitialized() {
		return !this._isInitialized && (this._isInitialized = !0, this._notifyEventSubscribers("initialize", {}), !0);
	}
	export() {
		return this.repository.export();
	}
	_beforeImportNotify() {}
	import(e) {
		this.ensureInitialized(), Ms(this.repository, e), this._beforeImportNotify(), this._notifySubscribers();
	}
	reset(e) {
		this.import(Es.fromArray(e ?? []));
	}
	_eventSubscribers = /* @__PURE__ */ new Map();
	unstable_on(e, t) {
		let n = t;
		if (e === "modelContextUpdate") return this._contextProvider.subscribe?.(() => h([n], {}, `Thread runtime "${e}"`)) ?? (() => {});
		let r = this._eventSubscribers.get(e);
		return r || (r = /* @__PURE__ */ new Set(), this._eventSubscribers.set(e, r)), r.add(n), e === "initialize" && this._isInitialized && queueMicrotask(() => {
			r.has(n) && h([n], {}, `Thread runtime "${e}"`);
		}), () => {
			this._eventSubscribers.get(e)?.delete(n);
		};
	}
}, Ll = class {
	get path() {
		return this._core.path;
	}
	_core;
	_threadListBinding;
	constructor(e, t) {
		this._core = e, this._threadListBinding = t, this.__internal_bindMethods();
	}
	__internal_bindMethods() {
		this.switchTo = this.switchTo.bind(this), this.rename = this.rename.bind(this), this.updateCustom = this.updateCustom.bind(this), this.archive = this.archive.bind(this), this.unarchive = this.unarchive.bind(this), this.delete = this.delete.bind(this), this.initialize = this.initialize.bind(this), this.generateTitle = this.generateTitle.bind(this), this.subscribe = this.subscribe.bind(this), this.unstable_on = this.unstable_on.bind(this), this.getState = this.getState.bind(this), this.detach = this.detach.bind(this);
	}
	getState() {
		return this._core.getState();
	}
	switchTo(e) {
		let t = this._core.getState();
		return this._threadListBinding.switchToThread(t.id, e);
	}
	rename(e) {
		let t = this._core.getState();
		return this._threadListBinding.rename(t.id, e);
	}
	updateCustom(e) {
		let t = this._core.getState();
		if (!this._threadListBinding.updateCustom) throw Error("Thread list runtime does not support updating custom metadata");
		return this._threadListBinding.updateCustom(t.id, e);
	}
	archive() {
		let e = this._core.getState();
		return this._threadListBinding.archive(e.id);
	}
	unarchive() {
		let e = this._core.getState();
		return this._threadListBinding.unarchive(e.id);
	}
	delete() {
		let e = this._core.getState();
		return this._threadListBinding.delete(e.id);
	}
	initialize() {
		let e = this._core.getState();
		return this._threadListBinding.initialize(e.id);
	}
	generateTitle(e) {
		let t = this._core.getState();
		return this._threadListBinding.generateTitle(t.id, e);
	}
	unstable_on(e, t) {
		let n = this._core.getState().isMain, r = this._core.getState().id;
		return this.subscribe(() => {
			let i = this._core.getState(), a = i.isMain, o = i.id;
			(n !== a || r !== o) && (n = a, r = o, e === "switchedTo" && !a || e === "switchedAway" && a || h([t], {}, `Thread list item "${e}"`));
		});
	}
	subscribe(e) {
		return this._core.subscribe(e);
	}
	detach() {
		let e = this._core.getState();
		this._threadListBinding.detach(e.id);
	}
	__internal_getRuntime() {
		return this;
	}
}, Rl = Promise.resolve(), zl = () => {}, Bl = (e) => ({
	canUnarchive: e.canUnarchive ?? !0,
	mainThreadId: e.mainThreadId,
	newThreadId: e.newThreadId,
	threadIds: e.threadIds,
	archivedThreadIds: e.archivedThreadIds,
	isLoading: e.isLoading,
	loadError: e.loadError,
	switchError: e.switchError,
	isLoadingMore: e.isLoadingMore ?? !1,
	hasMore: e.hasMore ?? !1,
	threadItems: e.threadItems
}), Vl = (e, t) => {
	if (t === void 0) return Sa;
	let n = e.getItemById(t);
	return n ? {
		id: n.id,
		remoteId: n.remoteId,
		externalId: n.externalId,
		title: n.title,
		status: n.status,
		lastMessageAt: n.lastMessageAt,
		custom: n.custom,
		isMain: n.id === e.mainThreadId,
		isRunning: e.unstable_isThreadRunning?.(n.id) ?? !1
	} : Sa;
}, Hl = class {
	_getState;
	_stateBinding;
	_core;
	_runtimeFactory;
	constructor(e, t = Qc) {
		this._core = e, this._runtimeFactory = t;
		let n = new Aa({
			path: {},
			getState: () => Bl(e),
			subscribe: (t) => e.subscribe(t)
		});
		this._getState = n.getState.bind(n), this._stateBinding = n, this._mainThreadListItemRuntime = new Ll(new ka({
			path: {
				ref: "threadItems[main]",
				threadSelector: { type: "main" }
			},
			getState: () => Vl(this._core, this._core.mainThreadId),
			subscribe: (e) => this._core.subscribe(e)
		}), this._core), this.main = new t(new ja({
			path: {
				ref: "threads.main",
				threadSelector: { type: "main" }
			},
			getState: () => e.getMainThreadRuntimeCore(),
			subscribe: (t) => e.subscribe(t)
		}), this._mainThreadListItemRuntime), this.__internal_bindMethods();
	}
	__internal_bindMethods() {
		this.switchToThread = this.switchToThread.bind(this), this.switchToNewThread = this.switchToNewThread.bind(this), this.unstable_subscribeThreadEvents = this.unstable_subscribeThreadEvents.bind(this), this.getLoadThreadsPromise = this.getLoadThreadsPromise.bind(this), this.reload = this.reload.bind(this), this.reloadMainThread = this.reloadMainThread.bind(this), this.loadMore = this.loadMore.bind(this), this.getState = this.getState.bind(this), this.subscribe = this.subscribe.bind(this), this.getById = this.getById.bind(this), this.getItemById = this.getItemById.bind(this), this.getItemByIndex = this.getItemByIndex.bind(this), this.getArchivedItemByIndex = this.getArchivedItemByIndex.bind(this);
	}
	switchToThread(e, t) {
		return this._core.switchToThread(e, t);
	}
	switchToNewThread() {
		return this._core.switchToNewThread();
	}
	unstable_subscribeThreadEvents(e) {
		return this._core.unstable_subscribeThreadEvents?.(e) ?? zl;
	}
	getLoadThreadsPromise() {
		return this._core.getLoadThreadsPromise();
	}
	reload() {
		return this._core.reload?.() ?? Rl;
	}
	reloadMainThread() {
		return this._core.reloadMainThread?.() ?? Rl;
	}
	loadMore() {
		return this._core.loadMore?.() ?? Rl;
	}
	getState() {
		return this._getState();
	}
	subscribe(e) {
		return this._stateBinding.subscribe(e);
	}
	_mainThreadListItemRuntime;
	main;
	get mainItem() {
		return this._mainThreadListItemRuntime;
	}
	_createItemStateBinding(e) {
		return new ka({
			path: {
				ref: `threadItems[threadId=${e}]`,
				threadSelector: {
					type: "threadId",
					threadId: e
				}
			},
			getState: () => Vl(this._core, e),
			subscribe: (e) => this._core.subscribe(e)
		});
	}
	getById(e) {
		return new this._runtimeFactory(new ja({
			path: {
				ref: `threads[threadId=${JSON.stringify(e)}]`,
				threadSelector: {
					type: "threadId",
					threadId: e
				}
			},
			getState: () => this._core.getThreadRuntimeCore(e),
			subscribe: (e) => this._core.subscribe(e)
		}), this._createItemStateBinding(e));
	}
	getItemByIndex(e) {
		return new Ll(new ka({
			path: {
				ref: `threadItems[${e}]`,
				threadSelector: {
					type: "index",
					index: e
				}
			},
			getState: () => Vl(this._core, this._core.threadIds[e]),
			subscribe: (e) => this._core.subscribe(e)
		}), this._core);
	}
	getArchivedItemByIndex(e) {
		return new Ll(new ka({
			path: {
				ref: `archivedThreadItems[${e}]`,
				threadSelector: {
					type: "archiveIndex",
					index: e
				}
			},
			getState: () => Vl(this._core, this._core.archivedThreadIds[e]),
			subscribe: (e) => this._core.subscribe(e)
		}), this._core);
	}
	getItemById(e) {
		return new Ll(this._createItemStateBinding(e), this._core);
	}
}, Ul = class {
	threads;
	_thread;
	_core;
	constructor(e) {
		this._core = e, this.threads = new Hl(e.threads), this._thread = this.threads.main, this.__internal_bindMethods();
	}
	__internal_bindMethods() {
		this.registerModelContextProvider = this.registerModelContextProvider.bind(this);
	}
	get thread() {
		return this._thread;
	}
	registerModelContextProvider(e) {
		return this._core.registerModelContextProvider(e);
	}
}, Wl = /* @__PURE__ */ new WeakMap(), Gl = (e) => {
	let t = e.__internal_setDispatchTransform;
	t && Wl.get(t)?.bindNext();
}, Kl = (e) => {
	let t = e.__internal_setDispatchTransform;
	return t ? Wl.get(t)?.getCurrent() : void 0;
}, ql = Object.freeze([]), Jl = "DEFAULT_THREAD_ID", Yl = Object.freeze([Jl]), Xl = Object.freeze({
	id: Jl,
	remoteId: void 0,
	externalId: void 0,
	status: "regular"
}), Zl = Promise.resolve(), Ql = Object.freeze(_({ [Jl]: Xl })), $l = class extends Da {
	_mainThreadId = Jl;
	_threads = Yl;
	_archivedThreads = ql;
	_threadData = Ql;
	adapter = {};
	get isLoading() {
		return this.adapter.isLoading ?? !1;
	}
	get canUnarchive() {
		return !!this.adapter.onUnarchive;
	}
	get newThreadId() {}
	get threadIds() {
		return this._threads;
	}
	get archivedThreadIds() {
		return this._archivedThreads;
	}
	get threadItems() {
		return this._threadData;
	}
	getLoadThreadsPromise() {
		return Zl;
	}
	_mainThread;
	get mainThreadId() {
		return this._mainThreadId;
	}
	threadFactory;
	constructor(e = {}, t) {
		super(), this.threadFactory = t, this.__internal_setAdapter(e, !0);
	}
	getMainThreadRuntimeCore() {
		return this._mainThread;
	}
	getThreadRuntimeCore() {
		throw Error("Method not implemented.");
	}
	getItemById(e) {
		return Object.hasOwn(this._threadData, e) ? this._threadData[e] : void 0;
	}
	__internal_setAdapter(e, t = !1) {
		let n = this.adapter;
		this.adapter = e;
		let r = e.threadId ?? Jl, i = e.threads ?? ql, a = e.archivedThreads ?? ql, o = n.threadId ?? Jl, s = n.threads ?? ql, c = n.archivedThreads ?? ql;
		(t || (n.isLoading ?? !1) !== (e.isLoading ?? !1) || !!n.onUnarchive != !!e.onUnarchive || o !== r || s !== i || c !== a) && ((s !== i || c !== a || o !== r) && (this._threadData = _(Object.fromEntries(e.threads?.map((e) => [e.id, {
			...e,
			remoteId: e.remoteId,
			externalId: e.externalId,
			status: "regular"
		}]) ?? []), Object.fromEntries(e.archivedThreads?.map((e) => [e.id, {
			...e,
			remoteId: e.remoteId,
			externalId: e.externalId,
			status: "archived"
		}]) ?? []))), (s !== i || this._threads === Yl && o !== r) && (this._threads = this.adapter.threads?.map((e) => e.id) ?? ql), c !== a && (this._archivedThreads = this.adapter.archivedThreads?.map((e) => e.id) ?? ql), (t || o !== r) && (t || Pl(this._mainThread), this._mainThreadId = r, this._mainThread = this.threadFactory()), Object.hasOwn(this._threadData, this._mainThreadId) || (this._threadData = _(this._threadData, { [this._mainThreadId]: {
			id: this._mainThreadId,
			remoteId: void 0,
			externalId: void 0,
			status: "regular"
		} })), this._notifySubscribers());
	}
	async reloadMainThread() {
		this._mainThread.unstable_refetchThread && await this._mainThread.unstable_refetchThread();
	}
	async switchToThread(e, t) {
		if (this._mainThreadId === e) return;
		let n = this.adapter.onSwitchToThread;
		if (!n) throw Error("External store adapter does not support switching to thread");
		await n(e);
	}
	async switchToNewThread() {
		let e = this.adapter.onSwitchToNewThread;
		if (!e) throw Error("External store adapter does not support switching to new thread");
		await e();
	}
	async rename(e, t) {
		let n = this.adapter.onRename;
		if (!n) throw Error("External store adapter does not support renaming");
		await n(e, t);
	}
	async updateCustom(e, t) {
		let n = this.adapter.onUpdateCustom;
		if (!n) throw Error("External store adapter does not support updating custom metadata");
		await n(e, t);
	}
	async detach() {}
	async archive(e) {
		let t = this.adapter.onArchive;
		if (!t) throw Error("External store adapter does not support archiving");
		await t(e);
	}
	async unarchive(e) {
		let t = this.adapter.onUnarchive;
		if (!t) throw Error("External store adapter does not support unarchiving");
		await t(e);
	}
	async delete(e) {
		let t = this.adapter.onDelete;
		if (!t) throw Error("External store adapter does not support deleting");
		await t(e);
	}
	initialize(e) {
		return Promise.resolve({
			remoteId: e,
			externalId: void 0
		});
	}
	generateTitle() {
		throw Error("Method not implemented.");
	}
}, eu = Symbol.for("assistant-stream.tool-execution-id"), tu = Promise.resolve(), nu = (e) => {
	try {
		return JSON.parse(e), !0;
	} catch {
		return !1;
	}
}, ru = (e) => {
	try {
		return JSON.parse(e);
	} catch {
		return;
	}
}, iu = (e, t) => {
	let n = ru(e), r = ru(t);
	return n === void 0 || r === void 0 ? !1 : S(n, r);
}, au = (e) => e.result !== void 0 && e.isPreliminary !== !0, ou = (e) => e[eu], su = class {
	_getTools;
	_callbacks;
	_isClientToolCall;
	_entries = /* @__PURE__ */ new Map();
	_humanInput = /* @__PURE__ */ new Map();
	_executing = /* @__PURE__ */ new Set();
	_discardedToolCallIds = /* @__PURE__ */ new Set();
	_settledResolvers = [];
	_statuses = /* @__PURE__ */ new Map();
	_ac = new AbortController();
	_retiredAc;
	_pendingRestore = !0;
	_lastSnapshot = null;
	_isRunning = !1;
	_controller;
	_pipelineDead = !1;
	_pipelineRestartUsed = !1;
	constructor(e, t, n) {
		this._getTools = e, this._callbacks = t, this._isClientToolCall = n, this._initPipeline();
	}
	_initPipeline() {
		let [e, t] = Jo();
		this._controller = t;
		let n = Fc(() => this._getWrappedTools(), () => this._ac.signal, (e, t, n) => this._onHumanInput(e, t, n), {
			onExecutionStart: (e, t, n) => this._onExecutionStart(e, n),
			onExecutionEnd: (e, t, n) => this._onExecutionEnd(e, n)
		});
		e.pipeThrough(n).pipeThrough(new Yo()).pipeTo(new WritableStream({ write: (e) => {
			try {
				if (e.type !== "result") return;
				this._handleResultChunk(e);
			} catch (e) {
				console.error("[ToolInvocationTracker] result chunk handling failed", e);
			}
		} })).catch((e) => {
			console.error("[ToolInvocationTracker] stream pipeline failed; will attempt single restart on next setState", e), this._pipelineDead = !0;
		});
	}
	setState(e) {
		try {
			if (this._pipelineDead) {
				if (this._pipelineRestartUsed) return;
				this._pipelineRestartUsed = !0, this._pipelineDead = !1;
				let e = /* @__PURE__ */ new Set();
				for (let [t, n] of this._entries) n.executionId && this._executing.has(n.executionId) && e.add(t);
				this._demoteEntriesToRestored(), this._executing.clear(), this._humanInput.size === 0 ? this._ac.abort() : this._retiredAc = this._ac, this._ac = new AbortController();
				let t = new Map(this._statuses);
				for (let n of e) this._humanInput.has(n) || t.delete(n);
				t.size !== this._statuses.size && (this._statuses = t, this._invokeOnStatusesChange()), this._resolveSettledResolvers(), this._initPipeline();
			}
			if (this._lastSnapshot && this._lastSnapshot.messages === e.messages && this._lastSnapshot.isRunning === e.isRunning && this._lastSnapshot.isLoading === e.isLoading && (e.isRunning || ![...this._entries.values()].some((e) => e.controller && e.ownershipDeferred))) return;
			e.isLoading === !0 && (this._pendingRestore = !0);
			let t = this._isRunning;
			this._isRunning = e.isRunning;
			try {
				this._processMessages(e.messages, e.discardedToolCallIds);
			} catch (e) {
				throw this._isRunning = t, e;
			}
			this._lastSnapshot = e, this._pendingRestore = !1;
		} catch (e) {
			console.error("[ToolInvocationTracker] setState failed; snapshot dropped", e);
		}
	}
	reset() {
		try {
			this._pendingRestore = !0, this._entries.clear(), this._discardedToolCallIds.clear(), this._lastSnapshot = null, this.abort(), this._statuses.size > 0 && (this._statuses = /* @__PURE__ */ new Map(), this._invokeOnStatusesChange());
		} catch (e) {
			console.error("[ToolInvocationTracker] reset failed", e);
		}
	}
	abort(e) {
		try {
			if (this._humanInput.forEach(({ executionId: e, reject: t }, n) => {
				try {
					t(/* @__PURE__ */ Error("Tool execution aborted"));
				} catch {}
				this._endHumanRequest(n, e);
			}), this._humanInput.clear(), e?.discardPending) for (let [e, t] of this._entries) t.controller && (t.hasResult || t.executeStarted || (this._discardedToolCallIds.add(e), t.skipExecute = !0, t.discarded = !0));
			if (this._retiredAc?.abort(), this._retiredAc = void 0, this._ac.abort(), this._ac = new AbortController(), this._executing.size === 0) return tu;
			let t = new Set(this._executing);
			return new Promise((e) => {
				this._settledResolvers.push({
					executionIds: t,
					resolve: e
				});
			});
		} catch (e) {
			return console.error("[ToolInvocationTracker] abort failed", e), tu;
		}
	}
	_endHumanRequest(e, t) {
		if (this._executing.has(t)) {
			this._setStatus(e, { type: "executing" });
			return;
		}
		let n = this._entries.get(e)?.executionId;
		(n === void 0 || n === t) && this._deleteStatus(e);
	}
	_rejectHumanInput(e, t) {
		let n = this._humanInput.get(e);
		if (n) {
			this._humanInput.delete(e), this._endHumanRequest(e, n.executionId);
			try {
				n.reject(t);
			} catch {}
		}
	}
	resume(e, t) {
		try {
			let n = this._humanInput.get(e);
			return n ? (this._humanInput.delete(e), this._endHumanRequest(e, n.executionId), n.resolve(t), !0) : !1;
		} catch (e) {
			return console.error("[ToolInvocationTracker] resume failed", e), !1;
		}
	}
	getStatuses() {
		return this._statuses;
	}
	_getWrappedTools() {
		let e = this._getTools();
		if (e) return Object.fromEntries(Object.entries(e).map(([e, t]) => {
			let n = t.execute, r = t.streamCall;
			return n === void 0 && r === void 0 ? [e, t] : [e, {
				...t,
				...n !== void 0 && { execute: (...[e, t]) => {
					let r = ou(t), i = this._captureExecution(t.toolCallId, r);
					return !i || i.skipExecute ? new Promise(() => {}) : (i.executeStarted = !0, n(e, t));
				} },
				...r !== void 0 && { streamCall: (...[e, t]) => {
					let n = ou(t), i = this._captureExecution(t.toolCallId, n);
					if (i && !i.discarded) return r(e, t);
				} }
			}];
		}));
	}
	_captureExecution(e, t) {
		if (t === void 0) return;
		let n = this._entries.get(e);
		if (n?.controller) return n.executionId === void 0 && (n.executionId = t), n.executionId === t ? n : void 0;
	}
	_onHumanInput(e, t, n) {
		return new Promise((r, i) => {
			let a = this._entries.get(e);
			if (!a?.controller || a.executionId !== n) {
				i(/* @__PURE__ */ Error("Tool execution aborted"));
				return;
			}
			let o = this._humanInput.get(e);
			if (o) try {
				o.reject(/* @__PURE__ */ Error("Human input request was superseded by a new request"));
			} catch {}
			this._humanInput.set(e, {
				executionId: n,
				resolve: r,
				reject: i
			}), this._setStatus(e, {
				type: "interrupt",
				payload: {
					type: "human",
					payload: t
				}
			});
		});
	}
	_onExecutionStart(e, t) {
		this._captureExecution(e, t) && (this._entries.get(e).skipExecute || (this._executing.add(t), this._humanInput.get(e)?.executionId !== t && this._setStatus(e, { type: "executing" })));
	}
	_onExecutionEnd(e, t) {
		if (t === void 0 || !this._executing.delete(t)) return;
		this._entries.get(e)?.executionId === t && this._deleteStatus(e);
		let n = [];
		this._settledResolvers.forEach(({ executionIds: e, resolve: t }) => {
			if ([...e].some((e) => this._executing.has(e))) n.push({
				executionIds: e,
				resolve: t
			});
			else try {
				t();
			} catch {}
		}), this._settledResolvers.length = 0, this._settledResolvers.push(...n);
	}
	_handleResultChunk(e) {
		let t = e.meta.toolCallId, n = ou(e), r = this._entries.get(t);
		r && r.executionId === n && (r?.hasResult || r.skipExecute || this._invokeOnResult({
			type: "add-tool-result",
			toolCallId: t,
			toolName: e.meta.toolName,
			result: e.result,
			isError: e.isError,
			...e.artifact !== void 0 && { artifact: e.artifact },
			...e.modelContent !== void 0 && { modelContent: e.modelContent }
		}));
	}
	_invokeOnResult(e) {
		try {
			this._callbacks.onResult(e);
		} catch (e) {
			console.error("[ToolInvocationTracker] onResult callback threw; result dropped", e);
		}
	}
	_invokeOnStatusesChange() {
		try {
			this._callbacks.onStatusesChange(this._statuses);
		} catch (e) {
			console.error("[ToolInvocationTracker] onStatusesChange callback threw; status change not propagated", e);
		}
	}
	_setStatus(e, t) {
		let n = new Map(this._statuses);
		n.set(e, t), this._statuses = n, this._invokeOnStatusesChange();
	}
	_deleteStatus(e) {
		if (!this._statuses.has(e)) return;
		let t = new Map(this._statuses);
		t.delete(e), this._statuses = t, this._invokeOnStatusesChange();
	}
	_resolveSettledResolvers() {
		let e = this._settledResolvers.splice(0);
		for (let { resolve: t } of e) try {
			t();
		} catch {}
	}
	_warnProviderOwnedSkip(e, t) {}
	_resolveDeferredOwnership(e, t) {
		if (!e.controller || !e.ownershipDeferred || this._isRunning) return;
		if (t.result !== void 0) {
			e.ownershipDeferred = !1;
			return;
		}
		let n = this._isClientToolCall?.(t);
		n !== !1 && (e.ownershipDeferred = !1, n === !0 && (e.clientOwned = !0));
	}
	_shouldCloseArgsStream({ argsText: e, hasResult: t, clientOwned: n, ownershipDeferred: r }) {
		return t ? !0 : nu(e) ? n || !this._isRunning && !r : !1;
	}
	_startActiveEntry(e, t, n, r, i, a, o) {
		let s = {
			toolName: t,
			controller: this._controller.addToolCallPart({
				toolName: t,
				toolCallId: e,
				...o && { providerExecuted: !0 }
			}),
			argsText: "",
			hasResult: !1,
			skipExecute: n,
			discarded: r,
			argsComplete: !1,
			clientOwned: i,
			ownershipDeferred: a
		};
		return this._entries.set(e, s), s;
	}
	_demoteEntriesToRestored() {
		for (let [e, t] of this._entries) t.controller && (!t.argsComplete && !t.hasResult ? this._entries.delete(e) : this._entries.set(e, {
			toolName: t.toolName,
			argsText: t.argsText,
			hasResult: t.hasResult
		}));
	}
	_processArgsText(e, t) {
		if (!e.controller) return;
		let n = t.result !== void 0;
		if (t.argsText !== e.argsText) {
			let r = !0;
			if (e.argsComplete) iu(e.argsText, t.argsText) ? (e.argsText = t.argsText, r = !1) : (e.argsText = t.argsText, r = !1, this._rejectHumanInput(t.toolCallId, /* @__PURE__ */ Error("Tool call arguments changed while waiting for human input")));
			else if (!t.argsText.startsWith(e.argsText)) {
				if (nu(e.argsText) && nu(t.argsText) && iu(e.argsText, t.argsText)) {
					let i = this._shouldCloseArgsStream({
						argsText: t.argsText,
						hasResult: n,
						clientOwned: e.clientOwned,
						ownershipDeferred: e.ownershipDeferred
					});
					i && e.controller.argsText.close(), e.argsText = t.argsText, e.argsComplete = i, r = !1;
				} else r = !1;
			}
			if (r && e.controller) {
				let r = t.argsText.slice(e.argsText.length);
				e.controller.argsText.append(r);
				let i = this._shouldCloseArgsStream({
					argsText: t.argsText,
					hasResult: n,
					clientOwned: e.clientOwned,
					ownershipDeferred: e.ownershipDeferred
				});
				i && e.controller.argsText.close(), e.argsText = t.argsText, e.argsComplete = i;
			}
		}
		!e.argsComplete && e.controller && this._shouldCloseArgsStream({
			argsText: e.argsText,
			hasResult: n,
			clientOwned: e.clientOwned,
			ownershipDeferred: e.ownershipDeferred
		}) && (e.controller.argsText.close(), e.argsComplete = !0);
	}
	_processMessages(e, t) {
		let n = this._pendingRestore;
		for (let { part: r } of Zs(e)) {
			let e = this._entries.get(r.toolCallId);
			if (n) {
				e?.controller || this._entries.set(r.toolCallId, {
					toolName: r.toolName,
					argsText: r.argsText,
					hasResult: au(r)
				});
				continue;
			}
			let i = e, a = this._discardedToolCallIds.has(r.toolCallId);
			if (au(r) && this._discardedToolCallIds.delete(r.toolCallId), i && !i.controller) {
				if (i.hasResult || (r.argsText === i.argsText || nu(i.argsText) && nu(r.argsText) && iu(i.argsText, r.argsText)) && !au(r)) continue;
				this._entries.delete(r.toolCallId), i = void 0;
			}
			if (!i) {
				let e = a || t?.has(r.toolCallId) === !0;
				e && !au(r) && this._discardedToolCallIds.add(r.toolCallId);
				let n = this._isClientToolCall?.(r), o = r.result === void 0 && n === !1 && this._isRunning;
				o && this._warnProviderOwnedSkip(r.toolName, r.toolCallId), i = this._startActiveEntry(r.toolCallId, r.toolName, r.result !== void 0 || o || e, e, n === !0, n === void 0 || !this._isRunning && n === !1, r.providerExecuted === !0);
			}
			if (r.result !== void 0 && (i.skipExecute = !0), r.approval !== void 0 && (i.skipExecute = !0), r.providerExecuted === !0 && (i.skipExecute = !0), this._resolveDeferredOwnership(i, r), this._processArgsText(i, r), r.result !== void 0 && !i.hasResult) {
				let { controller: e } = i;
				if (!e) continue;
				i.argsComplete = !0, e.setResponse(new Uo({
					result: r.result,
					artifact: r.artifact,
					isError: r.isError,
					isPreliminary: r.isPreliminary,
					...r.modelContent === void 0 ? {} : { modelContent: r.modelContent }
				})), au(r) && (i.hasResult = !0, e.close());
			}
		}
	}
}, cu = class {
	pending;
	get isLoading() {
		return this.pending !== void 0;
	}
	load(e, t, n) {
		if (this.pending) return this.pending;
		if (!e) return Promise.resolve();
		let r = Promise.resolve().then(() => e()).catch(t).finally(() => {
			this.pending = void 0, n(!1);
		});
		return this.pending = r, n(!0), r;
	}
}, lu = Object.freeze([]), uu = /* @__PURE__ */ new WeakMap(), du = (e, t) => e?.type === t?.type && e?.comment === t?.comment, fu = /* @__PURE__ */ new WeakMap(), pu = (e, t) => {
	Promise.resolve(t).catch((t) => {
		console.error(`[ExternalStoreThreadRuntimeCore] ${e} callback rejected`, t);
	});
}, mu = (e, t) => e && t[t.length - 1]?.role !== "assistant", hu = class extends Il {
	_capabilities = {
		switchToBranch: !1,
		switchBranchDuringRun: !1,
		edit: !1,
		delete: !1,
		reload: !1,
		refetchThread: !1,
		cancel: !1,
		unstable_copy: !1,
		speech: !1,
		dictation: !1,
		voice: !1,
		attachments: !1,
		feedback: !1,
		queue: !1,
		answerToolCall: !1
	};
	get capabilities() {
		return this._capabilities;
	}
	_messages;
	isDisabled;
	isSendDisabled;
	get isLoading() {
		return this._store.isLoading ?? !1;
	}
	_pendingResume;
	_clearPendingResume(e) {
		e && this._pendingResume === e && (this._pendingResume = void 0, this._notifySubscribers());
	}
	get canResume() {
		return !!this._store.canResume && !!this._store.onResume && !this._pendingResume && !this.isDisabled && !Xc(this) && !this.isLoading && !this.voice;
	}
	get hasEarlier() {
		return this._store.hasEarlier === !0 && this._store.onLoadEarlier !== void 0;
	}
	_loadEarlier = new cu();
	get isLoadingEarlier() {
		return this._loadEarlier.isLoading;
	}
	loadEarlier() {
		let e = this._store.onLoadEarlier;
		return this._loadEarlier.load(this.hasEarlier ? e : void 0, (e) => {
			console.error("[ExternalStoreThreadRuntimeCore] onLoadEarlier callback rejected", e);
		}, () => this._notifySubscribers());
	}
	get isRunning() {
		return this._hasExecutingTools(this._store) ? !0 : this._store.isRunning;
	}
	_getBaseMessages() {
		return this._messages;
	}
	_beforeImportNotify() {
		this._syncRepositoryMessages();
	}
	get state() {
		return this._store.state ?? super.state;
	}
	get adapters() {
		return this._store.adapters;
	}
	get unstable_refetchThread() {
		if (this._store.onRefetchThread) return () => this._store.onRefetchThread();
	}
	suggestions = [];
	extras = void 0;
	_converter = new zs();
	_createdAtById = /* @__PURE__ */ new Map();
	_submittedFeedback = /* @__PURE__ */ new Map();
	_pendingDeleteEvictions = /* @__PURE__ */ new Map();
	_pendingDeleteWindows = /* @__PURE__ */ new Set();
	_openDeleteWindow(e) {
		let t = this.repository.getMessages(), n = t.findIndex((t) => t.id === e) + 1, r = {
			prefix: new Set(t.slice(0, n).map((e) => e.id)),
			suffix: new Set(t.slice(n).map((e) => e.id))
		};
		if (r.suffix.size === 0) return r;
		this._pendingDeleteWindows.add(r);
		for (let [e, t] of this._pendingDeleteEvictions) r.prefix.has(e) || (t.calls.size > 0 ? t.reloaded = !0 : this._pendingDeleteEvictions.delete(e));
		return r;
	}
	_closeDeleteWindows(e) {
		for (let t of this._pendingDeleteWindows) [...t.suffix].every((t) => !e.has(t)) && this._pendingDeleteWindows.delete(t);
	}
	_optimistic = null;
	_errorMessageIdsByRepository = /* @__PURE__ */ new WeakMap();
	_completedHostSnapshots = 0;
	get _errorMessageIds() {
		let e = this._errorMessageIdsByRepository.get(this.repository);
		return e || (e = new Set(this.repository.export().messages.map(({ message: e }) => e.id).filter(d)), this._errorMessageIdsByRepository.set(this.repository, e)), e;
	}
	_storeMessages = [];
	_importedMessageIds;
	_runStartLeases = new Xs();
	_runCancellationLeases = new Xs();
	_cancelRunResyncLeases = new Xs();
	_cancelledToolTurn = null;
	_cancelledRunIds = /* @__PURE__ */ new Set();
	_pendingCancelResyncs = /* @__PURE__ */ new Set();
	_movedLeaf;
	_store;
	_getInitializePromise;
	__internal_setGetInitializePromise(e) {
		this._getInitializePromise = e;
	}
	_queueDispatchTransform = (e) => {
		let t = this._transformedQueue && Kl(this._transformedQueue);
		if (t && Al(this).aborted && t !== this._queueDispatchTransform) return t(e);
		let n = t ? void 0 : uu.get(e), r = n && !Al(n).aborted ? n : this;
		r._pendingDeleteWindows.clear(), r._settleCancelResyncs();
		let i = r.messages.at(-1)?.id ?? null;
		return r.enrichAppendMetadata({
			...e,
			parentId: i
		}, i);
	};
	_transformedQueue;
	_toolInvocations = null;
	_toolStatuses = /* @__PURE__ */ new Map();
	_effectiveIsRunning = !1;
	_inTrackerUpdate = !1;
	_pendingRunningRefresh = !1;
	_onMessageMetadataChanged(e, t) {
		if (this._storeMessages = this._storeMessages.map((e) => e.id === t.id ? t : e), t.id.startsWith("__external_store_fallback_")) return;
		let n = this._submittedFeedback.get(t.id), r = n && du(e.metadata.submittedFeedback, n.feedback) ? n.external : e.metadata.submittedFeedback, i = t.metadata.submittedFeedback;
		i && this._submittedFeedback.set(t.id, {
			feedback: i,
			external: r,
			source: n?.message === e ? n.source : e,
			message: t
		});
	}
	_applySubmittedFeedback(e) {
		if (this._submittedFeedback.size === 0) return e;
		for (let e of this._submittedFeedback.keys()) try {
			this.repository.getMessage(e);
		} catch {
			this._submittedFeedback.delete(e);
		}
		return e.map((e) => {
			let t = this._submittedFeedback.get(e.id);
			if (!t) return e;
			if (e.role !== "assistant" || !du(e.metadata.submittedFeedback, t.external)) return this._submittedFeedback.delete(e.id), e;
			if (t.source === e) return t.message;
			let n = {
				...e,
				metadata: {
					...e.metadata,
					submittedFeedback: t.feedback
				}
			};
			return t.source = e, t.message = n, n;
		});
	}
	_runTrackerUpdate(e) {
		this._inTrackerUpdate = !0;
		try {
			e();
		} finally {
			this._inTrackerUpdate = !1;
		}
		this._pendingRunningRefresh && (this._pendingRunningRefresh = !1, this._refreshEffectiveIsRunning());
	}
	_refreshEffectiveIsRunning() {
		this._effectiveIsRunning !== this._getEffectiveIsRunning(this._store) && this._updateStoreSnapshot(this._store, !1);
	}
	_hasExecutingTools(e) {
		if (e.unstable_enableToolInvocations !== !0 || this._toolInvocations === null) return !1;
		for (let e of this._toolStatuses.values()) if (e.type === "executing") return !0;
		return !1;
	}
	_getEffectiveIsRunning(e) {
		return (e.isRunning ?? !1) || this._hasExecutingTools(e);
	}
	beginEdit(e) {
		if (!this._store.onEdit) throw Error("Runtime does not support editing.");
		super.beginEdit(e);
	}
	constructor(e, t) {
		super(e), this.__internal_setAdapter(t);
	}
	__internal_setAdapter(e) {
		if (this._store === e) {
			let t = e.unstable_enableToolInvocations ? fu.get(this.repository) : void 0;
			t && t.host !== this && this._runTrackerUpdate(() => this._claimToolInvocations(t));
		} else this._updateStoreSnapshot(e);
	}
	_evictPlaceholder() {
		if (this._optimistic) {
			try {
				this.repository.getMessage(this._optimistic.message.id);
			} catch {
				return;
			}
			this.repository.deleteMessage(this._optimistic.message.id);
		}
	}
	_updateStoreSnapshot(e, t = !0, n = !1) {
		let r = this._effectiveIsRunning;
		this.isDisabled = e.isDisabled ?? !1, this.isSendDisabled = e.isSendDisabled ?? !1;
		let i = this._store;
		this._store = e;
		let a = this._getEffectiveIsRunning(e), o = e.unstable_messageRepositoryInstance, s = o !== void 0 && o !== this.repository;
		if (s) {
			this.repository = o, this._createdAtById.clear(), this._cancelledToolTurn = null, this._cancelledRunIds.clear(), this._pendingResume = void 0, this._pendingDeleteEvictions.clear(), this._pendingDeleteWindows.clear(), this._submittedFeedback.clear(), this._movedLeaf = void 0;
			let e = this.repository.getMessages(), t = e.at(-1);
			this._optimistic = t?.metadata.isOptimistic ? {
				message: t,
				parentId: e.at(-2)?.id ?? null
			} : null;
		}
		i?.queue !== e.queue && (this._transformedQueue = void 0, e.queue?.__internal_setDispatchTransform?.(this._queueDispatchTransform), e.queue?.__internal_setDispatchTransform && (this._transformedQueue = e.queue)), this.extras !== e.extras && (this.extras = e.extras);
		let c = e.suggestions ?? lu;
		gi(this.suggestions, c) || (this.suggestions = c);
		let u = {
			switchToBranch: this._store.setMessages !== void 0,
			switchBranchDuringRun: !1,
			edit: this._store.onEdit !== void 0,
			delete: this._store.onDelete !== void 0 || this._store.setMessages !== void 0,
			reload: this._store.onReload !== void 0,
			refetchThread: this._store.onRefetchThread !== void 0,
			cancel: this._store.onCancel !== void 0,
			speech: this._store.adapters?.speech !== void 0,
			dictation: this._store.adapters?.dictation !== void 0,
			voice: this._store.adapters?.voice !== void 0,
			unstable_copy: this._store.unstable_capabilities?.copy !== !1,
			attachments: !!this._store.adapters?.attachments,
			feedback: !!this._store.adapters?.feedback,
			queue: this._store.queue !== void 0,
			answerToolCall: this._store.onAddToolResult !== void 0 || this._store.onResumeToolCall !== void 0 || this._store.onRespondToToolApproval !== void 0 || this._store.unstable_enableToolInvocations === !0
		};
		gi(this._capabilities, u) || (this._capabilities = u);
		let f, p = !1, m = !1;
		if (e.messageRepository) {
			if (this._importedMessageIds = void 0, !n && i && !s && i.isRunning === e.isRunning && i.messageRepository === e.messageRepository && r === a) {
				t && this._pendingDeleteWindows.size > 0 && this._closeDeleteWindows(new Set(e.messageRepository.messages.map(({ message: e }) => e.id))), this._notifySubscribers();
				return;
			}
			let o = e.messageRepository.messages;
			t && this._pendingDeleteWindows.size > 0 && this._closeDeleteWindows(new Set(o.map(({ message: e }) => e.id)));
			let c = e.messageRepository.headId ?? o.at(-1)?.message.id ?? null;
			if (this._evictPlaceholder(), i && !n && !s && i.messageRepository === e.messageRepository) this.repository.import({
				headId: c,
				messages: []
			}), f = this.repository.getMessages();
			else {
				let e = new Set(o.map(({ message: e }) => e.id)), t = this._applySubmittedFeedback(o.map(({ message: e }) => e));
				for (let e = 0; e < o.length; e++) this.repository.addOrUpdateMessage(o[e].parentId, t[e]);
				for (let { message: t } of this.repository.export().messages) e.has(t.id) || this.repository.deleteMessage(t.id);
				this._pendingDeleteEvictions.clear(), this.repository.import({
					headId: c,
					messages: []
				}), f = this.repository.getMessages();
			}
		} else if (e.messages) {
			if (i) {
				if (i.convertMessage !== e.convertMessage) this._converter = new zs();
				else if (!n && !s && i.isRunning === e.isRunning && i.messages === e.messages && r === a) {
					t && this._pendingDeleteWindows.size > 0 && this._closeDeleteWindows(new Set(this._storeMessages.map((e) => e.id))), this._notifySubscribers();
					return;
				}
			}
			f = e.convertMessage ? this._converter.convertMessages(e.messages, (t, n, r) => {
				if (!e.convertMessage) return n;
				let i = r === (e.messages?.length ?? 0) - 1, o = `${as}${r}`;
				if (t && (t.role !== "assistant" || !Ss(t.status) || t.status === Ts(t.content, i, a))) {
					if (t.id.startsWith("__external_store_fallback_") && t.id !== o) {
						let e = {
							...t,
							id: o
						};
						return rs(e, n), e;
					}
					return t;
				}
				let s = e.convertMessage(n, r);
				if (s.createdAt == null && s.id != null) {
					let e = this._createdAtById.get(s.id) ?? /* @__PURE__ */ new Date();
					this._createdAtById.set(s.id, e), s = {
						...s,
						createdAt: e
					};
				}
				let c = $o(s, o, Ts(s.content, i, a));
				return rs(c, n), c;
			}) : e.messages, f = os(f, (e) => {
				console.warn(`ExternalStoreThreadRuntimeCore: duplicate message id "${e}" in the provided messages array; keeping the last occurrence.`);
			}), f = this._applySubmittedFeedback(f);
			let o = this._importedMessageIds;
			p = o !== void 0 && Bs(o, f.map((e) => e.id)), p || (m = o !== void 0, this._importedMessageIds = void 0);
			let c = new Set(f.map((e) => e.id)), l = /* @__PURE__ */ new Map();
			for (let e = 1; e < f.length; e++) {
				let t = f[e].id, n = f[e - 1].id, r;
				try {
					r = this.repository.getMessage(t).parentId;
				} catch {
					continue;
				}
				if (r === n) continue;
				let i = this.repository.getMessages(t), a = i.findIndex((e) => e.id === n);
				if (a !== -1) for (let e = a + 1; e < i.length - 1; e++) {
					let t = i[e];
					c.has(t.id) || l.set(t.id, t);
				}
			}
			for (let e = 0; e < f.length; e++) {
				let t = f[e], n = f[e - 1];
				this.repository.addOrUpdateMessage(n?.id ?? null, t);
			}
			for (let [e, t] of l) this._evictDeletedMessage(e, t, !1);
			let u = this._errorMessageIds;
			for (let e of u) c.has(e) || this.repository.hasChildren(e) || (u.delete(e), this._evictDeletedMessage(e, void 0, !1));
			for (let e of f) d(e.id) && u.add(e.id);
			if (this._pendingDeleteEvictions.size > 0 && i?.messages !== e.messages || t && this._pendingDeleteWindows.size > 0) {
				let n = new Set(f.map((e) => e.id));
				if (t && this._closeDeleteWindows(n), i?.messages !== e.messages) {
					for (let [e, t] of this._pendingDeleteEvictions) if (!t.reloaded) {
						if (n.has(e)) t.calls.size === 0 && this._pendingDeleteEvictions.delete(e);
						else {
							this._pendingDeleteEvictions.delete(e);
							try {
								this.repository.getMessage(e);
							} catch {
								continue;
							}
							this.repository.deleteMessage(e);
						}
					}
				}
			}
		} else throw Error("ExternalStoreAdapter must provide either 'messages' or 'messageRepository'");
		this._storeMessages = f, f.length > 0 && this.ensureInitialized();
		let h = this._movedLeaf;
		if (h) {
			if (h.generation.aborted || !h.resyncLease.isCurrent() || this.composer.text !== h.draft.text) this._movedLeaf = void 0;
			else {
				let e = f.findIndex((e) => e.id === h.id);
				e !== -1 && (g(f[e]) === h.draft.text ? e < f.length - 1 && (this.composer.retractDraft(h.draft), this._movedLeaf = void 0) : this._movedLeaf = void 0);
			}
		}
		this._effectiveIsRunning = a;
		let _ = this._completedHostSnapshots;
		if (r !== a) {
			if (a) {
				let e = this._cancelledToolTurn;
				if (e?.lease.isCurrent()) {
					let t = f.at(-1);
					t?.role === "assistant" && e.messageIds.has(t.id) ? this._cancelledToolTurn = null : (t?.role === "assistant" ? f.at(-2)?.id ?? null : t?.id ?? null) === e.parentId && (e.parentOpen = !1);
				}
				this._notifyEventSubscribers("runStart", {});
			} else this._notifyEventSubscribers("runEnd", {});
			if (this._completedHostSnapshots !== _) return;
		}
		let v = null;
		if (mu(a, f)) {
			let e = f.at(-1)?.id ?? null;
			m && this.repository.resetHead(e), this._optimistic?.parentId !== e && (this._optimistic = {
				parentId: e,
				message: $o({
					role: "assistant",
					content: [],
					metadata: { isOptimistic: !0 }
				}, l(), { type: "running" })
			}), v = this._optimistic.message.id, this.repository.addOrUpdateMessage(e, this._optimistic.message);
		}
		v === null && (this._optimistic = null);
		let y = v ?? f.at(-1)?.id ?? null;
		e.messageRepository || p ? this.repository.import({
			headId: y,
			messages: []
		}) : this.repository.resetHead(y);
		let b = this.repository.getMessages();
		if (this._messages && Bs(this._messages, b) || (this._messages = b), this._voiceMessages.length > 0) {
			let e = new Set(this._messages.map((e) => e.id)), t = this._voiceMessages.filter((t) => !e.has(t.id));
			t.length !== this._voiceMessages.length && (this._voiceMessages = t, this._markVoiceMessagesDirty());
		}
		t && (s && this._runTrackerUpdate(() => this._toolInvocations?.reset()), this._runTrackerUpdate(() => this._driveToolInvocations()), this._completedHostSnapshots++), this._notifySubscribers();
	}
	_claimToolInvocations(e) {
		if (this._toolInvocations = e.tracker, e.host !== this) {
			e.host._toolInvocations === e.tracker && (e.host._toolInvocations = null), e.host = this;
			let t = e.tracker.getStatuses();
			(t.size > 0 || this._toolStatuses.size > 0) && this._applyToolStatuses(t);
		}
		return e.tracker;
	}
	_driveToolInvocations() {
		if (!this._store.unstable_enableToolInvocations) {
			this._toolInvocations && (this._toolInvocations.reset(), this._toolInvocations = null, this._toolStatuses = /* @__PURE__ */ new Map(), this._store.setToolStatuses?.({}));
			return;
		}
		let e = fu.get(this.repository);
		e || (e = this._createToolInvocations(), fu.set(this.repository, e));
		let t = this._claimToolInvocations(e), n = this._getDiscardedToolCallIds();
		t.setState({
			messages: this._messages,
			isRunning: this._getEffectiveIsRunning(this._store),
			...n && { discardedToolCallIds: n },
			...this._store.isLoading !== void 0 && { isLoading: this._store.isLoading }
		});
	}
	_getDiscardedToolCallIds() {
		let e = this._cancelledToolTurn;
		if (!e && this._cancelledRunIds.size === 0) return;
		let t = /* @__PURE__ */ new Set();
		for (let n = 0; n < this._messages.length; n++) {
			let r = this._messages[n];
			if (r.role !== "assistant" || r.metadata.isOptimistic) continue;
			let i = r.metadata.runId;
			if (i === void 0 || !this._cancelledRunIds.has(i)) {
				if (!e) continue;
				if (!e.messageIds.has(r.id)) {
					if (!e.parentOpen || (this._messages[n - 1]?.id ?? null) !== e.parentId) continue;
					e.messageIds.add(r.id);
				}
			}
			for (let { part: e } of Zs([r])) t.add(e.toolCallId);
		}
		return t;
	}
	_createToolInvocations() {
		let e = {
			host: this,
			tracker: new su(() => e.host.getModelContext().tools, {
				onResult: (t) => e.host._dispatchToolResult(t),
				onStatusesChange: (t) => e.host._applyToolStatuses(t)
			}, (t) => e.host._store.unstable_isClientToolCall?.(t))
		};
		return e;
	}
	_dispatchToolResult(e) {
		try {
			let t = this._findMessageIdForToolCall(e.toolCallId);
			if (t === void 0) return;
			pu("onAddToolResult", this._store.onAddToolResult?.({
				messageId: t,
				toolCallId: e.toolCallId,
				toolName: e.toolName,
				result: e.result,
				isError: e.isError,
				...e.artifact !== void 0 && { artifact: e.artifact },
				...e.modelContent !== void 0 && { modelContent: e.modelContent }
			}));
		} catch (e) {
			console.error("[ExternalStoreThreadRuntimeCore] onAddToolResult dispatch failed", e);
		}
	}
	_applyToolStatuses(e) {
		let t = this._hasExecutingTools(this._store);
		this._toolStatuses = e;
		try {
			this._store.setToolStatuses?.(Object.fromEntries(e));
		} finally {
			t !== this._hasExecutingTools(this._store) && (this._inTrackerUpdate ? this._pendingRunningRefresh = !0 : this._updateStoreSnapshot(this._store));
		}
	}
	_toolCallToMessageId = /* @__PURE__ */ new Map();
	_messagesForToolCallIndex = null;
	_findMessageIdForToolCall(e) {
		if (this._messagesForToolCallIndex !== this._messages) {
			this._toolCallToMessageId.clear();
			for (let { part: e, messageId: t } of Zs(this._messages)) this._toolCallToMessageId.set(e.toolCallId, t);
			this._messagesForToolCallIndex = this._messages;
		}
		return this._toolCallToMessageId.get(e);
	}
	switchToBranch(e) {
		if (!this._store.setMessages) throw Error("Runtime does not support switching branches.");
		if (this._getEffectiveIsRunning(this._store)) return;
		let t = this._store.unstable_onBranchChange, n = this._pendingResume, r = t || n ? this.repository.canonicalHeadId : null;
		this.repository.switchToBranch(e), this._pendingDeleteWindows.clear();
		for (let [e, t] of this._pendingDeleteEvictions) t.calls.size > 0 ? t.reloaded = !0 : this._pendingDeleteEvictions.delete(e);
		this.updateMessages(this.repository.getMessages()), n && this.repository.canonicalHeadId !== r && this._clearPendingResume(n), t && this._notifyBranchChange(r, t);
	}
	_notifyBranchChange(e, t) {
		let n = this.repository.canonicalHeadId;
		n !== e && t({
			headId: n,
			visibleMessageIds: this.repository.getMessages().map((e) => e.id)
		});
	}
	async append(e) {
		let t = {
			...e,
			parentId: this._resolveAppendParent(e.parentId)
		};
		if (this.voice) return this._pendingDeleteWindows.clear(), this._appendToVoiceSession(t);
		if (this._isVoiceMessage(t.sourceId)) throw Error("Voice transcript messages cannot be edited");
		let n = t.sourceId != null || t.parentId !== (this._getBaseMessages().at(-1)?.id ?? null), r = !n && this._store.queue && this._store.queue === this._transformedQueue ? void 0 : this.enrichAppendMetadata(t), i = Dl(this);
		this.ensureInitialized();
		let a = this._getInitializePromise?.();
		if (!n && this._store.queue && (a && await a, i.aborted)) return;
		let o = n ? void 0 : this._store.queue;
		if (o && o === this._transformedQueue || (t = r ?? this.enrichAppendMetadata(t)), o) o === this._transformedQueue && (Kl(o) || uu.set(t, this), o.__internal_setDispatchTransform?.(this._queueDispatchTransform), Gl(o)), t.steer ?? this._getEffectiveIsRunning(this._store) ? o.steer(t) : o.enqueue(t);
		else {
			if (a?.catch(() => {}), t.startRun ?? t.role === "user") {
				let e = this._toolInvocations?.abort({ discardPending: !0 });
				e && e !== tu && await e;
			}
			if (!i.aborted) {
				if (n || this._pendingDeleteWindows.clear(), this._settleCancelResyncs(), n) {
					if (!this._store.onEdit) throw Error("Runtime does not support editing messages.");
					let e = this._openDeleteWindow(t.parentId);
					try {
						await this._store.onEdit(t);
					} catch (t) {
						throw this._pendingDeleteWindows.delete(e), t;
					}
				} else await this._store.onNew(t);
			}
		}
	}
	_commitVoiceMessage(e) {
		let t = Dl(this);
		if (t.aborted) {
			this._dropVoiceMessage(e.id, !1);
			return;
		}
		let n = this._getVoiceCommitBarrier();
		if (!n) {
			this._store.onVoiceTranscript?.(e);
			return;
		}
		let r = this.repository;
		return n.then(() => {
			t.aborted || this.repository !== r ? this._dropVoiceMessage(e.id, !0) : this._store.onVoiceTranscript?.(e);
		});
	}
	async deleteMessage(e) {
		if (this._store.onDelete) {
			let t = this.repository.getMessages().find((t) => t.id === e), n = Symbol(), r = this._pendingDeleteEvictions.get(e);
			if (t) {
				let i = !1;
				for (let t of this._pendingDeleteWindows) if (!t.prefix.has(e)) {
					i = !0;
					break;
				}
				(!r || e.startsWith("__external_store_fallback_") && r.message !== t) && (r = {
					calls: /* @__PURE__ */ new Set(),
					reloaded: i,
					message: t
				}), i && (r.reloaded = !0), r.calls.add(n), this._pendingDeleteEvictions.set(e, r);
			}
			let i = !1;
			try {
				await this._store.onDelete(e), i = !0;
			} finally {
				r && this._pendingDeleteEvictions.get(e) === r && r.calls.delete(n) && (r.reloaded && i ? (r.reloaded = !1, this._storeMessages.some((t) => t.id === e) || (this._pendingDeleteEvictions.delete(e), this._evictDeletedMessage(e, r.message))) : r.reloaded && r.calls.size === 0 && this._pendingDeleteEvictions.delete(e));
			}
			return;
		}
		if (!this._store.setMessages) throw Error("Runtime does not support deleting messages.");
		this._getEffectiveIsRunning(this._store) && await this._toolInvocations?.abort();
		let t = this.repository.getMessages();
		if (t.findIndex((t) => t.id === e) === -1) throw Error("Message not found.");
		this._pendingDeleteEvictions.clear(), this.updateMessages(t.filter((t) => t.id !== e)), this._evictDeletedMessage(e);
	}
	_evictDeletedMessage(e, t, n = !0) {
		if (!e.startsWith("__external_store_fallback_") || t) {
			try {
				let n = this.repository.getMessage(e).message;
				if (e.startsWith("__external_store_fallback_") && n !== t) return;
			} catch {
				return;
			}
			this.repository.deleteMessage(e), n && this._publishRepositoryMessages();
		}
	}
	_publishRepositoryMessages() {
		this._syncRepositoryMessages(), this._notifySubscribers();
	}
	_syncRepositoryMessages() {
		let e = this.repository.getMessages();
		Bs(this._messages, e) || (this._messages = e);
	}
	getQueueItems() {
		return this._store?.queue?.items ?? $c;
	}
	getSteerQueueItems() {
		return this._store?.queue?.steerItems ?? $c;
	}
	moveQueueItem(e, t) {
		this._store?.queue?.move(e, t);
	}
	removeQueueItem(e) {
		this._store?.queue?.remove(e);
	}
	_restoreMovedLeafForRun(e) {
		let t = this._movedLeaf;
		t?.id === e && t.resyncLease.isCurrent() && !t.generation.aborted && this._storeMessages.some((e) => e.id === t.id) && (this._cancelRunResyncLeases.invalidate(), this._movedLeaf = void 0, this.composer.retractDraft(t.draft), this._updateStoreSnapshot(this._store, !1, !0));
	}
	async startRun(e) {
		if (!this._store.onReload) throw Error("Runtime does not support reloading messages.");
		if (this.voice) throw Error("Cannot start a run while a voice session is connected");
		if (this._isVoiceMessage(e.sourceId)) throw Error("Voice transcript messages cannot be reloaded");
		this._restoreMovedLeafForRun(e.parentId), this._runStartLeases.begin(), this._cancelledToolTurn?.parentId === e.parentId && (this._cancelledToolTurn.parentOpen = !1);
		let t = this._openDeleteWindow(e.parentId), n = this._runCancellationLeases.current();
		try {
			if (await this._toolInvocations?.abort({ discardPending: !0 }), !n.isCurrent()) {
				this._pendingDeleteWindows.delete(t);
				return;
			}
			await this._store.onReload(e.parentId, e);
		} catch (e) {
			throw this._pendingDeleteWindows.delete(t), e;
		}
	}
	async resumeRun(e) {
		if (!this._store.onResume) throw Error("Runtime does not support resuming runs.");
		if (this.voice) throw Error("Cannot start a run while a voice session is connected");
		if (this._isVoiceMessage(e.sourceId)) throw Error("Voice transcript messages cannot be reloaded");
		let t = this._store;
		if (this._pendingResume) return this._pendingResume;
		let n = async () => {
			this._pendingDeleteWindows.clear(), this._restoreMovedLeafForRun(e.parentId), this._runStartLeases.begin(), this._cancelledToolTurn = null, await t.onResume(e);
		};
		if (t.canResume !== !0) return n();
		let r, i = new Promise((e, t) => {
			r = () => {
				try {
					e(n());
				} catch (e) {
					t(e);
				}
			};
		}).finally(() => {
			this._clearPendingResume(i);
		});
		return this._pendingResume = i, this._notifySubscribers(), r(), i;
	}
	exportExternalState() {
		if (!this._store.onExportExternalState) throw Error("Runtime does not support exporting external states.");
		return this._store.onExportExternalState();
	}
	importExternalState(e) {
		if (!this._store.onLoadExternalState) throw Error("Runtime does not support importing external states.");
		this._pendingDeleteWindows.clear(), this._cancelRunResyncLeases.invalidate(), this._cancelledToolTurn = null, this._cancelledRunIds.clear();
		let t = this._pendingResume;
		this._runTrackerUpdate(() => this._toolInvocations?.reset()), this._store.onLoadExternalState(e), this._clearPendingResume(t);
	}
	unstable_notifySessionReset() {
		this._cancelRunResyncLeases.invalidate(), this._cancelledToolTurn = null, this._cancelledRunIds.clear(), this._clearPendingResume(this._pendingResume), this._runTrackerUpdate(() => this._toolInvocations?.reset()), this._store.queue?.__internal_notifyCancelled?.();
	}
	cancelRun() {
		if (!this._store.onCancel) throw Error("Runtime does not support cancelling runs.");
		this._pendingDeleteWindows.clear();
		let e = this._getEffectiveIsRunning(this._store);
		this._runCancellationLeases.invalidate();
		let t = Dl(this), n = this._cancelRunResyncLeases.current();
		if (this._store.activeRunId !== void 0 && this._cancelledRunIds.add(this._store.activeRunId), e) {
			let e = this._storeMessages.filter((e) => !e.metadata.isOptimistic), t = e.at(-1);
			this._cancelledToolTurn = {
				messageIds: new Set(t?.role === "assistant" ? [t.id] : []),
				parentId: t?.role === "assistant" ? e.at(-2)?.id ?? null : t?.id ?? null,
				parentOpen: !0,
				lease: this._runStartLeases.current()
			};
		}
		this._toolInvocations?.abort({ discardPending: !0 }), this._store.queue?.__internal_notifyCancelled?.(), pu("onCancel", this._store.onCancel()), this.dropEmptyOptimisticHead();
		let r = this.repository.getMessages(), i = r[r.length - 1], a = i?.id ?? null, o = this._runStartLeases.current(), s = e && this._store.setMessages !== void 0 && i?.role === "user" && i.id === r.at(-1)?.id && i.content.every((e) => e.type === "text") ? i : void 0, c;
		if (s) {
			let e = {
				text: g(s),
				attachments: s.attachments,
				quote: s.metadata.custom.quote
			};
			this.composer.restoreDraft(e) && (this.repository.deleteMessage(s.id), c = {
				id: s.id,
				draft: e,
				resyncLease: n,
				generation: t
			}, this._movedLeaf = c);
		}
		this._publishRepositoryMessages();
		let l = () => {
			if (t.aborted || !n.isCurrent()) return;
			if ((!this._getEffectiveIsRunning(this._store) || o.isCurrent() && (this.repository.getMessages().at(-2)?.id ?? null) === a) && this.dropEmptyOptimisticHead(), c) {
				let e = this.repository.getMessages();
				this._movedLeaf === c && e.at(-1)?.id === c.id && this.composer.text === c.draft.text && this.repository.deleteMessage(c.id);
			}
			this._publishRepositoryMessages();
			let e = this._messages.filter((e) => e.id !== this._optimistic?.message.id);
			Bs(e, this._storeMessages) || this.updateMessages(e);
		};
		this._pendingCancelResyncs.add(l), setTimeout(() => {
			this._pendingCancelResyncs.delete(l), l();
		}, 0);
	}
	_settleCancelResyncs() {
		for (let e of this._pendingCancelResyncs) e();
	}
	dropEmptyOptimisticHead() {
		let e = this.repository.getMessages().at(-1);
		e && e.metadata.isOptimistic && e.content.length === 0 && this.repository.deleteMessage(e.id);
	}
	addToolResult(e) {
		if (!this._store.onAddToolResult) throw Error("Runtime does not support tool results.");
		pu("onAddToolResult", this._store.onAddToolResult(e));
	}
	resumeToolCall(e) {
		if (!(this._toolInvocations?.resume(e.toolCallId, e.payload) ?? !1)) {
			if (this._store.onResumeToolCall) this._store.onResumeToolCall(e);
			else throw Error(`Tool call ${e.toolCallId} is not waiting for resume.`);
		}
	}
	respondToToolApproval(e) {
		if (!this._store.onRespondToToolApproval) throw Error("Runtime does not support tool approvals.");
		let t = this.messages.findLast((t) => t.role === "assistant" && t.content.some((t) => t.type === "tool-call" && t.approval?.id === e.approvalId)), n = t?.content.find((t) => t.type === "tool-call" && t.approval?.id === e.approvalId);
		try {
			return Promise.resolve(this._store.onRespondToToolApproval(e)).then(() => {
				t && n?.type === "tool-call" && this._notifyToolApprovalAnswered(t.id, n.toolCallId, n.toolName, e.approved);
			});
		} catch (e) {
			return Promise.reject(e);
		}
	}
	async unstable_recordToolInteraction(e) {
		if (!this._store.unstable_onRecordToolInteraction) throw Error("Runtime does not support recording tool interactions.");
		await this._store.unstable_onRecordToolInteraction(e);
	}
	reset(e) {
		let t = this._pendingResume;
		this._pendingDeleteWindows.clear(), this._cancelRunResyncLeases.invalidate(), this._cancelledToolTurn = null, this._cancelledRunIds.clear(), this._submittedFeedback.clear(), this._importedMessageIds = void 0;
		let n = new As();
		n.import(Es.fromArray(e ?? [])), this.updateMessages(n.getMessages()), this._clearPendingResume(t);
	}
	import(e) {
		if (!this._store.onImport) throw Error("Runtime does not support importing messages.");
		js(e);
		let t = this._pendingResume;
		this._pendingDeleteWindows.clear(), this._cancelRunResyncLeases.invalidate(), this._cancelledToolTurn = null, this._cancelledRunIds.clear(), this._submittedFeedback.clear(), super.import(e), this._clearPendingResume(t);
		let n = this.repository.getMessages();
		this._importedMessageIds = n.map((e) => e.id), this._store.onImport(n);
	}
	updateMessages = (e) => {
		this._storeMessages = e, this._store.convertMessage === void 0 ? this._store.setMessages?.(e) : this._store.setMessages?.(e.flatMap(is));
	};
}, gu = (e) => e.adapters?.threadList ?? {}, _u = class extends Qs {
	threads;
	_adapter;
	constructor(e) {
		super(), this._adapter = e, this.threads = new $l(gu(e), () => new hu(this._contextProvider, this._adapter));
	}
	setAdapter(e) {
		this._adapter = e, this.threads.__internal_setAdapter(gu(e)), this.threads.getMainThreadRuntimeCore().__internal_setAdapter(e);
	}
}, vu = (e, t, n) => (e.toolUIs[t.toolName]?.[0]?.render ?? null) || n || (Hs(t.mcp?.app?.resourceUri) && e.mcpApp ? e.mcpApp.render : null), yu = G(() => {
	let e = K(4), [t, n] = V(bu), r;
	e[0] === Symbol.for("react.memo_cache_sentinel") ? (r = (e, t) => (n((n) => {
		let r = _(n.renderers);
		return r[e] = [...r[e] ?? [], t], {
			...n,
			renderers: r
		};
	}), () => {
		n((n) => {
			let r = _(n.renderers), i = r[e]?.filter((e) => e !== t) ?? [];
			return i.length > 0 ? r[e] = i : delete r[e], {
				...n,
				renderers: r
			};
		});
	}), e[0] = r) : r = e[0];
	let i = r, a;
	e[1] === Symbol.for("react.memo_cache_sentinel") ? (a = (e) => (n((t) => ({
		...t,
		fallbacks: [...t.fallbacks, e]
	})), () => {
		n((t) => ({
			...t,
			fallbacks: t.fallbacks.filter((t) => t !== e)
		}));
	}), e[1] = a) : a = e[1];
	let o = a, s;
	return e[2] === t ? s = e[3] : (s = {
		getState: () => t,
		setDataUI: i,
		setFallbackDataUI: o
	}, e[2] = t, e[3] = s), s;
});
function bu() {
	return {
		renderers: _(),
		fallbacks: []
	};
}
// node_modules/@assistant-ui/store/dist/utils/useIsomorphicLayoutEffect.js
var xu = () => () => {}, Su = () => bt(xu, wu, Tu), Cu = (e, t) => {
	(Su() ? W : vt)(e, t);
};
function wu() {
	return !1;
}
function Tu() {
	return typeof document > "u";
}
// node_modules/@assistant-ui/store/dist/utils/useReplaySafeEffect.js
var Eu = (e, t) => e.length === t.length && e.every((e, n) => Object.is(e, t[n])), Du = (e, t) => {
	let [n] = V(() => ({ pending: void 0 }));
	W(() => {
		let r = n.pending;
		n.pending = void 0;
		let i;
		return r !== void 0 && Eu(r.deps, t) ? i = r : (r?.cleanup?.(), i = {
			deps: t,
			cleanup: e()
		}), () => {
			n.pending = i, queueMicrotask(() => {
				n.pending === i && (n.pending = void 0, i.cleanup?.());
			});
		};
	}, t);
}, Ou = [], ku = {
	modelName: void 0,
	toolNames: Ou
}, Au = (e, t) => e === t || gi(e, t), ju = (e, t) => {
	let n = e.getModelContext(), r = n.config?.modelName, i = n.tools ? Object.keys(n.tools).sort() : Ou, a = i.length ? i : Ou;
	return r === t.modelName && Au(a, t.toolNames) ? t : {
		modelName: r,
		toolNames: a
	};
}, Mu = G((e = {}) => {
	let t = H(e);
	St(() => {
		t.current = e;
	});
	let n = U(() => new za(() => t.current), []), { maxSystemLength: r, mergeSystem: i } = e, a = H({
		maxSystemLength: r,
		mergeSystem: i
	});
	W(() => {
		let e = a.current;
		(e.maxSystemLength !== r || e.mergeSystem !== i) && (a.current = {
			maxSystemLength: r,
			mergeSystem: i
		}, n.notifySubscribers());
	}, [
		n,
		r,
		i
	]);
	let [o, s] = V(() => ju(n, ku));
	return W(() => (s((e) => ju(n, e)), n.subscribe(() => {
		s((e) => ju(n, e));
	})), [n]), {
		getState: () => ju(n, o),
		getModelContext: () => n.getModelContext(),
		subscribe: (e) => n.subscribe(e),
		register: (e) => n.registerModelContextProvider(e)
	};
}), Nu = (e, t) => {
	if (t.status?.type !== "running" && t.status?.type !== "requires-action") {
		let n = e.complete;
		return typeof n == "function" ? n({
			args: t.args,
			result: t.result
		}) : n ?? null;
	}
	let n = e.running;
	return typeof n == "function" ? n({ args: t.args }) : n ?? null;
}, Pu = (e) => e.display === void 0 ? e.type === "human" : e.display === "standalone", Fu = (e) => function(t) {
	return Nu(e, t);
}, Iu = (e) => {
	let t = K(16), { toolkit: n, mcpApp: r } = e, i;
	t[0] === r ? i = t[1] : (i = r ? [er("mcpApp", r)] : [], t[0] = r, t[1] = i);
	let a = sr(i)[0], [o, s] = V(Ru), c;
	t[2] !== a || t[3] !== o ? (c = {
		toolUIs: o,
		mcpApp: a
	}, t[2] = a, t[3] = o, t[4] = c) : c = t[4];
	let l = c, u = Lr(), d;
	t[5] === Symbol.for("react.memo_cache_sentinel") ? (d = (e, t, n) => {
		let r = {
			render: t,
			renderText: n?.renderText,
			standalone: n?.standalone ?? !1
		};
		return s((t) => {
			let n = _(t);
			return n[e] = [...n[e] ?? [], r], n;
		}), () => {
			s((t) => {
				let n = t[e]?.filter((e) => e !== r) ?? [], i = _(t);
				return n.length > 0 ? (i[e] = n, i) : (delete i[e], i);
			});
		};
	}, t[5] = d) : d = t[5];
	let f = d, p, m;
	t[6] === n ? (p = t[7], m = t[8]) : (p = () => {
		if (!n) return;
		let e = [];
		for (let [t, r] of Object.entries(n)) {
			let n = "render" in r ? r.render : void 0, i = "renderText" in r ? r.renderText : void 0, a = n ?? (i ? Fu(i) : void 0);
			a && e.push(f(t, a, {
				standalone: Pu(r),
				renderText: i
			}));
		}
		return () => wa(e);
	}, m = [n, f], t[6] = n, t[7] = p, t[8] = m), W(p, m);
	let h;
	t[9] !== u || t[10] !== n ? (h = () => {
		if (!n) return;
		let e = Object.entries(n).reduce(zu, _());
		return u.current.modelContext().register({ getModelContext: () => ({ tools: e }) });
	}, t[9] = u, t[10] = n, t[11] = h) : h = t[11];
	let g;
	t[12] === n ? g = t[13] : (g = [n], t[12] = n, t[13] = g), Hr("modelContext", h, g);
	let v;
	return t[14] === l ? v = t[15] : (v = {
		getState: () => l,
		setToolUI: f
	}, t[14] = l, t[15] = v), v;
}, Lu = G(Iu);
Cr(Iu, (e, t) => {
	!e.modelContext && t.modelContext.source === null && (e.modelContext = Mu());
});
function Ru() {
	return _();
}
function zu(e, t) {
	let [n, r] = t;
	if (r.type === "mcp") return e;
	let { display: i, render: a, renderText: o, ...s } = r;
	return e[n] = s, e;
}
// node_modules/@assistant-ui/core/dist/store/runtime-clients/useSubscribable.js
var Bu = (e, t) => (ti(t?.live ? e.subscribe : void 0), bt(e.subscribe, e.getState, e.getServerSnapshot)), Vu = Symbol.for("assistant-ui.silent-runtime-action"), Hu = (e) => typeof e == "object" && !!e && Vu in e, Uu = (e, t) => {
	let n = t();
	return n.catch((t) => {
		Hu(t) || console.error(`[assistant-ui] ${e} failed:`, t);
	}), n;
}, Wu = G((e) => {
	let t = K(9), { runtime: n } = e, r = Bu(n), i;
	t[0] === r ? i = t[1] : (i = () => r, t[0] = r, t[1] = i);
	let a, o;
	t[2] === n ? (a = t[3], o = t[4]) : (a = () => Uu("attachment remove", n.remove), o = () => n, t[2] = n, t[3] = a, t[4] = o);
	let s;
	return t[5] !== i || t[6] !== a || t[7] !== o ? (s = {
		getState: i,
		remove: a,
		__internal_getRuntime: o
	}, t[5] = i, t[6] = a, t[7] = o, t[8] = s) : s = t[8], s;
}), Gu = G(({ item: e, onMove: t, onRemove: n }) => ({
	getState: () => e,
	steer: () => t({
		lane: "steer",
		insertAfter: null
	}),
	move: t,
	remove: n
})), Ku = G((e) => {
	let t = K(5), { runtime: n, index: r } = e, i;
	t[0] !== r || t[1] !== n ? (i = n.getAttachmentByIndex(r), t[0] = r, t[1] = n, t[2] = i) : i = t[2];
	let a = i, o;
	return t[3] === a ? o = t[4] : (o = Wu({ runtime: a }), t[3] = a, t[4] = o), nr(o);
}), qu = (e, t, n) => ({
	text: e.text,
	role: e.role,
	attachments: t,
	runConfig: e.runConfig,
	isEditing: e.isEditing,
	canCancel: e.canCancel,
	canSend: e.canSend,
	attachmentAccept: e.attachmentAccept,
	isEmpty: e.isEmpty,
	type: e.type ?? "thread",
	dictation: e.dictation,
	lastDictationEnd: e.lastDictationEnd,
	quote: e.quote,
	queue: n,
	submission: e.submission,
	inTransit: e.inTransit
}), Ju = (e, t, n) => {
	let r, i;
	return () => {
		let a = e.getState();
		return a === t ? n : (a !== r && (r = a, i = qu(a, n.attachments, n.queue)), i);
	};
}, Yu = G((e) => {
	let t = K(56), { threadIdRef: n, messageIdRef: r, runtime: i, isSuggestion: a } = e, o;
	t[0] === Symbol.for("react.memo_cache_sentinel") ? (o = { live: !0 }, t[0] = o) : o = t[0];
	let s = Bu(i, o), c = Ur(), l = H(!1), u, d;
	t[1] !== c || t[2] !== r || t[3] !== i || t[4] !== n ? (u = () => {
		let e = [], t = i.unstable_on("send", (e) => {
			let t = l.current;
			l.current = !1, c("composer.send", {
				threadId: n.current,
				...r && { messageId: r.current },
				chars: e.chars,
				attachments: e.attachments,
				...t ? { suggestion: !0 } : void 0
			});
		});
		e.push(t);
		let a = i.unstable_on("attachmentAdd", (e) => {
			c("composer.attachmentAdd", {
				threadId: n.current,
				...r && { messageId: r.current },
				...e.contentType ? { contentType: e.contentType } : void 0
			});
		});
		return e.push(a), e.push(i.unstable_on("attachmentAddError", (e) => {
			c("composer.attachmentAddError", {
				threadId: n.current,
				...r && { messageId: r.current },
				...e.attachmentId && { attachmentId: e.attachmentId },
				reason: e.reason,
				message: e.message,
				...e.contentType ? { contentType: e.contentType } : void 0
			});
		})), e.push(i.unstable_on("textChange", (e) => {
			c("composer.textChange", {
				threadId: n.current,
				...r && { messageId: r.current },
				text: e.text,
				origin: e.origin
			});
		})), () => wa(e);
	}, d = [
		i,
		c,
		n,
		r
	], t[1] = c, t[2] = r, t[3] = i, t[4] = n, t[5] = u, t[6] = d) : (u = t[5], d = t[6]), W(u, d);
	let f;
	if (t[7] !== i || t[8] !== s.attachments) {
		let e;
		t[10] === i ? e = t[11] : (e = (e, t) => er(e.id, Ku({
			runtime: i,
			index: t
		}), [i, t]), t[10] = i, t[11] = e), f = s.attachments.map(e), t[7] = i, t[8] = s.attachments, t[9] = f;
	} else f = t[9];
	let p = na(f), m = s.queue, h;
	if (t[12] !== m || t[13] !== i) {
		let e;
		t[15] === i ? e = t[16] : (e = (e) => er(e.id, Gu({
			item: e,
			onMove: (t) => i.moveQueueItem(e.id, t),
			onRemove: () => i.removeQueueItem(e.id)
		})), t[15] = i, t[16] = e), h = m.map(e), t[12] = m, t[13] = i, t[14] = h;
	} else h = t[14];
	let g = na(h), _;
	t[17] !== p.state || t[18] !== m || t[19] !== s ? (_ = qu(s, p.state, m), t[17] = p.state, t[18] = m, t[19] = s, t[20] = _) : _ = t[20];
	let v = _, y;
	t[21] !== i || t[22] !== s || t[23] !== v ? (y = Ju(i, s, v), t[21] = i, t[22] = s, t[23] = v, t[24] = y) : y = t[24];
	let b = y, x;
	t[25] !== a || t[26] !== i ? (x = (e) => {
		let t = i.getState();
		l.current = t.canSend && (a?.(t.text) ?? !1), i.send(e);
	}, t[25] = a, t[26] = i, t[27] = x) : x = t[27];
	let S;
	t[28] !== c || t[29] !== r || t[30] !== i || t[31] !== n ? (S = () => {
		!r && i.getState().canCancel && c("composer.cancel", { threadId: n.current }), i.cancel();
	}, t[28] = c, t[29] = r, t[30] = i, t[31] = n, t[32] = S) : S = t[32];
	let C = i.beginEdit ?? Xu, w;
	t[33] === p ? w = t[34] : (w = (e) => "id" in e ? p.get({ key: e.id }) : p.get(e), t[33] = p, t[34] = w);
	let T;
	t[35] === g ? T = t[36] : (T = (e) => "id" in e ? g.get({ key: e.id }) : g.get(e), t[35] = g, t[36] = T);
	let E;
	t[37] === i ? E = t[38] : (E = () => i, t[37] = i, t[38] = E);
	let D;
	return t[39] !== b || t[40] !== i.addAttachment || t[41] !== i.clearAttachments || t[42] !== i.reset || t[43] !== i.setQuote || t[44] !== i.setRole || t[45] !== i.setRunConfig || t[46] !== i.setText || t[47] !== i.startDictation || t[48] !== i.stopDictation || t[49] !== C || t[50] !== w || t[51] !== T || t[52] !== E || t[53] !== x || t[54] !== S ? (D = {
		getState: b,
		setText: i.setText,
		setRole: i.setRole,
		setRunConfig: i.setRunConfig,
		addAttachment: i.addAttachment,
		reset: i.reset,
		clearAttachments: i.clearAttachments,
		send: x,
		cancel: S,
		beginEdit: C,
		startDictation: i.startDictation,
		stopDictation: i.stopDictation,
		setQuote: i.setQuote,
		attachment: w,
		queueItem: T,
		__internal_getRuntime: E
	}, t[39] = b, t[40] = i.addAttachment, t[41] = i.clearAttachments, t[42] = i.reset, t[43] = i.setQuote, t[44] = i.setRole, t[45] = i.setRunConfig, t[46] = i.setText, t[47] = i.startDictation, t[48] = i.stopDictation, t[49] = C, t[50] = w, t[51] = T, t[52] = E, t[53] = x, t[54] = S, t[55] = D) : D = t[55], D;
});
function Xu() {
	throw Error("beginEdit is not supported in this runtime");
}
// node_modules/@assistant-ui/core/dist/store/runtime-clients/liveRef.js
var Zu = (e) => ({ get current() {
	return e();
} }), Qu = G((e) => {
	let t = K(17), { runtime: n } = e, r = Bu(n), i;
	t[0] === r ? i = t[1] : (i = () => r, t[0] = r, t[1] = i);
	let a, o, s;
	t[2] === n ? (a = t[3], o = t[4], s = t[5]) : (a = (e) => n.addToolResult(e), o = (e) => n.resumeToolCall(e), s = (e) => n.respondToToolApproval(e), t[2] = n, t[3] = a, t[4] = o, t[5] = s);
	let c;
	t[6] === n.unstable_recordInteraction ? c = t[7] : (c = n.unstable_recordInteraction && { unstable_recordInteraction: (e) => n.unstable_recordInteraction(e) }, t[6] = n.unstable_recordInteraction, t[7] = c);
	let l;
	t[8] === n ? l = t[9] : (l = () => n, t[8] = n, t[9] = l);
	let u;
	return t[10] !== i || t[11] !== a || t[12] !== o || t[13] !== s || t[14] !== c || t[15] !== l ? (u = {
		getState: i,
		addToolResult: a,
		resumeToolCall: o,
		respondToToolApproval: s,
		...c,
		__internal_getRuntime: l
	}, t[10] = i, t[11] = a, t[12] = o, t[13] = s, t[14] = c, t[15] = l, t[16] = u) : u = t[16], u;
}), $u = {
	run_stale: "stale",
	run_in_progress: "in-progress"
}, ed = (e) => e.content.every((e) => (e.type === "text" || e.type === "reasoning") && e.text.trim() === ""), td = (e) => {
	if (e.role !== "assistant") return;
	let t = e.status;
	if (t?.type !== "incomplete" || t.reason !== "error") return;
	let n = t.error;
	if (typeof n != "object" || !n || Array.isArray(n)) return;
	let r = n.code, i = typeof r == "string" ? $u[r] : void 0;
	return i === "stale" && !ed(e) ? void 0 : i;
}, nd = G((e) => {
	let t = K(5), { runtime: n, index: r } = e, i;
	t[0] !== r || t[1] !== n ? (i = n.getAttachmentByIndex(r), t[0] = r, t[1] = n, t[2] = i) : i = t[2];
	let a = i, o;
	return t[3] === a ? o = t[4] : (o = Wu({ runtime: a }), t[3] = a, t[4] = o), nr(o);
}), rd = G((e) => {
	let t = K(5), { runtime: n, index: r } = e, i;
	t[0] !== r || t[1] !== n ? (i = n.getMessagePartByIndex(r), t[0] = r, t[1] = n, t[2] = i) : i = t[2];
	let a = i, o;
	return t[3] === a ? o = t[4] : (o = Qu({ runtime: a }), t[3] = a, t[4] = o), nr(o);
}), id = G((e) => {
	let t = K(81), { runtime: n, threadIdRef: r, threadId: i, isLast: a } = e, o = Bu(n), s = Ur(), [c, l] = V(!1), [u, d] = V(!1), f;
	t[0] === n ? f = t[1] : (f = Zu(() => n.getState().id), t[0] = n, t[1] = f);
	let p = f, m = H(o.status), h;
	t[2] !== s || t[3] !== n || t[4] !== i ? (h = (e) => {
		s(e, {
			threadId: i,
			messageId: n.getState().id
		});
	}, t[2] = s, t[3] = n, t[4] = i, t[5] = h) : h = t[5];
	let g = h, _, v;
	t[6] !== s || t[7] !== o.id || t[8] !== o.status || t[9] !== i ? (_ = () => {
		let e = o.status, t = m.current;
		m.current = e, e?.type === "incomplete" && e.reason === "error" && (t?.type !== "incomplete" || t.reason !== "error") && s("message.error", {
			threadId: i,
			messageId: o.id,
			reason: "error"
		});
	}, v = [
		o.status,
		o.id,
		s,
		i
	], t[6] = s, t[7] = o.id, t[8] = o.status, t[9] = i, t[10] = _, t[11] = v) : (_ = t[10], v = t[11]), W(_, v);
	let y;
	t[12] !== p || t[13] !== n.composer || t[14] !== r ? (y = Yu({
		runtime: n.composer,
		threadIdRef: r,
		messageIdRef: p
	}), t[12] = p, t[13] = n.composer, t[14] = r, t[15] = y) : y = t[15];
	let b = oi(y), x;
	if (t[16] !== n || t[17] !== o.content) {
		let e;
		t[19] === n ? e = t[20] : (e = (e, t) => er(e, rd({
			runtime: n,
			index: t
		}), [n, t]), t[19] = n, t[20] = e), x = Ps(o.content).map(e), t[16] = n, t[17] = o.content, t[18] = x;
	} else x = t[18];
	let S = na(x), C;
	t[21] === o.attachments ? C = t[22] : (C = o.attachments ?? [], t[21] = o.attachments, t[22] = C);
	let w;
	if (t[23] !== n || t[24] !== C) {
		let e;
		t[26] === n ? e = t[27] : (e = (e, t) => er(e.id, nd({
			runtime: n,
			index: t
		}), [n, t]), t[26] = n, t[27] = e), w = C.map(e), t[23] = n, t[24] = C, t[25] = w;
	} else w = t[25];
	let T = na(w), E = o, D;
	t[28] === a ? D = t[29] : (D = a === !1 ? { isLast: a } : {}, t[28] = a, t[29] = D);
	let O = o, k;
	t[30] === O ? k = t[31] : (k = td(O), t[30] = O, t[31] = k);
	let A;
	t[32] !== b.state || t[33] !== c || t[34] !== u || t[35] !== S.state || t[36] !== D || t[37] !== k || t[38] !== E ? (A = {
		...E,
		...D,
		runState: k,
		parts: S.state,
		composer: b.state,
		isCopied: c,
		isHovering: u
	}, t[32] = b.state, t[33] = c, t[34] = u, t[35] = S.state, t[36] = D, t[37] = k, t[38] = E, t[39] = A) : A = t[39];
	let j = A, M;
	t[40] === j ? M = t[41] : (M = () => j, t[40] = j, t[41] = M);
	let N;
	t[42] === b.methods ? N = t[43] : (N = () => b.methods, t[42] = b.methods, t[43] = N);
	let P;
	t[44] === n ? P = t[45] : (P = () => n.delete(), t[44] = n, t[45] = P);
	let F, I;
	t[46] !== g || t[47] !== n ? (F = (e) => (g("message.reload"), n.reload(e)), I = () => (g("message.speak"), n.speak()), t[46] = g, t[47] = n, t[48] = F, t[49] = I) : (F = t[48], I = t[49]);
	let ee, L;
	t[50] === n ? (ee = t[51], L = t[52]) : (ee = () => n.stopSpeaking(), L = (e) => n.submitFeedback(e), t[50] = n, t[51] = ee, t[52] = L);
	let te;
	t[53] !== g || t[54] !== n ? (te = (e) => (g("message.branchSwitched"), n.switchToBranch(e)), t[53] = g, t[54] = n, t[55] = te) : te = t[55];
	let ne;
	t[56] === n ? ne = t[57] : (ne = () => n.unstable_getCopyText(), t[56] = n, t[57] = ne);
	let re;
	t[58] !== S || t[59] !== o.content ? (re = (e) => {
		if ("index" in e) return S.get({ index: e.index });
		{
			let t = o.content.findIndex((t) => t.type === "tool-call" && t.toolCallId === e.toolCallId);
			return S.get({ index: t });
		}
	}, t[58] = S, t[59] = o.content, t[60] = re) : re = t[60];
	let ie;
	t[61] === T ? ie = t[62] : (ie = (e) => "id" in e ? T.get({ key: e.id }) : T.get(e), t[61] = T, t[62] = ie);
	let ae;
	t[63] === g ? ae = t[64] : (ae = (e) => {
		e && g("message.copied"), l(e);
	}, t[63] = g, t[64] = ae);
	let R;
	t[65] === n ? R = t[66] : (R = () => n, t[65] = n, t[66] = R);
	let z;
	return t[67] !== M || t[68] !== N || t[69] !== P || t[70] !== F || t[71] !== I || t[72] !== ee || t[73] !== L || t[74] !== te || t[75] !== ne || t[76] !== re || t[77] !== ie || t[78] !== ae || t[79] !== R ? (z = {
		getState: M,
		composer: N,
		delete: P,
		reload: F,
		speak: I,
		stopSpeaking: ee,
		submitFeedback: L,
		switchToBranch: te,
		getCopyText: ne,
		part: re,
		attachment: ie,
		setIsCopied: ae,
		setIsHovering: d,
		__internal_getRuntime: R
	}, t[67] = M, t[68] = N, t[69] = P, t[70] = F, t[71] = I, t[72] = ee, t[73] = L, t[74] = te, t[75] = ne, t[76] = re, t[77] = ie, t[78] = ae, t[79] = R, t[80] = z) : z = t[80], z;
}), ad = G((e) => {
	let t = K(7), { type: n } = e, r;
	t[0] === Symbol.for("react.memo_cache_sentinel") ? (r = [], t[0] = r) : r = t[0];
	let i;
	t[1] === Symbol.for("react.memo_cache_sentinel") ? (i = {}, t[1] = i) : i = t[1];
	let a;
	t[2] === Symbol.for("react.memo_cache_sentinel") ? (a = [], t[2] = a) : a = t[2];
	let o;
	t[3] === n ? o = t[4] : (o = {
		isEditing: !1,
		isEmpty: !0,
		text: "",
		attachmentAccept: "*",
		attachments: r,
		role: "user",
		runConfig: i,
		canCancel: !1,
		canSend: !1,
		type: n,
		dictation: void 0,
		quote: void 0,
		queue: a,
		submission: void 0,
		inTransit: void 0
	}, t[3] = n, t[4] = o);
	let s = o, c;
	return t[5] === s ? c = t[6] : (c = {
		getState: () => s,
		setText: od,
		setRole: sd,
		setRunConfig: cd,
		addAttachment: ld,
		clearAttachments: ud,
		attachment: dd,
		reset: fd,
		send: pd,
		cancel: md,
		startDictation: hd,
		stopDictation: gd,
		beginEdit: _d,
		setQuote: vd,
		queueItem: yd
	}, t[5] = s, t[6] = c), c;
});
function od() {
	throw Error("Not supported");
}
function sd() {
	throw Error("Not supported");
}
function cd() {
	throw Error("Not supported");
}
function ld() {
	throw Error("Not supported");
}
function ud() {
	throw Error("Not supported");
}
function dd() {
	throw Error("Not supported");
}
function fd() {
	throw Error("Not supported");
}
function pd() {
	throw Error("Not supported");
}
function md() {
	throw Error("Not supported");
}
function hd() {
	throw Error("Not supported");
}
function gd() {
	throw Error("Not supported");
}
function _d() {
	throw Error("Not supported");
}
function vd() {
	throw Error("Not supported");
}
function yd() {
	throw Error("Not supported");
}
var bd = G((e) => {
	let t = K(8), { part: n, isMessageRunning: r } = e, i;
	t[0] !== r || t[1] !== n ? (i = r ? us(n) ?? ss : ss, t[0] = r, t[1] = n, t[2] = i) : i = t[2];
	let a;
	t[3] !== n || t[4] !== i ? (a = {
		...n,
		status: i
	}, t[3] = n, t[4] = i, t[5] = a) : a = t[5];
	let o = a, s;
	return t[6] === o ? s = t[7] : (s = {
		getState: () => o,
		addToolResult: Cd,
		resumeToolCall: wd,
		respondToToolApproval: Td,
		unstable_recordInteraction: Ed
	}, t[6] = o, t[7] = s), s;
}), xd = G(({ attachment: e }) => ({
	getState: () => e,
	remove: () => {
		throw Error("Not supported");
	}
})), Sd = G((e) => {
	let t = K(41), { message: n, index: r, isLast: i, branchNumber: a, branchCount: o, submission: s } = e, c = i === void 0 || i, l = a === void 0 ? 1 : a, u = o === void 0 ? 1 : o, [d, f] = V(!1), [p, m] = V(!1), h = n.role === "assistant" && n.status.type === "running", _, v;
	if (t[0] !== h || t[1] !== n.content) {
		let e = Ps(n.content);
		_ = na, v = n.content.map((t, n) => er(e[n], bd({
			part: t,
			isMessageRunning: h
		}), [t, h])), t[0] = h, t[1] = n.content, t[2] = _, t[3] = v;
	} else _ = t[2], v = t[3];
	let y = _(v), b;
	t[4] !== n.attachments || t[5] !== s?.attachments ? (b = s?.attachments ?? n.attachments ?? [], t[4] = n.attachments, t[5] = s?.attachments, t[6] = b) : b = t[6];
	let x;
	t[7] === b ? x = t[8] : (x = b.map(Dd), t[7] = b, t[8] = x);
	let S = na(x), C;
	t[9] === Symbol.for("react.memo_cache_sentinel") ? (C = ad({ type: "edit" }), t[9] = C) : C = t[9];
	let w = oi(C), T = w.state, E = y.state, D;
	t[10] === n ? D = t[11] : (D = td(n), t[10] = n, t[11] = D);
	let O;
	t[12] !== u || t[13] !== l || t[14] !== T || t[15] !== r || t[16] !== d || t[17] !== p || t[18] !== c || t[19] !== n || t[20] !== y.state || t[21] !== s || t[22] !== D ? (O = {
		...n,
		parts: E,
		composer: T,
		parentId: null,
		index: r,
		isLast: c,
		branchNumber: l,
		branchCount: u,
		speech: void 0,
		isCopied: d,
		isHovering: p,
		submission: s,
		runState: D
	}, t[12] = u, t[13] = l, t[14] = T, t[15] = r, t[16] = d, t[17] = p, t[18] = c, t[19] = n, t[20] = y.state, t[21] = s, t[22] = D, t[23] = O) : O = t[23];
	let k = O, A;
	t[24] === k ? A = t[25] : (A = () => k, t[24] = k, t[25] = A);
	let j;
	t[26] === w.methods ? j = t[27] : (j = () => w.methods, t[26] = w.methods, t[27] = j);
	let M;
	t[28] !== n.content || t[29] !== y ? (M = (e) => "index" in e ? y.get({ index: e.index }) : y.get({ index: n.content.findIndex((t) => t.type === "tool-call" && t.toolCallId === e.toolCallId) }), t[28] = n.content, t[29] = y, t[30] = M) : M = t[30];
	let N;
	t[31] === S ? N = t[32] : (N = (e) => "id" in e ? S.get({ key: e.id }) : S.get(e), t[31] = S, t[32] = N);
	let P;
	t[33] === n ? P = t[34] : (P = () => g(n), t[33] = n, t[34] = P);
	let F;
	return t[35] !== A || t[36] !== j || t[37] !== M || t[38] !== N || t[39] !== P ? (F = {
		getState: A,
		composer: j,
		part: M,
		attachment: N,
		delete: Od,
		reload: kd,
		speak: Ad,
		stopSpeaking: jd,
		submitFeedback: Md,
		switchToBranch: Nd,
		getCopyText: P,
		setIsCopied: f,
		setIsHovering: m
	}, t[35] = A, t[36] = j, t[37] = M, t[38] = N, t[39] = P, t[40] = F) : F = t[40], F;
});
function Cd() {
	throw Error("Not supported");
}
function wd() {
	throw Error("Not supported");
}
function Td() {
	throw Error("Not supported");
}
async function Ed() {}
function Dd(e) {
	return er(e.id, xd({ attachment: e }), [e]);
}
function Od() {
	throw Error("Not supported in ThreadMessageProvider");
}
function kd() {
	throw Error("Not supported in ThreadMessageProvider");
}
function Ad() {
	throw Error("Not supported in ThreadMessageProvider");
}
function jd() {
	throw Error("Not supported in ThreadMessageProvider");
}
function Md() {
	throw Error("Not supported in ThreadMessageProvider");
}
function Nd() {
	throw Error("Not supported in ThreadMessageProvider");
}
// node_modules/@assistant-ui/core/dist/store/clients/submission-message.js
var Pd = (e) => $o({
	role: e.role,
	content: e.role === "system" || e.text ? [{
		type: "text",
		text: e.text
	}] : [],
	attachments: [],
	metadata: { custom: { ...e.quote ? { quote: e.quote } : {} } }
}, e.id, {
	type: "complete",
	reason: "unknown"
}), Fd = (e) => {
	let t = U(() => ({}), []), n = t.state, r = [];
	e.suggestions.forEach((e) => {
		let t = n?.suggestions[r.length];
		r.push(t && gi(t, e) ? t : e);
	});
	let i = n && gi(r, n.suggestions) ? n : { suggestions: r };
	return t.state = i, i;
}, Id = G((e) => ({ getState: () => e })), Ld = (e) => {
	let t = K(9), n = Fd(e), r;
	t[0] === n.suggestions ? r = t[1] : (r = n.suggestions.map(zd), t[0] = n.suggestions, t[1] = r);
	let i = na(r), a;
	t[2] === n ? a = t[3] : (a = () => n, t[2] = n, t[3] = a);
	let o;
	t[4] === i ? o = t[5] : (o = (e) => {
		let { index: t } = e;
		return i.get({ index: t });
	}, t[4] = i, t[5] = o);
	let s;
	return t[6] !== a || t[7] !== o ? (s = {
		getState: a,
		suggestion: o
	}, t[6] = a, t[7] = o, t[8] = s) : s = t[8], s;
}, Rd = G((e) => {
	let t = K(4), n;
	t[0] === e ? n = t[1] : (n = e.map(Bd), t[0] = e, t[1] = n);
	let r;
	return t[2] === n ? r = t[3] : (r = { suggestions: n }, t[2] = n, t[3] = r), Ld(r);
});
function zd(e, t) {
	return er(t, Id(e), [e]);
}
function Bd(e) {
	return {
		title: e.title ?? e.prompt,
		label: e.label ?? "",
		prompt: e.prompt
	};
}
// node_modules/@assistant-ui/core/dist/store/clients/thread-tasks.js
var Vd = (e) => "reason" in e ? e.reason : void 0, Hd = (e) => "error" in e ? e.error : void 0, Ud = 32, Wd = /* @__PURE__ */ new WeakMap(), Gd = (e) => Wd.get(e) ?? e.id, Kd = (e, t, n) => "status" in e && e.status ? fs(e, t, n) : ss, qd = () => {
	let e = [], t = /* @__PURE__ */ new Map();
	return (n) => {
		let r = [], i = /* @__PURE__ */ new Map(), a = !0, o = (e, n, s, c) => {
			if (!(s > Ud)) for (let [l, u] of e.entries()) for (let [e, d] of u.content.entries()) {
				if (d.type !== "tool-call" || d.messages === void 0) continue;
				let f = d.messages, p = Kd(u, e, d), m = Vd(p), h = Hd(p), g = `${c}${l}.${e}`, _ = t.get(g), v = _?.part === d && _.statusType === p.type && _.statusReason === m && Object.is(_.statusError, h) && _.messages === f && _.task.messageId === u.id && _.task.parentTaskId === n && _.task.depth === s ? _.task : {
					id: d.toolCallId,
					toolName: d.toolName,
					args: d.args,
					result: d.result,
					...d.isError === void 0 ? void 0 : { isError: d.isError },
					status: p,
					timing: d.timing,
					messageId: u.id,
					parentTaskId: n,
					depth: s,
					messages: f
				};
				v !== _?.task && (a = !1, Wd.set(v, g)), r.push(v), i.set(g, {
					task: v,
					part: d,
					statusType: p.type,
					statusReason: m,
					statusError: h,
					messages: f
				}), o(f, v.id, s + 1, `${g}.`);
			}
		};
		o(n, null, 0, "");
		let s = a && r.length === e.length && r.every((t, n) => t === e[n]) ? e : r;
		return e = s, t = i, s;
	};
}, Jd = G(({ task: e }) => ({ getState: () => e })), Yd = G((e) => {
	let t = K(8), { runtime: n, id: r, threadIdRef: i, threadId: a, isLast: o } = e, s;
	t[0] !== r || t[1] !== n ? (s = n.getMessageById(r), t[0] = r, t[1] = n, t[2] = s) : s = t[2];
	let c = s, l;
	return t[3] !== o || t[4] !== c || t[5] !== a || t[6] !== i ? (l = id({
		runtime: c,
		threadIdRef: i,
		threadId: a,
		isLast: o
	}), t[3] = o, t[4] = c, t[5] = a, t[6] = i, t[7] = l) : l = t[7], nr(l);
}), Xd = (e, t) => {
	let n = K(31), r = Ur(), i, a;
	n[0] !== r || n[1] !== e ? (i = () => {
		let t = [];
		for (let n of [
			"runStart",
			"runEnd",
			"initialize",
			"modelContextUpdate"
		]) {
			let i = e.unstable_on(n, () => {
				let t = e.getState()?.threadId || "unknown";
				r(`thread.${n}`, { threadId: t });
			});
			t.push(i);
		}
		return t.push(e.unstable_on("historyWriteError", (t) => {
			let n = e.getState()?.threadId || "unknown";
			r("thread.historyWriteError", {
				threadId: n,
				operation: t.operation,
				messageIds: t.messageIds,
				message: t.message
			});
		}), e.unstable_on("toolApprovalAnswered", (t) => {
			let n = e.getState()?.threadId || "unknown";
			r("thread.toolApprovalAnswered", {
				threadId: n,
				...t
			});
		})), () => wa(t);
	}, a = [e, r], n[0] = r, n[1] = e, n[2] = i, n[3] = a) : (i = n[2], a = n[3]), W(i, a);
	let o;
	n[4] === e ? o = n[5] : (o = Zu(() => e.getState().threadId), n[4] = e, n[5] = o);
	let s = o, c;
	n[6] !== r || n[7] !== e ? (c = (t) => {
		r(t, { threadId: e.getState().threadId });
	}, n[6] = r, n[7] = e, n[8] = c) : c = n[8];
	let l = c, u;
	n[9] === e ? u = n[10] : (u = (t) => e.getState().suggestions.some((e) => e.prompt === t), n[9] = e, n[10] = u);
	let d = u, f;
	n[11] !== r || n[12] !== d || n[13] !== e ? (f = (t) => {
		let n = typeof t == "string" ? { content: [{
			type: "text",
			text: t
		}] } : t;
		if ((n.role ?? "user") === "user") {
			let t = n.content.map(tf).join("");
			r("composer.send", {
				threadId: e.getState().threadId,
				chars: t.length,
				attachments: n.attachments?.length ?? 0,
				...d(t) ? { suggestion: !0 } : void 0
			});
		}
		e.append(t);
	}, n[11] = r, n[12] = d, n[13] = e, n[14] = f) : f = n[14];
	let p;
	n[15] !== l || n[16] !== t || n[17] !== e ? (p = () => {
		t && l("thread.cancelRun"), e.cancelRun();
	}, n[15] = l, n[16] = t, n[17] = e, n[18] = p) : p = n[18];
	let m;
	n[19] === e ? m = n[20] : (m = () => e.loadEarlier(), n[19] = e, n[20] = m);
	let h;
	n[21] !== l || n[22] !== e ? (h = () => {
		e.connectVoice(), l("thread.voiceStarted");
	}, n[21] = l, n[22] = e, n[23] = h) : h = n[23];
	let g;
	return n[24] !== d || n[25] !== f || n[26] !== p || n[27] !== m || n[28] !== h || n[29] !== s ? (g = {
		threadIdRef: s,
		isSuggestion: d,
		append: f,
		cancelRun: p,
		loadEarlier: m,
		connectVoice: h
	}, n[24] = d, n[25] = f, n[26] = p, n[27] = m, n[28] = h, n[29] = s, n[30] = g) : g = n[30], g;
};
function Zd(e) {
	return () => e;
}
var Qd = (e, t) => (n) => {
	if ("id" in n) {
		let r = e.find((e) => e.id === n.id);
		return t.get({ key: r ? Gd(r) : n.id });
	}
	return t.get(n);
}, $d = (e) => (t) => "id" in t ? e.get({ key: t.id }) : e.get(t), ef = G((e) => {
	let t = K(94), { runtime: n } = e, r = Bu(n), { threadIdRef: i, isSuggestion: a, append: o, cancelRun: s, loadEarlier: c, connectVoice: l } = Xd(n, r.isRunning), u;
	t[0] !== a || t[1] !== n.composer || t[2] !== i ? (u = Yu({
		runtime: n.composer,
		threadIdRef: i,
		isSuggestion: a
	}), t[0] = a, t[1] = n.composer, t[2] = i, t[3] = u) : u = t[3];
	let d = oi(u), f;
	t[4] === r.suggestions ? f = t[5] : (f = Rd(r.suggestions), t[4] = r.suggestions, t[5] = f);
	let p = oi(f), m;
	t[6] === Symbol.for("react.memo_cache_sentinel") ? (m = qd(), t[6] = m) : m = t[6];
	let h = m, g;
	t[7] === r.messages ? g = t[8] : (g = h(r.messages), t[7] = r.messages, t[8] = g);
	let _ = g, v;
	t[9] === _ ? v = t[10] : (v = _.map(nf), t[9] = _, t[10] = v);
	let y = na(v), b = d.state.submission, x = d.state.inTransit, S;
	t[11] === x ? S = t[12] : (S = x ?? [], t[11] = x, t[12] = S);
	let C;
	t[13] === b ? C = t[14] : (C = b ? [b] : [], t[13] = b, t[14] = C);
	let w;
	t[15] !== S || t[16] !== C ? (w = [...S, ...C], t[15] = S, t[16] = C, t[17] = w) : w = t[17];
	let T = w, E;
	t[18] === T ? E = t[19] : (E = T.map(Pd), t[18] = T, t[19] = E);
	let D = E, O = r.messages.length - 1, k;
	if (t[20] !== O || t[21] !== T || t[22] !== D || t[23] !== n || t[24] !== r.messages || t[25] !== r.threadId || t[26] !== i) {
		let e;
		t[28] !== O || t[29] !== T.length || t[30] !== n || t[31] !== r.threadId || t[32] !== i ? (e = (e, t) => {
			let a = t === O && T.length > 0 ? !1 : void 0;
			return er(e.id, Yd({
				runtime: n,
				id: e.id,
				threadIdRef: i,
				threadId: r.threadId,
				isLast: a
			}), [
				n,
				e.id,
				i,
				r.threadId,
				a
			]);
		}, t[28] = O, t[29] = T.length, t[30] = n, t[31] = r.threadId, t[32] = i, t[33] = e) : e = t[33];
		let a = r.messages.map(e), o;
		t[34] !== T || t[35] !== D || t[36] !== r.messages.length ? (o = T.map((e, t) => er(e.id, Sd({
			message: D[t],
			submission: e,
			index: r.messages.length + t,
			isLast: t === T.length - 1
		}), [
			D[t],
			e,
			r.messages.length,
			t,
			T.length
		])), t[34] = T, t[35] = D, t[36] = r.messages.length, t[37] = o) : o = t[37], k = [...a, ...o], t[20] = O, t[21] = T, t[22] = D, t[23] = n, t[24] = r.messages, t[25] = r.threadId, t[26] = i, t[27] = k;
	} else k = t[27];
	let A = na(k), j = A.state.length === 0 && !r.isLoading, M = r.canResume ?? !1, N;
	t[38] !== d.state || t[39] !== A.state || t[40] !== r.capabilities || t[41] !== r.extras || t[42] !== r.hasEarlier || t[43] !== r.isDisabled || t[44] !== r.isLoading || t[45] !== r.isLoadingEarlier || t[46] !== r.isRunning || t[47] !== r.isSendDisabled || t[48] !== r.speech || t[49] !== r.state || t[50] !== r.suggestions || t[51] !== r.voice || t[52] !== j || t[53] !== M || t[54] !== _ ? (N = {
		isEmpty: j,
		isDisabled: r.isDisabled,
		isSendDisabled: r.isSendDisabled,
		isLoading: r.isLoading,
		hasEarlier: r.hasEarlier,
		isLoadingEarlier: r.isLoadingEarlier,
		isRunning: r.isRunning,
		canResume: M,
		capabilities: r.capabilities,
		state: r.state,
		suggestions: r.suggestions,
		extras: r.extras,
		speech: r.speech,
		voice: r.voice,
		composer: d.state,
		messages: A.state,
		tasks: _
	}, t[38] = d.state, t[39] = A.state, t[40] = r.capabilities, t[41] = r.extras, t[42] = r.hasEarlier, t[43] = r.isDisabled, t[44] = r.isLoading, t[45] = r.isLoadingEarlier, t[46] = r.isRunning, t[47] = r.isSendDisabled, t[48] = r.speech, t[49] = r.state, t[50] = r.suggestions, t[51] = r.voice, t[52] = j, t[53] = M, t[54] = _, t[55] = N) : N = t[55];
	let P = N, F;
	t[56] === P ? F = t[57] : (F = () => P, t[56] = P, t[57] = F);
	let I;
	t[58] === d.methods ? I = t[59] : (I = Zd(d.methods), t[58] = d.methods, t[59] = I);
	let ee;
	t[60] === p.methods ? ee = t[61] : (ee = Zd(p.methods), t[60] = p.methods, t[61] = ee);
	let L;
	t[62] !== y || t[63] !== _ ? (L = Qd(_, y), t[62] = y, t[63] = _, t[64] = L) : L = t[64];
	let te = n.deleteMessage, ne = n.startRun, re = n.resumeRun, ie = n.importExternalState, ae = n.getModelContext, R = n.export, z = n.import, oe = n.reset, se = n.stopSpeaking, ce = n.disconnectVoice, le = n.getVoiceVolume, ue = n.subscribeVoiceVolume, de = n.muteVoice, fe = n.unmuteVoice, pe;
	t[65] === A ? pe = t[66] : (pe = $d(A), t[65] = A, t[66] = pe);
	let me;
	t[67] === n ? me = t[68] : (me = Zd(n), t[67] = n, t[68] = me);
	let he;
	return t[69] !== o || t[70] !== s || t[71] !== l || t[72] !== c || t[73] !== n.deleteMessage || t[74] !== n.disconnectVoice || t[75] !== n.export || t[76] !== n.getModelContext || t[77] !== n.getVoiceVolume || t[78] !== n.import || t[79] !== n.importExternalState || t[80] !== n.muteVoice || t[81] !== n.reset || t[82] !== n.resumeRun || t[83] !== n.startRun || t[84] !== n.stopSpeaking || t[85] !== n.subscribeVoiceVolume || t[86] !== n.unmuteVoice || t[87] !== F || t[88] !== I || t[89] !== ee || t[90] !== L || t[91] !== pe || t[92] !== me ? (he = {
		getState: F,
		composer: I,
		suggestions: ee,
		task: L,
		append: o,
		deleteMessage: te,
		startRun: ne,
		resumeRun: re,
		importExternalState: ie,
		cancelRun: s,
		loadEarlier: c,
		getModelContext: ae,
		export: R,
		import: z,
		reset: oe,
		stopSpeaking: se,
		connectVoice: l,
		disconnectVoice: ce,
		getVoiceVolume: le,
		subscribeVoiceVolume: ue,
		muteVoice: de,
		unmuteVoice: fe,
		message: pe,
		__internal_getRuntime: me
	}, t[69] = o, t[70] = s, t[71] = l, t[72] = c, t[73] = n.deleteMessage, t[74] = n.disconnectVoice, t[75] = n.export, t[76] = n.getModelContext, t[77] = n.getVoiceVolume, t[78] = n.import, t[79] = n.importExternalState, t[80] = n.muteVoice, t[81] = n.reset, t[82] = n.resumeRun, t[83] = n.startRun, t[84] = n.stopSpeaking, t[85] = n.subscribeVoiceVolume, t[86] = n.unmuteVoice, t[87] = F, t[88] = I, t[89] = ee, t[90] = L, t[91] = pe, t[92] = me, t[93] = he) : he = t[93], he;
});
function tf(e) {
	return e.type === "text" ? e.text : "";
}
function nf(e) {
	return er(Gd(e), Jd({ task: e }), [e]);
}
// node_modules/@assistant-ui/core/dist/store/clients/thread-selection-events.js
var rf = (e) => {
	let t = K(4), n = Ur(), r = H(e), i, a;
	t[0] !== n || t[1] !== e ? (i = () => {
		let t = r.current;
		t !== e && (r.current = e, n("threads.selectionChanged", {
			threadId: e,
			previousThreadId: t
		}));
	}, a = [e, n], t[0] = n, t[1] = e, t[2] = i, t[3] = a) : (i = t[2], a = t[3]), W(i, a);
}, af = (e, t, n) => {
	let r = K(8), i = n === void 0 ? t : n, a = Ur(), o = t && i, s;
	r[0] !== o || r[1] !== e ? (s = {
		isMain: o,
		threadId: e
	}, r[0] = o, r[1] = e, r[2] = s) : s = r[2];
	let c = H(s), l, u;
	r[3] !== a || r[4] !== t || r[5] !== e ? (l = () => {
		let n = c.current;
		(n.isMain !== t || n.threadId !== e) && (c.current = {
			isMain: t,
			threadId: e
		}, a(t ? "threadListItem.switchedTo" : "threadListItem.switchedAway", { threadId: e }));
	}, u = [
		t,
		e,
		a
	], r[3] = a, r[4] = t, r[5] = e, r[6] = l, r[7] = u) : (l = r[6], u = r[7]), W(l, u);
}, of = (e, t) => Uu(`thread list ${e}`, t), sf = G((e) => {
	let t = K(27), { runtime: n, mainThreadIsRunning: r } = e, i = r !== void 0 && r, a = Bu(n), o;
	e: {
		let e = a.isRunning || a.isMain && i;
		if (e === a.isRunning) {
			o = a;
			break e;
		}
		let n;
		t[0] !== e || t[1] !== a ? (n = {
			...a,
			isRunning: e
		}, t[0] = e, t[1] = a, t[2] = n) : n = t[2], o = n;
	}
	let s = o;
	af(a.id, a.isMain);
	let c;
	t[3] === s ? c = t[4] : (c = () => s, t[3] = s, t[4] = c);
	let l, u, d, f, p, m, h;
	t[5] === n ? (l = t[6], u = t[7], d = t[8], f = t[9], p = t[10], m = t[11], h = t[12]) : (u = (e) => of("switch", () => n.switchTo(e)), d = (e) => of("rename", () => n.rename(e)), f = (e) => of("update custom metadata", () => n.updateCustom(e)), p = () => of("archive", () => n.archive()), m = () => of("unarchive", () => n.unarchive()), h = () => of("delete", () => n.delete()), l = (e) => of("generate title", () => n.generateTitle(e)), t[5] = n, t[6] = l, t[7] = u, t[8] = d, t[9] = f, t[10] = p, t[11] = m, t[12] = h);
	let g;
	t[13] === n ? g = t[14] : (g = () => n, t[13] = n, t[14] = g);
	let _;
	return t[15] !== n.detach || t[16] !== n.initialize || t[17] !== l || t[18] !== g || t[19] !== c || t[20] !== u || t[21] !== d || t[22] !== f || t[23] !== p || t[24] !== m || t[25] !== h ? (_ = {
		getState: c,
		switchTo: u,
		rename: d,
		updateCustom: f,
		archive: p,
		unarchive: m,
		delete: h,
		generateTitle: l,
		initialize: n.initialize,
		detach: n.detach,
		__internal_getRuntime: g
	}, t[15] = n.detach, t[16] = n.initialize, t[17] = l, t[18] = g, t[19] = c, t[20] = u, t[21] = d, t[22] = f, t[23] = p, t[24] = m, t[25] = h, t[26] = _) : _ = t[26], _;
}), cf = (e, t) => {
	let [n] = V(() => ({
		committed: void 0,
		unmounted: !1,
		waiters: /* @__PURE__ */ new Set(),
		delayed: /* @__PURE__ */ new WeakMap()
	}));
	return W(() => {
		if (n.committed = { state: e }, !Object.is(e, t())) return;
		let r = [...n.waiters];
		n.waiters.clear();
		for (let e of r) e();
	}), W(() => (n.unmounted = !1, () => {
		n.unmounted = !0, n.committed = void 0;
		let e = [...n.waiters];
		n.waiters.clear();
		for (let t of e) t();
	}), [n]), _t((e) => {
		let r = n.delayed.get(e);
		if (r) return r;
		let i = e.then((e) => new Promise((r) => {
			let i = n.committed;
			if (n.unmounted || i !== void 0 && Object.is(i.state, t())) {
				r(e);
				return;
			}
			let a = () => {
				clearTimeout(o), n.waiters.delete(a), r(e);
			}, o = setTimeout(a, 100);
			n.waiters.add(a);
		}));
		return n.delayed.set(e, i), i;
	}, [n, t]);
}, lf = G((e) => {
	let t = K(6), { runtime: n, id: r, mainThreadIsRunning: i } = e, a;
	t[0] !== r || t[1] !== n ? (a = n.getItemById(r), t[0] = r, t[1] = n, t[2] = a) : a = t[2];
	let o = a, s;
	return t[3] !== i || t[4] !== o ? (s = sf({
		runtime: o,
		mainThreadIsRunning: i
	}), t[3] = i, t[4] = o, t[5] = s) : s = t[5], nr(s);
}), uf = (e, t) => {
	let n = K(23), r = Ur(), i, a;
	n[0] !== r || n[1] !== e ? (i = () => e.unstable_subscribeThreadEvents((t) => {
		let { threadId: n, type: i } = t;
		n !== e.getState().mainThreadId && r(`thread.${i}`, { threadId: n });
	}), a = [e, r], n[0] = r, n[1] = e, n[2] = i, n[3] = a) : (i = n[2], a = n[3]), W(i, a);
	let o, s;
	n[4] === e ? (o = n[5], s = n[6]) : (o = (t, n) => of("switch", () => e.switchToThread(t, n)), s = () => of("create", () => e.switchToNewThread()), n[4] = e, n[5] = o, n[6] = s);
	let c, l;
	n[7] !== t || n[8] !== e ? (c = () => t(e.getLoadThreadsPromise()), l = () => t(e.reload()), n[7] = t, n[8] = e, n[9] = c, n[10] = l) : (c = n[9], l = n[10]);
	let u;
	n[11] === e ? u = n[12] : (u = () => e.reloadMainThread(), n[11] = e, n[12] = u);
	let d;
	n[13] !== t || n[14] !== e ? (d = () => t(e.loadMore()), n[13] = t, n[14] = e, n[15] = d) : d = n[15];
	let f;
	return n[16] !== o || n[17] !== s || n[18] !== c || n[19] !== l || n[20] !== u || n[21] !== d ? (f = {
		switchToThread: o,
		switchToNewThread: s,
		getLoadThreadsPromise: c,
		reload: l,
		reloadMainThread: u,
		loadMore: d
	}, n[16] = o, n[17] = s, n[18] = c, n[19] = l, n[20] = u, n[21] = d, n[22] = f) : f = n[22], f;
};
function df(e) {
	return () => e;
}
var ff = G((e) => {
	let t = K(39), { runtime: n, __internal_assistantRuntime: r } = e, i = Bu(n), a = cf(i, n.getState);
	rf(i.mainThreadId);
	let o = uf(n, a), s;
	t[0] === n.main ? s = t[1] : (s = ef({ runtime: n.main }), t[0] = n.main, t[1] = s);
	let c = oi(s), l;
	t[2] !== c.state || t[3] !== n || t[4] !== i.threadItems ? (l = Object.keys(i.threadItems).map((e) => er(e, lf({
		runtime: n,
		id: e,
		mainThreadIsRunning: c.state.isRunning
	}), [
		n,
		e,
		c.state.isRunning
	])), t[2] = c.state, t[3] = n, t[4] = i.threadItems, t[5] = l) : l = t[5];
	let u = na(l), d = i.newThreadId ?? null, f;
	t[6] !== c.state || t[7] !== i.archivedThreadIds || t[8] !== i.canUnarchive || t[9] !== i.hasMore || t[10] !== i.isLoading || t[11] !== i.isLoadingMore || t[12] !== i.loadError || t[13] !== i.mainThreadId || t[14] !== i.switchError || t[15] !== i.threadIds || t[16] !== d || t[17] !== u.state ? (f = {
		canUnarchive: i.canUnarchive,
		mainThreadId: i.mainThreadId,
		newThreadId: d,
		isLoading: i.isLoading,
		loadError: i.loadError,
		switchError: i.switchError,
		isLoadingMore: i.isLoadingMore,
		hasMore: i.hasMore,
		threadIds: i.threadIds,
		archivedThreadIds: i.archivedThreadIds,
		threadItems: u.state,
		main: c.state
	}, t[6] = c.state, t[7] = i.archivedThreadIds, t[8] = i.canUnarchive, t[9] = i.hasMore, t[10] = i.isLoading, t[11] = i.isLoadingMore, t[12] = i.loadError, t[13] = i.mainThreadId, t[14] = i.switchError, t[15] = i.threadIds, t[16] = d, t[17] = u.state, t[18] = f) : f = t[18];
	let p = f, m;
	t[19] === p ? m = t[20] : (m = () => p, t[19] = p, t[20] = m);
	let h;
	t[21] === c.methods ? h = t[22] : (h = df(c.methods), t[21] = c.methods, t[22] = h);
	let g;
	t[23] !== p || t[24] !== u ? (g = (e) => {
		if (e === "main") return u.get({ key: p.mainThreadId });
		if ("id" in e) return u.get({ key: e.id });
		let { index: t, archived: n } = e, r = n !== void 0 && n ? p.archivedThreadIds[t] : p.threadIds[t];
		return u.get({ key: r });
	}, t[23] = p, t[24] = u, t[25] = g) : g = t[25];
	let _ = o.switchToThread, v = o.switchToNewThread, y = o.getLoadThreadsPromise, b = o.reload, x = o.reloadMainThread, S = o.loadMore, C;
	t[26] === r ? C = t[27] : (C = df(r), t[26] = r, t[27] = C);
	let w;
	return t[28] !== o.getLoadThreadsPromise || t[29] !== o.loadMore || t[30] !== o.reload || t[31] !== o.reloadMainThread || t[32] !== o.switchToNewThread || t[33] !== o.switchToThread || t[34] !== C || t[35] !== m || t[36] !== h || t[37] !== g ? (w = {
		getState: m,
		thread: h,
		item: g,
		switchToThread: _,
		switchToNewThread: v,
		getLoadThreadsPromise: y,
		reload: b,
		reloadMainThread: x,
		loadMore: S,
		__internal_getAssistantRuntime: C
	}, t[28] = o.getLoadThreadsPromise, t[29] = o.loadMore, t[30] = o.reload, t[31] = o.reloadMainThread, t[32] = o.switchToNewThread, t[33] = o.switchToThread, t[34] = C, t[35] = m, t[36] = h, t[37] = g, t[38] = w) : w = t[38], w;
}), pf = (e, t) => {
	e.thread ??= ea({
		source: "threads",
		query: { type: "main" },
		get: (e) => e.threads.thread("main")
	}), e.threadListItem ??= ea({
		source: "threads",
		query: { type: "main" },
		get: (e) => e.threads.item("main")
	}), e.composer ??= ea({
		source: "thread",
		query: {},
		get: (e) => e.threads.thread("main").composer()
	}), !e.modelContext && t.modelContext.source === null && (e.modelContext = Mu()), !e.suggestions && t.suggestions.source === null && (e.suggestions = ea({
		source: "thread",
		query: {},
		get: (e) => e.thread.suggestions()
	}));
}, mf = (e) => {
	let t = K(7), n = Lr(), r;
	t[0] !== n || t[1] !== e ? (r = () => e.registerModelContextProvider(n.current.modelContext()), t[0] = n, t[1] = e, t[2] = r) : r = t[2];
	let i;
	t[3] === e ? i = t[4] : (i = [e], t[3] = e, t[4] = i), Hr("modelContext", r, i);
	let a;
	return t[5] === e ? a = t[6] : (a = ff({
		runtime: e.threads,
		__internal_assistantRuntime: e
	}), t[5] = e, t[6] = a), nr(a);
}, hf = G(mf);
Cr(mf, (e, t) => {
	pf(e, t), !e.tools && t.tools.source === null && (e.tools = Lu({})), !e.dataRenderers && t.dataRenderers.source === null && (e.dataRenderers = yu());
});
// node_modules/@assistant-ui/store/dist/AuiProvider.js
var Y = r(), gf = C({}), _f = ({ effects: e }) => {
	"use no memo";
	return Cu(e), null;
}, vf = qt(function(e, t) {
	"use no memo";
	let { config: n, children: r } = e, i = "extends" in e, a = "value" in e, o = br();
	if (Oi) {
		if (i && a) throw Error("AuiProvider: pass either `extends` or `value`, not both.");
		if (i && e.extends === void 0) throw Error("AuiProvider: `extends` must be a client or null, not undefined.");
		if (i && !n) throw Error("AuiProvider: `extends` requires a `config`.");
		if (a && n) throw Error("AuiProvider: pass either `value` or `config`, not both.");
		if (!a && !n) throw Error("AuiProvider: a `config` is required.");
		if (!i && !a && o !== pr) throw Error("A parent AuiProvider exists — pass extends={aui} to inherit it or extends={null} to isolate.");
	}
	let s = i ? e.extends ?? pr : a ? e.value ?? pr : o, c = Ti(), { client: l, effects: u } = Xi(s, n ?? gf, c);
	return Ct(t, () => l, [l]), /* @__PURE__ */ (0, Y.jsx)(mi.Provider, {
		value: c,
		children: /* @__PURE__ */ (0, Y.jsxs)(hr.Provider, {
			value: l,
			children: [
				/* @__PURE__ */ (0, Y.jsx)(_f, { effects: vr(s) }),
				u && /* @__PURE__ */ (0, Y.jsx)(_f, { effects: u }),
				r
			]
		})
	});
}), yf = (e) => {
	let t = q(), n = H(!1), r = n.current ? null : e(t);
	return J(() => n.current ? e(t) : r), () => (n.current = !0, e(t));
}, bf = Object.freeze({});
function xf(e) {
	let t = K(3), { getItemState: n, children: r } = e, i = yf(n), a;
	return t[0] !== r || t[1] !== i ? (a = r(i), t[0] = r, t[1] = i, t[2] = a) : a = t[2], Sf(a);
}
var Sf = (e) => {
	let t = typeof e == "object" && e && "type" in e ? e : null;
	return U(() => t, [
		t?.type,
		t?.key,
		typeof t?.props == "object" && t.props != null && Object.entries(t.props).length === 0 ? bf : t?.props
	]) ?? e;
}, Cf = (e, t) => {
	let n = K(11), r = q(), i = yt(t), a;
	n[0] === e ? a = n[1] : (a = Tr(e), n[0] = e, n[1] = a);
	let { scope: o, event: s } = a, c;
	n[2] !== r || n[3] !== i || n[4] !== s || n[5] !== o ? (c = () => r.on({
		scope: o,
		event: s
	}, i), n[2] = r, n[3] = i, n[4] = s, n[5] = o, n[6] = c) : c = n[6];
	let l;
	n[7] !== r || n[8] !== s || n[9] !== o ? (l = [
		r,
		o,
		s
	], n[7] = r, n[8] = s, n[9] = o, n[10] = l) : l = n[10], W(c, l);
}, wf = (e) => e._core?.RenderComponent, Tf = ({ runtime: e, aui: t, config: n, children: r }) => {
	"use no memo";
	let i = wf(e), a = C({
		...n,
		threads: hf(e)
	});
	return /* @__PURE__ */ (0, Y.jsxs)(vf, {
		extends: t,
		config: a,
		children: [i && /* @__PURE__ */ (0, Y.jsx)(i, {}), r]
	});
}, Ef = Jt((e) => {
	let t = K(5), { runtime: n, aui: r, config: i, children: a } = e, o = r === void 0 ? null : r, s;
	return t[0] !== o || t[1] !== a || t[2] !== i || t[3] !== n ? (s = /* @__PURE__ */ (0, Y.jsx)(Tf, {
		runtime: n,
		aui: o,
		config: i,
		children: a
	}), t[0] = o, t[1] = a, t[2] = i, t[3] = n, t[4] = s) : s = t[4], s;
}), Df = $t(null), Of = () => tn(Df), kf = (e) => {
	let t = K(6), { index: n, children: r } = e, i = q(), a;
	t[0] === n ? a = t[1] : (a = C({ attachment: ea({
		source: "message",
		query: {
			type: "index",
			index: n
		},
		get: (e) => e.message.attachment({ index: n })
	}) }), t[0] = n, t[1] = a);
	let o = a, s;
	return t[2] !== i || t[3] !== r || t[4] !== o ? (s = /* @__PURE__ */ (0, Y.jsx)(vf, {
		extends: i,
		config: o,
		children: r
	}), t[2] = i, t[3] = r, t[4] = o, t[5] = s) : s = t[5], s;
}, Af = (e) => {
	let t = K(6), { index: n, children: r } = e, i = q(), a;
	t[0] === n ? a = t[1] : (a = C({
		message: ea({
			source: "thread",
			query: {
				type: "index",
				index: n
			},
			get: (e) => e.thread.message({ index: n })
		}),
		composer: ea({
			source: "message",
			query: {},
			get: (e) => e.thread.message({ index: n }).composer()
		})
	}), t[0] = n, t[1] = a);
	let o = a, s;
	return t[2] !== i || t[3] !== r || t[4] !== o ? (s = /* @__PURE__ */ (0, Y.jsx)(vf, {
		extends: i,
		config: o,
		children: r
	}), t[2] = i, t[3] = r, t[4] = o, t[5] = s) : s = t[5], s;
}, jf = (e) => {
	let t = K(6), { index: n, children: r } = e, i = q(), a;
	t[0] === n ? a = t[1] : (a = C({ part: ea({
		source: "message",
		query: {
			type: "index",
			index: n
		},
		get: (e) => e.message.part({ index: n })
	}) }), t[0] = n, t[1] = a);
	let o = a, s;
	return t[2] !== i || t[3] !== r || t[4] !== o ? (s = /* @__PURE__ */ (0, Y.jsx)(vf, {
		extends: i,
		config: o,
		children: r
	}), t[2] = i, t[3] = r, t[4] = o, t[5] = s) : s = t[5], s;
}, Mf = G((e) => {
	let t = K(7), { text: n, isRunning: r } = e, i;
	t[0] === r ? i = t[1] : (i = r ? { type: "running" } : { type: "complete" }, t[0] = r, t[1] = i);
	let a;
	t[2] !== i || t[3] !== n ? (a = {
		type: "text",
		text: n,
		status: i
	}, t[2] = i, t[3] = n, t[4] = a) : a = t[4];
	let o = a, s;
	return t[5] === o ? s = t[6] : (s = {
		getState: () => o,
		addToolResult: Pf,
		resumeToolCall: Ff,
		respondToToolApproval: If,
		unstable_recordInteraction: Lf
	}, t[5] = o, t[6] = s), s;
}), Nf = (e) => {
	let t = K(7), { text: n, isRunning: r, children: i } = e, a = r !== void 0 && r, o = q(), s;
	t[0] !== a || t[1] !== n ? (s = C({ part: Mf({
		text: n,
		isRunning: a
	}) }), t[0] = a, t[1] = n, t[2] = s) : s = t[2];
	let c = s, l;
	return t[3] !== o || t[4] !== i || t[5] !== c ? (l = /* @__PURE__ */ (0, Y.jsx)(vf, {
		extends: o,
		config: c,
		children: i
	}), t[3] = o, t[4] = i, t[5] = c, t[6] = l) : l = t[6], l;
};
function Pf() {
	throw Error("Not supported");
}
function Ff() {
	throw Error("Not supported");
}
function If() {
	throw Error("Not supported");
}
async function Lf() {
	throw Error("Not supported");
}
// node_modules/@assistant-ui/core/dist/utils/getGroupStatus.js
var Rf = (e) => {
	for (let t of e) if (t?.status.type === "running") return cs;
	return e.at(-1)?.status ?? ss;
}, zf = (e, t) => {
	let n = {
		running: 0,
		complete: 0,
		incomplete: 0,
		requiresAction: 0
	}, r = ss, i = !1, a, o, s = !0;
	for (let c of t) {
		let t = e[c]?.timing;
		switch (t && (a = Math.min(a ?? t.startedAt, t.startedAt), t.completedAt === void 0 ? s = !1 : o = Math.max(o ?? t.completedAt, t.completedAt)), r = e[c]?.status ?? ss, r.type) {
			case "running":
				n.running++, i = !0;
				break;
			case "complete":
				n.complete++;
				break;
			case "incomplete":
				n.incomplete++;
				break;
			case "requires-action": n.requiresAction++;
		}
	}
	let c = a === void 0 ? void 0 : !i && s && o !== void 0 ? {
		startedAt: a,
		completedAt: o
	} : { startedAt: a };
	return {
		status: i ? cs : r,
		counts: n,
		...c && { timing: c }
	};
}, Bf = G((e) => {
	let t = K(11), { parts: n, getMessagePart: r } = e, [i, a] = V(!0), o;
	t[0] === n ? o = t[1] : (o = Rf(n), t[0] = n, t[1] = o);
	let s = o, c;
	t[2] !== i || t[3] !== n || t[4] !== s ? (c = {
		parts: n,
		collapsed: i,
		status: s
	}, t[2] = i, t[3] = n, t[4] = s, t[5] = c) : c = t[5];
	let l = c, u;
	t[6] === l ? u = t[7] : (u = () => l, t[6] = l, t[7] = u);
	let d;
	return t[8] !== r || t[9] !== u ? (d = {
		getState: u,
		setCollapsed: a,
		part: r
	}, t[8] = r, t[9] = u, t[10] = d) : d = t[10], d;
}), Vf = $t(null), Hf = (e) => {
	let t = K(13), { startIndex: n, endIndex: r, children: i } = e, a = J(Uf).slice(n, r + 1), o;
	t[0] !== r || t[1] !== n ? (o = (e) => Ps(e.message.parts).slice(n, r + 1), t[0] = r, t[1] = n, t[2] = o) : o = t[2];
	let s = J(Di(o)), c;
	t[3] !== s || t[4] !== n ? (c = {
		partKeys: s,
		startIndex: n
	}, t[3] = s, t[4] = n, t[5] = c) : c = t[5];
	let l = c, u = q(), d = C({ chainOfThought: Bf({
		parts: a,
		getMessagePart: (e) => {
			let { index: t } = e;
			if (t < 0 || t >= a.length) throw Error(`ChainOfThought part index ${t} is out of bounds (0..${a.length - 1})`);
			return u.message.part({ index: n + t });
		}
	}) }), f;
	t[6] !== i || t[7] !== d || t[8] !== u ? (f = /* @__PURE__ */ (0, Y.jsx)(vf, {
		extends: u,
		config: d,
		children: i
	}), t[6] = i, t[7] = d, t[8] = u, t[9] = f) : f = t[9];
	let p;
	return t[10] !== l || t[11] !== f ? (p = /* @__PURE__ */ (0, Y.jsx)(Vf.Provider, {
		value: l,
		children: f
	}), t[10] = l, t[11] = f, t[12] = p) : p = t[12], p;
};
function Uf(e) {
	return e.message.parts;
}
// node_modules/@assistant-ui/core/dist/react/providers/SuggestionByIndexProvider.js
var Wf = (e) => {
	let t = K(6), { index: n, children: r } = e, i = q(), a;
	t[0] === n ? a = t[1] : (a = C({ suggestion: ea({
		source: "suggestions",
		query: { index: n },
		get: (e) => e.suggestions.suggestion({ index: n })
	}) }), t[0] = n, t[1] = a);
	let o = a, s;
	return t[2] !== i || t[3] !== r || t[4] !== o ? (s = /* @__PURE__ */ (0, Y.jsx)(vf, {
		extends: i,
		config: o,
		children: r
	}), t[2] = i, t[3] = r, t[4] = o, t[5] = s) : s = t[5], s;
}, Gf = class {
	thread;
	history;
	lastHistory;
	session = 0;
	copied = /* @__PURE__ */ new Map();
	failedIds = /* @__PURE__ */ new Set();
	interactions = /* @__PURE__ */ new Map();
	overlaid = /* @__PURE__ */ new WeakMap();
	pending = !1;
	inFlight = /* @__PURE__ */ new WeakSet();
	timer;
	waiters = [];
	warned = !1;
	signature(e) {
		try {
			return JSON.stringify({
				role: e.role,
				content: e.content,
				attachments: e.role === "user" ? e.attachments : void 0,
				status: e.role === "assistant" ? e.status : void 0,
				metadata: e.metadata
			}) ?? e;
		} catch {
			return e;
		}
	}
	branch() {
		return (this.thread?.messages ?? []).filter((e) => !e.metadata.isOptimistic && !e.id.startsWith("__external_store_fallback_") && !d(e.id) && (e.role !== "assistant" || e.status.type !== "running")).map((e) => {
			let t = this.interactions.get(e.id);
			if (!t) return e;
			let n = this.overlaid.get(e);
			if (n && n.logs.size === t.size && [...t].every(([e, t]) => n.logs.get(e) === t)) return n.message;
			let r = {
				...e,
				content: e.content.map((e) => {
					if (e.type !== "tool-call") return e;
					let n = t.get(e.toolCallId);
					return n ? {
						...e,
						unstable_interactions: n
					} : e;
				})
			};
			return this.overlaid.set(e, {
				logs: new Map(t),
				message: r
			}), r;
		});
	}
	seed() {
		for (let e of this.branch()) !this.copied.has(e.id) && !this.failedIds.has(e.id) && this.copied.set(e.id, this.signature(e));
	}
	attach(e, t) {
		t !== this.lastHistory && (this.copied.clear(), this.failedIds.clear(), this.interactions.clear(), this.overlaid = /* @__PURE__ */ new WeakMap(), this.lastHistory = t, this.session += 1), this.thread = e, this.history = t, this.seed();
		let n = e.unstable_on("runStart", () => this.seed()), r = e.unstable_on("runEnd", () => this.schedule());
		return () => {
			n(), r(), this.timer !== void 0 && clearTimeout(this.timer), this.timer = void 0, this.pending = !1;
			let e = /* @__PURE__ */ Error("History copy was detached.");
			for (let t of this.waiters.splice(0)) t.reject(e);
			this.thread = void 0, this.history = void 0;
		};
	}
	recordInteraction = async (e) => {
		let t = this.thread, n = t?.messages.find((t) => t.id === e.messageId), r = n?.content.find((t) => t.type === "tool-call" && t.toolCallId === e.toolCallId);
		if (!t || !n || r?.type !== "tool-call") throw Error("Tool call is not available.");
		let i = Xc(t);
		i || this.seed();
		let a = this.interactions.get(n.id);
		a || (a = /* @__PURE__ */ new Map(), this.interactions.set(n.id, a)), a.set(e.toolCallId, Ya(a.get(e.toolCallId) ?? Za(r.unstable_interactions), e.interaction)), i || await this.schedule(!0);
	};
	schedule(e = !1) {
		this.pending = !0;
		let t = e ? new Promise((e, t) => {
			this.waiters.push({
				resolve: e,
				reject: t
			});
		}) : Promise.resolve();
		return this.history && !this.inFlight.has(this.history) && this.timer === void 0 && (this.timer = setTimeout(() => {
			this.timer = void 0, this.flush();
		}, 0)), t;
	}
	async flush() {
		if (!this.pending || !this.history) return;
		let e = this.history, t = this.session;
		this.pending = !1, this.inFlight.add(e);
		let n = this.waiters.splice(0), r = this.branch(), i = r.map((e) => [e.id, this.signature(e)]).filter(([e, t]) => this.copied.get(e) !== t);
		try {
			if (i.length > 0 && (await e.unstable_copy?.(r, i.map(([e]) => e)), t === this.session)) for (let [e, t] of i) this.copied.set(e, t), this.failedIds.delete(e);
			for (let e of n) e.resolve();
		} catch (e) {
			if (t === this.session) for (let [e] of i) this.failedIds.add(e);
			this.warned || (this.warned = !0, console.warn("[useExternalStoreRuntime] Failed to copy history.", e));
			for (let t of n) t.reject(e);
		} finally {
			this.inFlight.delete(e), this.pending && this.schedule();
		}
	}
}, Kf = $t(!1), qf = () => tn(Kf), Jf = (e, t, n) => {
	St(() => {
		if (e) return;
		let r = ++t.generation;
		return () => queueMicrotask(() => {
			t.generation === r && Pl(n.threads.getMainThreadRuntimeCore());
		});
	}, [
		e,
		t,
		n
	]), Du(() => () => {
		jl(n.threads.getMainThreadRuntimeCore());
	}, [n]);
}, Yf = (e, t, n, r) => {
	let i = K(6), a, o;
	i[0] !== e || i[1] !== t || i[2] !== n || i[3] !== r ? (a = () => {
		if (e && t) return n.attach(r.threads.getMainThreadRuntimeCore(), t);
	}, o = [
		e,
		t,
		n,
		r
	], i[0] = e, i[1] = t, i[2] = n, i[3] = r, i[4] = a, i[5] = o) : (a = i[4], o = i[5]), Du(a, o);
}, Xf = (e, t) => {
	let n = K(4), r, i;
	n[0] !== e || n[1] !== t ? (r = () => {
		if (e) return t.registerModelContextProvider(e);
	}, i = [e, t], n[0] = e, n[1] = t, n[2] = r, n[3] = i) : (r = n[2], i = n[3]), W(r, i);
}, Zf = (e) => () => new Ul(e), Qf = (e) => {
	let t = K(13), { modelContext: n, feedback: r, history: i } = Of() ?? {}, [a] = V($f), o = !!i?.unstable_copy && !e.unstable_persistsHistory && !e.adapters?.threadList, s;
	e: {
		let n;
		t[0] !== r || t[1] !== e ? (n = r && !e.adapters?.feedback ? {
			...e,
			adapters: {
				...e.adapters,
				feedback: r
			}
		} : e, t[0] = r, t[1] = e, t[2] = n) : n = t[2];
		let i = n;
		if (!o || e.unstable_onRecordToolInteraction) {
			s = i;
			break e;
		}
		let c;
		t[3] !== a.recordInteraction || t[4] !== i ? (c = {
			...i,
			unstable_onRecordToolInteraction: a.recordInteraction
		}, t[3] = a.recordInteraction, t[4] = i, t[5] = c) : c = t[5], s = c;
	}
	let c = s, l;
	t[6] === c ? l = t[7] : (l = () => new _u(c), t[6] = c, t[7] = l);
	let [u] = V(l), d = qf(), [f] = V(ep);
	Jf(d, f, u);
	let p;
	t[8] !== c || t[9] !== u ? (p = () => {
		u.setAdapter(c);
	}, t[8] = c, t[9] = u, t[10] = p) : p = t[10], W(p), Yf(o, i, a, u), Xf(n, u);
	let m;
	t[11] === u ? m = t[12] : (m = Zf(u), t[11] = u, t[12] = m);
	let [h] = V(m);
	return h;
};
function $f() {
	return new Gf();
}
function ep() {
	return { generation: 0 };
}
// node_modules/@assistant-ui/core/dist/react/providers/MessageByIdProvider.js
var tp = (e) => {
	let t = K(6), { id: n, children: r } = e, i = q(), a;
	t[0] === n ? a = t[1] : (a = C({
		message: ea({
			source: "thread",
			query: {
				type: "id",
				id: n
			},
			get: (e) => e.thread.message({ id: n })
		}),
		composer: ea({
			source: "message",
			query: {},
			get: (e) => e.thread.message({ id: n }).composer()
		})
	}), t[0] = n, t[1] = a);
	let o = a, s;
	return t[2] !== i || t[3] !== r || t[4] !== o ? (s = /* @__PURE__ */ (0, Y.jsx)(vf, {
		extends: i,
		config: o,
		children: r
	}), t[2] = i, t[3] = r, t[4] = o, t[5] = s) : s = t[5], s;
}, np = (e, t) => e.Message === t.Message && e.EditComposer === t.EditComposer && e.UserEditComposer === t.UserEditComposer && e.AssistantEditComposer === t.AssistantEditComposer && e.SystemEditComposer === t.SystemEditComposer && e.UserMessage === t.UserMessage && e.AssistantMessage === t.AssistantMessage && e.SystemMessage === t.SystemMessage, rp = () => null, ip = (e, t, n) => {
	switch (t) {
		case "user": return n ? e.UserEditComposer ?? e.EditComposer ?? e.UserMessage ?? e.Message : e.UserMessage ?? e.Message;
		case "assistant": return n ? e.AssistantEditComposer ?? e.EditComposer ?? e.AssistantMessage ?? e.Message : e.AssistantMessage ?? e.Message;
		case "system": return n ? e.SystemEditComposer ?? e.EditComposer ?? e.SystemMessage ?? e.Message ?? rp : e.SystemMessage ?? e.Message ?? rp;
		default: throw Error(`Unknown message role: ${t}`);
	}
}, ap = (e) => {
	let t = K(6), { components: n } = e, r = J(dp), i = J(fp), a;
	t[0] !== n || t[1] !== i || t[2] !== r ? (a = ip(n, r, i), t[0] = n, t[1] = i, t[2] = r, t[3] = a) : a = t[3];
	let o = a, s;
	return t[4] === o ? s = t[5] : (s = /* @__PURE__ */ (0, Y.jsx)(o, {}), t[4] = o, t[5] = s), s;
}, op = Jt((e) => {
	let t = K(5), { index: n, components: r } = e, i;
	t[0] === r ? i = t[1] : (i = /* @__PURE__ */ (0, Y.jsx)(ap, { components: r }), t[0] = r, t[1] = i);
	let a;
	return t[2] !== n || t[3] !== i ? (a = /* @__PURE__ */ (0, Y.jsx)(Af, {
		index: n,
		children: i
	}), t[2] = n, t[3] = i, t[4] = a) : a = t[4], a;
}, (e, t) => e.index === t.index && np(e.components, t.components));
op.displayName = "ThreadPrimitive.MessageByIndex";
var sp = Jt((e) => {
	let t = K(7), { messageId: n, components: r } = e, i;
	if (t[0] === n ? i = t[1] : (i = (e) => Ls(e.thread.messages, n), t[0] = n, t[1] = i), !J(i)) return null;
	let a;
	t[2] === r ? a = t[3] : (a = /* @__PURE__ */ (0, Y.jsx)(ap, { components: r }), t[2] = r, t[3] = a);
	let o;
	return t[4] !== n || t[5] !== a ? (o = /* @__PURE__ */ (0, Y.jsx)(tp, {
		id: n,
		children: a
	}), t[4] = n, t[5] = a, t[6] = o) : o = t[6], o;
}, (e, t) => e.messageId === t.messageId && np(e.components, t.components));
sp.displayName = "ThreadPrimitive.Unstable_MessageById";
var cp = ({ children: e }) => {
	let t = J(Di((e) => e.thread.messages.map((e) => e.id)));
	return U(() => t.length === 0 ? null : t.map((t, n) => /* @__PURE__ */ (0, Y.jsx)(Af, {
		index: n,
		children: /* @__PURE__ */ (0, Y.jsx)(xf, {
			getItemState: (e) => e.thread.message({ index: n }).getState(),
			children: (t) => e({ get message() {
				return t();
			} })
		})
	}, t)), [t, e]);
}, lp = (e) => {
	let t = K(4), { components: n, children: r } = e;
	if (n) {
		let e;
		return t[0] === n ? e = t[1] : (e = /* @__PURE__ */ (0, Y.jsx)(cp, { children: () => /* @__PURE__ */ (0, Y.jsx)(ap, { components: n }) }), t[0] = n, t[1] = e), e;
	}
	let i;
	return t[2] === r ? i = t[3] : (i = /* @__PURE__ */ (0, Y.jsx)(cp, { children: r }), t[2] = r, t[3] = i), i;
};
lp.displayName = "ThreadPrimitive.Messages";
var up = Jt(lp, (e, t) => e.children || t.children ? e.children === t.children : np(e.components, t.components));
function dp(e) {
	return e.message.role;
}
function fp(e) {
	return e.message.composer.isEditing;
}
// node_modules/@assistant-ui/core/dist/react/utils/getMessageQuote.js
var pp = (e) => {
	let t = e.message.metadata;
	if (t && typeof t == "object") return t.custom?.quote;
}, mp = class extends Error {
	componentName;
	constructor(e, t = `Component "${e}" is not in the generative-ui allowlist.`) {
		super(t), this.name = "GenerativeUIRenderError", this.componentName = e;
	}
}, hp = (e) => typeof e == "object" && !!e && !Array.isArray(e), gp = (e) => e == null ? [] : Array.isArray(e) ? e : [e], _p = 64, vp = (e, t, n, r, i = 0) => {
	if (i > _p) return `${r}`, null;
	if (e == null) return null;
	if (typeof e == "string" || typeof e == "number") return e;
	if (Array.isArray(e)) return e.map((e, a) => vp(e, t, n, `${r}/${a}`, i + 1));
	if (!hp(e) || !("component" in e) || typeof e.component != "string") return `${r}`, null;
	let { component: a, props: o, children: s, key: c } = e, l = Object.hasOwn(t, a) ? t[a] : void 0;
	if (!l) {
		if (n) return /* @__PURE__ */ (0, Y.jsx)(n, {
			component: a,
			props: o
		}, c ?? r);
		throw new mp(a);
	}
	return Xt(l, {
		...o ?? {},
		key: c ?? r
	}, ...gp(s).map((e, a) => vp(e, t, n, `${r}/${a}`, i + 1)));
}, yp = (e) => {
	let t = K(11), { spec: n, components: r, Fallback: i } = e, a = n?.root, o;
	t[0] === a ? o = t[1] : (o = gp(a), t[0] = a, t[1] = o);
	let s = o, c;
	if (t[2] !== i || t[3] !== r || t[4] !== s) {
		let e;
		t[6] !== i || t[7] !== r ? (e = (e, t) => vp(e, r, i, `${t}`), t[6] = i, t[7] = r, t[8] = e) : e = t[8], c = s.map(e), t[2] = i, t[3] = r, t[4] = s, t[5] = c;
	} else c = t[5];
	let l;
	return t[9] === c ? l = t[10] : (l = /* @__PURE__ */ (0, Y.jsx)(Y.Fragment, { children: c }), t[9] = c, t[10] = l), l;
};
yp.displayName = "GenerativeUIRender";
var bp = (e) => {
	let t = K(4), { components: n, spec: r, Fallback: i } = e, a = J(xp), o = r ?? a;
	if (!o) return null;
	let s;
	return t[0] !== i || t[1] !== n || t[2] !== o ? (s = /* @__PURE__ */ (0, Y.jsx)(yp, {
		spec: o,
		components: n,
		Fallback: i
	}), t[0] = i, t[1] = n, t[2] = o, t[3] = s) : s = t[3], s;
};
bp.displayName = "MessagePrimitive.GenerativeUI";
function xp(e) {
	let t = e.part;
	return t?.type === "generative-ui" ? t.spec : void 0;
}
// node_modules/@assistant-ui/core/dist/react/primitives/message/MessageParts.js
var Sp = (e) => {
	let t = -1;
	return {
		startGroup: (e) => {
			t === -1 && (t = e);
		},
		endGroup: (n, r) => {
			t !== -1 && (r.push({
				type: e,
				startIndex: t,
				endIndex: n
			}), t = -1);
		},
		finalize: (n, r) => {
			t !== -1 && r.push({
				type: e,
				startIndex: t,
				endIndex: n
			});
		}
	};
}, Cp = (e, t, n) => {
	let r = [];
	if (t) {
		let t = Sp("chainOfThoughtGroup");
		for (let n = 0; n < e.length; n++) {
			let i = e[n];
			i === "tool-call" || i === "reasoning" ? t.startGroup(n) : (t.endGroup(n - 1, r), r.push({
				type: "single",
				index: n
			}));
		}
		t.finalize(e.length - 1, r);
	} else {
		let t = Sp("toolGroup"), n = Sp("reasoningGroup");
		for (let i = 0; i < e.length; i++) {
			let a = e[i];
			a === "tool-call" ? (n.endGroup(i - 1, r), t.startGroup(i)) : a === "reasoning" ? (t.endGroup(i - 1, r), n.startGroup(i)) : (t.endGroup(i - 1, r), n.endGroup(i - 1, r), r.push({
				type: "single",
				index: i
			}));
		}
		t.finalize(e.length - 1, r), n.finalize(e.length - 1, r);
	}
	if (n) {
		let e = /* @__PURE__ */ new Set();
		for (let t of r) {
			if (t.type === "single") continue;
			let r = n[t.startIndex];
			r?.includes(":") && !e.has(r) && (e.add(r), t.idKey = `id:${r}`);
		}
	}
	return r;
}, wp = (e) => {
	let t = K(10), n = J(Di(qp)), r = J(Di(Jp)), i;
	e: {
		if (n.length === 0) {
			let e;
			t[0] === Symbol.for("react.memo_cache_sentinel") ? (e = [], t[0] = e) : e = t[0];
			let n;
			t[1] === r ? n = t[2] : (n = {
				ranges: e,
				partIds: r
			}, t[1] = r, t[2] = n), i = n;
			break e;
		}
		let a;
		t[3] !== n || t[4] !== r || t[5] !== e ? (a = Cp(n, e, r), t[3] = n, t[4] = r, t[5] = e, t[6] = a) : a = t[6];
		let o;
		t[7] !== r || t[8] !== a ? (o = {
			ranges: a,
			partIds: r
		}, t[7] = r, t[8] = a, t[9] = o) : o = t[9], i = o;
	}
	return i;
}, Tp = (e) => {
	let t = K(11), n, r, i;
	t[0] === e ? (n = t[1], r = t[2], i = t[3]) : ({ByName: n, Fallback: r, ...i} = e, t[0] = e, t[1] = n, t[2] = r, t[3] = i);
	let a;
	t[4] !== n || t[5] !== r || t[6] !== i ? (a = (e) => vu(e.tools, i, n) ?? r, t[4] = n, t[5] = r, t[6] = i, t[7] = a) : a = t[7];
	let o = J(a);
	if (!o) return null;
	let s;
	return t[8] !== o || t[9] !== i ? (s = /* @__PURE__ */ (0, Y.jsx)(o, { ...i }), t[8] = o, t[9] = i, t[10] = s) : s = t[10], s;
}, Ep = (e, t, n) => e.renderers[t]?.[0] || (e.fallbacks[0] ?? n), Dp = (e) => {
	let t = K(9), n, r;
	t[0] === e ? (n = t[1], r = t[2]) : ({Fallback: n, ...r} = e, t[0] = e, t[1] = n, t[2] = r);
	let i;
	t[3] !== n || t[4] !== r.name ? (i = (e) => Ep(e.dataRenderers, r.name, n), t[3] = n, t[4] = r.name, t[5] = i) : i = t[5];
	let a = J(i);
	if (!a) return null;
	let o;
	return t[6] !== a || t[7] !== r ? (o = /* @__PURE__ */ (0, Y.jsx)(a, { ...r }), t[6] = a, t[7] = r, t[8] = o) : o = t[8], o;
}, Op = {
	Text: () => null,
	Reasoning: () => null,
	Source: () => null,
	Image: () => null,
	File: () => null,
	Unstable_Audio: () => null,
	ToolGroup: ({ children: e }) => e,
	ReasoningGroup: ({ children: e }) => e
}, kp = (e) => {
	let t = K(54), { components: n } = e, r;
	t[0] === n ? r = t[1] : (r = n === void 0 ? {} : n, t[0] = n, t[1] = r);
	let { Text: i, Reasoning: a, Image: o, Source: s, File: c, Unstable_Audio: l, tools: u, data: d, generativeUI: f } = r, p = i === void 0 ? Op.Text : i, m = a === void 0 ? Op.Reasoning : a, h = o === void 0 ? Op.Image : o, g = s === void 0 ? Op.Source : s, _ = c === void 0 ? Op.File : c, v = l === void 0 ? Op.Unstable_Audio : l, y;
	t[2] === u ? y = t[3] : (y = u === void 0 ? {} : u, t[2] = u, t[3] = y);
	let b = y, x = q(), S = J(Yp), C = S.type;
	if (C === "tool-call") {
		let e = x.part.addToolResult, n = x.part.resumeToolCall, r = x.part.respondToToolApproval, i = x.part.unstable_recordInteraction;
		if ("Override" in b) {
			let a;
			t[4] === i ? a = t[5] : (a = i && { unstable_recordInteraction: i }, t[4] = i, t[5] = a);
			let o;
			return t[6] !== e || t[7] !== S || t[8] !== r || t[9] !== n || t[10] !== a || t[11] !== b.Override ? (o = /* @__PURE__ */ (0, Y.jsx)(b.Override, {
				...S,
				addResult: e,
				resume: n,
				respondToApproval: r,
				...a
			}), t[6] = e, t[7] = S, t[8] = r, t[9] = n, t[10] = a, t[11] = b.Override, t[12] = o) : o = t[12], o;
		}
		let a;
		t[13] !== S.toolName || t[14] !== b.by_name ? (a = b.by_name && Object.hasOwn(b.by_name, S.toolName) ? b.by_name[S.toolName] : void 0, t[13] = S.toolName, t[14] = b.by_name, t[15] = a) : a = t[15];
		let o = a, s;
		t[16] === i ? s = t[17] : (s = i && { unstable_recordInteraction: i }, t[16] = i, t[17] = s);
		let c;
		return t[18] !== o || t[19] !== e || t[20] !== S || t[21] !== r || t[22] !== n || t[23] !== s || t[24] !== b.Fallback ? (c = /* @__PURE__ */ (0, Y.jsx)(Tp, {
			...S,
			ByName: o,
			Fallback: b.Fallback,
			addResult: e,
			resume: n,
			respondToApproval: r,
			...s
		}), t[18] = o, t[19] = e, t[20] = S, t[21] = r, t[22] = n, t[23] = s, t[24] = b.Fallback, t[25] = c) : c = t[25], c;
	}
	if (S.status?.type === "requires-action") throw Error("Encountered unexpected requires-action status");
	switch (C) {
		case "text": {
			let e;
			return t[26] !== p || t[27] !== S ? (e = /* @__PURE__ */ (0, Y.jsx)(p, { ...S }), t[26] = p, t[27] = S, t[28] = e) : e = t[28], e;
		}
		case "reasoning": {
			let e;
			return t[29] !== m || t[30] !== S ? (e = /* @__PURE__ */ (0, Y.jsx)(m, { ...S }), t[29] = m, t[30] = S, t[31] = e) : e = t[31], e;
		}
		case "source": {
			let e;
			return t[32] !== g || t[33] !== S ? (e = /* @__PURE__ */ (0, Y.jsx)(g, { ...S }), t[32] = g, t[33] = S, t[34] = e) : e = t[34], e;
		}
		case "image": {
			let e;
			return t[35] !== h || t[36] !== S ? (e = /* @__PURE__ */ (0, Y.jsx)(h, { ...S }), t[35] = h, t[36] = S, t[37] = e) : e = t[37], e;
		}
		case "file": {
			let e;
			return t[38] !== _ || t[39] !== S ? (e = /* @__PURE__ */ (0, Y.jsx)(_, { ...S }), t[38] = _, t[39] = S, t[40] = e) : e = t[40], e;
		}
		case "audio": {
			let e;
			return t[41] !== v || t[42] !== S ? (e = /* @__PURE__ */ (0, Y.jsx)(v, { ...S }), t[41] = v, t[42] = S, t[43] = e) : e = t[43], e;
		}
		case "data": {
			let e;
			t[44] !== d || t[45] !== S.name ? (e = (d?.by_name && Object.hasOwn(d.by_name, S.name) ? d.by_name[S.name] : void 0) ?? d?.Fallback, t[44] = d, t[45] = S.name, t[46] = e) : e = t[46];
			let n = e, r;
			return t[47] !== n || t[48] !== S ? (r = /* @__PURE__ */ (0, Y.jsx)(Dp, {
				...S,
				Fallback: n
			}), t[47] = n, t[48] = S, t[49] = r) : r = t[49], r;
		}
		case "generative-ui": {
			if (!f?.components) return null;
			let e = S, n;
			return t[50] !== f.Fallback || t[51] !== f.components || t[52] !== e.spec ? (n = /* @__PURE__ */ (0, Y.jsx)(yp, {
				spec: e.spec,
				components: f.components,
				Fallback: f.Fallback
			}), t[50] = f.Fallback, t[51] = f.components, t[52] = e.spec, t[53] = n) : n = t[53], n;
		}
		default: return console.warn(`Unknown message part type: ${C}`), null;
	}
}, Ap = Jt((e) => {
	let t = K(5), { index: n, components: r } = e, i;
	t[0] === r ? i = t[1] : (i = /* @__PURE__ */ (0, Y.jsx)(kp, { components: r }), t[0] = r, t[1] = i);
	let a;
	return t[2] !== n || t[3] !== i ? (a = /* @__PURE__ */ (0, Y.jsx)(jf, {
		index: n,
		children: i
	}), t[2] = n, t[3] = i, t[4] = a) : a = t[4], a;
}, (e, t) => e.index === t.index && e.components?.Text === t.components?.Text && e.components?.Reasoning === t.components?.Reasoning && e.components?.Source === t.components?.Source && e.components?.Image === t.components?.Image && e.components?.File === t.components?.File && e.components?.Unstable_Audio === t.components?.Unstable_Audio && e.components?.tools === t.components?.tools && e.components?.data === t.components?.data && e.components?.generativeUI === t.components?.generativeUI && e.components?.ToolGroup === t.components?.ToolGroup && e.components?.ReasoningGroup === t.components?.ReasoningGroup);
Ap.displayName = "MessagePrimitive.PartByIndex";
var jp = (e) => {
	let t = K(6), { status: n, component: r } = e, i = n.type === "running", a;
	t[0] !== r || t[1] !== n ? (a = /* @__PURE__ */ (0, Y.jsx)(r, {
		type: "text",
		text: "",
		status: n
	}), t[0] = r, t[1] = n, t[2] = a) : a = t[2];
	let o;
	return t[3] !== i || t[4] !== a ? (o = /* @__PURE__ */ (0, Y.jsx)(Nf, {
		text: "",
		isRunning: i,
		children: a
	}), t[3] = i, t[4] = a, t[5] = o) : o = t[5], o;
}, Mp = Object.freeze({ type: "complete" }), Np = Object.freeze({ type: "running" }), Pp = Jt((e) => {
	let t = K(6), { components: n } = e, r = J(Xp);
	if (n?.Empty) {
		let e;
		return t[0] !== n.Empty || t[1] !== r ? (e = /* @__PURE__ */ (0, Y.jsx)(n.Empty, { status: r }), t[0] = n.Empty, t[1] = r, t[2] = e) : e = t[2], e;
	}
	if (r.type !== "running") return null;
	let i = n?.Text ?? Op.Text, a;
	return t[3] !== r || t[4] !== i ? (a = /* @__PURE__ */ (0, Y.jsx)(jp, {
		status: r,
		component: i
	}), t[3] = r, t[4] = i, t[5] = a) : a = t[5], a;
}, (e, t) => e.components?.Empty === t.components?.Empty && e.components?.Text === t.components?.Text), Fp = Jt((e) => {
	let t = K(4), { components: n, enabled: r } = e, i;
	if (t[0] === r ? i = t[1] : (i = (e) => {
		if (!r || e.message.parts.length === 0) return !1;
		let t = e.message.parts[e.message.parts.length - 1];
		return t?.type !== "text" && t?.type !== "reasoning";
	}, t[0] = r, t[1] = i), !J(i)) return null;
	let a;
	return t[2] === n ? a = t[3] : (a = /* @__PURE__ */ (0, Y.jsx)(Pp, { components: n }), t[2] = n, t[3] = a), a;
}, (e, t) => e.enabled === t.enabled && e.components?.Empty === t.components?.Empty && e.components?.Text === t.components?.Text), Ip = Jt((e) => {
	let t = K(4), { Quote: n } = e, r = J(pp);
	if (!r) return null;
	let i;
	return t[0] !== n || t[1] !== r.messageId || t[2] !== r.text ? (i = /* @__PURE__ */ (0, Y.jsx)(n, {
		text: r.text,
		messageId: r.messageId
	}), t[0] = n, t[1] = r.messageId, t[2] = r.text, t[3] = i) : i = t[3], i;
}), Lp = () => {
	let e = K(9), t = q(), n = J(Zp), r = J(Qp), i = t.part.unstable_recordInteraction;
	if (!r || n.type !== "tool-call") return null;
	let a;
	e[0] === i ? a = e[1] : (a = i && { unstable_recordInteraction: i }, e[0] = i, e[1] = a);
	let o;
	return e[2] !== r || e[3] !== t.part.addToolResult || e[4] !== t.part.respondToToolApproval || e[5] !== t.part.resumeToolCall || e[6] !== n || e[7] !== a ? (o = /* @__PURE__ */ (0, Y.jsx)(r, {
		...n,
		addResult: t.part.addToolResult,
		resume: t.part.resumeToolCall,
		respondToApproval: t.part.respondToToolApproval,
		...a
	}), e[2] = r, e[3] = t.part.addToolResult, e[4] = t.part.respondToToolApproval, e[5] = t.part.resumeToolCall, e[6] = n, e[7] = a, e[8] = o) : o = e[8], o;
}, Rp = () => {
	let e = K(3), t = J($p), n = J(em);
	if (!n || t.type !== "data") return null;
	let r = t, i;
	return e[0] !== n || e[1] !== r ? (i = /* @__PURE__ */ (0, Y.jsx)(n, { ...r }), e[0] = n, e[1] = r, e[2] = i) : i = e[2], i;
}, zp = () => {
	let e = K(2), t = J(tm);
	if (t === "tool-call") {
		let t;
		return e[0] === Symbol.for("react.memo_cache_sentinel") ? (t = /* @__PURE__ */ (0, Y.jsx)(Lp, {}), e[0] = t) : t = e[0], t;
	}
	if (t === "data") {
		let t;
		return e[1] === Symbol.for("react.memo_cache_sentinel") ? (t = /* @__PURE__ */ (0, Y.jsx)(Rp, {}), e[1] = t) : t = e[1], t;
	}
	return null;
}, Bp = Object.freeze({
	type: "text",
	text: "",
	status: Np
}), Vp = ({ children: e }) => {
	let t = q(), n = J((e) => e.dataRenderers);
	return /* @__PURE__ */ (0, Y.jsx)(xf, {
		getItemState: (e) => e.part.getState(),
		children: (r) => e({ get part() {
			let e = r();
			if (e.type === "tool-call") {
				let n = vu(t.tools.getState(), e) !== null, r = t.part;
				return {
					...e,
					toolUI: n ? /* @__PURE__ */ (0, Y.jsx)(Lp, {}) : null,
					addResult: r.addToolResult,
					resume: r.resumeToolCall,
					respondToApproval: r.respondToToolApproval,
					...r.unstable_recordInteraction && { unstable_recordInteraction: r.unstable_recordInteraction }
				};
			}
			if (e.type === "data") {
				let t = Ep(n, e.name, void 0) !== void 0;
				return {
					...e,
					dataRendererUI: t ? /* @__PURE__ */ (0, Y.jsx)(Rp, {}) : null
				};
			}
			return e;
		} })
	});
}, Hp = (e) => {
	let t = K(5), { index: n, children: r } = e, i;
	t[0] === r ? i = t[1] : (i = /* @__PURE__ */ (0, Y.jsx)(Vp, { children: r }), t[0] = r, t[1] = i);
	let a;
	return t[2] !== n || t[3] !== i ? (a = /* @__PURE__ */ (0, Y.jsx)(jf, {
		index: n,
		children: i
	}), t[2] = n, t[3] = i, t[4] = a) : a = t[4], a;
}, Up = (e) => {
	let t = K(11), { children: n } = e, r = J(Di(nm)), i = r.length, a = J(rm), o = i === 0 && a;
	if (i === 0) {
		if (!o) return null;
		let e;
		t[0] === n ? e = t[1] : (e = n({ part: Bp }), t[0] = n, t[1] = e);
		let r;
		return t[2] === e ? r = t[3] : (r = /* @__PURE__ */ (0, Y.jsx)(Nf, {
			text: "",
			isRunning: !0,
			children: e
		}), t[2] = e, t[3] = r), r;
	}
	let s;
	if (t[4] !== n || t[5] !== r) {
		let e;
		t[7] === n ? e = t[8] : (e = (e, t) => /* @__PURE__ */ (0, Y.jsx)(Hp, {
			index: t,
			children: (e) => n(e) ?? /* @__PURE__ */ (0, Y.jsx)(zp, {})
		}, e), t[7] = n, t[8] = e), s = r.map(e), t[4] = n, t[5] = r, t[6] = s;
	} else s = t[6];
	let c;
	return t[9] === s ? c = t[10] : (c = /* @__PURE__ */ (0, Y.jsx)(Y.Fragment, { children: s }), t[9] = s, t[10] = c), c;
}, Wp = (e) => {
	let t = K(5), { components: n, unstable_showEmptyOnNonTextEnd: r, children: i } = e, a = r === void 0 || r;
	if (i) {
		let e;
		return t[0] === i ? e = t[1] : (e = /* @__PURE__ */ (0, Y.jsx)(Up, { children: i }), t[0] = i, t[1] = e), e;
	}
	let o;
	return t[2] !== n || t[3] !== a ? (o = /* @__PURE__ */ (0, Y.jsx)(Gp, {
		components: n,
		unstable_showEmptyOnNonTextEnd: a
	}), t[2] = n, t[3] = a, t[4] = o) : o = t[4], o;
};
Wp.displayName = "MessagePrimitive.Parts";
var Gp = (e) => {
	let t = K(18), { components: n, unstable_showEmptyOnNonTextEnd: r } = e, i = J(im), { ranges: a, partIds: o } = wp(!!n?.ChainOfThought), s;
	e: {
		if (i === 0) {
			let e;
			t[0] === n ? e = t[1] : (e = /* @__PURE__ */ (0, Y.jsx)(Pp, { components: n }), t[0] = n, t[1] = e), s = e;
			break e;
		}
		let e;
		if (t[2] !== n || t[3] !== a || t[4] !== o) {
			let r;
			t[6] !== n || t[7] !== o ? (r = (e) => {
				if (e.type === "single") return /* @__PURE__ */ (0, Y.jsx)(Ap, {
					index: e.index,
					components: n
				}, o[e.index]);
				let t = JSON.stringify([e.type, e.idKey ?? e.startIndex]);
				if (e.type === "chainOfThoughtGroup") {
					let r = n?.ChainOfThought;
					return r ? /* @__PURE__ */ (0, Y.jsx)(Hf, {
						startIndex: e.startIndex,
						endIndex: e.endIndex,
						children: /* @__PURE__ */ (0, Y.jsx)(r, {})
					}, t) : null;
				}
				if (e.type === "toolGroup") {
					let r = n?.ToolGroup ?? Op.ToolGroup;
					return /* @__PURE__ */ (0, Y.jsx)(r, {
						startIndex: e.startIndex,
						endIndex: e.endIndex,
						children: Array.from({ length: e.endIndex - e.startIndex + 1 }, (t, r) => {
							let i = e.startIndex + r;
							return /* @__PURE__ */ (0, Y.jsx)(Ap, {
								index: i,
								components: n
							}, o[i]);
						})
					}, t);
				}
				{
					let r = n?.ReasoningGroup ?? Op.ReasoningGroup;
					return /* @__PURE__ */ (0, Y.jsx)(r, {
						startIndex: e.startIndex,
						endIndex: e.endIndex,
						children: Array.from({ length: e.endIndex - e.startIndex + 1 }, (t, r) => {
							let i = e.startIndex + r;
							return /* @__PURE__ */ (0, Y.jsx)(Ap, {
								index: i,
								components: n
							}, o[i]);
						})
					}, t);
				}
			}, t[6] = n, t[7] = o, t[8] = r) : r = t[8], e = a.map(r), t[2] = n, t[3] = a, t[4] = o, t[5] = e;
		} else e = t[5];
		s = e;
	}
	let c = s, l;
	t[9] === n ? l = t[10] : (l = n?.Quote && /* @__PURE__ */ (0, Y.jsx)(Ip, { Quote: n.Quote }), t[9] = n, t[10] = l);
	let u;
	t[11] !== n || t[12] !== r ? (u = /* @__PURE__ */ (0, Y.jsx)(Fp, {
		components: n,
		enabled: r
	}), t[11] = n, t[12] = r, t[13] = u) : u = t[13];
	let d;
	return t[14] !== c || t[15] !== l || t[16] !== u ? (d = /* @__PURE__ */ (0, Y.jsxs)(Y.Fragment, { children: [
		l,
		c,
		u
	] }), t[14] = c, t[15] = l, t[16] = u, t[17] = d) : d = t[17], d;
};
function Kp(e) {
	return e.type;
}
function qp(e) {
	return e.message.parts.map(Kp);
}
function Jp(e) {
	return Ps(e.message.parts);
}
function Yp(e) {
	return e.part;
}
function Xp(e) {
	return e.message.status ?? Mp;
}
function Zp(e) {
	return e.part;
}
function Qp(e) {
	return e.part.type === "tool-call" ? vu(e.tools, e.part) : null;
}
function $p(e) {
	return e.part;
}
function em(e) {
	return e.part.type === "data" ? Ep(e.dataRenderers, e.part.name, void 0) ?? null : null;
}
function tm(e) {
	return e.part.type;
}
function nm(e) {
	return Ps(e.message.parts);
}
function rm(e) {
	return (e.message.status?.type ?? "complete") === "running";
}
function im(e) {
	return e.message.parts.length;
}
// node_modules/@assistant-ui/core/dist/react/utils/groupParts.js
var am = Symbol.for("@assistant-ui/groupBy.memoKey"), om = (e) => {
	let t = e.nextChildIdx++;
	return e.nodeKey === "" ? String(t) : `${e.nodeKey}.${t}`;
}, sm = (e, t) => {
	if (!(t === void 0 || e.claimed.has(t))) return e.claimed.add(t), `id:${t}`;
}, cm = (e, t) => {
	let n = {
		key: "",
		nodeKey: "",
		indices: [],
		children: [],
		nextChildIdx: 0,
		claimed: /* @__PURE__ */ new Set()
	}, r = [n], i = () => {
		let e = r.pop(), n = r[r.length - 1], i = t?.[e.indices[0]];
		n.children.push({
			type: "group",
			key: e.key,
			nodeKey: e.nodeKey,
			idKey: sm(n, i?.includes(":") ? i : void 0),
			indices: e.indices,
			children: e.children
		});
	};
	for (let n = 0; n < e.length; n++) {
		let a = e[n], o = 0;
		for (; o < r.length - 1 && o < a.length && r[o + 1].key === a[o];) o++;
		for (; r.length - 1 > o;) i();
		for (; r.length - 1 < a.length;) {
			let e = r[r.length - 1];
			r.push({
				key: a[r.length - 1],
				nodeKey: om(e),
				indices: [],
				children: [],
				nextChildIdx: 0,
				claimed: /* @__PURE__ */ new Set()
			});
		}
		let s = r[r.length - 1];
		s.children.push({
			type: "part",
			index: n,
			nodeKey: om(s),
			idKey: sm(s, t?.[n])
		});
		for (let e = 1; e < r.length; e++) r[e].indices.push(n);
	}
	for (; r.length > 1;) i();
	return n.children;
}, lm = (e, t, n) => {
	if (!n) return !1;
	switch (e) {
		case "never": return !1;
		case "always": return !0;
		case "empty": return t.length === 0;
		case "no-text": {
			let e = t[t.length - 1];
			return e === void 0 || e.type !== "text" && e.type !== "reasoning";
		}
	}
}, um = () => {
	throw Error("MessagePrimitive.GroupedParts: rendered `children` under a leaf part. `children` is only meaningful for `group-…` cases — add a matching case for the part type or return `null` to use registered UIs.");
}, dm = (e, t, n) => {
	if (e.type === "part") return /* @__PURE__ */ (0, Y.jsx)(Hp, {
		index: e.index,
		children: ({ part: e }) => n({
			part: e,
			children: /* @__PURE__ */ (0, Y.jsx)(um, {})
		}) ?? /* @__PURE__ */ (0, Y.jsx)(zp, {})
	}, e.idKey ? `part-${e.idKey}` : `part-${e.index}`);
	let { status: r, counts: i, timing: a } = zf(t, e.indices), o = {
		type: e.key,
		status: r,
		counts: i,
		indices: e.indices,
		...a && { timing: a }
	};
	return /* @__PURE__ */ (0, Y.jsx)(Yt, { children: n({
		part: o,
		children: /* @__PURE__ */ (0, Y.jsx)(Y.Fragment, { children: e.children.map((e) => dm(e, t, n)) })
	}) }, JSON.stringify([e.key, e.idKey ?? e.nodeKey]));
};
function fm({ groupBy: e, indicator: t = "no-text", children: n }) {
	let r = J(Di((e) => e.message.parts)), i = J((e) => e.tools.toolUIs), a = J((e) => t !== "never" && e.message.status?.type === "running"), o = U(() => {
		let t = { toolUIs: i };
		return cm(r.map((n) => e(n, t) ?? []), Ps(r));
	}, [
		r,
		e[am] ?? e,
		i
	]);
	return /* @__PURE__ */ (0, Y.jsxs)(Y.Fragment, { children: [o.map((e) => dm(e, r, n)), lm(t, r, a) && n({
		part: { type: "indicator" },
		children: /* @__PURE__ */ (0, Y.jsx)(um, {})
	})] });
}
fm.displayName = "MessagePrimitive.GroupedParts";
// node_modules/@assistant-ui/core/dist/react/utils/threadRows.js
var pm = /* @__PURE__ */ new WeakMap(), mm = (e) => pm.get(e);
Object.freeze([]);
// node_modules/@assistant-ui/core/dist/react/primitives/thread/ThreadRow.js
var hm = (e) => e.length === 1 ? {
	type: "part",
	index: e[0],
	nodeKey: "0",
	idKey: void 0
} : {
	type: "group",
	key: "group-row",
	nodeKey: "0",
	idKey: void 0,
	indices: e,
	children: e.map((e, t) => ({
		type: "part",
		index: e,
		nodeKey: `0.${t}`,
		idKey: void 0
	}))
}, gm = (e) => {
	let t = K(7), { row: n, children: r } = e, i = J(Di(bm));
	if (n.indices.some((e) => e >= i.length)) return null;
	let a;
	if (t[0] !== r || t[1] !== i || t[2] !== n) {
		let e = mm(n) ?? hm(n.indices), o;
		t[4] !== r || t[5] !== n ? (o = (e) => r({
			type: "part",
			row: n,
			part: e.part,
			children: e.children
		}), t[4] = r, t[5] = n, t[6] = o) : o = t[6], a = dm(e, i, o), t[0] = r, t[1] = i, t[2] = n, t[3] = a;
	} else a = t[3];
	return a;
}, _m = ({ row: e, children: t }) => /* @__PURE__ */ (0, Y.jsx)(xf, {
	getItemState: (e) => e.message.getState(),
	children: (n) => t({
		type: "message",
		row: e,
		get message() {
			return n();
		}
	})
}), vm = ({ row: e, children: t }) => /* @__PURE__ */ (0, Y.jsx)(xf, {
	getItemState: (e) => e.message.getState(),
	children: (n) => t({
		type: "turn-end",
		row: e,
		get message() {
			return n();
		}
	})
}), ym = Jt((e) => {
	let t = K(8), { row: n, children: r } = e, i;
	if (t[0] === n.messageId ? i = t[1] : (i = (e) => Ls(e.thread.messages, n.messageId), t[0] = n.messageId, t[1] = i), !J(i)) return null;
	let a;
	t[2] !== r || t[3] !== n ? (a = n.type === "message" ? /* @__PURE__ */ (0, Y.jsx)(_m, {
		row: n,
		children: r
	}) : n.type === "part" ? /* @__PURE__ */ (0, Y.jsx)(gm, {
		row: n,
		children: r
	}) : /* @__PURE__ */ (0, Y.jsx)(vm, {
		row: n,
		children: r
	}), t[2] = r, t[3] = n, t[4] = a) : a = t[4];
	let o;
	return t[5] !== n.messageId || t[6] !== a ? (o = /* @__PURE__ */ (0, Y.jsx)(tp, {
		id: n.messageId,
		children: a
	}), t[5] = n.messageId, t[6] = a, t[7] = o) : o = t[7], o;
}, (e, t) => e.row === t.row && e.children === t.children);
ym.displayName = "ThreadPrimitive.Row";
function bm(e) {
	return e.message.parts;
}
var xm = Jt((e) => {
	let t = K(5), { children: n } = e, r = J(pp);
	if (!r) return null;
	let i;
	t[0] !== n || t[1] !== r ? (i = n(r), t[0] = n, t[1] = r, t[2] = i) : i = t[2];
	let a;
	return t[3] === i ? a = t[4] : (a = /* @__PURE__ */ (0, Y.jsx)(Y.Fragment, { children: i }), t[3] = i, t[4] = a), a;
});
xm.displayName = "MessagePrimitive.Quote";
// node_modules/@assistant-ui/core/dist/react/primitives/message/MessageAttachments.js
var Sm = (e, t) => {
	switch (t.type) {
		case "image": return e?.Image ?? e?.Attachment;
		case "document": return e?.Document ?? e?.Attachment;
		case "file": return e?.File ?? e?.Attachment;
		default: return e?.Attachment;
	}
}, Cm = (e) => {
	let t = K(5), { components: n } = e, r = J(Dm);
	if (!r) return null;
	let i;
	t[0] !== r || t[1] !== n ? (i = Sm(n, r), t[0] = r, t[1] = n, t[2] = i) : i = t[2];
	let a = i;
	if (!a) return null;
	let o;
	return t[3] === a ? o = t[4] : (o = /* @__PURE__ */ (0, Y.jsx)(a, {}), t[3] = a, t[4] = o), o;
}, wm = Jt((e) => {
	let t = K(5), { index: n, components: r } = e, i;
	t[0] === r ? i = t[1] : (i = /* @__PURE__ */ (0, Y.jsx)(Cm, { components: r }), t[0] = r, t[1] = i);
	let a;
	return t[2] !== n || t[3] !== i ? (a = /* @__PURE__ */ (0, Y.jsx)(kf, {
		index: n,
		children: i
	}), t[2] = n, t[3] = i, t[4] = a) : a = t[4], a;
}, (e, t) => e.index === t.index && e.components?.Image === t.components?.Image && e.components?.Document === t.components?.Document && e.components?.File === t.components?.File && e.components?.Attachment === t.components?.Attachment);
wm.displayName = "MessagePrimitive.AttachmentByIndex";
var Tm = ({ children: e }) => {
	let t = J(Di((e) => e.message.role === "user" ? (e.message.submission?.attachments ?? e.message.attachments ?? []).map((e) => e.id) : []));
	return U(() => t.map((t, n) => /* @__PURE__ */ (0, Y.jsx)(kf, {
		index: n,
		children: /* @__PURE__ */ (0, Y.jsx)(xf, {
			getItemState: (e) => e.message.attachment({ index: n }).getState(),
			children: (t) => e({ get attachment() {
				return t();
			} })
		})
	}, t)), [t, e]);
}, Em = (e) => {
	let t = K(4), { components: n, children: r } = e;
	if (n) {
		let e;
		return t[0] === n ? e = t[1] : (e = /* @__PURE__ */ (0, Y.jsx)(Tm, { children: (e) => {
			let { attachment: t } = e, r = Sm(n, t);
			return r ? /* @__PURE__ */ (0, Y.jsx)(r, {}) : null;
		} }), t[0] = n, t[1] = e), e;
	}
	let i;
	return t[2] === r ? i = t[3] : (i = /* @__PURE__ */ (0, Y.jsx)(Tm, { children: r }), t[2] = r, t[3] = i), i;
};
Em.displayName = "MessagePrimitive.Attachments";
function Dm(e) {
	return e.attachment;
}
// node_modules/@assistant-ui/core/dist/react/primitives/messagePart/MessagePartInProgress.js
var Om = (e) => {
	let { children: t } = e;
	return J(km) ? t : null;
};
Om.displayName = "MessagePartPrimitive.InProgress";
function km(e) {
	return e.part.status.type === "running";
}
// node_modules/@assistant-ui/core/dist/react/primitives/thread/ThreadSuggestions.js
var Am = (e) => {
	let t = K(2), { components: n } = e, r = n.Suggestion, i;
	return t[0] === r ? i = t[1] : (i = /* @__PURE__ */ (0, Y.jsx)(r, {}), t[0] = r, t[1] = i), i;
}, jm = Jt((e) => {
	let t = K(5), { index: n, components: r } = e, i;
	t[0] === r ? i = t[1] : (i = /* @__PURE__ */ (0, Y.jsx)(Am, { components: r }), t[0] = r, t[1] = i);
	let a;
	return t[2] !== n || t[3] !== i ? (a = /* @__PURE__ */ (0, Y.jsx)(Wf, {
		index: n,
		children: i
	}), t[2] = n, t[3] = i, t[4] = a) : a = t[4], a;
}, (e, t) => e.index === t.index && e.components.Suggestion === t.components.Suggestion);
jm.displayName = "ThreadPrimitive.SuggestionByIndex";
var Mm = ({ children: e }) => {
	let t = J(Di((e) => Rs(e.suggestions.suggestions)));
	return U(() => t.length === 0 ? null : t.map((t, n) => /* @__PURE__ */ (0, Y.jsx)(Wf, {
		index: n,
		children: /* @__PURE__ */ (0, Y.jsx)(xf, {
			getItemState: (e) => e.suggestions.suggestion({ index: n }).getState(),
			children: (t) => e({ get suggestion() {
				return t();
			} })
		})
	}, t)), [t, e]);
}, Nm = (e) => {
	let t = K(4), { components: n, children: r } = e;
	if (n) {
		let e;
		return t[0] === n ? e = t[1] : (e = /* @__PURE__ */ (0, Y.jsx)(Mm, { children: () => /* @__PURE__ */ (0, Y.jsx)(Am, { components: n }) }), t[0] = n, t[1] = e), e;
	}
	let i;
	return t[2] === r ? i = t[3] : (i = /* @__PURE__ */ (0, Y.jsx)(Mm, { children: r }), t[2] = r, t[3] = i), i;
};
Nm.displayName = "ThreadPrimitive.Suggestions";
var Pm = Jt(Nm, (e, t) => e.children || t.children ? e.children === t.children : e.components.Suggestion === t.components.Suggestion), Fm = (e) => e.isSendDisabled ? "blocked" : e.voice === void 0 ? e.isRunning ? e.capabilities.queue ? "queued" : "blocked" : "now" : e.voice.canSendText ? "now" : "blocked", Im = (e, t) => e.thread.isDisabled || t && Fm(e.thread) === "blocked", Lm = (e) => {
	if (e.message.status?.type !== "incomplete" || e.message.status.reason !== "error") return;
	let t = e.message.status.error;
	return typeof t == "string" ? t : typeof t == "object" && t && "message" in t && typeof t.message == "string" ? t.message : t ?? "An error occurred";
}, Rm = (e) => {
	let t = K(10), { prompt: n, send: r, clearComposer: i } = e, a = i === void 0 || i, o = q(), s = r ?? !1, c;
	t[0] === s ? c = t[1] : (c = (e) => Im(e, s), t[0] = s, t[1] = c);
	let l = J(c), u;
	t[2] !== o || t[3] !== a || t[4] !== n || t[5] !== s ? (u = () => {
		if (s) {
			let e = Fm(o.thread.getState());
			if (e === "blocked") return;
			o.thread.append({
				content: [{
					type: "text",
					text: n
				}],
				runConfig: o.composer.getState().runConfig
			}), a && e === "now" && o.composer.setText("");
		} else if (a) o.composer.setText(n);
		else {
			let e = o.composer.getState().text;
			o.composer.setText([e, n].filter(zm).join(" "));
		}
	}, t[2] = o, t[3] = a, t[4] = n, t[5] = s, t[6] = u) : u = t[6];
	let d = u, f;
	return t[7] !== l || t[8] !== d ? (f = {
		trigger: d,
		disabled: l
	}, t[7] = l, t[8] = d, t[9] = f) : f = t[9], f;
};
function zm(e) {
	return e.trim();
}
// node_modules/@assistant-ui/core/dist/react/primitive-hooks/useMessageError.js
var Bm = () => J(Lm);
// node_modules/@assistant-ui/react/dist/context/react/utils/createContextHook.js
function Vm(e, t) {
	function n(n) {
		let r = tn(e);
		if (!n?.optional && !r) throw Error(`This component must be used within ${t}.`);
		return r;
	}
	return n;
}
// node_modules/@assistant-ui/react/dist/context/react/utils/createContextStoreHook.js
function Hm(e, t) {
	function n(n) {
		let r = e(n);
		return r ? r[t] : null;
	}
	function r(e) {
		let t = !1, r;
		typeof e == "function" ? r = e : e && typeof e == "object" && (t = !!e.optional, r = e.selector);
		let i = n({ optional: t });
		return i ? r ? i(r) : i() : null;
	}
	return {
		[t]: r,
		[`${t}Store`]: n
	};
}
// node_modules/@assistant-ui/react/dist/context/react/ThreadViewportContext.js
var Um = $t(null), { useThreadViewport: Wm, useThreadViewportStore: Gm } = Hm(Vm(Um, "ThreadPrimitive.Viewport"), "useThreadViewport"), Km = (e) => {
	let t = /* @__PURE__ */ new Map(), n = () => {
		let n = 0;
		for (let e of t.values()) n += e;
		e(n);
	};
	return { register: () => {
		let e = Symbol();
		return t.set(e, 0), {
			setHeight: (r) => {
				t.get(e) !== r && (t.set(e, r), n());
			},
			unregister: () => {
				t.delete(e), n();
			}
		};
	} };
}, qm = /* @__PURE__ */ new WeakMap(), Jm = (e) => qm.get(e), Ym = (e = {}) => {
	let t = /* @__PURE__ */ new Set(), n = Km((e) => {
		a.setState({ height: {
			...a.getState().height,
			viewport: e
		} });
	}), r = {
		getOptions: () => ({
			autoScroll: e.turnAnchor !== "top",
			scrollToBottomOnInitialize: !0,
			scrollToBottomOnRunStart: e.turnAnchor !== "top",
			scrollToBottomOnThreadSwitch: !0
		}),
		controller: xa({
			getOptions: () => r.getOptions(),
			onAtBottomChange: (e) => a.setState({ isAtBottom: e }),
			onContentInsetChange: (e) => {
				a.setState({ height: {
					...a.getState().height,
					inset: e
				} });
			}
		})
	}, i = (e, t) => (a.setState({ element: {
		...a.getState().element,
		[e]: t
	} }), () => {
		a.getState().element[e] === t && a.setState({ element: {
			...a.getState().element,
			[e]: null
		} });
	}), a = o(() => ({
		isAtBottom: !0,
		scrollToBottom: ({ behavior: e = "auto" } = {}) => {
			h(t, () => ({ behavior: e }), "Thread viewport");
		},
		onScrollToBottom: (e) => (t.add(e), () => {
			t.delete(e);
		}),
		turnAnchor: e.turnAnchor ?? "bottom",
		topAnchorMessageClamp: {
			tallerThan: e.topAnchorMessageClamp?.tallerThan ?? "10em",
			visibleHeight: e.topAnchorMessageClamp?.visibleHeight ?? "6em"
		},
		height: {
			viewport: 0,
			inset: 0
		},
		element: {
			viewport: null,
			anchor: null,
			target: null
		},
		targetConfig: null,
		topAnchorTurn: null,
		registerViewport: n.register,
		registerContentInset: r.controller.registerContentInset,
		registerViewportElement: (e) => i("viewport", e),
		registerAnchorElement: (e) => i("anchor", e),
		registerAnchorTargetElement: (e, t) => (a.setState({
			element: {
				...a.getState().element,
				target: e
			},
			targetConfig: e && t ? t : null
		}), () => {
			a.getState().element.target === e && a.setState({
				element: {
					...a.getState().element,
					target: null
				},
				targetConfig: null
			});
		}),
		setTopAnchorTurn: (e) => {
			a.setState({ topAnchorTurn: e });
		}
	}));
	return qm.set(a, r), a;
}, Xm = (e) => e, Zm = (e) => {
	let t = K(11), n;
	t[0] === Symbol.for("react.memo_cache_sentinel") ? (n = { optional: !0 }, t[0] = n) : n = t[0];
	let r = Gm(n), i;
	t[1] === e ? i = t[2] : (i = () => Ym(e), t[1] = e, t[2] = i);
	let [a] = V(i), o, s;
	t[3] !== r || t[4] !== a ? (o = () => r?.getState().onScrollToBottom((e) => {
		a.getState().scrollToBottom(e);
	}), s = [r, a], t[3] = r, t[4] = a, t[5] = o, t[6] = s) : (o = t[5], s = t[6]), W(o, s);
	let c, l;
	return t[7] !== r || t[8] !== a ? (c = () => {
		if (r) return a.subscribe((e) => {
			r.getState().isAtBottom !== e.isAtBottom && Xm(r).setState({ isAtBottom: e.isAtBottom });
		});
	}, l = [a, r], t[7] = r, t[8] = a, t[9] = c, t[10] = l) : (c = t[9], l = t[10]), W(c, l), a;
}, Qm = (e) => {
	let t = K(7), { children: n, options: r } = e, i;
	t[0] === r ? i = t[1] : (i = r === void 0 ? {} : r, t[0] = r, t[1] = i);
	let a = Zm(i), o;
	t[2] === a ? o = t[3] : (o = () => ({ useThreadViewport: a }), t[2] = a, t[3] = o);
	let [s] = V(o), c;
	return t[4] !== n || t[5] !== s ? (c = /* @__PURE__ */ (0, Y.jsx)(Um.Provider, {
		value: s,
		children: n
	}), t[4] = n, t[5] = s, t[6] = c) : c = t[6], c;
}, $m = () => {
	let e = K(3), t = q(), n, r;
	return e[0] === t ? (n = e[1], r = e[2]) : (n = () => {
		try {
			return;
		} catch {
			return;
		}
	}, r = [t], e[0] = t, e[1] = n, e[2] = r), W(n, r), null;
}, eh = Jt((e) => {
	let t = K(8), { children: n, aui: r, config: i, runtime: a } = e, o = r ?? null, s;
	t[0] === Symbol.for("react.memo_cache_sentinel") ? (s = /* @__PURE__ */ (0, Y.jsx)($m, {}), t[0] = s) : s = t[0];
	let c;
	t[1] === n ? c = t[2] : (c = /* @__PURE__ */ (0, Y.jsx)(Qm, { children: n }), t[1] = n, t[2] = c);
	let l;
	return t[3] !== i || t[4] !== a || t[5] !== o || t[6] !== c ? (l = /* @__PURE__ */ (0, Y.jsxs)(Ef, {
		runtime: a,
		aui: o,
		config: i,
		children: [s, c]
	}), t[3] = i, t[4] = a, t[5] = o, t[6] = c, t[7] = l) : l = t[7], l;
}), th = /* @__PURE__ */ e(i(), 1), nh = globalThis.window === void 0 ? W : vt, rh = Object.defineProperty, ih = (e, t) => rh(e, "name", {
	value: t,
	configurable: !0
});
function ah(e, t) {
	if (typeof e == "function") return e(t);
	e != null && (e.current = t);
}
ih(ah, "setRef");
function oh(...e) {
	return (t) => {
		let n = !1, r = e.map((e) => {
			let r = ah(e, t);
			return !n && typeof r == "function" && (n = !0), r;
		});
		if (n) return () => {
			for (let t = 0; t < r.length; t++) {
				let n = r[t];
				typeof n == "function" ? n() : ah(e[t], null);
			}
		};
	};
}
ih(oh, "composeRefs");
function sh(...e) {
	return c.useCallback(oh(...e), e);
}
ih(sh, "useComposedRefs");
// node_modules/@radix-ui/react-slot/dist/index.mjs
var ch = Object.defineProperty, lh = (e, t) => ch(e, "name", {
	value: t,
	configurable: !0
});
// @__NO_SIDE_EFFECTS__
function uh(e) {
	let t = c.forwardRef((t, n) => {
		let { children: r, ...i } = t, a = null, o = !1, s = [];
		r = xh(r), c.Children.forEach(r, (e) => {
			if (_h(e)) {
				o = !0;
				let t = e, n = "child" in t.props ? t.props.child : t.props.children;
				for (; yh(n) && typeof Th == "function";) n = Th(n._payload);
				a = mh(t, n), s.push(a?.props?.children);
			} else s.push(e);
		}), a ? a = c.cloneElement(a, void 0, s) : !o && c.Children.count(r) === 1 && c.isValidElement(r) && (a = r);
		let l = a ? gh(a) : void 0, u = sh(n, l);
		if (!a) {
			if (r || r === 0) throw Error(o ? wh(e) : Ch(e));
			return r;
		}
		let d = hh(i, a.props ?? {});
		return a.type !== c.Fragment && (d.ref = n ? u : l), c.cloneElement(a, d);
	});
	return t.displayName = `${e}.Slot`, t;
}
lh(uh, "createSlot");
var dh = /* @__PURE__ */ uh("Slot"), fh = Symbol.for("radix.slottable");
// @__NO_SIDE_EFFECTS__
function ph(e) {
	let t = /* @__PURE__ */ lh((e) => "child" in e ? e.children(e.child) : e.children, "Slottable");
	return t.displayName = `${e}.Slottable`, t.__radixId = fh, t;
}
lh(ph, "createSlottable");
var mh = /* @__PURE__ */ lh((e, t) => "child" in e.props ? c.isValidElement(t) ? c.cloneElement(t, void 0, e.props.children(t.props.children)) : null : c.isValidElement(t) ? t : null, "getSlottableElementFromSlottable");
function hh(e, t) {
	let n = { ...t };
	for (let r in t) {
		let i = e[r], a = t[r];
		/^on[A-Z]/.test(r) ? i && a ? n[r] = (...e) => {
			let t = a(...e);
			return i(...e), t;
		} : i && (n[r] = i) : r === "style" ? n[r] = {
			...i,
			...a
		} : r === "className" ? n[r] = [i, a].filter(Boolean).join(" ") : r === "aria-describedby" && (n[r] = Sh(a, i));
	}
	return {
		...e,
		...n
	};
}
lh(hh, "mergeProps");
function gh(e) {
	let t = Object.getOwnPropertyDescriptor(e.props, "ref")?.get, n = t && "isReactWarning" in t && t.isReactWarning;
	return n ? e.ref : (t = Object.getOwnPropertyDescriptor(e, "ref")?.get, n = t && "isReactWarning" in t && t.isReactWarning, n ? e.props.ref : e.props.ref || e.ref);
}
lh(gh, "getElementRef");
function _h(e) {
	return c.isValidElement(e) && typeof e.type == "function" && "__radixId" in e.type && e.type.__radixId === fh;
}
lh(_h, "isSlottable");
var vh = Symbol.for("react.lazy");
function yh(e) {
	return typeof e == "object" && !!e && "$$typeof" in e && e.$$typeof === vh && "_payload" in e && bh(e._payload);
}
lh(yh, "isLazyComponent");
function bh(e) {
	return typeof e == "object" && !!e && "then" in e;
}
lh(bh, "isPromiseLike");
function xh(e) {
	let t = e;
	for (; yh(t) && typeof Th == "function";) t = Th(t._payload);
	return t;
}
lh(xh, "useUnwrappedLazy");
function Sh(...e) {
	let t = /* @__PURE__ */ new Set();
	for (let n of e) if (typeof n == "string") for (let e of String(n).trim().split(/\s+/)) e && t.add(e);
	return t.size > 0 ? Array.from(t).join(" ") : void 0;
}
lh(Sh, "concatAriaDescribedby");
var Ch = /* @__PURE__ */ lh((e) => `${e} failed to slot onto its children. Expected a single React element child or \`Slottable\`.`, "createSlotError"), wh = /* @__PURE__ */ lh((e) => `${e} failed to slot onto its \`Slottable\`. Expected \`Slottable\` to receive a single React element child.`, "createSlottableError"), Th = c.use, Eh = Object.defineProperty, Dh = (e, t) => Eh(e, "name", {
	value: t,
	configurable: !0
}), Oh = [
	"a",
	"button",
	"div",
	"form",
	"h2",
	"h3",
	"img",
	"input",
	"label",
	"li",
	"nav",
	"ol",
	"p",
	"select",
	"span",
	"svg",
	"ul"
].reduce((e, t) => {
	let n = /* @__PURE__ */ uh(`Primitive.${t}`), r = c.forwardRef((e, r) => {
		let { asChild: i, ...a } = e, o = i ? n : t;
		return typeof window < "u" && (window[Symbol.for("radix-ui")] = !0), /* @__PURE__ */ (0, Y.jsx)(o, {
			...a,
			ref: r
		});
	});
	return r.displayName = `Primitive.${t}`, {
		...e,
		[t]: r
	};
}, {});
function kh(e, t) {
	e && th.flushSync(() => e.dispatchEvent(t));
}
Dh(kh, "dispatchDiscreteCustomEvent");
// node_modules/@radix-ui/react-context/dist/index.mjs
var Ah = Object.defineProperty, jh = (e, t) => Ah(e, "name", {
	value: t,
	configurable: !0
});
// @__NO_SIDE_EFFECTS__
function Mh(e, t) {
	let n = c.createContext(t);
	n.displayName = e + "Context";
	let r = /* @__PURE__ */ jh((e) => {
		let { children: t, ...r } = e, i = c.useMemo(() => r, Object.values(r));
		return /* @__PURE__ */ (0, Y.jsx)(n.Provider, {
			value: i,
			children: t
		});
	}, "Provider");
	r.displayName = e + "Provider";
	function i(r, i = {}) {
		let { optional: a = !1 } = i, o = c.useContext(n);
		if (o) return o;
		if (t !== void 0) return t;
		if (!a) throw Error(`\`${r}\` must be used within \`${e}\``);
	}
	return jh(i, "useContext"), [r, i];
}
jh(Mh, "createContext");
// @__NO_SIDE_EFFECTS__
function Nh(e, t = []) {
	let n = [];
	function r(t, r) {
		let i = c.createContext(r);
		i.displayName = t + "Context";
		let a = n.length;
		n = [...n, r];
		let o = /* @__PURE__ */ jh((t) => {
			let { scope: n, children: r, ...o } = t, s = n?.[e]?.[a] || i, l = c.useMemo(() => o, Object.values(o));
			return /* @__PURE__ */ (0, Y.jsx)(s.Provider, {
				value: l,
				children: r
			});
		}, "Provider");
		o.displayName = t + "Provider";
		function s(n, o, s = {}) {
			let { optional: l = !1 } = s, u = o?.[e]?.[a] || i, d = c.useContext(u);
			if (d) return d;
			if (r !== void 0) return r;
			if (!l) throw Error(`\`${n}\` must be used within \`${t}\``);
		}
		return jh(s, "useContext"), [o, s];
	}
	jh(r, "createContext");
	let i = /* @__PURE__ */ jh(() => {
		let t = n.map((e) => c.createContext(e));
		return /* @__PURE__ */ jh(function(n) {
			let r = n?.[e] || t;
			return c.useMemo(() => ({ [`__scope${e}`]: {
				...n,
				[e]: r
			} }), [n, r]);
		}, "useScope");
	}, "createScope");
	return i.scopeName = e, [r, Ph(i, ...t)];
}
jh(Nh, "createContextScope");
function Ph(...e) {
	let t = e[0];
	if (e.length === 1) return t;
	let n = /* @__PURE__ */ jh(() => {
		let n = e.map((e) => ({
			useScope: e(),
			scopeName: e.scopeName
		}));
		return /* @__PURE__ */ jh(function(e) {
			let r = n.reduce((t, { useScope: n, scopeName: r }) => {
				let i = n(e)[`__scope${r}`];
				return {
					...t,
					...i
				};
			}, {});
			return c.useMemo(() => ({ [`__scope${t.scopeName}`]: r }), [r]);
		}, "useComposedScopes");
	}, "createScope");
	return n.scopeName = t.scopeName, n;
}
jh(Ph, "composeContextScopes");
// node_modules/@radix-ui/react-use-layout-effect/dist/index.mjs
var Fh = globalThis?.document ? c.useLayoutEffect : () => {}, Ih = Object.defineProperty, Lh = (e, t) => Ih(e, "name", {
	value: t,
	configurable: !0
}), Rh = !!(typeof window < "u" && window.document && window.document.createElement);
function zh(e, t, { checkForDefaultPrevented: n = !0 } = {}) {
	return /* @__PURE__ */ Lh(function(r) {
		if (e?.(r), n === !1 || !r || !r.defaultPrevented) return t?.(r);
	}, "handleEvent");
}
Lh(zh, "composeEventHandlers");
function Bh(e) {
	if (!Rh) throw Error("Cannot access window outside of the DOM");
	return e?.ownerDocument?.defaultView ?? window;
}
Lh(Bh, "getOwnerWindow");
function Vh(e) {
	if (!Rh) throw Error("Cannot access document outside of the DOM");
	return e?.ownerDocument ?? document;
}
Lh(Vh, "getOwnerDocument");
function Hh(e, t = !1) {
	let { activeElement: n } = Vh(e);
	if (!n?.nodeName) return null;
	if (Uh(n) && n.contentDocument) return Hh(n.contentDocument.body, t);
	if (t) {
		let e = n.getAttribute("aria-activedescendant");
		if (e) {
			let t = Vh(n).getElementById(e);
			if (t) return t;
		}
	}
	return n;
}
Lh(Hh, "getActiveElement");
function Uh(e) {
	return e.tagName === "IFRAME";
}
Lh(Uh, "isFrame");
// node_modules/@radix-ui/react-use-callback-ref/dist/index.mjs
var Wh = Object.defineProperty, Gh = (e, t) => Wh(e, "name", {
	value: t,
	configurable: !0
}), Kh = c.useInsertionEffect;
function qh(e) {
	let t = c.useRef(e);
	return typeof Kh == "function" ? Kh(() => {
		t.current = e;
	}) : Fh(() => {
		t.current = e;
	}), c.useMemo(() => ((...e) => t.current?.(...e)), []);
}
Gh(qh, "useCallbackRef");
// node_modules/@radix-ui/react-dismissable-layer/dist/index.mjs
var Jh = Object.defineProperty, Yh = (e, t) => Jh(e, "name", {
	value: t,
	configurable: !0
}), Xh = "dismissableLayer.update", Zh = "dismissableLayer.pointerDownOutside", Qh = "dismissableLayer.focusOutside", $h, eg = c.createContext({
	layers: /* @__PURE__ */ new Set(),
	layersWithOutsidePointerEventsDisabled: /* @__PURE__ */ new Set(),
	branches: /* @__PURE__ */ new Set(),
	dismissableSurfaces: /* @__PURE__ */ new Set()
}), tg = /* @__PURE__ */ c.forwardRef(/* @__PURE__ */ Yh(function(e, t) {
	let { disableOutsidePointerEvents: n = !1, deferPointerDownOutside: r = !1, onEscapeKeyDown: i, onPointerDownOutside: a, onFocusOutside: o, onInteractOutside: s, onDismiss: l, ...u } = e, d = c.useContext(eg), [f, p] = c.useState(null), m = f?.ownerDocument ?? globalThis?.document, [, h] = c.useState({}), g = sh(t, p), _ = Array.from(d.layers), [v] = [...d.layersWithOutsidePointerEventsDisabled].slice(-1), y = v ? _.indexOf(v) : -1, b = f ? _.indexOf(f) : -1, x = d.layersWithOutsidePointerEventsDisabled.size > 0, S = b >= y, C = c.useRef(!1), w = ig((e) => {
		a?.(e), s?.(e), e.defaultPrevented || l?.();
	}, {
		ownerDocument: m,
		deferPointerDownOutside: r,
		isDeferredPointerDownOutsideRef: C,
		dismissableSurfaces: d.dismissableSurfaces,
		shouldHandlePointerDownOutside: c.useCallback((e) => {
			if (!(e instanceof Node)) return !1;
			let t = [...d.branches].some((t) => t.contains(e));
			return S && !t;
		}, [d.branches, S])
	}), T = ag((e) => {
		if (r && C.current) return;
		let t = e.target;
		[...d.branches].some((e) => e.contains(t)) || (o?.(e), s?.(e), e.defaultPrevented || l?.());
	}, m), E = f ? b === _.length - 1 : !1, D = qh((e) => {
		e.key === "Escape" && (i?.(e), !e.defaultPrevented && l && (e.preventDefault(), l()));
	});
	return c.useEffect(() => {
		if (E) return m.addEventListener("keydown", D, { capture: !0 }), () => m.removeEventListener("keydown", D, { capture: !0 });
	}, [
		m,
		E,
		D
	]), c.useEffect(() => {
		if (f) return n && (d.layersWithOutsidePointerEventsDisabled.size === 0 && ($h = m.body.style.pointerEvents, m.body.style.pointerEvents = "none"), d.layersWithOutsidePointerEventsDisabled.add(f)), d.layers.add(f), og(), () => {
			n && (d.layersWithOutsidePointerEventsDisabled.delete(f), d.layersWithOutsidePointerEventsDisabled.size === 0 && (m.body.style.pointerEvents = $h));
		};
	}, [
		f,
		m,
		n,
		d
	]), c.useEffect(() => () => {
		f && (d.layers.delete(f), d.layersWithOutsidePointerEventsDisabled.delete(f), og());
	}, [f, d]), c.useEffect(() => {
		let e = /* @__PURE__ */ Yh(() => h({}), "handleUpdate");
		return document.addEventListener(Xh, e), () => document.removeEventListener(Xh, e);
	}, []), /* @__PURE__ */ (0, Y.jsx)(Oh.div, {
		...u,
		ref: g,
		style: {
			pointerEvents: x ? S ? "auto" : "none" : void 0,
			...e.style
		},
		onFocusCapture: zh(e.onFocusCapture, T.onFocusCapture),
		onBlurCapture: zh(e.onBlurCapture, T.onBlurCapture),
		onPointerDownCapture: zh(e.onPointerDownCapture, w.onPointerDownCapture)
	});
}, "DismissableLayer"));
function ng() {
	let e = c.useContext(eg), [t, n] = c.useState(null);
	return c.useEffect(() => {
		if (t) return e.dismissableSurfaces.add(t), () => {
			e.dismissableSurfaces.delete(t);
		};
	}, [t, e.dismissableSurfaces]), n;
}
Yh(ng, "useDismissableLayerSurface");
var rg = /* @__PURE__ */ Yh(() => !0, "IS_TRUE");
function ig(e, t) {
	let { ownerDocument: n = globalThis?.document, deferPointerDownOutside: r = !1, isDeferredPointerDownOutsideRef: i, dismissableSurfaces: a, shouldHandlePointerDownOutside: o = rg } = t, s = qh(e), l = c.useRef(!1), u = c.useRef(!1), d = c.useRef(/* @__PURE__ */ new Map()), f = c.useRef(() => {});
	return c.useEffect(() => {
		function e() {
			u.current = !1, i.current = !1, d.current.clear();
		}
		Yh(e, "resetOutsideInteraction");
		function t() {
			return Array.from(d.current.values()).some(Boolean);
		}
		Yh(t, "isOutsideInteractionIntercepted");
		function c(e) {
			if (!u.current) return;
			let t = e.target;
			t instanceof Node && [...a].some((e) => e.contains(t)) || d.current.set(e.type, !0), e.type === "click" && window.setTimeout(() => {
				u.current && f.current();
			}, 0);
		}
		Yh(c, "handleInteractionCapture");
		function p(e) {
			u.current && d.current.set(e.type, !1);
		}
		Yh(p, "handleInteractionBubble");
		let m = /* @__PURE__ */ Yh((a) => {
			if (a.target && !l.current) {
				let c = function() {
					n.removeEventListener("click", f.current);
					let r = t();
					e(), r || sg(Zh, s, p, { discrete: !0 });
				};
				if (Yh(c, "handleAndDispatchPointerDownOutsideEvent"), !o(a.target)) {
					n.removeEventListener("click", f.current), e(), l.current = !1;
					return;
				}
				let p = { originalEvent: a };
				u.current = !0, i.current = r && a.button === 0, d.current.clear(), !r || a.button !== 0 ? c() : (n.removeEventListener("click", f.current), f.current = c, n.addEventListener("click", f.current, { once: !0 }));
			} else n.removeEventListener("click", f.current), e();
			l.current = !1;
		}, "handlePointerDown"), h = [
			"pointerup",
			"mousedown",
			"mouseup",
			"touchstart",
			"touchend",
			"click"
		];
		for (let e of h) n.addEventListener(e, c, !0), n.addEventListener(e, p);
		let g = window.setTimeout(() => {
			n.addEventListener("pointerdown", m);
		}, 0);
		return () => {
			window.clearTimeout(g), n.removeEventListener("pointerdown", m), n.removeEventListener("click", f.current);
			for (let e of h) n.removeEventListener(e, c, !0), n.removeEventListener(e, p);
		};
	}, [
		n,
		s,
		r,
		i,
		a,
		o
	]), { onPointerDownCapture: /* @__PURE__ */ Yh(() => l.current = !0, "onPointerDownCapture") };
}
Yh(ig, "usePointerDownOutside");
function ag(e, t = globalThis?.document) {
	let n = qh(e), r = c.useRef(!1);
	return c.useEffect(() => {
		let e = /* @__PURE__ */ Yh((e) => {
			e.target && !r.current && sg(Qh, n, { originalEvent: e }, { discrete: !1 });
		}, "handleFocus");
		return t.addEventListener("focusin", e), () => t.removeEventListener("focusin", e);
	}, [t, n]), {
		onFocusCapture: /* @__PURE__ */ Yh(() => r.current = !0, "onFocusCapture"),
		onBlurCapture: /* @__PURE__ */ Yh(() => r.current = !1, "onBlurCapture")
	};
}
Yh(ag, "useFocusOutside");
function og() {
	let e = new CustomEvent(Xh);
	document.dispatchEvent(e);
}
Yh(og, "dispatchUpdate");
function sg(e, t, n, { discrete: r }) {
	let i = n.originalEvent.target, a = new CustomEvent(e, {
		bubbles: !1,
		cancelable: !0,
		detail: n
	});
	t && i.addEventListener(e, t, { once: !0 }), r ? kh(i, a) : i.dispatchEvent(a);
}
Yh(sg, "handleAndDispatchCustomEvent");
// node_modules/@radix-ui/react-focus-guards/dist/index.mjs
var cg = Object.defineProperty, lg = (e, t) => cg(e, "name", {
	value: t,
	configurable: !0
}), ug = 0, dg = null;
function fg(e) {
	return pg(), e.children;
}
lg(fg, "FocusGuards");
function pg() {
	c.useEffect(() => {
		dg ||= {
			start: mg(),
			end: mg()
		};
		let { start: e, end: t } = dg;
		return document.body.firstElementChild !== e && document.body.insertAdjacentElement("afterbegin", e), document.body.lastElementChild !== t && document.body.insertAdjacentElement("beforeend", t), ug++, () => {
			ug === 1 && (dg?.start.remove(), dg?.end.remove(), dg = null), ug = Math.max(0, ug - 1);
		};
	}, []);
}
lg(pg, "useFocusGuards");
function mg() {
	let e = document.createElement("span");
	return e.setAttribute("data-radix-focus-guard", ""), e.tabIndex = 0, e.style.outline = "none", e.style.opacity = "0", e.style.position = "fixed", e.style.pointerEvents = "none", e;
}
lg(mg, "createFocusGuard");
// node_modules/@radix-ui/react-focus-scope/dist/index.mjs
var hg = Object.defineProperty, gg = (e, t) => hg(e, "name", {
	value: t,
	configurable: !0
}), _g = "focusScope.autoFocusOnMount", vg = "focusScope.autoFocusOnUnmount", yg = {
	bubbles: !1,
	cancelable: !0
}, bg = /* @__PURE__ */ c.forwardRef(/* @__PURE__ */ gg(function(e, t) {
	let { loop: n = !1, trapped: r = !1, branches: i, onMountAutoFocus: a, onUnmountAutoFocus: o, ...s } = e, [l, u] = c.useState(null), d = qh(a), f = qh(o), p = c.useRef(null), m = sh(t, u), h = c.useRef(i);
	c.useEffect(() => {
		h.current = i;
	});
	let g = c.useCallback((e) => e ? l?.contains(e) ? !0 : !!h.current?.some((t) => t.contains(e)) : !1, [l]), _ = c.useRef({
		paused: !1,
		pause() {
			this.paused = !0;
		},
		resume() {
			this.paused = !1;
		}
	}).current;
	c.useEffect(() => {
		if (r) {
			let e = function(e) {
				if (_.paused || !l) return;
				let t = e.target;
				g(t) ? p.current = t : jg(p.current, { select: !0 });
			}, t = function(e) {
				if (_.paused || !l) return;
				let t = e.relatedTarget;
				t !== null && (g(t) || jg(p.current, { select: !0 }));
			}, n = function(e) {
				if (document.activeElement === document.body) for (let t of e) t.removedNodes.length > 0 && jg(l);
			};
			gg(e, "handleFocusIn"), gg(t, "handleFocusOut"), gg(n, "handleMutations"), document.addEventListener("focusin", e), document.addEventListener("focusout", t);
			let r = new MutationObserver(n);
			return l && r.observe(l, {
				childList: !0,
				subtree: !0
			}), () => {
				document.removeEventListener("focusin", e), document.removeEventListener("focusout", t), r.disconnect();
			};
		}
	}, [
		r,
		l,
		_.paused,
		g
	]), c.useEffect(() => {
		if (l) {
			Mg.add(_);
			let e = document.activeElement;
			if (!l.contains(e)) {
				let t = new CustomEvent(_g, yg);
				l.addEventListener(_g, d), l.dispatchEvent(t), t.defaultPrevented || (Tg(Fg(Dg(l)), { select: !0 }), document.activeElement === e && jg(l));
			}
			return () => {
				l.removeEventListener(_g, d);
				let t = l.ownerDocument, n = CustomEvent;
				setTimeout(() => {
					let r = new n(vg, yg);
					l.addEventListener(vg, f), l.dispatchEvent(r), r.defaultPrevented || jg(e ?? t.body, { select: !0 }), l.removeEventListener(vg, f), Mg.remove(_);
				}, 0);
			};
		}
	}, [
		l,
		d,
		f,
		_
	]);
	let v = c.useCallback((e) => {
		if (!n && !r || _.paused) return;
		let t = e.key === "Tab" && !e.altKey && !e.ctrlKey && !e.metaKey, i = document.activeElement;
		if (t && i) {
			let t = e.currentTarget, [r, a] = Eg(t);
			r && a ? !e.shiftKey && i === a ? (e.preventDefault(), n && jg(r, { select: !0 })) : e.shiftKey && i === r && (e.preventDefault(), n && jg(a, { select: !0 })) : i === t && e.preventDefault();
		}
	}, [
		n,
		r,
		_.paused
	]);
	return /* @__PURE__ */ (0, Y.jsx)(Oh.div, {
		tabIndex: -1,
		...s,
		ref: m,
		onKeyDown: v
	});
}, "FocusScope")), xg = c.createContext(null);
function Sg({ registry: e, children: t }) {
	return e ? /* @__PURE__ */ (0, Y.jsx)(xg.Provider, {
		value: e,
		children: t
	}) : t;
}
gg(Sg, "FocusScopeBranchProvider");
function Cg() {
	let [e, t] = c.useState([]);
	return {
		nodes: e,
		registry: c.useMemo(() => ({
			add: /* @__PURE__ */ gg((e) => t((t) => t.includes(e) ? t : [...t, e]), "add"),
			remove: /* @__PURE__ */ gg((e) => t((t) => t.filter((t) => t !== e)), "remove")
		}), [])
	};
}
gg(Cg, "useFocusScopeBranchRegistry");
function wg(e) {
	let t = c.useContext(xg);
	c.useEffect(() => {
		if (e && t) return t.add(e), () => t.remove(e);
	}, [e, t]);
}
gg(wg, "useFocusScopeBranch");
function Tg(e, { select: t = !1 } = {}) {
	let n = document.activeElement;
	for (let r of e) if (jg(r, { select: t }), document.activeElement !== n) return;
}
gg(Tg, "focusFirst");
function Eg(e) {
	let t = Dg(e);
	return [Og(t, e), Og(t.reverse(), e)];
}
gg(Eg, "getTabbableEdges");
function Dg(e) {
	let t = [], n = e.ownerDocument.createTreeWalker(e, NodeFilter.SHOW_ELEMENT, { acceptNode: /* @__PURE__ */ gg((e) => {
		let t = e.tagName === "INPUT" && e.type === "hidden";
		return e.disabled || e.hidden || t ? NodeFilter.FILTER_SKIP : e.tabIndex >= 0 ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
	}, "acceptNode") });
	for (; n.nextNode();) t.push(n.currentNode);
	return t;
}
gg(Dg, "getTabbableCandidates");
function Og(e, t) {
	let n = typeof t.checkVisibility == "function" && t.checkVisibility({ checkVisibilityCSS: !0 });
	for (let r of e) if (!(n ? !r.checkVisibility({ checkVisibilityCSS: !0 }) : kg(r, { upTo: t }))) return r;
}
gg(Og, "findVisible");
function kg(e, { upTo: t }) {
	if (getComputedStyle(e).visibility === "hidden") return !0;
	for (; e;) {
		if (t !== void 0 && e === t) return !1;
		if (getComputedStyle(e).display === "none") return !0;
		e = e.parentElement;
	}
	return !1;
}
gg(kg, "isHidden");
function Ag(e) {
	return e.tagName === "INPUT" && typeof e.select == "function";
}
gg(Ag, "isSelectableInput");
function jg(e, { select: t = !1 } = {}) {
	if (e && e.focus) {
		let n = (e.ownerDocument ?? document).activeElement;
		e.focus({ preventScroll: !0 }), e !== n && Ag(e) && t && e.select();
	}
}
gg(jg, "focus");
var Mg = Ng();
function Ng() {
	let e = [];
	return {
		add(t) {
			let n = e[0];
			t !== n && n?.pause(), e = Pg(e, t), e.unshift(t);
		},
		remove(t) {
			e = Pg(e, t), e[0]?.resume();
		}
	};
}
gg(Ng, "createFocusScopesStack");
function Pg(e, t) {
	let n = [...e], r = n.indexOf(t);
	return r !== -1 && n.splice(r, 1), n;
}
gg(Pg, "arrayRemove");
function Fg(e) {
	return e.filter((e) => e.tagName !== "A");
}
gg(Fg, "removeLinks");
// node_modules/@radix-ui/react-id/dist/index.mjs
var Ig = n(), Lg = Object.defineProperty, Rg = (e, t) => Lg(e, "name", {
	value: t,
	configurable: !0
}), zg = c.useId || (() => void 0), Bg = 0;
function Vg(e) {
	let [t, n] = c.useState(zg());
	return Fh(() => {
		e || n((e) => e ?? String(Bg++));
	}, [e]), e || (t ? `radix-${t}` : "");
}
Rg(Vg, "useId");
// node_modules/@radix-ui/react-portal/dist/index.mjs
var Hg = Object.defineProperty, Ug = /* @__PURE__ */ c.forwardRef(/* @__PURE__ */ ((e, t) => Hg(e, "name", {
	value: t,
	configurable: !0
}))(function(e, t) {
	let { container: n, ...r } = e, [i, a] = c.useState(!1);
	Fh(() => a(!0), []);
	let o = n || i && globalThis?.document?.body;
	return o ? th.createPortal(/* @__PURE__ */ (0, Y.jsx)(Oh.div, {
		...r,
		ref: t
	}), o) : null;
}, "Portal")), Wg = Object.defineProperty, Gg = (e, t) => Wg(e, "name", {
	value: t,
	configurable: !0
});
function Kg(e, t) {
	return c.useReducer((e, n) => t[e][n] ?? e, e);
}
Gg(Kg, "useStateMachine");
var qg = /* @__PURE__ */ Gg((e) => {
	let { present: t, children: n } = e, r = Jg(t), i = typeof n == "function" ? n({ present: r.isPresent }) : c.Children.only(n), a = Xg(r.ref, Qg(i));
	return typeof n == "function" || r.isPresent ? c.cloneElement(i, { ref: a }) : null;
}, "Presence");
function Jg(e) {
	let [t, n] = c.useState(), r = c.useRef(null), i = c.useRef(e), a = c.useRef("none"), o = c.useRef(void 0), [s, l] = Kg(e ? "mounted" : "unmounted", {
		mounted: {
			UNMOUNT: "unmounted",
			ANIMATION_OUT: "unmountSuspended"
		},
		unmountSuspended: {
			MOUNT: "mounted",
			ANIMATION_END: "unmounted"
		},
		unmounted: { MOUNT: "mounted" }
	});
	return c.useEffect(() => {
		s === "mounted" ? (a.current = o.current ?? Zg(r.current), o.current = void 0) : a.current = "none";
	}, [s]), Fh(() => {
		let t = r.current, n = i.current;
		if (n !== e) {
			let r = a.current, s = Zg(t);
			e ? (o.current = s, l("MOUNT")) : s === "none" || t?.display === "none" ? l("UNMOUNT") : l(n && r !== s ? "ANIMATION_OUT" : "UNMOUNT"), i.current = e;
		}
	}, [e, l]), Fh(() => {
		if (t) {
			let e, n = t.ownerDocument.defaultView ?? window, o = /* @__PURE__ */ Gg((a) => {
				let o = Zg(r.current).includes(CSS.escape(a.animationName));
				if (a.target === t && o && (l("ANIMATION_END"), !i.current)) {
					let r = t.style.animationFillMode;
					t.style.animationFillMode = "forwards", e = n.setTimeout(() => {
						t.style.animationFillMode === "forwards" && (t.style.animationFillMode = r);
					});
				}
			}, "handleAnimationEnd"), s = /* @__PURE__ */ Gg((e) => {
				e.target === t && (a.current = Zg(r.current));
			}, "handleAnimationStart");
			return t.addEventListener("animationstart", s), t.addEventListener("animationcancel", o), t.addEventListener("animationend", o), () => {
				n.clearTimeout(e), t.removeEventListener("animationstart", s), t.removeEventListener("animationcancel", o), t.removeEventListener("animationend", o);
			};
		}
		l("ANIMATION_END");
	}, [t, l]), {
		isPresent: ["mounted", "unmountSuspended"].includes(s),
		ref: c.useCallback((e) => {
			if (e) {
				let t = getComputedStyle(e);
				r.current = t, o.current = Zg(t);
			} else r.current = null;
			n(e);
		}, [])
	};
}
Gg(Jg, "usePresence");
function Yg(e, t) {
	if (typeof e == "function") return e(t);
	e != null && (e.current = t);
}
Gg(Yg, "setRef");
function Xg(...e) {
	let t = c.useRef(e);
	return t.current = e, c.useCallback((e) => {
		let n = t.current, r = !1, i = n.map((t) => {
			let n = Yg(t, e);
			return !r && typeof n == "function" && (r = !0), n;
		});
		if (r) return () => {
			for (let e = 0; e < i.length; e++) {
				let t = i[e];
				typeof t == "function" ? t() : Yg(n[e], null);
			}
		};
	}, []);
}
Gg(Xg, "useStableComposedRefs");
function Zg(e) {
	return e?.animationName || "none";
}
Gg(Zg, "getAnimationName");
function Qg(e) {
	let t = Object.getOwnPropertyDescriptor(e.props, "ref")?.get, n = t && "isReactWarning" in t && t.isReactWarning;
	return n ? e.ref : (t = Object.getOwnPropertyDescriptor(e, "ref")?.get, n = t && "isReactWarning" in t && t.isReactWarning, n ? e.props.ref : e.props.ref || e.ref);
}
Gg(Qg, "getElementRef");
// node_modules/@radix-ui/react-use-effect-event/dist/index.mjs
var $g = Object.defineProperty, e_ = (e, t) => $g(e, "name", {
	value: t,
	configurable: !0
}), t_ = c.useEffectEvent, n_ = c.useInsertionEffect;
function r_(e) {
	if (typeof t_ == "function") return t_(e);
	let t = c.useRef(() => {
		throw Error("Cannot call an event handler while rendering.");
	});
	return typeof n_ == "function" ? n_(() => {
		t.current = e;
	}) : Fh(() => {
		t.current = e;
	}), c.useMemo(() => ((...e) => t.current?.(...e)), []);
}
e_(r_, "useEffectEvent");
// node_modules/@radix-ui/react-use-controllable-state/dist/index.mjs
var i_ = Object.defineProperty, a_ = (e, t) => i_(e, "name", {
	value: t,
	configurable: !0
}), o_ = c.useInsertionEffect || Fh;
function s_({ prop: e, defaultProp: t, onChange: n = /* @__PURE__ */ a_(() => {}, "onChange"), caller: r }) {
	let [i, a, o] = c_({
		defaultProp: t,
		onChange: n
	}), s = e !== void 0;
	return [s ? e : i, c.useCallback((t) => {
		if (s) {
			let n = l_(t) ? t(e) : t;
			n !== e && o.current?.(n);
		} else a(t);
	}, [
		s,
		e,
		a,
		o
	])];
}
a_(s_, "useControllableState");
function c_({ defaultProp: e, onChange: t }) {
	let [n, r] = c.useState(e), i = c.useRef(n), a = c.useRef(t);
	return o_(() => {
		a.current = t;
	}, [t]), c.useEffect(() => {
		i.current !== n && (a.current?.(n), i.current = n);
	}, [n, i]), [
		n,
		r,
		a
	];
}
a_(c_, "useUncontrolledState");
function l_(e) {
	return typeof e == "function";
}
a_(l_, "isFunction");
var u_ = Symbol("RADIX:SYNC_STATE");
function d_(e, t, n, r) {
	let { prop: i, defaultProp: a, onChange: o, caller: s } = t, l = i !== void 0, u = r_(o), d = [{
		...n,
		state: a
	}];
	r && d.push(r);
	let [f, p] = c.useReducer((t, n) => {
		if (n.type === u_) return {
			...t,
			state: n.state
		};
		let r = e(t, n);
		return l && !Object.is(r.state, t.state) && u(r.state), r;
	}, ...d), m = f.state, h = c.useRef(m);
	c.useEffect(() => {
		h.current !== m && (h.current = m, l || u(m));
	}, [
		m,
		h,
		l
	]);
	let g = c.useMemo(() => i === void 0 ? f : {
		...f,
		state: i
	}, [f, i]);
	return c.useEffect(() => {
		l && !Object.is(i, f.state) && p({
			type: u_,
			state: i
		});
	}, [
		i,
		f.state,
		l
	]), [g, p];
}
a_(d_, "useControllableStateReducer");
// node_modules/aria-hidden/dist/es2015/index.js
var f_ = function(e) {
	return typeof document > "u" ? null : (Array.isArray(e) ? e[0] : e).ownerDocument.body;
}, p_ = /* @__PURE__ */ new WeakMap(), m_ = /* @__PURE__ */ new WeakMap(), h_ = {}, g_ = 0, __ = function(e) {
	return e && (e.host || __(e.parentNode));
}, v_ = function(e, t) {
	return t.map(function(t) {
		if (e.contains(t)) return t;
		var n = __(t);
		return n && e.contains(n) ? n : (console.error("aria-hidden", t, "in not contained inside", e, ". Doing nothing"), null);
	}).filter(function(e) {
		return !!e;
	});
}, y_ = function(e, t, n, r) {
	var i = v_(t, Array.isArray(e) ? e : [e]);
	h_[n] || (h_[n] = /* @__PURE__ */ new WeakMap());
	var a = h_[n], o = [], s = /* @__PURE__ */ new Set(), c = new Set(i), l = function(e) {
		e && !s.has(e) && (s.add(e), l(e.parentNode));
	};
	i.forEach(l);
	var u = function(e) {
		e && !c.has(e) && Array.prototype.forEach.call(e.children, function(e) {
			if (s.has(e)) u(e);
			else try {
				var t = e.getAttribute(r), i = t !== null && t !== "false", c = (p_.get(e) || 0) + 1, l = (a.get(e) || 0) + 1;
				p_.set(e, c), a.set(e, l), o.push(e), c === 1 && i && m_.set(e, !0), l === 1 && e.setAttribute(n, "true"), i || e.setAttribute(r, "true");
			} catch (t) {
				console.error("aria-hidden: cannot operate on ", e, t);
			}
		});
	};
	return u(t), s.clear(), g_++, function() {
		o.forEach(function(e) {
			var t = p_.get(e) - 1, i = a.get(e) - 1;
			p_.set(e, t), a.set(e, i), t || (m_.has(e) || e.removeAttribute(r), m_.delete(e)), i || e.removeAttribute(n);
		}), g_--, g_ || (p_ = /* @__PURE__ */ new WeakMap(), p_ = /* @__PURE__ */ new WeakMap(), m_ = /* @__PURE__ */ new WeakMap(), h_ = {});
	};
}, b_ = function(e, t, n) {
	n === void 0 && (n = "data-aria-hidden");
	var r = Array.from(Array.isArray(e) ? e : [e]), i = t || f_(e);
	return i ? (r.push.apply(r, Array.from(i.querySelectorAll("[aria-live], script"))), y_(r, i, n, "aria-hidden")) : function() {
		return null;
	};
}, x_ = function() {
	return x_ = Object.assign || function(e) {
		for (var t, n = 1, r = arguments.length; n < r; n++) for (var i in t = arguments[n], t) Object.prototype.hasOwnProperty.call(t, i) && (e[i] = t[i]);
		return e;
	}, x_.apply(this, arguments);
};
function S_(e, t) {
	var n = {};
	for (var r in e) Object.prototype.hasOwnProperty.call(e, r) && t.indexOf(r) < 0 && (n[r] = e[r]);
	if (e != null && typeof Object.getOwnPropertySymbols == "function") for (var i = 0, r = Object.getOwnPropertySymbols(e); i < r.length; i++) t.indexOf(r[i]) < 0 && Object.prototype.propertyIsEnumerable.call(e, r[i]) && (n[r[i]] = e[r[i]]);
	return n;
}
function C_(e, t, n) {
	if (n || arguments.length === 2) for (var r = 0, i = t.length, a; r < i; r++) (a || !(r in t)) && (a ||= Array.prototype.slice.call(t, 0, r), a[r] = t[r]);
	return e.concat(a || Array.prototype.slice.call(t));
}
// node_modules/react-remove-scroll-bar/dist/es2015/constants.js
var w_ = "right-scroll-bar-position", T_ = "width-before-scroll-bar", E_ = "with-scroll-bars-hidden", D_ = "--removed-body-scroll-bar-size";
// node_modules/use-callback-ref/dist/es2015/assignRef.js
function O_(e, t) {
	return typeof e == "function" ? e(t) : e && (e.current = t), e;
}
// node_modules/use-callback-ref/dist/es2015/useRef.js
function k_(e, t) {
	var n = (0, c.useState)(function() {
		return {
			value: e,
			callback: t,
			facade: {
				get current() {
					return n.value;
				},
				set current(e) {
					var t = n.value;
					t !== e && (n.value = e, n.callback(e, t));
				}
			}
		};
	})[0];
	return n.callback = t, n.facade;
}
// node_modules/use-callback-ref/dist/es2015/useMergeRef.js
var A_ = typeof window < "u" ? c.useLayoutEffect : c.useEffect, j_ = /* @__PURE__ */ new WeakMap();
function M_(e, t) {
	var n = k_(t || null, function(t) {
		return e.forEach(function(e) {
			return O_(e, t);
		});
	});
	return A_(function() {
		var t = j_.get(n);
		if (t) {
			var r = new Set(t), i = new Set(e), a = n.current;
			r.forEach(function(e) {
				i.has(e) || O_(e, null);
			}), i.forEach(function(e) {
				r.has(e) || O_(e, a);
			});
		}
		j_.set(n, e);
	}, [e]), n;
}
// node_modules/use-sidecar/dist/es2015/medium.js
function N_(e) {
	return e;
}
function P_(e, t) {
	t === void 0 && (t = N_);
	var n = [], r = !1;
	return {
		read: function() {
			if (r) throw Error("Sidecar: could not `read` from an `assigned` medium. `read` could be used only with `useMedium`.");
			return n.length ? n[n.length - 1] : e;
		},
		useMedium: function(e) {
			var i = t(e, r);
			return n.push(i), function() {
				n = n.filter(function(e) {
					return e !== i;
				});
			};
		},
		assignSyncMedium: function(e) {
			for (r = !0; n.length;) {
				var t = n;
				n = [], t.forEach(e);
			}
			n = {
				push: function(t) {
					return e(t);
				},
				filter: function() {
					return n;
				}
			};
		},
		assignMedium: function(e) {
			r = !0;
			var t = [];
			if (n.length) {
				var i = n;
				n = [], i.forEach(e), t = n;
			}
			var a = function() {
				var n = t;
				t = [], n.forEach(e);
			}, o = function() {
				return Promise.resolve().then(a);
			};
			o(), n = {
				push: function(e) {
					t.push(e), o();
				},
				filter: function(e) {
					return t = t.filter(e), n;
				}
			};
		}
	};
}
function F_(e) {
	e === void 0 && (e = {});
	var t = P_(null);
	return t.options = x_({
		async: !0,
		ssr: !1
	}, e), t;
}
// node_modules/use-sidecar/dist/es2015/exports.js
var I_ = function(e) {
	var t = e.sideCar, n = S_(e, ["sideCar"]);
	if (!t) throw Error("Sidecar: please provide `sideCar` property to import the right car");
	var r = t.read();
	if (!r) throw Error("Sidecar medium not found");
	return c.createElement(r, x_({}, n));
};
I_.isSideCarExport = !0;
function L_(e, t) {
	return e.useMedium(t), I_;
}
// node_modules/react-remove-scroll/dist/es2015/medium.js
var R_ = F_(), z_ = function() {}, B_ = c.forwardRef(function(e, t) {
	var n = c.useRef(null), r = c.useState({
		onScrollCapture: z_,
		onWheelCapture: z_,
		onTouchMoveCapture: z_
	}), i = r[0], a = r[1], o = e.forwardProps, s = e.children, l = e.className, u = e.removeScrollBar, d = e.enabled, f = e.shards, p = e.sideCar, m = e.noRelative, h = e.noIsolation, g = e.inert, _ = e.allowPinchZoom, v = e.as, y = v === void 0 ? "div" : v, b = e.gapMode, x = S_(e, [
		"forwardProps",
		"children",
		"className",
		"removeScrollBar",
		"enabled",
		"shards",
		"sideCar",
		"noRelative",
		"noIsolation",
		"inert",
		"allowPinchZoom",
		"as",
		"gapMode"
	]), S = p, C = M_([n, t]), w = x_(x_({}, x), i);
	return c.createElement(c.Fragment, null, d && c.createElement(S, {
		sideCar: R_,
		removeScrollBar: u,
		shards: f,
		noRelative: m,
		noIsolation: h,
		inert: g,
		setCallbacks: a,
		allowPinchZoom: !!_,
		lockRef: n,
		gapMode: b
	}), o ? c.cloneElement(c.Children.only(s), x_(x_({}, w), { ref: C })) : c.createElement(y, x_({}, w, {
		className: l,
		ref: C
	}), s));
});
B_.defaultProps = {
	enabled: !0,
	removeScrollBar: !0,
	inert: !1
}, B_.classNames = {
	fullWidth: T_,
	zeroRight: w_
};
// node_modules/get-nonce/dist/es2015/index.js
var V_ = function() {
	if (typeof __webpack_nonce__ < "u") return __webpack_nonce__;
};
// node_modules/react-style-singleton/dist/es2015/singleton.js
function H_() {
	if (!document) return null;
	var e = document.createElement("style");
	e.type = "text/css";
	var t = V_();
	return t && e.setAttribute("nonce", t), e;
}
function U_(e, t) {
	e.styleSheet ? e.styleSheet.cssText = t : e.appendChild(document.createTextNode(t));
}
function W_(e) {
	(document.head || document.getElementsByTagName("head")[0]).appendChild(e);
}
var G_ = function() {
	var e = 0, t = null;
	return {
		add: function(n) {
			e == 0 && (t = H_()) && (U_(t, n), W_(t)), e++;
		},
		remove: function() {
			e--, !e && t && (t.parentNode && t.parentNode.removeChild(t), t = null);
		}
	};
}, K_ = function() {
	var e = G_();
	return function(t, n) {
		c.useEffect(function() {
			return e.add(t), function() {
				e.remove();
			};
		}, [t && n]);
	};
}, q_ = function() {
	var e = K_();
	return function(t) {
		return e(t.styles, t.dynamic), null;
	};
}, J_ = {
	left: 0,
	top: 0,
	right: 0,
	gap: 0
}, Y_ = function(e) {
	return parseInt(e || "", 10) || 0;
}, X_ = function(e) {
	var t = window.getComputedStyle(document.body), n = t[e === "padding" ? "paddingLeft" : "marginLeft"], r = t[e === "padding" ? "paddingTop" : "marginTop"], i = t[e === "padding" ? "paddingRight" : "marginRight"];
	return [
		Y_(n),
		Y_(r),
		Y_(i)
	];
}, Z_ = function(e) {
	if (e === void 0 && (e = "margin"), typeof window > "u") return J_;
	var t = X_(e), n = document.documentElement.clientWidth, r = window.innerWidth;
	return {
		left: t[0],
		top: t[1],
		right: t[2],
		gap: Math.max(0, r - n + t[2] - t[0])
	};
}, Q_ = q_(), $_ = "data-scroll-locked", e1 = function(e, t, n, r) {
	var i = e.left, a = e.top, o = e.right, s = e.gap;
	return n === void 0 && (n = "margin"), `
  .${E_} {
   overflow: hidden ${r};
   padding-right: ${s}px ${r};
  }
  body[${$_}] {
    overflow: hidden ${r};
    overscroll-behavior: contain;
    ${[
		t && `position: relative ${r};`,
		n === "margin" && `
    padding-left: ${i}px;
    padding-top: ${a}px;
    padding-right: ${o}px;
    margin-left:0;
    margin-top:0;
    margin-right: ${s}px ${r};
    `,
		n === "padding" && `padding-right: ${s}px ${r};`
	].filter(Boolean).join("")}
  }
  
  .${w_} {
    right: ${s}px ${r};
  }
  
  .${T_} {
    margin-right: ${s}px ${r};
  }
  
  .${w_} .${w_} {
    right: 0 ${r};
  }
  
  .${T_} .${T_} {
    margin-right: 0 ${r};
  }
  
  body[${$_}] {
    ${D_}: ${s}px;
  }
`;
}, t1 = function() {
	var e = parseInt(document.body.getAttribute("data-scroll-locked") || "0", 10);
	return isFinite(e) ? e : 0;
}, n1 = function() {
	c.useEffect(function() {
		return document.body.setAttribute($_, (t1() + 1).toString()), function() {
			var e = t1() - 1;
			e <= 0 ? document.body.removeAttribute($_) : document.body.setAttribute($_, e.toString());
		};
	}, []);
}, r1 = function(e) {
	var t = e.noRelative, n = e.noImportant, r = e.gapMode, i = r === void 0 ? "margin" : r;
	n1();
	var a = c.useMemo(function() {
		return Z_(i);
	}, [i]);
	return c.createElement(Q_, { styles: e1(a, !t, i, n ? "" : "!important") });
}, i1 = !1;
if (typeof window < "u") try {
	var a1 = Object.defineProperty({}, "passive", { get: function() {
		return i1 = !0, !0;
	} });
	window.addEventListener("test", a1, a1), window.removeEventListener("test", a1, a1);
} catch {
	i1 = !1;
}
var o1 = i1 ? { passive: !1 } : !1, s1 = function(e) {
	return e.tagName === "TEXTAREA";
}, c1 = function(e, t) {
	if (!(e instanceof Element)) return !1;
	var n = window.getComputedStyle(e);
	return n[t] !== "hidden" && !(n.overflowY === n.overflowX && !s1(e) && n[t] === "visible");
}, l1 = function(e) {
	return c1(e, "overflowY");
}, u1 = function(e) {
	return c1(e, "overflowX");
}, d1 = function(e, t) {
	var n = t.ownerDocument, r = t;
	do {
		if (typeof ShadowRoot < "u" && r instanceof ShadowRoot && (r = r.host), m1(e, r)) {
			var i = h1(e, r);
			if (i[1] > i[2]) return !0;
		}
		r = r.parentNode;
	} while (r && r !== n.body);
	return !1;
}, f1 = function(e) {
	return [
		e.scrollTop,
		e.scrollHeight,
		e.clientHeight
	];
}, p1 = function(e) {
	return [
		e.scrollLeft,
		e.scrollWidth,
		e.clientWidth
	];
}, m1 = function(e, t) {
	return e === "v" ? l1(t) : u1(t);
}, h1 = function(e, t) {
	return e === "v" ? f1(t) : p1(t);
}, g1 = function(e, t) {
	return e === "h" && t === "rtl" ? -1 : 1;
}, _1 = function(e, t, n, r, i) {
	var a = g1(e, window.getComputedStyle(t).direction), o = a * r, s = n.target, c = t.contains(s), l = !1, u = o > 0, d = 0, f = 0;
	do {
		if (!s) break;
		var p = h1(e, s), m = p[0], h = p[1] - p[2] - a * m;
		(m || h) && m1(e, s) && (d += h, f += m);
		var g = s.parentNode;
		s = g && g.nodeType === Node.DOCUMENT_FRAGMENT_NODE ? g.host : g;
	} while (!c && s !== document.body || c && (t.contains(s) || t === s));
	return (u && (i && Math.abs(d) < 1 || !i && o > d) || !u && (i && Math.abs(f) < 1 || !i && -o > f)) && (l = !0), l;
}, v1 = function(e) {
	return "changedTouches" in e ? [e.changedTouches[0].clientX, e.changedTouches[0].clientY] : [0, 0];
}, y1 = function(e) {
	return [e.deltaX, e.deltaY];
}, b1 = function(e) {
	return e && "current" in e ? e.current : e;
}, x1 = function(e, t) {
	return e[0] === t[0] && e[1] === t[1];
}, S1 = function(e) {
	return `
  .block-interactivity-${e} {pointer-events: none;}
  .allow-interactivity-${e} {pointer-events: all;}
`;
}, C1 = 0, w1 = [];
function T1(e) {
	var t = c.useRef([]), n = c.useRef([0, 0]), r = c.useRef(), i = c.useState(C1++)[0], a = c.useState(q_)[0], o = c.useRef(e);
	c.useEffect(function() {
		o.current = e;
	}, [e]), c.useEffect(function() {
		if (e.inert) {
			document.body.classList.add(`block-interactivity-${i}`);
			var t = C_([e.lockRef.current], (e.shards || []).map(b1), !0).filter(Boolean);
			return t.forEach(function(e) {
				return e.classList.add(`allow-interactivity-${i}`);
			}), function() {
				document.body.classList.remove(`block-interactivity-${i}`), t.forEach(function(e) {
					return e.classList.remove(`allow-interactivity-${i}`);
				});
			};
		}
	}, [
		e.inert,
		e.lockRef.current,
		e.shards
	]);
	var s = c.useCallback(function(e, t) {
		if ("touches" in e && e.touches.length === 2 || e.type === "wheel" && e.ctrlKey) return !o.current.allowPinchZoom;
		var i = v1(e), a = n.current, s = "deltaX" in e ? e.deltaX : a[0] - i[0], c = "deltaY" in e ? e.deltaY : a[1] - i[1], l, u = e.target, d = Math.abs(s) > Math.abs(c) ? "h" : "v";
		if ("touches" in e && d === "h" && u.type === "range") return !1;
		var f = window.getSelection(), p = f && f.anchorNode;
		if (p && (p === u || p.contains(u))) return !1;
		var m = d1(d, u);
		if (!m) return !0;
		if (m ? l = d : (l = d === "v" ? "h" : "v", m = d1(d, u)), !m) return !1;
		if (!r.current && "changedTouches" in e && (s || c) && (r.current = l), !l) return !0;
		var h = r.current || l;
		return _1(h, t, e, h === "h" ? s : c, !0);
	}, []), l = c.useCallback(function(e) {
		var n = e;
		if (w1.length && w1[w1.length - 1] === a) {
			var r = "deltaY" in n ? y1(n) : v1(n), i = t.current.filter(function(e) {
				return e.name === n.type && (e.target === n.target || n.target === e.shadowParent) && x1(e.delta, r);
			})[0];
			if (i && i.should) n.cancelable && n.preventDefault();
			else if (!i) {
				var c = (o.current.shards || []).map(b1).filter(Boolean).filter(function(e) {
					return e.contains(n.target);
				});
				(c.length > 0 ? s(n, c[0]) : !o.current.noIsolation) && n.cancelable && n.preventDefault();
			}
		}
	}, []), u = c.useCallback(function(e, n, r, i) {
		var a = {
			name: e,
			delta: n,
			target: r,
			should: i,
			shadowParent: E1(r)
		};
		t.current.push(a), setTimeout(function() {
			t.current = t.current.filter(function(e) {
				return e !== a;
			});
		}, 1);
	}, []), d = c.useCallback(function(e) {
		n.current = v1(e), r.current = void 0;
	}, []), f = c.useCallback(function(t) {
		u(t.type, y1(t), t.target, s(t, e.lockRef.current));
	}, []), p = c.useCallback(function(t) {
		u(t.type, v1(t), t.target, s(t, e.lockRef.current));
	}, []);
	c.useEffect(function() {
		return w1.push(a), e.setCallbacks({
			onScrollCapture: f,
			onWheelCapture: f,
			onTouchMoveCapture: p
		}), document.addEventListener("wheel", l, o1), document.addEventListener("touchmove", l, o1), document.addEventListener("touchstart", d, o1), function() {
			w1 = w1.filter(function(e) {
				return e !== a;
			}), document.removeEventListener("wheel", l, o1), document.removeEventListener("touchmove", l, o1), document.removeEventListener("touchstart", d, o1);
		};
	}, []);
	var m = e.removeScrollBar, h = e.inert;
	return c.createElement(c.Fragment, null, h ? c.createElement(a, { styles: S1(i) }) : null, m ? c.createElement(r1, {
		noRelative: e.noRelative,
		gapMode: e.gapMode
	}) : null);
}
function E1(e) {
	for (var t = null; e !== null;) e instanceof ShadowRoot && (t = e.host, e = e.host), e = e.parentNode;
	return t;
}
// node_modules/react-remove-scroll/dist/es2015/sidecar.js
var D1 = L_(R_, T1), O1 = c.forwardRef(function(e, t) {
	return c.createElement(B_, x_({}, e, {
		ref: t,
		sideCar: D1
	}));
});
O1.classNames = B_.classNames;
// node_modules/radix-ui/dist/internal.mjs
var k1 = Oh;
k1.dispatchDiscreteCustomEvent = kh, k1.Root = Oh;
// node_modules/@assistant-ui/react/dist/_virtual/_rolldown/runtime.js
var A1 = Object.defineProperty, j1 = (e, t) => {
	let n = {};
	for (var r in e) A1(n, r, {
		get: e[r],
		enumerable: !0
	});
	return t || A1(n, Symbol.toStringTag, { value: "Module" }), n;
}, M1 = Object.defineProperty, N1 = (e, t) => M1(e, "name", {
	value: t,
	configurable: !0
}), P1 = "Dialog", [F1, I1] = /* @__PURE__ */ Nh(P1), [L1, R1] = F1(P1), z1 = /* @__PURE__ */ N1((e) => {
	let { __scopeDialog: t, children: n, open: r, defaultOpen: i, onOpenChange: a, modal: o = !0 } = e, s = c.useRef(null), l = c.useRef(null), { nodes: u, registry: d } = Cg(), [f, p] = s_({
		prop: r,
		defaultProp: i ?? !1,
		onChange: a,
		caller: P1
	}), [m, h] = c.useState(0), [g, _] = c.useState(0);
	return /* @__PURE__ */ (0, Y.jsx)(L1, {
		scope: t,
		triggerRef: s,
		contentRef: l,
		contentId: Vg(),
		titleId: Vg(),
		descriptionId: Vg(),
		titlePresent: m > 0,
		descriptionPresent: g > 0,
		setTitleCount: h,
		setDescriptionCount: _,
		open: f,
		onOpenChange: p,
		onOpenToggle: c.useCallback(() => p((e) => !e), [p]),
		modal: o,
		branchNodes: u,
		branchRegistry: d,
		children: n
	});
}, "Dialog"), B1 = "DialogTrigger", V1 = /* @__PURE__ */ c.forwardRef(/* @__PURE__ */ N1(function(e, t) {
	let { __scopeDialog: n, ...r } = e, i = R1(B1, n), a = sh(t, i.triggerRef);
	return /* @__PURE__ */ (0, Y.jsx)(Oh.button, {
		type: "button",
		"aria-haspopup": "dialog",
		"aria-expanded": i.open,
		"aria-controls": i.open ? i.contentId : void 0,
		"data-state": o0(i.open),
		...r,
		ref: a,
		onClick: zh(e.onClick, i.onOpenToggle)
	});
}, "DialogTrigger")), H1 = "DialogPortal", [U1, W1] = F1(H1, { forceMount: void 0 }), G1 = /* @__PURE__ */ N1((e) => {
	let { __scopeDialog: t, forceMount: n, children: r, container: i } = e, a = R1(H1, t);
	return /* @__PURE__ */ (0, Y.jsx)(U1, {
		scope: t,
		forceMount: n,
		children: c.Children.map(r, (e) => /* @__PURE__ */ (0, Y.jsx)(qg, {
			present: n || a.open,
			children: /* @__PURE__ */ (0, Y.jsx)(Ug, {
				asChild: !0,
				container: i,
				children: e
			})
		}))
	});
}, "DialogPortal"), K1 = "DialogOverlay", q1 = /* @__PURE__ */ c.forwardRef(/* @__PURE__ */ N1(function(e, t) {
	let n = W1(K1, e.__scopeDialog), { forceMount: r = n.forceMount, ...i } = e, a = R1(K1, e.__scopeDialog);
	return a.modal ? /* @__PURE__ */ (0, Y.jsx)(qg, {
		present: r || a.open,
		children: /* @__PURE__ */ (0, Y.jsx)(Y1, {
			...i,
			ref: t
		})
	}) : null;
}, "DialogOverlay")), J1 = /* @__PURE__ */ uh("DialogOverlay.RemoveScroll"), Y1 = /* @__PURE__ */ c.forwardRef(/* @__PURE__ */ N1(function(e, t) {
	let { __scopeDialog: n, ...r } = e, i = R1(K1, n), a = sh(t, ng());
	return /* @__PURE__ */ (0, Y.jsx)(O1, {
		as: J1,
		allowPinchZoom: !0,
		shards: c.useMemo(() => [i.contentRef, ...i.branchNodes.map((e) => ({ current: e }))], [i.contentRef, i.branchNodes]),
		children: /* @__PURE__ */ (0, Y.jsx)(Oh.div, {
			"data-state": o0(i.open),
			...r,
			ref: a,
			style: {
				pointerEvents: "auto",
				...r.style
			}
		})
	});
}, "DialogOverlayImpl")), X1 = "DialogContent", Z1 = /* @__PURE__ */ c.forwardRef(/* @__PURE__ */ N1(function(e, t) {
	let n = W1(X1, e.__scopeDialog), { forceMount: r = n.forceMount, ...i } = e, a = R1(X1, e.__scopeDialog);
	return /* @__PURE__ */ (0, Y.jsx)(qg, {
		present: r || a.open,
		children: a.modal ? /* @__PURE__ */ (0, Y.jsx)(Q1, {
			...i,
			ref: t
		}) : /* @__PURE__ */ (0, Y.jsx)($1, {
			...i,
			ref: t
		})
	});
}, "DialogContent")), Q1 = /* @__PURE__ */ c.forwardRef(/* @__PURE__ */ N1(function(e, t) {
	let n = R1(X1, e.__scopeDialog), r = c.useRef(null), i = sh(t, n.contentRef, r);
	return c.useEffect(() => {
		let e = r.current;
		if (e) return b_(e);
	}, []), /* @__PURE__ */ (0, Y.jsx)(e0, {
		...e,
		ref: i,
		trapFocus: n.open,
		disableOutsidePointerEvents: n.open,
		onCloseAutoFocus: zh(e.onCloseAutoFocus, (e) => {
			e.preventDefault(), n.triggerRef.current?.focus();
		}),
		onPointerDownOutside: zh(e.onPointerDownOutside, (e) => {
			let t = e.detail.originalEvent, n = t.button === 0 && t.ctrlKey === !0;
			(t.button === 2 || n) && e.preventDefault();
		}),
		onFocusOutside: zh(e.onFocusOutside, (e) => e.preventDefault())
	});
}, "DialogContentModal")), $1 = /* @__PURE__ */ c.forwardRef(/* @__PURE__ */ N1(function(e, t) {
	let n = R1(X1, e.__scopeDialog), r = c.useRef(!1), i = c.useRef(!1);
	return /* @__PURE__ */ (0, Y.jsx)(e0, {
		...e,
		ref: t,
		trapFocus: !1,
		disableOutsidePointerEvents: !1,
		onCloseAutoFocus: (t) => {
			e.onCloseAutoFocus?.(t), t.defaultPrevented || (r.current || n.triggerRef.current?.focus(), t.preventDefault()), r.current = !1, i.current = !1;
		},
		onInteractOutside: (t) => {
			e.onInteractOutside?.(t), t.defaultPrevented || (r.current = !0, t.detail.originalEvent.type === "pointerdown" && (i.current = !0));
			let a = t.target;
			n.triggerRef.current?.contains(a) && t.preventDefault(), t.detail.originalEvent.type === "focusin" && i.current && t.preventDefault();
		}
	});
}, "DialogContentNonModal")), e0 = /* @__PURE__ */ c.forwardRef(/* @__PURE__ */ N1(function(e, t) {
	let { __scopeDialog: n, trapFocus: r, onOpenAutoFocus: i, onCloseAutoFocus: a, "aria-describedby": o, children: s, ...c } = e, l = R1(X1, n);
	return pg(), /* @__PURE__ */ (0, Y.jsx)(Sg, {
		registry: l.branchRegistry,
		children: /* @__PURE__ */ (0, Y.jsx)(bg, {
			asChild: !0,
			loop: !0,
			trapped: r,
			branches: l.branchNodes,
			onMountAutoFocus: i,
			onUnmountAutoFocus: a,
			children: /* @__PURE__ */ (0, Y.jsx)(tg, {
				role: "dialog",
				id: l.contentId,
				"aria-labelledby": l.titlePresent ? l.titleId : void 0,
				"aria-describedby": l.descriptionPresent ? a0(o, l.descriptionId) : o,
				"data-state": o0(l.open),
				...c,
				ref: t,
				deferPointerDownOutside: !0,
				onDismiss: () => l.onOpenChange(!1),
				children: s
			})
		})
	});
}, "DialogContentImpl")), t0 = /* @__PURE__ */ c.forwardRef(/* @__PURE__ */ N1(function(e, t) {
	let { __scopeDialog: n, ...r } = e, i = R1("DialogTitle", n), { setTitleCount: a } = i;
	return Fh(() => (a((e) => e + 1), () => a((e) => e - 1)), [a]), /* @__PURE__ */ (0, Y.jsx)(Oh.h2, {
		id: i.titleId,
		...r,
		ref: t
	});
}, "DialogTitle")), n0 = /* @__PURE__ */ c.forwardRef(/* @__PURE__ */ N1(function(e, t) {
	let { __scopeDialog: n, ...r } = e, i = R1("DialogDescription", n), { setDescriptionCount: a } = i;
	return Fh(() => (a((e) => e + 1), () => a((e) => e - 1)), [a]), /* @__PURE__ */ (0, Y.jsx)(Oh.p, {
		id: i.descriptionId,
		...r,
		ref: t
	});
}, "DialogDescription")), r0 = "DialogClose", i0 = /* @__PURE__ */ c.forwardRef(/* @__PURE__ */ N1(function(e, t) {
	let { __scopeDialog: n, ...r } = e, i = R1(r0, n);
	return /* @__PURE__ */ (0, Y.jsx)(Oh.button, {
		type: "button",
		...r,
		ref: t,
		onClick: zh(e.onClick, () => i.onOpenChange(!1))
	});
}, "DialogClose"));
function a0(...e) {
	let t = /* @__PURE__ */ new Set();
	for (let n of e) if (typeof n == "string") for (let e of String(n).trim().split(/\s+/)) e && t.add(e);
	return t.size > 0 ? Array.from(t).join(" ") : void 0;
}
N1(a0, "concatAriaDescribedby");
function o0(e) {
	return e ? "open" : "closed";
}
N1(o0, "getState");
// node_modules/@assistant-ui/react/dist/utils/Primitive.js
var s0 = [
	"a",
	"button",
	"div",
	"form",
	"h2",
	"h3",
	"img",
	"input",
	"label",
	"li",
	"nav",
	"ol",
	"p",
	"select",
	"span",
	"svg",
	"ul"
];
function c0(e, t) {
	return Zt(e, void 0, t === void 0 ? e.props.children : t);
}
function l0(e, t, n) {
	return /* @__PURE__ */ (0, Y.jsx)(dh, {
		...n,
		children: c0(e, t)
	});
}
function u0(e) {
	let t = qt((t, n) => {
		let r = K(17), i, a, o, s;
		r[0] === t ? (i = r[1], a = r[2], o = r[3], s = r[4]) : ({render: o, asChild: i, children: a, ...s} = t, r[0] = t, r[1] = i, r[2] = a, r[3] = o, r[4] = s);
		let c = e;
		if (o && Qt(o)) {
			let e = s, t;
			r[5] !== a || r[6] !== o ? (t = c0(o, a), r[5] = a, r[6] = o, r[7] = t) : t = r[7];
			let i;
			return r[8] !== n || r[9] !== e || r[10] !== t ? (i = /* @__PURE__ */ (0, Y.jsx)(c, {
				...e,
				asChild: !0,
				ref: n,
				children: t
			}), r[8] = n, r[9] = e, r[10] = t, r[11] = i) : i = r[11], i;
		}
		let l = s, u;
		return r[12] !== i || r[13] !== a || r[14] !== n || r[15] !== l ? (u = /* @__PURE__ */ (0, Y.jsx)(c, {
			...l,
			asChild: i,
			ref: n,
			children: a
		}), r[12] = i, r[13] = a, r[14] = n, r[15] = l, r[16] = u) : u = r[16], u;
	});
	return t.displayName = typeof e == "string" ? e : e.displayName ?? e.name ?? "Component", t;
}
function d0(e) {
	let t = u0(k1[e]);
	return t.displayName = `Primitive.${e}`, t;
}
var f0 = s0.reduce((e, t) => (e[t] = d0(t), e), {}), p0 = (e, t, n = []) => {
	let r = qt((e, r) => {
		let i = K(6), a = {}, o = {};
		Object.keys(e).forEach((t) => {
			n.includes(t) ? a[t] = e[t] : o[t] = e[t];
		});
		let s = t(a) ?? void 0, c = f0, l = o.disabled || !s, u = zh(o.onClick, s), d;
		return i[0] !== r || i[1] !== o || i[2] !== c.button || i[3] !== l || i[4] !== u ? (d = /* @__PURE__ */ (0, Y.jsx)(c.button, {
			type: "button",
			...o,
			ref: r,
			disabled: l,
			onClick: u
		}), i[0] = r, i[1] = o, i[2] = c.button, i[3] = l, i[4] = u, i[5] = d) : d = i[5], d;
	});
	return r.displayName = e, r;
}, m0 = (e) => {
	let t = K(4), n = qh(e), r = Wm(h0), i, a;
	t[0] !== n || t[1] !== r ? (i = () => r(n), a = [r, n], t[0] = n, t[1] = r, t[2] = i, t[3] = a) : (i = t[2], a = t[3]), W(i, a);
};
function h0(e) {
	return e.onScrollToBottom;
}
// node_modules/@assistant-ui/react/dist/utils/hooks/useMediaQuery.js
var g0 = () => !1, _0 = () => {}, v0 = (e) => {
	let t = K(4), n;
	t[0] === e ? n = t[1] : (n = (t) => {
		if (typeof window > "u" || e === null || !window.matchMedia) return _0;
		let n = window.matchMedia(e);
		return n.addEventListener("change", t), () => n.removeEventListener("change", t);
	}, t[0] = e, t[1] = n);
	let r = n, i;
	return t[2] === e ? i = t[3] : (i = () => typeof window > "u" || e === null || !window.matchMedia ? !1 : window.matchMedia(e).matches, t[2] = e, t[3] = i), bt(r, i, g0);
}, y0 = $t(void 0), b0 = Object.freeze({ type: "complete" }), x0 = Object.freeze({
	type: "text",
	text: "",
	status: b0
}), S0 = () => J(C0);
function C0(e) {
	return e.part.type !== "text" && e.part.type !== "reasoning" ? x0 : e.part;
}
// node_modules/@assistant-ui/react/dist/utils/smooth/SmoothContext.js
var w0 = $t(null);
function T0(e) {
	let t = tn(w0);
	if (!e?.optional && !t) throw Error("This component must be used within a SmoothContextProvider.");
	return t;
}
var { useSmoothStatus: E0, useSmoothStatusStore: D0 } = Hm(T0, "useSmoothStatus"), O0 = 250, k0 = 5, A0 = class {
	animationFrameId = null;
	lastUpdateTime = 0;
	lastCommitTime = -1e400;
	targetText = "";
	drainMs = O0;
	maxCharIntervalMs = k0;
	maxCharsPerFrame = 1e400;
	minCommitMs = 0;
	currentText;
	setText;
	constructor(e, t) {
		this.currentText = e, this.setText = t;
	}
	start() {
		this.animationFrameId === null && (this.lastUpdateTime = performance.now(), this.animate());
	}
	stop() {
		this.animationFrameId !== null && (cancelAnimationFrame(this.animationFrameId), this.animationFrameId = null);
	}
	animate = () => {
		let e = performance.now(), t = e - this.lastUpdateTime, n = this.targetText.length - this.currentText.length, r = Math.min(this.maxCharIntervalMs, this.drainMs / n), i = Math.min(n, this.maxCharsPerFrame), a = 0;
		for (; t >= r && a < i;) a++, t -= r;
		a === i && i === this.maxCharsPerFrame && (t = 0), this.animationFrameId = a === n ? null : requestAnimationFrame(this.animate), a !== 0 && (this.currentText = this.targetText.slice(0, this.currentText.length + a), this.lastUpdateTime = e - t, (a === n || e - this.lastCommitTime >= this.minCommitMs) && (this.lastCommitTime = e, this.setText(this.currentText)));
	};
}, j0 = Object.freeze({ type: "running" }), M0 = (e, t) => e !== void 0 && e > 0 ? e : t, N0 = (e, t = !1) => {
	let { text: n } = e, r = v0("(prefers-reduced-motion: reduce)"), i = typeof t == "object" && t ? t : void 0, a = t !== !1 && t !== null && !r, o = M0(i?.drainMs, O0), s = M0(i?.maxCharIntervalMs, k0), c = M0(i?.maxCharsPerFrame, 1e400), l = M0(i?.minCommitMs, 0), [u, d] = V(e.status.type === "running" ? "" : n), f = q(), p = J(() => f.part), [m, h] = V(p);
	p === m && n.startsWith(u) || (h(p), d(e.status.type === "running" ? "" : n));
	let g = D0({ optional: !0 }), _ = qh((t) => {
		if (d(t), g) {
			let n = u !== t || e.status.type === "running" ? j0 : e.status;
			Xm(g).setState(n, !0);
		}
	});
	W(() => {
		if (g) {
			let t = a && (u !== n || e.status.type === "running") ? j0 : e.status;
			Xm(g).setState(t, !0);
		}
	}, [
		g,
		a,
		n,
		u,
		e.status
	]);
	let [v] = V(() => new A0(u, _)), [y, b] = V(a);
	a !== y && (b(a), a && p === m && n.startsWith(v.currentText) && d(v.currentText)), W(() => {
		v.drainMs = o, v.maxCharIntervalMs = s, v.maxCharsPerFrame = c, v.minCommitMs = l;
	}, [
		v,
		o,
		s,
		c,
		l
	]);
	let x = H(p);
	return W(() => {
		let t = x.current !== p;
		if (x.current = p, !a) v.stop(), v.currentText = n, v.targetText = n, v.lastCommitTime = -1e400;
		else if (t || !n.startsWith(v.targetText)) e.status.type === "running" ? (v.currentText = "", v.targetText = n, v.lastCommitTime = -1e400, v.start()) : (v.currentText = n, v.targetText = n, v.stop(), _(n));
		else if (v.targetText = n, e.status.type !== "running") {
			if (v.currentText === "") {
				v.currentText = n, v.stop(), _(n);
				return;
			}
			v.start();
		} else v.start();
	}, [
		v,
		a,
		n,
		e.status.type,
		p,
		_
	]), W(() => () => {
		v.stop();
	}, [v]), U(() => a ? {
		...e,
		text: u,
		status: n === u ? e.status : j0
	} : e, [
		a,
		u,
		e,
		n
	]);
}, P0 = Object.freeze({ type: "complete" }), F0 = Object.freeze({
	type: "image",
	image: "",
	status: P0
}), I0 = () => J(L0);
function L0(e) {
	return e.part.type === "image" ? e.part : F0;
}
// node_modules/@assistant-ui/react/dist/primitives/messagePart/MessagePartText.js
var R0 = qt(({ smooth: e = !0, component: t = f0.span, render: n, ...r }, i) => {
	let { text: a, status: o } = N0(S0(), e), s = {
		"data-status": o.type,
		...r,
		ref: i
	};
	return n && Qt(n) ? l0(n, a, s) : /* @__PURE__ */ (0, Y.jsx)(t, {
		...s,
		children: a
	});
});
R0.displayName = "MessagePartPrimitive.Text";
// node_modules/@assistant-ui/react/dist/primitives/messagePart/MessagePartImage.js
var z0 = qt((e, t) => {
	let n = K(4), { image: r } = I0(), i;
	return n[0] !== t || n[1] !== r || n[2] !== e ? (i = /* @__PURE__ */ (0, Y.jsx)(f0.img, {
		src: r,
		...e,
		ref: t
	}), n[0] = t, n[1] = r, n[2] = e, n[3] = i) : i = n[3], i;
});
z0.displayName = "MessagePartPrimitive.Image";
// node_modules/@assistant-ui/react/dist/utils/hooks/useManagedRef.js
var B0 = (e) => {
	let t = K(2), n = H(void 0), r;
	return t[0] === e ? r = t[1] : (r = (t) => {
		n.current &&= (n.current(), void 0), t && (n.current = e(t));
	}, t[0] = e, t[1] = r), r;
}, V0 = (e, t) => {
	let n = e.trim().match(/^(\d+(?:\.\d+)?|\.\d+)(em|px|rem)$/);
	if (!n) return 1e400;
	let r = Number(n[1]), i = n[2];
	return i === "px" ? r : i === "em" ? r * (parseFloat(getComputedStyle(t).fontSize) || 16) : i === "rem" ? r * (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16) : 1e400;
}, H0 = (e) => e.dataset.messageId, U0 = () => {
	let e = document.createElement("div");
	return e.dataset.auiTopAnchorReserve = "", e.style.height = "0px", e.style.flexShrink = "0", e.style.pointerEvents = "none", e.setAttribute("aria-hidden", "true"), e;
}, W0 = (e, t) => {
	let n = `${t}px`;
	return e.style.height !== n && (e.style.height = n, !0);
}, G0 = (e) => {
	let t = window.devicePixelRatio || 1;
	return Math.round(e * t) / t;
}, K0 = () => {
	let e = K(4), t = q(), n;
	e[0] === t.message ? n = e[1] : (n = () => t.message, e[0] = t.message, e[1] = n);
	let r = J(n), i;
	return e[2] === r ? i = e[3] : (i = (e) => {
		let t = !0, n = () => {
			r.setIsHovering(!0);
		}, i = () => {
			r.setIsHovering(!1);
		};
		return e.addEventListener("mouseenter", n), e.addEventListener("mouseleave", i), e.matches(":hover") && queueMicrotask(() => {
			t && r.setIsHovering(!0);
		}), () => {
			t = !1, e.removeEventListener("mouseenter", n), e.removeEventListener("mouseleave", i), r.setIsHovering(!1);
		};
	}, e[2] = r, e[3] = i), B0(i);
}, q0 = () => {
	let e = K(2), t = Wm(ev), n;
	return e[0] === t ? n = e[1] : (n = (e) => e.message.role === "user" && e.message.index > 0 && e.message.index === e.thread.messages.length - 2 && e.thread.messages.at(-1)?.role === "assistant" && (e.message.id === t || e.thread.isRunning), e[0] = t, e[1] = n), J(n);
}, J0 = () => {
	let e = K(2), t = Wm(tv), n;
	return e[0] === t ? n = e[1] : (n = (e) => e.message.isLast && e.message.role === "assistant" && e.message.index >= 1 && e.thread.messages.at(e.message.index - 1)?.role === "user" && (e.message.id === t || e.thread.isRunning), e[0] = t, e[1] = n), J(n);
}, Y0 = (e, t) => {
	let n = K(3), r;
	return n[0] !== e || n[1] !== t ? (r = (n) => {
		if (e) return t.getState().registerAnchorElement(n);
	}, n[0] = e, n[1] = t, n[2] = r) : r = n[2], B0(r);
}, X0 = (e) => {
	let t = K(3), { active: n, threadViewportStore: r } = e, i;
	return t[0] !== n || t[1] !== r ? (i = (e) => {
		if (!n) return;
		let t = r.getState(), i = t.topAnchorMessageClamp;
		return t.registerAnchorTargetElement(e, {
			tallerThan: V0(i.tallerThan, e),
			visibleHeight: V0(i.visibleHeight, e)
		});
	}, t[0] = n, t[1] = r, t[2] = i) : i = t[2], B0(i);
}, Z0 = (e) => {
	let t = K(7), n, r;
	t[0] === e ? (n = t[1], r = t[2]) : ({forwardedRef: n, ...r} = e, t[0] = e, t[1] = n, t[2] = r);
	let i = K0(), a = sh(n, i), o = J(nv), s;
	return t[3] !== o || t[4] !== r || t[5] !== a ? (s = /* @__PURE__ */ (0, Y.jsx)(f0.div, {
		...r,
		ref: a,
		"data-message-id": o
	}), t[3] = o, t[4] = r, t[5] = a, t[6] = s) : s = t[6], s;
}, Q0 = (e) => {
	let t = K(13), n, r, i;
	t[0] === e ? (n = t[1], r = t[2], i = t[3]) : ({forwardedRef: n, threadViewportStore: i, ...r} = e, t[0] = e, t[1] = n, t[2] = r, t[3] = i);
	let a = K0(), o = q0(), s = J0(), c = Y0(o, i), l;
	t[4] !== s || t[5] !== i ? (l = {
		active: s,
		threadViewportStore: i
	}, t[4] = s, t[5] = i, t[6] = l) : l = t[6];
	let u = X0(l), d = sh(n, a, c, u), f = J(rv), p = o ? "" : void 0, m = s ? "" : void 0, h;
	return t[7] !== f || t[8] !== r || t[9] !== d || t[10] !== p || t[11] !== m ? (h = /* @__PURE__ */ (0, Y.jsx)(f0.div, {
		...r,
		ref: d,
		"data-message-id": f,
		"data-aui-top-anchor-user": p,
		"data-aui-top-anchor-target": m
	}), t[7] = f, t[8] = r, t[9] = d, t[10] = p, t[11] = m, t[12] = h) : h = t[12], h;
}, $0 = qt((e, t) => {
	let n = K(7), r = Gm();
	if (r.getState().turnAnchor === "top") {
		let i;
		return n[0] !== t || n[1] !== e || n[2] !== r ? (i = /* @__PURE__ */ (0, Y.jsx)(Q0, {
			...e,
			forwardedRef: t,
			threadViewportStore: r
		}), n[0] = t, n[1] = e, n[2] = r, n[3] = i) : i = n[3], i;
	}
	let i;
	return n[4] !== t || n[5] !== e ? (i = /* @__PURE__ */ (0, Y.jsx)(Z0, {
		...e,
		forwardedRef: t
	}), n[4] = t, n[5] = e, n[6] = i) : i = n[6], i;
});
$0.displayName = "MessagePrimitive.Root";
function ev(e) {
	return e.topAnchorTurn?.anchorId;
}
function tv(e) {
	return e.topAnchorTurn?.targetId;
}
function nv(e) {
	return e.message.id;
}
function rv(e) {
	return e.message.id;
}
// node_modules/@assistant-ui/react/dist/primitives/message/MessageParts.js
var iv = {
	...Op,
	Text: () => /* @__PURE__ */ (0, Y.jsxs)("p", {
		style: { whiteSpace: "pre-line" },
		children: [/* @__PURE__ */ (0, Y.jsx)(R0, {}), /* @__PURE__ */ (0, Y.jsx)(Om, { children: /* @__PURE__ */ (0, Y.jsx)("span", {
			style: { fontFamily: "revert" },
			children: " ●"
		}) })]
	}),
	Image: () => /* @__PURE__ */ (0, Y.jsx)(z0, {})
}, av = (e) => {
	let t = K(10);
	if ("children" in e) {
		let n;
		return t[0] === e.children ? n = t[1] : (n = /* @__PURE__ */ (0, Y.jsx)(Wp, { children: e.children }), t[0] = e.children, t[1] = n), n;
	}
	let n, r;
	t[2] === e ? (n = t[3], r = t[4]) : ({components: n, ...r} = e, t[2] = e, t[3] = n, t[4] = r);
	let i;
	t[5] === n ? i = t[6] : (i = n ? {
		...n,
		Text: n.Text ?? iv.Text,
		Image: n.Image ?? iv.Image
	} : iv, t[5] = n, t[6] = i);
	let a = i, o;
	return t[7] !== r || t[8] !== a ? (o = /* @__PURE__ */ (0, Y.jsx)(Wp, {
		components: a,
		...r
	}), t[7] = r, t[8] = a, t[9] = o) : o = t[9], o;
};
av.displayName = "MessagePrimitive.Parts";
// node_modules/@assistant-ui/react/dist/primitives/message/MessageIf.js
var ov = (e) => {
	let t = K(12), n;
	return t[0] !== e.assistant || t[1] !== e.copied || t[2] !== e.hasAttachments || t[3] !== e.hasBranches || t[4] !== e.hasContent || t[5] !== e.last || t[6] !== e.lastOrHover || t[7] !== e.speaking || t[8] !== e.submittedFeedback || t[9] !== e.system || t[10] !== e.user ? (n = (t) => {
		let { role: n, attachments: r, parts: i, branchCount: a, isLast: o, speech: s, isCopied: c, isHovering: l } = t.message;
		return !(e.hasBranches === !0 && a < 2 || e.user === !0 && n !== "user" || e.user === !1 && n === "user" || e.assistant === !0 && n !== "assistant" || e.assistant === !1 && n === "assistant" || e.system === !0 && n !== "system" || e.system === !1 && n === "system" || e.lastOrHover === !0 && !l && !o || e.last !== void 0 && e.last !== o || e.copied === !0 && !c || e.copied === !1 && c || e.speaking === !0 && s == null || e.speaking === !1 && s != null || e.hasAttachments === !0 && (n !== "user" || !r?.length) || e.hasAttachments === !1 && n === "user" && r?.length || e.hasContent === !0 && i.length === 0 || e.hasContent === !1 && i.length > 0 || e.submittedFeedback !== void 0 && (t.message.metadata.submittedFeedback?.type ?? null) !== e.submittedFeedback);
	}, t[0] = e.assistant, t[1] = e.copied, t[2] = e.hasAttachments, t[3] = e.hasBranches, t[4] = e.hasContent, t[5] = e.last, t[6] = e.lastOrHover, t[7] = e.speaking, t[8] = e.submittedFeedback, t[9] = e.system, t[10] = e.user, t[11] = n) : n = t[11], J(n);
}, sv = (e) => {
	let t = K(3), n, r;
	return t[0] === e ? (n = t[1], r = t[2]) : ({children: n, ...r} = e, t[0] = e, t[1] = n, t[2] = r), ov(r) ? n : null;
};
sv.displayName = "MessagePrimitive.If";
// node_modules/@assistant-ui/react/dist/primitives/message/MessageError.js
var cv = (e) => {
	let { children: t } = e;
	return Bm() === void 0 ? null : t;
};
cv.displayName = "MessagePrimitive.Error";
// node_modules/@assistant-ui/react/dist/primitives/message/MessagePartsGrouped.js
var lv = (e) => {
	let t = /* @__PURE__ */ new Map();
	for (let n = 0; n < e.length; n++) {
		let r = e[n]?.parentId ?? n, i = t.get(r) ?? [];
		i.push(n), t.set(r, i);
	}
	let n = [];
	for (let [e, r] of t) {
		let t = typeof e == "string" ? e : void 0;
		n.push({
			groupKey: t,
			indices: r
		});
	}
	return n;
}, uv = (e) => {
	let t = K(9), n = J(vv), r;
	e: {
		if (n.length === 0) {
			let e;
			t[0] === Symbol.for("react.memo_cache_sentinel") ? (e = [], t[0] = e) : e = t[0], r = e;
			break e;
		}
		let i;
		t[1] !== e || t[2] !== n ? (i = e(n), t[1] = e, t[2] = n, t[3] = i) : i = t[3], r = i;
	}
	let i = r, a;
	t[4] === n ? a = t[5] : (a = Ps(n), t[4] = n, t[5] = a);
	let o;
	return t[6] !== i || t[7] !== a ? (o = {
		groups: i,
		partKeys: a
	}, t[6] = i, t[7] = a, t[8] = o) : o = t[8], o;
}, dv = {
	Text: () => /* @__PURE__ */ (0, Y.jsxs)("p", {
		style: { whiteSpace: "pre-line" },
		children: [/* @__PURE__ */ (0, Y.jsx)(R0, {}), /* @__PURE__ */ (0, Y.jsx)(Om, { children: /* @__PURE__ */ (0, Y.jsx)("span", {
			style: { fontFamily: "revert" },
			children: " ●"
		}) })]
	}),
	Reasoning: () => null,
	Source: () => null,
	Image: () => /* @__PURE__ */ (0, Y.jsx)(z0, {}),
	File: () => null,
	Unstable_Audio: () => null,
	Group: ({ children: e }) => e
}, fv = Jt((e) => {
	let t = K(5), { partIndex: n, components: r } = e, i;
	t[0] === r ? i = t[1] : (i = /* @__PURE__ */ (0, Y.jsx)(kp, { components: r }), t[0] = r, t[1] = i);
	let a;
	return t[2] !== n || t[3] !== i ? (a = /* @__PURE__ */ (0, Y.jsx)(jf, {
		index: n,
		children: i
	}), t[2] = n, t[3] = i, t[4] = a) : a = t[4], a;
}, (e, t) => e.partIndex === t.partIndex && e.components?.Text === t.components?.Text && e.components?.Reasoning === t.components?.Reasoning && e.components?.Source === t.components?.Source && e.components?.Image === t.components?.Image && e.components?.File === t.components?.File && e.components?.Unstable_Audio === t.components?.Unstable_Audio && e.components?.tools === t.components?.tools && e.components?.data === t.components?.data), pv = (e) => {
	let t = K(6), { status: n, component: r } = e, i = n.type === "running", a;
	t[0] !== r || t[1] !== n ? (a = /* @__PURE__ */ (0, Y.jsx)(r, {
		type: "text",
		text: "",
		status: n
	}), t[0] = r, t[1] = n, t[2] = a) : a = t[2];
	let o;
	return t[3] !== i || t[4] !== a ? (o = /* @__PURE__ */ (0, Y.jsx)(Nf, {
		text: "",
		isRunning: i,
		children: a
	}), t[3] = i, t[4] = a, t[5] = o) : o = t[5], o;
}, mv = Object.freeze({ type: "complete" }), hv = Jt((e) => {
	let t = K(6), { components: n } = e, r = J(yv);
	if (n?.Empty) {
		let e;
		return t[0] !== n.Empty || t[1] !== r ? (e = /* @__PURE__ */ (0, Y.jsx)(n.Empty, { status: r }), t[0] = n.Empty, t[1] = r, t[2] = e) : e = t[2], e;
	}
	let i = n?.Text ?? dv.Text, a;
	return t[3] !== r || t[4] !== i ? (a = /* @__PURE__ */ (0, Y.jsx)(pv, {
		status: r,
		component: i
	}), t[3] = r, t[4] = i, t[5] = a) : a = t[5], a;
}, (e, t) => e.components?.Empty === t.components?.Empty && e.components?.Text === t.components?.Text), gv = (e) => {
	let t = K(21), { groupingFunction: n, components: r } = e, i = J(bv), { groups: a, partKeys: o } = uv(n), s;
	e: {
		if (i === 0) {
			let e;
			t[0] === r ? e = t[1] : (e = /* @__PURE__ */ (0, Y.jsx)(hv, { components: r }), t[0] = r, t[1] = e), s = e;
			break e;
		}
		let e = r?.Text ?? dv.Text, n = r?.Reasoning ?? dv.Reasoning, c = r?.Image ?? dv.Image, l = r?.Source ?? dv.Source, u = r?.File ?? dv.File, d = r?.Unstable_Audio ?? dv.Unstable_Audio, f;
		t[2] !== r || t[3] !== e || t[4] !== n || t[5] !== c || t[6] !== l || t[7] !== u || t[8] !== d ? (f = {
			...r,
			Text: e,
			Reasoning: n,
			Image: c,
			Source: l,
			File: u,
			Unstable_Audio: d
		}, t[2] = r, t[3] = e, t[4] = n, t[5] = c, t[6] = l, t[7] = u, t[8] = d, t[9] = f) : f = t[9];
		let p = f, m;
		if (t[10] !== r?.Group || t[11] !== p || t[12] !== a || t[13] !== o) {
			let e;
			t[15] !== r?.Group || t[16] !== p || t[17] !== o ? (e = (e, t) => {
				let n = r?.Group ?? dv.Group, i = o[e.indices[0]];
				return /* @__PURE__ */ (0, Y.jsx)(n, {
					groupKey: e.groupKey,
					indices: e.indices,
					children: e.indices.map((e) => /* @__PURE__ */ (0, Y.jsx)(fv, {
						partIndex: e,
						components: p
					}, o[e]))
				}, JSON.stringify([
					"group",
					e.groupKey ?? null,
					i?.includes(":") ? `id:${i}` : t
				]));
			}, t[15] = r?.Group, t[16] = p, t[17] = o, t[18] = e) : e = t[18], m = a.map(e), t[10] = r?.Group, t[11] = p, t[12] = a, t[13] = o, t[14] = m;
		} else m = t[14];
		s = m;
	}
	let c = s, l;
	return t[19] === c ? l = t[20] : (l = /* @__PURE__ */ (0, Y.jsx)(Y.Fragment, { children: c }), t[19] = c, t[20] = l), l;
};
gv.displayName = "MessagePrimitive.Unstable_PartsGrouped";
var _v = (e) => {
	let t = K(6), n, r;
	t[0] === e ? (n = t[1], r = t[2]) : ({components: n, ...r} = e, t[0] = e, t[1] = n, t[2] = r);
	let i;
	return t[3] !== n || t[4] !== r ? (i = /* @__PURE__ */ (0, Y.jsx)(gv, {
		...r,
		components: n,
		groupingFunction: lv
	}), t[3] = n, t[4] = r, t[5] = i) : i = t[5], i;
};
_v.displayName = "MessagePrimitive.Unstable_PartsGroupedByParentId";
function vv(e) {
	return e.message.parts;
}
function yv(e) {
	return e.message.status ?? mv;
}
function bv(e) {
	return e.message.parts.length;
}
// node_modules/@assistant-ui/react/dist/primitives/message.js
var xv = /* @__PURE__ */ j1({
	AttachmentByIndex: () => wm,
	Attachments: () => Em,
	Content: () => av,
	Error: () => cv,
	GenerativeUI: () => bp,
	GroupedParts: () => fm,
	If: () => sv,
	PartByIndex: () => Ap,
	Parts: () => av,
	Quote: () => xm,
	Root: () => $0,
	Unstable_PartsGrouped: () => gv,
	Unstable_PartsGroupedByParentId: () => _v
}), Sv = ({ autoScroll: e, scrollToBottomOnRunStart: t = !0, scrollToBottomOnInitialize: n = !0, scrollToBottomOnThreadSwitch: r = !0 }) => {
	let i = q(), a = H(null), o = J((e) => e.thread.messages.length > 0), s = J((e) => e.thread.messages[0]?.id), c = J((e) => e.optional.threadListItem?.id), l = J((e) => e.thread.isRunning), u = Gm(), d = Jm(u), { controller: f } = d;
	St(() => {
		d.getOptions = () => {
			let i = u.getState();
			return {
				autoScroll: e ?? i.turnAnchor !== "top",
				holdFollow: l && i.turnAnchor === "top" && i.element.viewport === a.current && i.element.anchor !== null,
				scrollToBottomOnInitialize: n,
				scrollToBottomOnRunStart: t && i.turnAnchor !== "top",
				scrollToBottomOnThreadSwitch: r
			};
		};
	});
	let p = H({
		threadId: c,
		firstMessageId: s
	});
	return nh(() => {
		let e = p.current;
		if (p.current = {
			threadId: c,
			firstMessageId: s
		}, e.threadId !== c) return;
		let t = e.firstMessageId;
		t !== void 0 && t !== s && i.thread.getState().messages.some((e, n) => n > 0 && e.id === t) && f.messagesPrepended(t);
	}, [
		i,
		f,
		s,
		c
	]), nh(() => {
		f.setHasMessages(o);
	}, [
		f,
		o,
		n
	]), m0(({ behavior: e }) => f.scrollToBottom(e)), Cf("thread.runStart", () => f.runStarted()), W(() => {
		if (i.optional.threads) return i.on("threads.selectionChanged", () => f.threadSwitched());
	}, [i, f]), B0(_t((e) => {
		a.current = e;
		let t = f.attach(e);
		return () => {
			t(), a.current = null;
		};
	}, [f]));
}, Cv = /* @__PURE__ */ new WeakMap(), wv = qt((e, t) => {
	let n = K(9), r = q(), i = H(null), a = sh(t, i), o;
	n[0] === e ? o = n[1] : (o = (t) => {
		t.key === "Escape" && i.current && Cv.set(t.nativeEvent, i.current), e.onKeyDown?.(t);
	}, n[0] = e, n[1] = o);
	let s = o, c, l;
	n[2] === r ? (c = n[3], l = n[4]) : (c = () => {
		let e = (e) => {
			if (e.key !== "Escape" || Fs(e) || e.defaultPrevented || r.thread.source === null) return;
			let t = Cv.get(e) ?? e.composedPath().find(Tv);
			if (!(t && t !== i.current) && r.thread.getState().speech != null) {
				e.preventDefault();
				try {
					r.thread.stopSpeaking();
				} catch (e) {
					let t = e;
					if (!(t instanceof Error) || t.message !== "No message is being spoken") throw t;
				}
			}
		};
		return document.addEventListener("keydown", e), () => {
			document.removeEventListener("keydown", e);
		};
	}, l = [r], n[2] = r, n[3] = c, n[4] = l), W(c, l);
	let u;
	return n[5] !== a || n[6] !== s || n[7] !== e ? (u = /* @__PURE__ */ (0, Y.jsx)(y0.Provider, {
		value: i,
		children: /* @__PURE__ */ (0, Y.jsx)(f0.div, {
			...e,
			"data-aui-thread-root": "",
			ref: a,
			onKeyDown: s
		})
	}), n[5] = a, n[6] = s, n[7] = e, n[8] = u) : u = n[8], u;
});
wv.displayName = "ThreadPrimitive.Root";
function Tv(e) {
	return e instanceof Element && e.hasAttribute("data-aui-thread-root");
}
// node_modules/@assistant-ui/react/dist/primitives/thread/ThreadEmpty.js
var Ev = (e) => {
	let { children: t } = e;
	return J(Dv) ? t : null;
};
Ev.displayName = "ThreadPrimitive.Empty";
function Dv(e) {
	return e.thread.isEmpty;
}
// node_modules/@assistant-ui/react/dist/primitives/thread/ThreadIf.js
var Ov = (e) => {
	let t = K(4), n;
	return t[0] !== e.disabled || t[1] !== e.empty || t[2] !== e.running ? (n = (t) => !(e.empty === !0 && !t.thread.isEmpty || e.empty === !1 && t.thread.isEmpty || e.running === !0 && !t.thread.isRunning || e.running === !1 && t.thread.isRunning || e.disabled === !0 && !t.thread.isDisabled || e.disabled === !1 && t.thread.isDisabled), t[0] = e.disabled, t[1] = e.empty, t[2] = e.running, t[3] = n) : n = t[3], J(n);
}, kv = (e) => {
	let t = K(3), n, r;
	return t[0] === e ? (n = t[1], r = t[2]) : ({children: n, ...r} = e, t[0] = e, t[1] = n, t[2] = r), Ov(r) ? n : null;
};
kv.displayName = "ThreadPrimitive.If";
// node_modules/@assistant-ui/react/dist/utils/hooks/useSizeHandle.js
var Av = (e, t) => {
	let n = K(3), r;
	return n[0] !== t || n[1] !== e ? (r = (n) => {
		if (!e) return;
		let r = () => t ? t(n) : n.offsetHeight, i = e(r), a = () => {
			let e = r();
			i.setHeight(e);
		}, o = new ResizeObserver(a);
		o.observe(n);
		let s = new MutationObserver(a);
		return s.observe(n, {
			attributes: !0,
			attributeFilter: ["class", "style"]
		}), window.addEventListener("resize", a), a(), () => {
			o.disconnect(), s.disconnect(), window.removeEventListener("resize", a), i.unregister();
		};
	}, n[0] = t, n[1] = e, n[2] = r) : r = n[2], B0(r);
}, jv = (e) => {
	let t = 0, n = e;
	for (; n;) t += n.offsetTop, n = n.offsetParent;
	return t;
}, Mv = (e, t) => {
	let n = 0, r = e;
	for (; r && r !== t;) n += r.offsetTop, r = r.offsetParent;
	return r === t ? n : jv(e) - jv(t);
}, Nv = ({ viewport: e, anchor: t, tallerThan: n, visibleHeight: r }) => {
	let i = Mv(t, e), a = t.offsetHeight;
	return i + Math.max(0, a - (a <= n ? a : r));
}, Pv = ({ scrollHeight: e, ...t }) => {
	let { viewport: n } = t, r = Nv(t) + n.clientHeight;
	return Math.max(0, r - e);
}, Fv = ({ viewport: e, reserve: t, ...n }) => Pv({
	viewport: e,
	...n,
	scrollHeight: e.scrollHeight - t.offsetHeight
}), Iv = (e) => {
	let t = new ResizeObserver(e), n = new MutationObserver(e), r = null, i = null, a = null, o = () => {
		t.disconnect(), n.disconnect(), r = null, i = null, a = null;
	};
	return {
		target: (e, s, c) => {
			(r !== e || i !== s || a !== c) && (o(), t.observe(e), t.observe(s), t.observe(c), n.observe(c, {
				childList: !0,
				subtree: !0,
				characterData: !0
			}), r = e, i = s, a = c);
		},
		disconnect: o
	};
}, Lv = (e) => {
	let t = null;
	return {
		schedule: () => {
			t === null && (t = requestAnimationFrame(() => {
				t = null, e();
			}));
		},
		cancel: () => {
			t !== null && (cancelAnimationFrame(t), t = null);
		}
	};
}, Rv = (e) => {
	let t = null, n, r = null, i = 0, a = null, o = !1, s = null, c = () => {
		a = null, s = null;
	}, l = () => s !== null && Math.abs(i - s) <= 1, u = () => {
		let e = r;
		if (!e) return;
		let t = e.scrollTop, n = Math.max(0, e.scrollHeight - e.clientHeight);
		t < i && i > n + 1 && Math.abs(t - n) <= 1 && l() && !o && (a ??= i, p.schedule()), i = t;
	}, d = (e) => {
		r !== e && (r && r.removeEventListener("scroll", u), r = e, o = !1, c(), e && (e.addEventListener("scroll", u, { passive: !0 }), i = e.scrollTop));
	};
	function f() {
		let r = e.getState(), { viewport: i, anchor: l, target: u } = r.element, f = r.targetConfig;
		if (d(r.turnAnchor === "top" ? i : null), r.turnAnchor !== "top" || !i) {
			m.disconnect(), c(), t && (W0(t, 0), t.remove());
			return;
		}
		if (!l && !u && !f && r.topAnchorTurn) {
			m.disconnect(), c(), t?.parentElement && t.parentElement.lastElementChild !== t && t.parentElement.append(t);
			return;
		}
		if (!l || !u || !f) {
			m.disconnect(), c(), t && (W0(t, 0), t.remove());
			return;
		}
		if (t ??= U0(), (t.parentElement !== u.parentElement || t.previousElementSibling !== u) && u.after(t), m.target(i, l, u), W0(t, Fv({
			viewport: i,
			anchor: l,
			reserve: t,
			...f
		}))) {
			p.schedule();
			return;
		}
		let h = H0(l), g = G0(Nv({
			viewport: i,
			anchor: l,
			...f
		}));
		if (h === void 0 || h !== n) a = null, o = !1, Math.abs(i.scrollTop - g) > 1 && i.scrollTo({
			top: g,
			behavior: "smooth"
		}), h !== void 0 && (n = h);
		else if (a !== null && s !== null) {
			let e = G0(a + (g - s));
			a = null, o = !0, Math.abs(i.scrollTop - e) > 1 && i.scrollTo({
				top: e,
				behavior: "instant"
			});
		}
		s = g;
	}
	let p = Lv(f), m = Iv(p.schedule);
	p.schedule();
	let h = e.subscribe(p.schedule);
	return () => {
		p.cancel(), h(), m.disconnect(), d(null), t?.remove();
	};
}, zv = (e) => {
	let t = K(4), n = Gm(), r, i;
	t[0] !== e || t[1] !== n ? (r = () => {
		if (e) return Rv(n);
	}, i = [e, n], t[0] = e, t[1] = n, t[2] = r, t[3] = i) : (r = t[2], i = t[3]), nh(r, i);
}, Bv = (e, t) => {
	if (!e) return !1;
	let n = t.findIndex((t) => t.id === e.targetId);
	return n < 1 ? !1 : t[n - 1]?.id === e.anchorId && t.slice(n + 1).every((e) => e.role === "user");
}, Vv = ({ isRunning: e, messages: t }) => {
	if (!e) return null;
	let n = t.at(-1), r = t.at(-2);
	return r?.role !== "user" || n?.role !== "assistant" ? null : {
		anchorId: r.id,
		targetId: n.id
	};
}, Hv = (e) => Vv(e)?.anchorId, Uv = (e) => Vv(e)?.targetId, Wv = () => Av(Wm(Yv), Xv), Gv = () => B0(Wm(Zv)), Kv = (e) => {
	let t = K(19), n = Gm(), r;
	t[0] === e ? r = t[1] : (r = (t) => {
		if (e) return Hv(t.thread);
	}, t[0] = e, t[1] = r);
	let i = J(r), a;
	t[2] === e ? a = t[3] : (a = (t) => {
		if (e) return Uv(t.thread);
	}, t[2] = e, t[3] = a);
	let o = J(a), s = Wm(Qv), c;
	e: {
		if (!i || !o) {
			c = null;
			break e;
		}
		let e;
		t[4] !== i || t[5] !== o ? (e = {
			anchorId: i,
			targetId: o
		}, t[4] = i, t[5] = o, t[6] = e) : e = t[6], c = e;
	}
	let l = c, u;
	t[7] !== e || t[8] !== s ? (u = (t) => e && !!s && Bv(s, t.thread.messages), t[7] = e, t[8] = s, t[9] = u) : u = t[9];
	let d = J(u), f, p;
	t[10] !== n || t[11] !== s || t[12] !== d ? (f = () => {
		s && !d && n.getState().setTopAnchorTurn(null);
	}, p = [
		n,
		s,
		d
	], t[10] = n, t[11] = s, t[12] = d, t[13] = f, t[14] = p) : (f = t[13], p = t[14]), nh(f, p);
	let m, h;
	t[15] !== l || t[16] !== n ? (m = () => {
		if (!l) return;
		let e = n.getState(), t = e.topAnchorTurn;
		(t?.anchorId !== l.anchorId || t.targetId !== l.targetId) && e.setTopAnchorTurn(l);
	}, h = [l, n], t[15] = l, t[16] = n, t[17] = m, t[18] = h) : (m = t[17], h = t[18]), nh(m, h);
}, qv = qt((e, t) => {
	let n = K(18), r, i, a, o, s, c;
	n[0] === e ? (r = n[1], i = n[2], a = n[3], o = n[4], s = n[5], c = n[6]) : ({autoScroll: r, scrollToBottomOnRunStart: s, scrollToBottomOnInitialize: o, scrollToBottomOnThreadSwitch: c, children: i, ...a} = e, n[0] = e, n[1] = r, n[2] = i, n[3] = a, n[4] = o, n[5] = s, n[6] = c);
	let l;
	n[7] !== r || n[8] !== o || n[9] !== s || n[10] !== c ? (l = {
		autoScroll: r,
		scrollToBottomOnRunStart: s,
		scrollToBottomOnInitialize: o,
		scrollToBottomOnThreadSwitch: c
	}, n[7] = r, n[8] = o, n[9] = s, n[10] = c, n[11] = l) : l = n[11];
	let u = Sv(l), d = Wv(), f = Gv(), p = Gm(), m;
	n[12] === p ? m = n[13] : (m = p.getState(), n[12] = p, n[13] = m);
	let h = m.turnAnchor === "top";
	Kv(h), zv(h);
	let g = sh(t, u, d, f), _;
	return n[14] !== i || n[15] !== g || n[16] !== a ? (_ = /* @__PURE__ */ (0, Y.jsx)(f0.div, {
		...a,
		ref: g,
		children: i
	}), n[14] = i, n[15] = g, n[16] = a, n[17] = _) : _ = n[17], _;
});
qv.displayName = "ThreadPrimitive.ViewportScrollable";
var Jv = qt((e, t) => {
	let n = K(13), r, i, a;
	n[0] === e ? (r = n[1], i = n[2], a = n[3]) : ({turnAnchor: a, topAnchorMessageClamp: i, ...r} = e, n[0] = e, n[1] = r, n[2] = i, n[3] = a);
	let o;
	n[4] !== i || n[5] !== a ? (o = {
		turnAnchor: a,
		topAnchorMessageClamp: i
	}, n[4] = i, n[5] = a, n[6] = o) : o = n[6];
	let s;
	n[7] !== r || n[8] !== t ? (s = /* @__PURE__ */ (0, Y.jsx)(qv, {
		...r,
		ref: t
	}), n[7] = r, n[8] = t, n[9] = s) : s = n[9];
	let c;
	return n[10] !== o || n[11] !== s ? (c = /* @__PURE__ */ (0, Y.jsx)(Qm, {
		options: o,
		children: s
	}), n[10] = o, n[11] = s, n[12] = c) : c = n[12], c;
});
Jv.displayName = "ThreadPrimitive.Viewport";
function Yv(e) {
	return e.registerViewport;
}
function Xv(e) {
	return e.clientHeight;
}
function Zv(e) {
	return e.registerViewportElement;
}
function Qv(e) {
	return e.topAnchorTurn;
}
// node_modules/@assistant-ui/react/dist/primitives/thread/ThreadViewportFooter.js
var $v = qt((e, t) => {
	let n = K(3), r = sh(t, Av(Wm(ey), ty)), i;
	return n[0] !== e || n[1] !== r ? (i = /* @__PURE__ */ (0, Y.jsx)(f0.div, {
		...e,
		ref: r
	}), n[0] = e, n[1] = r, n[2] = i) : i = n[2], i;
});
$v.displayName = "ThreadPrimitive.ViewportFooter";
function ey(e) {
	return e.registerContentInset;
}
function ty(e) {
	let t = parseFloat(getComputedStyle(e).marginTop) || 0;
	return e.offsetHeight + t;
}
var ny = p0("ThreadPrimitive.ScrollToBottom", (e) => {
	let t = K(5), n;
	t[0] === e ? n = t[1] : (n = e === void 0 ? {} : e, t[0] = e, t[1] = n);
	let { behavior: r } = n, i = Wm(ry), a = Gm(), o;
	return t[2] !== r || t[3] !== a ? (o = () => {
		a.getState().scrollToBottom({ behavior: r });
	}, t[2] = r, t[3] = a, t[4] = o) : o = t[4], i ? null : o;
}, ["behavior"]);
function ry(e) {
	return e.isAtBottom;
}
var iy = p0("ThreadPrimitive.LoadEarlier", () => {
	let e = K(2), t = q(), n = J(ay), r;
	return e[0] === t.thread ? r = e[1] : (r = () => {
		t.thread.loadEarlier();
	}, e[0] = t.thread, e[1] = r), n ? r : null;
});
function ay(e) {
	return e.thread.hasEarlier;
}
var oy = p0("ThreadPrimitive.Suggestion", (e) => {
	let t = K(4), { prompt: n, send: r, clearComposer: i, autoSend: a } = e, o = r ?? a ?? !1, s;
	t[0] !== i || t[1] !== n || t[2] !== o ? (s = {
		prompt: n,
		send: o,
		clearComposer: i
	}, t[0] = i, t[1] = n, t[2] = o, t[3] = s) : s = t[3];
	let { disabled: c, trigger: l } = Rm(s);
	return c ? null : l;
}, [
	"prompt",
	"send",
	"clearComposer",
	"autoSend",
	"method"
]), sy = /* @__PURE__ */ j1({
	Empty: () => Ev,
	If: () => kv,
	LoadEarlier: () => iy,
	MessageByIndex: () => op,
	Messages: () => up,
	Root: () => wv,
	Row: () => ym,
	ScrollToBottom: () => ny,
	Suggestion: () => oy,
	SuggestionByIndex: () => jm,
	Suggestions: () => Pm,
	Unstable_MessageById: () => sp,
	Viewport: () => Jv,
	ViewportFooter: () => $v,
	ViewportProvider: () => Qm
}), cy = (e) => (e.match(/\d+[xX]\d+|[A-Z]?[a-z]+|[A-Z]|\d+/g) ?? []).join("-").toLowerCase();
// node_modules/lucide-react/dist/esm/shared/src/utils/toLucideIconData.mjs
function ly(e, t, n = []) {
	if (t == null) throw Error("[lucide]: iconNode is required when icon name is used");
	return {
		name: cy(e),
		size: 24,
		node: t,
		...n.length > 0 ? { aliases: n } : {}
	};
}
// node_modules/lucide-react/dist/esm/shared/src/utils/toCamelCase.mjs
var uy = (e) => {
	let t = "", n = !1;
	for (let r of e) r === "-" || r === "_" || r <= " " ? n = t.length > 0 : (t.length === 0 ? t += r.toLowerCase() : t += n ? r.toUpperCase() : r, n = !1);
	return t;
}, dy = (e) => {
	let t = uy(e);
	return t.charAt(0).toUpperCase() + t.slice(1);
}, fy = (...e) => {
	let t = /* @__PURE__ */ new Set();
	for (let n of e) if (typeof n == "string") for (let e of n.split(/\s+/)) e && t.add(e);
	return [...t].join(" ");
}, py = {
	xmlns: "http://www.w3.org/2000/svg",
	width: 24,
	height: 24,
	viewBox: "0 0 24 24",
	fill: "none",
	stroke: "currentColor",
	"stroke-width": 2,
	"stroke-linecap": "round",
	"stroke-linejoin": "round"
};
// node_modules/lucide-react/dist/esm/shared/src/build/buildLucideIconNode.mjs
function my(e) {
	return e != null;
}
function hy(e, t = {}) {
	let n = t.attributeNames ?? {}, r = (e) => n[e] ?? e, i = e.size ?? e.width ?? py.width, a = e.size ?? e.height ?? py.height, o = e.aliases?.filter((e) => typeof e == "string" && e.trim() !== "").map((e) => `lucide-${e}`) ?? [], s = [...e.name ? [`lucide-${e.name}`] : [], ...o], c = t.className?.split(" ").filter(Boolean) ?? [], l = t.includeDefaultClasses === !1 ? fy(...c) : fy("lucide", ...s, ...c), u = t.strokeWidth ?? py["stroke-width"];
	if (t.absoluteStrokeWidth) {
		let n = Number(u) * Number(e.size ?? e.width ?? py.width) / Number(t.size ?? t.width ?? py.width);
		Number.isFinite(n) && (u = n);
	}
	return [
		"svg",
		{
			...Object.entries(py).reduce((e, [t, n]) => (e[r(t)] = n, e), {}),
			..."color" in t && t.color && { [r("stroke")]: t.color },
			..."size" in t && my(t.size) && {
				[r("width")]: t.size,
				[r("height")]: t.size
			},
			..."width" in t && my(t.width) && { [r("width")]: t.width },
			..."height" in t && my(t.height) && { [r("height")]: t.height },
			[r("stroke-width")]: u,
			...l && { [r("class")]: l },
			[r("viewBox")]: `0 0 ${i} ${a}`,
			...t.hasA11yProp === !1 ? { [r("aria-hidden")]: "true" } : {},
			..."attributes" in t && t.attributes
		},
		e.node.map((e) => {
			let [n, i, a] = e, o = t.nonScalingStroke ? {
				[r("vector-effect")]: "non-scaling-stroke",
				...i
			} : i;
			return a ? [
				n,
				o,
				a
			] : [n, o];
		})
	];
}
// node_modules/lucide-react/dist/esm/shared/src/build/buildLucideIconForReact.mjs
function gy(e, t = {}) {
	return hy(e, {
		...t,
		attributeNames: {
			...t.attributeNames,
			class: "className",
			"stroke-width": "strokeWidth",
			"stroke-linecap": "strokeLinecap",
			"stroke-linejoin": "strokeLinejoin",
			"vector-effect": "vectorEffect"
		}
	});
}
// node_modules/lucide-react/dist/esm/shared/src/utils/hasA11yProp.mjs
var _y = (e) => {
	if (typeof e != "object" || !e) return !1;
	for (let t in e) if (Object.prototype.hasOwnProperty.call(e, t) && (t.startsWith("aria-") || t === "role" || t === "title") && e[t] != null) return !0;
	return !1;
}, vy = (0, c.createContext)({}), yy = () => (0, c.useContext)(vy), by = (0, c.forwardRef)(({ color: e, size: t, width: n, height: r, strokeWidth: i, absoluteStrokeWidth: a, nonScalingStroke: o, className: s = "", children: l, iconNode: u = [], icon: d = {
	node: u,
	aliases: [],
	size: 24
}, ...f }, p) => {
	let { size: m = 24, strokeWidth: h = 2, absoluteStrokeWidth: g = !1, nonScalingStroke: _ = !1, color: v = "currentColor", className: y = "" } = yy() ?? {}, b = _y(f), [x, S, C = []] = gy(d, {
		color: e ?? v,
		width: n ?? t ?? m,
		height: r ?? t ?? m,
		strokeWidth: i ?? h,
		absoluteStrokeWidth: a ?? g,
		nonScalingStroke: o ?? _,
		className: fy(y, s),
		hasA11yProp: b,
		attributes: f
	});
	return (0, c.createElement)(x, {
		ref: p,
		...S
	}, [...C.map(([e, t]) => (0, c.createElement)(e, t)), ...Array.isArray(l) ? l : [l]]);
});
// node_modules/lucide-react/dist/esm/createLucideIcon.mjs
function X(e, t = [], n = []) {
	let r = typeof e == "string" ? ly(e, t, n) : e, i = (0, c.forwardRef)(({ className: e, ...t }, n) => (0, c.createElement)(by, {
		ref: n,
		icon: r,
		className: e,
		...t
	}));
	return r.name && (i.displayName = dy(r.name)), i;
}
// node_modules/lucide-react/dist/esm/icons/activity.mjs
var xy = {
	name: "activity",
	size: 24,
	node: [["path", {
		d: "M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2",
		key: "169zse"
	}]]
};
xy.node;
var Sy = X(xy), Cy = {
	name: "arrow-up-right",
	size: 24,
	node: [["path", {
		d: "M7 7h10v10",
		key: "1tivn9"
	}], ["path", {
		d: "M7 17 17 7",
		key: "1vkiza"
	}]]
};
Cy.node;
var wy = X(Cy), Ty = {
	name: "audio-lines",
	size: 24,
	node: [
		["path", {
			d: "M2 10v3",
			key: "1fnikh"
		}],
		["path", {
			d: "M6 6v11",
			key: "11sgs0"
		}],
		["path", {
			d: "M10 3v18",
			key: "yhl04a"
		}],
		["path", {
			d: "M14 8v7",
			key: "3a1oy3"
		}],
		["path", {
			d: "M18 5v13",
			key: "123xd1"
		}],
		["path", {
			d: "M22 10v3",
			key: "154ddg"
		}]
	]
};
Ty.node;
var Ey = X(Ty), Dy = {
	name: "blocks",
	size: 24,
	node: [["path", {
		d: "M10 22V7a1 1 0 0 0-1-1H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5a1 1 0 0 0-1-1H2",
		key: "1ah6g2"
	}], ["rect", {
		x: "14",
		y: "2",
		width: "8",
		height: "8",
		rx: "1",
		key: "88lufb"
	}]]
};
Dy.node;
var Oy = X(Dy), ky = {
	name: "book-open",
	size: 24,
	node: [["path", {
		d: "M12 5v16",
		key: "1f6ucr"
	}], ["path", {
		d: "M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z",
		key: "1hjely"
	}]]
};
ky.node;
var Ay = X(ky), jy = {
	name: "chart-column",
	size: 24,
	node: [
		["path", {
			d: "M3 3v16a2 2 0 0 0 2 2h16",
			key: "c24i48"
		}],
		["path", {
			d: "M18 17V9",
			key: "2bz60n"
		}],
		["path", {
			d: "M13 17V5",
			key: "1frdt8"
		}],
		["path", {
			d: "M8 17v-3",
			key: "17ska0"
		}]
	],
	aliases: ["bar-chart-3"]
};
jy.node;
var My = X(jy), Ny = {
	name: "check",
	size: 24,
	node: [["path", {
		d: "M20 6 9 17l-5-5",
		key: "1gmf2c"
	}]]
};
Ny.node;
var Py = X(Ny), Fy = {
	name: "circle-check",
	size: 24,
	node: [["circle", {
		cx: "12",
		cy: "12",
		r: "10",
		key: "1mglay"
	}], ["path", {
		d: "m16 9-5.5 5.5L8 12",
		key: "xofnsj"
	}]],
	aliases: ["check-circle-2"]
};
Fy.node;
var Iy = X(Fy), Ly = {
	name: "circle-exclamation-point",
	size: 24,
	node: [
		["circle", {
			cx: "12",
			cy: "12",
			r: "10",
			key: "1mglay"
		}],
		["line", {
			x1: "12",
			x2: "12",
			y1: "8",
			y2: "12",
			key: "1pkeuh"
		}],
		["line", {
			x1: "12",
			x2: "12.01",
			y1: "16",
			y2: "16",
			key: "4dfq90"
		}]
	],
	aliases: ["alert-circle", "circle-alert"]
};
Ly.node;
var Ry = X(Ly), zy = {
	name: "compass",
	size: 24,
	node: [["circle", {
		cx: "12",
		cy: "12",
		r: "10",
		key: "1mglay"
	}], ["path", {
		d: "m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z",
		key: "9ktpf1"
	}]]
};
zy.node;
var By = X(zy), Vy = {
	name: "copy",
	size: 24,
	node: [["rect", {
		width: "14",
		height: "14",
		x: "8",
		y: "8",
		rx: "2",
		ry: "2",
		key: "17jyea"
	}], ["path", {
		d: "M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2",
		key: "zix9uf"
	}]]
};
Vy.node;
var Hy = X(Vy), Uy = {
	name: "download",
	size: 24,
	node: [
		["path", {
			d: "M12 15V3",
			key: "m9g1x1"
		}],
		["path", {
			d: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4",
			key: "ih7n3h"
		}],
		["path", {
			d: "m7 10 5 5 5-5",
			key: "brsn70"
		}]
	]
};
Uy.node;
var Wy = X(Uy), Gy = {
	name: "file-pen-line",
	size: 24,
	node: [
		["path", {
			d: "M14.364 13.634a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506l4.013-4.009a1 1 0 0 0-3.004-3.004z",
			key: "ukzhwg"
		}],
		["path", {
			d: "M14.487 7.858A1 1 0 0 1 14 7V2",
			key: "1klhew"
		}],
		["path", {
			d: "M20 19.645V20a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l2.516 2.516",
			key: "rxaxab"
		}],
		["path", {
			d: "M8 18h1",
			key: "13wk12"
		}]
	],
	aliases: ["file-signature"]
};
Gy.node;
var Ky = X(Gy), qy = {
	name: "file-text",
	size: 24,
	node: [
		["path", {
			d: "M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z",
			key: "1oefj6"
		}],
		["path", {
			d: "M14 2v5a1 1 0 0 0 1 1h5",
			key: "wfsgrz"
		}],
		["path", {
			d: "M10 9H8",
			key: "b1mrlr"
		}],
		["path", {
			d: "M16 13H8",
			key: "t4e002"
		}],
		["path", {
			d: "M16 17H8",
			key: "z1uh3a"
		}]
	]
};
qy.node;
var Jy = X(qy), Yy = {
	name: "folder-closed",
	size: 24,
	node: [["path", {
		d: "M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z",
		key: "1kt360"
	}], ["path", {
		d: "M2 10h20",
		key: "1ir3d8"
	}]]
};
Yy.node;
var Xy = X(Yy), Zy = {
	name: "house",
	size: 24,
	node: [["path", {
		d: "M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8",
		key: "5wwlr5"
	}], ["path", {
		d: "M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
		key: "r6nss1"
	}]],
	aliases: ["home"]
};
Zy.node;
var Qy = X(Zy), $y = {
	name: "image",
	size: 24,
	node: [
		["rect", {
			width: "18",
			height: "18",
			x: "3",
			y: "3",
			rx: "2",
			ry: "2",
			key: "1m3agn"
		}],
		["circle", {
			cx: "9",
			cy: "9",
			r: "2",
			key: "af1f0g"
		}],
		["path", {
			d: "m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21",
			key: "1xmnt7"
		}]
	]
};
$y.node;
var e2 = X($y), t2 = {
	name: "library",
	size: 24,
	node: [
		["path", {
			d: "m16 6 4 14",
			key: "ji33uf"
		}],
		["path", {
			d: "M12 6v14",
			key: "1n7gus"
		}],
		["path", {
			d: "M8 8v12",
			key: "1gg7y9"
		}],
		["path", {
			d: "M4 4v16",
			key: "6qkkli"
		}]
	]
};
t2.node;
var n2 = X(t2), r2 = {
	name: "loader-circle",
	size: 24,
	node: [["path", {
		d: "M21 12a9 9 0 1 1-6.219-8.56",
		key: "13zald"
	}]],
	aliases: ["loader-2"]
};
r2.node;
var i2 = X(r2), a2 = {
	name: "palette",
	size: 24,
	node: [
		["path", {
			d: "M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z",
			key: "e79jfc"
		}],
		["circle", {
			cx: "13.5",
			cy: "6.5",
			r: ".5",
			fill: "currentColor",
			key: "1okk4w"
		}],
		["circle", {
			cx: "17.5",
			cy: "10.5",
			r: ".5",
			fill: "currentColor",
			key: "f64h9f"
		}],
		["circle", {
			cx: "6.5",
			cy: "12.5",
			r: ".5",
			fill: "currentColor",
			key: "qy21gx"
		}],
		["circle", {
			cx: "8.5",
			cy: "7.5",
			r: ".5",
			fill: "currentColor",
			key: "fotxhn"
		}]
	]
};
a2.node;
var o2 = X(a2), s2 = {
	name: "plug",
	size: 24,
	node: [
		["path", {
			d: "M12 22v-5",
			key: "1ega77"
		}],
		["path", {
			d: "M15 8V2",
			key: "18g5xt"
		}],
		["path", {
			d: "M17 8a1 1 0 0 1 1 1v4a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1z",
			key: "1xoxul"
		}],
		["path", {
			d: "M9 8V2",
			key: "14iosj"
		}]
	]
};
s2.node;
var c2 = X(s2), l2 = {
	name: "plus",
	size: 24,
	node: [["path", {
		d: "M5 12h14",
		key: "1ays0h"
	}], ["path", {
		d: "M12 5v14",
		key: "s699le"
	}]]
};
l2.node;
var u2 = X(l2), d2 = {
	name: "refresh-cw",
	size: 24,
	node: [
		["path", {
			d: "M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8",
			key: "v9h5vc"
		}],
		["path", {
			d: "M21 3v5h-5",
			key: "1q7to0"
		}],
		["path", {
			d: "M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16",
			key: "3uifl3"
		}],
		["path", {
			d: "M8 16H3v5",
			key: "1cv678"
		}]
	]
};
d2.node;
var f2 = X(d2), p2 = {
	name: "search",
	size: 24,
	node: [["path", {
		d: "m21 21-4.34-4.34",
		key: "14j7rj"
	}], ["circle", {
		cx: "11",
		cy: "11",
		r: "8",
		key: "4ej97u"
	}]]
};
p2.node;
var m2 = X(p2), h2 = {
	name: "sparkles",
	size: 24,
	node: [
		["path", {
			d: "M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z",
			key: "1s2grr"
		}],
		["path", {
			d: "M20 2v4",
			key: "1rf3ol"
		}],
		["path", {
			d: "M22 4h-4",
			key: "gwowj6"
		}],
		["circle", {
			cx: "4",
			cy: "20",
			r: "2",
			key: "6kqj1y"
		}]
	],
	aliases: ["stars"]
};
h2.node;
var g2 = X(h2), _2 = {
	name: "square",
	size: 24,
	node: [["rect", {
		width: "18",
		height: "18",
		x: "3",
		y: "3",
		rx: "2",
		key: "afitv7"
	}]]
};
_2.node;
var v2 = X(_2), y2 = {
	name: "terminal",
	size: 24,
	node: [["path", {
		d: "M12 19h8",
		key: "baeox8"
	}], ["path", {
		d: "m4 17 6-6-6-6",
		key: "1yngyt"
	}]]
};
y2.node;
var b2 = X(y2), x2 = {
	name: "trash",
	size: 24,
	node: [
		["path", {
			d: "M10 11v6",
			key: "nco0om"
		}],
		["path", {
			d: "M14 11v6",
			key: "outv1u"
		}],
		["path", {
			d: "M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6",
			key: "miytrc"
		}],
		["path", {
			d: "M3 6h18",
			key: "d0wm0j"
		}],
		["path", {
			d: "M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2",
			key: "e791ji"
		}]
	],
	aliases: ["trash-2"]
};
x2.node;
var S2 = X(x2), C2 = {
	name: "upload",
	size: 24,
	node: [
		["path", {
			d: "M12 3v12",
			key: "1x0j5s"
		}],
		["path", {
			d: "m17 8-5-5-5 5",
			key: "7q97r8"
		}],
		["path", {
			d: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4",
			key: "ih7n3h"
		}]
	]
};
C2.node;
var w2 = X(C2), T2 = {
	name: "workflow",
	size: 24,
	node: [
		["rect", {
			width: "8",
			height: "8",
			x: "3",
			y: "3",
			rx: "2",
			key: "by2w9f"
		}],
		["path", {
			d: "M7 11v4a2 2 0 0 0 2 2h4",
			key: "xkn7yn"
		}],
		["rect", {
			width: "8",
			height: "8",
			x: "13",
			y: "13",
			rx: "2",
			key: "1cgmvn"
		}]
	]
};
T2.node;
var E2 = X(T2), D2 = {
	name: "x",
	size: 24,
	node: [["path", {
		d: "M18 6 6 18",
		key: "1bl5f8"
	}], ["path", {
		d: "m6 6 12 12",
		key: "d8bk6v"
	}]]
};
D2.node;
var O2 = X(D2), k2 = class extends c.Component {
	state = { failed: !1 };
	static getDerivedStateFromError() {
		return { failed: !0 };
	}
	render() {
		return this.state.failed ? /* @__PURE__ */ (0, Y.jsxs)("div", {
			className: "fusion-error",
			role: "alert",
			children: [/* @__PURE__ */ (0, Y.jsx)("p", { children: "这个区域暂时无法显示，已保存的项目和资料仍保留。" }), /* @__PURE__ */ (0, Y.jsx)("button", {
				className: "button",
				onClick: () => this.setState({ failed: !1 }),
				children: "重新打开此区域"
			})]
		}) : this.props.children;
	}
};
// node_modules/photoswipe/dist/photoswipe.esm.js
function A2(e, t, n) {
	let r = document.createElement(t);
	return e && (r.className = e), n && n.appendChild(r), r;
}
function j2(e, t) {
	return e.x = t.x, e.y = t.y, t.id !== void 0 && (e.id = t.id), e;
}
function M2(e) {
	e.x = Math.round(e.x), e.y = Math.round(e.y);
}
function N2(e, t) {
	let n = Math.abs(e.x - t.x), r = Math.abs(e.y - t.y);
	return Math.sqrt(n * n + r * r);
}
function P2(e, t) {
	return e.x === t.x && e.y === t.y;
}
function F2(e, t, n) {
	return Math.min(Math.max(e, t), n);
}
function I2(e, t, n) {
	let r = `translate3d(${e}px,${t || 0}px,0)`;
	return n !== void 0 && (r += ` scale3d(${n},${n},1)`), r;
}
function L2(e, t, n, r) {
	e.style.transform = I2(t, n, r);
}
var R2 = "cubic-bezier(.4,0,.22,1)";
function z2(e, t, n, r) {
	e.style.transition = t ? `${t} ${n}ms ${r || R2}` : "none";
}
function B2(e, t, n) {
	e.style.width = typeof t == "number" ? `${t}px` : t, e.style.height = typeof n == "number" ? `${n}px` : n;
}
function V2(e) {
	z2(e);
}
function H2(e) {
	return "decode" in e ? e.decode().catch(() => {}) : e.complete ? Promise.resolve(e) : new Promise((t, n) => {
		e.onload = () => t(e), e.onerror = n;
	});
}
var U2 = {
	IDLE: "idle",
	LOADING: "loading",
	LOADED: "loaded",
	ERROR: "error"
};
function W2(e) {
	return "button" in e && e.button === 1 || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey;
}
function G2(e, t, n = document) {
	let r = [];
	if (e instanceof Element) r = [e];
	else if (e instanceof NodeList || Array.isArray(e)) r = Array.from(e);
	else {
		let i = typeof e == "string" ? e : t;
		i && (r = Array.from(n.querySelectorAll(i)));
	}
	return r;
}
function K2() {
	return !!(navigator.vendor && navigator.vendor.match(/apple/i));
}
var q2 = !1;
try {
	window.addEventListener("test", null, Object.defineProperty({}, "passive", { get: () => {
		q2 = !0;
	} }));
} catch {}
var J2 = class {
	constructor() {
		this._pool = [];
	}
	add(e, t, n, r) {
		this._toggleListener(e, t, n, r);
	}
	remove(e, t, n, r) {
		this._toggleListener(e, t, n, r, !0);
	}
	removeAll() {
		this._pool.forEach((e) => {
			this._toggleListener(e.target, e.type, e.listener, e.passive, !0, !0);
		}), this._pool = [];
	}
	_toggleListener(e, t, n, r, i, a) {
		if (!e) return;
		let o = i ? "removeEventListener" : "addEventListener";
		t.split(" ").forEach((t) => {
			if (t) {
				a || (i ? this._pool = this._pool.filter((r) => r.type !== t || r.listener !== n || r.target !== e) : this._pool.push({
					target: e,
					type: t,
					listener: n,
					passive: r
				}));
				let s = q2 ? { passive: r || !1 } : !1;
				e[o](t, n, s);
			}
		});
	}
};
function Y2(e, t) {
	if (e.getViewportSizeFn) {
		let n = e.getViewportSizeFn(e, t);
		if (n) return n;
	}
	return {
		x: document.documentElement.clientWidth,
		y: window.innerHeight
	};
}
function X2(e, t, n, r, i) {
	let a = 0;
	if (t.paddingFn) a = t.paddingFn(n, r, i)[e];
	else if (t.padding) a = t.padding[e];
	else {
		let n = "padding" + e[0].toUpperCase() + e.slice(1);
		t[n] && (a = t[n]);
	}
	return Number(a) || 0;
}
function Z2(e, t, n, r) {
	return {
		x: t.x - X2("left", e, t, n, r) - X2("right", e, t, n, r),
		y: t.y - X2("top", e, t, n, r) - X2("bottom", e, t, n, r)
	};
}
var Q2 = class {
	constructor(e) {
		this.slide = e, this.currZoomLevel = 1, this.center = {
			x: 0,
			y: 0
		}, this.max = {
			x: 0,
			y: 0
		}, this.min = {
			x: 0,
			y: 0
		};
	}
	update(e) {
		this.currZoomLevel = e, this.slide.width ? (this._updateAxis("x"), this._updateAxis("y"), this.slide.pswp.dispatch("calcBounds", { slide: this.slide })) : this.reset();
	}
	_updateAxis(e) {
		let { pswp: t } = this.slide, n = this.slide[e === "x" ? "width" : "height"] * this.currZoomLevel, r = X2(e === "x" ? "left" : "top", t.options, t.viewportSize, this.slide.data, this.slide.index), i = this.slide.panAreaSize[e];
		this.center[e] = Math.round((i - n) / 2) + r, this.max[e] = n > i ? Math.round(i - n) + r : this.center[e], this.min[e] = n > i ? r : this.center[e];
	}
	reset() {
		this.center.x = 0, this.center.y = 0, this.max.x = 0, this.max.y = 0, this.min.x = 0, this.min.y = 0;
	}
	correctPan(e, t) {
		return F2(t, this.max[e], this.min[e]);
	}
}, $2 = 4e3, e4 = class {
	constructor(e, t, n, r) {
		this.pswp = r, this.options = e, this.itemData = t, this.index = n, this.panAreaSize = null, this.elementSize = null, this.fit = 1, this.fill = 1, this.vFill = 1, this.initial = 1, this.secondary = 1, this.max = 1, this.min = 1;
	}
	update(e, t, n) {
		let r = {
			x: e,
			y: t
		};
		this.elementSize = r, this.panAreaSize = n;
		let i = n.x / r.x, a = n.y / r.y;
		this.fit = Math.min(1, i < a ? i : a), this.fill = Math.min(1, i > a ? i : a), this.vFill = Math.min(1, a), this.initial = this._getInitial(), this.secondary = this._getSecondary(), this.max = Math.max(this.initial, this.secondary, this._getMax()), this.min = Math.min(this.fit, this.initial, this.secondary), this.pswp && this.pswp.dispatch("zoomLevelsUpdate", {
			zoomLevels: this,
			slideData: this.itemData
		});
	}
	_parseZoomLevelOption(e) {
		let t = e + "ZoomLevel", n = this.options[t];
		if (n) return typeof n == "function" ? n(this) : n === "fill" ? this.fill : n === "fit" ? this.fit : Number(n);
	}
	_getSecondary() {
		let e = this._parseZoomLevelOption("secondary");
		return e || (e = Math.min(1, this.fit * 3), this.elementSize && e * this.elementSize.x > $2 && (e = $2 / this.elementSize.x), e);
	}
	_getInitial() {
		return this._parseZoomLevelOption("initial") || this.fit;
	}
	_getMax() {
		return this._parseZoomLevelOption("max") || Math.max(1, this.fit * 4);
	}
}, t4 = class {
	constructor(e, t, n) {
		this.data = e, this.index = t, this.pswp = n, this.isActive = t === n.currIndex, this.currentResolution = 0, this.panAreaSize = {
			x: 0,
			y: 0
		}, this.pan = {
			x: 0,
			y: 0
		}, this.isFirstSlide = this.isActive && !n.opener.isOpen, this.zoomLevels = new e4(n.options, e, t, n), this.pswp.dispatch("gettingData", {
			slide: this,
			data: this.data,
			index: t
		}), this.content = this.pswp.contentLoader.getContentBySlide(this), this.container = A2("pswp__zoom-wrap", "div"), this.holderElement = null, this.currZoomLevel = 1, this.width = this.content.width, this.height = this.content.height, this.heavyAppended = !1, this.bounds = new Q2(this), this.prevDisplayedWidth = -1, this.prevDisplayedHeight = -1, this.pswp.dispatch("slideInit", { slide: this });
	}
	setIsActive(e) {
		e && !this.isActive ? this.activate() : !e && this.isActive && this.deactivate();
	}
	append(e) {
		this.holderElement = e, this.container.style.transformOrigin = "0 0", this.data && (this.calculateSize(), this.load(), this.updateContentSize(), this.appendHeavy(), this.holderElement.appendChild(this.container), this.zoomAndPanToInitial(), this.pswp.dispatch("firstZoomPan", { slide: this }), this.applyCurrentZoomPan(), this.pswp.dispatch("afterSetContent", { slide: this }), this.isActive && this.activate());
	}
	load() {
		this.content.load(!1), this.pswp.dispatch("slideLoad", { slide: this });
	}
	appendHeavy() {
		let { pswp: e } = this;
		this.heavyAppended || !e.opener.isOpen || e.mainScroll.isShifted() || !this.isActive && 0 || this.pswp.dispatch("appendHeavy", { slide: this }).defaultPrevented || (this.heavyAppended = !0, this.content.append(), this.pswp.dispatch("appendHeavyContent", { slide: this }));
	}
	activate() {
		this.isActive = !0, this.appendHeavy(), this.content.activate(), this.pswp.dispatch("slideActivate", { slide: this });
	}
	deactivate() {
		this.isActive = !1, this.content.deactivate(), this.currZoomLevel !== this.zoomLevels.initial && this.calculateSize(), this.currentResolution = 0, this.zoomAndPanToInitial(), this.applyCurrentZoomPan(), this.updateContentSize(), this.pswp.dispatch("slideDeactivate", { slide: this });
	}
	destroy() {
		this.content.hasSlide = !1, this.content.remove(), this.container.remove(), this.pswp.dispatch("slideDestroy", { slide: this });
	}
	resize() {
		this.currZoomLevel === this.zoomLevels.initial || !this.isActive ? (this.calculateSize(), this.currentResolution = 0, this.zoomAndPanToInitial(), this.applyCurrentZoomPan(), this.updateContentSize()) : (this.calculateSize(), this.bounds.update(this.currZoomLevel), this.panTo(this.pan.x, this.pan.y));
	}
	updateContentSize(e) {
		let t = this.currentResolution || this.zoomLevels.initial;
		if (!t) return;
		let n = Math.round(this.width * t) || this.pswp.viewportSize.x, r = Math.round(this.height * t) || this.pswp.viewportSize.y;
		(this.sizeChanged(n, r) || e) && this.content.setDisplayedSize(n, r);
	}
	sizeChanged(e, t) {
		return e !== this.prevDisplayedWidth || t !== this.prevDisplayedHeight ? (this.prevDisplayedWidth = e, this.prevDisplayedHeight = t, !0) : !1;
	}
	getPlaceholderElement() {
		return this.content.placeholder?.element;
	}
	zoomTo(e, t, n, r) {
		let { pswp: i } = this;
		if (!this.isZoomable() || i.mainScroll.isShifted()) return;
		i.dispatch("beforeZoomTo", {
			destZoomLevel: e,
			centerPoint: t,
			transitionDuration: n
		}), i.animations.stopAllPan();
		let a = this.currZoomLevel;
		r || (e = F2(e, this.zoomLevels.min, this.zoomLevels.max)), this.setZoomLevel(e), this.pan.x = this.calculateZoomToPanOffset("x", t, a), this.pan.y = this.calculateZoomToPanOffset("y", t, a), M2(this.pan);
		let o = () => {
			this._setResolution(e), this.applyCurrentZoomPan();
		};
		n ? i.animations.startTransition({
			isPan: !0,
			name: "zoomTo",
			target: this.container,
			transform: this.getCurrentTransform(),
			onComplete: o,
			duration: n,
			easing: i.options.easing
		}) : o();
	}
	toggleZoom(e) {
		this.zoomTo(this.currZoomLevel === this.zoomLevels.initial ? this.zoomLevels.secondary : this.zoomLevels.initial, e, this.pswp.options.zoomAnimationDuration);
	}
	setZoomLevel(e) {
		this.currZoomLevel = e, this.bounds.update(this.currZoomLevel);
	}
	calculateZoomToPanOffset(e, t, n) {
		if (this.bounds.max[e] - this.bounds.min[e] === 0) return this.bounds.center[e];
		t ||= this.pswp.getViewportCenterPoint(), n ||= this.zoomLevels.initial;
		let r = this.currZoomLevel / n;
		return this.bounds.correctPan(e, (this.pan[e] - t[e]) * r + t[e]);
	}
	panTo(e, t) {
		this.pan.x = this.bounds.correctPan("x", e), this.pan.y = this.bounds.correctPan("y", t), this.applyCurrentZoomPan();
	}
	isPannable() {
		return !!this.width && this.currZoomLevel > this.zoomLevels.fit;
	}
	isZoomable() {
		return !!this.width && this.content.isZoomable();
	}
	applyCurrentZoomPan() {
		this._applyZoomTransform(this.pan.x, this.pan.y, this.currZoomLevel), this === this.pswp.currSlide && this.pswp.dispatch("zoomPanUpdate", { slide: this });
	}
	zoomAndPanToInitial() {
		this.currZoomLevel = this.zoomLevels.initial, this.bounds.update(this.currZoomLevel), j2(this.pan, this.bounds.center), this.pswp.dispatch("initialZoomPan", { slide: this });
	}
	_applyZoomTransform(e, t, n) {
		n /= this.currentResolution || this.zoomLevels.initial, L2(this.container, e, t, n);
	}
	calculateSize() {
		let { pswp: e } = this;
		j2(this.panAreaSize, Z2(e.options, e.viewportSize, this.data, this.index)), this.zoomLevels.update(this.width, this.height, this.panAreaSize), e.dispatch("calcSlideSize", { slide: this });
	}
	getCurrentTransform() {
		let e = this.currZoomLevel / (this.currentResolution || this.zoomLevels.initial);
		return I2(this.pan.x, this.pan.y, e);
	}
	_setResolution(e) {
		e !== this.currentResolution && (this.currentResolution = e, this.updateContentSize(), this.pswp.dispatch("resolutionChanged"));
	}
}, n4 = .35, r4 = .6, i4 = .4, a4 = .5;
function o4(e, t) {
	return e * t / (1 - t);
}
var s4 = class {
	constructor(e) {
		this.gestures = e, this.pswp = e.pswp, this.startPan = {
			x: 0,
			y: 0
		};
	}
	start() {
		this.pswp.currSlide && j2(this.startPan, this.pswp.currSlide.pan), this.pswp.animations.stopAll();
	}
	change() {
		let { p1: e, prevP1: t, dragAxis: n } = this.gestures, { currSlide: r } = this.pswp;
		if (n === "y" && this.pswp.options.closeOnVerticalDrag && r && r.currZoomLevel <= r.zoomLevels.fit && !this.gestures.isMultitouch) {
			let n = r.pan.y + (e.y - t.y);
			if (!this.pswp.dispatch("verticalDrag", { panY: n }).defaultPrevented) {
				this._setPanWithFriction("y", n, r4);
				let e = 1 - Math.abs(this._getVerticalDragRatio(r.pan.y));
				this.pswp.applyBgOpacity(e), r.applyCurrentZoomPan();
			}
		} else this._panOrMoveMainScroll("x") || (this._panOrMoveMainScroll("y"), r && (M2(r.pan), r.applyCurrentZoomPan()));
	}
	end() {
		let { velocity: e } = this.gestures, { mainScroll: t, currSlide: n } = this.pswp, r = 0;
		if (this.pswp.animations.stopAll(), t.isShifted()) {
			let n = (t.x - t.getCurrSlideX()) / this.pswp.viewportSize.x;
			e.x < -.5 && n < 0 || e.x < .1 && n < -.5 ? (r = 1, e.x = Math.min(e.x, 0)) : (e.x > a4 && n > 0 || e.x > -.1 && n > .5) && (r = -1, e.x = Math.max(e.x, 0)), t.moveIndexBy(r, !0, e.x);
		}
		n && n.currZoomLevel > n.zoomLevels.max || this.gestures.isMultitouch ? this.gestures.zoomLevels.correctZoomPan(!0) : (this._finishPanGestureForAxis("x"), this._finishPanGestureForAxis("y"));
	}
	_finishPanGestureForAxis(e) {
		let { velocity: t } = this.gestures, { currSlide: n } = this.pswp;
		if (!n) return;
		let { pan: r, bounds: i } = n, a = r[e], o = this.pswp.bgOpacity < 1 && e === "y", s = a + o4(t[e], .995);
		if (o) {
			let e = this._getVerticalDragRatio(a), t = this._getVerticalDragRatio(s);
			if (e < 0 && t < -.4 || e > 0 && t > i4) {
				this.pswp.close();
				return;
			}
		}
		let c = i.correctPan(e, s);
		if (a === c) return;
		let l = c === s ? 1 : .82, u = this.pswp.bgOpacity, d = c - a;
		this.pswp.animations.startSpring({
			name: "panGesture" + e,
			isPan: !0,
			start: a,
			end: c,
			velocity: t[e],
			dampingRatio: l,
			onUpdate: (t) => {
				if (o && this.pswp.bgOpacity < 1) {
					let e = 1 - (c - t) / d;
					this.pswp.applyBgOpacity(F2(u + (1 - u) * e, 0, 1));
				}
				r[e] = Math.floor(t), n.applyCurrentZoomPan();
			}
		});
	}
	_panOrMoveMainScroll(e) {
		let { p1: t, dragAxis: n, prevP1: r, isMultitouch: i } = this.gestures, { currSlide: a, mainScroll: o } = this.pswp, s = t[e] - r[e], c = o.x + s;
		if (!s || !a) return !1;
		if (e === "x" && !a.isPannable() && !i) return o.moveTo(c, !0), !0;
		let { bounds: l } = a, u = a.pan[e] + s;
		if (this.pswp.options.allowPanToNext && n === "x" && e === "x" && !i) {
			let t = o.getCurrSlideX(), n = o.x - t, r = s > 0, i = !r;
			if (u > l.min[e] && r) {
				if (l.min[e] <= this.startPan[e]) return o.moveTo(c, !0), !0;
				this._setPanWithFriction(e, u);
			} else if (u < l.max[e] && i) {
				if (this.startPan[e] <= l.max[e]) return o.moveTo(c, !0), !0;
				this._setPanWithFriction(e, u);
			} else if (n !== 0) {
				if (n > 0) return o.moveTo(Math.max(c, t), !0), !0;
				if (n < 0) return o.moveTo(Math.min(c, t), !0), !0;
			} else this._setPanWithFriction(e, u);
		} else e === "y" ? !o.isShifted() && l.min.y !== l.max.y && this._setPanWithFriction(e, u) : this._setPanWithFriction(e, u);
		return !1;
	}
	_getVerticalDragRatio(e) {
		return (e - (this.pswp.currSlide?.bounds.center.y ?? 0)) / (this.pswp.viewportSize.y / 3);
	}
	_setPanWithFriction(e, t, n) {
		let { currSlide: r } = this.pswp;
		if (!r) return;
		let { pan: i, bounds: a } = r;
		if (a.correctPan(e, t) !== t || n) {
			let r = Math.round(t - i[e]);
			i[e] += r * (n || n4);
		} else i[e] = t;
	}
}, c4 = .05, l4 = .15;
function u4(e, t, n) {
	return e.x = (t.x + n.x) / 2, e.y = (t.y + n.y) / 2, e;
}
var d4 = class {
	constructor(e) {
		this.gestures = e, this._startPan = {
			x: 0,
			y: 0
		}, this._startZoomPoint = {
			x: 0,
			y: 0
		}, this._zoomPoint = {
			x: 0,
			y: 0
		}, this._wasOverFitZoomLevel = !1, this._startZoomLevel = 1;
	}
	start() {
		let { currSlide: e } = this.gestures.pswp;
		e && (this._startZoomLevel = e.currZoomLevel, j2(this._startPan, e.pan)), this.gestures.pswp.animations.stopAllPan(), this._wasOverFitZoomLevel = !1;
	}
	change() {
		let { p1: e, startP1: t, p2: n, startP2: r, pswp: i } = this.gestures, { currSlide: a } = i;
		if (!a) return;
		let o = a.zoomLevels.min, s = a.zoomLevels.max;
		if (!a.isZoomable() || i.mainScroll.isShifted()) return;
		u4(this._startZoomPoint, t, r), u4(this._zoomPoint, e, n);
		let c = 1 / N2(t, r) * N2(e, n) * this._startZoomLevel;
		if (c > a.zoomLevels.initial + a.zoomLevels.initial / 15 && (this._wasOverFitZoomLevel = !0), c < o) {
			if (i.options.pinchToClose && !this._wasOverFitZoomLevel && this._startZoomLevel <= a.zoomLevels.initial) {
				let e = 1 - (o - c) / (o / 1.2);
				i.dispatch("pinchClose", { bgOpacity: e }).defaultPrevented || i.applyBgOpacity(e);
			} else c = o - (o - c) * l4;
		} else c > s && (c = s + (c - s) * c4);
		a.pan.x = this._calculatePanForZoomLevel("x", c), a.pan.y = this._calculatePanForZoomLevel("y", c), a.setZoomLevel(c), a.applyCurrentZoomPan();
	}
	end() {
		let { pswp: e } = this.gestures, { currSlide: t } = e;
		(!t || t.currZoomLevel < t.zoomLevels.initial) && !this._wasOverFitZoomLevel && e.options.pinchToClose ? e.close() : this.correctZoomPan();
	}
	_calculatePanForZoomLevel(e, t) {
		let n = t / this._startZoomLevel;
		return this._zoomPoint[e] - (this._startZoomPoint[e] - this._startPan[e]) * n;
	}
	correctZoomPan(e) {
		let { pswp: t } = this.gestures, { currSlide: n } = t;
		if (!(n != null && n.isZoomable())) return;
		this._zoomPoint.x === 0 && (e = !0);
		let r = n.currZoomLevel, i, a = !0;
		r < n.zoomLevels.initial ? i = n.zoomLevels.initial : r > n.zoomLevels.max ? i = n.zoomLevels.max : (a = !1, i = r);
		let o = t.bgOpacity, s = t.bgOpacity < 1, c = j2({
			x: 0,
			y: 0
		}, n.pan), l = j2({
			x: 0,
			y: 0
		}, c);
		e && (this._zoomPoint.x = 0, this._zoomPoint.y = 0, this._startZoomPoint.x = 0, this._startZoomPoint.y = 0, this._startZoomLevel = r, j2(this._startPan, c)), a && (l = {
			x: this._calculatePanForZoomLevel("x", i),
			y: this._calculatePanForZoomLevel("y", i)
		}), n.setZoomLevel(i), l = {
			x: n.bounds.correctPan("x", l.x),
			y: n.bounds.correctPan("y", l.y)
		}, n.setZoomLevel(r);
		let u = !P2(l, c);
		!u && !a && !s ? (n._setResolution(i), n.applyCurrentZoomPan()) : (t.animations.stopAllPan(), t.animations.startSpring({
			isPan: !0,
			start: 0,
			end: 1e3,
			velocity: 0,
			dampingRatio: 1,
			naturalFrequency: 40,
			onUpdate: (e) => {
				if (e /= 1e3, u || a) {
					if (u && (n.pan.x = c.x + (l.x - c.x) * e, n.pan.y = c.y + (l.y - c.y) * e), a) {
						let t = r + (i - r) * e;
						n.setZoomLevel(t);
					}
					n.applyCurrentZoomPan();
				}
				s && t.bgOpacity < 1 && t.applyBgOpacity(F2(o + (1 - o) * e, 0, 1));
			},
			onComplete: () => {
				n._setResolution(i), n.applyCurrentZoomPan();
			}
		}));
	}
};
function f4(e) {
	return !!e.target.closest(".pswp__container");
}
var p4 = class {
	constructor(e) {
		this.gestures = e;
	}
	click(e, t) {
		let n = t.target.classList, r = n.contains("pswp__img"), i = n.contains("pswp__item") || n.contains("pswp__zoom-wrap");
		r ? this._doClickOrTapAction("imageClick", e, t) : i && this._doClickOrTapAction("bgClick", e, t);
	}
	tap(e, t) {
		f4(t) && this._doClickOrTapAction("tap", e, t);
	}
	doubleTap(e, t) {
		f4(t) && this._doClickOrTapAction("doubleTap", e, t);
	}
	_doClickOrTapAction(e, t, n) {
		var r;
		let { pswp: i } = this.gestures, { currSlide: a } = i, o = e + "Action", s = i.options[o];
		if (!i.dispatch(o, {
			point: t,
			originalEvent: n
		}).defaultPrevented) {
			if (typeof s == "function") s.call(i, t, n);
			else switch (s) {
				case "close":
				case "next":
					i[s]();
					break;
				case "zoom":
					a?.toggleZoom(t);
					break;
				case "zoom-or-close":
					a != null && a.isZoomable() && a.zoomLevels.secondary !== a.zoomLevels.initial ? a.toggleZoom(t) : i.options.clickToCloseNonZoomable && i.close();
					break;
				case "toggle-controls": (r = this.gestures.pswp.element) == null || r.classList.toggle("pswp--ui-visible");
			}
		}
	}
}, m4 = 10, h4 = 300, g4 = 25, _4 = class {
	constructor(e) {
		this.pswp = e, this.dragAxis = null, this.p1 = {
			x: 0,
			y: 0
		}, this.p2 = {
			x: 0,
			y: 0
		}, this.prevP1 = {
			x: 0,
			y: 0
		}, this.prevP2 = {
			x: 0,
			y: 0
		}, this.startP1 = {
			x: 0,
			y: 0
		}, this.startP2 = {
			x: 0,
			y: 0
		}, this.velocity = {
			x: 0,
			y: 0
		}, this._lastStartP1 = {
			x: 0,
			y: 0
		}, this._intervalP1 = {
			x: 0,
			y: 0
		}, this._numActivePoints = 0, this._ongoingPointers = [], this._touchEventEnabled = "ontouchstart" in window, this._pointerEventEnabled = !!window.PointerEvent, this.supportsTouch = this._touchEventEnabled || this._pointerEventEnabled && navigator.maxTouchPoints > 1, this._numActivePoints = 0, this._intervalTime = 0, this._velocityCalculated = !1, this.isMultitouch = !1, this.isDragging = !1, this.isZooming = !1, this.raf = null, this._tapTimer = null, this.supportsTouch || (e.options.allowPanToNext = !1), this.drag = new s4(this), this.zoomLevels = new d4(this), this.tapHandler = new p4(this), e.on("bindEvents", () => {
			e.events.add(e.scrollWrap, "click", this._onClick.bind(this)), this._pointerEventEnabled ? this._bindEvents("pointer", "down", "up", "cancel") : this._touchEventEnabled ? (this._bindEvents("touch", "start", "end", "cancel"), e.scrollWrap && (e.scrollWrap.ontouchmove = () => {}, e.scrollWrap.ontouchend = () => {})) : this._bindEvents("mouse", "down", "up");
		});
	}
	_bindEvents(e, t, n, r) {
		let { pswp: i } = this, { events: a } = i, o = r ? e + r : "";
		a.add(i.scrollWrap, e + t, this.onPointerDown.bind(this)), a.add(window, e + "move", this.onPointerMove.bind(this)), a.add(window, e + n, this.onPointerUp.bind(this)), o && a.add(i.scrollWrap, o, this.onPointerUp.bind(this));
	}
	onPointerDown(e) {
		let t = e.type === "mousedown" || e.pointerType === "mouse";
		if (t && e.button > 0) return;
		let { pswp: n } = this;
		n.opener.isOpen ? n.dispatch("pointerDown", { originalEvent: e }).defaultPrevented || (t && (n.mouseDetected(), this._preventPointerEventBehaviour(e, "down")), n.animations.stopAll(), this._updatePoints(e, "down"), this._numActivePoints === 1 && (this.dragAxis = null, j2(this.startP1, this.p1)), this._numActivePoints > 1 ? (this._clearTapTimer(), this.isMultitouch = !0) : this.isMultitouch = !1) : e.preventDefault();
	}
	onPointerMove(e) {
		this._preventPointerEventBehaviour(e, "move"), this._numActivePoints && (this._updatePoints(e, "move"), this.pswp.dispatch("pointerMove", { originalEvent: e }).defaultPrevented || (this._numActivePoints === 1 && !this.isDragging ? (this.dragAxis || this._calculateDragDirection(), this.dragAxis && !this.isDragging && (this.isZooming && (this.isZooming = !1, this.zoomLevels.end()), this.isDragging = !0, this._clearTapTimer(), this._updateStartPoints(), this._intervalTime = Date.now(), this._velocityCalculated = !1, j2(this._intervalP1, this.p1), this.velocity.x = 0, this.velocity.y = 0, this.drag.start(), this._rafStopLoop(), this._rafRenderLoop())) : this._numActivePoints > 1 && !this.isZooming && (this._finishDrag(), this.isZooming = !0, this._updateStartPoints(), this.zoomLevels.start(), this._rafStopLoop(), this._rafRenderLoop())));
	}
	_finishDrag() {
		this.isDragging && (this.isDragging = !1, this._velocityCalculated || this._updateVelocity(!0), this.drag.end(), this.dragAxis = null);
	}
	onPointerUp(e) {
		this._numActivePoints && (this._updatePoints(e, "up"), this.pswp.dispatch("pointerUp", { originalEvent: e }).defaultPrevented || (this._numActivePoints === 0 && (this._rafStopLoop(), this.isDragging ? this._finishDrag() : !this.isZooming && !this.isMultitouch && this._finishTap(e)), this._numActivePoints < 2 && this.isZooming && (this.isZooming = !1, this.zoomLevels.end(), this._numActivePoints === 1 && (this.dragAxis = null, this._updateStartPoints()))));
	}
	_rafRenderLoop() {
		(this.isDragging || this.isZooming) && (this._updateVelocity(), this.isDragging ? P2(this.p1, this.prevP1) || this.drag.change() : P2(this.p1, this.prevP1) && P2(this.p2, this.prevP2) || this.zoomLevels.change(), this._updatePrevPoints(), this.raf = requestAnimationFrame(this._rafRenderLoop.bind(this)));
	}
	_updateVelocity(e) {
		let t = Date.now(), n = t - this._intervalTime;
		n < 50 && !e || (this.velocity.x = this._getVelocity("x", n), this.velocity.y = this._getVelocity("y", n), this._intervalTime = t, j2(this._intervalP1, this.p1), this._velocityCalculated = !0);
	}
	_finishTap(e) {
		let { mainScroll: t } = this.pswp;
		if (t.isShifted()) {
			t.moveIndexBy(0, !0);
			return;
		}
		if (e.type.indexOf("cancel") > 0) return;
		if (e.type === "mouseup" || e.pointerType === "mouse") {
			this.tapHandler.click(this.startP1, e);
			return;
		}
		let n = this.pswp.options.doubleTapAction ? h4 : 0;
		this._tapTimer ? (this._clearTapTimer(), N2(this._lastStartP1, this.startP1) < g4 && this.tapHandler.doubleTap(this.startP1, e)) : (j2(this._lastStartP1, this.startP1), this._tapTimer = setTimeout(() => {
			this.tapHandler.tap(this.startP1, e), this._clearTapTimer();
		}, n));
	}
	_clearTapTimer() {
		this._tapTimer &&= (clearTimeout(this._tapTimer), null);
	}
	_getVelocity(e, t) {
		let n = this.p1[e] - this._intervalP1[e];
		return Math.abs(n) > 1 && t > 5 ? n / t : 0;
	}
	_rafStopLoop() {
		this.raf &&= (cancelAnimationFrame(this.raf), null);
	}
	_preventPointerEventBehaviour(e, t) {
		this.pswp.applyFilters("preventPointerEvent", !0, e, t) && e.preventDefault();
	}
	_updatePoints(e, t) {
		if (this._pointerEventEnabled) {
			let n = e, r = this._ongoingPointers.findIndex((e) => e.id === n.pointerId);
			t === "up" && r > -1 ? this._ongoingPointers.splice(r, 1) : t === "down" && r === -1 ? this._ongoingPointers.push(this._convertEventPosToPoint(n, {
				x: 0,
				y: 0
			})) : r > -1 && this._convertEventPosToPoint(n, this._ongoingPointers[r]), this._numActivePoints = this._ongoingPointers.length, this._numActivePoints > 0 && j2(this.p1, this._ongoingPointers[0]), this._numActivePoints > 1 && j2(this.p2, this._ongoingPointers[1]);
		} else {
			let n = e;
			this._numActivePoints = 0, n.type.indexOf("touch") > -1 ? n.touches && n.touches.length > 0 && (this._convertEventPosToPoint(n.touches[0], this.p1), this._numActivePoints++, n.touches.length > 1 && (this._convertEventPosToPoint(n.touches[1], this.p2), this._numActivePoints++)) : (this._convertEventPosToPoint(e, this.p1), t === "up" ? this._numActivePoints = 0 : this._numActivePoints++);
		}
	}
	_updatePrevPoints() {
		j2(this.prevP1, this.p1), j2(this.prevP2, this.p2);
	}
	_updateStartPoints() {
		j2(this.startP1, this.p1), j2(this.startP2, this.p2), this._updatePrevPoints();
	}
	_calculateDragDirection() {
		if (this.pswp.mainScroll.isShifted()) this.dragAxis = "x";
		else {
			let e = Math.abs(this.p1.x - this.startP1.x) - Math.abs(this.p1.y - this.startP1.y);
			if (e !== 0) {
				let t = e > 0 ? "x" : "y";
				Math.abs(this.p1[t] - this.startP1[t]) >= m4 && (this.dragAxis = t);
			}
		}
	}
	_convertEventPosToPoint(e, t) {
		return t.x = e.pageX - this.pswp.offset.x, t.y = e.pageY - this.pswp.offset.y, "pointerId" in e ? t.id = e.pointerId : e.identifier !== void 0 && (t.id = e.identifier), t;
	}
	_onClick(e) {
		this.pswp.mainScroll.isShifted() && (e.preventDefault(), e.stopPropagation());
	}
}, v4 = .35, y4 = class {
	constructor(e) {
		this.pswp = e, this.x = 0, this.slideWidth = 0, this._currPositionIndex = 0, this._prevPositionIndex = 0, this._containerShiftIndex = -1, this.itemHolders = [];
	}
	resize(e) {
		let { pswp: t } = this, n = Math.round(t.viewportSize.x + t.viewportSize.x * t.options.spacing), r = n !== this.slideWidth;
		r && (this.slideWidth = n, this.moveTo(this.getCurrSlideX())), this.itemHolders.forEach((t, n) => {
			r && L2(t.el, (n + this._containerShiftIndex) * this.slideWidth), e && t.slide && t.slide.resize();
		});
	}
	resetPosition() {
		this._currPositionIndex = 0, this._prevPositionIndex = 0, this.slideWidth = 0, this._containerShiftIndex = -1;
	}
	appendHolders() {
		this.itemHolders = [];
		for (let e = 0; e < 3; e++) {
			let t = A2("pswp__item", "div", this.pswp.container);
			t.setAttribute("role", "group"), t.setAttribute("aria-roledescription", "slide"), t.setAttribute("aria-hidden", "true"), t.style.display = e === 1 ? "block" : "none", this.itemHolders.push({ el: t });
		}
	}
	canBeSwiped() {
		return this.pswp.getNumItems() > 1;
	}
	moveIndexBy(e, t, n) {
		let { pswp: r } = this, i = r.potentialIndex + e, a = r.getNumItems();
		if (r.canLoop()) {
			i = r.getLoopedIndex(i);
			let t = (e + a) % a;
			e = t <= a / 2 ? t : t - a;
		} else i < 0 ? i = 0 : i >= a && (i = a - 1), e = i - r.potentialIndex;
		r.potentialIndex = i, this._currPositionIndex -= e, r.animations.stopMainScroll();
		let o = this.getCurrSlideX();
		if (!t) this.moveTo(o), this.updateCurrItem();
		else {
			r.animations.startSpring({
				isMainScroll: !0,
				start: this.x,
				end: o,
				velocity: n || 0,
				naturalFrequency: 30,
				dampingRatio: 1,
				onUpdate: (e) => {
					this.moveTo(e);
				},
				onComplete: () => {
					this.updateCurrItem(), r.appendHeavy();
				}
			});
			let e = r.potentialIndex - r.currIndex;
			if (r.canLoop()) {
				let t = (e + a) % a;
				e = t <= a / 2 ? t : t - a;
			}
			Math.abs(e) > 1 && this.updateCurrItem();
		}
		return !!e;
	}
	getCurrSlideX() {
		return this.slideWidth * this._currPositionIndex;
	}
	isShifted() {
		return this.x !== this.getCurrSlideX();
	}
	updateCurrItem() {
		let { pswp: e } = this, t = this._prevPositionIndex - this._currPositionIndex;
		if (!t) return;
		this._prevPositionIndex = this._currPositionIndex, e.currIndex = e.potentialIndex;
		let n = Math.abs(t), r;
		n >= 3 && (this._containerShiftIndex += t + (t > 0 ? -3 : 3), n = 3, this.itemHolders.forEach((e) => {
			var t;
			(t = e.slide) == null || t.destroy(), e.slide = void 0;
		}));
		for (let i = 0; i < n; i++) t > 0 ? (r = this.itemHolders.shift(), r && (this.itemHolders[2] = r, this._containerShiftIndex++, L2(r.el, (this._containerShiftIndex + 2) * this.slideWidth), e.setContent(r, e.currIndex - n + i + 2))) : (r = this.itemHolders.pop(), r && (this.itemHolders.unshift(r), this._containerShiftIndex--, L2(r.el, this._containerShiftIndex * this.slideWidth), e.setContent(r, e.currIndex + n - i - 2)));
		Math.abs(this._containerShiftIndex) > 50 && !this.isShifted() && (this.resetPosition(), this.resize()), e.animations.stopAllPan(), this.itemHolders.forEach((e, t) => {
			e.slide && e.slide.setIsActive(t === 1);
		}), e.currSlide = this.itemHolders[1]?.slide, e.contentLoader.updateLazy(t), e.currSlide && e.currSlide.applyCurrentZoomPan(), e.dispatch("change");
	}
	moveTo(e, t) {
		if (!this.pswp.canLoop() && t) {
			let t = (this.slideWidth * this._currPositionIndex - e) / this.slideWidth;
			t += this.pswp.currIndex;
			let n = Math.round(e - this.x);
			(t < 0 && n > 0 || t >= this.pswp.getNumItems() - 1 && n < 0) && (e = this.x + n * v4);
		}
		this.x = e, this.pswp.container && L2(this.pswp.container, e), this.pswp.dispatch("moveMainScroll", {
			x: e,
			dragging: t ?? !1
		});
	}
}, b4 = {
	Escape: 27,
	z: 90,
	ArrowLeft: 37,
	ArrowUp: 38,
	ArrowRight: 39,
	ArrowDown: 40,
	Tab: 9
}, x4 = (e, t) => t ? e : b4[e], S4 = class {
	constructor(e) {
		this.pswp = e, this._wasFocused = !1, e.on("bindEvents", () => {
			e.options.trapFocus && (e.options.initialPointerPos || this._focusRoot(), e.events.add(document, "focusin", this._onFocusIn.bind(this))), e.events.add(document, "keydown", this._onKeyDown.bind(this));
		});
		let t = document.activeElement;
		e.on("destroy", () => {
			e.options.returnFocus && t && this._wasFocused && t.focus();
		});
	}
	_focusRoot() {
		!this._wasFocused && this.pswp.element && (this.pswp.element.focus(), this._wasFocused = !0);
	}
	_onKeyDown(e) {
		let { pswp: t } = this;
		if (t.dispatch("keydown", { originalEvent: e }).defaultPrevented || W2(e)) return;
		let n, r, i = !1, a = "key" in e;
		switch (a ? e.key : e.keyCode) {
			case x4("Escape", a):
				t.options.escKey && (n = "close");
				break;
			case x4("z", a):
				n = "toggleZoom";
				break;
			case x4("ArrowLeft", a):
				r = "x";
				break;
			case x4("ArrowUp", a):
				r = "y";
				break;
			case x4("ArrowRight", a):
				r = "x", i = !0;
				break;
			case x4("ArrowDown", a):
				i = !0, r = "y";
				break;
			case x4("Tab", a): this._focusRoot();
		}
		if (r) {
			e.preventDefault();
			let { currSlide: a } = t;
			t.options.arrowKeys && r === "x" && t.getNumItems() > 1 ? n = i ? "next" : "prev" : a && a.currZoomLevel > a.zoomLevels.fit && (a.pan[r] += i ? -80 : 80, a.panTo(a.pan.x, a.pan.y));
		}
		n && (e.preventDefault(), t[n]());
	}
	_onFocusIn(e) {
		let { template: t } = this.pswp;
		t && document !== e.target && t !== e.target && !t.contains(e.target) && t.focus();
	}
}, C4 = "cubic-bezier(.4,0,.22,1)", w4 = class {
	constructor(e) {
		this.props = e;
		let { target: t, onComplete: n, transform: r, onFinish: i = () => {}, duration: a = 333, easing: o = C4 } = e;
		this.onFinish = i;
		let s = r ? "transform" : "opacity", c = e[s] ?? "";
		this._target = t, this._onComplete = n, this._finished = !1, this._onTransitionEnd = this._onTransitionEnd.bind(this), this._helperTimeout = setTimeout(() => {
			z2(t, s, a, o), this._helperTimeout = setTimeout(() => {
				t.addEventListener("transitionend", this._onTransitionEnd, !1), t.addEventListener("transitioncancel", this._onTransitionEnd, !1), this._helperTimeout = setTimeout(() => {
					this._finalizeAnimation();
				}, a + 500), t.style[s] = c;
			}, 30);
		}, 0);
	}
	_onTransitionEnd(e) {
		e.target === this._target && this._finalizeAnimation();
	}
	_finalizeAnimation() {
		this._finished || (this._finished = !0, this.onFinish(), this._onComplete && this._onComplete());
	}
	destroy() {
		this._helperTimeout && clearTimeout(this._helperTimeout), V2(this._target), this._target.removeEventListener("transitionend", this._onTransitionEnd, !1), this._target.removeEventListener("transitioncancel", this._onTransitionEnd, !1), this._finished || this._finalizeAnimation();
	}
}, T4 = 12, E4 = .75, D4 = class {
	constructor(e, t, n) {
		this.velocity = e * 1e3, this._dampingRatio = t || E4, this._naturalFrequency = n || T4, this._dampedFrequency = this._naturalFrequency, this._dampingRatio < 1 && (this._dampedFrequency *= Math.sqrt(1 - this._dampingRatio * this._dampingRatio));
	}
	easeFrame(e, t) {
		let n = 0, r;
		t /= 1e3;
		let i = Math.E ** (-this._dampingRatio * this._naturalFrequency * t);
		if (this._dampingRatio === 1) r = this.velocity + this._naturalFrequency * e, n = (e + r * t) * i, this.velocity = n * -this._naturalFrequency + r * i;
		else if (this._dampingRatio < 1) {
			r = 1 / this._dampedFrequency * (this._dampingRatio * this._naturalFrequency * e + this.velocity);
			let a = Math.cos(this._dampedFrequency * t), o = Math.sin(this._dampedFrequency * t);
			n = i * (e * a + r * o), this.velocity = n * -this._naturalFrequency * this._dampingRatio + i * (-this._dampedFrequency * e * o + this._dampedFrequency * r * a);
		}
		return n;
	}
}, O4 = class {
	constructor(e) {
		this.props = e, this._raf = 0;
		let { start: t, end: n, velocity: r, onUpdate: i, onComplete: a, onFinish: o = () => {}, dampingRatio: s, naturalFrequency: c } = e;
		this.onFinish = o;
		let l = new D4(r, s, c), u = Date.now(), d = t - n, f = () => {
			this._raf && (d = l.easeFrame(d, Date.now() - u), Math.abs(d) < 1 && Math.abs(l.velocity) < 50 ? (i(n), a && a(), this.onFinish()) : (u = Date.now(), i(d + n), this._raf = requestAnimationFrame(f)));
		};
		this._raf = requestAnimationFrame(f);
	}
	destroy() {
		this._raf >= 0 && cancelAnimationFrame(this._raf), this._raf = 0;
	}
}, k4 = class {
	constructor() {
		this.activeAnimations = [];
	}
	startSpring(e) {
		this._start(e, !0);
	}
	startTransition(e) {
		this._start(e);
	}
	_start(e, t) {
		let n = t ? new O4(e) : new w4(e);
		return this.activeAnimations.push(n), n.onFinish = () => this.stop(n), n;
	}
	stop(e) {
		e.destroy();
		let t = this.activeAnimations.indexOf(e);
		t > -1 && this.activeAnimations.splice(t, 1);
	}
	stopAll() {
		this.activeAnimations.forEach((e) => {
			e.destroy();
		}), this.activeAnimations = [];
	}
	stopAllPan() {
		this.activeAnimations = this.activeAnimations.filter((e) => !e.props.isPan || (e.destroy(), !1));
	}
	stopMainScroll() {
		this.activeAnimations = this.activeAnimations.filter((e) => !e.props.isMainScroll || (e.destroy(), !1));
	}
	isPanRunning() {
		return this.activeAnimations.some((e) => e.props.isPan);
	}
}, A4 = class {
	constructor(e) {
		this.pswp = e, e.events.add(e.element, "wheel", this._onWheel.bind(this));
	}
	_onWheel(e) {
		e.preventDefault();
		let { currSlide: t } = this.pswp, { deltaX: n, deltaY: r } = e;
		if (t && !this.pswp.dispatch("wheel", { originalEvent: e }).defaultPrevented) {
			if (e.ctrlKey || this.pswp.options.wheelToZoom) {
				if (t.isZoomable()) {
					let n = -r;
					e.deltaMode === 1 ? n *= .05 : n *= e.deltaMode ? 1 : .002, n = 2 ** n;
					let i = t.currZoomLevel * n;
					t.zoomTo(i, {
						x: e.clientX,
						y: e.clientY
					});
				}
			} else t.isPannable() && (e.deltaMode === 1 && (n *= 18, r *= 18), t.panTo(t.pan.x - n, t.pan.y - r));
		}
	}
};
function j4(e) {
	if (typeof e == "string") return e;
	if (!e || !e.isCustomSVG) return "";
	let t = e, n = "<svg aria-hidden=\"true\" class=\"pswp__icn\" viewBox=\"0 0 %d %d\" width=\"%d\" height=\"%d\">";
	return n = n.split("%d").join(t.size || 32), t.outlineID && (n += "<use class=\"pswp__icn-shadow\" xlink:href=\"#" + t.outlineID + "\"/>"), n += t.inner, n += "</svg>", n;
}
var M4 = class {
	constructor(e, t) {
		var n;
		let r = t.name || t.className, i = t.html;
		if (e.options[r] === !1) return;
		typeof e.options[r + "SVG"] == "string" && (i = e.options[r + "SVG"]), e.dispatch("uiElementCreate", { data: t });
		let a = "";
		t.isButton ? (a += "pswp__button ", a += t.className || `pswp__button--${t.name}`) : a += t.className || `pswp__${t.name}`;
		let o = t.isButton ? t.tagName || "button" : t.tagName || "div";
		o = o.toLowerCase();
		let s = A2(a, o);
		if (t.isButton) {
			o === "button" && (s.type = "button");
			let { title: n } = t, { ariaLabel: i } = t;
			typeof e.options[r + "Title"] == "string" && (n = e.options[r + "Title"]), n && (s.title = n);
			let a = i || n;
			a && s.setAttribute("aria-label", a);
		}
		s.innerHTML = j4(i), t.onInit && t.onInit(s, e), t.onClick && (s.onclick = (n) => {
			typeof t.onClick == "string" ? e[t.onClick]() : typeof t.onClick == "function" && t.onClick(n, s, e);
		});
		let c = t.appendTo || "bar", l = e.element;
		c === "bar" ? (e.topBar ||= A2("pswp__top-bar pswp__hide-on-close", "div", e.scrollWrap), l = e.topBar) : (s.classList.add("pswp__hide-on-close"), c === "wrapper" && (l = e.scrollWrap)), (n = l) == null || n.appendChild(e.applyFilters("uiElement", s, t));
	}
};
function N4(e, t, n) {
	e.classList.add("pswp__button--arrow"), e.setAttribute("aria-controls", "pswp__items"), t.on("change", () => {
		t.options.loop || (e.disabled = n ? !(t.currIndex < t.getNumItems() - 1) : !(t.currIndex > 0));
	});
}
var P4 = {
	name: "arrowPrev",
	className: "pswp__button--arrow--prev",
	title: "Previous",
	order: 10,
	isButton: !0,
	appendTo: "wrapper",
	html: {
		isCustomSVG: !0,
		size: 60,
		inner: "<path d=\"M29 43l-3 3-16-16 16-16 3 3-13 13 13 13z\" id=\"pswp__icn-arrow\"/>",
		outlineID: "pswp__icn-arrow"
	},
	onClick: "prev",
	onInit: N4
}, F4 = {
	name: "arrowNext",
	className: "pswp__button--arrow--next",
	title: "Next",
	order: 11,
	isButton: !0,
	appendTo: "wrapper",
	html: {
		isCustomSVG: !0,
		size: 60,
		inner: "<use xlink:href=\"#pswp__icn-arrow\"/>",
		outlineID: "pswp__icn-arrow"
	},
	onClick: "next",
	onInit: (e, t) => {
		N4(e, t, !0);
	}
}, I4 = {
	name: "close",
	title: "Close",
	order: 20,
	isButton: !0,
	html: {
		isCustomSVG: !0,
		inner: "<path d=\"M24 10l-2-2-6 6-6-6-2 2 6 6-6 6 2 2 6-6 6 6 2-2-6-6z\" id=\"pswp__icn-close\"/>",
		outlineID: "pswp__icn-close"
	},
	onClick: "close"
}, L4 = {
	name: "zoom",
	title: "Zoom",
	order: 10,
	isButton: !0,
	html: {
		isCustomSVG: !0,
		inner: "<path d=\"M17.426 19.926a6 6 0 1 1 1.5-1.5L23 22.5 21.5 24l-4.074-4.074z\" id=\"pswp__icn-zoom\"/><path fill=\"currentColor\" class=\"pswp__zoom-icn-bar-h\" d=\"M11 16v-2h6v2z\"/><path fill=\"currentColor\" class=\"pswp__zoom-icn-bar-v\" d=\"M13 12h2v6h-2z\"/>",
		outlineID: "pswp__icn-zoom"
	},
	onClick: "toggleZoom"
}, R4 = {
	name: "preloader",
	appendTo: "bar",
	order: 7,
	html: {
		isCustomSVG: !0,
		inner: "<path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M21.2 16a5.2 5.2 0 1 1-5.2-5.2V8a8 8 0 1 0 8 8h-2.8Z\" id=\"pswp__icn-loading\"/>",
		outlineID: "pswp__icn-loading"
	},
	onInit: (e, t) => {
		let n, r = null, i = (t, n) => {
			e.classList.toggle("pswp__preloader--" + t, n);
		}, a = (e) => {
			n !== e && (n = e, i("active", e));
		}, o = () => {
			var e;
			(e = t.currSlide) != null && e.content.isLoading() ? r ||= setTimeout(() => {
				a(!!t.currSlide?.content.isLoading()), r = null;
			}, t.options.preloaderDelay) : (a(!1), r &&= (clearTimeout(r), null));
		};
		t.on("change", o), t.on("loadComplete", (e) => {
			t.currSlide === e.slide && o();
		}), t.ui && (t.ui.updatePreloaderVisibility = o);
	}
}, z4 = {
	name: "counter",
	order: 5,
	onInit: (e, t) => {
		t.on("change", () => {
			e.innerText = t.currIndex + 1 + t.options.indexIndicatorSep + t.getNumItems();
		});
	}
};
function B4(e, t) {
	e.classList.toggle("pswp--zoomed-in", t);
}
var V4 = class {
	constructor(e) {
		this.pswp = e, this.isRegistered = !1, this.uiElementsData = [], this.items = [], this.updatePreloaderVisibility = () => {}, this._lastUpdatedZoomLevel = void 0;
	}
	init() {
		let { pswp: e } = this;
		this.isRegistered = !1, this.uiElementsData = [
			I4,
			P4,
			F4,
			L4,
			R4,
			z4
		], e.dispatch("uiRegister"), this.uiElementsData.sort((e, t) => (e.order || 0) - (t.order || 0)), this.items = [], this.isRegistered = !0, this.uiElementsData.forEach((e) => {
			this.registerElement(e);
		}), e.on("change", () => {
			var t;
			(t = e.element) == null || t.classList.toggle("pswp--one-slide", e.getNumItems() === 1);
		}), e.on("zoomPanUpdate", () => this._onZoomPanUpdate());
	}
	registerElement(e) {
		this.isRegistered ? this.items.push(new M4(this.pswp, e)) : this.uiElementsData.push(e);
	}
	_onZoomPanUpdate() {
		let { template: e, currSlide: t, options: n } = this.pswp;
		if (this.pswp.opener.isClosing || !e || !t) return;
		let { currZoomLevel: r } = t;
		if (this.pswp.opener.isOpen || (r = t.zoomLevels.initial), r === this._lastUpdatedZoomLevel) return;
		this._lastUpdatedZoomLevel = r;
		let i = t.zoomLevels.initial - t.zoomLevels.secondary;
		Math.abs(i) < .01 || !t.isZoomable() ? (B4(e, !1), e.classList.remove("pswp--zoom-allowed")) : (e.classList.add("pswp--zoom-allowed"), B4(e, (r === t.zoomLevels.initial ? t.zoomLevels.secondary : t.zoomLevels.initial) <= r), (n.imageClickAction === "zoom" || n.imageClickAction === "zoom-or-close") && e.classList.add("pswp--click-to-zoom"));
	}
};
function H4(e) {
	let t = e.getBoundingClientRect();
	return {
		x: t.left,
		y: t.top,
		w: t.width
	};
}
function U4(e, t, n) {
	let r = e.getBoundingClientRect(), i = r.width / t, a = r.height / n, o = i > a ? i : a, s = (r.width - t * o) / 2, c = (r.height - n * o) / 2, l = {
		x: r.left + s,
		y: r.top + c,
		w: t * o
	};
	return l.innerRect = {
		w: r.width,
		h: r.height,
		x: s,
		y: c
	}, l;
}
function W4(e, t, n) {
	let r = n.dispatch("thumbBounds", {
		index: e,
		itemData: t,
		instance: n
	});
	if (r.thumbBounds) return r.thumbBounds;
	let { element: i } = t, a, o;
	if (i && n.options.thumbSelector !== !1) {
		let e = n.options.thumbSelector || "img";
		o = i.matches(e) ? i : i.querySelector(e);
	}
	return o = n.applyFilters("thumbEl", o, t, e), o && (a = t.thumbCropped ? U4(o, t.width || t.w || 0, t.height || t.h || 0) : H4(o)), n.applyFilters("thumbBounds", a, t, e);
}
var G4 = class {
	constructor(e, t) {
		this.type = e, this.defaultPrevented = !1, t && Object.assign(this, t);
	}
	preventDefault() {
		this.defaultPrevented = !0;
	}
}, K4 = class {
	constructor() {
		this._listeners = {}, this._filters = {}, this.pswp = void 0, this.options = void 0;
	}
	addFilter(e, t, n = 100) {
		var r, i, a;
		this._filters[e] || (this._filters[e] = []), (r = this._filters[e]) == null || r.push({
			fn: t,
			priority: n
		}), (i = this._filters[e]) == null || i.sort((e, t) => e.priority - t.priority), (a = this.pswp) == null || a.addFilter(e, t, n);
	}
	removeFilter(e, t) {
		this._filters[e] && (this._filters[e] = this._filters[e].filter((e) => e.fn !== t)), this.pswp && this.pswp.removeFilter(e, t);
	}
	applyFilters(e, ...t) {
		var n;
		return (n = this._filters[e]) == null || n.forEach((e) => {
			t[0] = e.fn.apply(this, t);
		}), t[0];
	}
	on(e, t) {
		var n, r;
		this._listeners[e] || (this._listeners[e] = []), (n = this._listeners[e]) == null || n.push(t), (r = this.pswp) == null || r.on(e, t);
	}
	off(e, t) {
		var n;
		this._listeners[e] && (this._listeners[e] = this._listeners[e].filter((e) => t !== e)), (n = this.pswp) == null || n.off(e, t);
	}
	dispatch(e, t) {
		var n;
		if (this.pswp) return this.pswp.dispatch(e, t);
		let r = new G4(e, t);
		return (n = this._listeners[e]) == null || n.forEach((e) => {
			e.call(this, r);
		}), r;
	}
}, q4 = class {
	constructor(e, t) {
		if (this.element = A2("pswp__img pswp__img--placeholder", e ? "img" : "div", t), e) {
			let t = this.element;
			t.decoding = "async", t.alt = "", t.src = e, t.setAttribute("role", "presentation");
		}
		this.element.setAttribute("aria-hidden", "true");
	}
	setDisplayedSize(e, t) {
		this.element && (this.element.tagName === "IMG" ? (B2(this.element, 250, "auto"), this.element.style.transformOrigin = "0 0", this.element.style.transform = I2(0, 0, e / 250)) : B2(this.element, e, t));
	}
	destroy() {
		var e;
		(e = this.element) != null && e.parentNode && this.element.remove(), this.element = null;
	}
}, J4 = class {
	constructor(e, t, n) {
		this.instance = t, this.data = e, this.index = n, this.element = void 0, this.placeholder = void 0, this.slide = void 0, this.displayedImageWidth = 0, this.displayedImageHeight = 0, this.width = Number(this.data.w) || Number(this.data.width) || 0, this.height = Number(this.data.h) || Number(this.data.height) || 0, this.isAttached = !1, this.hasSlide = !1, this.isDecoding = !1, this.state = U2.IDLE, this.type = this.data.type ? this.data.type : this.data.src ? "image" : "html", this.instance.dispatch("contentInit", { content: this });
	}
	removePlaceholder() {
		this.placeholder && !this.keepPlaceholder() && setTimeout(() => {
			this.placeholder &&= (this.placeholder.destroy(), void 0);
		}, 1e3);
	}
	load(e, t) {
		if (this.slide && this.usePlaceholder()) {
			if (this.placeholder) {
				let e = this.placeholder.element;
				e && !e.parentElement && this.slide.container.prepend(e);
			} else {
				let e = this.instance.applyFilters("placeholderSrc", this.data.msrc && this.slide.isFirstSlide ? this.data.msrc : !1, this);
				this.placeholder = new q4(e, this.slide.container);
			}
		}
		this.element && !t || this.instance.dispatch("contentLoad", {
			content: this,
			isLazy: e
		}).defaultPrevented || (this.isImageContent() ? (this.element = A2("pswp__img", "img"), this.displayedImageWidth && this.loadImage(e)) : (this.element = A2("pswp__content", "div"), this.element.innerHTML = this.data.html || ""), t && this.slide && this.slide.updateContentSize(!0));
	}
	loadImage(e) {
		if (!this.isImageContent() || !this.element || this.instance.dispatch("contentLoadImage", {
			content: this,
			isLazy: e
		}).defaultPrevented) return;
		let t = this.element;
		this.updateSrcsetSizes(), this.data.srcset && (t.srcset = this.data.srcset), t.src = this.data.src ?? "", t.alt = this.data.alt ?? "", this.state = U2.LOADING, t.complete ? this.onLoaded() : (t.onload = () => {
			this.onLoaded();
		}, t.onerror = () => {
			this.onError();
		});
	}
	setSlide(e) {
		this.slide = e, this.hasSlide = !0, this.instance = e.pswp;
	}
	onLoaded() {
		this.state = U2.LOADED, this.slide && this.element && (this.instance.dispatch("loadComplete", {
			slide: this.slide,
			content: this
		}), this.slide.isActive && this.slide.heavyAppended && !this.element.parentNode && (this.append(), this.slide.updateContentSize(!0)), (this.state === U2.LOADED || this.state === U2.ERROR) && this.removePlaceholder());
	}
	onError() {
		this.state = U2.ERROR, this.slide && (this.displayError(), this.instance.dispatch("loadComplete", {
			slide: this.slide,
			isError: !0,
			content: this
		}), this.instance.dispatch("loadError", {
			slide: this.slide,
			content: this
		}));
	}
	isLoading() {
		return this.instance.applyFilters("isContentLoading", this.state === U2.LOADING, this);
	}
	isError() {
		return this.state === U2.ERROR;
	}
	isImageContent() {
		return this.type === "image";
	}
	setDisplayedSize(e, t) {
		if (this.element && (this.placeholder && this.placeholder.setDisplayedSize(e, t), !this.instance.dispatch("contentResize", {
			content: this,
			width: e,
			height: t
		}).defaultPrevented && (B2(this.element, e, t), this.isImageContent() && !this.isError()))) {
			let n = !this.displayedImageWidth && e;
			this.displayedImageWidth = e, this.displayedImageHeight = t, n ? this.loadImage(!1) : this.updateSrcsetSizes(), this.slide && this.instance.dispatch("imageSizeChange", {
				slide: this.slide,
				width: e,
				height: t,
				content: this
			});
		}
	}
	isZoomable() {
		return this.instance.applyFilters("isContentZoomable", this.isImageContent() && this.state !== U2.ERROR, this);
	}
	updateSrcsetSizes() {
		if (!this.isImageContent() || !this.element || !this.data.srcset) return;
		let e = this.element, t = this.instance.applyFilters("srcsetSizesWidth", this.displayedImageWidth, this);
		(!e.dataset.largestUsedSize || t > parseInt(e.dataset.largestUsedSize, 10)) && (e.sizes = t + "px", e.dataset.largestUsedSize = String(t));
	}
	usePlaceholder() {
		return this.instance.applyFilters("useContentPlaceholder", this.isImageContent(), this);
	}
	lazyLoad() {
		this.instance.dispatch("contentLazyLoad", { content: this }).defaultPrevented || this.load(!0);
	}
	keepPlaceholder() {
		return this.instance.applyFilters("isKeepingPlaceholder", this.isLoading(), this);
	}
	destroy() {
		this.hasSlide = !1, this.slide = void 0, this.instance.dispatch("contentDestroy", { content: this }).defaultPrevented || (this.remove(), this.placeholder &&= (this.placeholder.destroy(), void 0), this.isImageContent() && this.element && (this.element.onload = null, this.element.onerror = null, this.element = void 0));
	}
	displayError() {
		if (this.slide) {
			let e = A2("pswp__error-msg", "div");
			e.innerText = this.instance.options?.errorMsg ?? "", e = this.instance.applyFilters("contentErrorElement", e, this), this.element = A2("pswp__content pswp__error-msg-container", "div"), this.element.appendChild(e), this.slide.container.innerText = "", this.slide.container.appendChild(this.element), this.slide.updateContentSize(!0), this.removePlaceholder();
		}
	}
	append() {
		if (this.isAttached || !this.element) return;
		if (this.isAttached = !0, this.state === U2.ERROR) {
			this.displayError();
			return;
		}
		if (this.instance.dispatch("contentAppend", { content: this }).defaultPrevented) return;
		let e = "decode" in this.element;
		this.isImageContent() ? e && this.slide && (!this.slide.isActive || K2()) ? (this.isDecoding = !0, this.element.decode().catch(() => {}).finally(() => {
			this.isDecoding = !1, this.appendImage();
		})) : this.appendImage() : this.slide && !this.element.parentNode && this.slide.container.appendChild(this.element);
	}
	activate() {
		!this.instance.dispatch("contentActivate", { content: this }).defaultPrevented && this.slide && (this.isImageContent() && this.isDecoding && !K2() ? this.appendImage() : this.isError() && this.load(!1, !0), this.slide.holderElement && this.slide.holderElement.setAttribute("aria-hidden", "false"));
	}
	deactivate() {
		this.instance.dispatch("contentDeactivate", { content: this }), this.slide && this.slide.holderElement && this.slide.holderElement.setAttribute("aria-hidden", "true");
	}
	remove() {
		this.isAttached = !1, this.instance.dispatch("contentRemove", { content: this }).defaultPrevented || (this.element && this.element.parentNode && this.element.remove(), this.placeholder && this.placeholder.element && this.placeholder.element.remove());
	}
	appendImage() {
		this.isAttached && (this.instance.dispatch("contentAppendImage", { content: this }).defaultPrevented || (this.slide && this.element && !this.element.parentNode && this.slide.container.appendChild(this.element), (this.state === U2.LOADED || this.state === U2.ERROR) && this.removePlaceholder()));
	}
}, Y4 = 5;
function X4(e, t, n) {
	let r = t.createContentFromData(e, n), i, { options: a } = t;
	if (a) {
		i = new e4(a, e, -1);
		let o;
		o = t.pswp ? t.pswp.viewportSize : Y2(a, t);
		let s = Z2(a, o, e, n);
		i.update(r.width, r.height, s);
	}
	return r.lazyLoad(), i && r.setDisplayedSize(Math.ceil(r.width * i.initial), Math.ceil(r.height * i.initial)), r;
}
function Z4(e, t) {
	let n = t.getItemData(e);
	if (!t.dispatch("lazyLoadSlide", {
		index: e,
		itemData: n
	}).defaultPrevented) return X4(n, t, e);
}
var Q4 = class {
	constructor(e) {
		this.pswp = e, this.limit = Math.max(e.options.preload[0] + e.options.preload[1] + 1, Y4), this._cachedItems = [];
	}
	updateLazy(e) {
		let { pswp: t } = this;
		if (t.dispatch("lazyLoad").defaultPrevented) return;
		let { preload: n } = t.options, r = e === void 0 || e >= 0, i = 0;
		for (; i <= n[1]; i++) this.loadSlideByIndex(t.currIndex + (r ? i : -i));
		for (i = 1; i <= n[0]; i++) this.loadSlideByIndex(t.currIndex + (r ? -i : i));
	}
	loadSlideByIndex(e) {
		let t = this.pswp.getLoopedIndex(e), n = this.getContentByIndex(t);
		n || (n = Z4(t, this.pswp), n && this.addToCache(n));
	}
	getContentBySlide(e) {
		let t = this.getContentByIndex(e.index);
		return t || (t = this.pswp.createContentFromData(e.data, e.index), this.addToCache(t)), t.setSlide(e), t;
	}
	addToCache(e) {
		if (this.removeByIndex(e.index), this._cachedItems.push(e), this._cachedItems.length > this.limit) {
			let e = this._cachedItems.findIndex((e) => !e.isAttached && !e.hasSlide);
			e !== -1 && this._cachedItems.splice(e, 1)[0].destroy();
		}
	}
	removeByIndex(e) {
		let t = this._cachedItems.findIndex((t) => t.index === e);
		t !== -1 && this._cachedItems.splice(t, 1);
	}
	getContentByIndex(e) {
		return this._cachedItems.find((t) => t.index === e);
	}
	destroy() {
		this._cachedItems.forEach((e) => e.destroy()), this._cachedItems = [];
	}
}, $4 = class extends K4 {
	getNumItems() {
		let e = 0, t = this.options?.dataSource;
		t && "length" in t ? e = t.length : t && "gallery" in t && (t.items ||= this._getGalleryDOMElements(t.gallery), t.items && (e = t.items.length));
		let n = this.dispatch("numItems", {
			dataSource: t,
			numItems: e
		});
		return this.applyFilters("numItems", n.numItems, t);
	}
	createContentFromData(e, t) {
		return new J4(e, this, t);
	}
	getItemData(e) {
		let t = this.options?.dataSource, n = {};
		Array.isArray(t) ? n = t[e] : t && "gallery" in t && (t.items ||= this._getGalleryDOMElements(t.gallery), n = t.items[e]);
		let r = n;
		r instanceof Element && (r = this._domElementToItemData(r));
		let i = this.dispatch("itemData", {
			itemData: r || {},
			index: e
		});
		return this.applyFilters("itemData", i.itemData, e);
	}
	_getGalleryDOMElements(e) {
		var t, n;
		return (t = this.options) != null && t.children || (n = this.options) != null && n.childSelector ? G2(this.options.children, this.options.childSelector, e) || [] : [e];
	}
	_domElementToItemData(e) {
		let t = { element: e }, n = e.tagName === "A" ? e : e.querySelector("a");
		if (n) {
			t.src = n.dataset.pswpSrc || n.href, n.dataset.pswpSrcset && (t.srcset = n.dataset.pswpSrcset), t.width = n.dataset.pswpWidth ? parseInt(n.dataset.pswpWidth, 10) : 0, t.height = n.dataset.pswpHeight ? parseInt(n.dataset.pswpHeight, 10) : 0, t.w = t.width, t.h = t.height, n.dataset.pswpType && (t.type = n.dataset.pswpType);
			let r = e.querySelector("img");
			r && (t.msrc = r.currentSrc || r.src, t.alt = r.getAttribute("alt") ?? ""), (n.dataset.pswpCropped || n.dataset.cropped) && (t.thumbCropped = !0);
		}
		return this.applyFilters("domItemData", t, e, n);
	}
	lazyLoadData(e, t) {
		return X4(e, this, t);
	}
}, e3 = .003, t3 = class {
	constructor(e) {
		this.pswp = e, this.isClosed = !0, this.isOpen = !1, this.isClosing = !1, this.isOpening = !1, this._duration = void 0, this._useAnimation = !1, this._croppedZoom = !1, this._animateRootOpacity = !1, this._animateBgOpacity = !1, this._placeholder = void 0, this._opacityElement = void 0, this._cropContainer1 = void 0, this._cropContainer2 = void 0, this._thumbBounds = void 0, this._prepareOpen = this._prepareOpen.bind(this), e.on("firstZoomPan", this._prepareOpen);
	}
	open() {
		this._prepareOpen(), this._start();
	}
	close() {
		if (this.isClosed || this.isClosing || this.isOpening) return;
		let e = this.pswp.currSlide;
		this.isOpen = !1, this.isOpening = !1, this.isClosing = !0, this._duration = this.pswp.options.hideAnimationDuration, e && e.currZoomLevel * e.width >= this.pswp.options.maxWidthToAnimate && (this._duration = 0), this._applyStartProps(), setTimeout(() => {
			this._start();
		}, this._croppedZoom ? 30 : 0);
	}
	_prepareOpen() {
		if (this.pswp.off("firstZoomPan", this._prepareOpen), !this.isOpening) {
			let e = this.pswp.currSlide;
			this.isOpening = !0, this.isClosing = !1, this._duration = this.pswp.options.showAnimationDuration, e && e.zoomLevels.initial * e.width >= this.pswp.options.maxWidthToAnimate && (this._duration = 0), this._applyStartProps();
		}
	}
	_applyStartProps() {
		let { pswp: e } = this, t = this.pswp.currSlide, { options: n } = e;
		n.showHideAnimationType === "fade" ? (n.showHideOpacity = !0, this._thumbBounds = void 0) : n.showHideAnimationType === "none" ? (n.showHideOpacity = !1, this._duration = 0, this._thumbBounds = void 0) : this._thumbBounds = this.isOpening && e._initialThumbBounds ? e._initialThumbBounds : this.pswp.getThumbBounds(), this._placeholder = t?.getPlaceholderElement(), e.animations.stopAll(), this._useAnimation = !!(this._duration && this._duration > 50), this._animateZoom = !!this._thumbBounds && t?.content.usePlaceholder() && (!this.isClosing || !e.mainScroll.isShifted()), this._animateZoom ? this._animateRootOpacity = n.showHideOpacity ?? !1 : (this._animateRootOpacity = !0, this.isOpening && t && (t.zoomAndPanToInitial(), t.applyCurrentZoomPan())), this._animateBgOpacity = !this._animateRootOpacity && this.pswp.options.bgOpacity > e3, this._opacityElement = this._animateRootOpacity ? e.element : e.bg, this._useAnimation ? (this._animateZoom && this._thumbBounds && this._thumbBounds.innerRect ? (this._croppedZoom = !0, this._cropContainer1 = this.pswp.container, this._cropContainer2 = this.pswp.currSlide?.holderElement, e.container && (e.container.style.overflow = "hidden", e.container.style.width = e.viewportSize.x + "px")) : this._croppedZoom = !1, this.isOpening ? (this._animateRootOpacity ? (e.element && (e.element.style.opacity = String(e3)), e.applyBgOpacity(1)) : (this._animateBgOpacity && e.bg && (e.bg.style.opacity = String(e3)), e.element && (e.element.style.opacity = "1")), this._animateZoom && (this._setClosedStateZoomPan(), this._placeholder && (this._placeholder.style.willChange = "transform", this._placeholder.style.opacity = String(e3)))) : this.isClosing && (e.mainScroll.itemHolders[0] && (e.mainScroll.itemHolders[0].el.style.display = "none"), e.mainScroll.itemHolders[2] && (e.mainScroll.itemHolders[2].el.style.display = "none"), this._croppedZoom && e.mainScroll.x !== 0 && (e.mainScroll.resetPosition(), e.mainScroll.resize()))) : (this._duration = 0, this._animateZoom = !1, this._animateBgOpacity = !1, this._animateRootOpacity = !0, this.isOpening && (e.element && (e.element.style.opacity = String(e3)), e.applyBgOpacity(1)));
	}
	_start() {
		this.isOpening && this._useAnimation && this._placeholder && this._placeholder.tagName === "IMG" ? new Promise((e) => {
			let t = !1, n = !0;
			H2(this._placeholder).finally(() => {
				t = !0, n || e(!0);
			}), setTimeout(() => {
				n = !1, t && e(!0);
			}, 50), setTimeout(e, 250);
		}).finally(() => this._initiate()) : this._initiate();
	}
	_initiate() {
		var e, t;
		(e = this.pswp.element) == null || e.style.setProperty("--pswp-transition-duration", this._duration + "ms"), this.pswp.dispatch(this.isOpening ? "openingAnimationStart" : "closingAnimationStart"), this.pswp.dispatch("initialZoom" + (this.isOpening ? "In" : "Out")), (t = this.pswp.element) == null || t.classList.toggle("pswp--ui-visible", this.isOpening), this.isOpening ? (this._placeholder && (this._placeholder.style.opacity = "1"), this._animateToOpenState()) : this.isClosing && this._animateToClosedState(), this._useAnimation || this._onAnimationComplete();
	}
	_onAnimationComplete() {
		let { pswp: e } = this;
		if (this.isOpen = this.isOpening, this.isClosed = this.isClosing, this.isOpening = !1, this.isClosing = !1, e.dispatch(this.isOpen ? "openingAnimationEnd" : "closingAnimationEnd"), e.dispatch("initialZoom" + (this.isOpen ? "InEnd" : "OutEnd")), this.isClosed) e.destroy();
		else if (this.isOpen) {
			var t;
			this._animateZoom && e.container && (e.container.style.overflow = "visible", e.container.style.width = "100%"), (t = e.currSlide) == null || t.applyCurrentZoomPan();
		}
	}
	_animateToOpenState() {
		let { pswp: e } = this;
		this._animateZoom && (this._croppedZoom && this._cropContainer1 && this._cropContainer2 && (this._animateTo(this._cropContainer1, "transform", "translate3d(0,0,0)"), this._animateTo(this._cropContainer2, "transform", "none")), e.currSlide && (e.currSlide.zoomAndPanToInitial(), this._animateTo(e.currSlide.container, "transform", e.currSlide.getCurrentTransform()))), this._animateBgOpacity && e.bg && this._animateTo(e.bg, "opacity", String(e.options.bgOpacity)), this._animateRootOpacity && e.element && this._animateTo(e.element, "opacity", "1");
	}
	_animateToClosedState() {
		let { pswp: e } = this;
		this._animateZoom && this._setClosedStateZoomPan(!0), this._animateBgOpacity && e.bgOpacity > .01 && e.bg && this._animateTo(e.bg, "opacity", "0"), this._animateRootOpacity && e.element && this._animateTo(e.element, "opacity", "0");
	}
	_setClosedStateZoomPan(e) {
		if (!this._thumbBounds) return;
		let { pswp: t } = this, { innerRect: n } = this._thumbBounds, { currSlide: r, viewportSize: i } = t;
		if (this._croppedZoom && n && this._cropContainer1 && this._cropContainer2) {
			let t = -i.x + (this._thumbBounds.x - n.x) + n.w, r = -i.y + (this._thumbBounds.y - n.y) + n.h, a = i.x - n.w, o = i.y - n.h;
			e ? (this._animateTo(this._cropContainer1, "transform", I2(t, r)), this._animateTo(this._cropContainer2, "transform", I2(a, o))) : (L2(this._cropContainer1, t, r), L2(this._cropContainer2, a, o));
		}
		r && (j2(r.pan, n || this._thumbBounds), r.currZoomLevel = this._thumbBounds.w / r.width, e ? this._animateTo(r.container, "transform", r.getCurrentTransform()) : r.applyCurrentZoomPan());
	}
	_animateTo(e, t, n) {
		if (!this._duration) {
			e.style[t] = n;
			return;
		}
		let { animations: r } = this.pswp, i = {
			duration: this._duration,
			easing: this.pswp.options.easing,
			onComplete: () => {
				r.activeAnimations.length || this._onAnimationComplete();
			},
			target: e
		};
		i[t] = n, r.startTransition(i);
	}
}, n3 = {
	allowPanToNext: !0,
	spacing: .1,
	loop: !0,
	pinchToClose: !0,
	closeOnVerticalDrag: !0,
	hideAnimationDuration: 333,
	showAnimationDuration: 333,
	zoomAnimationDuration: 333,
	escKey: !0,
	arrowKeys: !0,
	trapFocus: !0,
	returnFocus: !0,
	maxWidthToAnimate: 4e3,
	clickToCloseNonZoomable: !0,
	imageClickAction: "zoom-or-close",
	bgClickAction: "close",
	tapAction: "toggle-controls",
	doubleTapAction: "zoom",
	indexIndicatorSep: " / ",
	preloaderDelay: 2e3,
	bgOpacity: .8,
	index: 0,
	errorMsg: "The image cannot be loaded",
	preload: [1, 2],
	easing: "cubic-bezier(.4,0,.22,1)"
}, r3 = class extends $4 {
	constructor(e) {
		super(), this.options = this._prepareOptions(e || {}), this.offset = {
			x: 0,
			y: 0
		}, this._prevViewportSize = {
			x: 0,
			y: 0
		}, this.viewportSize = {
			x: 0,
			y: 0
		}, this.bgOpacity = 1, this.currIndex = 0, this.potentialIndex = 0, this.isOpen = !1, this.isDestroying = !1, this.hasMouse = !1, this._initialItemData = {}, this._initialThumbBounds = void 0, this.topBar = void 0, this.element = void 0, this.template = void 0, this.container = void 0, this.scrollWrap = void 0, this.currSlide = void 0, this.events = new J2(), this.animations = new k4(), this.mainScroll = new y4(this), this.gestures = new _4(this), this.opener = new t3(this), this.keyboard = new S4(this), this.contentLoader = new Q4(this);
	}
	init() {
		if (this.isOpen || this.isDestroying) return !1;
		this.isOpen = !0, this.dispatch("init"), this.dispatch("beforeOpen"), this._createMainStructure();
		let e = "pswp--open";
		return this.gestures.supportsTouch && (e += " pswp--touch"), this.options.mainClass && (e += " " + this.options.mainClass), this.element && (this.element.className += " " + e), this.currIndex = this.options.index || 0, this.potentialIndex = this.currIndex, this.dispatch("firstUpdate"), this.scrollWheel = new A4(this), (Number.isNaN(this.currIndex) || this.currIndex < 0 || this.currIndex >= this.getNumItems()) && (this.currIndex = 0), this.gestures.supportsTouch || this.mouseDetected(), this.updateSize(), this.offset.y = window.pageYOffset, this._initialItemData = this.getItemData(this.currIndex), this.dispatch("gettingData", {
			index: this.currIndex,
			data: this._initialItemData,
			slide: void 0
		}), this._initialThumbBounds = this.getThumbBounds(), this.dispatch("initialLayout"), this.on("openingAnimationEnd", () => {
			let { itemHolders: e } = this.mainScroll;
			e[0] && (e[0].el.style.display = "block", this.setContent(e[0], this.currIndex - 1)), e[2] && (e[2].el.style.display = "block", this.setContent(e[2], this.currIndex + 1)), this.appendHeavy(), this.contentLoader.updateLazy(), this.events.add(window, "resize", this._handlePageResize.bind(this)), this.events.add(window, "scroll", this._updatePageScrollOffset.bind(this)), this.dispatch("bindEvents");
		}), this.mainScroll.itemHolders[1] && this.setContent(this.mainScroll.itemHolders[1], this.currIndex), this.dispatch("change"), this.opener.open(), this.dispatch("afterInit"), !0;
	}
	getLoopedIndex(e) {
		let t = this.getNumItems();
		return this.options.loop && (e > t - 1 && (e -= t), e < 0 && (e += t)), F2(e, 0, t - 1);
	}
	appendHeavy() {
		this.mainScroll.itemHolders.forEach((e) => {
			var t;
			(t = e.slide) == null || t.appendHeavy();
		});
	}
	goTo(e) {
		this.mainScroll.moveIndexBy(this.getLoopedIndex(e) - this.potentialIndex);
	}
	next() {
		this.goTo(this.potentialIndex + 1);
	}
	prev() {
		this.goTo(this.potentialIndex - 1);
	}
	zoomTo(...e) {
		var t;
		(t = this.currSlide) == null || t.zoomTo(...e);
	}
	toggleZoom() {
		var e;
		(e = this.currSlide) == null || e.toggleZoom();
	}
	close() {
		this.opener.isOpen && !this.isDestroying && (this.isDestroying = !0, this.dispatch("close"), this.events.removeAll(), this.opener.close());
	}
	destroy() {
		var e;
		this.isDestroying ? (this.dispatch("destroy"), this._listeners = {}, this.scrollWrap && (this.scrollWrap.ontouchmove = null, this.scrollWrap.ontouchend = null), (e = this.element) == null || e.remove(), this.mainScroll.itemHolders.forEach((e) => {
			var t;
			(t = e.slide) == null || t.destroy();
		}), this.contentLoader.destroy(), this.events.removeAll()) : (this.options.showHideAnimationType = "none", this.close());
	}
	refreshSlideContent(e) {
		this.contentLoader.removeByIndex(e), this.mainScroll.itemHolders.forEach((t, n) => {
			let r = (this.currSlide?.index ?? 0) - 1 + n;
			if (this.canLoop() && (r = this.getLoopedIndex(r)), r === e && (this.setContent(t, e, !0), n === 1)) {
				var i;
				this.currSlide = t.slide, (i = t.slide) == null || i.setIsActive(!0);
			}
		}), this.dispatch("change");
	}
	setContent(e, t, n) {
		if (this.canLoop() && (t = this.getLoopedIndex(t)), e.slide) {
			if (e.slide.index === t && !n) return;
			e.slide.destroy(), e.slide = void 0;
		}
		!this.canLoop() && (t < 0 || t >= this.getNumItems()) || (e.slide = new t4(this.getItemData(t), t, this), t === this.currIndex && (this.currSlide = e.slide), e.slide.append(e.el));
	}
	getViewportCenterPoint() {
		return {
			x: this.viewportSize.x / 2,
			y: this.viewportSize.y / 2
		};
	}
	updateSize(e) {
		if (this.isDestroying) return;
		let t = Y2(this.options, this);
		(e || !P2(t, this._prevViewportSize)) && (j2(this._prevViewportSize, t), this.dispatch("beforeResize"), j2(this.viewportSize, this._prevViewportSize), this._updatePageScrollOffset(), this.dispatch("viewportSize"), this.mainScroll.resize(this.opener.isOpen), !this.hasMouse && window.matchMedia("(any-hover: hover)").matches && this.mouseDetected(), this.dispatch("resize"));
	}
	applyBgOpacity(e) {
		this.bgOpacity = Math.max(e, 0), this.bg && (this.bg.style.opacity = String(this.bgOpacity * this.options.bgOpacity));
	}
	mouseDetected() {
		if (!this.hasMouse) {
			var e;
			this.hasMouse = !0, (e = this.element) == null || e.classList.add("pswp--has_mouse");
		}
	}
	_handlePageResize() {
		this.updateSize(), /iPhone|iPad|iPod/i.test(window.navigator.userAgent) && setTimeout(() => {
			this.updateSize();
		}, 500);
	}
	_updatePageScrollOffset() {
		this.setScrollOffset(0, window.pageYOffset);
	}
	setScrollOffset(e, t) {
		this.offset.x = e, this.offset.y = t, this.dispatch("updateScrollOffset");
	}
	_createMainStructure() {
		this.element = A2("pswp", "div"), this.element.setAttribute("tabindex", "-1"), this.element.setAttribute("role", "dialog"), this.template = this.element, this.bg = A2("pswp__bg", "div", this.element), this.scrollWrap = A2("pswp__scroll-wrap", "section", this.element), this.container = A2("pswp__container", "div", this.scrollWrap), this.scrollWrap.setAttribute("aria-roledescription", "carousel"), this.container.setAttribute("aria-live", "off"), this.container.setAttribute("id", "pswp__items"), this.mainScroll.appendHolders(), this.ui = new V4(this), this.ui.init(), (this.options.appendToEl || document.body).appendChild(this.element);
	}
	getThumbBounds() {
		return W4(this.currIndex, this.currSlide ? this.currSlide.data : this._initialItemData, this);
	}
	canLoop() {
		return this.options.loop && this.getNumItems() > 2;
	}
	_prepareOptions(e) {
		return window.matchMedia("(prefers-reduced-motion), (update: slow)").matches && (e.showHideAnimationType = "none", e.zoomAnimationDuration = 0), {
			...n3,
			...e
		};
	}
}, i3 = /* @__PURE__ */ new Set();
window.addEventListener("moshu-resource-deleted", (e) => {
	let t = e.detail?.id;
	for (let e of i3) e.asset.id === t && e.close();
});
function a3(e) {
	if (!e?.mime?.startsWith("image/")) return;
	let t = document.activeElement, n = new Image(), r, i = !1, a = {
		asset: e,
		close() {
			i = !0, r?.close(), i3.delete(a);
		}
	};
	return i3.add(a), n.src = e.url, n.decode().then(() => {
		if (i) return;
		r = new r3({
			dataSource: [{
				src: e.url,
				width: n.naturalWidth,
				height: n.naturalHeight,
				alt: e.name
			}],
			bgOpacity: .94,
			showHideAnimationType: "none",
			closeTitle: "关闭",
			zoomTitle: "缩放图片",
			arrowPrevTitle: "上一张",
			arrowNextTitle: "下一张",
			errorMsg: "图片暂时无法读取，请关闭后重试。"
		});
		let o = (e) => {
			e.key === "Escape" && (e.preventDefault(), e.stopPropagation(), r?.destroy());
		};
		r.on("afterInit", () => {
			r?.element?.setAttribute("aria-label", e.name), window.addEventListener("keydown", o, !0);
		}), r.on("uiRegister", () => {
			let t = !1;
			r.ui.registerElement({
				name: "actual-size",
				order: 8,
				isButton: !0,
				tagName: "button",
				title: "实际大小",
				html: "实际大小",
				onInit(e) {
					e.classList.add("fusion-image-zoom-toggle"), e.setAttribute("aria-pressed", "false");
				},
				onClick(e, n, r) {
					t = !t;
					let i = r.currSlide, a = t ? 1 : i?.zoomLevels.initial ?? 1;
					r.zoomTo(a, {
						x: r.viewportSize.x / 2,
						y: r.viewportSize.y / 2
					}, 180), n.textContent = t ? "适应窗口" : "实际大小", n.title = t ? "适应窗口" : "实际大小", n.setAttribute("aria-label", t ? "适应窗口" : "实际大小"), n.setAttribute("aria-pressed", String(t));
				}
			}), r.ui.registerElement({
				name: "download",
				order: 9,
				isButton: !0,
				tagName: "a",
				title: "下载原图",
				html: "下载原图",
				onInit(t) {
					let n = t;
					n.href = e.url, n.download = e.name, n.classList.add("fusion-image-download");
				}
			}), r.ui.registerElement({
				name: "caption",
				order: 9,
				isButton: !1,
				appendTo: "root",
				onInit(t) {
					t.textContent = `${e.name} · ${n.naturalWidth} × ${n.naturalHeight}`, t.classList.add("fusion-image-caption");
				}
			});
		}), r.on("destroy", () => {
			window.removeEventListener("keydown", o, !0), i3.delete(a), t?.isConnected && t.focus({ preventScroll: !0 });
		}), r.init();
	}).catch(() => {
		i3.delete(a), i || window.dispatchEvent(new CustomEvent("moshu-notify", { detail: "这张图片暂时无法读取，请检查文件是否仍在项目中。" }));
	}), a;
}
function o3(e) {
	for (let t of i3) t.asset.projectId === e.id && !e.assets.some((e) => e.id === t.asset.id) && t.close();
}
// frontend/src/resources.tsx
var s3 = {
	image: e2,
	audio: Ey,
	workflow: E2,
	document: Jy
};
function c3({ api: e, signal: t, projects: n, notify: r }) {
	let [i, a] = (0, c.useState)(""), [o, s] = (0, c.useState)(""), [l, u] = (0, c.useState)(""), [d, f] = (0, c.useState)([]), [p, m] = (0, c.useState)(null), [h, g] = (0, c.useState)(!0), [_, v] = (0, c.useState)(""), [y, b] = (0, c.useState)(0), [x, S] = (0, c.useState)(null), [C, w] = (0, c.useState)(""), [T, E] = (0, c.useState)(!1), D = (0, c.useRef)(0), O = (0, c.useRef)(""), [k, A] = (0, c.useState)(/* @__PURE__ */ new Set()), [j, M] = (0, c.useState)(!1), [N, P] = (0, c.useState)(!1);
	async function F(n = "") {
		let r = ++D.current;
		g(!0), v("");
		try {
			let a = new URLSearchParams({
				type: i,
				q: o.trim(),
				projectId: l,
				limit: "40"
			});
			n && a.set("cursor", n);
			let s = await e("/api/resources?" + a, { signal: t });
			if (t.aborted || r !== D.current) return;
			f((e) => n ? [...e, ...s.resources.filter((t) => !e.some((e) => e.id === t.id))] : s.resources), m(s.nextCursor || null);
		} catch (e) {
			!t.aborted && r === D.current && v(e.message);
		} finally {
			!t.aborted && r === D.current && g(!1);
		}
	}
	(0, c.useEffect)(() => {
		g(!0);
		let e = setTimeout(() => {
			f([]), m(null), F();
		}, 200);
		return () => {
			clearTimeout(e), D.current++;
		};
	}, [
		i,
		o,
		l,
		y
	]), (0, c.useEffect)(() => {
		A(/* @__PURE__ */ new Set());
	}, [
		i,
		o,
		l
	]);
	async function I() {
		if (x && C && !T) {
			E(!0);
			try {
				O.current ||= crypto.randomUUID(), await e(`/api/resources/${encodeURIComponent(x.id)}/copy`, {
					method: "POST",
					body: {
						projectId: C,
						requestId: O.current
					},
					signal: t
				}), t.aborted || (r("已复制到目标项目，原项目删除后也可继续使用。"), S(null), b((e) => e + 1));
			} catch (e) {
				t.aborted || r(e.message);
			} finally {
				t.aborted || E(!1);
			}
		}
	}
	async function ee() {
		if (j) return;
		M(!0);
		let n = [], i = 0;
		for (let r of d.filter((e) => k.has(e.id) && e.projectId)) {
			try {
				await e(`/api/projects/${r.projectId}/assets/${r.id}`, {
					method: "DELETE",
					signal: t
				}), i++, window.dispatchEvent(new CustomEvent("moshu-resource-deleted", { detail: {
					projectId: r.projectId,
					id: r.id
				} }));
			} catch (e) {
				n.push(r.name + "：" + e.message);
			}
			if (t.aborted) return;
		}
		M(!1), P(!1), A(/* @__PURE__ */ new Set()), b((e) => e + 1), r(`已移入回收站 ${i} 项。` + (n.length ? ` ${n.length} 项未删除：${n.join("；")}` : ""));
	}
	async function L(n) {
		try {
			let r = await e("/api/workflows/" + encodeURIComponent(n.id), { signal: t }), i = r.packet;
			i.format = "moshu-workflow", i.version = 1, i.name = r.name, r.metadata?.parameterBindings && (i.parameterBindings = r.metadata.parameterBindings);
			for (let e of i.files || []) {
				let n = await fetch(e.url, { signal: t });
				if (!n.ok) throw Error("工作流素材下载失败");
				let r = await n.blob();
				e.data = await new Promise((e, t) => {
					let n = new FileReader();
					n.onload = () => e(n.result), n.onerror = t, n.readAsDataURL(r);
				}), delete e.url, delete e.blob;
			}
			let a = new Blob([JSON.stringify(i, null, 2)], { type: "application/json" }), o = URL.createObjectURL(a), s = document.createElement("a");
			s.href = o, s.download = n.name + ".json", s.click(), setTimeout(() => URL.revokeObjectURL(o), 1e3);
		} catch (e) {
			t.aborted || r(e.message);
		}
	}
	let te = /* @__PURE__ */ new Map();
	for (let e of n) te.set(e.title, (te.get(e.title) || 0) + 1);
	let ne = (e) => {
		let t = (e.title || "未命名项目").slice(0, 28);
		return (te.get(e.title) || 0) > 1 ? `${t} (${e.id.slice(0, 4)})` : t;
	};
	return /* @__PURE__ */ (0, Y.jsxs)("section", {
		className: "fusion-library",
		children: [
			/* @__PURE__ */ (0, Y.jsxs)("header", {
				className: "fusion-page-heading",
				children: [/* @__PURE__ */ (0, Y.jsxs)("div", { children: [
					/* @__PURE__ */ (0, Y.jsx)("span", {
						className: "fusion-eyebrow",
						children: "创作资源库"
					}),
					/* @__PURE__ */ (0, Y.jsx)("h1", { children: "资源库" }),
					/* @__PURE__ */ (0, Y.jsx)("p", { children: "跨项目浏览图片、音频、文档与永久工作流。" })
				] }), /* @__PURE__ */ (0, Y.jsxs)("button", {
					className: "button",
					onClick: () => b((e) => e + 1),
					disabled: h,
					children: [/* @__PURE__ */ (0, Y.jsx)(f2, { size: 15 }), "刷新"]
				})]
			}),
			/* @__PURE__ */ (0, Y.jsxs)("div", {
				className: "fusion-library-filters",
				children: [/* @__PURE__ */ (0, Y.jsxs)("label", {
					className: "fusion-search",
					children: [/* @__PURE__ */ (0, Y.jsx)(m2, { size: 17 }), /* @__PURE__ */ (0, Y.jsx)("input", {
						type: "search",
						value: o,
						onChange: (e) => s(e.target.value),
						placeholder: "搜索资源名称",
						"aria-label": "搜索资源名称"
					})]
				}), /* @__PURE__ */ (0, Y.jsxs)("select", {
					value: l,
					onChange: (e) => u(e.target.value),
					"aria-label": "筛选所属项目",
					children: [/* @__PURE__ */ (0, Y.jsx)("option", {
						value: "",
						children: "全部项目"
					}), n.map((e) => /* @__PURE__ */ (0, Y.jsx)("option", {
						value: e.id,
						children: ne(e)
					}, e.id))]
				})]
			}),
			/* @__PURE__ */ (0, Y.jsx)("nav", {
				className: "fusion-filter-tabs",
				"aria-label": "资源类型",
				children: [
					["", "全部"],
					["image", "图片"],
					["audio", "音频"],
					["document", "文档"],
					["workflow", "工作流"]
				].map(([e, t]) => /* @__PURE__ */ (0, Y.jsx)("button", {
					"aria-pressed": i === e,
					onClick: () => a(e),
					children: t
				}, e))
			}),
			/* @__PURE__ */ (0, Y.jsxs)("div", {
				className: "fusion-resource-bulk",
				children: [
					/* @__PURE__ */ (0, Y.jsxs)("label", { children: [/* @__PURE__ */ (0, Y.jsx)("input", {
						type: "checkbox",
						checked: !!d.filter((e) => e.projectId).length && d.filter((e) => e.projectId).every((e) => k.has(e.id)),
						onChange: (e) => A(new Set(e.target.checked ? d.filter((e) => e.projectId).map((e) => e.id) : []))
					}), "选择当前已加载文件"] }),
					/* @__PURE__ */ (0, Y.jsxs)("button", {
						className: "button",
						disabled: !k.size,
						onClick: () => P(!0),
						children: [
							/* @__PURE__ */ (0, Y.jsx)(S2, { size: 14 }),
							"删除所选",
							k.size ? " · " + k.size : ""
						]
					}),
					/* @__PURE__ */ (0, Y.jsx)("a", {
						className: "button",
						href: "#/projects",
						children: "备份与回收站"
					})
				]
			}),
			_ && /* @__PURE__ */ (0, Y.jsxs)("div", {
				role: "alert",
				className: "fusion-error",
				children: [/* @__PURE__ */ (0, Y.jsx)("p", { children: _ }), /* @__PURE__ */ (0, Y.jsx)("button", {
					className: "button",
					onClick: () => void F(),
					children: "重新加载"
				})]
			}),
			/* @__PURE__ */ (0, Y.jsx)("div", {
				className: "fusion-resource-grid",
				"aria-busy": h,
				children: d.map((e, t) => {
					let n = s3[e.type] || Jy, r = e.projectId ? `#/project/${encodeURIComponent(e.projectId)}${e.type === "image" ? "/image" : e.type === "audio" ? "/speech" : ""}?asset=${encodeURIComponent(e.id)}` : `#/create/workflow?library=${encodeURIComponent(e.id)}`, i = e.type === "workflow" ? "永久保存" : e.type === "image" ? "图片" : e.type === "audio" ? "音频" : "文件";
					return /* @__PURE__ */ (0, Y.jsxs)("article", {
						className: "fusion-resource",
						children: [
							e.projectId && /* @__PURE__ */ (0, Y.jsx)("label", {
								className: "fusion-resource-check",
								children: /* @__PURE__ */ (0, Y.jsx)("input", {
									type: "checkbox",
									"aria-label": "选择" + e.name,
									checked: k.has(e.id),
									onChange: (t) => A((n) => {
										let r = new Set(n);
										return t.target.checked ? r.add(e.id) : r.delete(e.id), r;
									})
								})
							}),
							/* @__PURE__ */ (0, Y.jsxs)("button", {
								className: `fusion-resource-preview fusion-preview-${e.type}`,
								disabled: e.available === !1,
								onClick: () => e.type === "image" && e.url ? a3(e) : e.mime === "application/pdf" && e.url ? void import("./pdf-preview-DOlYB83w.js").then(({ openPdfPreview: t }) => t({
									name: e.name,
									url: e.url
								})) : location.assign(r),
								"aria-label": `查看${i} ${e.name}`,
								children: [e.type === "image" && e.url ? /* @__PURE__ */ (0, Y.jsx)("img", {
									src: `/api/resources/${encodeURIComponent(e.id)}/thumbnail?width=480`,
									alt: e.name,
									loading: t < 8 ? "eager" : "lazy",
									onError: (t) => {
										let n = t.currentTarget;
										n.dataset.fallback || (n.dataset.fallback = "true", n.src = e.url);
									}
								}) : /* @__PURE__ */ (0, Y.jsx)("span", {
									className: "fusion-preview-badge",
									"aria-hidden": "true",
									children: /* @__PURE__ */ (0, Y.jsx)(n, { size: 30 })
								}), /* @__PURE__ */ (0, Y.jsx)("span", {
									className: "fusion-resource-type",
									children: i
								})]
							}),
							/* @__PURE__ */ (0, Y.jsxs)("div", {
								className: "fusion-resource-body",
								children: [
									/* @__PURE__ */ (0, Y.jsx)("h2", {
										title: e.name,
										children: e.name
									}),
									/* @__PURE__ */ (0, Y.jsxs)("p", { children: [e.projectTitle || "全局工作流库", e.available === !1 ? " · 原文件不可用" : ""] }),
									/* @__PURE__ */ (0, Y.jsxs)("div", {
										className: "fusion-resource-actions",
										children: [
											/* @__PURE__ */ (0, Y.jsxs)("a", {
												href: r,
												children: ["打开来源", /* @__PURE__ */ (0, Y.jsx)(wy, { size: 14 })]
											}),
											e.type === "workflow" ? /* @__PURE__ */ (0, Y.jsx)("button", {
												"aria-label": "下载" + e.name,
												onClick: () => void L(e),
												children: /* @__PURE__ */ (0, Y.jsx)(Wy, { size: 15 })
											}) : e.url && /* @__PURE__ */ (0, Y.jsx)("a", {
												href: e.url,
												download: e.name,
												"aria-label": "下载" + e.name,
												children: /* @__PURE__ */ (0, Y.jsx)(Wy, { size: 15 })
											}),
											e.projectId && e.available !== !1 && /* @__PURE__ */ (0, Y.jsx)("button", {
												"aria-label": "复制" + e.name + "到项目",
												onClick: () => {
													S(e), w(""), O.current = "";
												},
												children: /* @__PURE__ */ (0, Y.jsx)(Hy, { size: 15 })
											}),
											e.projectId && /* @__PURE__ */ (0, Y.jsx)("button", {
												"aria-label": "删除" + e.name,
												onClick: () => {
													A(/* @__PURE__ */ new Set([e.id])), P(!0);
												},
												children: /* @__PURE__ */ (0, Y.jsx)(S2, { size: 15 })
											})
										]
									})
								]
							})
						]
					}, e.id);
				})
			}),
			!h && !_ && !d.length && /* @__PURE__ */ (0, Y.jsxs)("div", {
				className: "fusion-empty",
				children: [
					/* @__PURE__ */ (0, Y.jsx)(n2, { size: 35 }),
					/* @__PURE__ */ (0, Y.jsx)("h2", { children: "这里会收好你的创作资料" }),
					/* @__PURE__ */ (0, Y.jsx)("p", { children: o || i || l ? "当前筛选没有结果，试试其他条件。" : "上传文件或完成一次创作后，资源会自动出现在这里。" }),
					/* @__PURE__ */ (0, Y.jsxs)("a", {
						href: "#/",
						className: "button",
						children: ["开始创作", /* @__PURE__ */ (0, Y.jsx)(wy, { size: 16 })]
					})
				]
			}),
			h && /* @__PURE__ */ (0, Y.jsx)("p", {
				role: "status",
				className: "fusion-loading",
				children: "正在读取资源…"
			}),
			p && /* @__PURE__ */ (0, Y.jsx)("button", {
				className: "button fusion-load-more",
				disabled: h,
				onClick: () => void F(p),
				children: "加载更多"
			}),
			/* @__PURE__ */ (0, Y.jsx)(z1, {
				open: !!x,
				onOpenChange: (e) => {
					!e && !T && S(null);
				},
				children: /* @__PURE__ */ (0, Y.jsxs)(G1, { children: [/* @__PURE__ */ (0, Y.jsx)(q1, { className: "fusion-modal-overlay" }), /* @__PURE__ */ (0, Y.jsxs)(Z1, {
					className: "fusion-modal",
					onEscapeKeyDown: (e) => {
						T && e.preventDefault();
					},
					onPointerDownOutside: (e) => {
						T && e.preventDefault();
					},
					children: [
						/* @__PURE__ */ (0, Y.jsx)(t0, { children: "复制到项目" }),
						/* @__PURE__ */ (0, Y.jsxs)(n0, { children: [
							"为「",
							x?.name,
							"」保存独立副本，并保留原始来源。"
						] }),
						/* @__PURE__ */ (0, Y.jsxs)("label", {
							className: "fusion-field",
							children: ["目标项目", /* @__PURE__ */ (0, Y.jsxs)("select", {
								value: C,
								onChange: (e) => w(e.target.value),
								children: [/* @__PURE__ */ (0, Y.jsx)("option", {
									value: "",
									children: "请选择项目"
								}), n.filter((e) => e.id !== x?.projectId).map((e) => /* @__PURE__ */ (0, Y.jsx)("option", {
									value: e.id,
									children: e.title
								}, e.id))]
							})]
						}),
						/* @__PURE__ */ (0, Y.jsxs)("div", {
							className: "fusion-modal-actions",
							children: [/* @__PURE__ */ (0, Y.jsx)(i0, {
								className: "button",
								disabled: T,
								children: "取消"
							}), /* @__PURE__ */ (0, Y.jsxs)("button", {
								className: "button primary",
								disabled: !C || T,
								onClick: I,
								children: [/* @__PURE__ */ (0, Y.jsx)(Py, { size: 16 }), T ? "正在复制…" : "保存独立副本"]
							})]
						}),
						/* @__PURE__ */ (0, Y.jsx)(i0, {
							className: "fusion-modal-close",
							"aria-label": "关闭",
							disabled: T,
							children: /* @__PURE__ */ (0, Y.jsx)(O2, { size: 18 })
						})
					]
				})] })
			}),
			/* @__PURE__ */ (0, Y.jsx)(z1, {
				open: N,
				onOpenChange: (e) => {
					j || P(e);
				},
				children: /* @__PURE__ */ (0, Y.jsxs)(G1, { children: [/* @__PURE__ */ (0, Y.jsx)(q1, { className: "fusion-modal-overlay" }), /* @__PURE__ */ (0, Y.jsxs)(Z1, {
					className: "fusion-modal",
					children: [
						/* @__PURE__ */ (0, Y.jsx)(t0, { children: "将所选文件移入回收站？" }),
						/* @__PURE__ */ (0, Y.jsxs)(n0, { children: [
							"本次选择 ",
							k.size,
							" 份文件。删除后至少保留 30 天，可从项目页的“备份与回收站”恢复；正在使用的文件会保留并说明原因。"
						] }),
						/* @__PURE__ */ (0, Y.jsxs)("div", {
							className: "fusion-modal-actions",
							children: [/* @__PURE__ */ (0, Y.jsx)(i0, {
								className: "button",
								disabled: j,
								children: "取消"
							}), /* @__PURE__ */ (0, Y.jsx)("button", {
								className: "button",
								disabled: j,
								onClick: () => void ee(),
								children: j ? "正在处理…" : "移入回收站"
							})]
						})
					]
				})] })
			})
		]
	});
}
function l3(e, t) {
	let n = (0, Ig.createRoot)(e);
	return n.render(/* @__PURE__ */ (0, Y.jsx)(k2, { children: /* @__PURE__ */ (0, Y.jsx)(c3, { ...t }) })), () => n.unmount();
}
// frontend/src/task-center.tsx
var u3 = {
	running: "执行中",
	queued: "排队中",
	done: "已完成",
	failed: "未完成",
	stopped: "已停止",
	cancelled: "已取消",
	interrupted: "已中断",
	uncertain: "待核实",
	missing: "文件缺失"
};
function d3({ api: e, notify: t }) {
	let [n, r] = (0, c.useState)(!1), [i, a] = (0, c.useState)("active"), [o, s] = (0, c.useState)([]), [l, u] = (0, c.useState)(0), [d, f] = (0, c.useState)(""), [p, m] = (0, c.useState)({
		running: 0,
		queued: 0,
		limit: 2
	}), [h, g] = (0, c.useState)(""), [_, v] = (0, c.useState)(""), [y, b] = (0, c.useState)(!1), x = c.useRef(0);
	async function S(t = "") {
		let n = ++x.current;
		b(!0);
		try {
			let r = await e("/api/tasks?" + new URLSearchParams({
				state: i,
				limit: "40",
				...t ? { cursor: t } : {}
			}));
			if (n !== x.current) return;
			s((e) => t ? [...e, ...r.tasks.filter((t) => !e.some((e) => e.id === t.id))] : r.tasks), v(r.nextCursor || ""), m(r.scheduler), f("");
		} catch (e) {
			n === x.current && f(e.message);
		} finally {
			n === x.current && b(!1);
		}
	}
	(0, c.useEffect)(() => {
		let t = !1, n = new AbortController(), r = async () => {
			try {
				let r = await e("/api/tasks?state=active&limit=100", { signal: n.signal });
				t || (u(r.tasks.length), m(r.scheduler));
			} catch {}
		};
		r();
		let i = setInterval(() => {
			document.hidden || r();
		}, 6e3);
		return () => {
			t = !0, n.abort(), clearInterval(i);
		};
	}, []), (0, c.useEffect)(() => {
		if (!n) return;
		S();
		let e = setInterval(() => {
			i === "active" && !document.hidden && S();
		}, 3e3);
		return () => {
			clearInterval(e), x.current++;
		};
	}, [n, i]);
	async function C(n) {
		if (n.actions.stop && !h) {
			g(n.id);
			try {
				await e(n.actions.stop, {
					method: "POST",
					body: {}
				}), await S(), t("已请求停止，已完成的结果会保留。");
			} catch (e) {
				t(e.message);
			} finally {
				g("");
			}
		}
	}
	return /* @__PURE__ */ (0, Y.jsxs)(z1, {
		open: n,
		onOpenChange: r,
		children: [/* @__PURE__ */ (0, Y.jsxs)(V1, {
			className: "fusion-task-trigger",
			"aria-label": "任务",
			children: [
				/* @__PURE__ */ (0, Y.jsx)(Sy, { size: 15 }),
				/* @__PURE__ */ (0, Y.jsx)("span", { children: "任务" }),
				l > 0 && /* @__PURE__ */ (0, Y.jsx)("b", { children: l })
			]
		}), /* @__PURE__ */ (0, Y.jsxs)(G1, { children: [/* @__PURE__ */ (0, Y.jsx)(q1, { className: "fusion-modal-overlay" }), /* @__PURE__ */ (0, Y.jsxs)(Z1, {
			className: "fusion-task-center",
			children: [
				/* @__PURE__ */ (0, Y.jsxs)("header", { children: [/* @__PURE__ */ (0, Y.jsxs)("div", { children: [/* @__PURE__ */ (0, Y.jsx)(t0, { children: "小枢正在做的事" }), /* @__PURE__ */ (0, Y.jsxs)(n0, { children: [
					p.running,
					" 项执行中 · ",
					p.queued,
					" 项等待 · 最多同时执行 2 项"
				] })] }), /* @__PURE__ */ (0, Y.jsx)(i0, {
					"aria-label": "关闭任务中心",
					children: /* @__PURE__ */ (0, Y.jsx)(O2, { size: 19 })
				})] }),
				/* @__PURE__ */ (0, Y.jsxs)("div", {
					className: "fusion-task-filters",
					children: [/* @__PURE__ */ (0, Y.jsxs)("select", {
						"aria-label": "筛选任务状态",
						value: i,
						onChange: (e) => a(e.target.value),
						children: [
							/* @__PURE__ */ (0, Y.jsx)("option", {
								value: "active",
								children: "进行中"
							}),
							/* @__PURE__ */ (0, Y.jsx)("option", {
								value: "",
								children: "全部记录"
							}),
							/* @__PURE__ */ (0, Y.jsx)("option", {
								value: "done",
								children: "已完成"
							}),
							/* @__PURE__ */ (0, Y.jsx)("option", {
								value: "failed",
								children: "未完成"
							}),
							/* @__PURE__ */ (0, Y.jsx)("option", {
								value: "uncertain",
								children: "待核实"
							}),
							/* @__PURE__ */ (0, Y.jsx)("option", {
								value: "stopped",
								children: "已停止"
							}),
							/* @__PURE__ */ (0, Y.jsx)("option", {
								value: "missing",
								children: "文件缺失"
							})
						]
					}), /* @__PURE__ */ (0, Y.jsxs)("button", {
						className: "button",
						onClick: () => void S(),
						disabled: y,
						children: [/* @__PURE__ */ (0, Y.jsx)(f2, { size: 14 }), "刷新"]
					})]
				}),
				/* @__PURE__ */ (0, Y.jsxs)("div", {
					className: "fusion-task-list",
					children: [
						d && /* @__PURE__ */ (0, Y.jsx)("p", {
							className: "fusion-error",
							role: "alert",
							children: d
						}),
						o.map((e) => {
							let t = e.state === "done" ? Iy : ["running", "queued"].includes(e.state) ? i2 : Ry, n = {
								code: "code",
								image: "image",
								comfy: "workflow",
								"workflow-assistant": "workflow",
								speech: "speech"
							}[e.kind] || "", i = `#/project/${e.projectId}${n ? "/" + n : ""}${!n && e.conversationId ? "?chat=" + e.conversationId : ""}`;
							return /* @__PURE__ */ (0, Y.jsxs)("article", {
								className: "fusion-task-row",
								"data-state": e.state,
								children: [/* @__PURE__ */ (0, Y.jsx)(t, { size: 18 }), /* @__PURE__ */ (0, Y.jsxs)("div", { children: [
									/* @__PURE__ */ (0, Y.jsxs)("div", {
										className: "fusion-task-title",
										children: [/* @__PURE__ */ (0, Y.jsx)("strong", { children: e.projectTitle }), /* @__PURE__ */ (0, Y.jsx)("span", { children: u3[e.state] || e.state })]
									}),
									/* @__PURE__ */ (0, Y.jsx)("p", { children: e.title || e.message }),
									e.message && e.message !== e.title && /* @__PURE__ */ (0, Y.jsx)("small", { children: e.message }),
									/* @__PURE__ */ (0, Y.jsxs)("div", {
										className: "fusion-task-actions",
										children: [/* @__PURE__ */ (0, Y.jsxs)("a", {
											href: i,
											onClick: () => r(!1),
											children: ["返回工作区", /* @__PURE__ */ (0, Y.jsx)(wy, { size: 13 })]
										}), e.actions.stop && /* @__PURE__ */ (0, Y.jsxs)("button", {
											disabled: !!h,
											onClick: () => void C(e),
											children: [/* @__PURE__ */ (0, Y.jsx)(v2, { size: 12 }), h === e.id ? "正在停止…" : "停止"]
										})]
									})
								] })]
							}, e.id);
						}),
						!y && !d && !o.length && /* @__PURE__ */ (0, Y.jsxs)("div", {
							className: "fusion-empty",
							children: [
								/* @__PURE__ */ (0, Y.jsx)(Iy, { size: 32 }),
								/* @__PURE__ */ (0, Y.jsxs)("h2", { children: [
									"当前没有",
									i === "active" ? "进行中的" : "符合条件的",
									"任务"
								] }),
								/* @__PURE__ */ (0, Y.jsx)("p", { children: "对话、编程、图像、工作流和配音的进度都会在这里汇总。" })
							]
						}),
						y && /* @__PURE__ */ (0, Y.jsx)("p", {
							role: "status",
							className: "fusion-loading",
							children: "正在同步任务…"
						}),
						_ && /* @__PURE__ */ (0, Y.jsx)("button", {
							className: "button fusion-load-more",
							disabled: y,
							onClick: () => void S(_),
							children: "加载更多"
						})
					]
				})
			]
		})] })]
	});
}
function f3(e, t) {
	let n = (0, Ig.createRoot)(e);
	return n.render(/* @__PURE__ */ (0, Y.jsx)(k2, { children: /* @__PURE__ */ (0, Y.jsx)(d3, { ...t }) })), () => n.unmount();
}
// node_modules/react-resizable-panels/dist/react-resizable-panels.js
function p3(e) {
	return (typeof e == "number" || typeof e == "string") && e !== "";
}
function m3(e) {
	let t = (0, c.useId)();
	return p3(e) ? `${e}` : t;
}
var h3 = typeof window < "u" ? c.useLayoutEffect : c.useEffect;
function g3(e) {
	let t = (0, c.useRef)(e);
	return h3(() => {
		t.current = e;
	}, [e]), (0, c.useCallback)((...e) => t.current?.(...e), [t]);
}
function _3(...e) {
	return g3((t) => {
		e.forEach((e) => {
			if (e) switch (typeof e) {
				case "function":
					e(t);
					break;
				case "object": e.current = t;
			}
		});
	});
}
function v3(e, t) {
	let n = e?.["data-testid"];
	return p3(n) ? `${n}` : p3(t) ? `${t}` : void 0;
}
function Z(e, t = "Assertion error") {
	if (!e) throw Error(t);
}
(0, c.createContext)(null);
var y3;
function b3() {
	return y3 === void 0 && (y3 = typeof matchMedia == "function" && !!matchMedia("(pointer:coarse)").matches), y3;
}
function x3({ expandHitTargets: e, axis: t, rect: n }) {
	let r = e ? b3() ? t.resizeTargetMinimumSize.coarse : t.resizeTargetMinimumSize.fine : 0;
	if (n.width < r) {
		let e = r - n.width;
		n = new DOMRect(n.x - e / 2, n.y, n.width + e, n.height);
	}
	if (n.height < r) {
		let e = r - n.height;
		n = new DOMRect(n.x, n.y - e / 2, n.width, n.height + e);
	}
	return n;
}
var S3 = class {
	#e = {};
	addListener(e, t) {
		let n = this.#e[e];
		return n === void 0 ? this.#e[e] = [t] : n.includes(t) || n.push(t), () => {
			this.removeListener(e, t);
		};
	}
	emit(e, t) {
		let n = this.#e[e];
		if (n !== void 0) {
			if (n.length === 1) {
				n[0].call(null, t);
				return;
			}
			let e, r = Array.from(n);
			for (let n = 0; n < r.length; n++) {
				let i = r[n];
				try {
					i.call(null, t);
				} catch (t) {
					e ??= { error: t };
				}
			}
			if (e) throw e.error;
		}
	}
	removeListener(e, t) {
		let n = this.#e[e];
		if (n !== void 0) {
			let e = n.indexOf(t);
			e >= 0 && n.splice(e, 1);
		}
	}
};
function C3(e) {
	let t = (e) => {
		e.preventDefault(), e.stopPropagation(), n();
	}, n = () => {
		e.removeEventListener("click", t, !0);
	};
	e.addEventListener("click", t, !0), setTimeout(n, 0);
}
var Q = {
	cursorFlags: 0,
	state: "inactive"
}, w3 = new S3();
function T3() {
	return Q;
}
function E3(e) {
	return w3.addListener("change", e);
}
function D3(e, t = [], n, r = !1) {
	let i = Q, a = { ...Q };
	a.cursorFlags = e, a.state === "active" && (a.didPointerMove ||= r, a.previews = t, n && (a.previewLayoutMap = n)), Q = a, w3.emit("change", {
		prev: i,
		next: a
	});
}
function O3(e) {
	let t = Q;
	Q = e, t.state === "active" && e.state !== "active" && t.didPointerMove && (t.hitRegions.forEach(({ separator: e }) => {
		e && e.element.ownerDocument.activeElement === e.element && e.element.blur();
	}), C3(t.ownerDocument)), w3.emit("change", {
		prev: t,
		next: e
	});
}
function k3(e) {
	Q.state !== "active" || !Q.previews.some((t) => t.separator === e) || O3({
		...Q,
		previews: Q.previews.map((t) => t.separator === e ? { ...t } : t)
	});
}
function A3(e) {
	if (Q.state === "inactive") return;
	let t = Q.hitRegions.filter((t) => t.axis !== e), n = Q.state === "active" && Q.previews.some((t) => t.axis === e);
	if (t.length !== Q.hitRegions.length || n) {
		if (t.length === 0) O3({
			cursorFlags: 0,
			state: "inactive"
		});
		else if (Q.state === "active") {
			let n = new Map(Q.initialLayoutMap), r = new Map(Q.previewLayoutMap);
			n.delete(e), r.delete(e), O3({
				...Q,
				cursorFlags: 0,
				hitRegions: t,
				initialLayoutMap: n,
				previewLayoutMap: r,
				previews: Q.previews.filter((t) => t.axis !== e)
			});
		} else O3({
			...Q,
			hitRegions: t
		});
	}
}
var j3 = (e) => e, M3 = () => {}, N3 = 1, P3 = 2, F3 = 4, I3 = 8, L3 = 3, R3 = 12, z3;
function B3() {
	return z3 === void 0 && (z3 = !1, typeof window < "u" && (window.navigator.userAgent.includes("Chrome") || window.navigator.userAgent.includes("Firefox")) && (z3 = !0)), z3;
}
function V3({ cursorFlags: e, axes: t, state: n }) {
	let r = 0, i = 0;
	switch (n) {
		case "active":
		case "hover": t.forEach((e) => {
			if (!e.mutableState.disableCursor) switch (e.orientation) {
				case "horizontal":
					r++;
					break;
				case "vertical": i++;
			}
		});
	}
	if (r !== 0 || i !== 0) {
		if (n === "active" && e && B3()) {
			let t = (e & N3) !== 0, n = (e & P3) !== 0, r = (e & F3) !== 0, i = (e & I3) !== 0;
			if (t) return r ? "se-resize" : i ? "ne-resize" : "e-resize";
			if (n) return r ? "sw-resize" : i ? "nw-resize" : "w-resize";
			if (r) return "s-resize";
			if (i) return "n-resize";
		}
		return B3() ? r > 0 && i > 0 ? "move" : r > 0 ? "ew-resize" : "ns-resize" : r > 0 && i > 0 ? "grab" : r > 0 ? "col-resize" : "row-resize";
	}
}
var H3 = /* @__PURE__ */ new WeakMap();
function U3(e) {
	if (!e.defaultView || !e.adoptedStyleSheets) return;
	let { prevStyle: t, styleSheet: n } = H3.get(e) ?? {};
	n === void 0 && (n = new e.defaultView.CSSStyleSheet(), e.adoptedStyleSheets && (Object.isExtensible(e.adoptedStyleSheets) ? e.adoptedStyleSheets.push(n) : e.adoptedStyleSheets = [...e.adoptedStyleSheets, n]));
	let r = T3();
	switch (r.state !== "inactive" && r.ownerDocument !== e && (r = {
		cursorFlags: 0,
		state: "inactive"
	}), r.state) {
		case "active":
		case "hover": {
			let e = V3({
				cursorFlags: r.cursorFlags,
				axes: r.hitRegions.map((e) => e.axis),
				state: r.state
			}), i = `*, *:hover {cursor: ${e} !important; }`;
			if (t === i) return;
			t = i, e ? n.cssRules.length === 0 ? n.insertRule(i) : n.replaceSync(i) : n.cssRules.length === 1 && n.deleteRule(0);
			break;
		}
		case "inactive": t = void 0, n.cssRules.length === 1 && n.deleteRule(0);
	}
	H3.set(e, {
		prevStyle: t,
		styleSheet: n
	});
}
function W3(e) {
	return e.state === "inactive" ? void 0 : e.ownerDocument;
}
function G3({ next: e, prev: t }) {
	let n = W3(t), r = W3(e);
	n && n !== r && U3(n), r && U3(r);
}
function K3(e, t) {
	let n = t === "horizontal" ? e.offsetWidth : e.offsetHeight;
	if (n === 0) return 1;
	let r = e.getBoundingClientRect(), i = t === "horizontal" ? r.width : r.height;
	return i <= 0 || Math.abs(i - n) < 1 ? 1 : i / n;
}
function q3({ axis: e }) {
	let { element: t, layoutStrategy: n, orientation: r, items: i } = e;
	if (n) return n.calculateAvailableSize();
	let a = K3(t, r), o = i.reduce((e, t) => {
		let n = t.element.getBoundingClientRect(), i = (r === "horizontal" ? n.width : n.height) / a, o = r === "horizontal" ? t.element.offsetWidth : t.element.offsetHeight;
		return e += Math.abs(i - o) < 1 ? i : o, e;
	}, 0), s = J3(i);
	return o > 0 && s > 0 && s < 1 ? o / s : o;
}
function J3(e) {
	let t = 0;
	for (let n of e) {
		let e = n.element.ownerDocument.defaultView?.getComputedStyle(n.element), r = parseFloat(e?.flexGrow ?? ""), i = parseFloat(e?.flexBasis ?? "");
		if (!Number.isFinite(r) || i !== 0) return 0;
		t += r;
	}
	return t;
}
function Y3(e, t) {
	let n = e.compareDocumentPosition(t);
	return n & Node.DOCUMENT_POSITION_DISCONNECTED ? 0 : n & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : n & Node.DOCUMENT_POSITION_PRECEDING ? 1 : 0;
}
function X3(e, t) {
	return Array.from(t).sort((t, n) => {
		let r = e === "horizontal" ? Z3(t, n) : Q3(t, n);
		return r === 0 ? Y3(t.element, n.element) : r;
	});
}
function Z3(e, t) {
	let n = e.element.offsetLeft - t.element.offsetLeft;
	return n === 0 ? e.element.offsetWidth - t.element.offsetWidth : n;
}
function Q3(e, t) {
	let n = e.element.offsetTop - t.element.offsetTop;
	return n === 0 ? e.element.offsetHeight - t.element.offsetHeight : n;
}
function $3(e) {
	return typeof e == "object" && !!e && "nodeType" in e && e.nodeType === Node.ELEMENT_NODE;
}
function e6(e, t) {
	return {
		x: e.x >= t.left && e.x <= t.right ? 0 : Math.min(Math.abs(e.x - t.left), Math.abs(e.x - t.right)),
		y: e.y >= t.top && e.y <= t.bottom ? 0 : Math.min(Math.abs(e.y - t.top), Math.abs(e.y - t.bottom))
	};
}
function t6({ orientation: e, rects: t, targetRect: n }) {
	let r = {
		x: n.x + n.width / 2,
		y: n.y + n.height / 2
	}, i, a = Number.MAX_VALUE;
	for (let n of t) {
		let { x: t, y: o } = e6(r, n), s = e === "horizontal" ? t : o;
		s < a && (a = s, i = n);
	}
	return Z(i, "No rect found"), i;
}
function n6({ expandHitTargets: e = !0, axis: t, includeDisabled: n = !1 }) {
	if (t.layoutStrategy) return t.layoutStrategy.calculateHitRegions({
		expandHitTargets: e,
		axis: t,
		includeDisabled: n
	});
	let { element: r, orientation: i, items: a, separators: o } = t, s = X3(i, Array.from(r.children).filter($3).filter((e) => !e.hasAttribute("data-resize-preview")).map((e) => ({ element: e }))).map(({ element: e }) => e), c = [], l = !1, u = !1, d = -1, f, p = -1, m = 0, h, g, _ = [];
	{
		let e = -1;
		for (let t of s) t.hasAttribute("data-panel") && (e++, t.hasAttribute("data-disabled") || (m++, d === -1 && (d = e), p = e));
	}
	if (n || m > 1) {
		let r = -1;
		for (let m of s) if (m.hasAttribute("data-panel")) {
			r++;
			let o = a.find((e) => e.element === m);
			if (o) {
				let a = m.getBoundingClientRect();
				if (h && g) {
					let s = g, m;
					if (u) {
						let e = i === "horizontal" ? new DOMRect(s.right, s.top, 0, s.height) : new DOMRect(s.left, s.bottom, s.width, 0), t = i === "horizontal" ? new DOMRect(a.left, a.top, 0, a.height) : new DOMRect(a.left, a.top, a.width, 0);
						switch (_.length) {
							case 0:
								m = [e, t];
								break;
							case 1: {
								let n = _[0];
								m = [n, t6({
									orientation: i,
									rects: [s, a],
									targetRect: n.element.getBoundingClientRect()
								}) === s ? t : e];
								break;
							}
							default: m = _;
						}
					} else m = _.length ? _ : [i === "horizontal" ? new DOMRect(s.right, a.top, a.left - s.right, a.height) : new DOMRect(a.left, s.bottom, a.width, a.top - s.bottom)];
					for (let i of m) {
						let a = x3({
							expandHitTargets: e,
							axis: t,
							rect: "width" in i ? i : i.element.getBoundingClientRect()
						});
						(n || !l && !(r <= d || r > p)) && (f ??= q3({ axis: t }) * K3(t.element, t.orientation), c.push({
							axis: t,
							axisSize: f,
							items: [h, o],
							separator: "width" in i ? void 0 : i,
							rect: a
						})), l = !1;
					}
				}
				u = !1, h = o, g = a, _ = [];
			}
		} else if (m.hasAttribute("data-separator")) {
			m.ariaDisabled !== null && (l = !0);
			let e = o.find((e) => e.element === m);
			e ? _.push(e) : (h = void 0, _ = []);
		} else u = !0;
	}
	return c;
}
function r6(e) {
	return e.ownerDocument.defaultView ?? window;
}
function i6(e, t) {
	let n = r6(e).getComputedStyle(e);
	return t * parseFloat(n.fontSize);
}
function a6(e, t) {
	let n = getComputedStyle(e.ownerDocument.documentElement);
	return t * parseFloat(n.fontSize);
}
function o6(e, t) {
	return t / 100 * r6(e).innerHeight;
}
function s6(e, t) {
	return t / 100 * r6(e).innerWidth;
}
function c6(e) {
	switch (typeof e) {
		case "number": return [e, "px"];
		case "string": {
			let t = parseFloat(e);
			return e.endsWith("%") ? [t, "%"] : e.endsWith("px") ? [t, "px"] : e.endsWith("rem") ? [t, "rem"] : e.endsWith("em") ? [t, "em"] : e.endsWith("vh") ? [t, "vh"] : e.endsWith("vw") ? [t, "vw"] : [t, "%"];
		}
	}
}
function l6({ axisSize: e, itemElement: t, styleProp: n }) {
	let r, [i, a] = c6(n);
	switch (a) {
		case "%":
			r = i / 100 * e;
			break;
		case "px":
			r = i;
			break;
		case "rem":
			r = a6(t, i);
			break;
		case "em":
			r = i6(t, i);
			break;
		case "vh":
			r = o6(t, i);
			break;
		case "vw": r = s6(t, i);
	}
	return r;
}
function u6(e) {
	return parseFloat(e.toFixed(3));
}
function d6(e, t = q3({ axis: e })) {
	let { items: n } = e;
	return t === 0 ? n.map((e) => ({
		groupResizeBehavior: e.constraintProps.groupResizeBehavior,
		collapsedSize: 0,
		collapsible: e.constraintProps.collapsible === !0,
		defaultSize: void 0,
		disabled: e.constraintProps.disabled,
		minSize: 0,
		maxSize: 100,
		itemId: e.id,
		snapSizes: []
	})) : n.map((e) => {
		let { element: n, constraintProps: r } = e, i = 0;
		r.collapsedSize !== void 0 && (i = u6(l6({
			axisSize: t,
			itemElement: n,
			styleProp: r.collapsedSize
		}) / t * 100));
		let a;
		r.collapsedThreshold !== void 0 && (a = u6(l6({
			axisSize: t,
			itemElement: n,
			styleProp: r.collapsedThreshold
		}) / t * 100));
		let o;
		r.defaultSize !== void 0 && (o = u6(l6({
			axisSize: t,
			itemElement: n,
			styleProp: r.defaultSize
		}) / t * 100));
		let s = 0;
		r.minSize !== void 0 && (s = u6(l6({
			axisSize: t,
			itemElement: n,
			styleProp: r.minSize
		}) / t * 100));
		let c = 100;
		r.maxSize !== void 0 && (c = u6(l6({
			axisSize: t,
			itemElement: n,
			styleProp: r.maxSize
		}) / t * 100));
		let l = r.snapSizes?.map((e) => u6(l6({
			axisSize: t,
			itemElement: n,
			styleProp: e
		}) / t * 100)) ?? [];
		return {
			groupResizeBehavior: r.groupResizeBehavior,
			collapsedSize: i,
			collapsedThreshold: a,
			collapsible: r.collapsible === !0,
			defaultSize: o,
			disabled: r.disabled,
			minSize: s,
			maxSize: c,
			itemId: e.id,
			snapSizes: l
		};
	});
}
var f6 = /* @__PURE__ */ new Map(), p6 = new S3(), m6 = 0, h6 = [], g6;
function _6() {
	m6++;
}
function v6() {
	for (let e = 0; e < h6.length; e++) try {
		p6.emit("axisChange", h6[e]);
	} catch (e) {
		g6 ??= { error: e };
	}
	h6.length = 0;
}
function y6() {
	if (m6 === 1 && v6(), m6--, m6 === 0 && g6) {
		let { error: e } = g6;
		throw g6 = void 0, e;
	}
}
function b6(e) {
	f6 = new Map(f6), f6.delete(e);
}
function x6(e, t) {
	for (let [t] of f6) if (t.id === e) return t;
}
function S6(e, t) {
	for (let [t, n] of f6) if (t.id === e) return n;
	if (t) throw Error(`Could not find data for Group with id ${e}`);
}
function C6() {
	return f6;
}
function w6(e, t) {
	return p6.addListener("axisChange", (n) => {
		n.axis.id === e && t(n);
	});
}
function T6(e, t, n) {
	let r = f6.get(e);
	f6 = new Map(f6), f6.set(e, t);
	let i = {
		axis: e,
		isUserInteraction: n?.isUserInteraction === !0,
		prev: r,
		next: t
	};
	m6 > 0 ? h6.push(i) : p6.emit("axisChange", i);
}
function E6(e, t) {
	v6(), O3({
		cursorFlags: 0,
		state: "inactive"
	}), e.hitRegions.forEach((e) => {
		if (!t.has(e.axis)) return;
		let n = S6(e.axis.id, !0);
		T6(e.axis, n, { isUserInteraction: !0 });
	});
}
function D6(e, { pointerId: t, pointerType: n }) {
	return t === e.pointerId || n === "pen" && e.pointerType === "pen";
}
function O6(e, t, n = {}) {
	return e.ownerDocument === t && (n.pointerId === void 0 || D6(e, n));
}
function k6(e, t) {
	if (e.length !== t.length) return !1;
	for (let n = 0; n < e.length; n++) if (e[n] != t[n]) return !1;
	return !0;
}
function $(e, t, n = 0) {
	return Math.abs(u6(e) - u6(t)) <= n;
}
function A6(e, t) {
	return $(e, t) ? 0 : e > t ? 1 : -1;
}
function j6({ overrideDisabledItems: e, itemConstraints: t, prevSize: n, size: r }) {
	let { collapsedSize: i = 0, collapsedThreshold: a, collapsible: o, disabled: s, maxSize: c = 100, minSize: l = 0 } = t;
	if (s && !e) return n;
	if (A6(r, l) < 0) {
		if (o) {
			let e = a ?? (l - i) / 2, t = A6(n, i) <= 0, o = t ? i + e : l - e, s = A6(r, o);
			r = A6(r, i) <= 0 || s < 0 || a !== void 0 && t && s === 0 ? i : l;
		} else r = l;
	}
	return r = Math.min(c, r), r = u6(r), r;
}
function M6({ delta: e, initialLayout: t, itemConstraints: n, pivotIndices: r, prevLayout: i, trigger: a }) {
	if ($(e, 0)) return t;
	let o = a === "imperative-api", s = n.map(({ itemId: e }) => t[e]), c = n.map(({ itemId: e }) => i[e]), l = [...s], [u, d] = r;
	Z(u != null, "Invalid first pivot index"), Z(d != null, "Invalid second pivot index");
	let f = 0;
	switch (a) {
		case "keyboard":
			{
				let t = e < 0 ? d : u, r = n[t];
				Z(r, `Panel constraints not found for index ${t}`);
				let { collapsedSize: i = 0, collapsible: a, minSize: o = 0 } = r;
				if (a) {
					let n = s[t];
					if (Z(n != null, `Previous layout not found for panel index ${t}`), $(n, i)) {
						let t = o - n;
						A6(t, Math.abs(e)) > 0 && (e = e < 0 ? 0 - t : t);
					}
				}
			}
			{
				let t = e < 0 ? u : d, r = n[t];
				Z(r, `No panel constraints found for index ${t}`);
				let { collapsedSize: i = 0, collapsible: a, minSize: o = 0 } = r;
				if (a) {
					let n = s[t];
					if (Z(n != null, `Previous layout not found for panel index ${t}`), $(n, o)) {
						let t = n - i;
						A6(t, Math.abs(e)) > 0 && (e = e < 0 ? 0 - t : t);
					}
				}
			}
			break;
		default: {
			let t = e < 0 ? d : u, r = n[t];
			Z(r, `Panel constraints not found for index ${t}`);
			let i = s[t], { collapsedSize: a, collapsedThreshold: o, collapsible: c, minSize: l } = r;
			if (c && A6(i, l) < 0) {
				let t = l - a, n = o ?? t / 2;
				if (A6(i + Math.abs(e), l) < 0) {
					let r = A6(Math.abs(e), n);
					e = r > 0 || r === 0 && o === void 0 && e < 0 ? e < 0 ? -t : t : 0;
				}
			}
			break;
		}
	}
	{
		let t = e < 0 ? 1 : -1, r = e < 0 ? d : u, i = 0;
		for (;;) {
			let e = s[r];
			Z(e != null, `Previous layout not found for panel index ${r}`);
			let a = j6({
				overrideDisabledItems: o,
				itemConstraints: n[r],
				prevSize: e,
				size: 100
			}) - e;
			if (i += a, r += t, r < 0 || r >= n.length) break;
		}
		let a = Math.min(Math.abs(e), Math.abs(i));
		e = e < 0 ? 0 - a : a;
	}
	{
		let t = e < 0 ? u : d;
		for (; t >= 0 && t < n.length;) {
			let r = Math.abs(e) - Math.abs(f), i = s[t];
			Z(i != null, `Previous layout not found for panel index ${t}`);
			let a = i - r, c = j6({
				overrideDisabledItems: o,
				itemConstraints: n[t],
				prevSize: i,
				size: a
			});
			if (!$(i, c) && (f += i - c, l[t] = c, A6(f, Math.abs(e)) >= 0)) break;
			e < 0 ? t-- : t++;
		}
	}
	if (k6(c, l)) return i;
	{
		let t = e < 0 ? d : u, r = s[t];
		Z(r != null, `Previous layout not found for panel index ${t}`);
		let i = r + f, a = j6({
			overrideDisabledItems: o,
			itemConstraints: n[t],
			prevSize: r,
			size: i
		});
		if (l[t] = a, !$(a, i)) {
			let t = i - a, r = e < 0 ? d : u;
			for (; r >= 0 && r < n.length;) {
				let i = l[r];
				Z(i != null, `Previous layout not found for panel index ${r}`);
				let a = i + t, s = j6({
					overrideDisabledItems: o,
					itemConstraints: n[r],
					prevSize: i,
					size: a
				});
				if ($(i, s) || (t -= s - i, l[r] = s), $(t, 0)) break;
				e > 0 ? r-- : r++;
			}
		}
	}
	return $(l.reduce((e, t) => t + e, 0), 100, .1) ? l.reduce((e, t, r) => (e[n[r].itemId] = t, e), {}) : i;
}
function N6(e, t) {
	if (Object.keys(e).length !== Object.keys(t).length) return !1;
	for (let n in e) if (t[n] === void 0 || A6(e[n], t[n]) !== 0) return !1;
	return !0;
}
function P6(e, t) {
	let n;
	for (let r of e) (n === void 0 || Math.abs(r - t) < Math.abs(n - t)) && (n = r);
	return n;
}
function F6({ initialLayout: e, itemConstraints: t, layout: n, pivotIndices: r, snapToCollapsedSize: i }) {
	return t.every((t, a) => {
		let { collapsedSize: o, collapsible: s, itemId: c, snapSizes: l } = t, u = e[c], d = n[c];
		return $(u, d) ? !0 : !i && s && $(u, o) !== $(d, o) ? !1 : !r.includes(a) && l?.length ? l.some((e) => $(e, d)) || s && $(d, o) : !0;
	});
}
function I6({ initialLayout: e, itemConstraints: t, pivotIndices: n, side: r, snapToCollapsedSize: i = !0, trigger: a }) {
	let o = [], [s, c] = n, l = [{
		index: s,
		side: "before",
		sign: 1
	}, {
		index: c,
		side: "after",
		sign: -1
	}].filter((e) => r === void 0 || e.side === r);
	for (let { index: r, sign: s } of l) {
		let c = t[r];
		if (!c?.snapSizes?.length) continue;
		let { collapsedSize: l, collapsible: u, itemId: d, snapSizes: f } = c, p = e[d], m = f;
		u && (i ? m = [...f, l] : $(p, l) && (m = [l]));
		for (let r of m) {
			let c = s * (r - p);
			if (o.some((e) => $(e, c))) continue;
			let l = M6({
				delta: c,
				initialLayout: e,
				itemConstraints: t,
				pivotIndices: n,
				prevLayout: e,
				trigger: a
			});
			$(l[d], r) && F6({
				initialLayout: e,
				itemConstraints: t,
				layout: l,
				pivotIndices: n,
				snapToCollapsedSize: i
			}) && o.push(c);
		}
	}
	return o;
}
function L6({ delta: e, initialLayout: t, itemConstraints: n, pivotIndices: r, released: i, snapBehavior: a }) {
	if (a === "on-release" && !i) return e;
	let o = I6({
		initialLayout: t,
		itemConstraints: n,
		pivotIndices: r,
		trigger: "mouse-or-touch"
	});
	return o.length === 0 ? e : P6([...o, 0], e) ?? e;
}
function R6(e) {
	_6();
	try {
		z6(e);
	} finally {
		y6();
	}
}
function z6({ commit: e, event: t, hitRegions: n, initialLayoutMap: r, mountedAxes: i, pointerDownAtPoint: a, prevCursorFlags: o }) {
	let s = 0, c = T3(), l = c.state === "active" ? c.previews : [], u = new Map(c.state === "active" ? c.previewLayoutMap : void 0);
	n.forEach((n) => {
		let { axis: o, axisSize: c } = n, { orientation: d, items: f, snapBehavior: p } = o;
		if (e && o.resizePreviewMode !== "separator" && p !== "on-release") return;
		let { disableCursor: m } = o.mutableState, h = 0;
		h = a ? d === "horizontal" ? (t.clientX - a.x) / c * 100 : (t.clientY - a.y) / c * 100 : d === "horizontal" ? t.clientX < 0 ? -100 : 100 : t.clientY < 0 ? -100 : 100;
		let g = r.get(o), _ = i.get(o);
		if (!g || !_) return;
		let { defaultLayoutDeferred: v, derivedItemConstraints: y, axisSize: b, layout: x, separatorToItems: S } = _;
		if (y && x && S) {
			let t = o.resizePreviewMode === "separator" ? u.get(o) ?? x : x, r = n.items.map((e) => f.indexOf(e)), i = L6({
				delta: h,
				initialLayout: g,
				itemConstraints: y,
				pivotIndices: r,
				released: e || o.resizePreviewMode === "separator",
				snapBehavior: p
			}), a = M6({
				delta: i,
				initialLayout: g,
				itemConstraints: y,
				pivotIndices: r,
				prevLayout: t,
				trigger: "mouse-or-touch"
			});
			if (o.resizePreviewMode === "separator" && !e && !N6(a, t)) {
				u.set(o, a);
				let e = 0, t = f.map((t) => (e += a[t.id] - g[t.id], c / 100 * e));
				l = l.map((e) => {
					if (e.axis !== o) return e;
					let n = t[e.itemIndex];
					return n === e.offset ? e : {
						...e,
						offset: n
					};
				});
			}
			if (N6(a, t) && (i === h || N6(M6({
				delta: h,
				initialLayout: g,
				itemConstraints: y,
				pivotIndices: r,
				prevLayout: t,
				trigger: "mouse-or-touch"
			}), t)) && h !== 0 && !m) switch (d) {
				case "horizontal":
					s |= h < 0 ? N3 : P3;
					break;
				case "vertical": s |= h < 0 ? F3 : I3;
			}
			(o.resizePreviewMode !== "separator" || e) && !N6(a, x) && T6(n.axis, {
				defaultLayoutDeferred: v,
				derivedItemConstraints: y,
				axisSize: b,
				layout: a,
				requestedAxisSize: b,
				requestedLayout: a,
				separatorToItems: S
			});
		}
	});
	let d = 0;
	t.movementX === 0 ? d |= o & L3 : d |= s & L3, t.movementY === 0 ? d |= o & R3 : d |= s & R3;
	let f = c.state === "active" && (t.clientX !== c.pointerDownAtPoint.x || t.clientY !== c.pointerDownAtPoint.y);
	D3(d, l, u, f);
}
function B6(e, t) {
	let n = T3();
	if (n.state !== "active" || !O6(n, e, t)) return;
	let r = C6();
	_6();
	try {
		R6({
			commit: !0,
			event: t,
			hitRegions: n.hitRegions,
			initialLayoutMap: n.initialLayoutMap,
			mountedAxes: r,
			pointerDownAtPoint: n.pointerDownAtPoint,
			prevCursorFlags: n.cursorFlags
		}), n.hitRegions.length > 0 && t.preventDefault?.(), E6(n, r);
	} finally {
		y6();
	}
}
function V6(e) {
	if (e.defaultPrevented) return;
	let { clientX: t, clientY: n, movementX: r, movementY: i } = e;
	B6(e.currentTarget, {
		clientX: t,
		clientY: n,
		movementX: r,
		movementY: i
	});
}
function H6(e, t, n) {
	let r, i = {
		x: 1 / 0,
		y: 1 / 0
	};
	for (let a of t) {
		let t = e6(n, a.rect);
		switch (e) {
			case "horizontal":
				(t.x < i.x || t.x === i.x && t.y <= i.y) && (r = a, i = t);
				break;
			case "vertical": (t.y < i.y || t.y === i.y && t.x <= i.x) && (r = a, i = t);
		}
	}
	return r ? {
		distance: i,
		hitRegion: r
	} : void 0;
}
function U6(e, t) {
	let { coarse: n, fine: r } = e.resizeTargetMinimumSize, i = Math.max(n, r), a = e.element.getBoundingClientRect();
	return t.x >= a.left - i && t.x <= a.right + i && t.y >= a.top - i && t.y <= a.bottom + i;
}
function W6(e) {
	return typeof e == "object" && !!e && "nodeType" in e && e.nodeType === Node.DOCUMENT_FRAGMENT_NODE;
}
function G6(e, t) {
	if (e === t) throw Error("Cannot compare node with itself");
	let n = {
		a: Z6(e),
		b: Z6(t)
	}, r;
	for (; n.a.at(-1) === n.b.at(-1);) r = n.a.pop(), n.b.pop();
	Z(r, "Stacking order can only be calculated for elements with a common ancestor");
	let i = {
		a: X6(Y6(n.a)),
		b: X6(Y6(n.b))
	};
	if (i.a === i.b) {
		let e = r.childNodes, t = {
			a: n.a.at(-1),
			b: n.b.at(-1)
		}, i = e.length;
		for (; i--;) {
			let n = e[i];
			if (n === t.a) return 1;
			if (n === t.b) return -1;
		}
	}
	return Math.sign(i.a - i.b);
}
var K6 = /\b(?:position|zIndex|opacity|transform|webkitTransform|mixBlendMode|filter|webkitFilter|isolation)\b/;
function q6(e) {
	let t = getComputedStyle(Q6(e) ?? e).display;
	return t === "flex" || t === "inline-flex";
}
function J6(e) {
	let t = getComputedStyle(e);
	return !!(t.position === "fixed" || t.zIndex !== "auto" && (t.position !== "static" || q6(e)) || +t.opacity < 1 || "transform" in t && t.transform !== "none" || "webkitTransform" in t && t.webkitTransform !== "none" || "mixBlendMode" in t && t.mixBlendMode !== "normal" || "filter" in t && t.filter !== "none" || "webkitFilter" in t && t.webkitFilter !== "none" || "isolation" in t && t.isolation === "isolate" || K6.test(t.willChange) || t.webkitOverflowScrolling === "touch");
}
function Y6(e) {
	let t = e.length;
	for (; t--;) {
		let n = e[t];
		if (Z(n, "Missing node"), J6(n)) return n;
	}
	return null;
}
function X6(e) {
	return e && Number(getComputedStyle(e).zIndex) || 0;
}
function Z6(e) {
	let t = [];
	for (; e;) t.push(e), e = Q6(e);
	return t;
}
function Q6(e) {
	let { parentNode: t } = e;
	return W6(t) ? t.host : t;
}
function $6(e, t) {
	return e.x < t.x + t.width && e.x + e.width > t.x && e.y < t.y + t.height && e.y + e.height > t.y;
}
function eb(e) {
	try {
		return e.matches(":modal");
	} catch {
		return !1;
	}
}
function tb(e) {
	try {
		return e.matches(":popover-open");
	} catch {
		return !1;
	}
}
function nb({ axisElement: e, hitRegion: t, pointerEventTarget: n }) {
	if ($3(n)) {
		let t = n.closest("dialog");
		if (t && !t.contains(e) && eb(t)) return !1;
		let r = n.closest("[popover]");
		if (r && !r.contains(e) && tb(r)) return !1;
	}
	if (!$3(n) || n.contains(e) || e.contains(n) || !n.isConnected || !e.isConnected) return !0;
	if (G6(n, e) > 0) {
		let r = n;
		for (; r;) {
			if (r.contains(e)) return !0;
			if ($6(r.getBoundingClientRect(), t)) return !1;
			r = r.parentElement;
		}
	}
	return !0;
}
function rb(e, t, n) {
	let r = [];
	return t.forEach((t, i) => {
		if (i.disabled || i.element.ownerDocument !== n) return;
		let a = {
			x: e.clientX,
			y: e.clientY
		};
		if (!U6(i, a)) return;
		let o = n6({ axis: i }), s = H6(i.orientation, o, a);
		s && s.distance.x <= 0 && s.distance.y <= 0 && nb({
			axisElement: i.element,
			hitRegion: s.hitRegion.rect,
			pointerEventTarget: e.target
		}) && r.push(s.hitRegion);
	}), r;
}
function ib({ axisSize: e, expanded: t, groupResizeBehavior: n }) {
	return n !== "preserve-pixel-size" || t.axisSize <= 0 || e <= 0 || t.axisSize === e ? t.size : u6(t.size * t.axisSize / e);
}
function ab({ maxSize: e, minSize: t, snapSizes: n = [] }) {
	let r;
	for (let i of n) A6(i, t) >= 0 && A6(i, e) <= 0 && (r === void 0 || i < r) && (r = i);
	return r ?? t;
}
function ob(e) {
	let t = 0, n = 0, r = {};
	for (let i of e) if (i.defaultSize !== void 0) {
		t++;
		let e = u6(i.defaultSize);
		n += e, r[i.itemId] = e;
	} else r[i.itemId] = void 0;
	let i = e.length - t;
	if (i !== 0) {
		let t = u6((100 - n) / i);
		for (let n of e) n.defaultSize === void 0 && (r[n.itemId] = t);
	}
	return r;
}
function sb(e) {
	return e.items.map(({ constraintProps: e }) => e.groupResizeBehavior ?? "preserve-relative-size");
}
function cb({ axis: e, nextAxisSize: t, prevAxisSize: n, prevLayout: r, resizeBehaviors: i = sb(e) }) {
	if (n <= 0 || t <= 0 || n === t) return r;
	let a = 0, o = 0, s = !1, c = /* @__PURE__ */ new Map(), l = [];
	if (e.items.forEach((e, u) => {
		let d = r[e.id] ?? 0;
		switch (i[u]) {
			case "preserve-pixel-size": {
				s = !0;
				let r = u6(d / 100 * n / t * 100);
				c.set(e.id, r), a += r;
				break;
			}
			default: l.push(e.id), o += d;
		}
	}), !s || l.length === 0) return r;
	let u = 100 - a, d = { ...r };
	if (c.forEach((e, t) => {
		d[t] = e;
	}), o > 0) for (let e of l) d[e] = u6((r[e] ?? 0) / o * u);
	else {
		let e = u6(u / l.length);
		for (let t of l) d[t] = e;
	}
	return d;
}
function lb(e, t) {
	let n = e.map((e) => e.id), r = Object.keys(t);
	if (n.length !== r.length) return !1;
	for (let e of n) if (!r.includes(e)) return !1;
	return !0;
}
function ub({ axis: e, axisSize: t, itemConstraints: n }) {
	let r = e.items.map(({ id: e }) => e).join(","), i = e.mutableState.layouts[r];
	if (i) {
		let n = sb(e);
		return i.resizeBehaviors.every((e, t) => e === n[t]) ? {
			axisSize: i.axisSize,
			layout: i.layout
		} : {
			axisSize: t,
			layout: cb({
				axis: e,
				nextAxisSize: t,
				prevAxisSize: i.axisSize,
				prevLayout: i.layout,
				resizeBehaviors: i.resizeBehaviors
			})
		};
	}
	let a = e.mutableState.defaultLayout;
	return {
		axisSize: t,
		layout: a && lb(e.items, a) ? a : ob(n)
	};
}
function db(e, t) {
	if (Object.keys(e).length !== Object.keys(t).length) return !1;
	for (let n in e) if (e[n] !== t[n]) return !1;
	return !0;
}
function fb(e, t) {
	return e.length === t.length && e.every((e, n) => {
		let { snapSizes: r = [], ...i } = e, { snapSizes: a = [], ...o } = t[n];
		return db(i, o) && r.length === a.length && r.every((e, t) => e === a[t]);
	});
}
function pb({ layout: e, itemConstraints: t }) {
	let n = t.map(({ itemId: t }) => e[t]), r = [...n], i = r.reduce((e, t) => e + t, 0);
	if (Object.keys(e).length !== t.length) throw Error(`Invalid ${t.length} panel layout: ${Object.values(e).map((e) => `${e}%`).join(", ")}`);
	if (!$(i, 100) && r.length > 0) for (let e = 0; e < t.length; e++) {
		let t = r[e];
		Z(t != null, `No layout data found for index ${e}`);
		let n = 100 / i * t;
		r[e] = n;
	}
	let a = 0;
	for (let e = 0; e < t.length; e++) {
		let i = n[e];
		Z(i != null, `No layout data found for index ${e}`);
		let o = r[e];
		Z(o != null, `No layout data found for index ${e}`);
		let s = j6({
			overrideDisabledItems: !0,
			itemConstraints: t[e],
			prevSize: i,
			size: o
		});
		o != s && (a += o - s, r[e] = s);
	}
	if (!$(a, 0)) for (let e = 0; e < t.length; e++) {
		let n = r[e];
		Z(n != null, `No layout data found for index ${e}`);
		let i = n + a, o = j6({
			overrideDisabledItems: !0,
			itemConstraints: t[e],
			prevSize: n,
			size: i
		});
		if (n !== o && (a -= o - n, r[e] = o, $(a, 0))) break;
	}
	return r.reduce((e, n, r) => (e[t[r].itemId] = n, e), {});
}
function mb({ itemIds: e, layout: t }) {
	return pb({
		layout: t,
		itemConstraints: e.map((e) => ({
			collapsedSize: 0,
			collapsible: !1,
			defaultSize: void 0,
			disabled: void 0,
			itemId: e,
			maxSize: 100,
			minSize: 0
		}))
	});
}
function hb({ itemConstraints: e, layout: t }) {
	if (!e.some((e) => e.snapSizes?.length)) return t;
	let n = t;
	for (let t = 0; t < e.length - 1; t++) {
		let r = [t, t + 1], i = t === e.length - 2;
		for (let t of i ? ["before", "after"] : ["before"]) {
			let i = P6(I6({
				initialLayout: n,
				itemConstraints: e,
				pivotIndices: r,
				side: t,
				snapToCollapsedSize: !1,
				trigger: "imperative-api"
			}), 0);
			if (i !== void 0) {
				n = M6({
					delta: i,
					initialLayout: n,
					itemConstraints: e,
					pivotIndices: r,
					prevLayout: n,
					trigger: "imperative-api"
				});
				break;
			}
		}
	}
	return n;
}
function gb({ axis: e, axisState: t }) {
	let n = q3({ axis: e });
	if (n === 0) return;
	let r = d6(e, n), i = t.requestedAxisSize, a = t.requestedLayout;
	if (t.defaultLayoutDeferred) {
		let t = ub({
			axis: e,
			axisSize: n,
			itemConstraints: r
		});
		i = t.axisSize, a = mb({
			itemIds: e.items.map(({ id: e }) => e),
			layout: t.layout
		});
	}
	let o = hb({
		itemConstraints: r,
		layout: pb({
			layout: cb({
				axis: e,
				nextAxisSize: n,
				prevAxisSize: i,
				prevLayout: a
			}),
			itemConstraints: r
		})
	});
	return {
		changed: t.defaultLayoutDeferred || !N6(t.layout, o) || !fb(t.derivedItemConstraints, r) || t.axisSize !== n,
		state: {
			defaultLayoutDeferred: !1,
			derivedItemConstraints: r,
			axisSize: n,
			layout: o,
			requestedAxisSize: i,
			requestedLayout: a,
			separatorToItems: t.separatorToItems
		}
	};
}
function _b({ axisId: e, isUserInteraction: t = !1, itemId: n }) {
	let r = () => {
		let t = C6();
		for (let [n, r] of t) if (n.id === e) return {
			axis: n,
			...r
		};
		throw Error(`Group ${e} not found`);
	}, i = () => {
		let e = r().derivedItemConstraints.find((e) => e.itemId === n);
		if (e !== void 0) return e;
		throw Error(`Panel constraints not found for Panel ${n}`);
	}, a = () => {
		let { axis: e, ...t } = r(), i = gb({
			axis: e,
			axisState: t
		}), a = i?.state ?? t, o = a.derivedItemConstraints.find((e) => e.itemId === n);
		if (o === void 0) throw Error(`Panel constraints not found for Panel ${n}`);
		let s = a.layout[n];
		if (s === void 0) throw Error(`Layout not found for Panel ${n}`);
		return {
			axis: e,
			changed: i?.changed === !0,
			itemConstraints: o,
			itemSize: s,
			state: a
		};
	}, o = () => {
		let e = r().axis.items.find((e) => e.id === n);
		if (e !== void 0) return e;
		throw Error(`Layout not found for Panel ${n}`);
	}, s = () => {
		let e = r().layout[n];
		if (e !== void 0) return e;
		throw Error(`Layout not found for Panel ${n}`);
	}, c = ({ allowPartialSize: e = !1, nextSize: t, items: r, prevLayout: i, derivedItemConstraints: a }) => {
		let o = i[n], s = r.findIndex((e) => e.id === n), c = s === 0, l = s === r.length - 1;
		if (l && t < o && (c || r.slice(0, s).every((e, t) => {
			let n = a[t];
			return n?.collapsible && $(n.collapsedSize, i[n.itemId]);
		}))) {
			let e = r.slice(0, s).reduce((e, t) => e + i[t.id], 0);
			return {
				...i,
				[n]: u6(100 - e)
			};
		}
		let u = a[s], d = j6({
			overrideDisabledItems: !0,
			itemConstraints: u,
			prevSize: o,
			size: t
		}), f = { ...i }, p = d - o;
		for (let e of c ? [1] : l ? [-1] : [1, -1]) for (let t = s + e; t >= 0 && t < r.length && !$(p, 0); t += e) {
			let e = a[t], n = f[e.itemId];
			if (yb(e, f) || (p > 0 ? A6(n, e.minSize) <= 0 : A6(n, e.maxSize) >= 0)) continue;
			let r = p > 0 ? Math.max(e.minSize, n - p) : Math.min(e.maxSize, n - p);
			p -= n - r, f[e.itemId] = u6(r);
		}
		if (f[n] = u6(d - p), $(p, 0) || e && A6(f[n], u.minSize) >= 0) return f;
		let m = (e, t, n) => {
			let i = e === "after" ? 1 : -1, o = (e) => {
				for (let n = s + i; n >= 0 && n < r.length; n += i) {
					let r = a[n];
					if (!yb(r, t) && e(r)) return n;
				}
			}, c = o(({ itemId: e, maxSize: r, minSize: i }) => n > 0 ? A6(t[e], i) > 0 : A6(t[e], r) < 0) ?? o(() => !0) ?? s + i;
			return M6({
				delta: e === "after" ? n : -n,
				initialLayout: t,
				itemConstraints: a,
				pivotIndices: e === "after" ? [s, c] : [c, s],
				prevLayout: t,
				trigger: "imperative-api"
			});
		};
		if (c || l) return m(l ? "before" : "after", i, t - o);
		let h = (e) => {
			let r = m(e, i, t - o), a = t - r[n];
			return $(a, 0) ? r : m(e === "after" ? "before" : "after", r, a);
		}, g = h("after");
		if (bb({
			itemConstraints: a,
			itemId: n,
			nextLayout: g,
			prevLayout: i
		})) {
			let e = h("before");
			if (!bb({
				itemConstraints: a,
				itemId: n,
				nextLayout: e,
				prevLayout: i
			})) return e;
		}
		return g;
	}, l = (e, { axis: n, changed: r, itemSize: i, state: a }, { allowPartialSize: o = !1 } = {}) => {
		if (e === i) return;
		let { derivedItemConstraints: s, axisSize: l, layout: u } = a, d = pb({
			layout: c({
				allowPartialSize: o,
				nextSize: e,
				items: n.items,
				prevLayout: u,
				derivedItemConstraints: s
			}),
			itemConstraints: s
		});
		(r || !N6(u, d)) && T6(n, {
			...a,
			layout: d,
			requestedAxisSize: l,
			requestedLayout: d
		}, { isUserInteraction: t });
	};
	return {
		collapse: () => {
			let e = a(), { collapsible: t, collapsedSize: r } = e.itemConstraints, i = e.itemSize;
			t && i !== r && (e.axis.mutableState.expandedItemSizes[n] = {
				axisSize: e.state.axisSize,
				size: i
			}, l(r, e));
		},
		expand: () => {
			let e = a(), { collapsible: t, collapsedSize: r } = e.itemConstraints, i = e.itemSize;
			if (t && i === r) {
				let t = e.axis.mutableState.expandedItemSizes[n], r = t ? ib({
					axisSize: e.state.axisSize,
					expanded: t,
					groupResizeBehavior: o().constraintProps.groupResizeBehavior
				}) : ab(e.itemConstraints);
				r === 0 && (r = 1), l(r, e, { allowPartialSize: !0 });
			}
		},
		getSize: () => {
			let { axis: e } = r(), t = s(), { element: i } = o();
			return {
				asPercentage: t,
				inPixels: e.layoutStrategy ? e.layoutStrategy.getItemSizeInPixels(n) : e.orientation === "horizontal" ? i.offsetWidth : i.offsetHeight
			};
		},
		isCollapsed: () => {
			let { collapsible: e, collapsedSize: t } = i(), n = s();
			return e && $(t, n);
		},
		resize: (e) => {
			let t = a(), { axisSize: r } = t.state, { element: i } = o(), s = u6(l6({
				axisSize: r,
				itemElement: i,
				styleProp: e
			}) / r * 100);
			l(vb(s, t.state.derivedItemConstraints.find((e) => e.itemId === n)), t);
		}
	};
}
function vb(e, t) {
	if (!t?.snapSizes?.length) return e;
	let { collapsedSize: n, collapsible: r, maxSize: i, minSize: a, snapSizes: o } = t, s = o.filter((e) => A6(e, a) >= 0 && A6(e, i) <= 0), c = r ? [...s, n] : s;
	return c.length === 0 ? e : P6(c, e) ?? e;
}
function yb({ collapsedSize: e, collapsible: t, itemId: n }, r) {
	return t && $(r[n], e);
}
function bb({ itemConstraints: e, itemId: t, nextLayout: n, prevLayout: r }) {
	return e.some((e) => e.itemId !== t && yb(e, r) !== yb(e, n));
}
function xb(e) {
	e.defaultPrevented || rb(e, C6(), e.currentTarget).forEach((t) => {
		if (t.separator && !t.separator.disableDoubleClick) {
			let n = t.items.find((e) => e.constraintProps.defaultSize !== void 0);
			if (n) {
				let r = n.constraintProps.defaultSize, i = _b({
					axisId: t.axis.id,
					isUserInteraction: !0,
					itemId: n.id
				});
				i && r !== void 0 && (i.resize(r), e.preventDefault());
			}
		}
	});
}
function Sb({ axis: e, axisState: t, delta: n, separator: r }) {
	let i = t.separatorToItems.get(r);
	Z(i, "Matching panels not found");
	let a = i.map((t) => e.items.indexOf(t)), o = t.defaultLayoutDeferred ? {} : t.layout, s = pb({
		layout: M6({
			delta: n,
			initialLayout: o,
			itemConstraints: t.derivedItemConstraints,
			pivotIndices: a,
			prevLayout: o,
			trigger: "keyboard"
		}),
		itemConstraints: t.derivedItemConstraints
	});
	N6(o, s) || T6(e, {
		defaultLayoutDeferred: t.defaultLayoutDeferred,
		derivedItemConstraints: t.derivedItemConstraints,
		axisSize: t.axisSize,
		layout: s,
		requestedAxisSize: t.axisSize,
		requestedLayout: s,
		separatorToItems: t.separatorToItems
	}, { isUserInteraction: !0 });
}
function Cb(e) {
	let t = C6();
	for (let [n] of t) if (n.separators.some((t) => t.element === e)) return n;
	throw Error("Could not find parent Group for separator element");
}
function wb(e) {
	return e.separators.filter((e) => !e.disabled);
}
function Tb({ axis: e, axisState: t, direction: n, separator: r }) {
	let i = n * 100;
	if (t.defaultLayoutDeferred) return i;
	let a = t.separatorToItems.get(r);
	Z(a, "Matching panels not found");
	let o = I6({
		initialLayout: t.layout,
		itemConstraints: t.derivedItemConstraints,
		pivotIndices: a.map((t) => e.items.indexOf(t)),
		trigger: "keyboard"
	});
	if (o.length === 0) return i;
	let s = o.filter((e) => n * e > 0);
	return s.length > 0 ? n * Math.max(...s.map((e) => n * e)) : void 0;
}
var Eb = 5;
function Db({ axis: e, axisState: t, direction: n, separator: r }) {
	let i = n * Eb;
	if (t.defaultLayoutDeferred) return i;
	let a = t.separatorToItems.get(r);
	Z(a, "Matching panels not found");
	let o = I6({
		initialLayout: t.layout,
		itemConstraints: t.derivedItemConstraints,
		pivotIndices: a.map((t) => e.items.indexOf(t)),
		trigger: "keyboard"
	});
	return o.length === 0 ? i : P6(o.filter((e) => n * e > 0 && !$(e, 0)), 0);
}
function Ob(e) {
	if (e.defaultPrevented) return;
	let t = e.currentTarget, n = Cb(t);
	if (n.disabled) return;
	let r = n.separators.find((e) => e.element === t);
	if (Z(r, "Matching separator not found"), r.disabled) return;
	let i = (e) => Sb({
		axis: n,
		axisState: S6(n.id, !0),
		delta: e,
		separator: r
	}), a = (e) => {
		let t = Db({
			axis: n,
			axisState: S6(n.id, !0),
			direction: e,
			separator: r
		});
		t !== void 0 && i(t);
	}, o = (e) => {
		let t = Tb({
			axis: n,
			axisState: S6(n.id, !0),
			direction: e,
			separator: r
		});
		t !== void 0 && i(t);
	};
	switch (e.key) {
		case "ArrowDown":
			e.preventDefault(), n.orientation === "vertical" && a(1);
			break;
		case "ArrowLeft":
			e.preventDefault(), n.orientation === "horizontal" && a(-1);
			break;
		case "ArrowRight":
			e.preventDefault(), n.orientation === "horizontal" && a(1);
			break;
		case "ArrowUp":
			e.preventDefault(), n.orientation === "vertical" && a(-1);
			break;
		case "End":
			e.preventDefault(), o(1);
			break;
		case "Enter": {
			e.preventDefault();
			let t = S6(n.id, !0), { derivedItemConstraints: i, layout: a, separatorToItems: o } = t, s = o.get(r);
			Z(s, "Matching panels not found");
			let c = s[0], l = i.find((e) => e.itemId === c.id);
			if (Z(l, "Panel metadata not found"), l.collapsible) {
				let e = a[c.id], i = n.mutableState.expandedItemSizes[c.id];
				Sb({
					axis: n,
					axisState: t,
					delta: (l.collapsedSize === e ? i ? ib({
						axisSize: t.axisSize,
						expanded: i,
						groupResizeBehavior: c.constraintProps.groupResizeBehavior
					}) : ab(l) : l.collapsedSize) - e,
					separator: r
				});
			}
			break;
		}
		case "F6": {
			e.preventDefault();
			let t = wb(n).map((e) => e.element), r = t.findIndex((t) => t === e.currentTarget);
			Z(r !== -1, "Index not found"), t[e.shiftKey ? r > 0 ? r - 1 : t.length - 1 : r + 1 < t.length ? r + 1 : 0].focus({ preventScroll: !0 });
			break;
		}
		case "Home": e.preventDefault(), o(-1);
	}
}
function kb(e, t) {
	let n = T3();
	if (n.state !== "active" || !O6(n, e, t)) return !1;
	let r = C6();
	_6();
	try {
		n.previewLayoutMap.forEach((e, t) => {
			let n = r.get(t);
			t.resizePreviewMode === "separator" && n && !N6(e, n.layout) && T6(t, {
				...n,
				layout: e,
				requestedAxisSize: n.axisSize,
				requestedLayout: e
			});
		}), n.hitRegions.forEach(({ axis: e, items: t }) => {
			let i = n.initialLayoutMap.get(e), a = r.get(e);
			if (e.snapBehavior !== "on-release" || e.resizePreviewMode === "separator" || !i || !a?.derivedItemConstraints || !a.layout || !a.derivedItemConstraints.some((e) => e.snapSizes?.length)) return;
			let { derivedItemConstraints: o, layout: s } = a, c = t.map((t) => e.items.indexOf(t)), [l, u] = t, d = s[l.id] - i[l.id], f = s[u.id] - i[u.id], p = M6({
				delta: L6({
					delta: d === 0 ? -f : d,
					initialLayout: i,
					itemConstraints: o,
					pivotIndices: c,
					released: !0,
					snapBehavior: e.snapBehavior
				}),
				initialLayout: i,
				itemConstraints: o,
				pivotIndices: c,
				prevLayout: s,
				trigger: "mouse-or-touch"
			});
			N6(p, s) || T6(e, {
				...a,
				layout: p,
				requestedAxisSize: a.axisSize,
				requestedLayout: p
			});
		}), E6(n, r);
	} finally {
		y6();
	}
	return !0;
}
function Ab(e) {
	let t = T3();
	if (t.state !== "active") return;
	let n = t.hitRegions.flatMap(({ separator: e }) => e ? [e.element] : []);
	!n.some((t) => t === e.target) || n.some((t) => t.hasPointerCapture?.(e.pointerId)) || kb(e.currentTarget, e);
}
function jb(e) {
	kb(e.currentTarget, e);
}
function Mb(e, t) {
	let { element: n, orientation: r, items: i } = e, a = n.getBoundingClientRect(), o = r === "horizontal";
	return n6({
		expandHitTargets: !1,
		axis: e,
		includeDisabled: !0
	}).map(({ items: r, rect: s, separator: c }, l) => {
		let u = i.indexOf(r[0]), d = o ? s.left + s.width / 2 : s.top + s.height / 2;
		return {
			active: t.some((t) => {
				if (t.axis !== e || t.items[0] !== r[0]) return !1;
				if (c || t.separator) return t.separator === c;
				let n = o ? t.rect.left + t.rect.width / 2 : t.rect.top + t.rect.height / 2;
				return $(d, n);
			}),
			axis: e,
			key: c ? `separator-${c.id}` : `panel-${r[0].id}-${l}`,
			offset: 0,
			itemIndex: u,
			rect: new DOMRect((o && !c ? d : s.left) - a.left - n.clientLeft + n.scrollLeft, (!o && !c ? d : s.top) - a.top - n.clientTop + n.scrollTop, o && !c ? 0 : s.width, !o && !c ? 0 : s.height),
			separator: c
		};
	});
}
function Nb(e) {
	if (e.defaultPrevented || e.pointerType === "mouse" && e.button > 0) return;
	let t = T3();
	if (t.state === "active") {
		D6(t, e) && kb(t.ownerDocument, t);
		return;
	}
	let n = C6(), r = rb(e, n, e.currentTarget);
	if (r.length === 0) return;
	let i = /* @__PURE__ */ new Map(), a = !1;
	r.forEach((e) => {
		e.separator && (a || (a = !0, e.separator.element.focus({
			focusVisible: !1,
			preventScroll: !0
		})));
		let t = n.get(e.axis);
		t && i.set(e.axis, t.layout);
	});
	let o = Array.from(i.keys()).flatMap((e) => e.resizePreviewMode === "separator" ? Mb(e, r) : []);
	O3({
		cursorFlags: 0,
		didPointerMove: !1,
		hitRegions: r,
		initialLayoutMap: i,
		ownerDocument: e.currentTarget,
		pointerDownAtPoint: {
			x: e.clientX,
			y: e.clientY
		},
		pointerId: e.pointerId,
		pointerType: e.pointerType,
		previewLayoutMap: new Map(i),
		previews: o,
		state: "active"
	}), e.preventDefault();
}
function Pb(e) {
	let t = e.currentTarget, n = C6(), r = T3();
	if (r.state === "active") {
		if (!O6(r, t, e)) return;
		R6({
			commit: !1,
			event: e,
			hitRegions: r.hitRegions,
			initialLayoutMap: r.initialLayoutMap,
			mountedAxes: n,
			prevCursorFlags: r.cursorFlags
		});
	}
}
function Fb(e, t) {
	if (e.length !== t.length) return !1;
	for (let n = 0; n < e.length; n++) {
		let r = e[n], i = t[n];
		if (r.axis !== i.axis || r.separator !== i.separator || r.items[0] !== i.items[0] || r.items[1] !== i.items[1]) return !1;
	}
	return !0;
}
function Ib(e) {
	if (e.defaultPrevented) return;
	let t = e.currentTarget, n = T3(), r = C6();
	switch (n.state) {
		case "active":
			if (!O6(n, t, e)) return;
			if (e.buttons === 0) {
				kb(t, e);
				return;
			}
			for (let t of n.hitRegions) if (t.separator) {
				let { element: n } = t.separator;
				n.isConnected && !n.hasPointerCapture?.(e.pointerId) && n.setPointerCapture?.(e.pointerId);
			}
			R6({
				commit: !1,
				event: e,
				hitRegions: n.hitRegions,
				initialLayoutMap: n.initialLayoutMap,
				mountedAxes: r,
				pointerDownAtPoint: n.pointerDownAtPoint,
				prevCursorFlags: n.cursorFlags
			});
			break;
		default: {
			let i = rb(e, r, t);
			i.length === 0 ? n.state !== "inactive" && O3({
				cursorFlags: 0,
				state: "inactive"
			}) : n.state === "hover" && n.ownerDocument === t && Fb(n.hitRegions, i) || O3({
				cursorFlags: 0,
				hitRegions: i,
				ownerDocument: t,
				state: "hover"
			});
			break;
		}
	}
}
function Lb(e) {
	let t = e.relatedTarget;
	if ($3(t) && t.localName === "iframe") {
		let t = T3();
		t.state === "hover" && t.ownerDocument === e.currentTarget && O3({
			cursorFlags: 0,
			state: "inactive"
		});
	}
}
function Rb(e) {
	e.defaultPrevented || e.pointerType === "mouse" && e.button > 0 || B6(e.currentTarget, e);
}
function zb(e) {
	e.target === e.currentTarget && kb(e.currentTarget.document);
}
function Bb(e) {
	kb(e.currentTarget.document);
}
function Vb(e, t, n) {
	let r = n[0];
	if (!r) return;
	let i = e.items.find((e) => e.element === t);
	if (!i || !i.onResize) return;
	let a = q3({ axis: e }), o = e.orientation === "horizontal" ? i.element.offsetWidth : i.element.offsetHeight, s = e.orientation === "horizontal" ? r.inlineSize : r.blockSize, c = Number.isFinite(s) && s > 0 && Math.abs(s - o) < 1 ? s : o, l = i.mutableValues.prevSize, u = {
		asPercentage: u6(c / a * 100),
		inPixels: o
	};
	i.mutableValues.prevSize = u, i.onResize(u, i.id, l);
}
var Hb = /* @__PURE__ */ new Map(), Ub = !1;
function Wb(e) {
	let t = !0;
	Z(e.element.ownerDocument.defaultView, "Cannot register an unmounted Group");
	let n = e.element.ownerDocument.defaultView.ResizeObserver, r = /* @__PURE__ */ new Set(), i = /* @__PURE__ */ new Set(), a = new n((n) => {
		let r;
		_6();
		try {
			for (let i of n) {
				let { borderBoxSize: n, target: a } = i;
				if (a === e.element) {
					if (t) {
						let t = S6(e.id);
						if (!t) break;
						let n = gb({
							axis: e,
							axisState: t
						});
						if (!n) break;
						if (!n.changed) continue;
						T6(e, n.state);
					}
				} else {
					if (t) {
						let t = S6(e.id);
						if (t?.defaultLayoutDeferred) {
							let n = gb({
								axis: e,
								axisState: t
							});
							n?.changed && T6(e, n.state);
						}
					}
					try {
						Vb(e, a, n);
					} catch (e) {
						r ??= { error: e };
					}
				}
			}
		} finally {
			y6();
		}
		if (r) throw r.error;
	});
	a.observe(e.element), e.items.forEach((e) => {
		Z(!r.has(e.id), `Panel ids must be unique; id "${e.id}" was used more than once`), r.add(e.id), a.observe(e.element);
	});
	let o = q3({ axis: e }), s = d6(e, o), { axisSize: c, layout: l } = ub({
		axis: e,
		axisSize: o,
		itemConstraints: s
	}), u = hb({
		itemConstraints: s,
		layout: pb({
			layout: cb({
				axis: e,
				nextAxisSize: o,
				prevAxisSize: c,
				prevLayout: l
			}),
			itemConstraints: s
		})
	}), d = e.element.ownerDocument, f = d.defaultView;
	Hb.set(d, (Hb.get(d) ?? 0) + 1);
	let p = /* @__PURE__ */ new Map();
	return n6({
		axis: e,
		includeDisabled: !0
	}).forEach((e) => {
		e.separator && p.set(e.separator, e.items);
	}), T6(e, {
		defaultLayoutDeferred: o === 0,
		derivedItemConstraints: s,
		axisSize: o,
		layout: u,
		requestedAxisSize: c,
		requestedLayout: mb({
			itemIds: e.items.map(({ id: e }) => e),
			layout: l
		}),
		separatorToItems: p
	}), e.separators.forEach((e) => {
		Z(!i.has(e.id), `Separator ids must be unique; id "${e.id}" was used more than once`), i.add(e.id), e.element.addEventListener("keydown", Ob);
	}), Ub || (Ub = !0, E3(G3)), Hb.get(d) === 1 && (d.addEventListener("contextmenu", V6, !0), d.addEventListener("dblclick", xb, !0), d.addEventListener("lostpointercapture", Ab, !0), d.addEventListener("pointercancel", jb, !0), d.addEventListener("pointerdown", Nb, !0), d.addEventListener("pointerleave", Pb), d.addEventListener("pointermove", Ib), d.addEventListener("pointerout", Lb), d.addEventListener("pointerup", Rb, !0), f?.addEventListener("blur", zb), f?.addEventListener("pagehide", Bb)), function() {
		t = !1, Hb.set(d, Math.max(0, (Hb.get(d) ?? 0) - 1)), b6(e), A3(e), e.separators.forEach((e) => {
			e.element.removeEventListener("keydown", Ob);
		}), Hb.get(d) || (d.removeEventListener("contextmenu", V6, !0), d.removeEventListener("dblclick", xb, !0), d.removeEventListener("lostpointercapture", Ab, !0), d.removeEventListener("pointercancel", jb, !0), d.removeEventListener("pointerdown", Nb, !0), d.removeEventListener("pointerleave", Pb), d.removeEventListener("pointermove", Ib), d.removeEventListener("pointerout", Lb), d.removeEventListener("pointerup", Rb, !0), f?.removeEventListener("blur", zb), f?.removeEventListener("pagehide", Bb)), a.disconnect();
	};
}
function Gb({ axisId: e }) {
	let t = () => {
		let t = C6();
		for (let [n, r] of t) if (n.id === e) return {
			axis: n,
			...r
		};
		throw Error(`Could not find Group with id "${e}"`);
	};
	return {
		getLayout() {
			let { defaultLayoutDeferred: e, layout: n } = t();
			return e ? {} : n;
		},
		setLayout(e) {
			let { axis: n, ...r } = t(), i = gb({
				axis: n,
				axisState: r
			}), a = i?.state ?? r, { defaultLayoutDeferred: o, derivedItemConstraints: s, axisSize: c, layout: l } = a, u = hb({
				itemConstraints: s,
				layout: pb({
					layout: e,
					itemConstraints: s
				})
			});
			return o ? l : ((i?.changed || !N6(l, u)) && T6(n, {
				...a,
				layout: u,
				requestedAxisSize: c,
				requestedLayout: u
			}), u);
		}
	};
}
function Kb({ derivedItemConstraints: e, axis: t, layout: n, prevAxisSize: r, prevLayout: i, requestedAxisSize: a, requestedLayout: o }) {
	let s = t.items.map(({ id: e }) => e).join(",");
	t.mutableState.layouts[s] = {
		axisSize: a,
		layout: o,
		resizeBehaviors: sb(t)
	}, i && r !== void 0 && e.forEach((e) => {
		if (e.collapsible) {
			let a = $(e.collapsedSize, n[e.itemId]), o = $(e.collapsedSize, i[e.itemId]);
			a && !o && (t.mutableState.expandedItemSizes[e.itemId] = {
				axisSize: r,
				size: i[e.itemId]
			});
		}
	});
}
function qb(e, t, n) {
	let r = (0, c.useRef)(t), i = (0, c.useRef)(0);
	return n(r.current, t) || (r.current = t, i.current++), (0, c.useMemo)(e, [i.current]);
}
function Jb() {
	let [e, t] = (0, c.useState)({});
	return [e, (0, c.useCallback)(() => t({}), [])];
}
function Yb({ initialLayout: e, layoutsEqual: t, onLayoutChange: n, onLayoutChanged: r }) {
	let i = (0, c.useRef)({
		onLayoutChange: e,
		onLayoutChanged: e
	});
	return {
		onLayoutChangeStable: g3((e) => {
			t(i.current.onLayoutChange, e) || (i.current.onLayoutChange = e, n?.(e));
		}),
		onLayoutChangedStable: g3((e, n, a) => {
			t(i.current.onLayoutChanged, e) || (i.current.onLayoutChanged = e, r?.(e, {
				isUserInteraction: n,
				requestedLayout: a
			}));
		})
	};
}
function Xb({ isCompleted: e, isUserInteraction: t, layout: n, onLayoutChange: r, onLayoutChanged: i, requestedLayout: a }) {
	try {
		r(n);
	} finally {
		e && i(n, t, a);
	}
}
function Zb(e) {
	let t = (0, c.useRef)({ ...e });
	return h3(() => {
		for (let n in e) t.current[n] = e[n];
	}, [e]), t.current;
}
var Qb = (0, c.createContext)(null);
(0, c.createContext)(null);
var $b = (0, c.createContext)(null), e8 = "\0";
function t8(e) {
	let t = e.join(e8), [n, r] = (0, c.useState)(!1);
	return h3(() => {
		let e = new Set(t === "" ? [] : t.split(e8)), n, i = (t) => {
			let i = t.state === "active" && t.hitRegions.some((t) => e.has(t.axis.id));
			i !== n && (n = i, r(i));
		}, a = E3(({ next: e }) => i(e));
		return i(T3()), a;
	}, [t]), n;
}
var n8 = "\0";
function r8(e, t) {
	let n = x6(e)?.element.ownerDocument.defaultView, r = typeof n?.requestAnimationFrame == "function" ? n : globalThis;
	if (typeof r.requestAnimationFrame == "function") {
		let e = r.requestAnimationFrame(t);
		return () => r.cancelAnimationFrame(e);
	}
	let i = setTimeout(t, 16);
	return () => clearTimeout(i);
}
function i8(e) {
	let t = e.join(n8), [n, r] = (0, c.useState)(!0);
	return h3(() => {
		let e = t === "" ? [] : t.split(n8), n, i = (e) => {
			e !== n && (n = e, r(e));
		}, a = null, o = () => {
			a?.(), a = null;
		}, s = () => {
			e.length > 0 && e.every((e) => {
				let t = S6(e);
				return t !== void 0 && !t.defaultLayoutDeferred;
			}) ? n === !1 || a !== null || (a = r8(e[0], () => {
				a = r8(e[0], () => {
					a = null, i(!1);
				});
			})) : (o(), i(!0));
		}, c = e.map((e) => w6(e, s));
		return s(), () => {
			o(), c.forEach((e) => e());
		};
	}, [t]), n;
}
function a8({ layout: e, itemConstraints: t, itemId: n, itemIndex: r }) {
	let i, a, o = e[n], s = t.find((e) => e.itemId === n);
	if (s) {
		let c = s.maxSize, l = s.collapsible ? s.collapsedSize : s.minSize, u = [r, r + 1];
		a = pb({
			layout: M6({
				delta: l - o,
				initialLayout: e,
				itemConstraints: t,
				pivotIndices: u,
				prevLayout: e
			}),
			itemConstraints: t
		})[n], i = pb({
			layout: M6({
				delta: c - o,
				initialLayout: e,
				itemConstraints: t,
				pivotIndices: u,
				prevLayout: e
			}),
			itemConstraints: t
		})[n];
	}
	return {
		valueControls: n,
		valueMax: i,
		valueMin: a,
		valueNow: o
	};
}
function o8({ attributes: e, axisId: t, axisOrientation: n, children: r, className: i, "data-testid": a, disableCursor: o, disabled: s, disableDoubleClick: l, elementRef: u, id: d, isSharedHitRegion: f, preview: p, registerSeparator: m, requiredStyle: h, style: g, styleDefaults: _, tabIndex: v = 0, updateSeparatorProps: y }) {
	let b = Zb({
		disabled: s,
		disableDoubleClick: l,
		children: r,
		className: i,
		preview: p,
		style: g
	}), [x, S] = (0, c.useState)({}), [C, w] = (0, c.useState)("inactive"), [T, E] = (0, c.useState)(!1), D = (0, c.useRef)(null), O = (0, c.useRef)(null), k = _3(D, u), A = n === "horizontal" ? "vertical" : "horizontal";
	h3(() => {
		let e = D.current;
		if (e !== null) {
			let n = {
				disabled: b.disabled,
				disableDoubleClick: b.disableDoubleClick,
				element: e,
				id: d,
				get children() {
					return b.children;
				},
				get className() {
					return b.className;
				},
				get preview() {
					return b.preview;
				},
				get style() {
					return b.style;
				}
			};
			O.current = n;
			let r = m(n), i = E3((e) => {
				w(e.next.state !== "inactive" && e.next.hitRegions.some((e) => e.separator === n || (f?.(e) ?? !1)) ? e.next.state : "inactive");
			}), a = w6(t, (e) => {
				let { derivedItemConstraints: t, layout: r, separatorToItems: i } = e.next, a = i.get(n);
				if (a) {
					let n = a[0], i = t.findIndex((e) => e.itemId === n.id), { layoutStrategy: o } = e.axis, s = {
						...a8({
							layout: r,
							itemConstraints: t,
							itemId: n.id,
							itemIndex: i
						}),
						...o?.getItemAriaControls && { valueControls: o.getItemAriaControls(n.id) }
					};
					S((e) => db(e, s) ? e : s);
				}
			});
			return () => {
				O.current = null, i(), a(), r();
			};
		}
	}, [
		t,
		d,
		f,
		m,
		b
	]), h3(() => {
		let e = O.current;
		e && k3(e);
	}, [p]), (0, c.useEffect)(() => {
		y(d, {
			disabled: s,
			disableDoubleClick: l
		});
	}, [
		s,
		l,
		d,
		y
	]);
	let j;
	s && !o && (j = "not-allowed");
	let M;
	return M = s ? "disabled" : C === "active" ? "active" : T ? "focus" : C, /* @__PURE__ */ (0, Y.jsx)("div", {
		...e,
		"aria-controls": x.valueControls,
		"aria-disabled": s || void 0,
		"aria-orientation": A,
		"aria-valuemax": x.valueMax,
		"aria-valuemin": x.valueMin,
		"aria-valuenow": x.valueNow,
		children: r,
		className: i,
		"data-separator": M,
		"data-testid": a,
		id: d,
		onBlur: () => E(!1),
		onFocus: () => E(!0),
		ref: k,
		role: "separator",
		style: {
			..._,
			cursor: j,
			...g,
			...h,
			touchAction: "none"
		},
		tabIndex: s ? void 0 : v
	});
}
function s8(e) {
	for (let t = 1; t < e.length; t++) if (Y3(e[t - 1], e[t]) > 0) return !1;
	return !0;
}
var c8 = 1.001;
function l8(e) {
	return parseFloat((e / 100 * c8).toFixed(5));
}
function u8({ separator: e }) {
	let { element: t } = e, n = (0, c.useRef)(null);
	return h3(() => {
		let e = t.cloneNode(!0), r = [t, ...t.querySelectorAll("*")], i = [e, ...e.querySelectorAll("*")], a = t.ownerDocument.defaultView;
		return r.forEach((e, t) => {
			let n = i[t], { style: r } = n;
			if (r) {
				let t = a.getComputedStyle(e);
				for (let e = 0; e < t.length; e++) {
					let n = t.item(e);
					r.setProperty(n, t.getPropertyValue(n));
				}
			}
			n.removeAttribute("data-testid"), n.removeAttribute("id");
		}), Object.assign(e.style, {
			boxSizing: "border-box",
			height: "100%",
			margin: "0",
			position: "static",
			transform: "none",
			width: "100%"
		}), n.current.appendChild(e), () => e.remove();
	}, [t]), /* @__PURE__ */ (0, Y.jsx)("div", {
		ref: n,
		style: {
			height: "100%",
			opacity: .65,
			pointerEvents: "none",
			width: "100%"
		}
	});
}
function d8() {
	let e = (0, c.useContext)(Qb);
	return Z(e, "Group Context not found; did you render a Panel or Separator outside of a Group?"), e;
}
function f8(e) {
	let { registerOverlay: t } = d8(), n = (0, c.useRef)(e);
	db(n.current, e) || (n.current = e);
	let r = n.current;
	return h3(() => t(r), [t, r]), null;
}
var p8 = /* @__PURE__ */ Object.assign(f8, { displayName: "SeparatorOverlay" });
function m8({ active: e, orientation: t, style: n, ...r }) {
	let i;
	switch (t) {
		case "horizontal":
			i = {
				height: "100%",
				minWidth: "1px"
			};
			break;
		case "vertical": i = {
			minHeight: "1px",
			width: "100%"
		};
	}
	return /* @__PURE__ */ (0, Y.jsx)("div", {
		...r,
		"data-separator-overlay": e ? "active" : "inactive",
		style: {
			...i,
			...n,
			flexShrink: 0,
			pointerEvents: "none"
		}
	});
}
function h8({ overlay: e, preview: t }) {
	let { axis: n, offset: r, rect: i, separator: a } = t, o = n.orientation === "horizontal", s = a?.preview, l = e;
	return (0, c.isValidElement)(s) && s.type === p8 && (l = s.props, s = void 0), s ?? (l ? s = /* @__PURE__ */ (0, Y.jsx)(m8, {
		...l,
		active: t.active,
		orientation: n.orientation
	}) : a && (s = /* @__PURE__ */ (0, Y.jsx)(u8, { separator: a }))), /* @__PURE__ */ (0, Y.jsx)("div", {
		"aria-hidden": "true",
		"data-resize-preview": !0,
		inert: !0,
		style: {
			height: i.height,
			left: i.left,
			pointerEvents: "none",
			position: "absolute",
			top: i.top,
			transform: o ? `translateX(${r}px)` : `translateY(${r}px)`,
			width: i.width
		},
		children: s
	});
}
function g8(e) {
	return Array.from(e).sort(Y3);
}
var _8 = (0, c.createContext)(null);
function v8(e, t) {
	let n = (0, c.useRef)({
		getLayout: () => ({}),
		setLayout: j3
	});
	return (0, c.useImperativeHandle)(t, () => n.current, []), h3(() => {
		Object.assign(n.current, Gb({ axisId: e }));
	}), n;
}
function y8({ groupId: e, resizePreviewMode: t }) {
	let [n, r] = (0, c.useState)([]), i = (0, c.useRef)(n);
	return h3(() => {
		let n = (n) => {
			let a = x6(e), o = t === "separator" && n.state === "active" ? n.previews.filter((e) => e.axis === a && (e.active || !$(e.offset, 0))) : [], s = i.current;
			s.length === o.length && o.every((e, t) => e === s[t]) || (i.current = o, r(o));
		};
		if (t !== "separator") {
			n(T3());
			return;
		}
		let a = E3(({ next: e }) => n(e));
		return n(T3()), a;
	}, [e, t]), n;
}
function b8({ children: e, className: t, defaultLayout: n, disableCursor: r, disabled: i, elementRef: a, groupRef: o, id: s, onLayoutChange: l, onLayoutChanged: u, orientation: d = "horizontal", resizePreviewMode: f = "panel", resizeTargetMinimumSize: p = {
	coarse: 20,
	fine: 10
}, snapBehavior: m = "on-drag", style: h, ...g }) {
	let { onLayoutChangeStable: _, onLayoutChangedStable: v } = Yb({
		initialLayout: {},
		layoutsEqual: N6,
		onLayoutChange: l,
		onLayoutChanged: u
	}), y = m3(s), [b, x] = (0, c.useState)(), S = y8({
		groupId: y,
		resizePreviewMode: f
	}), C = (0, c.useMemo)(() => [y], [y]), w = t8(C), T = i8(C), E = (0, c.useRef)(null), [D, O] = Jb(), k = (0, c.useRef)([]), A = (0, c.useRef)({
		lastExpandedPanelSizes: {},
		layouts: {},
		panels: [],
		separators: []
	}), j = _3(E, a), M = v8(y, o), N = (0, c.useMemo)(() => ({
		getLayout: () => M.current.getLayout(),
		id: y,
		orientation: d,
		setLayout: (e) => M.current.setLayout(e)
	}), [
		y,
		M,
		d
	]), P = g3((e, t) => {
		let r = S6(e);
		if (r) {
			let e = r.layout[t];
			return e === void 0 ? { flexGrow: Object.keys(r.layout).length > 0 ? 0 : 1 } : { flexGrow: l8(e) };
		}
		let i = n?.[t];
		if (i !== void 0) return { flexGrow: l8(i) };
	}), F = Zb({
		defaultLayout: n,
		disableCursor: r,
		resizeTargetMinimumSize: p,
		snapBehavior: m
	}), I = (0, c.useMemo)(() => ({
		get disableCursor() {
			return !!F.disableCursor;
		},
		getPanelStyles: P,
		id: y,
		orientation: d,
		registerPanel: (e) => {
			let t = A.current;
			return t.panels = X3(d, [...t.panels, e]), O(), () => {
				t.panels = t.panels.filter((t) => t !== e), O();
			};
		},
		registerOverlay: (e) => (x(e), () => {
			x(void 0);
		}),
		registerSeparator: (e) => {
			let t = A.current;
			return t.separators = X3(d, [...t.separators, e]), O(), () => {
				t.separators = t.separators.filter((t) => t !== e), O();
			};
		},
		updatePanelProps: (e, { disabled: t }) => {
			let n = A.current.panels.find((t) => t.id === e);
			if (!n || n.constraintProps.disabled === t) return;
			n.constraintProps.disabled = t;
			let r = x6(y), i = S6(y);
			r && i && T6(r, {
				...i,
				derivedItemConstraints: d6(r)
			});
		},
		updateSeparatorProps: (e, { disabled: t, disableDoubleClick: n }) => {
			let r = A.current.separators.find((t) => t.id === e);
			r && (r.disabled = t, r.disableDoubleClick = n);
		}
	}), [
		P,
		y,
		O,
		d,
		F
	]), ee = (0, c.useRef)(null);
	return h3(() => {
		let e = E.current;
		if (e === null) return;
		let t = A.current;
		t.panels = X3(d, t.panels), t.separators = X3(d, t.separators), k.current = g8([...t.panels.map(({ element: e }) => e), ...t.separators.map(({ element: e }) => e)]);
		let n;
		if (F.defaultLayout !== void 0 && Object.keys(F.defaultLayout).length === t.panels.length) {
			n = {};
			for (let e of t.panels) {
				let t = F.defaultLayout[e.id];
				t !== void 0 && (n[e.id] = t);
			}
		}
		let r = {
			disabled: !!i,
			element: e,
			id: y,
			mutableState: {
				defaultLayout: n,
				disableCursor: !!F.disableCursor,
				expandedItemSizes: A.current.lastExpandedPanelSizes,
				layouts: A.current.layouts
			},
			orientation: d,
			items: t.panels,
			resizePreviewMode: f,
			get resizeTargetMinimumSize() {
				return F.resizeTargetMinimumSize;
			},
			separators: t.separators,
			get snapBehavior() {
				return F.snapBehavior;
			}
		};
		ee.current = r;
		let a = Wb(r), { defaultLayoutDeferred: o, derivedItemConstraints: s, layout: c, requestedLayout: l } = S6(r.id, !0);
		if (!o && s.length > 0) try {
			Xb({
				isCompleted: !0,
				isUserInteraction: !1,
				layout: c,
				onLayoutChange: _,
				onLayoutChanged: v,
				requestedLayout: l
			});
		} catch (e) {
			throw ee.current = null, a(), e;
		}
		let u = w6(y, (e) => {
			let { defaultLayoutDeferred: t, derivedItemConstraints: n, layout: i, requestedAxisSize: a, requestedLayout: o } = e.next;
			if (t || n.length === 0) return;
			let s = e.prev?.defaultLayoutDeferred ? void 0 : e.prev;
			Kb({
				derivedItemConstraints: n,
				axis: r,
				layout: i,
				prevAxisSize: s?.axisSize,
				prevLayout: s?.layout,
				requestedAxisSize: a,
				requestedLayout: o
			});
			let c = T3();
			Xb({
				isCompleted: c.state !== "active" || !c.hitRegions.some((e) => e.axis === r),
				isUserInteraction: e.isUserInteraction,
				layout: i,
				onLayoutChange: _,
				onLayoutChanged: v,
				requestedLayout: o
			});
		});
		return () => {
			ee.current = null, a(), u();
		};
	}, [
		i,
		y,
		v,
		_,
		d,
		D,
		f,
		F
	]), h3(() => {
		s8(k.current) || O();
	}), (0, c.useEffect)(() => {
		let e = ee.current;
		e && (e.mutableState.defaultLayout = n, e.mutableState.disableCursor = !!r);
	}), /* @__PURE__ */ (0, Y.jsx)(_8.Provider, {
		value: N,
		children: /* @__PURE__ */ (0, Y.jsx)($b.Provider, {
			value: C,
			children: /* @__PURE__ */ (0, Y.jsx)(Qb.Provider, {
				value: I,
				children: /* @__PURE__ */ (0, Y.jsxs)("div", {
					...g,
					className: t,
					"data-group": !0,
					"data-resizing": w || T || void 0,
					"data-testid": v3(g, s),
					id: y,
					ref: j,
					style: {
						height: "100%",
						width: "100%",
						overflow: "hidden",
						position: f === "separator" ? "relative" : void 0,
						...h,
						display: "flex",
						flexDirection: d === "horizontal" ? "row" : "column",
						flexWrap: "nowrap",
						touchAction: d === "horizontal" ? "pan-y" : "pan-x"
					},
					children: [e, S.map((e) => /* @__PURE__ */ (0, Y.jsx)(h8, {
						overlay: b,
						preview: e
					}, e.key))]
				})
			})
		})
	});
}
var x8 = /* @__PURE__ */ Object.assign(b8, { displayName: "Group" }), S8 = (0, c.createContext)(null);
function C8(e, t) {
	let { id: n } = d8(), r = (0, c.useRef)({
		collapse: M3,
		expand: M3,
		getSize: () => ({
			asPercentage: 0,
			inPixels: 0
		}),
		isCollapsed: () => !1,
		resize: M3
	});
	return (0, c.useImperativeHandle)(t, () => r.current, []), h3(() => {
		Object.assign(r.current, _b({
			axisId: n,
			itemId: e
		}));
	}), r;
}
function w8({ children: e, className: t, collapsedSize: n = "0%", collapsedThreshold: r, collapsible: i = !1, defaultSize: a, disabled: o, elementRef: s, groupResizeBehavior: l = "preserve-relative-size", id: u, maxSize: d = "100%", minSize: f = "0%", onResize: p, panelRef: m, snapSizes: h, style: g, ..._ }) {
	let v = p3(u), y = qb(() => h, [h], ([e], [t]) => JSON.stringify(e) === JSON.stringify(t)), b = m3(u), x = Zb({ disabled: o }), S = (0, c.useRef)(null), C = _3(S, s), { getPanelStyles: w, id: T, orientation: E, registerPanel: D, updatePanelProps: O } = d8(), k = p != null, A = g3((e, t, n) => {
		p?.(e, u, n);
	});
	h3(() => {
		let e = S.current;
		if (e !== null) {
			let t = {
				element: e,
				id: b,
				idIsStable: v,
				mutableValues: { prevSize: void 0 },
				onResize: k ? A : void 0,
				constraintProps: {
					groupResizeBehavior: l,
					collapsedSize: n,
					collapsedThreshold: r,
					collapsible: i,
					defaultSize: a,
					disabled: x.disabled,
					maxSize: d,
					minSize: f,
					snapSizes: y
				}
			};
			return D(t);
		}
	}, [
		l,
		n,
		r,
		i,
		a,
		k,
		b,
		v,
		d,
		f,
		A,
		D,
		y,
		x
	]), (0, c.useEffect)(() => {
		O(b, { disabled: o });
	}, [
		o,
		b,
		O
	]);
	let j = C8(b, m), M = (0, c.useMemo)(() => ({
		collapse: () => j.current.collapse(),
		expand: () => j.current.expand(),
		getSize: () => j.current.getSize(),
		groupId: T,
		id: b,
		isCollapsed: () => j.current.isCollapsed(),
		resize: (e) => j.current.resize(e)
	}), [
		T,
		b,
		j
	]), N = (0, c.useCallback)((e) => w6(T, e), [T]), P = () => w(T, b)?.flexGrow, F = (0, c.useSyncExternalStore)(N, P, P), I;
	return I = F === void 0 ? a === void 0 ? { flexGrow: 1 } : {
		flexGrow: void 0,
		flexShrink: void 0,
		flexBasis: a
	} : { flexGrow: F }, /* @__PURE__ */ (0, Y.jsx)("div", {
		..._,
		"data-disabled": o || void 0,
		"data-panel": !0,
		"data-testid": v3(_, u),
		id: b,
		ref: C,
		style: {
			...E8,
			display: "flex",
			flexBasis: 0,
			flexShrink: 1,
			overflow: "visible",
			...I
		},
		children: /* @__PURE__ */ (0, Y.jsx)("div", {
			className: t,
			style: {
				maxHeight: "100%",
				maxWidth: "100%",
				flexGrow: 1,
				overflow: "auto",
				...g,
				touchAction: E === "horizontal" ? "pan-y" : "pan-x"
			},
			children: /* @__PURE__ */ (0, Y.jsx)(S8.Provider, {
				value: M,
				children: e
			})
		})
	});
}
var T8 = /* @__PURE__ */ Object.assign(w8, { displayName: "Panel" }), E8 = {
	minHeight: 0,
	maxHeight: "100%",
	height: "auto",
	minWidth: 0,
	maxWidth: "100%",
	width: "auto",
	border: "none",
	borderWidth: 0,
	padding: 0,
	margin: 0
}, D8 = { flexBasis: "auto" }, O8 = {
	flexGrow: 0,
	flexShrink: 0
};
function k8({ children: e, className: t, disabled: n, disableDoubleClick: r, elementRef: i, id: a, preview: o, style: s, ...c }) {
	let l = m3(a), { disableCursor: u, id: d, orientation: f, registerSeparator: p, updateSeparatorProps: m } = d8();
	return /* @__PURE__ */ (0, Y.jsx)(o8, {
		attributes: c,
		axisId: d,
		axisOrientation: f,
		className: t,
		"data-testid": v3(c, a),
		disableCursor: u,
		disabled: n,
		disableDoubleClick: r,
		elementRef: i,
		id: l,
		preview: o,
		registerSeparator: p,
		requiredStyle: O8,
		style: s,
		styleDefaults: D8,
		updateSeparatorProps: m,
		children: e
	});
}
var A8 = /* @__PURE__ */ Object.assign(k8, { displayName: "Separator" });
(0, c.createContext)(null), (0, c.createContext)(null), (0, c.createContext)(null), (0, c.createContext)(null), (0, c.createContext)(null), (0, c.createContext)(null), new S3(), (0, c.createContext)({
	isOverflowing: !1,
	orientation: "horizontal"
}), [
	"button",
	"[role=\"button\"]",
	"input",
	"select",
	"textarea",
	"[contenteditable]:not([contenteditable=\"false\"])",
	...[
		"checkbox",
		"combobox",
		"listbox",
		"radio",
		"searchbox",
		"slider",
		"spinbutton",
		"switch",
		"textbox"
	].map((e) => `[role="${e}"]`),
	"[data-tab-ignore]"
].join(", ");
// node_modules/@tanstack/virtual-core/dist/esm/lazy-measurements.js
function j8(e) {
	return typeof e == "object" ? e.key : e;
}
function M8(e, t) {
	let n = e.length;
	return new Proxy(e, { get(e, r, i) {
		if (typeof r == "string") {
			let i = r.charCodeAt(0);
			if (i >= 48 && i <= 57) {
				let i = +r;
				if (Number.isInteger(i) && i >= 0 && i < n) {
					let n = e[i];
					if (typeof n != "object") {
						let r = t[i * 2];
						n = e[i] = {
							index: i,
							key: n,
							start: r,
							size: t[i * 2 + 1],
							end: r + t[i * 2 + 1],
							lane: 0
						};
					}
					return n;
				}
			}
			if (r === "length") return n;
		}
		return Reflect.get(e, r, i);
	} });
}
// node_modules/@tanstack/virtual-core/dist/esm/utils.js
function N8(e, t, n) {
	let r = n.initialDeps ?? [], i, a = !0;
	function o() {
		let o = e();
		return (o.length !== r.length || o.some((e, t) => r[t] !== e)) && (r = o, i = t(...o), n?.onChange && !(a && n.skipInitialOnChange) && n.onChange(i), a = !1), i;
	}
	return o.updateDeps = (e) => {
		r = e;
	}, o;
}
function P8(e, t) {
	if (e === void 0) throw Error(`Unexpected undefined${t ? `: ${t}` : ""}`);
	return e;
}
var F8 = (e, t) => Math.abs(e - t) < 1.01, I8 = (e, t, n) => {
	let r;
	return Object.assign(function(...i) {
		e.clearTimeout(r), r = e.setTimeout(() => t.apply(this, i), n);
	}, { cancel: () => {
		e.clearTimeout(r);
	} });
};
// node_modules/@tanstack/virtual-core/dist/esm/scroll-classifier.js
function L8({ offset: e, isScrolling: t, elementMax: n, holdOffset: r, scrollOffset: i, pendingWrite: a, clampedMaxAtWrite: o, ownWriteAt: s }) {
	return t && a === null && e === i ? "spurious" : a !== null && Math.abs(e - a.target) < 1.5 ? "readBack" : a !== null && !a.smooth && n !== null && a.target > n + r + .5 && Math.abs(e - (n + r)) < 1.5 || a !== null && !a.smooth && a.lowMaxes?.some((t) => Math.abs(e - t) < 1.5) ? "clampedReadBack" : o !== null && Math.abs(e - o) < 1.5 ? "clampedEcho" : !t && s !== null && Math.abs(e - s) < 1.5 ? "restEcho" : "external";
}
var R8 = (e) => e === "smooth" || e === "smoothFinishing";
function z8({ kind: e, offset: t, command: n, target: r }) {
	let i, a = () => i ??= r();
	return e !== "spurious" && e !== "readBack" && e !== "clampedReadBack" && n?.index != null && n.phase !== "queued" && !R8(n.phase) && !F8(t, n.lastTargetOffset) && !F8(t, a()) && (e !== "restEcho" || a() === n.lastTargetOffset) && e !== "clampedEcho";
}
var B8 = 40;
function V8(e) {
	let t = e[e.length - 1];
	if (t === void 0) return !1;
	let n = e.length - 2;
	for (; n >= 0 && t.t - e[n].t < B8;) n--;
	if (n < 0) return !1;
	let r = e[n], i = n - 1;
	for (; i >= 0 && r.t - e[i].t < B8;) i--;
	if (i < 0) return !1;
	let a = e[i], o = (t.offset - r.offset) / (t.t - r.t), s = (r.offset - a.offset) / (r.t - a.t);
	return o * s >= 0 && Math.abs(o) >= 2 * Math.abs(s) && Math.abs(o) - Math.abs(s) >= .8;
}
function H8(e) {
	let t = e[e.length - 1];
	if (t === void 0) return !1;
	let n = e.length - 2;
	for (; n >= 0 && t.t - e[n].t < B8;) n--;
	if (n < 0) return !1;
	let r = e[n];
	return Math.abs(t.offset - r.offset) / (t.t - r.t) >= .05;
}
// node_modules/@tanstack/virtual-core/dist/esm/ios-gesture.js
var U8, W8 = () => {
	if (U8 !== void 0) return U8;
	if (typeof navigator > "u") return U8 = !1;
	if (/iP(hone|od|ad)/.test(navigator.userAgent)) return U8 = !0;
	let e = navigator.maxTouchPoints;
	return U8 = navigator.platform === "MacIntel" && e !== void 0 && e > 0;
}, G8, K8 = () => G8 === void 0 ? G8 = W8() && typeof CSS < "u" && typeof CSS.supports == "function" && CSS.supports("overflow-anchor: auto") : G8, q8 = () => !W8() || K8(), J8, Y8 = () => {
	if (J8 !== void 0) return J8;
	if (typeof navigator > "u") return J8 = !1;
	let e = navigator.userAgent;
	return J8 = /AppleWebKit/.test(e) && !/Chrome|Chromium|Android|jsdom|HappyDOM/.test(e);
}, X8 = {
	capture: !0,
	passive: !0
}, Z8 = class {
	constructor(e) {
		this.host = e, this._touch = null, this.inMotion = () => this._touch !== null && this._touch.phase !== "lateFling", this.dragging = () => this._touch?.phase === "down" && this._touch.moved, this.tail = () => this._touch?.phase === "tail" ? this._touch.moved ? "fling" : "tap" : null, this.onScroll = ({ isScrolling: e, ownReadBack: t, moved: n, external: r }) => (e && this._touch?.phase === "tail" ? this._openTail(this._touch.moved || !t, !1) : this._touch?.phase === "lateFling" && (this.host.now() > this._touch.until ? this._touch = null : r && e && n && this._openTail(!0, !1)), !t && e && n && this._touch?.phase === "down" ? (this._touch.moved = !0, !0) : !1), this.touchStart = () => {
			this.end(), this._touch = {
				phase: "down",
				moved: !1
			};
		}, this.touchEnd = () => {
			let e = this._touch?.phase === "down" && this._touch.moved;
			this.end(), this._openTail(e, e);
		}, this.end = () => {
			let e = this.host.getWindow();
			this._touch?.phase === "tail" && e != null && e.clearTimeout(this._touch.timerId), this._touch = null;
		}, this.listen = (e) => {
			let t = () => this.touchStart(), n = () => this.touchEnd();
			return e.addEventListener("touchstart", t, X8), e.addEventListener("touchend", n, X8), e.addEventListener("touchcancel", n, X8), () => {
				e.removeEventListener("touchstart", t, X8), e.removeEventListener("touchend", n, X8), e.removeEventListener("touchcancel", n, X8), this.end();
			};
		}, this._openTail = (e, t) => {
			let n = this.host.getWindow();
			if (n == null) return;
			this.end();
			let r = {
				phase: "tail",
				moved: e,
				awaitingFling: t,
				timerId: n.setTimeout(() => {
					this.host.tailStillMoving() ? this._openTail(r.moved, r.awaitingFling) : (this._touch = r.awaitingFling ? {
						phase: "lateFling",
						until: this.host.now() + 1e3
					} : null, this.host.onTailClosed());
				}, 150)
			};
			this._touch = r;
		};
	}
	get touch() {
		return this._touch;
	}
}, Q8 = (e) => {
	let { clientWidth: t, clientHeight: n } = e;
	return {
		width: t,
		height: n
	};
}, $8 = (e) => {
	let t = /* @__PURE__ */ new Set();
	return {
		schedule: (n) => {
			let r = e.requestAnimationFrame(() => {
				t.delete(r), n();
			});
			t.add(r);
		},
		cancel: () => {
			t.forEach((t) => e.cancelAnimationFrame(t)), t.clear();
		}
	};
}, ex = (e) => e, tx = (e) => {
	let t = e.overscan * Math.max(e.lanes ?? 1, 1), n = Math.max(e.startIndex - t, 0), r = Math.min(e.endIndex + t, e.count - 1) - n + 1, i = Array(r);
	for (let e = 0; e < r; e++) i[e] = n + e;
	return i;
}, nx = (e, t) => {
	let n = e.scrollElement;
	if (!n) return;
	let r = e.targetWindow;
	if (!r) return;
	let i = (e) => {
		let { width: n, height: r } = e;
		t({
			width: Math.round(n),
			height: Math.round(r)
		});
	};
	if (i(Q8(n)), !r.ResizeObserver) return () => {};
	let a = $8(r), o = new r.ResizeObserver(() => {
		let t = () => {
			i(Q8(n));
		};
		e.options.useAnimationFrameWithResizeObserver ? a.schedule(t) : t();
	});
	return o.observe(n, { box: "content-box" }), () => {
		o.unobserve(n), a.cancel();
	};
}, rx = { passive: !0 }, ix = typeof window > "u" || "onscrollend" in window, ax = (e, t, n) => {
	let r = e.scrollElement;
	if (!r) return;
	let i = e.targetWindow;
	if (!i) return;
	let a = e.options.useScrollendEvent && ix, o = 0, s = a ? null : I8(i, () => t(n(r), !1), e.options.isScrollingResetDelay), c = (e) => () => {
		o = n(r), s?.(), t(o, e);
	}, l = c(!0), u = c(!1);
	return r.addEventListener("scroll", l, rx), a && r.addEventListener("scrollend", u, rx), () => {
		r.removeEventListener("scroll", l), a && r.removeEventListener("scrollend", u), s?.cancel();
	};
}, ox = (e, t) => ax(e, t, (t) => {
	let { horizontal: n, isRtl: r } = e.options;
	return n ? t.scrollLeft * (r && -1 || 1) : t.scrollTop;
}), sx = (e, t, n) => {
	if (n.options.useCachedMeasurements) {
		let t = n.indexFromElement(e), r = n.options.getItemKey(t);
		return n.itemSizeCache.get(r) ?? n.options.estimateSize(t);
	}
	if (t?.borderBoxSize) {
		let e = t.borderBoxSize[0];
		if (e) return Math.round(e[n.options.horizontal ? "inlineSize" : "blockSize"]);
	}
	if (!t) {
		let t = n.indexFromElement(e), r = n.options.getItemKey(t), i = n.itemSizeCache.get(r);
		if (i !== void 0) return i;
	}
	return e[n.options.horizontal ? "offsetWidth" : "offsetHeight"];
}, cx = (e, { adjustments: t = 0, behavior: n }, r) => {
	var i;
	let { scrollElement: a, options: o } = r, s = e + t, c = o.horizontal && o.isRtl && a !== null && "ownerDocument" in a;
	(i = a?.scrollTo) == null || i.call(a, {
		[o.horizontal ? "left" : "top"]: c ? -s : s,
		behavior: n
	});
}, lx = (e, t) => e === "smooth" ? t ? "smoothLanded" : "smooth" : "instant", ux = (e) => e?.phase === "smooth" || e?.phase === "smoothLanded";
function dx(e, t, n, r) {
	if (t === 0) return !1;
	let i = r(0), a = /* @__PURE__ */ new Set(), o = 0;
	for (; o < e;) {
		let e = n(o);
		if (e === i) break;
		a.add(e), o++;
	}
	let s = e - o;
	if (s === 0 || s >= t) return !1;
	for (let e = 0; e < s; e++) if (r(e) !== n(o + e)) return !1;
	for (let e = s; e < t; e++) if (a.has(r(e))) return !1;
	return !0;
}
var fx = class {
	constructor(e) {
		this.unsubs = [], this.scrollElement = null, this.targetWindow = null, this.isScrolling = !1, this.scrollState = null, this.measurementsCache = [], this._singleLaneMeasurements = null, this.itemSizeCache = /* @__PURE__ */ new Map(), this.itemSizeCacheVersion = 0, this.builtMeasurementOptions = null, this.builtItemSizeCacheVersion = -1, this.pendingResizes = [], this.laneAssignments = /* @__PURE__ */ new Map(), this.pendingMin = null, this.prevLanes = void 0, this.lanesChangedFlag = !1, this.lanesSettling = !1, this.initialMeasurementsCacheApplied = !1, this.pendingScrollAnchor = null, this.scrollRect = null, this.scrollOffset = null, this.scrollDirection = null, this._holdOffset = 0, this._wheelTimer = null, this._edgeFlushFrame = null, this._reportedOverscroll = !1, this._trailing = 0, this._drawnListEnd = 1e400, this._iosGesture = new Z8({
			getWindow: () => this.targetWindow,
			now: () => this.now(),
			tailStillMoving: () => {
				let e = this.scrollState;
				if (e?.phase !== "queued" || this.pendingWrite !== null) return !1;
				let t = this._readElementOffset();
				return t === null || this._lastElementOffset === null || Math.abs(t - this._lastElementOffset) < 1 ? !1 : (this._lastElementOffset = t, e.samples = [...e.samples ?? [], {
					t: this.now(),
					offset: t
				}], !0);
			},
			onTailClosed: () => {
				let e = this.scrollState;
				e?.phase === "queued" && H8(e.samples ?? []) && (this.scrollState = null), this._flushHoldIfReady(!0), this._writeAwaitingCommand(), this._retryClampedAdjustment();
			}
		}), this._lastElementOffset = null, this.pendingWrite = null, this._ownWriteAt = null, this._clampedAdjustment = null, this.elementsCache = /* @__PURE__ */ new Map(), this._resizeBatch = null, this._dropQueued = !1, this.now = () => {
			var e;
			return ((e = this.targetWindow?.performance)?.now)?.call(e) ?? Date.now();
		}, this.observer = /* @__PURE__ */ (() => {
			let e = null, t = null, n = !1, r = !1, i = /* @__PURE__ */ new Set(), a = () => {
				if (e) return e;
				let r = this.targetWindow;
				if (!r || !r.ResizeObserver) return null;
				let i = t = $8(r);
				return e = new r.ResizeObserver((e) => {
					let t = () => {
						let t = { sync: !1 };
						this._resizeBatch = t;
						try {
							e.forEach(o);
						} finally {
							this._resizeBatch = null, t.notify && (this.notify(t.sync), this._noteClampMax(), this._flushHoldIfReady(!0), this._retryClampedAdjustment(), this.measureElement(null));
						}
					};
					if (this.options.useAnimationFrameWithResizeObserver) i.schedule(t);
					else {
						n = !0;
						try {
							t();
						} finally {
							n = !1;
						}
					}
				});
			}, o = (e) => {
				let t = e.target, n = this.indexFromElement(t);
				if (t.isConnected) this.isIndexInRange(n) && this.shouldMeasureDuringScroll(n) && this.resizeItem(n, this.options.measureElement(t, e, this));
				else {
					this.observer.unobserve(t);
					for (let [e, n] of this.elementsCache) if (n === t) {
						this.elementsCache.delete(e);
						break;
					}
				}
			};
			return {
				disconnect: () => {
					var n;
					(n = a()) == null || n.disconnect(), t?.cancel(), i.clear(), r = !1, e = null, t = null;
				},
				observe: (o) => {
					let s = a();
					s && (n ? (i.add(o), r || (r = !0, t?.schedule(() => {
						r = !1, i.forEach((t) => {
							t.isConnected && e?.observe(t, { box: "border-box" });
						}), i.clear();
					}))) : s.observe(o, { box: "border-box" }));
				},
				unobserve: (e) => {
					var t;
					i.delete(e), (t = a()) == null || t.unobserve(e);
				}
			};
		})(), this.range = null, this.setOptions = (e) => {
			let t = {
				debug: !1,
				initialOffset: 0,
				overscan: 1,
				paddingStart: 0,
				paddingEnd: 0,
				scrollPaddingStart: 0,
				scrollPaddingEnd: 0,
				horizontal: !1,
				getItemKey: ex,
				rangeExtractor: tx,
				onChange: () => {},
				measureElement: sx,
				initialRect: {
					width: 0,
					height: 0
				},
				scrollMargin: 0,
				gap: 0,
				indexAttribute: "data-index",
				initialMeasurementsCache: [],
				lanes: 1,
				anchorTo: "start",
				followOnAppend: !1,
				scrollEndThreshold: 1,
				isScrollingResetDelay: 150,
				enabled: !0,
				isRtl: !1,
				useScrollendEvent: !1,
				useAnimationFrameWithResizeObserver: !1,
				laneAssignmentMode: "estimate",
				useCachedMeasurements: !1
			};
			for (let n in e) {
				let r = e[n];
				r !== void 0 && (t[n] = r);
			}
			let n = this.options, r = null, i = null, a = !1;
			if (n !== void 0 && n.enabled && t.enabled && t.anchorTo === "end" && this.scrollElement !== null) {
				let e = n.count, o = t.count, s = this.getMeasurements(), c = this._singleLaneMeasurements?.items ?? s, l = (e) => j8(c[e]), u = e > 0 ? l(0) : null, d = e > 0 ? l(e - 1) : null;
				if (o !== e || e > 0 && o > 0 && (t.getItemKey(0) !== u || t.getItemKey(o - 1) !== d)) {
					a = !0;
					let c = e > 0 ? this.getVirtualItemForOffset(this.getScrollOffset()) ?? s[0] : null;
					c && (r = [c.key, this.getScrollOffset() - c.start]);
					let u = t.followOnAppend === !0 ? "auto" : t.followOnAppend || null;
					u && o > 0 && this.isAtEnd(n.scrollEndThreshold) && (e === 0 || t.getItemKey(o - 1) !== d) && (o > e || dx(e, o, l, t.getItemKey)) && (i = u);
				}
			}
			this.options = t, a && (this.pendingMin = 0, this.itemSizeCacheVersion++);
			let o = null;
			if (r && this.scrollOffset !== null && !this._awaitingCommandReadBack()) {
				let [e, t] = r, n = this.getMeasurements(), { count: a, getItemKey: s } = this.options, c = 0;
				for (; c < a && s(c) !== e;) c++;
				if (c < a) {
					let e = n[c];
					if (e) {
						let n = Math.max(0, e.start + t);
						!i && n !== this.scrollOffset && (o = n - this.scrollOffset, this.scrollOffset = n);
					}
				}
			}
			i ? this.pendingScrollAnchor = {
				kind: "follow",
				behavior: i
			} : o !== null && (this._canWriteScroll() ? this.pendingScrollAnchor = {
				kind: "anchor",
				delta: o
			} : (this._holdOffset += o, this._followAnchor(o)));
		}, this.notify = (e) => {
			var t, n;
			(n = (t = this.options).onChange) == null || n.call(t, this, e);
		}, this.maybeNotify = N8(() => (this.calculateRange(), [
			this.isScrolling,
			this.range ? this.range.startIndex : null,
			this.range ? this.range.endIndex : null
		]), (e) => {
			this.notify(e);
		}, {
			key: !1,
			debug: () => this.options.debug,
			initialDeps: [
				this.isScrolling,
				this.range ? this.range.startIndex : null,
				this.range ? this.range.endIndex : null
			]
		}), this.cleanup = () => {
			var e;
			this.unsubs.filter(Boolean).forEach((e) => e()), this.unsubs = [], this.observer.disconnect(), this.rafId != null && this.targetWindow && (this.targetWindow.cancelAnimationFrame(this.rafId), this.rafId = null), this.scrollState = null, (e = this._momentumStop) == null || e.restore(), this._momentumStop = null, this.isScrolling = !1, this.scrollDirection = null, this._holdOffset = 0, this.targetWindow && (this._wheelTimer !== null && this.targetWindow.clearTimeout(this._wheelTimer), this._edgeFlushFrame !== null && this.targetWindow.cancelAnimationFrame(this._edgeFlushFrame)), this._wheelTimer = null, this._edgeFlushFrame = null, this._reportedOverscroll = !1, this._trailing = 0, this._clampedAdjustment = null, this.pendingWrite = null, this._ownWriteAt = null, this.scrollElement = null, this.targetWindow = null;
		}, this._didMount = () => () => {
			this.cleanup();
		}, this._willUpdate = () => {
			let e = this.options.enabled ? this.options.getScrollElement() : null;
			if (this.scrollElement !== e) {
				if (this.cleanup(), !e) {
					this.maybeNotify();
					return;
				}
				this.scrollElement = e, this.targetWindow = this.scrollElement && "ownerDocument" in this.scrollElement ? this.scrollElement.ownerDocument.defaultView : this.scrollElement?.window ?? null, this.elementsCache.forEach((e) => {
					this.observer.observe(e);
				});
				let t = !1;
				if (this.unsubs.push(this.options.observeElementRect(this, (e) => {
					this.scrollRect = e, this.maybeNotify(), t && this.measureElement(null);
				})), t = !0, this.unsubs.push(this.options.observeElementOffset(this, (e, t) => {
					let n = t ? this._elementMaxScrollOffset() : null;
					this._readTrailing(n);
					let r = this._reportedOverscroll;
					this._reportedOverscroll = e < 0 || n !== null && e > n + 1;
					let i = e;
					this._lastElementOffset = i, e = this._toLayoutOffset(e);
					let a = this._classifyScrollEvent(e, t, n);
					if (a === "spurious") return;
					a === "readBack" ? e = this.pendingWrite.target : a === "clampedReadBack" && this.scrollState?.index != null && e < this.getMaxScrollOffset() - 1.5 ? this.scrollState.lastTargetOffset = e : z8({
						kind: a,
						offset: e,
						command: this.scrollState,
						target: () => this.getScrollStateTarget(this.scrollState)
					}) && (this.scrollState = null), this.pendingWrite = null, a === "readBack" || a === "clampedReadBack" || a === "clampedEcho" ? this._ownWriteAt = e : a !== "restEcho" && (this._ownWriteAt = null), this._clampedAdjustment !== null && Math.abs(e - this._clampedAdjustment.maxAtWrite) >= 1.5 && (this._clampedAdjustment = null);
					let o = this.getScrollOffset(), s = this.scrollDirection;
					this.scrollDirection = t ? o === e ? this.scrollDirection : o < e ? "forward" : "backward" : null, this.scrollOffset = e, this.isScrolling = t;
					let c = this.scrollState;
					if (c?.phase === "queued" && a === "external" && t) {
						if (r || this._reportedOverscroll) c.samples = [];
						else {
							let e = this.now();
							c.samples = [...(c.samples ?? []).filter((t) => e - t.t <= 200), {
								t: e,
								offset: i
							}], (s !== null && this.scrollDirection !== s || V8(c.samples)) && (this.scrollState = null);
						}
					}
					this._iosGesture.onScroll({
						isScrolling: t,
						ownReadBack: a === "readBack",
						moved: e !== o,
						external: a === "external" && this.scrollState?.phase !== "smooth" && this.scrollState?.phase !== "smoothFinishing"
					}) && this.scrollState?.phase === "queued" && (this.scrollState = null), this._flushHoldIfReady(!0), this._flushHoldAtTop(), this.scrollState && this.scheduleScrollReconcile(), this.maybeNotify();
				})), "addEventListener" in this.scrollElement) {
					let e = this.scrollElement;
					if (this.unsubs.push(this._iosGesture.listen(e)), Y8()) {
						let t = () => {
							let e = this.targetWindow;
							e !== null && (this._wheelTimer !== null && e.clearTimeout(this._wheelTimer), this._wheelTimer = e.setTimeout(() => {
								this._wheelTimer = null, this._flushHoldIfReady(!0), this._retryClampedAdjustment();
							}, 150), this._flushHoldAtTop());
						};
						e.addEventListener("wheel", t, rx), this.unsubs.push(() => e.removeEventListener("wheel", t));
					}
				}
				this._scrollToOffset(this.getScrollOffset()), this._readTrailing(this._elementMaxScrollOffset()), this.maybeNotify();
			}
			this._noteClampMax();
			let t = this.pendingScrollAnchor;
			this.pendingScrollAnchor = null, t && this.scrollElement && this.options.enabled && (t.kind === "anchor" ? this._canWriteScroll() ? ux(this.scrollState) && !this._landedBeforeAnchor(this.scrollState, t.delta) || (this._followAnchor(t.delta), this._scrollToOffset(this.getScrollOffset())) : (this._holdOffset += t.delta, this._followAnchor(t.delta), this.notify(!1)) : this.scrollToEnd({ behavior: t.behavior })), this._flushHoldIfReady(!1), this._retryClampedAdjustment();
		}, this._classifyScrollEvent = (e, t, n) => L8({
			offset: e,
			isScrolling: t,
			elementMax: n,
			holdOffset: this._holdOffset,
			scrollOffset: this.scrollOffset,
			pendingWrite: this.pendingWrite,
			clampedMaxAtWrite: this._clampedAdjustment?.maxAtWrite ?? null,
			ownWriteAt: this._ownWriteAt
		}), this._retryClampedAdjustment = () => {
			if (this._clampedAdjustment === null || !this.scrollElement || !this.options.enabled || !this._canWriteScroll()) return;
			let { target: e, maxAtWrite: t } = this._clampedAdjustment, n = this.getMaxScrollOffset();
			n > t + .5 && (this._clampedAdjustment = e > n + .5 ? {
				target: e,
				maxAtWrite: n
			} : null, this._scrollToOffset(e));
		}, this._writeAwaitingCommand = () => {
			let e = this.scrollState;
			if (e === null || e.phase !== "queued") return;
			let { behavior: t } = e;
			this.getMeasurements();
			let n = this.getScrollStateTarget(e);
			e.lastTargetOffset = n, this._clampedAdjustment = null, e.phase = lx(t, e.index != null && F8(n, this.getScrollOffset())), this._scrollToOffset(n, { behavior: t }), this.scheduleScrollReconcile();
		}, this._readElementOffset = () => {
			let e = this.scrollElement;
			if (e == null) return null;
			let { horizontal: t, isRtl: n } = this.options;
			return typeof e.scrollTop == "number" ? t ? e.scrollLeft * (n && -1 || 1) : e.scrollTop : typeof e.scrollY == "number" ? t ? e.scrollX : e.scrollY : null;
		}, this._canWriteScroll = () => !(W8() && this._iosGesture.inMotion()) && !this._reportedOverscroll && this._wheelTimer === null, this._holdAtTop = () => {
			if (this._holdOffset === 0) return !1;
			let e = this._readElementOffset();
			return e !== null && Math.min(e, e + this._holdOffset) < this.options.scrollMargin + 1;
		}, this._flushHoldAtTop = () => {
			let e = this.targetWindow;
			e !== null && this._wheelTimer !== null && this._edgeFlushFrame === null && this._holdAtTop() && (this._edgeFlushFrame = e.requestAnimationFrame(() => {
				this._edgeFlushFrame = e.requestAnimationFrame(() => {
					this._edgeFlushFrame = null, this._wheelTimer !== null && this._holdAtTop() && (e.clearTimeout(this._wheelTimer), this._wheelTimer = null, this._flushHoldIfReady(!0), this._retryClampedAdjustment());
				});
			}));
		}, this._flushHoldIfReady = (e) => {
			if (this._holdOffset === 0 || !this.scrollElement || !this.options.enabled || !this._canWriteScroll() || this.scrollState?.phase === "smooth") return;
			this._holdOffset = 0, this.scrollOffset !== null && this.scrollOffset < 0 && (this.scrollOffset = 0), this.notify(e);
			let t = this.getCommandWrittenOffset() ?? this.getScrollOffset();
			this._clampedAdjustment = this._clampedBy(t), this._scrollToOffset(t);
		}, this.rafId = null, this.getSize = () => this.options.enabled ? (this.scrollRect = this.scrollRect ?? this.options.initialRect, this.scrollRect[this.options.horizontal ? "width" : "height"]) : (this.scrollRect = null, 0), this.getScrollOffset = () => this.options.enabled ? (this.scrollOffset = this.scrollOffset ?? (typeof this.options.initialOffset == "function" ? this.options.initialOffset(this) : this.options.initialOffset), this.scrollOffset) : (this.scrollOffset = null, 0), this.getMeasurementOptions = N8(() => [
			this.options.count,
			this.options.paddingStart,
			this.options.scrollMargin,
			this.options.getItemKey,
			this.options.enabled,
			this.options.lanes,
			this.options.laneAssignmentMode,
			this.options.gap
		], (e, t, n, r, i, a, o, s) => (this.prevLanes !== void 0 && this.prevLanes !== a && (this.lanesChangedFlag = !0), this.prevLanes = a, this.pendingMin = null, {
			count: e,
			paddingStart: t,
			scrollMargin: n,
			getItemKey: r,
			enabled: i,
			lanes: a,
			laneAssignmentMode: o,
			gap: s
		}), { key: !1 }), this.isIndexInRange = (e) => e >= 0 && e < this.options.count, this.getMeasurements = N8(() => [this.getMeasurementOptions(), this.itemSizeCacheVersion], (e, t) => {
			let { count: n, paddingStart: r, scrollMargin: i, getItemKey: a, enabled: o, lanes: s, laneAssignmentMode: c, gap: l } = e;
			this.builtMeasurementOptions = e, this.builtItemSizeCacheVersion = t, this.pendingResizes = [];
			let u = this.itemSizeCache;
			if (!o) return this.measurementsCache = [], this._singleLaneMeasurements = null, this.itemSizeCache.clear(), this.laneAssignments.clear(), this.initialMeasurementsCacheApplied = !1, [];
			if (this.laneAssignments.size > n) for (let e of this.laneAssignments.keys()) e >= n && this.laneAssignments.delete(e);
			this.lanesChangedFlag && (this.lanesChangedFlag = !1, this.lanesSettling = !0, this.measurementsCache = [], this._singleLaneMeasurements = null, this.itemSizeCache.clear(), this.laneAssignments.clear(), this.pendingMin = null), !this.initialMeasurementsCacheApplied && this.measurementsCache.length === 0 && !this.lanesSettling && (this.initialMeasurementsCacheApplied = !0, this.measurementsCache = this.options.initialMeasurementsCache, this.measurementsCache.forEach((e) => {
				this.itemSizeCache.set(e.key, e.size);
			}));
			let d = this.lanesSettling ? 0 : this.pendingMin ?? 0;
			if (this.pendingMin = null, this.lanesSettling && this.measurementsCache.length === n && (this.lanesSettling = !1), s === 1) {
				let e = n * 2, t = this._singleLaneMeasurements?.flat;
				if (!t || t.length < e) {
					let n = new Float64Array(e);
					t && d > 0 && n.set(t.subarray(0, d * 2)), t = n;
				}
				let o = d === 0 ? Array(n) : this._singleLaneMeasurements.items.slice(), s;
				if (d === 0) s = r + i;
				else {
					let e = d - 1;
					s = t[e * 2] + t[e * 2 + 1] + l;
				}
				for (let e = d; e < n; e++) {
					let n = a(e);
					o[e] = n;
					let r = u.get(n), i = typeof r == "number" ? r : this.options.estimateSize(e);
					t[e * 2] = s, t[e * 2 + 1] = i, s += i + l;
				}
				this._singleLaneMeasurements = {
					flat: t,
					items: o
				};
				let c = M8(o, t);
				return this.measurementsCache = c, c;
			}
			let f = this.measurementsCache.slice(0, d), p = Array(s).fill(void 0), m = new Float64Array(s), h = 0;
			for (let e = 0; e < d; e++) {
				let t = f[e];
				t && (p[t.lane] === void 0 && h++, p[t.lane] = e, m[t.lane] = t.end);
			}
			for (let e = d; e < n; e++) {
				let t = a(e), n = this.laneAssignments.get(e), o, d, g = c === "estimate" || u.has(t);
				if (n !== void 0 && this.options.lanes > 1) {
					o = n;
					let e = p[o], t = e === void 0 ? void 0 : f[e];
					d = t ? t.end + l : r + i;
				} else if (h === s) {
					let t = 0, n = m[0], r = p[0];
					for (let e = 1; e < s; e++) {
						let i = m[e];
						(i < n || i === n && p[e] < r) && (t = e, n = i, r = p[e]);
					}
					o = t, d = n + l, g && this.laneAssignments.set(e, o);
				} else o = e % this.options.lanes, d = r + i, g && this.laneAssignments.set(e, o);
				let _ = u.get(t), v = typeof _ == "number" ? _ : this.options.estimateSize(e), y = d + v;
				f[e] = {
					index: e,
					start: d,
					size: v,
					end: y,
					key: t,
					lane: o
				}, p[o] === void 0 && h++, p[o] = e, m[o] = y;
			}
			return this.measurementsCache = f, f;
		}, {
			key: !1,
			debug: () => this.options.debug
		}), this.calculateRange = N8(() => [
			this.getMeasurements(),
			this.getSize(),
			this.getScrollOffset(),
			this.options.lanes,
			this._getLayoutTotalSize() + this.options.scrollMargin,
			this._trailing
		], (e, t, n, r, i, a) => {
			if (e.length === 0 || t === 0) return this.range = null, null;
			let o = Math.max(i + a - t, 0);
			return this.range = hx(e, t, Math.min(n, o), r, r === 1 && this._singleLaneMeasurements !== null ? this._singleLaneMeasurements.flat : null), this.range;
		}, {
			key: !1,
			debug: () => this.options.debug
		}), this.getVirtualIndexes = N8(() => {
			let e = null, t = null, n = this.calculateRange();
			return n && (e = n.startIndex, t = n.endIndex), this.maybeNotify.updateDeps([
				this.isScrolling,
				e,
				t
			]), [
				this.options.rangeExtractor,
				this.options.overscan,
				this.options.count,
				e,
				t,
				this.options.lanes
			];
		}, (e, t, n, r, i, a) => r === null || i === null ? [] : e({
			startIndex: r,
			endIndex: i,
			overscan: t,
			count: n,
			lanes: a
		}), {
			key: !1,
			debug: () => this.options.debug
		}), this.indexFromElement = (e) => {
			let t = this.options.indexAttribute, n = e.getAttribute(t);
			return n ? parseInt(n, 10) : (console.warn(`Missing attribute name '${t}={index}' on measured element.`), -1);
		}, this.shouldMeasureDuringScroll = (e) => {
			if (!ux(this.scrollState)) return !0;
			let t = this.scrollState.index ?? this.getVirtualItemForOffset(this.scrollState.lastTargetOffset)?.index;
			if (t !== void 0 && this.range) {
				let n = Math.max(this.options.overscan, Math.ceil((this.range.endIndex - this.range.startIndex) / 2)), r = Math.max(0, t - n), i = Math.min(this.options.count - 1, t + n);
				return e >= r && e <= i;
			}
			return !0;
		}, this.dropDisconnected = () => {
			this.elementsCache.forEach((e, t) => {
				e.isConnected || (this.observer.unobserve(e), this.elementsCache.delete(t));
			});
		}, this.measureElement = (e) => {
			if (!e) {
				this.dropDisconnected(), this._dropQueued || (this._dropQueued = !0, queueMicrotask(() => {
					this._dropQueued = !1, this.dropDisconnected();
				}));
				return;
			}
			let t = this.indexFromElement(e);
			if (!this.isIndexInRange(t)) return;
			let n = this.options.getItemKey(t), r = this.elementsCache.get(n);
			r !== e && (r && this.observer.unobserve(r), this.observer.observe(e), this.elementsCache.set(n, e)), e.isConnected && (!this.isScrolling || this.scrollState) && this.shouldMeasureDuringScroll(t) && this.resizeItem(t, this.options.measureElement(e, void 0, this));
		}, this.canShiftFromPendingResizes = () => this.options.lanes === 1 && this._singleLaneMeasurements !== null && this.shouldAdjustScrollPositionOnItemSizeChange === void 0 && !this.lanesChangedFlag && !this.lanesSettling && this.getMeasurementOptions() === this.builtMeasurementOptions && this.itemSizeCacheVersion === this.builtItemSizeCacheVersion + this.pendingResizes.length, this.resizeItem = (e, t) => {
			var n;
			if (!this.isIndexInRange(e)) return;
			this.getMeasurementOptions() !== this.builtMeasurementOptions && this.getMeasurements();
			let r = 0;
			if (this._resizeBatch?.sync) {
				if (this.canShiftFromPendingResizes()) for (let t of this.pendingResizes) t.index < e && (r += t.delta);
				else this.getMeasurements();
			}
			let i, a, o, s = this._singleLaneMeasurements?.flat;
			if (this.options.lanes === 1 && s != null) o = this.options.getItemKey(e), a = s[e * 2] + r, i = s[e * 2 + 1];
			else {
				let t = this.measurementsCache[e];
				if (!t) return;
				o = t.key, a = t.start, i = t.size;
			}
			let c = this.itemSizeCache.get(o) ?? i, l = t - c;
			if (l !== 0) {
				let r = this.options.anchorTo === "end" && !ux(this.scrollState) && this.getVirtualDistanceFromEnd() <= this.options.scrollEndThreshold, s = r ? this._getLayoutTotalSize() : 0, u = this.getScrollOffset(), d = this.itemSizeCache.has(o) ? a + c <= u && this.scrollDirection !== "backward" : a < u, f = !ux(this.scrollState) && (this.shouldAdjustScrollPositionOnItemSizeChange === void 0 ? d : this.shouldAdjustScrollPositionOnItemSizeChange(this.measurementsCache[e] ?? {
					index: e,
					key: o,
					start: a,
					size: i,
					end: a + i,
					lane: 0
				}, l, this));
				(this.pendingMin === null || e < this.pendingMin) && (this.pendingMin = e), this.itemSizeCache.set(o, t), this.itemSizeCacheVersion++, this.pendingResizes.push({
					index: e,
					delta: l
				});
				let p = !1;
				if (this._awaitingCommandReadBack() || (r ? p = this.applyScrollAdjustment(this._getLayoutTotalSize() - s) : f && (p = this.applyScrollAdjustment(l))), this._resizeBatch) {
					this._resizeBatch.notify = !0, (n = this._resizeBatch).sync || (n.sync = p);
					return;
				}
				this.notify(p), this._noteClampMax(), this._flushHoldIfReady(!0), this._retryClampedAdjustment();
			} else if (this.options.lanes > 1 && !this.options.useCachedMeasurements && !this.laneAssignments.has(e)) {
				let t = this.getMeasurements()[e];
				t && this.laneAssignments.set(e, t.lane);
			}
		}, this.getVirtualItems = N8(() => [
			this.getVirtualIndexes(),
			this.getMeasurements(),
			this._holdOffset
		], (e, t, n) => {
			let r = [];
			for (let i = 0, a = e.length; i < a; i++) {
				let a = t[e[i]];
				r.push(n === 0 ? a : {
					...a,
					start: a.start - n,
					end: a.end - n
				});
			}
			return r;
		}, {
			key: !1,
			debug: () => this.options.debug
		}), this.getVirtualItemForOffset = (e) => {
			let t = this.getMeasurements();
			if (t.length === 0) return;
			let n = this._singleLaneMeasurements?.flat, r = this.options.lanes === 1 && n != null;
			return P8(t[px(0, t.length - 1, r ? (e) => n[e * 2] : (e) => P8(t[e]).start, e)]);
		}, this._noteClampMax = () => {
			if (!this._awaitingCommandReadBack()) return;
			let e = this._elementMaxScrollOffset();
			if (e === null) return;
			let t = this.pendingWrite, n = Math.max(e, 0) + this._holdOffset;
			if (n >= t.target) return;
			let r = t.lowMaxes ??= [];
			r[r.length - 1] !== n && r.push(n);
		}, this.getMaxScrollOffset = () => (this._elementMaxScrollOffset() ?? 0) + this._holdOffset, this._toLayoutOffset = (e) => {
			let t = e + this._holdOffset;
			return this.pendingScrollAnchor?.kind === "anchor" && (t += this.pendingScrollAnchor.delta), t;
		}, this._readTrailing = (e) => {
			if (e === null) return;
			let t = e + this.getSize() - this._drawnListEnd;
			this._trailing = t > 0 ? t : 0;
		}, this._elementMaxScrollOffset = () => {
			let e = this.scrollElement;
			if (e === null) return null;
			if ("scrollHeight" in e) return this.options.horizontal ? e.scrollWidth - e.clientWidth : e.scrollHeight - e.clientHeight;
			if ("document" in e) {
				let t = e.document.documentElement;
				return this.options.horizontal ? t.scrollWidth - e.innerWidth : t.scrollHeight - e.innerHeight;
			}
			return null;
		}, this._momentumStop = null, this._stopMomentum = (e) => {
			let t = this.scrollElement, n = this.targetWindow;
			if (t === null || n === null) return;
			let r = "document" in t ? t.document.scrollingElement : t;
			if (!r?.style) return;
			if (this._momentumStop) {
				this._momentumStop.done = e;
				return;
			}
			let { style: i } = r, a = this.options.horizontal ? "overflow-x" : "overflow-y", o = i.getPropertyValue(a), s = i.getPropertyPriority(a), c = () => this.options.horizontal ? r.clientHeight : r.clientWidth, l = c();
			if (i.setProperty(a, "hidden", "important"), c() !== l) {
				i.setProperty(a, o, s);
				return;
			}
			let u = {
				restore: () => i.getPropertyValue(a) !== "hidden" || i.getPropertyPriority(a) !== "important" ? !1 : (i.setProperty(a, o, s), !0),
				done: e
			};
			this._momentumStop = u, n.requestAnimationFrame(() => n.requestAnimationFrame(() => {
				this._momentumStop === u && (this._momentumStop = null, u.restore() && u.done());
			}));
		}, this._clampedBy = (e) => {
			let t = this._elementMaxScrollOffset();
			if (t === null) return null;
			let n = t + this._holdOffset;
			return e > n + .5 ? {
				target: e,
				maxAtWrite: n
			} : null;
		}, this.getVirtualDistanceFromEnd = () => Math.max(this._getLayoutTotalSize() + this.options.scrollMargin - this.getSize() - this.getScrollOffset(), 0), this.getDistanceFromEnd = () => Math.max(this.getMaxScrollOffset() - this.getScrollOffset(), 0), this.isAtEnd = (e = this.options.scrollEndThreshold) => this.getDistanceFromEnd() <= e, this.getOffsetForAlignment = (e, t, n = 0) => {
			if (!this.scrollElement) return 0;
			let r = this.getSize(), i = this.getScrollOffset();
			t === "auto" && (t = e >= i + r ? "end" : "start"), t === "center" ? e += (n - r) / 2 : t === "end" && (e -= r);
			let a = this.getMaxScrollOffset();
			return Math.max(Math.min(a, e), 0);
		}, this.getOffsetForIndex = (e, t = "auto") => {
			e = Math.max(0, Math.min(e, this.options.count - 1));
			let n = this.getSize(), r = this.getScrollOffset(), i = this.getMeasurements()[e];
			if (!i) return;
			if (t === "auto") {
				if (i.end >= r + n - this.options.scrollPaddingEnd) t = "end";
				else if (i.start <= r + this.options.scrollPaddingStart) t = "start";
				else return [r, t];
			}
			if (t === "end" && e === this.options.count - 1) {
				let e = this.getMaxScrollOffset(), n = e - this.options.paddingEnd + this.options.scrollPaddingEnd;
				return [Math.max(Math.min(n, e), 0), t];
			}
			let a = t === "end" ? i.end + this.options.scrollPaddingEnd : i.start - this.options.scrollPaddingStart;
			return [this.getOffsetForAlignment(a, t, i.size), t];
		}, this.scrollToOffset = (e, { align: t = "start", behavior: n = "auto" } = {}) => {
			this._startScroll({
				index: null,
				align: t
			}, this.getOffsetForAlignment(e, t), n, "absolute");
		}, this.scrollToIndex = (e, { align: t = "auto", behavior: n = "auto" } = {}) => {
			e = Math.max(0, Math.min(e, this.options.count - 1));
			let r = this.getOffsetForIndex(e, t);
			if (!r) return;
			let [i, a] = r;
			this._startScroll({
				index: e,
				align: a
			}, i, n, "absolute");
		}, this.scrollBy = (e, { behavior: t = "auto" } = {}) => {
			let n = this.getOffsetForAlignment((this.getCommandWrittenOffset() ?? this.getScrollOffset()) + e, "start");
			this._startScroll({
				index: null,
				align: "start"
			}, n, t, "relative");
		}, this.scrollToEnd = ({ behavior: e = "auto" } = {}) => {
			this.options.count > 0 ? this._startScroll({
				index: this.options.count - 1,
				align: "end",
				toEnd: !0
			}, Math.max(this.getMaxScrollOffset(), 0), e, "absolute") : this.scrollToOffset(Math.max(this.getTotalSize() - this.getSize(), 0), { behavior: e });
		}, this.cancelScroll = () => {
			this.rafId != null && this.targetWindow && (this.targetWindow.cancelAnimationFrame(this.rafId), this.rafId = null), this.scrollState = null;
		}, this.getTotalSize = () => {
			let e = Math.max(this._getLayoutTotalSize() - this._holdOffset, 0);
			return this._drawnListEnd = e + this.options.scrollMargin, e;
		}, this._getLayoutTotalSize = () => {
			let e = this.getMeasurements(), t;
			if (e.length === 0) t = this.options.scrollMargin + this.options.paddingStart;
			else if (this.options.lanes === 1) {
				let n = e.length - 1, r = this._singleLaneMeasurements?.flat;
				t = r == null ? e[n]?.end ?? 0 : r[n * 2] + r[n * 2 + 1];
			} else {
				let n = Array(this.options.lanes).fill(null), r = e.length - 1;
				for (; r >= 0 && n.some((e) => e === null);) {
					let t = e[r];
					n[t.lane] === null && (n[t.lane] = t.end), r--;
				}
				t = Math.max(...n.filter((e) => e !== null));
			}
			return Math.max(t - this.options.scrollMargin + this.options.paddingEnd, 0);
		}, this.takeSnapshot = () => {
			let e = [];
			if (this.itemSizeCache.size === 0) return e;
			let t = this.getMeasurements();
			for (let n of t) n && this.itemSizeCache.has(n.key) && e.push({
				index: n.index,
				key: n.key,
				start: n.start,
				size: n.size,
				end: n.end,
				lane: n.lane
			});
			return e;
		}, this._scrollToOffset = (e, { adjustments: t, behavior: n } = {}) => {
			let r = {
				target: e + (t ?? 0),
				smooth: n === "smooth"
			};
			return this.pendingWrite = r, this.options.scrollToFn(e - this._holdOffset, {
				behavior: n,
				adjustments: t
			}, this), r;
		}, this.getCommandWrittenOffset = () => this.scrollState !== null && this.pendingWrite !== null && !this.pendingWrite.smooth ? this.pendingWrite.target : null, this._awaitingCommandReadBack = () => {
			let e = this.getCommandWrittenOffset();
			return !(W8() && this._iosGesture.dragging()) && e !== null && !F8(e, this.getScrollOffset());
		}, this._followOffsetTarget = (e) => {
			this.scrollState !== null && this.scrollState.index == null && (this.scrollState.lastTargetOffset += e);
		}, this._landedBeforeAnchor = (e, t) => e.phase !== "queued" && (e.stableFrames > 0 || F8(this.getScrollOffset() - t, e.lastTargetOffset)), this._followAnchor = (e) => {
			this._followOffsetTarget(e);
			let t = this.scrollState;
			t?.index != null && !t.toEnd && this._landedBeforeAnchor(t, e) && (this.scrollState = null);
		}, this.measure = () => {
			this.pendingMin = null, this.itemSizeCache.clear(), this.laneAssignments.clear(), this.itemSizeCacheVersion++, this.notify(!1);
		}, this.setOptions(e);
	}
	get scrollAdjustments() {
		return 0;
	}
	applyScrollAdjustment(e, t) {
		if (e === 0) return !1;
		if (this._followOffsetTarget(e), this._canWriteScroll()) {
			let n = this.getScrollOffset();
			this._clampedAdjustment = this._clampedBy(n + e);
			let r = this._scrollToOffset(n, {
				adjustments: e,
				behavior: t
			});
			return this.scrollOffset !== null && (this.pendingWrite === r && (this.scrollOffset += e), this.scrollOffset < 0 && (this.scrollOffset = 0)), !0;
		}
		return this._holdOffset += e, this.scrollOffset !== null && (this.scrollOffset += e), !0;
	}
	scheduleScrollReconcile() {
		this.targetWindow ? this.rafId ??= this.targetWindow.requestAnimationFrame(() => {
			this.rafId = null, this.reconcileScroll();
		}) : this.scrollState = null;
	}
	getScrollStateTarget(e) {
		let t = e.toEnd ? [Math.max(this.getMaxScrollOffset(), 0)] : e.index == null ? void 0 : this.getOffsetForIndex(e.index, e.align);
		return t ? t[0] : e.lastTargetOffset;
	}
	reconcileScroll() {
		if (!this.scrollState || !this.scrollElement) return;
		if (this.now() - this.scrollState.startedAt > 5e3) {
			this.scrollState = null;
			return;
		}
		if (this.scrollState.phase === "queued") {
			this.scheduleScrollReconcile();
			return;
		}
		this.getMeasurements();
		let e = this.getScrollStateTarget(this.scrollState), t = this.scrollState.index == null ? 1 : this.options.useAnimationFrameWithResizeObserver ? 3 : 2, n = e !== this.scrollState.lastTargetOffset;
		if (!n && F8(e, this.getScrollOffset())) {
			if (this.scrollState.phase === "smooth" ? this.scrollState.phase = "smoothLanded" : this.scrollState.phase === "smoothFinishing" && (this.scrollState.phase = "instant"), this.scrollState.stableFrames++, this.scrollState.stableFrames >= t) {
				this.getScrollOffset() !== e && this._scrollToOffset(e, { behavior: "auto" }), this.scrollState = null;
				return;
			}
		} else if (this.scrollState.stableFrames = 0, n) {
			let t = this.getSize() || 600, n = Math.abs(e - this.getScrollOffset()), r = ux(this.scrollState) && n > t;
			this.scrollState.lastTargetOffset = e, r ? this.scrollState.phase = "smooth" : this.scrollState.phase === "smooth" ? this.scrollState.phase = "smoothFinishing" : this.scrollState.phase === "smoothLanded" && (this.scrollState.phase = "instant"), this._scrollToOffset(e, { behavior: r ? "smooth" : "auto" });
		}
		this.scheduleScrollReconcile();
	}
	_startScroll(e, t, n, r) {
		this._wheelTimer !== null && this.targetWindow && (this.targetWindow.clearTimeout(this._wheelTimer), this._wheelTimer = null, this.scrollState = null, this._flushHoldIfReady(!0)), this.pendingScrollAnchor = null, this._clampedAdjustment = null;
		let i = this._iosGesture.tail();
		if (r === "absolute" && i !== null) {
			if (i === "fling" && q8()) {
				this._stopMomentum(() => {
					this.scrollState?.phase !== "queued" || this._iosGesture.tail() !== "fling" || this._reportedOverscroll || (this._iosGesture.end(), this._flushHoldIfReady(!0), this._writeAwaitingCommand());
				}), this.scrollState = {
					...e,
					startedAt: this.now(),
					lastTargetOffset: t,
					stableFrames: 0,
					phase: "queued",
					behavior: n,
					samples: []
				}, this.scheduleScrollReconcile();
				return;
			}
			this._iosGesture.end();
		}
		t < this._holdOffset && this._canWriteScroll() && (this.scrollState = null, this._flushHoldIfReady(!0), this._clampedAdjustment = null, t = Math.min(t, Math.max(this.getMaxScrollOffset(), 0))), this.scrollState = {
			...e,
			startedAt: this.now(),
			lastTargetOffset: t,
			stableFrames: 0,
			behavior: n,
			phase: lx(n, e.index != null && F8(t, this.getScrollOffset()))
		}, this._scrollToOffset(t, { behavior: n }), this.scheduleScrollReconcile();
	}
}, px = (e, t, n, r) => {
	for (; e <= t;) {
		let i = (e + t) / 2 | 0, a = n(i);
		if (a < r) e = i + 1;
		else if (a > r) t = i - 1;
		else return i;
	}
	return e > 0 ? e - 1 : 0;
};
function mx(e, t, n) {
	let r = 0;
	for (; r <= t;) {
		let i = (r + t) / 2 | 0, a = e[i * 2];
		if (a < n) r = i + 1;
		else if (a > n) t = i - 1;
		else return i;
	}
	return r > 0 ? r - 1 : 0;
}
function hx(e, t, n, r, i) {
	let a = e.length - 1;
	if (e.length <= r) return {
		startIndex: 0,
		endIndex: a
	};
	if (r === 1 && i !== null) {
		let e = mx(i, a, n), r = e, o = n + t;
		for (; r < a && i[r * 2] + i[r * 2 + 1] < o;) r++;
		return {
			startIndex: e,
			endIndex: r
		};
	}
	let o = px(0, a, (t) => e[t].start, n), s = o;
	if (r === 1) for (; s < a && e[s].end < n + t;) s++;
	else if (r > 1) {
		let i = Array(r).fill(0);
		for (; s < a && i.some((e) => e < n + t);) {
			let t = e[s];
			i[t.lane] = t.end, s++;
		}
		let c = Array(r).fill(n + t);
		for (; o >= 0 && c.some((e) => e >= n);) {
			let t = e[o];
			c[t.lane] = t.start, o--;
		}
		o = Math.max(0, o - o % r), s = Math.min(a, s + (r - 1 - s % r));
	}
	return {
		startIndex: o,
		endIndex: s
	};
}
// node_modules/@tanstack/react-virtual/dist/esm/index.js
var gx = typeof document < "u" ? c.useLayoutEffect : c.useEffect;
function _x({ useFlushSync: e = !0, directDomUpdates: t = !1, directDomUpdatesMode: n = "transform", ...r }) {
	let [, i] = c.useReducer((e) => e + 1, 0), a = c.useRef(i).current, o = c.useRef({
		enabled: t,
		mode: n,
		container: null,
		lastSize: null,
		lastPositions: /* @__PURE__ */ new WeakMap(),
		prevRange: null
	});
	o.current.enabled = t, o.current.mode = n;
	let s = c.useRef(!1), l = (e) => {
		let t = o.current;
		if (!t.enabled || !t.container) return;
		let n = e.getTotalSize();
		if (n !== t.lastSize) {
			t.lastSize = n;
			let r = e.options.horizontal ? "width" : "height";
			t.container.style[r] = `${n}px`;
		}
	}, u = (e, t, n) => {
		let r = o.current, i = !!e.options.horizontal, a = t.start - e.options.scrollMargin;
		r.lastPositions.get(n) !== a && (r.lastPositions.set(n, a), r.mode === "transform" ? n.style.transform = i ? `translate3d(${a}px, 0, 0)` : `translate3d(0, ${a}px, 0)` : n.style[i ? "left" : "top"] = `${a}px`);
	}, d = (e) => {
		let t = o.current;
		if (t.enabled && t.container) {
			l(e);
			for (let t of e.getVirtualItems()) {
				let n = e.elementsCache.get(t.key);
				n && u(e, t, n);
			}
		}
	}, f = {
		...r,
		onChange: (t, n) => {
			var i;
			let c = o.current, l = !0;
			if (c.enabled) {
				d(t);
				let e = t.range, n = c.prevRange;
				l = !n || n.isScrolling !== t.isScrolling || n.startIndex !== e?.startIndex || n.endIndex !== e?.endIndex, l && (c.prevRange = e ? {
					startIndex: e.startIndex,
					endIndex: e.endIndex,
					isScrolling: t.isScrolling
				} : null);
			}
			l && (e && n && !s.current ? (0, th.flushSync)(a) : a()), (i = r.onChange) == null || i.call(r, t, n);
		}
	}, [p] = c.useState(() => {
		let e = new fx(f), t = e.measureElement;
		return e.measureElement = (n) => {
			s.current = !0;
			try {
				t(n);
			} finally {
				s.current = !1;
			}
			let r = o.current;
			if (n !== null && r.enabled && r.container) {
				let t = e.measurementsCache[e.indexFromElement(n)];
				t && u(e, t, n);
			}
		}, Object.assign(e, { containerRef: (t) => {
			let n = o.current;
			n.container = t, n.lastSize = null, t !== null && d(e);
		} });
	});
	return p.setOptions(f), gx(() => p._didMount(), []), gx(() => (l(p), p._willUpdate())), gx(() => {
		d(p);
	}), p;
}
function vx(e) {
	return _x({
		observeElementRect: nx,
		observeElementOffset: ox,
		scrollToFn: cx,
		...e
	});
}
// frontend/src/asset-picker.tsx
function yx(e) {
	let t = document.createElement("div"), n = document.activeElement;
	document.body.append(t);
	let r = (0, Ig.createRoot)(t), i = new AbortController(), a = !1;
	function o() {
		a || (a = !0, i.abort(), e.signal?.removeEventListener("abort", o), queueMicrotask(() => {
			r.unmount(), t.remove(), n?.isConnected && n.focus({ preventScroll: !0 });
		}));
	}
	e.signal?.addEventListener("abort", o, { once: !0 });
	function s() {
		let [t, n] = (0, c.useState)(""), [r, s] = (0, c.useState)(!e.projectId), [l, u] = (0, c.useState)([]), [d, f] = (0, c.useState)(""), [p, m] = (0, c.useState)(!0), [h, g] = (0, c.useState)(!1), [_, v] = (0, c.useState)(""), [y, b] = (0, c.useState)(/* @__PURE__ */ new Map()), [x, S] = (0, c.useState)(null), [C, w] = (0, c.useState)(innerWidth < 680), T = (0, c.useRef)(null), E = (0, c.useRef)(0), D = (0, c.useRef)(/* @__PURE__ */ new Map()), O = vx({
			count: l.length,
			getScrollElement: () => T.current,
			estimateSize: () => 70,
			overscan: 5
		});
		async function k(n = "") {
			let o = ++E.current;
			m(!0), v("");
			try {
				let s = new URLSearchParams({
					type: e.type || "",
					projectId: r ? "" : e.projectId,
					q: t,
					limit: "100"
				});
				n && s.set("cursor", n);
				let c = await e.api("/api/resources?" + s, { signal: i.signal });
				if (a || o !== E.current) return;
				let l = c.resources.filter((t) => t.projectId && t.available && t.type !== "workflow" && !e.selected?.includes(t.id) && (!e.type || e.type !== "image" || /^image\/(png|jpeg|webp)$/.test(t.mime)));
				u((e) => n ? [...e, ...l.filter((t) => !e.some((e) => e.id === t.id))] : l), f(c.nextCursor || "");
			} catch (e) {
				!a && o === E.current && v(e.message);
			} finally {
				!a && o === E.current && m(!1);
			}
		}
		(0, c.useEffect)(() => {
			m(!0);
			let e = setTimeout(() => {
				u([]), f(""), k();
			}, 180);
			return () => {
				clearTimeout(e), E.current++;
			};
		}, [r, t]), (0, c.useEffect)(() => {
			let e = matchMedia("(max-width:679px)"), t = () => w(e.matches);
			return e.addEventListener("change", t), () => e.removeEventListener("change", t);
		}, []);
		function A(t) {
			S(t), b((n) => {
				let r = new Map(n);
				return r.has(t.id) ? r.delete(t.id) : (e.max || 8) === 1 ? (r.clear(), r.set(t.id, t)) : r.size < (e.max || 8) ? r.set(t.id, t) : v("最多选择 " + (e.max || 8) + " 份素材。"), r;
			});
		}
		async function j() {
			if (!h && y.size) {
				g(!0), v("");
				try {
					let t = [];
					for (let n of y.values()) !e.projectId || n.projectId === e.projectId ? t.push(n) : (D.current.has(n.id) || D.current.set(n.id, crypto.randomUUID()), t.push(await e.api("/api/resources/" + n.id + "/copy", {
						method: "POST",
						body: {
							projectId: e.projectId,
							requestId: D.current.get(n.id)
						},
						signal: i.signal
					})));
					if (a) return;
					await e.onSelect(t), o();
				} catch (e) {
					a || v(e.message);
				} finally {
					a || g(!1);
				}
			}
		}
		let M = /* @__PURE__ */ (0, Y.jsxs)("div", {
			className: "fusion-picker-scroll",
			ref: T,
			"aria-busy": p,
			children: [
				/* @__PURE__ */ (0, Y.jsx)("div", {
					style: {
						height: O.getTotalSize(),
						position: "relative"
					},
					children: O.getVirtualItems().map((t) => {
						let n = l[t.index], r = n.type === "audio" || n.mime?.startsWith("audio/");
						return /* @__PURE__ */ (0, Y.jsxs)("button", {
							className: "fusion-picker-item",
							style: {
								position: "absolute",
								top: t.start,
								height: t.size,
								width: "100%"
							},
							"aria-pressed": y.has(n.id),
							onClick: () => A(n),
							disabled: h,
							children: [
								/* @__PURE__ */ (0, Y.jsx)("span", {
									className: `fusion-picker-thumbnail${r ? " is-audio" : ""}`,
									children: n.type === "image" ? /* @__PURE__ */ (0, Y.jsx)("img", {
										src: "/api/resources/" + n.id + "/thumbnail?width=160",
										alt: "",
										loading: "lazy"
									}) : r ? /* @__PURE__ */ (0, Y.jsx)(Ey, { size: 22 }) : /* @__PURE__ */ (0, Y.jsx)(Jy, { size: 22 })
								}),
								/* @__PURE__ */ (0, Y.jsxs)("span", { children: [/* @__PURE__ */ (0, Y.jsx)("strong", { children: n.name }), /* @__PURE__ */ (0, Y.jsxs)("small", { children: [n.projectTitle, n.projectId === e.projectId ? "" : " · 使用时保存独立副本"] })] }),
								y.has(n.id) && /* @__PURE__ */ (0, Y.jsx)(Py, { size: 18 })
							]
						}, n.id);
					})
				}),
				!l.length && !p && /* @__PURE__ */ (0, Y.jsx)("p", {
					className: "fusion-loading",
					children: "没有符合条件的素材。"
				}),
				p && /* @__PURE__ */ (0, Y.jsx)("p", {
					className: "fusion-loading",
					role: "status",
					children: "正在读取…"
				}),
				d && /* @__PURE__ */ (0, Y.jsx)("button", {
					className: "button",
					disabled: p,
					onClick: () => void k(d),
					children: "加载更多"
				})
			]
		});
		return /* @__PURE__ */ (0, Y.jsx)(z1, {
			open: !0,
			onOpenChange: (e) => {
				!e && !h && o();
			},
			children: /* @__PURE__ */ (0, Y.jsxs)(G1, { children: [/* @__PURE__ */ (0, Y.jsx)(q1, { className: "fusion-modal-overlay" }), /* @__PURE__ */ (0, Y.jsxs)(Z1, {
				className: "fusion-modal fusion-picker",
				onEscapeKeyDown: (e) => {
					h && e.preventDefault();
				},
				onPointerDownOutside: (e) => e.preventDefault(),
				children: [
					/* @__PURE__ */ (0, Y.jsx)(t0, { children: e.title || "从资源库选取" }),
					/* @__PURE__ */ (0, Y.jsx)(n0, { children: "复用已有资料。其他项目的素材会独立保存在当前项目。" }),
					/* @__PURE__ */ (0, Y.jsxs)("div", {
						className: "fusion-picker-filter",
						children: [/* @__PURE__ */ (0, Y.jsxs)("label", {
							className: "fusion-search",
							children: [/* @__PURE__ */ (0, Y.jsx)(m2, { size: 16 }), /* @__PURE__ */ (0, Y.jsx)("input", {
								"aria-label": "搜索可选素材",
								value: t,
								onChange: (e) => n(e.target.value),
								placeholder: "搜索名称"
							})]
						}), /* @__PURE__ */ (0, Y.jsxs)("label", { children: [/* @__PURE__ */ (0, Y.jsx)("input", {
							type: "checkbox",
							checked: r,
							onChange: (e) => s(e.target.checked)
						}), "包括其他项目"] })]
					}),
					/* @__PURE__ */ (0, Y.jsx)("div", {
						className: "fusion-picker-body",
						children: C ? M : /* @__PURE__ */ (0, Y.jsxs)(x8, {
							orientation: "horizontal",
							children: [
								/* @__PURE__ */ (0, Y.jsx)(T8, {
									defaultSize: "62%",
									minSize: "45%",
									children: M
								}),
								/* @__PURE__ */ (0, Y.jsx)(A8, {
									className: "fusion-picker-separator",
									"aria-label": "调整素材预览宽度"
								}),
								/* @__PURE__ */ (0, Y.jsx)(T8, {
									minSize: "25%",
									children: /* @__PURE__ */ (0, Y.jsx)("div", {
										className: "fusion-picker-detail",
										children: x ? /* @__PURE__ */ (0, Y.jsxs)(Y.Fragment, { children: [
											x.type === "image" ? /* @__PURE__ */ (0, Y.jsx)("img", {
												src: x.url,
												alt: x.name
											}) : x.type === "audio" || x.mime?.startsWith("audio/") ? /* @__PURE__ */ (0, Y.jsx)(Ey, { size: 44 }) : /* @__PURE__ */ (0, Y.jsx)(Jy, { size: 44 }),
											/* @__PURE__ */ (0, Y.jsx)("strong", { children: x.name }),
											/* @__PURE__ */ (0, Y.jsx)("p", { children: x.projectTitle })
										] }) : /* @__PURE__ */ (0, Y.jsx)("p", { children: "选择素材后，在这里预览。" })
									})
								})
							]
						})
					}),
					_ && /* @__PURE__ */ (0, Y.jsx)("p", {
						role: "alert",
						className: "fusion-error",
						children: _
					}),
					/* @__PURE__ */ (0, Y.jsxs)("footer", { children: [/* @__PURE__ */ (0, Y.jsxs)("span", { children: [
						"已选 ",
						y.size,
						" / ",
						e.max || 8
					] }), /* @__PURE__ */ (0, Y.jsx)("button", {
						className: "button primary",
						disabled: !y.size || h,
						onClick: j,
						children: h ? "正在准备素材…" : "使用所选素材"
					})] }),
					/* @__PURE__ */ (0, Y.jsx)(i0, {
						className: "fusion-modal-close",
						"aria-label": "关闭素材选择",
						disabled: h,
						children: /* @__PURE__ */ (0, Y.jsx)(O2, { size: 18 })
					})
				]
			})] })
		});
	}
	return e.signal?.aborted ? o() : r.render(/* @__PURE__ */ (0, Y.jsx)(s, {})), o;
}
// frontend/src/capabilities.tsx
var bx = {
	configured: "已配置",
	disabled: "已停用",
	removed: "已移除",
	"needs-configuration": "待配置",
	unverified: "待验证"
}, xx = {
	missing: "缺少",
	disabled: "停用",
	"task-input": "按任务提供",
	optional: "按需",
	unverified: "待验证",
	available: "已安装",
	configured: "就绪"
}, Sx = {
	产品: By,
	研究: m2,
	写作: Ky,
	数据: My,
	设计: o2,
	工程: b2,
	创作: g2,
	工作流: E2
};
function Cx({ api: e, signal: t, notify: n, onAction: r, onChanged: i }) {
	let [a, o] = (0, c.useState)(null), [s, l] = (0, c.useState)(""), [u, d] = (0, c.useState)(""), [f, p] = (0, c.useState)("capabilities"), [m, h] = (0, c.useState)("all"), [g, _] = (0, c.useState)(""), [v, y] = (0, c.useState)(null), [b, x] = (0, c.useState)(""), [S, C] = (0, c.useState)("");
	async function w() {
		try {
			let n = await e("/api/capabilities", { signal: t });
			t.aborted || (o(n), l(""));
		} catch (e) {
			t.aborted || l(e.message);
		}
	}
	(0, c.useEffect)(() => {
		w();
	}, []);
	async function T(r, a, o, s = "POST") {
		if (!g) {
			_(r);
			try {
				let n = await e(a, {
					method: s,
					body: o,
					signal: t
				});
				if (!t.aborted) return await i(), await w(), n;
			} catch (e) {
				t.aborted || n(e.message);
			} finally {
				t.aborted || _("");
			}
		}
	}
	let E = (e) => [
		e.name,
		e.description,
		e.category,
		e.example
	].join(" ").toLowerCase().includes(u.trim().toLowerCase()), D = a ? a.capabilities.filter(E) : [], O = Array.from(new Set(D.map((e) => e.category).filter(Boolean))), k = m === "all" ? D : D.filter((e) => e.category === m), A = a ? a.skills.filter(E) : [], j = a ? a.plugins.filter(E) : [], M = a ? a.templates.filter(E) : [];
	return /* @__PURE__ */ (0, Y.jsxs)("section", {
		className: "fusion-capabilities extension-library",
		children: [
			/* @__PURE__ */ (0, Y.jsx)("header", {
				className: "fusion-page-heading fusion-cap-heading",
				children: /* @__PURE__ */ (0, Y.jsxs)("div", {
					className: "fusion-cap-heading-text",
					children: [
						/* @__PURE__ */ (0, Y.jsx)("span", {
							className: "fusion-eyebrow",
							children: "技能与插件中心"
						}),
						/* @__PURE__ */ (0, Y.jsxs)("div", {
							className: "fusion-cap-title-row",
							children: [/* @__PURE__ */ (0, Y.jsx)("h1", { children: "技能与插件" }), /* @__PURE__ */ (0, Y.jsxs)("button", {
								className: "button fusion-cap-refresh",
								onClick: () => void w(),
								children: [/* @__PURE__ */ (0, Y.jsx)(f2, { size: 14 }), "刷新"]
							})]
						}),
						/* @__PURE__ */ (0, Y.jsx)("p", { children: "选择适合任务的方法与工具，清晰查看所需模型、插件与连接状态。" })
					]
				})
			}),
			/* @__PURE__ */ (0, Y.jsxs)("div", {
				className: "fusion-cap-controls",
				children: [/* @__PURE__ */ (0, Y.jsxs)("label", {
					className: "fusion-search",
					children: [/* @__PURE__ */ (0, Y.jsx)(m2, { size: 16 }), /* @__PURE__ */ (0, Y.jsx)("input", {
						"aria-label": "搜索能力、技能或插件",
						placeholder: "搜索用途、名称或类别",
						value: u,
						onChange: (e) => d(e.target.value)
					})]
				}), /* @__PURE__ */ (0, Y.jsx)("nav", {
					className: "fusion-filter-tabs",
					"aria-label": "能力类型",
					children: [
						[
							"capabilities",
							"能力指南",
							D.length
						],
						[
							"skills",
							"全部技能",
							A.length
						],
						[
							"plugins",
							"插件与连接",
							j.length
						]
					].map(([e, t, n]) => /* @__PURE__ */ (0, Y.jsxs)("button", {
						"aria-pressed": f === e,
						onClick: () => p(String(e)),
						children: [/* @__PURE__ */ (0, Y.jsx)("span", { children: t }), a && /* @__PURE__ */ (0, Y.jsx)("em", { children: n })]
					}, String(e)))
				})]
			}),
			s && /* @__PURE__ */ (0, Y.jsxs)("div", {
				role: "alert",
				className: "fusion-error",
				children: [/* @__PURE__ */ (0, Y.jsx)("p", { children: s }), /* @__PURE__ */ (0, Y.jsx)("button", {
					className: "button",
					onClick: () => void w(),
					children: "重新加载"
				})]
			}),
			!a && !s && /* @__PURE__ */ (0, Y.jsx)("p", {
				role: "status",
				className: "fusion-loading",
				children: "正在读取能力…"
			}),
			a && f === "capabilities" && /* @__PURE__ */ (0, Y.jsxs)(Y.Fragment, { children: [O.length > 1 && /* @__PURE__ */ (0, Y.jsxs)("div", {
				className: "fusion-cap-catbar",
				role: "group",
				"aria-label": "按类别筛选能力",
				children: [/* @__PURE__ */ (0, Y.jsxs)("button", {
					type: "button",
					"aria-pressed": m === "all",
					onClick: () => h("all"),
					children: ["全部 ", /* @__PURE__ */ (0, Y.jsx)("em", { children: D.length })]
				}), O.map((e) => /* @__PURE__ */ (0, Y.jsxs)("button", {
					type: "button",
					"aria-pressed": m === e,
					onClick: () => h(e),
					children: [
						e,
						" ",
						/* @__PURE__ */ (0, Y.jsx)("em", { children: D.filter((t) => t.category === e).length })
					]
				}, e))]
			}), k.length ? /* @__PURE__ */ (0, Y.jsx)("div", {
				className: "fusion-capability-grid",
				children: k.map((e) => {
					let t = Sx[e.category] || Oy;
					return /* @__PURE__ */ (0, Y.jsxs)("article", {
						className: "fusion-capability",
						children: [
							/* @__PURE__ */ (0, Y.jsxs)("div", {
								className: "fusion-capability-top",
								children: [/* @__PURE__ */ (0, Y.jsxs)("div", {
									className: "fusion-cap-id",
									children: [/* @__PURE__ */ (0, Y.jsx)("span", {
										className: "fusion-cap-icon",
										children: /* @__PURE__ */ (0, Y.jsx)(t, { size: 15 })
									}), /* @__PURE__ */ (0, Y.jsx)("small", { children: e.category })]
								}), /* @__PURE__ */ (0, Y.jsx)("span", {
									className: "fusion-state-pill",
									"data-state": e.state,
									children: bx[e.state]
								})]
							}),
							/* @__PURE__ */ (0, Y.jsx)("h2", { children: e.name }),
							/* @__PURE__ */ (0, Y.jsx)("p", {
								title: e.example,
								children: e.example
							}),
							!!e.dependencies?.length && /* @__PURE__ */ (0, Y.jsx)("ul", {
								className: "fusion-dep-chips",
								children: e.dependencies.map((e) => /* @__PURE__ */ (0, Y.jsxs)("li", {
									title: e.message,
									"data-state": e.state,
									children: [/* @__PURE__ */ (0, Y.jsx)("span", { children: e.label }), /* @__PURE__ */ (0, Y.jsx)("b", { children: xx[e.state] || e.state })]
								}, e.id))
							}),
							e.limitation && /* @__PURE__ */ (0, Y.jsxs)("details", { children: [/* @__PURE__ */ (0, Y.jsx)("summary", { children: "适用范围" }), /* @__PURE__ */ (0, Y.jsx)("p", { children: e.limitation })] }),
							/* @__PURE__ */ (0, Y.jsxs)("footer", { children: [e.enabledSkillIds.length ? /* @__PURE__ */ (0, Y.jsxs)("button", {
								className: "text-btn",
								onClick: () => r("use-skill", e.enabledSkillIds[0]),
								children: ["使用此能力", /* @__PURE__ */ (0, Y.jsx)(wy, { size: 13 })]
							}) : /* @__PURE__ */ (0, Y.jsx)("span", {
								className: "muted",
								children: "在全部技能中管理"
							}), e.state === "needs-configuration" && /* @__PURE__ */ (0, Y.jsx)("a", {
								href: "#/settings",
								children: "配置服务"
							})] })
						]
					}, e.id);
				})
			}) : /* @__PURE__ */ (0, Y.jsxs)("div", {
				className: "fusion-empty",
				children: [
					/* @__PURE__ */ (0, Y.jsx)(Oy, { size: 34 }),
					/* @__PURE__ */ (0, Y.jsx)("h2", { children: "没有匹配的能力" }),
					/* @__PURE__ */ (0, Y.jsx)("p", { children: "换个关键词试试，或切换到「全部技能」与「插件与连接」查看。" })
				]
			})] }),
			a && f === "skills" && /* @__PURE__ */ (0, Y.jsxs)(Y.Fragment, { children: [/* @__PURE__ */ (0, Y.jsxs)("div", {
				className: "fusion-catalog-toolbar",
				children: [/* @__PURE__ */ (0, Y.jsxs)("p", { children: [A.length, " 项技能 · 点击卡片可查看完整执行说明"] }), /* @__PURE__ */ (0, Y.jsxs)("button", {
					className: "button",
					onClick: () => r("import-skill"),
					children: [/* @__PURE__ */ (0, Y.jsx)(w2, { size: 14 }), "导入技能"]
				})]
			}), A.length ? /* @__PURE__ */ (0, Y.jsx)("div", {
				className: "fusion-catalog-list fusion-catalog-grid",
				children: A.map((e) => /* @__PURE__ */ (0, Y.jsxs)("article", {
					className: "fusion-catalog-card",
					children: [
						/* @__PURE__ */ (0, Y.jsxs)("div", {
							className: "fusion-catalog-card-top",
							children: [/* @__PURE__ */ (0, Y.jsx)("span", {
								className: "fusion-cap-icon",
								children: /* @__PURE__ */ (0, Y.jsx)(Ay, { size: 15 })
							}), /* @__PURE__ */ (0, Y.jsx)("span", {
								className: "fusion-state-pill",
								"data-state": e.enabled ? "configured" : "disabled",
								children: e.enabled ? "启用" : "停用"
							})]
						}),
						/* @__PURE__ */ (0, Y.jsx)("h2", { children: e.name }),
						/* @__PURE__ */ (0, Y.jsx)("p", {
							title: e.description,
							children: e.description
						}),
						/* @__PURE__ */ (0, Y.jsxs)("small", { children: [
							e.origin?.name || "用户导入",
							e.origin?.license ? " · " + e.origin.license : "",
							e.lastUsedAt ? " · " + new Date(e.lastUsedAt).toLocaleDateString("zh-CN") : ""
						] }),
						/* @__PURE__ */ (0, Y.jsxs)("div", {
							className: "fusion-catalog-actions",
							children: [
								/* @__PURE__ */ (0, Y.jsx)("button", {
									className: "text-btn",
									onClick: () => r("skill-detail", e.id),
									children: "说明"
								}),
								/* @__PURE__ */ (0, Y.jsx)("button", {
									className: "text-btn",
									disabled: !!g,
									onClick: () => void T(e.id, `/api/skills/${e.id}/state`, { enabled: !e.enabled }, "PATCH"),
									children: e.enabled ? "停用" : "启用"
								}),
								/* @__PURE__ */ (0, Y.jsx)("button", {
									className: "text-btn is-danger",
									onClick: () => r("delete-extension", e.id, "skill"),
									children: "移除"
								})
							]
						})
					]
				}, e.id))
			}) : /* @__PURE__ */ (0, Y.jsxs)("div", {
				className: "fusion-empty",
				children: [
					/* @__PURE__ */ (0, Y.jsx)(Ay, { size: 34 }),
					/* @__PURE__ */ (0, Y.jsx)("h2", { children: "没有匹配的技能" }),
					/* @__PURE__ */ (0, Y.jsx)("p", { children: "可以清空搜索词，或导入新的 SKILL.md。" })
				]
			})] }),
			a && f === "plugins" && /* @__PURE__ */ (0, Y.jsxs)(Y.Fragment, { children: [
				/* @__PURE__ */ (0, Y.jsxs)("div", {
					className: "fusion-catalog-toolbar",
					children: [/* @__PURE__ */ (0, Y.jsx)("p", { children: "内置工具可直接选择；外部插件需先配置并检测。" }), /* @__PURE__ */ (0, Y.jsxs)("button", {
						className: "button",
						onClick: () => r("add-plugin"),
						children: [/* @__PURE__ */ (0, Y.jsx)(u2, { size: 14 }), "添加连接"]
					})]
				}),
				j.length ? /* @__PURE__ */ (0, Y.jsx)("div", {
					className: "fusion-catalog-list fusion-catalog-grid",
					children: j.map((e) => {
						let t = e.enabled ? e.url?.startsWith("builtin:") || e.health?.state === "connected" ? "configured" : "needs-configuration" : "disabled", i = e.enabled ? e.url?.startsWith("builtin:") ? "内置" : e.health?.state === "connected" ? "已验证" : "待检测" : "已停用";
						return /* @__PURE__ */ (0, Y.jsxs)("article", {
							className: "fusion-catalog-card",
							children: [
								/* @__PURE__ */ (0, Y.jsxs)("div", {
									className: "fusion-catalog-card-top",
									children: [/* @__PURE__ */ (0, Y.jsx)("span", {
										className: "fusion-cap-icon",
										children: /* @__PURE__ */ (0, Y.jsx)(c2, { size: 15 })
									}), /* @__PURE__ */ (0, Y.jsx)("span", {
										className: "fusion-state-pill",
										"data-state": t,
										children: i
									})]
								}),
								/* @__PURE__ */ (0, Y.jsx)("h2", { children: e.name }),
								/* @__PURE__ */ (0, Y.jsx)("p", {
									title: e.description || e.url,
									children: e.description || e.url
								}),
								e.health?.message && /* @__PURE__ */ (0, Y.jsx)("small", { children: e.health.message }),
								/* @__PURE__ */ (0, Y.jsxs)("div", {
									className: "fusion-catalog-actions",
									children: [
										!e.url?.startsWith("builtin:") && /* @__PURE__ */ (0, Y.jsx)("button", {
											className: "text-btn",
											onClick: () => r("edit-plugin", e.id),
											children: "配置"
										}),
										/* @__PURE__ */ (0, Y.jsx)("button", {
											className: "text-btn",
											disabled: !!g,
											onClick: () => void T(e.id, `/api/plugins/${e.id}/health`, {}).then((e) => {
												e && n(e.state === "connected" ? `已读取 ${e.total} 个工具；具体操作将在任务中验证。` : e.message);
											}),
											children: "检测"
										}),
										/* @__PURE__ */ (0, Y.jsx)("button", {
											className: "text-btn",
											onClick: () => r("discover-plugin", e.id),
											children: "工具清单"
										}),
										/* @__PURE__ */ (0, Y.jsx)("button", {
											className: "text-btn",
											disabled: !!g,
											onClick: () => void T(e.id, `/api/plugins/${e.id}/state`, {
												enabled: !e.enabled,
												revision: e.revision || 1
											}, "PATCH"),
											children: e.enabled ? "停用" : "启用"
										}),
										/* @__PURE__ */ (0, Y.jsx)("button", {
											className: "text-btn is-danger",
											onClick: () => r("delete-extension", e.id, "plugin"),
											children: "移除"
										})
									]
								})
							]
						}, e.id);
					})
				}) : /* @__PURE__ */ (0, Y.jsxs)("div", {
					className: "fusion-empty",
					children: [
						/* @__PURE__ */ (0, Y.jsx)(c2, { size: 34 }),
						/* @__PURE__ */ (0, Y.jsx)("h2", { children: "没有匹配的插件" }),
						/* @__PURE__ */ (0, Y.jsx)("p", { children: "可以清空搜索词，或点击右上角添加新的 MCP 连接。" })
					]
				}),
				!!M.length && /* @__PURE__ */ (0, Y.jsxs)(Y.Fragment, { children: [/* @__PURE__ */ (0, Y.jsx)("h2", {
					className: "fusion-template-heading",
					children: "按需添加"
				}), /* @__PURE__ */ (0, Y.jsx)("div", {
					className: "fusion-capability-grid",
					children: M.map((e) => /* @__PURE__ */ (0, Y.jsxs)("article", {
						className: "fusion-capability",
						children: [
							/* @__PURE__ */ (0, Y.jsxs)("div", {
								className: "fusion-capability-top",
								children: [/* @__PURE__ */ (0, Y.jsxs)("div", {
									className: "fusion-cap-id",
									children: [/* @__PURE__ */ (0, Y.jsx)("span", {
										className: "fusion-cap-icon",
										children: /* @__PURE__ */ (0, Y.jsx)(c2, { size: 15 })
									}), /* @__PURE__ */ (0, Y.jsx)("small", { children: "配置模板" })]
								}), /* @__PURE__ */ (0, Y.jsx)("span", {
									className: "fusion-state-pill",
									"data-state": e.installed ? "configured" : "disabled",
									children: e.installed ? "已添加" : "未安装"
								})]
							}),
							/* @__PURE__ */ (0, Y.jsx)("h2", { children: e.name }),
							/* @__PURE__ */ (0, Y.jsx)("p", { children: e.description }),
							/* @__PURE__ */ (0, Y.jsx)("footer", { children: /* @__PURE__ */ (0, Y.jsxs)("button", {
								className: "text-btn",
								onClick: () => {
									y(e), x(e.defaults.url), C("");
								},
								children: ["查看要求与配置", /* @__PURE__ */ (0, Y.jsx)(wy, { size: 13 })]
							}) })
						]
					}, e.id))
				})] })
			] }),
			/* @__PURE__ */ (0, Y.jsx)(z1, {
				open: !!v,
				onOpenChange: (e) => {
					!e && !g && (y(null), C(""));
				},
				children: /* @__PURE__ */ (0, Y.jsxs)(G1, { children: [/* @__PURE__ */ (0, Y.jsx)(q1, { className: "fusion-modal-overlay" }), /* @__PURE__ */ (0, Y.jsxs)(Z1, {
					className: "fusion-modal",
					children: [
						/* @__PURE__ */ (0, Y.jsx)(t0, { children: v?.name }),
						/* @__PURE__ */ (0, Y.jsx)(n0, { children: "配置保存到模枢统一插件设置。新连接默认停用，检测后可自行启用。" }),
						/* @__PURE__ */ (0, Y.jsx)("ul", {
							className: "fusion-template-instructions",
							children: v?.instructions.map((e) => /* @__PURE__ */ (0, Y.jsx)("li", { children: e }, e))
						}),
						/* @__PURE__ */ (0, Y.jsx)("a", {
							href: v?.setupUrl,
							target: "_blank",
							rel: "noreferrer",
							children: "查看上游安装说明"
						}),
						v && !v.installed && /* @__PURE__ */ (0, Y.jsxs)("form", {
							onSubmit: async (e) => {
								e.preventDefault(), await T(v.id, `/api/capabilities/templates/${v.id}/install`, {
									url: b,
									...S ? { apiKey: S } : {}
								}) && (y(null), C(""), n("已保存连接，检测工具后可启用。"));
							},
							children: [
								/* @__PURE__ */ (0, Y.jsxs)("label", {
									className: "fusion-field",
									children: ["服务地址", /* @__PURE__ */ (0, Y.jsx)("input", {
										type: "url",
										value: b,
										required: !0,
										readOnly: v.id === "github-readonly",
										onChange: (e) => x(e.target.value)
									})]
								}),
								v.requiresKey && /* @__PURE__ */ (0, Y.jsxs)("label", {
									className: "fusion-field",
									children: ["访问令牌", /* @__PURE__ */ (0, Y.jsx)("input", {
										type: "password",
										autoComplete: "new-password",
										required: !0,
										value: S,
										onChange: (e) => C(e.target.value)
									})]
								}),
								/* @__PURE__ */ (0, Y.jsx)("div", {
									className: "fusion-modal-actions",
									children: /* @__PURE__ */ (0, Y.jsx)("button", {
										className: "button primary",
										disabled: !!g,
										children: "保存连接"
									})
								})
							]
						}),
						/* @__PURE__ */ (0, Y.jsx)(i0, {
							className: "fusion-modal-close",
							"aria-label": "关闭",
							disabled: !!g,
							children: /* @__PURE__ */ (0, Y.jsx)(O2, { size: 18 })
						})
					]
				})] })
			})
		]
	});
}
function wx(e, t) {
	let n = (0, Ig.createRoot)(e);
	return n.render(/* @__PURE__ */ (0, Y.jsx)(k2, { children: /* @__PURE__ */ (0, Y.jsx)(Cx, { ...t }) })), () => n.unmount();
}
// frontend/src/integration.tsx
var Tx = /* @__PURE__ */ new Map(), Ex = /* @__PURE__ */ new Map();
function Dx(e, t) {
	let n = Tx.get(e);
	n || (n = (0, Ig.createRoot)(e), Tx.set(e, n)), (0, th.flushSync)(() => n.render(/* @__PURE__ */ (0, Y.jsx)(k2, { children: t })));
}
function Ox(e) {
	for (let [t, n] of [...Ex]) e.contains(t) && (n(), Ex.delete(t));
	for (let [t, n] of [...Tx]) e.contains(t) && (n.unmount(), Tx.delete(t));
}
function kx(e, t) {
	Dx(e, /* @__PURE__ */ (0, Y.jsx)(Y.Fragment, { children: [
		[
			"home",
			"#/",
			"开始",
			Qy
		],
		[
			"projects",
			"#/projects",
			"项目",
			Xy
		],
		[
			"resources",
			"#/resources",
			"资源",
			n2
		],
		[
			"extensions",
			"#/extensions",
			"能力",
			Oy
		]
	].map(([e, n, r, i]) => /* @__PURE__ */ (0, Y.jsxs)("a", {
		href: n,
		className: `nav-item ${t === e ? "active" : ""}`,
		"aria-current": t === e ? "page" : void 0,
		children: [/* @__PURE__ */ (0, Y.jsx)(i, { className: "icon" }), /* @__PURE__ */ (0, Y.jsx)("span", { children: r })]
	}, e)) }));
}
function Ax(e) {
	Dx(e, /* @__PURE__ */ (0, Y.jsxs)(Y.Fragment, { children: [
		/* @__PURE__ */ (0, Y.jsxs)("span", {
			className: "fusion-eyebrow",
			children: [/* @__PURE__ */ (0, Y.jsx)(g2, { size: 13 }), " 你的创作伙伴 · 小枢"]
		}),
		/* @__PURE__ */ (0, Y.jsx)("h1", { children: /* @__PURE__ */ (0, Y.jsx)("span", { children: "今天想做点什么？" }) }),
		/* @__PURE__ */ (0, Y.jsx)("p", { children: "对话、编程、生图、工作流与配音，在同一工作台顺畅衔接。" })
	] }));
}
var jx = /* @__PURE__ */ new Map(), Mx = (e) => ({
	id: e.id,
	role: e.role,
	content: [{
		type: "text",
		text: e.content
	}],
	createdAt: new Date(e.createdAt),
	metadata: { custom: {
		html: e.html,
		taskHtml: e.taskHtml || "",
		entering: !!e.entering
	} }
}), Nx = c.memo(({ html: e, className: t }) => {
	let n = (0, c.useRef)(null);
	return (0, c.useLayoutEffect)(() => {
		let t = n.current, r = t.querySelector(".live-answer");
		if (r) {
			let n = document.createElement("template");
			n.innerHTML = e;
			let i = n.content.querySelector(".live-answer");
			if (i) {
				let e = i.textContent || "", a = r.textContent || "";
				if (r.textContent = e, t.innerHTML === n.innerHTML) return;
				r.textContent = a;
			}
		}
		let i = t.querySelector(".task-box")?.getAttribute("data-state"), a = [...t.querySelectorAll("details")].map((e) => e.open);
		t.innerHTML = e;
		let o = t.querySelector(".task-box")?.getAttribute("data-state");
		(i !== "running" && i !== "queued" || o !== "done") && t.querySelectorAll("details").forEach((e, t) => {
			a[t] !== void 0 && (e.open = a[t]);
		}), t.querySelectorAll(".bubble pre").forEach((e) => {
			if (e.querySelector(".code-copy-btn")) return;
			let t = document.createElement("button");
			t.type = "button", t.className = "code-copy-btn", t.textContent = "复制", t.setAttribute("aria-label", "复制代码"), t.addEventListener("click", async () => {
				let n = e.querySelector("code")?.textContent || e.textContent || "";
				try {
					await navigator.clipboard.writeText(n), t.textContent = "已复制", setTimeout(() => {
						t.isConnected && (t.textContent = "复制");
					}, 1600);
				} catch {
					t.textContent = "复制失败", setTimeout(() => {
						t.isConnected && (t.textContent = "复制");
					}, 1600);
				}
			}), e.append(t);
		});
	}, [e]), /* @__PURE__ */ (0, Y.jsx)("div", {
		ref: n,
		className: t
	});
});
function Px() {
	let e = J((e) => e.message), t = e.metadata.custom;
	return !t?.html && !t?.taskHtml ? null : /* @__PURE__ */ (0, Y.jsxs)(xv.Root, {
		className: "fusion-message",
		"data-message-id": e.id,
		"data-entering": t.entering ? "true" : void 0,
		children: [/* @__PURE__ */ (0, Y.jsx)(Nx, { html: t.html || "" }), t.taskHtml && /* @__PURE__ */ (0, Y.jsx)(Nx, {
			html: t.taskHtml,
			className: "fusion-message-task"
		})]
	});
}
var Fx = { Message: Px };
function Ix(e) {
	let t = jx.get(e.threadKey), n = !t;
	t || (t = new Set(e.messages.map((e) => e.id)), jx.set(e.threadKey, t), jx.size > 40 && jx.delete(jx.keys().next().value));
	let r = Qf({
		messages: e.messages.map((e) => {
			let r = !n && !t.has(e.id);
			return r && t.add(e.id), r ? {
				...e,
				entering: !0
			} : e;
		}),
		convertMessage: Mx,
		isRunning: e.isRunning,
		onNew: async (t) => {
			await e.onNew?.(t.content.filter((e) => e.type === "text").map((e) => e.type === "text" ? e.text : "").join("\n"));
		},
		onCancel: e.onCancel
	});
	return /* @__PURE__ */ (0, Y.jsx)(eh, {
		runtime: r,
		children: /* @__PURE__ */ (0, Y.jsx)(sy.Root, {
			className: "fusion-thread",
			children: /* @__PURE__ */ (0, Y.jsx)(sy.Messages, { components: Fx })
		})
	});
}
function Lx(e, t) {
	Dx(e, /* @__PURE__ */ (0, Y.jsx)(Ix, { ...t }, t.threadKey));
}
export { Ax as a, wx as c, l3 as d, a3 as f, Lx as i, yx as l, Ex as n, kx as o, o3 as p, Dx as r, Tx as s, Ox as t, f3 as u };

//# sourceMappingURL=integration-BiqMYon7.js.map