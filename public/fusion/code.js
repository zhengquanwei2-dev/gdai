import { r as e } from "./rolldown-runtime-pfdKPVNg.js";
import { i as t, o as n, s as r } from "./react-DTzIYlX0.js";
import { n as i, r as a, s as o } from "./integration-BiqMYon7.js";
// node_modules/dockview-core/dist/package/main.esm.mjs
var s, c = class {
	constructor() {}
}, l = class extends c {
	constructor(e, t, n, r) {
		super(), this.viewId = e, this.groupId = t, this.panelId = n, this.tabGroupId = r;
	}
}, u = class extends c {
	constructor(e, t) {
		super(), this.viewId = e, this.paneId = t;
	}
}, d = class e {
	constructor() {}
	static getInstance() {
		return e.INSTANCE;
	}
	hasData(e) {
		return e && e === this.proto;
	}
	clearData(e) {
		this.hasData(e) && (this.proto = void 0, this.data = void 0);
	}
	getData(e) {
		if (this.hasData(e)) return this.data;
	}
	setData(e, t) {
		t && (this.data = e, this.proto = t);
	}
};
s = d, d.INSTANCE = new s();
function f() {
	let e = d.getInstance();
	if (e.hasData(l.prototype)) return e.getData(l.prototype)[0];
}
function p() {
	let e = d.getInstance();
	if (e.hasData(u.prototype)) return e.getData(u.prototype)[0];
}
var m;
(function(e) {
	e.NONE = { dispose: () => {} }, e.from = function(e) {
		return { dispose: () => {
			e();
		} };
	};
})(m ||= {});
var h = class {
	get isDisposed() {
		return this._isDisposed;
	}
	constructor(...e) {
		this._isDisposed = !1, this._disposables = new Set(e);
	}
	addDisposables(...e) {
		e.forEach((e) => this._disposables.add(e));
	}
	removeDisposable(e) {
		this._disposables.delete(e);
	}
	dispose() {
		this._isDisposed || (this._isDisposed = !0, this._disposables.forEach((e) => e.dispose()), this._disposables.clear());
	}
}, g = class {
	constructor() {
		this._disposable = m.NONE;
	}
	get value() {
		return this._disposable === m.NONE ? void 0 : this._disposable;
	}
	set value(e) {
		this._disposable && this._disposable.dispose(), this._disposable = e;
	}
	dispose() {
		this._disposable &&= (this._disposable.dispose(), m.NONE);
	}
}, _;
(function(e) {
	e.map = (e, t) => (n) => e((e) => n(t(e))), e.any = (...e) => (t) => {
		let n = e.map((e) => e(t));
		return { dispose: () => {
			n.forEach((e) => {
				e.dispose();
			});
		} };
	};
})(_ ||= {});
var v = class {
	constructor() {
		this._defaultPrevented = !1;
	}
	get defaultPrevented() {
		return this._defaultPrevented;
	}
	preventDefault() {
		this._defaultPrevented = !0;
	}
}, y = class {
	constructor() {
		this._isAccepted = !1;
	}
	get isAccepted() {
		return this._isAccepted;
	}
	accept() {
		this._isAccepted = !0;
	}
}, b = class {
	constructor() {
		this.events = /* @__PURE__ */ new Map();
	}
	get size() {
		return this.events.size;
	}
	add(e, t) {
		this.events.set(e, t);
	}
	delete(e) {
		this.events.delete(e);
	}
	clear() {
		this.events.clear();
	}
}, x = class e {
	static create() {
		return new e((/* @__PURE__ */ Error("listener stacktrace")).stack ?? "");
	}
	constructor(e) {
		this.value = e;
	}
	print() {
		console.warn("dockview: stacktrace", this.value);
	}
}, S = class {
	constructor(e, t) {
		this.callback = e, this.stacktrace = t;
	}
}, C = class e {
	static setLeakageMonitorEnabled(t) {
		t !== e.ENABLE_TRACKING && e.MEMORY_LEAK_WATCHER.clear(), e.ENABLE_TRACKING = t;
	}
	get value() {
		return this._last;
	}
	constructor(e) {
		this.options = e, this._listeners = [], this._disposed = !1;
	}
	get event() {
		return this._event || (this._event = (t) => {
			this.options?.replay && this._last !== void 0 && t(this._last);
			let n = new S(t, e.ENABLE_TRACKING ? x.create() : void 0);
			return this._listeners.push(n), { dispose: () => {
				let t = this._listeners.indexOf(n);
				t > -1 ? this._listeners.splice(t, 1) : e.ENABLE_TRACKING;
			} };
		}, e.ENABLE_TRACKING && e.MEMORY_LEAK_WATCHER.add(this._event, x.create())), this._event;
	}
	fire(e) {
		if (this._pauseTokens !== void 0 && this._pauseTokens.size > 0) return;
		this.options?.replay && (this._last = e);
		let t = this._listeners, n = t.length;
		if (n !== 0) {
			if (n === 1) t[0].callback(e);
			else for (let n of t.slice()) n.callback(e);
		}
	}
	pause() {
		let e = {};
		return this._pauseTokens ??= /* @__PURE__ */ new Set(), this._pauseTokens.add(e), m.from(() => this._pauseTokens?.delete(e));
	}
	dispose() {
		this._disposed || (this._disposed = !0, this._listeners.length > 0 && (e.ENABLE_TRACKING ? queueMicrotask(() => {
			for (let e of this._listeners) console.warn("dockview: stacktrace", e.stacktrace?.print());
			this._listeners = [];
		}) : this._listeners = []), e.ENABLE_TRACKING && this._event && e.MEMORY_LEAK_WATCHER.delete(this._event));
	}
};
C.ENABLE_TRACKING = !1, C.MEMORY_LEAK_WATCHER = new b();
function w(e, t, n, r) {
	return e.addEventListener(t, n, r), { dispose: () => {
		e.removeEventListener(t, n, r);
	} };
}
var ee = class {
	constructor() {
		this._onFired = new C(), this._currentFireCount = 0, this._pending = /* @__PURE__ */ new Set(), this._queued = !1, this.onEvent = (e) => {
			let t = this._currentFireCount;
			return this._onFired.event((n) => {
				this._currentFireCount > t && e(n);
			});
		};
	}
	fire(e) {
		this._currentFireCount++, this._pending.add(e), this._queued || (this._queued = !0, queueMicrotask(() => {
			this._queued = !1;
			let e = this._pending;
			this._pending = /* @__PURE__ */ new Set(), this._onFired.fire(e);
		}));
	}
	dispose() {
		this._onFired.dispose();
	}
}, te = class extends h {
	constructor(e) {
		super(), this._onDidChange = new C(), this.onDidChange = this._onDidChange.event, this._value = null, this.addDisposables(this._onDidChange, E(e, (e) => {
			let t = e.target.scrollWidth > e.target.clientWidth, n = e.target.scrollHeight > e.target.clientHeight;
			this._value = {
				hasScrollX: t,
				hasScrollY: n
			}, this._onDidChange.fire(this._value);
		}));
	}
};
function T(e) {
	e.getBoundingClientRect();
}
function E(e, t) {
	let n = /* @__PURE__ */ new Set(), r = new ResizeObserver((e) => {
		let r = !1, i;
		i = requestAnimationFrame(() => {
			r = !0, i !== void 0 && n.delete(i), t(e[0]);
		}), r || n.add(i);
	});
	return r.observe(e), { dispose: () => {
		r.unobserve(e), r.disconnect();
		for (let e of n) cancelAnimationFrame(e);
		n.clear();
	} };
}
var D = (e, ...t) => {
	for (let n of t) e.classList.contains(n) && e.classList.remove(n);
}, O = (e, ...t) => {
	for (let n of t) e.classList.contains(n) || e.classList.add(n);
}, k = (e, t, n) => {
	let r = e.classList.contains(t);
	n && !r && e.classList.add(t), !n && r && e.classList.remove(t);
};
function A(e, t) {
	for (; e;) {
		if (e === t) return !0;
		e = e.parentNode;
	}
	return !1;
}
function ne(e) {
	return new re(e);
}
var re = class extends h {
	constructor(e) {
		super(), this._onDidFocus = new C(), this.onDidFocus = this._onDidFocus.event, this._onDidBlur = new C(), this.onDidBlur = this._onDidBlur.event, this.addDisposables(this._onDidFocus, this._onDidBlur);
		let t = A(Oe(e), e), n = !1, r = () => {
			n = !1, t || (t = !0, this._onDidFocus.fire());
		}, i = () => {
			t && (n = !0, globalThis.setTimeout(() => {
				n && (n = !1, t = !1, this._onDidBlur.fire());
			}, 0));
		};
		this._refreshStateHandler = () => {
			A(Oe(e), e) !== t && (t ? i() : r());
		}, this.addDisposables(w(e, "focus", r, !0)), this.addDisposables(w(e, "blur", i, !0));
	}
	refreshState() {
		this._refreshStateHandler();
	}
}, ie = "dv-quasiPreventDefault";
function ae(e) {
	e[ie] = !0;
}
function oe(e) {
	return e[ie];
}
function se(e, t) {
	let n = e.composedPath?.call(e) ?? [];
	if (n.length > 0) return t.some((e) => n.includes(e));
	let r = e.target;
	return r instanceof Node && t.some((e) => e.contains(r));
}
function ce(e) {
	let t = [], n = e.getRootNode();
	for (; pe(n);) t.push(n), n = n.host.getRootNode();
	return t;
}
function le(e, t) {
	let n = t?.getRootNode(), r = e, i = r.getRootNode();
	for (; i !== n && pe(i);) r = i.host, i = r.getRootNode();
	return r;
}
function ue(e, t, n = {}) {
	let r = Array.from(t), { nonce: i } = n, a = typeof i == "function" ? i(e) : i;
	for (let t of r) {
		if (t.href) {
			let n = e.createElement("link");
			n.href = t.href, n.type = t.type, n.rel = "stylesheet", a && n.setAttribute("nonce", a), e.head.appendChild(n);
			continue;
		}
		let n = [];
		try {
			t.cssRules && (n = Array.from(t.cssRules).map((e) => e.cssText));
		} catch (e) {
			console.warn("dockview: failed to access stylesheet rules due to security restrictions", e);
		}
		let r = e.createDocumentFragment();
		for (let t of n) {
			let n = e.createElement("style");
			a && n.setAttribute("nonce", a), n.appendChild(e.createTextNode(t)), r.appendChild(n);
		}
		e.head.appendChild(r);
	}
}
function de(e) {
	let { left: t, top: n, width: r, height: i } = e.getBoundingClientRect();
	return {
		left: t + window.scrollX,
		top: n + window.scrollY,
		width: r,
		height: i
	};
}
function fe(e) {
	let t = e;
	for (; t?.parentNode;) if (t.parentNode === document) return !0;
	else t = t.parentNode instanceof DocumentFragment ? t.parentNode.host : t.parentNode;
	return !1;
}
function pe(e) {
	return !!e && e.nodeType === Node.DOCUMENT_FRAGMENT_NODE && "host" in e && !!e.host;
}
function me(e) {
	let t = e.getRootNode();
	return t !== e && typeof t.elementsFromPoint == "function" ? t : e.ownerDocument ?? document;
}
function he(e) {
	let t = e.target;
	if (!t) return null;
	let n = t;
	return n.nodeType === Node.DOCUMENT_NODE ? t : n.ownerDocument ?? t.document ?? null;
}
function ge(e, t) {
	e.dataset.testid = t;
}
function _e(e, t) {
	let n = [];
	function r(t) {
		if (t.nodeType === Node.ELEMENT_NODE) {
			e.includes(t.tagName) && n.push(t), t.shadowRoot && r(t.shadowRoot);
			for (let e of t.children) r(e);
		}
	}
	return r(t instanceof Document ? t.documentElement : t), n;
}
function ve(e = document) {
	let t = _e(["IFRAME", "WEBVIEW"], e), n = /* @__PURE__ */ new WeakMap();
	for (let e of t) n.set(e, e.style.pointerEvents), e.style.pointerEvents = "none";
	return { release: () => {
		for (let e of t) e.style.pointerEvents = n.get(e) ?? "auto";
		t.splice(0, t.length);
	} };
}
function ye(e = document) {
	let t = e instanceof Document ? e : e.ownerDocument, n = t?.documentElement;
	if (!t || !n) return { release: () => void 0 };
	let r = ["user-select", "-webkit-user-select"], i = r.map((e) => [e, n.style.getPropertyValue(e)]);
	for (let e of r) n.style.setProperty(e, "none");
	let a = (e) => e.preventDefault();
	return t.addEventListener("selectstart", a), { release: () => {
		t.removeEventListener("selectstart", a);
		for (let [e, t] of i) t ? n.style.setProperty(e, t) : n.style.removeProperty(e);
	} };
}
function be(e) {
	function t(e) {
		let t = [];
		for (let n = 0; n < e.classList.length; n++) t.push(e.classList.item(n));
		return t;
	}
	let n, r = e;
	for (; r !== null && (n = t(r).find((e) => e.startsWith("dockview-theme-")), typeof n != "string");) if (r.parentElement === null) {
		let e = r.getRootNode();
		r = pe(e) ? e.host : null;
	} else r = r.parentElement;
	return n;
}
var xe = class {
	constructor(e) {
		this.element = e, this._classNames = [];
	}
	setClassNames(e) {
		for (let e of this._classNames) k(this.element, e, !1);
		this._classNames = e.split(" ").filter((e) => e.trim().length > 0);
		for (let e of this._classNames) k(this.element, e, !0);
	}
}, Se = 100;
function Ce(e, t) {
	let n = de(e), r = de(t);
	return !(n.left < r.left || n.left + n.width > r.left + r.width || n.top < r.top || n.top + n.height > r.top + r.height);
}
function we(e) {
	let t = new C(), n = e.screenX, r = e.screenY, i, a = 0, o = !1, s = () => {
		if (o || e.closed) return;
		let c = e.screenX, l = e.screenY;
		(c !== n || l !== r) && (clearTimeout(i), i = setTimeout(() => {
			t.fire();
		}, Se), n = c, r = l), a = requestAnimationFrame(s);
	};
	s();
	let c = t.dispose.bind(t);
	return t.dispose = () => {
		o || (o = !0, cancelAnimationFrame(a), clearTimeout(i)), c();
	}, t;
}
function Te(e, t) {
	let n;
	return new h(w(e, "resize", () => {
		clearTimeout(n), n = setTimeout(() => {
			t();
		}, Se);
	}), m.from(() => clearTimeout(n)));
}
function Ee(e, t, n) {
	let r = n?.buffer ?? 10, i = e.getBoundingClientRect(), a = t.getBoundingClientRect(), o = 0, s = 0, c = i.left - a.left, l = i.top - a.top, u = i.bottom - a.bottom, d = i.right - a.right;
	c < r ? o = r - c : d > r && (o = -r - d), l < r ? s = r - l : u > r && (s = -u - r), (o !== 0 || s !== 0) && (e.style.transform = `translate(${o}px, ${s}px)`);
}
function De(e) {
	let t = e;
	for (; t && (t.style.zIndex === "auto" || t.style.zIndex === "");) t = t.parentElement;
	return t;
}
function Oe(e) {
	let t = e.getRootNode(), n = t.nodeType === Node.DOCUMENT_NODE ? t : e.ownerDocument;
	return n && typeof n.hasFocus == "function" && !n.hasFocus() ? null : t.activeElement ?? null;
}
function ke(e) {
	let t = e.getRootNode();
	return pe(t) ? t : (e.ownerDocument ?? document).body;
}
function Ae(e, t, n, r, i, a, o) {
	try {
		var s = e[a](o), c = s.value;
	} catch (e) {
		n(e);
		return;
	}
	s.done ? t(c) : Promise.resolve(c).then(r, i);
}
function je(e) {
	return function() {
		var t = this, n = arguments;
		return new Promise(function(r, i) {
			var a = e.apply(t, n);
			function o(e) {
				Ae(a, r, i, o, s, "next", e);
			}
			function s(e) {
				Ae(a, r, i, o, s, "throw", e);
			}
			o(void 0);
		});
	};
}
function Me(e) {
	let t = Fe(e);
	if (t) throw t;
}
var Ne = /* @__PURE__ */ new Set([
	"javascript:",
	"data:",
	"blob:",
	"vbscript:",
	"file:"
]), Pe = 250;
function Fe(e, t = globalThis.location) {
	let n;
	try {
		n = new URL(e, t.href);
	} catch {
		return /* @__PURE__ */ Error(`dockview: invalid popout URL: ${e}`);
	}
	if (Ne.has(n.protocol)) return /* @__PURE__ */ Error(`dockview: popout URL must not use the "${n.protocol}" protocol, which would run in the opener's context; got: ${e}`);
	if (n.protocol !== t.protocol || n.host !== t.host) return /* @__PURE__ */ Error(`dockview: popout URL must be same-origin with the page (${t.protocol}//${t.host}); got: ${e}`);
}
var Ie = class extends h {
	get window() {
		return this._window?.value ?? null;
	}
	get failure() {
		return this._failure;
	}
	constructor(e, t, n) {
		super(), this.target = e, this.className = t, this.options = n, this._onWillClose = new C(), this.onWillClose = this._onWillClose.event, this._onDidClose = new C(), this.onDidClose = this._onDidClose.event, this._window = null, this.addDisposables(this._onWillClose, this._onDidClose);
	}
	dispose() {
		this.close(), super.dispose();
	}
	dimensions() {
		if (!this._window) return null;
		let e = this._window.value.screenX;
		return {
			top: this._window.value.screenY,
			left: e,
			width: this._window.value.innerWidth,
			height: this._window.value.innerHeight
		};
	}
	close() {
		var e, t;
		let n = this._window;
		n && (this._window = null, this._onWillClose.fire(), (e = (t = this.options).onWillClose) == null || e.call(t, {
			id: this.target,
			window: n.value
		}), n.disposable.dispose(), this._onDidClose.fire());
	}
	open() {
		var e = this;
		return je(function* () {
			var t, n;
			if (e._window) throw Error("instance of popout window is already open");
			let r = `${e.options.url}`;
			Me(r);
			let i = Object.entries({
				top: e.options.top,
				left: e.options.left,
				width: e.options.width,
				height: e.options.height
			}).map(([e, t]) => `${e}=${t}`).join(","), a = window.open(r, e.target, i);
			if (!a) return e._failure = { reason: "blocked" }, null;
			let o = new h();
			e._window = {
				value: a,
				disposable: o
			}, o.addDisposables(m.from(() => {
				a.close();
			}), e.watchForClose(a), w(globalThis.window, "beforeunload", () => {
				e.close();
			}));
			let s = e.createPopoutWindowContainer();
			return e.className && s.classList.add(e.className), (t = (n = e.options).onDidOpen) == null || t.call(n, {
				id: e.target,
				window: a
			}), new Promise((t) => {
				let n = (n) => {
					e._failure = {
						reason: "unscriptable",
						error: n instanceof Error ? n : Error(String(n))
					}, e.close(), t(null);
				};
				try {
					a.addEventListener("unload", () => {});
				} catch (e) {
					n(e);
					return;
				}
				o.addDisposables(e.onWillClose(() => {
					e._failure ??= { reason: "closed" }, t(null);
				})), a.addEventListener("load", () => {
					try {
						var r;
						let n = a.document;
						n.title = document.title, n.body.appendChild(s), ue(n, [...Array.from(globalThis.document.styleSheets), ...globalThis.document.adoptedStyleSheets ?? []], { nonce: e.options.nonce });
						let i = [];
						for (let t = (r = e.options).styleRoot?.call(r); pe(t); t = t.host.getRootNode()) i.push(...Array.from(t.styleSheets ?? []), ...t.adoptedStyleSheets ?? []);
						i.length > 0 && ue(n, i, { nonce: e.options.nonce }), w(a, "beforeunload", () => {
							e.close();
						}), t(s);
					} catch (e) {
						n(e);
					}
				});
			});
		})();
	}
	watchForClose(e) {
		if (typeof e.closed != "boolean") return m.NONE;
		let t = setInterval(() => {
			e.closed && this.close();
		}, Pe);
		return m.from(() => {
			clearInterval(t);
		});
	}
	createPopoutWindowContainer() {
		let e = document.createElement("div");
		return e.classList.add("dv-popout-window"), e.id = "dv-popout-window", e.style.position = "absolute", e.style.width = "100%", e.style.height = "100%", e.style.top = "0px", e.style.left = "0px", e;
	}
};
function j(e) {
	if (e.length === 0) throw Error("Invalid tail call");
	return [e.slice(0, e.length - 1), e[e.length - 1]];
}
function Le(e, t) {
	if (e.length !== t.length) return !1;
	for (let n = 0; n < e.length; n++) if (e[n] !== t[n]) return !1;
	return !0;
}
function Re(e, t) {
	let n = e.indexOf(t);
	n > -1 && (e.splice(n, 1), e.unshift(t));
}
function ze(e, t) {
	let n = e.indexOf(t);
	n > -1 && (e.splice(n, 1), e.push(t));
}
function Be(e, t) {
	for (let n = 0; n < e.length; n++) if (t(e[n])) return n;
	return -1;
}
function Ve(e, t) {
	let n = e.indexOf(t);
	return n > -1 && (e.splice(n, 1), !0);
}
function He(e, t) {
	let n = [], r = Array(e.length).fill(-1);
	e.forEach((i, a) => {
		let o = t(i), s = 0, c = n.length;
		for (; s < c;) {
			let r = s + c >> 1;
			t(e[n[r]]) < o ? s = r + 1 : c = r;
		}
		r[a] = s > 0 ? n[s - 1] : -1, n[s] = a;
	});
	let i = /* @__PURE__ */ new Set();
	for (let t = n.length > 0 ? n[n.length - 1] : -1; t !== -1; t = r[t]) i.add(e[t]);
	return i;
}
var M = (e, t, n) => t > n ? t : Math.min(n, Math.max(e, t)), Ue = () => {
	let e = 1;
	return { next: () => (e++).toString() };
}, N = (e, t) => {
	let n = [];
	if (typeof t != "number" && (t = e, e = 0), e <= t) for (let r = e; r < t; r++) n.push(r);
	else for (let r = e; r > t; r--) n.push(r);
	return n;
}, We = class {
	set size(e) {
		this._size = e;
	}
	setContainerGeometry(e, t) {
		this._appliedStyles[e] !== t && (this._appliedStyles[e] = t, this.container.style[e] = t);
	}
	get size() {
		return this._size;
	}
	get cachedVisibleSize() {
		return this._cachedVisibleSize;
	}
	get visible() {
		return this._cachedVisibleSize === void 0;
	}
	get minimumSize() {
		return this.visible ? this.view.minimumSize : 0;
	}
	get viewMinimumSize() {
		return this.view.minimumSize;
	}
	get maximumSize() {
		return this.visible ? this.view.maximumSize : 0;
	}
	get viewMaximumSize() {
		return this.view.maximumSize;
	}
	get priority() {
		return this.view.priority;
	}
	get snap() {
		return !!this.view.snap;
	}
	set enabled(e) {
		this.container.style.pointerEvents = e ? "" : "none";
	}
	constructor(e, t, n, r) {
		this.container = e, this.view = t, this.disposable = r, this._cachedVisibleSize = void 0, this._appliedStyles = {}, typeof n == "number" ? (this._size = n, this._cachedVisibleSize = void 0, e.classList.add("visible")) : (this._size = 0, this._cachedVisibleSize = n.cachedVisibleSize);
	}
	setVisible(e, t) {
		if (e !== this.visible) {
			if (e) {
				let e = this._cachedVisibleSize ?? 0;
				this._cachedVisibleSize = void 0, this.size = M(e, this.viewMinimumSize, this.viewMaximumSize);
			} else this._cachedVisibleSize = typeof t == "number" ? t : this.size, this.size = 0;
			this.container.classList.toggle("visible", e), this.view.setVisible && this.view.setVisible(e);
		}
	}
	scale(e) {
		this._cachedVisibleSize === void 0 ? this.size = M(Math.round(this.size * e), this.minimumSize, this.maximumSize) : this._cachedVisibleSize = Math.round(this._cachedVisibleSize * e);
	}
	dispose() {
		return this.disposable.dispose(), this.view;
	}
};
function Ge(e, t, n) {
	e.appliedLeft !== t && (e.appliedLeft = t, e.container.style.left = t), e.appliedTop !== n && (e.appliedTop = n, e.container.style.top = n);
}
var P;
(function(e) {
	e.Distribute = { type: "distribute" }, e.Split = function(e) {
		return {
			type: "split",
			index: e
		};
	}, e.Invisible = function(e) {
		return {
			type: "invisible",
			cachedVisibleSize: e
		};
	};
})(P ||= {});
var F = class {
	get contentSize() {
		return this._contentSize;
	}
	get size() {
		return this._size;
	}
	set size(e) {
		this._size = e;
	}
	get orthogonalSize() {
		return this._orthogonalSize;
	}
	set orthogonalSize(e) {
		this._orthogonalSize = e;
	}
	get length() {
		return this.viewItems.length;
	}
	get proportions() {
		return this._proportions ? [...this._proportions] : void 0;
	}
	get proportionalLayout() {
		return this._proportionalLayout;
	}
	set proportionalLayout(e) {
		this._proportionalLayout !== e && (this._proportionalLayout = e, e ? this.saveProportions() : this._proportions = void 0);
	}
	get orientation() {
		return this._orientation;
	}
	set orientation(e) {
		if (this._orientation === e) return;
		this._orientation = e;
		let t = this.size;
		this.size = this.orthogonalSize, this.orthogonalSize = t, this.rescaleViews(this.size), D(this.element, "dv-horizontal", "dv-vertical"), this.element.classList.add(this.orientation == "HORIZONTAL" ? "dv-horizontal" : "dv-vertical");
	}
	get minimumSize() {
		return this.viewItems.reduce((e, t) => e + t.minimumSize, 0);
	}
	get maximumSize() {
		return this.length === 0 ? 1e400 : this.viewItems.reduce((e, t) => e + t.maximumSize, 0);
	}
	get startSnappingEnabled() {
		return this._startSnappingEnabled;
	}
	set startSnappingEnabled(e) {
		this._startSnappingEnabled !== e && (this._startSnappingEnabled = e, this.updateSashEnablement());
	}
	get endSnappingEnabled() {
		return this._endSnappingEnabled;
	}
	set endSnappingEnabled(e) {
		this._endSnappingEnabled !== e && (this._endSnappingEnabled = e, this.updateSashEnablement());
	}
	get disabled() {
		return this._disabled;
	}
	set disabled(e) {
		this._disabled = e, k(this.element, "dv-splitview-disabled", e);
	}
	get margin() {
		return this._margin;
	}
	get marginShare() {
		let e = 0;
		for (let t of this.viewItems) t.visible && e++;
		return this.marginShareFor(e);
	}
	set margin(e) {
		this._margin = e, k(this.element, "dv-splitview-has-margin", e !== 0);
	}
	constructor(e, t) {
		this.container = e, this.viewItems = [], this.sashes = [], this._size = 0, this._orthogonalSize = 0, this._contentSize = 0, this._proportions = void 0, this._startSnappingEnabled = !0, this._endSnappingEnabled = !0, this._disabled = !1, this._margin = 0, this._onDidSashEnd = new C(), this.onDidSashEnd = this._onDidSashEnd.event, this._onDidAddView = new C(), this.onDidAddView = this._onDidAddView.event, this._onDidRemoveView = new C(), this.onDidRemoveView = this._onDidRemoveView.event, this.resize = (e, t, n = this.viewItems.map((e) => e.size), r, i, a = -1e400, o = 1e400, s, c) => {
			if (e < 0 || e > this.viewItems.length) return 0;
			let l = N(e, -1), u = N(e + 1, this.viewItems.length);
			if (i) for (let e of i) Re(l, e), Re(u, e);
			if (r) for (let e of r) ze(l, e), ze(u, e);
			let d = l.reduce((e, t) => e + this.viewItems[t].minimumSize - n[t], 0), f = l.reduce((e, t) => e + this.viewItems[t].maximumSize - n[t], 0), p = u.length === 0 ? 1e400 : u.reduce((e, t) => e + n[t] - this.viewItems[t].minimumSize, 0), m = u.length === 0 ? -1e400 : u.reduce((e, t) => e + n[t] - this.viewItems[t].maximumSize, 0), h = Math.max(d, m), g = Math.min(p, f), _ = !1;
			if (s) {
				let e = this.viewItems[s.index], n = t >= s.limitDelta;
				_ = n !== e.visible, e.setVisible(n, s.size);
			}
			if (!_ && c) {
				let e = this.viewItems[c.index], n = t < c.limitDelta;
				_ = n !== e.visible, e.setVisible(n, c.size);
			}
			if (_) return this.resize(e, t, n, r, i, a, o);
			let v = M(t, h, g), y = 0, b = v;
			for (let e of l) {
				let t = this.viewItems[e], r = n[e], i = M(r + b, t.minimumSize, t.maximumSize), a = i - r;
				y += a, b -= a, t.size = i;
			}
			let x = y;
			for (let e of u) {
				let t = this.viewItems[e], r = n[e], i = M(r - x, t.minimumSize, t.maximumSize), a = i - r;
				x += a, t.size = i;
			}
			return t;
		}, this._orientation = t.orientation ?? "VERTICAL", this.element = this.createContainer(), this.margin = t.margin ?? 0, this._proportionalLayout = t.proportionalLayout === void 0 || !!t.proportionalLayout, this.viewContainer = this.createViewContainer(), this.sashContainer = this.createSashContainer(), this.element.appendChild(this.sashContainer), this.element.appendChild(this.viewContainer), this.container.appendChild(this.element), this.style(t.styles), t.descriptor && (this._size = t.descriptor.size, t.descriptor.views.forEach((e, t) => {
			let n = e.visible === void 0 || e.visible ? e.size : {
				type: "invisible",
				cachedVisibleSize: e.size
			}, r = e.view;
			this.addView(r, n, t, !0);
		}), this._contentSize = this.viewItems.reduce((e, t) => e + t.size, 0), this.saveProportions());
	}
	style(e) {
		e?.separatorBorder === "transparent" ? (D(this.element, "dv-separator-border"), this.element.style.removeProperty("--dv-separator-border")) : (O(this.element, "dv-separator-border"), e?.separatorBorder && this.element.style.setProperty("--dv-separator-border", e.separatorBorder));
	}
	isViewVisible(e) {
		if (e < 0 || e >= this.viewItems.length) throw Error("Index out of bounds");
		return this.viewItems[e].visible;
	}
	setViewVisible(e, t) {
		if (e < 0 || e >= this.viewItems.length) throw Error("Index out of bounds");
		let n = this.viewItems[e];
		n.setVisible(t, n.size), this.distributeEmptySpace(e), this.layoutViews(), this.saveProportions();
	}
	getViewSize(e) {
		return e < 0 || e >= this.viewItems.length ? -1 : this.viewItems[e].size;
	}
	resizeView(e, t) {
		if (e < 0 || e >= this.viewItems.length) return;
		let n = N(this.viewItems.length).filter((t) => t !== e), r = [...n.filter((e) => this.viewItems[e].priority === "low"), e], i = n.filter((e) => this.viewItems[e].priority === "high"), a = this.viewItems[e];
		t = Math.round(t), t = M(t, a.minimumSize, Math.min(a.maximumSize, this._size)), a.size = t, this.relayout(r, i);
	}
	getViews() {
		return this.viewItems.map((e) => e.view);
	}
	onDidChange(e, t) {
		let n = this.viewItems.indexOf(e);
		if (n < 0 || n >= this.viewItems.length) return;
		t = typeof t == "number" ? t : e.size, t = M(t, e.minimumSize, e.maximumSize), e.size = t;
		let r = N(this.viewItems.length).filter((e) => e !== n), i = [...r.filter((e) => this.viewItems[e].priority === "low"), n], a = r.filter((e) => this.viewItems[e].priority === "high");
		this.relayout([...i, n], a);
	}
	addView(e, t = P.Distribute, n = this.viewItems.length, r) {
		let i = document.createElement("div");
		i.className = "dv-view", i.appendChild(e.element);
		let a;
		if (typeof t == "number") a = t;
		else if (t.type === "split") {
			let e = this.viewItems[t.index];
			if (e) {
				let t = Math.floor(e.size / 2);
				a = e.size - t, e.size = t;
			} else a = this.getViewSize(t.index) / 2;
		} else a = t.type === "invisible" ? { cachedVisibleSize: t.cachedVisibleSize } : e.minimumSize;
		let o = e.onDidChange((e) => this.onDidChange(s, e.size)), s = new We(i, e, a, { dispose: () => {
			o.dispose(), i.remove();
		} });
		if (n === this.viewItems.length ? this.viewContainer.appendChild(i) : this.viewContainer.insertBefore(i, this.viewContainer.children.item(n)), this.viewItems.splice(n, 0, s), this.viewItems.length > 1) {
			let e = document.createElement("div");
			e.className = "dv-sash";
			let t = (t) => {
				for (let e of this.viewItems) e.enabled = !1;
				let n = e.ownerDocument ?? document, r = ve(n), i = this._orientation === "HORIZONTAL" ? t.clientX : t.clientY, a = Be(this.sashes, (t) => t.container === e), o = this.viewItems.map((e) => e.size), s, c, l = N(a, -1), u = N(a + 1, this.viewItems.length), d = l.reduce((e, t) => e + (this.viewItems[t].minimumSize - o[t]), 0), f = l.reduce((e, t) => e + (this.viewItems[t].viewMaximumSize - o[t]), 0), p = u.length === 0 ? 1e400 : u.reduce((e, t) => e + (o[t] - this.viewItems[t].minimumSize), 0), m = u.length === 0 ? -1e400 : u.reduce((e, t) => e + (o[t] - this.viewItems[t].viewMaximumSize), 0), h = Math.max(d, m), g = Math.min(p, f), _ = this.findFirstSnapIndex(l), v = this.findFirstSnapIndex(u);
				if (typeof _ == "number") {
					let e = this.viewItems[_], t = Math.floor(e.viewMinimumSize / 2);
					s = {
						index: _,
						limitDelta: e.visible ? h - t : h + t,
						size: e.size
					};
				}
				if (typeof v == "number") {
					let e = this.viewItems[v], t = Math.floor(e.viewMinimumSize / 2);
					c = {
						index: v,
						limitDelta: e.visible ? g + t : g - t,
						size: e.size
					};
				}
				let y = (e) => {
					let t = (this._orientation === "HORIZONTAL" ? e.clientX : e.clientY) - i;
					this.resize(a, t, o, void 0, void 0, h, g, s, c), this.distributeEmptySpace(), this.layoutViews();
				}, b = () => {
					for (let e of this.viewItems) e.enabled = !0;
					r.release(), this.saveProportions(), n.removeEventListener("pointermove", y), n.removeEventListener("pointerup", b), n.removeEventListener("pointercancel", b), n.removeEventListener("contextmenu", b), this._onDidSashEnd.fire(void 0);
				};
				n.addEventListener("pointermove", y), n.addEventListener("pointerup", b), n.addEventListener("pointercancel", b), n.addEventListener("contextmenu", b);
			};
			e.addEventListener("pointerdown", t);
			let n = {
				container: e,
				disposable: () => {
					e.removeEventListener("pointerdown", t), e.remove();
				}
			};
			this.sashContainer.appendChild(e), this.sashes.push(n);
		}
		r || this.relayout([n]), !r && typeof t != "number" && t.type === "distribute" && this.distributeViewSizes(), this._onDidAddView.fire(e);
	}
	distributeViewSizes() {
		let e = [], t = 0;
		for (let n of this.viewItems) n.maximumSize - n.minimumSize > 0 && (e.push(n), t += n.size);
		let n = Math.floor(t / e.length);
		for (let t of e) t.size = M(n, t.minimumSize, t.maximumSize);
		let r = N(this.viewItems.length), i = r.filter((e) => this.viewItems[e].priority === "low"), a = r.filter((e) => this.viewItems[e].priority === "high");
		this.relayout(i, a);
	}
	removeView(e, t, n = !1) {
		let r = this.viewItems.splice(e, 1)[0];
		if (r.dispose(), this.viewItems.length >= 1) {
			let t = Math.max(e - 1, 0);
			this.sashes.splice(t, 1)[0].disposable();
		}
		return n || this.relayout(), t?.type === "distribute" && this.distributeViewSizes(), this._onDidRemoveView.fire(r.view), r.view;
	}
	getViewCachedVisibleSize(e) {
		if (e < 0 || e >= this.viewItems.length) throw Error("Index out of bounds");
		return this.viewItems[e].cachedVisibleSize;
	}
	moveView(e, t) {
		let n = this.getViewCachedVisibleSize(e), r = n === void 0 ? this.getViewSize(e) : P.Invisible(n), i = this.removeView(e, void 0, !0);
		this.addView(i, r, t);
	}
	layout(e, t) {
		let n = Math.max(this.size, this._contentSize);
		if (this.size = e, this.orthogonalSize = t, this._proportions || this.saveProportions(), this.proportions) {
			let t = 0;
			for (let n = 0; n < this.viewItems.length; n++) {
				let r = this.viewItems[n], i = this.proportions[n];
				typeof i == "number" ? t += i : e -= r.size;
			}
			for (let n = 0; n < this.viewItems.length; n++) {
				let r = this.viewItems[n], i = this.proportions[n];
				typeof i == "number" && t > 0 && (r.size = M(Math.round(i * e / t), r.minimumSize, r.maximumSize));
			}
		} else {
			let t = N(this.viewItems.length), r = t.filter((e) => this.viewItems[e].priority === "low"), i = t.filter((e) => this.viewItems[e].priority === "high");
			this.resize(this.viewItems.length - 1, e - n, void 0, r, i);
		}
		this.distributeEmptySpace(), this.layoutViews();
	}
	relayout(e, t) {
		let n = this.viewItems.reduce((e, t) => e + t.size, 0);
		this.resize(this.viewItems.length - 1, this._size - n, void 0, e, t), this.distributeEmptySpace(), this.layoutViews(), this.saveProportions();
	}
	distributeEmptySpace(e) {
		let t = 0;
		for (let e of this.viewItems) t += e.size;
		let n = this.size - t;
		if (n === 0) return;
		let r = N(this.viewItems.length - 1, -1), i = !1;
		for (let e of this.viewItems) if (e.priority === "low" || e.priority === "high") {
			i = !0;
			break;
		}
		if (i) {
			let e = r.filter((e) => this.viewItems[e].priority === "low"), t = r.filter((e) => this.viewItems[e].priority === "high");
			for (let e of t) Re(r, e);
			for (let t of e) ze(r, t);
		}
		typeof e == "number" && ze(r, e);
		for (let e = 0; n !== 0 && e < r.length; e++) {
			let t = this.viewItems[r[e]], i = M(t.size + n, t.minimumSize, t.maximumSize), a = i - t.size;
			n -= a, t.size = i;
		}
	}
	rescaleViews(e) {
		let t = 0;
		for (let e of this.viewItems) t += e.size;
		if (e <= 0 || t <= 0) return;
		let n = e / t, r = 0;
		for (let e of this.viewItems) e.scale(n), r += e.size;
		this._contentSize = r;
	}
	saveProportions() {
		if (!this.proportionalLayout) return;
		let e = 0;
		for (let t of this.viewItems) e += t.size;
		e > 0 && (this._proportions = this.viewItems.map((t) => t.visible ? t.size / e : void 0));
	}
	layoutViews() {
		let e = 0, t = 0;
		for (let n of this.viewItems) e += n.size, n.visible && t++;
		if (this._contentSize = e, this.updateSashEnablement(), this.viewItems.length === 0) return;
		let n = Math.max(0, t - 1), r = this.marginShareFor(t), i = 0, a = [], o = 0;
		this.viewItems.forEach((e, t) => {
			i += this.viewItems[t].size, a.push(i), o += +!!e.visible;
			let s = e.visible ? e.size - r : 0, c = Math.max(0, o - 1), l = t === 0 || c === 0 ? 0 : a[t - 1] + c / n * r;
			if (t < this.viewItems.length - 1) {
				let n = e.visible ? l + s - 2 + this.margin / 2 : l, r = this.sashes[t];
				this._orientation === "HORIZONTAL" && Ge(r, `${n}px`, "0px"), this._orientation === "VERTICAL" && Ge(r, "0px", `${n}px`);
			}
			this._orientation === "HORIZONTAL" && (e.setContainerGeometry("width", `${s}px`), e.setContainerGeometry("left", `${l}px`), e.setContainerGeometry("top", ""), e.setContainerGeometry("height", "")), this._orientation === "VERTICAL" && (e.setContainerGeometry("height", `${s}px`), e.setContainerGeometry("top", `${l}px`), e.setContainerGeometry("width", ""), e.setContainerGeometry("left", "")), e.view.layout(s, this._orthogonalSize);
		});
	}
	marginShareFor(e) {
		let t = Math.max(0, e - 1);
		return this._margin * t / Math.max(1, e);
	}
	findFirstSnapIndex(e) {
		for (let t of e) {
			let e = this.viewItems[t];
			if (e.visible && e.snap) return t;
		}
		for (let t of e) {
			let e = this.viewItems[t];
			if (e.visible && e.maximumSize - e.minimumSize > 0) return;
			if (!e.visible && e.snap) return t;
		}
	}
	updateSashEnablement() {
		if (this.sashes.length === 0) return;
		let e = !1, t = this.viewItems.map((t) => e = t.size - t.minimumSize > 0 || e);
		e = !1;
		let n = this.viewItems.map((t) => e = t.maximumSize - t.size > 0 || e), r = [...this.viewItems].reverse();
		e = !1;
		let i = r.map((t) => e = t.size - t.minimumSize > 0 || e).reverse();
		e = !1;
		let a = r.map((t) => e = t.maximumSize - t.size > 0 || e).reverse(), o = 0;
		for (let e = 0; e < this.sashes.length; e++) {
			let r = this.sashes[e], s = this.viewItems[e];
			o += s.size;
			let c = !(t[e] && a[e + 1]), l = !(n[e] && i[e + 1]);
			if (c && l) {
				let n = N(e, -1), a = N(e + 1, this.viewItems.length), s = this.findFirstSnapIndex(n), c = this.findFirstSnapIndex(a), l = typeof s == "number" && !this.viewItems[s].visible, u = typeof c == "number" && !this.viewItems[c].visible;
				l && i[e] && (o > 0 || this.startSnappingEnabled) ? this.updateSash(r, 1) : u && t[e] && (o < this._contentSize || this.endSnappingEnabled) ? this.updateSash(r, 0) : this.updateSash(r, 2);
			} else c && !l ? this.updateSash(r, 1) : !c && l ? this.updateSash(r, 0) : this.updateSash(r, 3);
		}
	}
	updateSash(e, t) {
		k(e.container, "dv-disabled", t === 2), k(e.container, "dv-enabled", t === 3), k(e.container, "dv-maximum", t === 0), k(e.container, "dv-minimum", t === 1);
	}
	createViewContainer() {
		let e = document.createElement("div");
		return e.className = "dv-view-container", e;
	}
	createSashContainer() {
		let e = document.createElement("div");
		return e.className = "dv-sash-container", e;
	}
	createContainer() {
		let e = document.createElement("div");
		return e.className = `dv-split-view-container ${this._orientation === "HORIZONTAL" ? "dv-horizontal" : "dv-vertical"}`, e;
	}
	dispose() {
		this._onDidSashEnd.dispose(), this._onDidAddView.dispose(), this._onDidRemoveView.dispose();
		for (let e = 0; e < this.element.children.length; e++) if (this.element.children.item(e) === this.element) {
			this.element.remove();
			break;
		}
		for (let e of this.viewItems) e.dispose();
		this.element.remove();
	}
}, Ke = Object.keys({
	orientation: void 0,
	descriptor: void 0,
	proportionalLayout: void 0,
	styles: void 0,
	margin: void 0,
	disableAutoResizing: void 0,
	className: void 0
}), qe = class extends h {
	get onDidAddView() {
		return this.splitview.onDidAddView;
	}
	get onDidRemoveView() {
		return this.splitview.onDidRemoveView;
	}
	get minimumSize() {
		return this.splitview.minimumSize;
	}
	get maximumSize() {
		return this.splitview.maximumSize;
	}
	get orientation() {
		return this.splitview.orientation;
	}
	get size() {
		return this.splitview.size;
	}
	get orthogonalSize() {
		return this.splitview.orthogonalSize;
	}
	constructor(e, t) {
		super(), this.paneItems = [], this.skipAnimation = !1, this._onDidChange = new C(), this.onDidChange = this._onDidChange.event, this._orientation = t.orientation ?? "VERTICAL", this.element = document.createElement("div"), this.element.className = "dv-pane-container", e.appendChild(this.element), this.splitview = new F(this.element, {
			orientation: this._orientation,
			proportionalLayout: !1,
			descriptor: t.descriptor
		}), this.getPanes().forEach((e) => {
			let t = new h(e.onDidChangeExpansionState(() => {
				this.setupAnimation(), this._onDidChange.fire(void 0);
			})), n = {
				pane: e,
				disposable: { dispose: () => {
					t.dispose();
				} }
			};
			this.paneItems.push(n), e.orthogonalSize = this.splitview.orthogonalSize;
		}), this.addDisposables(this._onDidChange, this.splitview.onDidSashEnd(() => {
			this._onDidChange.fire(void 0);
		}), this.splitview.onDidAddView(() => {
			this._onDidChange.fire();
		}), this.splitview.onDidRemoveView(() => {
			this._onDidChange.fire();
		}));
	}
	setViewVisible(e, t) {
		this.splitview.setViewVisible(e, t);
	}
	addPane(e, t, n = this.splitview.length, r = !1) {
		let i = e.onDidChangeExpansionState(() => {
			this.setupAnimation(), this._onDidChange.fire(void 0);
		}), a = {
			pane: e,
			disposable: { dispose: () => {
				i.dispose();
			} }
		};
		this.paneItems.splice(n, 0, a), e.orthogonalSize = this.splitview.orthogonalSize, this.splitview.addView(e, t, n, r);
	}
	getViewSize(e) {
		return this.splitview.getViewSize(e);
	}
	getViewCachedVisibleSize(e) {
		return this.splitview.getViewCachedVisibleSize(e);
	}
	getPanes() {
		return this.splitview.getViews();
	}
	removePane(e, t) {
		if (e < 0 || e >= this.paneItems.length) throw Error("Index out of bounds");
		let n = this.paneItems.splice(e, 1)[0];
		return this.splitview.removeView(e), t?.skipDispose || (n.disposable.dispose(), n.pane.dispose()), n;
	}
	moveView(e, t) {
		if (e === t) return;
		let n = this.getViewCachedVisibleSize(e), r = this.removePane(e, { skipDispose: !0 }), i = n === void 0 ? r.pane.size : P.Invisible(n);
		r.disposable.dispose(), this.skipAnimation = !0;
		try {
			this.addPane(r.pane, i, t, !1);
		} finally {
			this.skipAnimation = !1;
		}
	}
	layout(e, t) {
		this.splitview.layout(e, t);
	}
	setupAnimation() {
		this.skipAnimation || (this.animationTimer &&= (clearTimeout(this.animationTimer), void 0), O(this.element, "dv-animated"), this.animationTimer = setTimeout(() => {
			this.animationTimer = void 0, D(this.element, "dv-animated");
		}, 200));
	}
	dispose() {
		super.dispose(), this.animationTimer &&= (clearTimeout(this.animationTimer), void 0), this.paneItems.forEach((e) => {
			e.disposable.dispose(), e.pane.dispose();
		}), this.paneItems = [], this.splitview.dispose(), this.element.remove();
	}
}, I = class {
	get minimumWidth() {
		return this.view.minimumWidth;
	}
	get maximumWidth() {
		return this.view.maximumWidth;
	}
	get minimumHeight() {
		return this.view.minimumHeight;
	}
	get maximumHeight() {
		return this.view.maximumHeight;
	}
	get priority() {
		return this.view.priority;
	}
	get snap() {
		return this.view.snap;
	}
	get minimumSize() {
		return this.orientation === "HORIZONTAL" ? this.minimumHeight : this.minimumWidth;
	}
	get maximumSize() {
		return this.orientation === "HORIZONTAL" ? this.maximumHeight : this.maximumWidth;
	}
	get minimumOrthogonalSize() {
		return this.orientation === "HORIZONTAL" ? this.minimumWidth : this.minimumHeight;
	}
	get maximumOrthogonalSize() {
		return this.orientation === "HORIZONTAL" ? this.maximumWidth : this.maximumHeight;
	}
	get orthogonalSize() {
		return this._orthogonalSize;
	}
	get size() {
		return this._size;
	}
	get element() {
		return this.view.element;
	}
	get width() {
		return this.orientation === "HORIZONTAL" ? this.orthogonalSize : this.size;
	}
	get height() {
		return this.orientation === "HORIZONTAL" ? this.size : this.orthogonalSize;
	}
	constructor(e, t, n, r = 0) {
		this.view = e, this.orientation = t, this._onDidChange = new C(), this.onDidChange = this._onDidChange.event, this._orthogonalSize = n, this._size = r, this._disposable = this.view.onDidChange((e) => {
			e ? this._onDidChange.fire({
				size: this.orientation === "VERTICAL" ? e.width : e.height,
				orthogonalSize: this.orientation === "VERTICAL" ? e.height : e.width
			}) : this._onDidChange.fire({});
		});
	}
	setVisible(e) {
		this.view.setVisible && this.view.setVisible(e);
	}
	layout(e, t) {
		this._size = e, this._orthogonalSize = t, this.view.layout(this.width, this.height);
	}
	dispose() {
		this._onDidChange.dispose(), this._disposable.dispose();
	}
}, L = class e extends h {
	get width() {
		return this.orientation === "HORIZONTAL" ? this.size : this.orthogonalSize;
	}
	get height() {
		return this.orientation === "HORIZONTAL" ? this.orthogonalSize : this.size;
	}
	get minimumSize() {
		if (this._cachedMinimumSize === void 0) {
			let e = 0;
			for (let t = 0; t < this.children.length; t++) this.splitview.isViewVisible(t) && (e = Math.max(e, this.children[t].minimumOrthogonalSize));
			this._cachedMinimumSize = e;
		}
		return this._cachedMinimumSize;
	}
	get maximumSize() {
		if (this._cachedMaximumSize === void 0) {
			let e = 1e400;
			for (let t = 0; t < this.children.length; t++) this.splitview.isViewVisible(t) && (e = Math.min(e, this.children[t].maximumOrthogonalSize));
			this._cachedMaximumSize = e;
		}
		return this._cachedMaximumSize;
	}
	get minimumOrthogonalSize() {
		return this.splitview.minimumSize;
	}
	get maximumOrthogonalSize() {
		return this.splitview.maximumSize;
	}
	get orthogonalSize() {
		return this._orthogonalSize;
	}
	get size() {
		return this._size;
	}
	get minimumWidth() {
		return this.orientation === "HORIZONTAL" ? this.minimumOrthogonalSize : this.minimumSize;
	}
	get minimumHeight() {
		return this.orientation === "HORIZONTAL" ? this.minimumSize : this.minimumOrthogonalSize;
	}
	get maximumWidth() {
		return this.orientation === "HORIZONTAL" ? this.maximumOrthogonalSize : this.maximumSize;
	}
	get maximumHeight() {
		return this.orientation === "HORIZONTAL" ? this.maximumSize : this.maximumOrthogonalSize;
	}
	get priority() {
		return this._cachedPriority ??= this.computePriority(), this._cachedPriority;
	}
	computePriority() {
		if (this.children.length === 0) return "normal";
		let e = !1, t = !1;
		for (let n of this.children) {
			let r = n.priority ?? "normal";
			r === "high" ? e = !0 : r === "low" && (t = !0);
		}
		return e ? "high" : t ? "low" : "normal";
	}
	invalidateCachedSizes() {
		this._cachedMinimumSize = void 0, this._cachedMaximumSize = void 0, this._cachedPriority = void 0, this._onDidInvalidateSizes.fire();
	}
	get disabled() {
		return this.splitview.disabled;
	}
	set disabled(e) {
		this.splitview.disabled = e;
	}
	get margin() {
		return this.splitview.margin;
	}
	set margin(t) {
		this.splitview.margin = t, this.children.forEach((n) => {
			n instanceof e && (n.margin = t);
		});
	}
	get proportionalLayout() {
		return this.splitview.proportionalLayout;
	}
	set proportionalLayout(t) {
		this.splitview.proportionalLayout = t, this.children.forEach((n) => {
			n instanceof e && (n.proportionalLayout = t);
		});
	}
	constructor(e, t, n, r, i, a, o, s) {
		if (super(), this.orientation = e, this.styles = n, this._childrenDisposable = m.NONE, this.children = [], this._onDidChange = new C(), this.onDidChange = this._onDidChange.event, this._onDidVisibilityChange = new C(), this.onDidVisibilityChange = this._onDidVisibilityChange.event, this._onDidInvalidateSizes = new C(), this.onDidInvalidateSizes = this._onDidInvalidateSizes.event, this._orthogonalSize = i, this._size = r, this.element = document.createElement("div"), this.element.className = "dv-branch-node", s) {
			let e = {
				views: s.map((e) => ({
					view: e.node,
					size: e.node.size,
					visible: e.visible ?? !0
				})),
				size: this.orthogonalSize
			};
			this.children = s.map((e) => e.node), this.splitview = new F(this.element, {
				orientation: this.orientation,
				descriptor: e,
				proportionalLayout: t,
				styles: n,
				margin: o
			});
		} else this.splitview = new F(this.element, {
			orientation: this.orientation,
			proportionalLayout: t,
			styles: n,
			margin: o
		}), this.splitview.layout(this.size, this.orthogonalSize);
		this.disabled = a, this.addDisposables(this._onDidChange, this._onDidVisibilityChange, this._onDidInvalidateSizes, this.splitview.onDidSashEnd(() => {
			this._onDidChange.fire({});
		})), this.setupChildrenEvents();
	}
	setVisible(e) {}
	isChildVisible(e) {
		if (e < 0 || e >= this.children.length) throw Error("Invalid index");
		return this.splitview.isViewVisible(e);
	}
	setChildVisible(e, t) {
		if (e < 0 || e >= this.children.length) throw Error("Invalid index");
		if (this.splitview.isViewVisible(e) === t) return;
		let n = this.splitview.contentSize === 0;
		this.splitview.setViewVisible(e, t), this.invalidateCachedSizes();
		let r = this.splitview.contentSize === 0;
		(t && n || !t && r) && this._onDidVisibilityChange.fire({ visible: t });
	}
	moveChild(e, t) {
		if (e === t) return;
		if (e < 0 || e >= this.children.length) throw Error("Invalid from index");
		e < t && t--, this.splitview.moveView(e, t);
		let n = this._removeChild(e);
		this._addChild(n, t);
	}
	getChildSize(e) {
		if (e < 0 || e >= this.children.length) throw Error("Invalid index");
		return this.splitview.getViewSize(e);
	}
	resizeChild(e, t) {
		if (e < 0 || e >= this.children.length) throw Error("Invalid index");
		this.splitview.resizeView(e, t);
	}
	layout(e, t) {
		this._size = t, this._orthogonalSize = e, this.splitview.layout(t, e);
	}
	addChild(e, t, n, r) {
		if (n < 0 || n > this.children.length) throw Error("Invalid index");
		this.splitview.addView(e, t, n, r), this._addChild(e, n);
	}
	getChildCachedVisibleSize(e) {
		if (e < 0 || e >= this.children.length) throw Error("Invalid index");
		return this.splitview.getViewCachedVisibleSize(e);
	}
	removeChild(e, t) {
		if (e < 0 || e >= this.children.length) throw Error("Invalid index");
		return this.splitview.removeView(e, t), this._removeChild(e);
	}
	_addChild(e, t) {
		this.children.splice(t, 0, e), this.setupChildrenEvents();
	}
	_removeChild(e) {
		let [t] = this.children.splice(e, 1);
		return this.setupChildrenEvents(), t;
	}
	setupChildrenEvents() {
		this.invalidateCachedSizes(), this._childrenDisposable.dispose(), this._childrenDisposable = new h(_.any(...this.children.map((e) => e.onDidChange))((e) => {
			this.invalidateCachedSizes(), this._onDidChange.fire({ size: e.orthogonalSize });
		}), ...this.children.map((t, n) => t instanceof e ? new h(t.onDidVisibilityChange(({ visible: e }) => {
			this.setChildVisible(n, e);
		}), t.onDidInvalidateSizes(() => {
			this.invalidateCachedSizes();
		})) : m.NONE));
	}
	dispose() {
		this._childrenDisposable.dispose(), this.splitview.dispose(), this.children.forEach((e) => e.dispose()), super.dispose();
	}
};
function Je(e, t) {
	if (e instanceof I) return e;
	if (e instanceof L) return Je(e.children[t ? e.children.length - 1 : 0], t);
	throw Error("invalid node");
}
function Ye(e, t, n, r = 1) {
	let i = e.getChildCachedVisibleSize(t);
	return i === void 0 ? n : P.Invisible(Math.round(i * r));
}
function Xe(e, t, n) {
	if (e instanceof L) {
		let r = new L(e.orientation, e.proportionalLayout, e.styles, t, n, e.disabled, e.margin);
		for (let t = e.children.length - 1; t >= 0; t--) {
			let n = e.children[t], i = n instanceof L ? n.orthogonalSize : n.size;
			r.addChild(Xe(n, n.size, n.orthogonalSize), Ye(e, t, i), 0, !0);
		}
		return r;
	}
	return new I(e.view, e.orientation, n);
}
function Ze(e, t, n) {
	if (e instanceof L) {
		let r = new L(B(e.orientation), e.proportionalLayout, e.styles, t, n, e.disabled, e.margin), i = 0, a = e.size === 0 ? 1 : t / e.size;
		for (let o = e.children.length - 1; o >= 0; o--) {
			let s = e.children[o], c = s instanceof L ? s.orthogonalSize : s.size, l = e.size === 0 ? 0 : Math.round(t * c / e.size);
			i += l, o === 0 && (l += t - i), r.addChild(Ze(s, n, l), Ye(e, o, l, a), 0, !0);
		}
		return r;
	}
	return new I(e.view, B(e.orientation), n);
}
function Qe(e) {
	let t = e.parentElement;
	if (!t) throw Error("Invalid grid element");
	let n = t.firstElementChild, r = 0;
	for (; n !== e && n !== t.lastElementChild && n;) n = n.nextElementSibling, r++;
	return r;
}
function R(e) {
	let t = e.parentElement;
	if (!t) throw Error("Invalid grid element");
	if (/\bdv-grid-view\b/.test(t.className)) return [];
	let n = Qe(t);
	return [...R(t.parentElement.parentElement.parentElement), n];
}
function z(e, t, n) {
	if (et(e, t) === $e(n)) {
		let [e, r] = j(t), i = r;
		return (n === "right" || n === "bottom") && (i += 1), [...e, i];
	}
	{
		let e = +(n === "right" || n === "bottom");
		return [...t, e];
	}
}
function $e(e) {
	return e === "top" || e === "bottom" ? "VERTICAL" : "HORIZONTAL";
}
function et(e, t) {
	return t.length % 2 == 0 ? B(e) : e;
}
var B = (e) => e === "HORIZONTAL" ? "VERTICAL" : "HORIZONTAL";
function tt(e) {
	return !!e.children;
}
var nt = (e, t) => {
	let n = t === "VERTICAL" ? e.box.width : e.box.height;
	if (!tt(e)) return typeof e.cachedVisibleSize == "number" ? {
		type: "leaf",
		data: e.view.toJSON(),
		size: e.cachedVisibleSize,
		visible: !1
	} : {
		type: "leaf",
		data: e.view.toJSON(),
		size: n
	};
	let r = e.children.map((e) => nt(e, B(t)));
	return typeof e.cachedVisibleSize == "number" ? {
		type: "branch",
		data: r,
		size: e.cachedVisibleSize,
		visible: !1
	} : {
		type: "branch",
		data: r,
		size: n
	};
}, rt = class {
	get length() {
		return this._root ? this._root.children.length : 0;
	}
	get orientation() {
		return this.root.orientation;
	}
	set orientation(e) {
		if (this.root.orientation === e) return;
		let { size: t, orthogonalSize: n } = this.root;
		this.root = Ze(this.root, n, t), this.root.layout(t, n);
	}
	get width() {
		return this.root.width;
	}
	get height() {
		return this.root.height;
	}
	get minimumWidth() {
		return this.root.minimumWidth;
	}
	get minimumHeight() {
		return this.root.minimumHeight;
	}
	get maximumWidth() {
		return this.root.maximumWidth;
	}
	get maximumHeight() {
		return this.root.maximumHeight;
	}
	get locked() {
		return this._locked;
	}
	set locked(e) {
		this._locked = e;
		let t = [this.root];
		for (; t.length > 0;) {
			let n = t.pop();
			n instanceof L && (n.disabled = e, t.push(...n.children));
		}
	}
	get margin() {
		return this._margin;
	}
	set margin(e) {
		this._margin = e, this.root.margin = e;
	}
	maximizedView() {
		return this._maximizedNode?.leaf.view;
	}
	hasMaximizedView() {
		return this._maximizedNode !== void 0;
	}
	maximizeView(e) {
		let t = R(e.element), [n, r] = this.getNode(t);
		if (!(r instanceof I) || this._maximizedNode?.leaf === r) return;
		this.hasMaximizedView() && this.exitMaximizedView(), nt(this.getView(), this.orientation);
		let i = [];
		function a(e, t) {
			for (let n = 0; n < e.children.length; n++) {
				let r = e.children[n];
				r instanceof I ? r !== t && (e.isChildVisible(n) ? e.setChildVisible(n, !1) : i.push(r)) : a(r, t);
			}
		}
		a(this.root, r), this._maximizedNode = {
			leaf: r,
			hiddenOnMaximize: i
		}, this._onDidMaximizedNodeChange.fire({
			view: r.view,
			isMaximized: !0
		});
	}
	exitMaximizedView() {
		if (!this._maximizedNode) return;
		let e = this._maximizedNode.hiddenOnMaximize;
		function t(n) {
			for (let r = n.children.length - 1; r >= 0; r--) {
				let i = n.children[r];
				i instanceof I ? e.includes(i) || n.setChildVisible(r, !0) : t(i);
			}
		}
		t(this.root);
		let n = this._maximizedNode.leaf;
		this._maximizedNode = void 0, this._onDidMaximizedNodeChange.fire({
			view: n.view,
			isMaximized: !1
		});
	}
	serialize() {
		let e = this.maximizedView(), t;
		e && (t = R(e.element));
		let n = this._onDidMaximizedNodeChange.pause();
		try {
			this.hasMaximizedView() && this.exitMaximizedView();
			let n = {
				root: nt(this.getView(), this.orientation),
				width: this.width,
				height: this.height,
				orientation: this.orientation
			};
			return t && (n.maximizedNode = { location: t }), e && this.maximizeView(e), n;
		} finally {
			n.dispose();
		}
	}
	dispose() {
		this.disposable.dispose(), this._onDidChange.dispose(), this._onDidMaximizedNodeChange.dispose(), this._onDidViewVisibilityChange.dispose(), this.root.dispose(), this._maximizedNode = void 0, this.element.remove();
	}
	clear() {
		let e = this.root.orientation;
		this.root = new L(e, this.proportionalLayout, this.styles, this.root.size, this.root.orthogonalSize, this.locked, this.margin);
	}
	deserialize(e, t) {
		let n = e.orientation, r = n === "VERTICAL" ? e.height : e.width;
		if (this._deserialize(e.root, n, t, r), this.layout(e.width, e.height), e.maximizedNode) {
			let t = e.maximizedNode.location, [n, r] = this.getNode(t);
			if (!(r instanceof I)) return;
			this.maximizeView(r.view);
		}
	}
	_deserialize(e, t, n, r) {
		this.root = this._deserializeNode(e, t, n, r);
	}
	_deserializeNode(e, t, n, r) {
		let i;
		if (e.type === "branch") {
			let a = e.data.map((r) => ({
				node: this._deserializeNode(r, B(t), n, e.size),
				visible: r.visible
			}));
			i = new L(t, this.proportionalLayout, this.styles, e.size, r, this.locked, this.margin, a);
		} else {
			let o = n.fromJSON(e);
			if (typeof e.visible == "boolean") {
				var a;
				(a = o.setVisible) == null || a.call(o, e.visible);
			}
			i = new I(o, t, r, e.size);
		}
		return i;
	}
	get root() {
		return this._root;
	}
	set root(e) {
		let t = this._root;
		t && (t.dispose(), this._maximizedNode = void 0, t.element.remove()), this._root = e, this.element.appendChild(this._root.element), this.disposable.value = this._root.onDidChange((e) => {
			this._onDidChange.fire(e);
		});
	}
	normalize() {
		if (!this._root || this._root.children.length !== 1) return;
		let e = this.root, t = e.children[0];
		if (t instanceof I) return;
		e.element.remove();
		let n = e.removeChild(0);
		e.dispose(), n.dispose(), this._root = Xe(t, t.size, t.orthogonalSize), this.element.appendChild(this._root.element), this.disposable.value = this._root.onDidChange((e) => {
			this._onDidChange.fire(e);
		});
	}
	insertOrthogonalSplitviewAtRoot() {
		if (!this._root) return;
		let e = this.root;
		if (e.element.remove(), this._root = new L(B(e.orientation), this.proportionalLayout, this.styles, this.root.orthogonalSize, this.root.size, this.locked, this.margin), e.children.length !== 0) {
			if (e.children.length === 1) {
				let t = e.children[0];
				e.removeChild(0).dispose(), e.dispose(), this._root.addChild(Ze(t, t.orthogonalSize, t.size), P.Distribute, 0);
			} else this._root.addChild(e, P.Distribute, 0);
		}
		this.element.appendChild(this._root.element), this.disposable.value = this._root.onDidChange((e) => {
			this._onDidChange.fire(e);
		});
	}
	next(e) {
		return this.progmaticSelect(e);
	}
	previous(e) {
		return this.progmaticSelect(e, !0);
	}
	getView(e) {
		let t = e ? this.getNode(e)[1] : this.root;
		return this._getViews(t, this.orientation);
	}
	_getViews(e, t, n) {
		let r = {
			height: e.height,
			width: e.width
		};
		if (e instanceof I) return {
			box: r,
			view: e.view,
			cachedVisibleSize: n
		};
		let i = [];
		for (let n = 0; n < e.children.length; n++) {
			let r = e.children[n], a = e.getChildCachedVisibleSize(n);
			i.push(this._getViews(r, B(t), a));
		}
		return {
			box: r,
			children: i,
			cachedVisibleSize: n
		};
	}
	progmaticSelect(e, t = !1) {
		let [n, r] = this.getNode(e);
		if (!(r instanceof I)) throw TypeError("invalid location");
		for (let r = n.length - 1; r > -1; r--) {
			let i = n[r], a = e[r] || 0;
			if (t ? a - 1 > -1 : a + 1 < i.children.length) return Je(i.children[t ? a - 1 : a + 1], t);
		}
		return Je(this.root, t);
	}
	get proportionalLayout() {
		return this.root.proportionalLayout;
	}
	set proportionalLayout(e) {
		this.root.proportionalLayout = e;
	}
	constructor(e, t, n, r, i) {
		this.styles = t, this._locked = !1, this._margin = 0, this._maximizedNode = void 0, this.disposable = new g(), this._onDidChange = new C(), this.onDidChange = this._onDidChange.event, this._onDidViewVisibilityChange = new C(), this.onDidViewVisibilityChange = this._onDidViewVisibilityChange.event, this._onDidMaximizedNodeChange = new C(), this.onDidMaximizedNodeChange = this._onDidMaximizedNodeChange.event, this.element = document.createElement("div"), this.element.className = "dv-grid-view", this._locked = r ?? !1, this._margin = i ?? 0, this.root = new L(n, e, t, 0, 0, this.locked, this.margin);
	}
	isViewVisible(e) {
		let [t, n] = j(e), [, r] = this.getNode(t);
		if (!(r instanceof L)) throw TypeError("Invalid from location");
		return r.isChildVisible(n);
	}
	setViewVisible(e, t) {
		this.hasMaximizedView() && this.exitMaximizedView();
		let [n, r] = j(e), [, i] = this.getNode(n);
		if (!(i instanceof L)) throw TypeError("Invalid from location");
		this._onDidViewVisibilityChange.fire(), i.setChildVisible(r, t);
	}
	moveView(e, t, n) {
		this.hasMaximizedView() && this.exitMaximizedView();
		let [, r] = this.getNode(e);
		if (!(r instanceof L)) throw TypeError("Invalid location");
		r.moveChild(t, n);
	}
	addView(e, t, n) {
		this.hasMaximizedView() && this.exitMaximizedView();
		let [r, i] = j(n), [a, o] = this.getNode(r);
		if (o instanceof L) {
			let n = new I(e, B(o.orientation), o.orthogonalSize);
			o.addChild(n, t, i);
		} else {
			let [n, ...s] = [...a].reverse(), [c, ...l] = [...r].reverse(), u = 0, d = n.getChildCachedVisibleSize(c);
			typeof d == "number" && (u = P.Invisible(d)), n.removeChild(c).dispose();
			let f = new L(o.orientation, this.proportionalLayout, this.styles, o.size, o.orthogonalSize, this.locked, this.margin);
			n.addChild(f, o.size, c);
			let p = new I(o.view, n.orientation, o.size);
			f.addChild(p, u, 0), typeof t != "number" && t.type === "split" && (t = {
				type: "split",
				index: 0
			});
			let m = new I(e, n.orientation, o.size);
			f.addChild(m, t, i);
		}
	}
	remove(e, t) {
		let n = R(e.element);
		return this.removeView(n, t);
	}
	removeView(e, t) {
		this.hasMaximizedView() && this.exitMaximizedView();
		let [n, r] = j(e), [i, a] = this.getNode(n);
		if (!(a instanceof L)) throw TypeError("Invalid location");
		let o = a.children[r];
		if (!(o instanceof I)) throw TypeError("Invalid location");
		if (a.removeChild(r, t), o.dispose(), a.children.length !== 1) return o.view;
		let s = a.children[0];
		if (i.length === 0) return s instanceof I || (a.removeChild(0, t), this.root = s), o.view;
		let [c, ...l] = [...i].reverse(), [u, ...d] = [...n].reverse(), f = a.isChildVisible(0);
		a.removeChild(0, t);
		let p = c.children.map((e, t) => c.getChildSize(t));
		if (c.removeChild(u, t).dispose(), s instanceof L) {
			let e = s.children.map((e) => e instanceof L ? e.orthogonalSize : e.size);
			p.splice(u, 1, ...e);
			for (let t = 0; t < s.children.length; t++) {
				let n = s.children[t], r = Ye(s, t, e[t]);
				c.addChild(n, !f && typeof r == "number" ? P.Invisible(r) : r, u + t);
			}
			for (; s.children.length > 0;) s.removeChild(0);
		} else {
			let e = new I(s.view, B(s.orientation), s.size), t = f ? s.orthogonalSize : P.Invisible(s.orthogonalSize);
			c.addChild(e, t, u);
		}
		s.dispose();
		for (let e = 0; e < p.length; e++) c.resizeChild(e, p[e]);
		return o.view;
	}
	layout(e, t) {
		let [n, r] = this.root.orientation === "HORIZONTAL" ? [t, e] : [e, t];
		this.root.layout(n, r);
	}
	getNode(e, t = this.root, n = []) {
		if (e.length === 0) return [n, t];
		if (!(t instanceof L)) throw TypeError("Invalid location");
		let [r, ...i] = e;
		if (r < 0 || r >= t.children.length) throw Error("Invalid location");
		let a = t.children[r];
		return n.push(t), this.getNode(i, a, n);
	}
}, it = Object.keys({
	disableAutoResizing: void 0,
	proportionalLayout: void 0,
	orientation: void 0,
	hideBorders: void 0,
	className: void 0
}), at = class extends h {
	get element() {
		return this._element;
	}
	get disableResizing() {
		return this._disableResizing;
	}
	set disableResizing(e) {
		this._disableResizing = e;
	}
	constructor(e, t = !1) {
		super(), this._lastWidth = -1, this._lastHeight = -1, this._disableResizing = t, this._element = e, this.addDisposables(E(this._element, (e) => {
			if (this.isDisposed || this.disableResizing || !this._element.offsetParent || !fe(this._element)) return;
			let t = Math.round(e.contentRect.width), n = Math.round(e.contentRect.height);
			(t !== this._lastWidth || n !== this._lastHeight) && (this._lastWidth = t, this._lastHeight = n, this.layout(t, n));
		}));
	}
	layoutFromElement() {
		if (this.disableResizing || !this._element.offsetParent || !fe(this._element)) return;
		let e = Math.round(this._element.clientWidth), t = Math.round(this._element.clientHeight);
		e !== 0 && t !== 0 && this.layout(e, t);
	}
}, ot = Ue();
function st(e) {
	switch (e) {
		case "left": return "left";
		case "right": return "right";
		case "above": return "top";
		case "below": return "bottom";
		default: return "center";
	}
}
var ct = class extends at {
	get id() {
		return this._id;
	}
	get size() {
		return this._groups.size;
	}
	get groups() {
		return Array.from(this._groups.values()).map((e) => e.value);
	}
	get width() {
		return this.gridview.width;
	}
	get height() {
		return this.gridview.height;
	}
	get minimumHeight() {
		return this.gridview.minimumHeight;
	}
	get maximumHeight() {
		return this.gridview.maximumHeight;
	}
	get minimumWidth() {
		return this.gridview.minimumWidth;
	}
	get maximumWidth() {
		return this.gridview.maximumWidth;
	}
	get activeGroup() {
		return this._activeGroup;
	}
	get locked() {
		return this.gridview.locked;
	}
	set locked(e) {
		this.gridview.locked = e;
	}
	constructor(e, t) {
		super(document.createElement("div"), t.disableAutoResizing), this._id = ot.next(), this._groups = /* @__PURE__ */ new Map(), this._onDidRemove = new C(), this.onDidRemove = this._onDidRemove.event, this._onDidAdd = new C(), this.onDidAdd = this._onDidAdd.event, this._onDidMaximizedChange = new C(), this.onDidMaximizedChange = this._onDidMaximizedChange.event, this._onDidActiveChange = new C(), this.onDidActiveChange = this._onDidActiveChange.event, this._bufferOnDidLayoutChange = new ee(), this.onDidLayoutChange = _.map(this._bufferOnDidLayoutChange.onEvent, (e) => ({ reasons: e })), this._onDidViewVisibilityChangeMicroTaskQueue = new ee(), this.onDidViewVisibilityChangeMicroTaskQueue = this._onDidViewVisibilityChangeMicroTaskQueue.onEvent, this.element.style.height = "100%", this.element.style.width = "100%", this._classNames = new xe(this.element), this._classNames.setClassNames(t.className ?? ""), e.appendChild(this.element), this.gridview = new rt(!!t.proportionalLayout, t.styles, t.orientation, t.locked, t.margin), this.gridview.locked = !!t.locked, this.element.appendChild(this.gridview.element), this.layout(0, 0, !0), this.addDisposables(this.gridview.onDidMaximizedNodeChange((e) => {
			this._onDidMaximizedChange.fire({
				panel: e.view,
				isMaximized: e.isMaximized
			});
		}), this.gridview.onDidViewVisibilityChange(() => this._onDidViewVisibilityChangeMicroTaskQueue.fire()), this.onDidViewVisibilityChangeMicroTaskQueue(() => {
			this.forceRelayout();
		}), m.from(() => {
			this.element.remove();
		}), this.gridview.onDidChange(() => {
			this._bufferOnDidLayoutChange.fire("geometry");
		}), _.any(this.onDidAdd, this.onDidRemove)(() => {
			this._bufferOnDidLayoutChange.fire("structure");
		}), this.onDidActiveChange(() => {
			this._bufferOnDidLayoutChange.fire("activePanel");
		}), this.onDidMaximizedChange(() => {
			this._bufferOnDidLayoutChange.fire("geometry");
		}), this._onDidMaximizedChange, this._onDidViewVisibilityChangeMicroTaskQueue, this._bufferOnDidLayoutChange);
	}
	setVisible(e, t) {
		this.gridview.setViewVisible(R(e.element), t), this._bufferOnDidLayoutChange.fire("geometry");
	}
	isVisible(e) {
		return this.gridview.isViewVisible(R(e.element));
	}
	updateOptions(e) {
		"proportionalLayout" in e && (this.gridview.proportionalLayout = e.proportionalLayout ?? !0), e.orientation && (this.gridview.orientation = e.orientation), "styles" in e, "disableAutoResizing" in e && (this.disableResizing = e.disableAutoResizing ?? !1), "locked" in e && (this.locked = e.locked ?? !1), "margin" in e && (this.gridview.margin = e.margin ?? 0), "className" in e && this._classNames.setClassNames(e.className ?? "");
	}
	maximizeGroup(e) {
		this.gridview.maximizeView(e), this.doSetGroupActive(e);
	}
	isMaximizedGroup(e) {
		return this.gridview.maximizedView() === e;
	}
	exitMaximizedGroup() {
		this.gridview.exitMaximizedView();
	}
	hasMaximizedGroup() {
		return this.gridview.hasMaximizedView();
	}
	doAddGroup(e, t = [0], n, r = this.gridview) {
		r.addView(e, n ?? P.Distribute, t), this._onDidAdd.fire(e);
	}
	doRemoveGroup(e, t) {
		if (!this._groups.has(e.id)) throw Error("invalid operation");
		let n = this._groups.get(e.id), r = this.gridview.remove(e, P.Distribute);
		if (n && !t?.skipDispose && (n.disposable.dispose(), n.value.dispose(), this._groups.delete(e.id), this._onDidRemove.fire(e)), !t?.skipActive && this._activeGroup === e) {
			let e = Array.from(this._groups.values());
			this.doSetGroupActive(e.length > 0 ? e[0].value : void 0);
		}
		return r;
	}
	getPanel(e) {
		return this._groups.get(e)?.value;
	}
	doSetGroupActive(e) {
		this._activeGroup !== e && (this._activeGroup && this._activeGroup.setActive(!1), e && e.setActive(!0), this._activeGroup = e, this._onDidActiveChange.fire(e));
	}
	removeGroup(e) {
		this.doRemoveGroup(e);
	}
	activateNext(e) {
		if (e ??= {}, !e.group) {
			if (!this.activeGroup) return;
			e.group = this.activeGroup;
		}
		let t = R(e.group.element), n = this.gridview.next(t)?.view;
		this.doSetGroupActive(n);
	}
	activatePrevious(e) {
		if (e ??= {}, !e.group) {
			if (!this.activeGroup) return;
			e.group = this.activeGroup;
		}
		let t = R(e.group.element), n = this.gridview.previous(t)?.view;
		this.doSetGroupActive(n);
	}
	forceRelayout() {
		this.layout(this.width, this.height, !0);
	}
	layout(e, t, n) {
		(n || e !== this.width || t !== this.height) && (this.gridview.element.style.height = `${t}px`, this.gridview.element.style.width = `${e}px`, this.gridview.layout(e, t));
	}
	dispose() {
		this._onDidActiveChange.dispose(), this._onDidAdd.dispose(), this._onDidRemove.dispose();
		for (let e of this.groups) e.dispose();
		this.gridview.dispose(), super.dispose();
	}
};
function lt(e) {
	"@babel/helpers - typeof";
	return lt = typeof Symbol == "function" && typeof Symbol.iterator == "symbol" ? function(e) {
		return typeof e;
	} : function(e) {
		return e && typeof Symbol == "function" && e.constructor === Symbol && e !== Symbol.prototype ? "symbol" : typeof e;
	}, lt(e);
}
function ut(e, t) {
	if (lt(e) != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (lt(r) != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
function dt(e) {
	var t = ut(e, "string");
	return lt(t) == "symbol" ? t : t + "";
}
function ft(e, t, n) {
	return (t = dt(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function pt(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function V(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? pt(Object(n), !0).forEach(function(t) {
			ft(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : pt(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
function mt(e, t) {
	return e === "center" ? `Tab into ${t}` : `Split ${e} of ${t}`;
}
function ht(e, t) {
	return e === "center" ? `docked into ${t}` : `split ${e} of ${t}`;
}
var gt = {
	panelOpened: (e) => `${e} opened`,
	panelClosed: (e) => `${e} closed`,
	groupMaximized: (e) => `${e} maximized`,
	groupRestored: (e) => `${e} restored`,
	groupFloated: (e) => `${e} floated`,
	groupDocked: (e) => `${e} docked`,
	groupPoppedOut: (e) => `${e} opened in a new window`,
	closeTab: (e) => `Close ${e}`,
	closeTabPlain: () => "Close",
	movePickTarget: (e, t, n, r) => `Moving ${e}. Target ${t}, ${n} of ${r}. Enter to choose where, Escape to cancel.`,
	movePickEdge: (e, t) => `${mt(e, t)}. Arrows to change, Enter to confirm, Escape to go back.`,
	moveCommitted: (e, t, n) => `${e} ${ht(n, t)}.`,
	moveCancelled: () => "Move cancelled.",
	moveNotAllowed: () => "That move is not allowed.",
	moveFloated: (e) => `${e} floated.`
};
function _t(e) {
	return e ? V(V({}, gt), e) : gt;
}
var vt = class {
	get minimumSize() {
		return this.component.minimumSize;
	}
	get maximumSize() {
		return this.component.maximumSize;
	}
	get width() {
		return this.component.width;
	}
	get height() {
		return this.component.height;
	}
	get length() {
		return this.component.length;
	}
	get orientation() {
		return this.component.orientation;
	}
	get panels() {
		return this.component.panels;
	}
	get onDidLayoutFromJSON() {
		return this.component.onDidLayoutFromJSON;
	}
	get onDidLayoutChange() {
		return this.component.onDidLayoutChange;
	}
	get onDidAddView() {
		return this.component.onDidAddView;
	}
	get onDidRemoveView() {
		return this.component.onDidRemoveView;
	}
	constructor(e) {
		this.component = e;
	}
	removePanel(e, t) {
		this.component.removePanel(e, t);
	}
	focus() {
		this.component.focus();
	}
	getPanel(e) {
		return this.component.getPanel(e);
	}
	layout(e, t) {
		return this.component.layout(e, t);
	}
	addPanel(e) {
		return this.component.addPanel(e);
	}
	movePanel(e, t) {
		this.component.movePanel(e, t);
	}
	fromJSON(e) {
		this.component.fromJSON(e);
	}
	toJSON() {
		return this.component.toJSON();
	}
	clear() {
		this.component.clear();
	}
	updateOptions(e) {
		this.component.updateOptions(e);
	}
	dispose() {
		this.component.dispose();
	}
}, yt = class {
	get minimumSize() {
		return this.component.minimumSize;
	}
	get maximumSize() {
		return this.component.maximumSize;
	}
	get width() {
		return this.component.width;
	}
	get height() {
		return this.component.height;
	}
	get panels() {
		return this.component.panels;
	}
	get onDidLayoutChange() {
		return this.component.onDidLayoutChange;
	}
	get onDidLayoutFromJSON() {
		return this.component.onDidLayoutFromJSON;
	}
	get onDidAddView() {
		return this.component.onDidAddView;
	}
	get onDidRemoveView() {
		return this.component.onDidRemoveView;
	}
	get onDidDrop() {
		return this.component.onDidDrop;
	}
	get onUnhandledDragOver() {
		return this.component.onUnhandledDragOver;
	}
	constructor(e) {
		this.component = e;
	}
	removePanel(e) {
		this.component.removePanel(e);
	}
	getPanel(e) {
		return this.component.getPanel(e);
	}
	movePanel(e, t) {
		this.component.movePanel(e, t);
	}
	focus() {
		this.component.focus();
	}
	layout(e, t) {
		this.component.layout(e, t);
	}
	addPanel(e) {
		return this.component.addPanel(e);
	}
	fromJSON(e) {
		this.component.fromJSON(e);
	}
	toJSON() {
		return this.component.toJSON();
	}
	clear() {
		this.component.clear();
	}
	updateOptions(e) {
		this.component.updateOptions(e);
	}
	dispose() {
		this.component.dispose();
	}
}, bt = class {
	get width() {
		return this.component.width;
	}
	get height() {
		return this.component.height;
	}
	get minimumHeight() {
		return this.component.minimumHeight;
	}
	get maximumHeight() {
		return this.component.maximumHeight;
	}
	get minimumWidth() {
		return this.component.minimumWidth;
	}
	get maximumWidth() {
		return this.component.maximumWidth;
	}
	get onDidLayoutChange() {
		return this.component.onDidLayoutChange;
	}
	get onDidAddPanel() {
		return this.component.onDidAddGroup;
	}
	get onDidRemovePanel() {
		return this.component.onDidRemoveGroup;
	}
	get onDidActivePanelChange() {
		return this.component.onDidActiveGroupChange;
	}
	get onDidLayoutFromJSON() {
		return this.component.onDidLayoutFromJSON;
	}
	get panels() {
		return this.component.groups;
	}
	get orientation() {
		return this.component.orientation;
	}
	set orientation(e) {
		this.component.updateOptions({ orientation: e });
	}
	constructor(e) {
		this.component = e;
	}
	focus() {
		this.component.focus();
	}
	layout(e, t, n = !1) {
		this.component.layout(e, t, n);
	}
	addPanel(e) {
		return this.component.addPanel(e);
	}
	removePanel(e, t) {
		this.component.removePanel(e, t);
	}
	movePanel(e, t) {
		this.component.movePanel(e, t);
	}
	getPanel(e) {
		return this.component.getPanel(e);
	}
	fromJSON(e) {
		return this.component.fromJSON(e);
	}
	toJSON() {
		return this.component.toJSON();
	}
	clear() {
		this.component.clear();
	}
	updateOptions(e) {
		this.component.updateOptions(e);
	}
	dispose() {
		this.component.dispose();
	}
}, xt = class {
	get id() {
		return this.component.id;
	}
	get width() {
		return this.component.width;
	}
	get height() {
		return this.component.height;
	}
	get minimumHeight() {
		return this.component.minimumHeight;
	}
	get maximumHeight() {
		return this.component.maximumHeight;
	}
	get minimumWidth() {
		return this.component.minimumWidth;
	}
	get maximumWidth() {
		return this.component.maximumWidth;
	}
	get size() {
		return this.component.size;
	}
	get tabGroupColors() {
		return this.component.tabGroupColorPalette.entries();
	}
	get totalPanels() {
		return this.component.totalPanels;
	}
	get onDidActiveGroupChange() {
		return this.component.onDidActiveGroupChange;
	}
	get onDidAddGroup() {
		return this.component.onDidAddGroup;
	}
	get onDidRemoveGroup() {
		return this.component.onDidRemoveGroup;
	}
	get onDidActivePanelChange() {
		return this.component.onDidActivePanelChange;
	}
	get onDidPanelPinnedChange() {
		return this.component.onDidPanelPinnedChange;
	}
	get onDidAddPanel() {
		return this.component.onDidAddPanel;
	}
	get onDidRemovePanel() {
		return this.component.onDidRemovePanel;
	}
	get onDidMovePanel() {
		return this.component.onDidMovePanel;
	}
	get onDidLayoutFromJSON() {
		return this.component.onDidLayoutFromJSON;
	}
	get onDidLayoutChange() {
		return this.component.onDidLayoutChange;
	}
	get onDidDrop() {
		return this.component.onDidDrop;
	}
	get onWillDrop() {
		return this.component.onWillDrop;
	}
	get onWillMutateLayout() {
		return this.component.onWillMutateLayout;
	}
	get onDidMutateLayout() {
		return this.component.onDidMutateLayout;
	}
	get onWillShowOverlay() {
		return this.component.onWillShowOverlay;
	}
	get onWillDragGroup() {
		return this.component.onWillDragGroup;
	}
	get onWillDragPanel() {
		return this.component.onWillDragPanel;
	}
	get onUnhandledDragOver() {
		return this.component.onUnhandledDragOver;
	}
	get dndCapabilities() {
		return this.component.dndCapabilities;
	}
	get onDidPopoutGroupSizeChange() {
		return this.component.onDidPopoutGroupSizeChange;
	}
	get onDidPopoutGroupPositionChange() {
		return this.component.onDidPopoutGroupPositionChange;
	}
	get onDidAddPopoutGroup() {
		return this.component.onDidAddPopoutGroup;
	}
	get onDidRemovePopoutGroup() {
		return this.component.onDidRemovePopoutGroup;
	}
	get onDidOpenPopoutWindowFail() {
		return this.component.onDidOpenPopoutWindowFail;
	}
	get onWillClosePopoutWindow() {
		return this.component.onWillClosePopoutWindow;
	}
	getPopouts() {
		return this.component.getPopouts();
	}
	get onDidCreateTabGroup() {
		return this.component.onDidCreateTabGroup;
	}
	get onDidDestroyTabGroup() {
		return this.component.onDidDestroyTabGroup;
	}
	get onDidAddPanelToTabGroup() {
		return this.component.onDidAddPanelToTabGroup;
	}
	get onDidRemovePanelFromTabGroup() {
		return this.component.onDidRemovePanelFromTabGroup;
	}
	get onDidTabGroupChange() {
		return this.component.onDidTabGroupChange;
	}
	get onDidTabGroupCollapsedChange() {
		return this.component.onDidTabGroupCollapsedChange;
	}
	get panels() {
		return this.component.panels;
	}
	get groups() {
		return this.component.groups;
	}
	adjacentGroupInDirection(e, t) {
		return this.component.adjacentGroupInDirection(e, t);
	}
	get activePanel() {
		return this.component.activePanel;
	}
	get activeGroup() {
		return this.component.activeGroup;
	}
	get messages() {
		return _t(this.component.options.messages);
	}
	constructor(e) {
		this.component = e;
	}
	focus() {
		this.component.focus();
	}
	getPanel(e) {
		return this.component.getGroupPanel(e);
	}
	layout(e, t, n = !1) {
		this.component.layout(e, t, n);
	}
	addPanel(e) {
		return this.component.withOrigin("api", () => this.component.addPanel(e));
	}
	removePanel(e, t) {
		this.component.withOrigin("api", () => this.component.removePanel(e, t));
	}
	addGroup(e) {
		return this.component.withOrigin("api", () => this.component.addGroup(e));
	}
	serializeGroup(e) {
		return this.component.serializeGroup(e);
	}
	addGroupFromJSON(e, t) {
		return this.component.withOrigin("api", () => this.component.addGroupFromJSON(e, t));
	}
	addPanelFromJSON(e, t) {
		return this.component.withOrigin("api", () => this.component.addPanelFromJSON(e, t));
	}
	closeAllGroups() {
		return this.component.withOrigin("api", () => this.component.closeAllGroups());
	}
	removeGroup(e) {
		this.component.withOrigin("api", () => this.component.removeGroup(e));
	}
	getGroup(e) {
		return this.component.getPanel(e);
	}
	addFloatingGroup(e, t) {
		return this.component.withOrigin("api", () => this.component.addFloatingGroup(e, t));
	}
	fromJSON(e, t) {
		this.component.withOrigin("api", () => this.component.fromJSON(e, t));
	}
	toJSON() {
		return this.component.toJSON();
	}
	clear() {
		this.component.withOrigin("api", () => this.component.clear());
	}
	undo() {
		this.component.undo();
	}
	redo() {
		this.component.redo();
	}
	get canUndo() {
		return this.component.canUndo;
	}
	get canRedo() {
		return this.component.canRedo;
	}
	clearHistory() {
		this.component.clearHistory();
	}
	get onDidChangeHistory() {
		return this.component.onDidChangeHistory;
	}
	get smartGuidesEnabled() {
		return this.component.smartGuidesEnabled;
	}
	setSmartGuidesEnabled(e) {
		this.component.setSmartGuidesEnabled(e);
	}
	updateSmartGuidesOptions(e) {
		this.component.updateSmartGuidesOptions(e);
	}
	get onDidSnapFloat() {
		return this.component.onDidSnapFloat;
	}
	get onDidSnapTogether() {
		return this.component.onDidSnapTogether;
	}
	get popoutRestorationPromise() {
		return this.component.popoutRestorationPromise;
	}
	activateNext(e) {
		this.component.activateNext(e);
	}
	activatePrevious(e) {
		this.component.activatePrevious(e);
	}
	moveToNext(e) {
		this.activateNext(e);
	}
	moveToPrevious(e) {
		this.activatePrevious(e);
	}
	maximizeGroup(e) {
		this.component.withOrigin("api", () => this.component.maximizeGroup(e.group));
	}
	hasMaximizedGroup() {
		return this.component.hasMaximizedGroup();
	}
	exitMaximizedGroup() {
		this.component.withOrigin("api", () => this.component.exitMaximizedGroup());
	}
	get onDidMaximizedGroupChange() {
		return this.component.onDidMaximizedGroupChange;
	}
	addPopoutGroup(e, t) {
		return this.component.withOrigin("api", () => this.component.addPopoutGroup(e, t));
	}
	addEdgeGroup(e, t) {
		return this.component.addEdgeGroup(e, t);
	}
	revealEdgeGroupWithData(e, t, n) {
		this.component.revealEdgeGroupWithData(e, t, n);
	}
	getEdgeGroup(e) {
		return this.component.getEdgeGroup(e);
	}
	setEdgeGroupVisible(e, t) {
		this.component.setEdgeGroupVisible(e, t);
	}
	isEdgeGroupVisible(e) {
		return this.component.isEdgeGroupVisible(e);
	}
	removeEdgeGroup(e) {
		this.component.removeEdgeGroup(e);
	}
	pinEdgeGroup(e) {
		this.component.pinEdgeGroup(e);
	}
	autoHideEdgeGroup(e) {
		this.component.autoHideEdgeGroup(e);
	}
	peekEdgeGroup(e, t) {
		this.component.peekEdgeGroup(e, t);
	}
	updateOptions(e) {
		this.component.updateOptions(e);
	}
	_getGroupModel(e) {
		let t = this.component.getPanel(e);
		if (!t) throw Error(`dockview: group '${e}' not found`);
		return t.model;
	}
	createTabGroup(e) {
		let t = this._getGroupModel(e.groupId);
		return this.component.withOrigin("api", () => t.createTabGroup({
			label: e.label,
			color: e.color,
			componentParams: e.componentParams
		}));
	}
	dissolveTabGroup(e) {
		let t = this._getGroupModel(e.groupId);
		this.component.withOrigin("api", () => t.dissolveTabGroup(e.tabGroupId));
	}
	addPanelToTabGroup(e) {
		let t = this._getGroupModel(e.groupId);
		this.component.withOrigin("api", () => t.addPanelToTabGroup(e.tabGroupId, e.panelId, e.index));
	}
	removePanelFromTabGroup(e) {
		let t = this._getGroupModel(e.groupId);
		this.component.withOrigin("api", () => t.removePanelFromTabGroup(e.panelId));
	}
	getTabGroups(e) {
		let t = this._getGroupModel(e.groupId);
		return e.order === "tab" ? t.getTabGroupsInTabOrder() : t.getTabGroups();
	}
	getTabGroupForPanel(e) {
		return this._getGroupModel(e.groupId).getTabGroupForPanel(e.panelId);
	}
	moveTabGroup(e) {
		this._getGroupModel(e.groupId).moveTabGroup(e.tabGroupId, e.index);
	}
	dispose() {
		this.component.dispose();
	}
}, St = class extends h {
	constructor(e, t) {
		super(), this.element = e, this.callbacks = t, this.target = null, this.registerListeners();
	}
	onDragEnter(e) {
		this.target = e.target, this.callbacks.onDragEnter(e);
	}
	onDragOver(e) {
		e.preventDefault(), this.callbacks.onDragOver && this.callbacks.onDragOver(e);
	}
	onDragLeave(e) {
		this.target === e.target && (this.target = null, this.callbacks.onDragLeave(e));
	}
	onDragEnd(e) {
		this.target = null, this.callbacks.onDragEnd(e);
	}
	onDrop(e) {
		this.callbacks.onDrop(e);
	}
	registerListeners() {
		this.addDisposables(w(this.element, "dragenter", (e) => {
			this.onDragEnter(e);
		}, !0)), this.addDisposables(w(this.element, "dragover", (e) => {
			this.onDragOver(e);
		}, !0)), this.addDisposables(w(this.element, "dragleave", (e) => {
			this.onDragLeave(e);
		})), this.addDisposables(w(this.element, "dragend", (e) => {
			this.onDragEnd(e);
		})), this.addDisposables(w(this.element, "drop", (e) => {
			this.onDrop(e);
		}));
	}
}, Ct = {
	value: 50,
	type: "percentage"
}, wt = 100, Tt = 100;
function Et() {
	let e = document.createElement("div");
	e.className = "dv-drop-target-dropzone";
	let t = document.createElement("div");
	return t.className = "dv-drop-target-selection", e.appendChild(t), {
		dropzone: e,
		selection: t
	};
}
function Dt(e, t, n, r) {
	let i = r?.smallWidthBoundary ?? wt, a = r?.smallHeightBoundary ?? Tt, o = t < i, s = n < a, c = e === "left", l = e === "right", u = e === "top", d = e === "bottom", f = !o && l, p = !o && c, m = !s && u, h = !s && d, g = 1, _ = r?.size ?? Ct;
	return _.type === "percentage" ? g = M(_.value, 0, 100) / 100 : ((f || p) && (g = M(_.value, 0, t) / t), (m || h) && (g = M(_.value, 0, n) / n)), {
		isSmallX: o,
		isSmallY: s,
		isLeft: c,
		isRight: l,
		isTop: u,
		isBottom: d,
		rightClass: f,
		leftClass: p,
		topClass: m,
		bottomClass: h,
		size: g
	};
}
function Ot(e, t, n, r, i) {
	let a = Dt(t, n, r, i), { rightClass: o, leftClass: s, topClass: c, bottomClass: l, size: u } = a, d = {
		top: "0px",
		left: "0px",
		width: "100%",
		height: "100%"
	};
	o ? (d.left = `${100 * (1 - u)}%`, d.width = `${100 * u}%`) : s ? d.width = `${100 * u}%` : c ? d.height = `${100 * u}%` : l && (d.top = `${100 * (1 - u)}%`, d.height = `${100 * u}%`), a.isSmallX && a.isLeft && (d.width = "4px"), a.isSmallX && a.isRight && (d.left = `${n - 4}px`, d.width = "4px"), a.isSmallY && a.isTop && (d.height = "4px"), a.isSmallY && a.isBottom && (d.top = `${r - 4}px`, d.height = "4px"), e.style.top = d.top, e.style.left = d.left, e.style.width = d.width, e.style.height = d.height, e.style.visibility = "visible", e.style.transform && e.style.transform !== "" || (e.style.transform = "translate3d(0, 0, 0)");
	let f = a.isSmallX && (a.isLeft || a.isRight) || a.isSmallY && (a.isTop || a.isBottom);
	k(e, "dv-drop-target-small-vertical", a.isSmallY), k(e, "dv-drop-target-small-horizontal", a.isSmallX), k(e, "dv-drop-target-selection-line", f), k(e, "dv-drop-target-left", a.isLeft), k(e, "dv-drop-target-right", a.isRight), k(e, "dv-drop-target-top", a.isTop), k(e, "dv-drop-target-bottom", a.isBottom), k(e, "dv-drop-target-center", t === "center");
}
function kt(e, t) {
	let n = `${Math.round(t.top)}px`, r = `${Math.round(t.left)}px`, i = `${Math.round(t.width)}px`, a = `${Math.round(t.height)}px`;
	return e.style.top !== n || e.style.left !== r || e.style.width !== i || e.style.height !== a;
}
function At(e, t) {
	e.style.top = `${Math.round(t.top)}px`, e.style.left = `${Math.round(t.left)}px`, e.style.width = `${Math.round(t.width)}px`, e.style.height = `${Math.round(t.height)}px`, e.style.visibility = "visible", e.style.transform && e.style.transform !== "" || (e.style.transform = "translate3d(0, 0, 0)");
}
function jt(e) {
	let t = Dt(e.quadrant, e.width, e.height, e.overlayModel), { rightClass: n, leftClass: r, topClass: i, bottomClass: a, size: o } = t, s = e.outlineElement.getBoundingClientRect(), c = e.targetModel.getElements(void 0, e.outlineElement), l = c.root, u = c.overlay, d = l.getBoundingClientRect(), f = s.top - d.top, p = s.left - d.left, m = {
		top: f,
		left: p,
		width: e.width,
		height: e.height
	};
	return n ? (m.left = p + e.width * (1 - o), m.width = e.width * o) : r ? m.width = e.width * o : i ? m.height = e.height * o : a && (m.top = f + e.height * (1 - o), m.height = e.height * o), t.isSmallX && t.isLeft && (m.width = 4), t.isSmallX && t.isRight && (m.left = p + e.width - 4, m.width = 4), t.isSmallY && t.isTop && (m.height = 4), t.isSmallY && t.isBottom && (m.top = f + e.height - 4, m.height = 4), kt(u, m) ? (At(u, m), u.className = `dv-drop-target-anchor${e.className ? ` ${e.className}` : ""}`, k(u, "dv-drop-target-left", t.isLeft), k(u, "dv-drop-target-right", t.isRight), k(u, "dv-drop-target-top", t.isTop), k(u, "dv-drop-target-bottom", t.isBottom), k(u, "dv-drop-target-anchor-line", t.isSmallX && (t.isLeft || t.isRight) || t.isSmallY && (t.isTop || t.isBottom)), k(u, "dv-drop-target-center", e.quadrant === "center"), c.changed && (k(u, "dv-drop-target-anchor-container-changed", !0), setTimeout(() => {
		k(u, "dv-drop-target-anchor-container-changed", !1);
	}, 10)), {
		boundsChanged: !0,
		targetChanged: c.changed
	}) : {
		boundsChanged: !1,
		targetChanged: c.changed
	};
}
var Mt = class extends v {
	get nativeEvent() {
		return this.options.nativeEvent;
	}
	get position() {
		return this.options.position;
	}
	get edge() {
		return !!this.options.edge;
	}
	get edgeGroup() {
		return !!this.options.edgeGroup;
	}
	constructor(e) {
		super(), this.options = e;
	}
};
function Nt(e) {
	switch (e) {
		case "above": return "top";
		case "below": return "bottom";
		case "left": return "left";
		case "right": return "right";
		case "within": return "center";
		default: throw Error(`invalid direction '${e}'`);
	}
}
function Pt(e) {
	switch (e) {
		case "top": return "above";
		case "bottom": return "below";
		case "left": return "left";
		case "right": return "right";
		case "center": return "within";
		default: throw Error(`invalid position '${e}'`);
	}
}
var Ft = {
	value: 20,
	type: "percentage"
}, It = class e extends h {
	get disabled() {
		return this._disabled;
	}
	set disabled(e) {
		this._disabled = e;
	}
	get state() {
		return this._state;
	}
	constructor(t, n) {
		super(), this.element = t, this.options = n, this._edge = !1, this._edgeGroup = !1, this._onDrop = new C(), this.onDrop = this._onDrop.event, this._onWillShowOverlay = new C(), this.onWillShowOverlay = this._onWillShowOverlay.event, this._disabled = !1, this._acceptedTargetZonesSet = new Set(this.options.acceptedTargetZones), this.dnd = new St(this.element, {
			onDragEnter: () => {
				var e, t;
				(e = (t = this.options).getOverrideTarget) == null || (e = e.call(t)) == null || e.getElements();
			},
			onDragOver: (t) => {
				var n, r;
				if (this._disabled) {
					this.clearOwnOverlay();
					return;
				}
				e.ACTUAL_TARGET = this;
				let i = (n = this.options).getOverrideTarget?.call(n);
				if (this._acceptedTargetZonesSet.size === 0) {
					this.clearOwnOverlay();
					return;
				}
				let a = (r = this.options).getOverlayOutline?.call(r) ?? this.element, o = a.offsetWidth, s = a.offsetHeight;
				if (o === 0 || s === 0) return;
				let c = a.getBoundingClientRect(), l = (t.clientX ?? 0) - c.left, u = (t.clientY ?? 0) - c.top, d = this.resolvePosition(l, u, o, s, t);
				if (this.isAlreadyUsed(t)) {
					this.removeDropTarget();
					return;
				}
				if (d === null) {
					this.clearOwnOverlay();
					return;
				}
				let f = d.position;
				if (!this.options.canDisplayOverlay(t, f)) {
					this.clearOwnOverlay();
					return;
				}
				let p = new Mt({
					nativeEvent: t,
					position: f,
					edge: d.edge,
					edgeGroup: d.edgeGroup
				});
				if (this._onWillShowOverlay.fire(p), p.defaultPrevented) this.clearOwnOverlay();
				else if (this.markAsUsed(t), d.edge) this.clearOwnOverlay(), this._state = f, this._edge = !0, this._edgeGroup = d.edgeGroup;
				else {
					if (this._edge = !1, this._edgeGroup = !1, !i && !this.targetElement) {
						let e = Et();
						this.targetElement = e.dropzone, this.overlayElement = e.selection, this._state = "center", a.classList.add("dv-drop-target"), a.append(this.targetElement);
					}
					this.toggleClasses(f, o, s), this._state = f;
				}
			},
			onDragLeave: () => {
				var e;
				let t = (e = this.options).getOverrideTarget?.call(e);
				if (t) {
					var n;
					this._state = void 0, this._edge = !1, this._edgeGroup = !1, (n = t.scheduleClear) == null || n.call(t);
				} else this.removeDropTarget();
			},
			onDragEnd: (t) => {
				var n;
				let r = (n = this.options).getOverrideTarget?.call(n);
				r && e.ACTUAL_TARGET === this && this._state && (t.stopPropagation(), this._onDrop.fire({
					position: this._state,
					nativeEvent: t,
					edge: this._edge,
					edgeGroup: this._edgeGroup
				})), this.removeDropTarget(), r?.clear();
			},
			onDrop: (e) => {
				var t, n;
				e.preventDefault();
				let r = this._state, i = this._edge, a = this._edgeGroup;
				this.removeDropTarget(), (t = (n = this.options).getOverrideTarget) == null || (t = t.call(n)) == null || t.clear(), r && (e.stopPropagation(), this._onDrop.fire({
					position: r,
					nativeEvent: e,
					edge: i,
					edgeGroup: a
				}));
			}
		}), this.addDisposables(this._onDrop, this._onWillShowOverlay, this.dnd);
	}
	setTargetZones(e) {
		this._acceptedTargetZonesSet = new Set(e);
	}
	setOverlayModel(e) {
		this.options.overlayModel = e;
	}
	dispose() {
		this.removeDropTarget(), super.dispose();
	}
	markAsUsed(t) {
		t[e.USED_EVENT_ID] = !0;
	}
	isAlreadyUsed(t) {
		let n = t[e.USED_EVENT_ID];
		return typeof n == "boolean" && n;
	}
	toggleClasses(e, t, n) {
		var r;
		let i = (r = this.options).getOverrideTarget?.call(r);
		if (i) {
			var a;
			jt({
				outlineElement: (a = this.options).getOverlayOutline?.call(a) ?? this.element,
				targetModel: i,
				quadrant: e,
				width: t,
				height: n,
				overlayModel: this.options.overlayModel,
				className: this.options.className
			});
		} else this.overlayElement && Ot(this.overlayElement, e, t, n, this.options.overlayModel);
	}
	resolvePosition(e, t, n, r, i) {
		var a;
		let o = (a = this.options).getPositionResolver?.call(a);
		if (o) {
			let a = o.resolve({
				x: e,
				y: t,
				width: n,
				height: r,
				zones: this._acceptedTargetZonesSet,
				event: i
			});
			return a ? {
				position: a.position,
				edge: !!a.edge,
				edgeGroup: !!a.edgeGroup
			} : null;
		}
		let s = this.calculateQuadrant(this._acceptedTargetZonesSet, e, t, n, r);
		return s ? {
			position: s,
			edge: !1,
			edgeGroup: !1
		} : null;
	}
	calculateQuadrant(e, t, n, r, i) {
		let a = this.options.overlayModel?.activationSize ?? Ft;
		return a.type === "percentage" ? Lt(e, t, n, r, i, a.value) : Rt(e, t, n, r, i, a.value);
	}
	clearOwnOverlay() {
		let e = this._state !== void 0;
		if (this.removeDropTarget(), e) {
			var t, n;
			(t = (n = this.options).getOverrideTarget) == null || (t = t.call(n)) == null || t.clear();
		}
	}
	removeDropTarget() {
		if (this._state = void 0, this._edge = !1, this._edgeGroup = !1, this.targetElement) {
			var e;
			(e = this.targetElement.parentElement) == null || e.classList.remove("dv-drop-target"), this.targetElement.remove(), this.targetElement = void 0, this.overlayElement = void 0;
		}
	}
	showOverlay(e) {
		var t, n;
		let r = (t = this.options).getOverrideTarget?.call(t), i = (n = this.options).getOverlayOutline?.call(n) ?? this.element, a = i.offsetWidth, o = i.offsetHeight;
		if (!r && !this.targetElement) {
			let e = Et();
			this.targetElement = e.dropzone, this.overlayElement = e.selection, i.classList.add("dv-drop-target"), i.append(this.targetElement);
		}
		this.toggleClasses(e, a, o), this._state = e;
	}
	clearOverlay() {
		var e, t;
		this.removeDropTarget(), (e = (t = this.options).getOverrideTarget) == null || (e = e.call(t)) == null || e.clear(), this._state = void 0;
	}
};
It.USED_EVENT_ID = "__dockview_droptarget_event_is_used__";
function Lt(e, t, n, r, i, a) {
	let o = 100 * t / r, s = 100 * n / i;
	return e.has("left") && o < a ? "left" : e.has("right") && o > 100 - a ? "right" : e.has("top") && s < a ? "top" : e.has("bottom") && s > 100 - a ? "bottom" : e.has("center") ? "center" : null;
}
function Rt(e, t, n, r, i, a) {
	let o = (e) => typeof a == "number" ? a : a[e];
	return e.has("left") && t < o("left") ? "left" : e.has("right") && t > r - o("right") ? "right" : e.has("top") && n < o("top") ? "top" : e.has("bottom") && n > i - o("bottom") ? "bottom" : e.has("center") ? "center" : null;
}
function zt(e, t, n) {
	O(t, "dv-dragged"), t.style.top = "-9999px", t.style.position = "absolute", (n?.owner ? ke(n.owner) : (n?.ownerDocument ?? document).body).appendChild(t), e.setDragImage(t, n?.x ?? 0, n?.y ?? 0), setTimeout(() => {
		D(t, "dv-dragged"), t.remove();
	}, 0);
}
var Bt = class e extends h {
	static getInstance() {
		return e._instance ??= new e(), e._instance;
	}
	constructor() {
		super(), this._targets = /* @__PURE__ */ new Set(), this._targetByElement = /* @__PURE__ */ new Map(), this._onDragStart = new C(), this.onDragStart = this._onDragStart.event, this._onDragMove = new C(), this.onDragMove = this._onDragMove.event, this._onDragEnd = new C(), this.onDragEnd = this._onDragEnd.event, this.addDisposables(this._onDragStart, this._onDragMove, this._onDragEnd);
	}
	get active() {
		return this._active;
	}
	registerTarget(e) {
		return this._targets.add(e), this._targetByElement.set(e.element, e), { dispose: () => {
			this._targets.delete(e), this._targetByElement.get(e.element) === e && this._targetByElement.delete(e.element), this._currentTarget === e && (this._currentTarget = void 0);
		} };
	}
	beginDrag(e) {
		this._active && this.cancel();
		let { pointerEvent: t, source: n } = e, r = e.getData();
		this._active = {
			pointerId: t.pointerId,
			startX: t.clientX,
			startY: t.clientY,
			source: n
		}, this._lastPointerEvent = t, this._onDragMoveCallback = e.onDragMove, this._onDragEndCallback = e.onDragEnd, this._dataDisposable = r, this._ghost = e.ghost, this._iframeShield = ve(n.ownerDocument ?? document), this._selectionShield = ye(n.ownerDocument ?? document);
		let i = {
			clientX: t.clientX,
			clientY: t.clientY,
			pointerEvent: t
		};
		this._onDragStart.fire(i);
		let a = n.ownerDocument?.defaultView ?? globalThis.window;
		this._moveListener = w(a, "pointermove", (e) => {
			e.pointerId === this._active?.pointerId && this._handleMove(e);
		}), this._upListener = w(a, "pointerup", (e) => {
			e.pointerId === this._active?.pointerId && this._handleEnd(e, !0);
		}), this._cancelListener = w(a, "pointercancel", (e) => {
			e.pointerId === this._active?.pointerId && this._handleEnd(e, !1);
		});
	}
	cancel() {
		var e, t;
		if (!this._active) return;
		let n = this._onDragEndCallback, r = this._lastPointerEvent;
		if ((e = this._currentTarget) == null || e.handleDragLeave(), this._teardown(), (t = this._dataDisposable) == null || t.dispose(), this._dataDisposable = void 0, r) {
			let e = {
				clientX: r.clientX,
				clientY: r.clientY,
				pointerEvent: r
			};
			n?.(e, !1), this._onDragEnd.fire(V(V({}, e), {}, { dropped: !1 }));
		}
	}
	_findTargetUnder(e, t) {
		let n = (this._active ? me(this._active.source) : document).elementsFromPoint(e, t);
		for (let e of n) {
			let t = e;
			for (; t;) {
				let e = this._targetByElement.get(t);
				if (e && !e.isHitTestTransparent?.call(e)) return e;
				t = t.parentElement;
			}
		}
	}
	_handleMove(e) {
		var t, n;
		this._lastPointerEvent = e, (t = this._ghost) == null || t.update(e.clientX, e.clientY);
		let r = {
			clientX: e.clientX,
			clientY: e.clientY,
			pointerEvent: e
		}, i = this._findTargetUnder(e.clientX, e.clientY);
		if (i !== this._currentTarget) {
			var a;
			(a = this._currentTarget) == null || a.handleDragLeave(), this._currentTarget = i;
		}
		i && i.handleDragOver(r), (n = this._onDragMoveCallback) == null || n.call(this, r), this._onDragMove.fire(r);
	}
	_handleEnd(e, t) {
		let n = {
			clientX: e.clientX,
			clientY: e.clientY,
			pointerEvent: e
		};
		try {
			if (t && this._currentTarget) this._currentTarget.handleDrop(n);
			else {
				var r;
				(r = this._currentTarget) == null || r.handleDragLeave();
			}
		} finally {
			let e = this._onDragEndCallback, r = this._dataDisposable;
			this._teardown(), this._dataDisposable = void 0, setTimeout(() => r?.dispose(), 0), e?.(n, t), this._onDragEnd.fire(V(V({}, n), {}, { dropped: t }));
		}
	}
	_teardown() {
		var e, t, n, r, i, a;
		this._currentTarget = void 0, this._active = void 0, this._lastPointerEvent = void 0, this._onDragMoveCallback = void 0, this._onDragEndCallback = void 0, (e = this._ghost) == null || e.dispose(), this._ghost = void 0, (t = this._iframeShield) == null || t.release(), this._iframeShield = void 0, (n = this._selectionShield) == null || n.release(), this._selectionShield = void 0, (r = this._moveListener) == null || r.dispose(), (i = this._upListener) == null || i.dispose(), (a = this._cancelListener) == null || a.dispose(), this._moveListener = void 0, this._upListener = void 0, this._cancelListener = void 0;
	}
}, Vt = {
	value: 20,
	type: "percentage"
}, Ht = class extends h {
	get disabled() {
		return this._disabled;
	}
	set disabled(e) {
		this._disabled = e, e && this._removeOverlay();
	}
	get state() {
		return this._state;
	}
	constructor(e, t) {
		super(), this.element = e, this.options = t, this._edge = !1, this._edgeGroup = !1, this._onDrop = new C(), this.onDrop = this._onDrop.event, this._onWillShowOverlay = new C(), this.onWillShowOverlay = this._onWillShowOverlay.event, this._disabled = !1, this._acceptedTargetZonesSet = new Set(t.acceptedTargetZones);
		let n = {
			element: this.element,
			handleDragOver: (e) => this._onDragOver(e),
			handleDragLeave: () => this._onDragLeave(),
			handleDrop: (e) => this._onDropEvent(e),
			isHitTestTransparent: t.isHitTestTransparent
		};
		this.addDisposables(this._onDrop, this._onWillShowOverlay, Bt.getInstance().registerTarget(n));
	}
	clearOverlay() {
		this._clearOwnOverlay();
	}
	setTargetZones(e) {
		this._acceptedTargetZonesSet = new Set(e);
	}
	setOverlayModel(e) {
		this.options.overlayModel = e;
	}
	dispose() {
		this._removeOverlay(), super.dispose();
	}
	_onDragOver(e) {
		var t, n;
		if (this._disabled) {
			this._clearOwnOverlay();
			return;
		}
		let r = (t = this.options).getOverrideTarget?.call(t);
		if (this._acceptedTargetZonesSet.size === 0) {
			this._clearOwnOverlay();
			return;
		}
		let i = (n = this.options).getOverlayOutline?.call(n) ?? this.element, a = i.offsetWidth, o = i.offsetHeight;
		if (a === 0 || o === 0) return;
		let s = i.getBoundingClientRect(), c = e.clientX - s.left, l = e.clientY - s.top, u = this._resolvePosition(c, l, a, o, e.pointerEvent);
		if (u === null) {
			this._clearOwnOverlay();
			return;
		}
		let d = u.position;
		if (!this.options.canDisplayOverlay(e.pointerEvent, d)) {
			this._clearOwnOverlay();
			return;
		}
		let f = new Mt({
			nativeEvent: e.pointerEvent,
			position: d,
			edge: u.edge,
			edgeGroup: u.edgeGroup
		});
		if (this._onWillShowOverlay.fire(f), f.defaultPrevented) this._clearOwnOverlay();
		else if (u.edge) this._clearOwnOverlay(), this._state = d, this._edge = !0, this._edgeGroup = u.edgeGroup;
		else if (this._edge = !1, this._edgeGroup = !1, r) jt({
			outlineElement: i,
			targetModel: r,
			quadrant: d,
			width: a,
			height: o,
			overlayModel: this.options.overlayModel,
			className: this.options.className
		}), this._state = d;
		else {
			if (!this._targetElement) {
				let e = Et();
				this._targetElement = e.dropzone, this._overlayElement = e.selection, this._state = "center", this.element.classList.add("dv-drop-target"), this.element.append(this._targetElement);
			}
			this._overlayElement && Ot(this._overlayElement, d, a, o, this.options.overlayModel), this._state = d;
		}
	}
	_onDragLeave() {
		var e;
		let t = (e = this.options).getOverrideTarget?.call(e);
		t ? (this._state = void 0, t.clear()) : this._removeOverlay();
	}
	_onDropEvent(e) {
		var t;
		let n = this._state, r = this._edge, i = this._edgeGroup, a = (t = this.options).getOverrideTarget?.call(t);
		this._removeOverlay(), a?.clear(), n && this._onDrop.fire({
			position: n,
			nativeEvent: e.pointerEvent,
			edge: r,
			edgeGroup: i
		});
	}
	_resolvePosition(e, t, n, r, i) {
		var a;
		let o = (a = this.options).getPositionResolver?.call(a);
		if (o) {
			let a = o.resolve({
				x: e,
				y: t,
				width: n,
				height: r,
				zones: this._acceptedTargetZonesSet,
				event: i
			});
			return a ? {
				position: a.position,
				edge: !!a.edge,
				edgeGroup: !!a.edgeGroup
			} : null;
		}
		let s = this._calculateQuadrant(e, t, n, r);
		return s ? {
			position: s,
			edge: !1,
			edgeGroup: !1
		} : null;
	}
	_calculateQuadrant(e, t, n, r) {
		let i = this.options.overlayModel?.activationSize ?? Vt;
		return i.type === "percentage" ? Lt(this._acceptedTargetZonesSet, e, t, n, r, i.value) : Rt(this._acceptedTargetZonesSet, e, t, n, r, i.value);
	}
	_clearOwnOverlay() {
		let e = this._state !== void 0;
		if (this._removeOverlay(), e) {
			var t, n;
			(t = (n = this.options).getOverrideTarget) == null || (t = t.call(n)) == null || t.clear();
		}
	}
	_removeOverlay() {
		if (this._edge = !1, this._edgeGroup = !1, this._targetElement) {
			var e;
			this._state = void 0, (e = this._targetElement.parentElement) == null || e.classList.remove("dv-drop-target"), this._targetElement.remove(), this._targetElement = void 0, this._overlayElement = void 0;
		} else this._state = void 0;
	}
}, Ut = 5, Wt = 250, Gt = 8, Kt = class extends h {
	constructor(e, t) {
		super(), this.element = e, this.options = t, this._disabled = !1, this._armed = !1, this._startX = 0, this._startY = 0, this._touchOnly = t.touchOnly ?? !0, this.addDisposables(w(this.element, "pointerdown", (e) => {
			this._onPointerDown(e);
		}));
	}
	setDisabled(e) {
		this._disabled = e, e && this._cancelPending();
	}
	setTouchOnly(e) {
		this._touchOnly !== e && (this._touchOnly = e, e && this._cancelPending());
	}
	_shouldHandle(e) {
		var t;
		return !(this._disabled || this._touchOnly && e.pointerType !== "touch" && e.pointerType !== "pen" || e.pointerType === "mouse" && e.button !== 0 || (t = this.options).isCancelled?.call(t, e));
	}
	_onPointerDown(e) {
		if (!this._shouldHandle(e)) return;
		this._cancelPending(), this._selectionShield = ye(this.element.ownerDocument ?? document), this._pendingPointerId = e.pointerId, this._startX = e.clientX, this._startY = e.clientY, this._startEvent = e;
		let t = e.pointerType === "touch" || e.pointerType === "pen", n = this.options.touchInitiationDelay, r = (typeof n == "function" ? n() : n) ?? Wt;
		this._armed = !t || r <= 0, t && r > 0 && Number.isFinite(r) && (this._armTimer = setTimeout(() => {
			this._armTimer = void 0, this._armed = !0;
		}, r));
		let i = this.options.threshold ?? Ut, a = this.options.pressTolerance, o = (typeof a == "function" ? a() : a) ?? Gt, s = this.element.ownerDocument?.defaultView ?? globalThis.window;
		this._pendingMoveListener = w(s, "pointermove", (e) => {
			if (e.pointerId !== this._pendingPointerId) return;
			let t = e.clientX - this._startX, n = e.clientY - this._startY, r = Math.hypot(t, n);
			this._armed ? r >= i && this._beginDrag(e) : r > o && this._beginDrag(e);
		}), this._pendingUpListener = w(s, "pointerup", (e) => {
			e.pointerId === this._pendingPointerId && this._cancelPending();
		}), this._pendingCancelListener = w(s, "pointercancel", (e) => {
			e.pointerId === this._pendingPointerId && this._cancelPending();
		});
	}
	cancelPending() {
		this._cancelPending();
	}
	_cancelPending() {
		var e, t, n, r;
		(e = this._selectionShield) == null || e.release(), this._selectionShield = void 0, this._pendingPointerId = void 0, this._armTimer !== void 0 && (clearTimeout(this._armTimer), this._armTimer = void 0), this._armed = !1, (t = this._pendingMoveListener) == null || t.dispose(), (n = this._pendingUpListener) == null || n.dispose(), (r = this._pendingCancelListener) == null || r.dispose(), this._pendingMoveListener = void 0, this._pendingUpListener = void 0, this._pendingCancelListener = void 0, this._startEvent = void 0;
	}
	_beginDrag(e) {
		var t, n, r;
		let i = this._startEvent ?? e;
		this._cancelPending();
		let a = i.defaultPrevented;
		if ((t = (n = this.options).onDragStart) == null || t.call(n, i), i.defaultPrevented && !a) return;
		let o = (r = this.options).createGhost?.call(r, i);
		Bt.getInstance().beginDrag({
			pointerEvent: e,
			source: this.element,
			getData: () => this.options.getData(i),
			ghost: o,
			onDragMove: this.options.onDragMove,
			onDragEnd: this.options.onDragEnd
		});
	}
	dispose() {
		this._cancelPending(), super.dispose();
	}
}, qt = class {
	constructor(e) {
		this._disposed = !1, this.element = e.element, this.offsetX = e.offsetX ?? 0, this.offsetY = e.offsetY ?? 0;
		let t = e.owner ? ke(e.owner) : document.body, n;
		pe(t) && typeof this.element.showPopover == "function" && (n = this.element.ownerDocument.createElement("div"), n.popover = "manual", Object.assign(n.style, {
			inset: "auto",
			margin: "0",
			padding: "0",
			border: "0",
			background: "transparent",
			color: "inherit",
			overflow: "visible"
		}), n.appendChild(this.element), this.element.style.pointerEvents = "none", this.element.style.transform = "none"), this.container = n ?? this.element;
		let r = this.container.style;
		r.position = "fixed", r.left = "0px", r.top = "0px", r.pointerEvents = "none", r.zIndex = "99999", r.opacity = String(e.opacity ?? .8), r.willChange = "transform", r.transform = `translate3d(${e.initialX - this.offsetX}px, ${e.initialY - this.offsetY}px, 0)`, t.appendChild(this.container), n?.showPopover();
	}
	update(e, t) {
		this._disposed || (this.container.style.transform = `translate3d(${e - this.offsetX}px, ${t - this.offsetY}px, 0)`);
	}
	dispose() {
		this._disposed || (this._disposed = !0, this.element.remove(), this.container !== this.element && this.container.remove());
	}
}, Jt = class extends h {
	constructor(e, t) {
		super(), this.el = e, this.opts = t, this._dataDisposable = new g(), this._pointerEventsDisposable = new g(), this._disabled = !!t.disabled, this.addDisposables(this._dataDisposable, this._pointerEventsDisposable, w(this.el, "dragstart", (e) => {
			var t, n, r, i;
			if (e.defaultPrevented || this._disabled || (t = this.opts).isCancelled?.call(t, e)) {
				e.preventDefault();
				return;
			}
			if ((n = (r = this.opts).onDragStart) == null || n.call(r, e), e.defaultPrevented) return;
			let a = ve(this.el.ownerDocument ?? document);
			this._pointerEventsDisposable.value = { dispose: () => a.release() }, this.el.classList.add("dv-dragged"), setTimeout(() => this.el.classList.remove("dv-dragged"), 0), this._dataDisposable.value = this.opts.getData(e);
			let o = (i = this.opts).createGhost?.call(i, e);
			if (o && e.dataTransfer && (zt(e.dataTransfer, o.element, {
				x: o.offsetX ?? 0,
				y: o.offsetY ?? 0,
				ownerDocument: this.el.ownerDocument ?? void 0,
				owner: this.el
			}), o.dispose)) {
				let e = o.dispose;
				setTimeout(() => e(), 0);
			}
			e.dataTransfer && (e.dataTransfer.effectAllowed = "move", e.dataTransfer.items.length === 0 && e.dataTransfer.setData("text/plain", ""));
		}), w(this.el, "dragend", (e) => {
			var t, n;
			this._pointerEventsDisposable.dispose(), setTimeout(() => this._dataDisposable.dispose(), 0), (t = (n = this.opts).onDragEnd) == null || t.call(n, e);
		}));
	}
	setDisabled(e) {
		this._disabled = e;
	}
	setTouchOnly(e) {}
	cancelPending() {}
}, Yt = class {
	constructor() {
		this.kind = "html5";
	}
	createDropTarget(e, t) {
		return new It(e, t);
	}
	createDragSource(e, t) {
		return new Jt(e, t);
	}
}, Xt = class {
	constructor() {
		this.kind = "pointer";
	}
	createDropTarget(e, t) {
		return new Ht(e, t);
	}
	createDragSource(e, t) {
		let n = t.createGhost ? (n) => {
			let r = t.createGhost(n);
			if (!r) return;
			let i = new qt({
				element: r.element,
				initialX: n.clientX,
				initialY: n.clientY,
				offsetX: r.offsetX,
				offsetY: r.offsetY,
				owner: e
			});
			if (r.dispose) {
				let e = i.dispose.bind(i), t = r.dispose;
				i.dispose = () => {
					e(), t();
				};
			}
			return i;
		} : void 0, r = new Kt(e, {
			getData: t.getData,
			isCancelled: t.isCancelled,
			onDragStart: t.onDragStart,
			onDragEnd: t.onDragEnd ? (e) => t.onDragEnd(e.pointerEvent) : void 0,
			createGhost: n,
			touchOnly: t.touchOnly,
			touchInitiationDelay: t.touchInitiationDelay,
			pressTolerance: t.pressTolerance,
			threshold: t.threshold
		});
		return t.disabled && r.setDisabled(!0), r;
	}
}, H = new Yt(), U = new Xt(), Zt = Object.keys({
	disableAutoResizing: void 0,
	disableDnd: void 0,
	className: void 0
}), Qt = class extends y {
	constructor(e, t, n, r) {
		super(), this.nativeEvent = e, this.position = t, this.getData = n, this.panel = r;
	}
}, $t = class extends v {
	constructor() {
		super();
	}
}, en = class extends h {
	get isFocused() {
		return this._isFocused;
	}
	get isActive() {
		return this._isActive;
	}
	get isVisible() {
		return this._isVisible;
	}
	get width() {
		return this._width;
	}
	get height() {
		return this._height;
	}
	constructor(e, t) {
		super(), this.id = e, this.component = t, this._isFocused = !1, this._isActive = !1, this._isVisible = !0, this._width = 0, this._height = 0, this._parameters = {}, this.panelUpdatesDisposable = new g(), this._onDidDimensionChange = new C(), this.onDidDimensionsChange = this._onDidDimensionChange.event, this._onDidChangeFocus = new C(), this.onDidFocusChange = this._onDidChangeFocus.event, this._onWillFocus = new C(), this.onWillFocus = this._onWillFocus.event, this._onDidVisibilityChange = new C(), this.onDidVisibilityChange = this._onDidVisibilityChange.event, this._onWillVisibilityChange = new C(), this.onWillVisibilityChange = this._onWillVisibilityChange.event, this._onDidActiveChange = new C(), this.onDidActiveChange = this._onDidActiveChange.event, this._onActiveChange = new C(), this.onActiveChange = this._onActiveChange.event, this._onDidParametersChange = new C(), this.onDidParametersChange = this._onDidParametersChange.event, this.addDisposables(this.onDidFocusChange((e) => {
			this._isFocused = e.isFocused;
		}), this.onDidActiveChange((e) => {
			this._isActive = e.isActive;
		}), this.onDidVisibilityChange((e) => {
			this._isVisible = e.isVisible;
		}), this.onDidDimensionsChange((e) => {
			this._width = e.width, this._height = e.height;
		}), this.panelUpdatesDisposable, this._onDidDimensionChange, this._onDidChangeFocus, this._onDidVisibilityChange, this._onDidActiveChange, this._onWillFocus, this._onActiveChange, this._onWillFocus, this._onWillVisibilityChange, this._onDidParametersChange);
	}
	getParameters() {
		return this._parameters;
	}
	initialize(e) {
		this.panelUpdatesDisposable.value = this._onDidParametersChange.event((t) => {
			this._parameters = t, e.update({ params: t });
		});
	}
	setVisible(e) {
		this._onWillVisibilityChange.fire({ isVisible: e });
	}
	setActive() {
		this._onActiveChange.fire();
	}
	updateParameters(e) {
		this._onDidParametersChange.fire(e);
	}
}, tn = class extends en {
	constructor(e, t) {
		super(e, t), this._onDidConstraintsChangeInternal = new C(), this.onDidConstraintsChangeInternal = this._onDidConstraintsChangeInternal.event, this._onDidConstraintsChange = new C({ replay: !0 }), this.onDidConstraintsChange = this._onDidConstraintsChange.event, this._onDidSizeChange = new C(), this.onDidSizeChange = this._onDidSizeChange.event, this.addDisposables(this._onDidConstraintsChangeInternal, this._onDidConstraintsChange, this._onDidSizeChange);
	}
	setConstraints(e) {
		this._onDidConstraintsChangeInternal.fire(e);
	}
	setSize(e) {
		this._onDidSizeChange.fire(e);
	}
}, nn = class extends tn {
	set pane(e) {
		this._pane = e;
	}
	constructor(e, t) {
		super(e, t), this._onDidExpansionChange = new C({ replay: !0 }), this.onDidExpansionChange = this._onDidExpansionChange.event, this._onMouseEnter = new C({}), this.onMouseEnter = this._onMouseEnter.event, this._onMouseLeave = new C({}), this.onMouseLeave = this._onMouseLeave.event, this.addDisposables(this._onDidExpansionChange, this._onMouseEnter, this._onMouseLeave);
	}
	setExpanded(e) {
		var t;
		(t = this._pane) == null || t.setExpanded(e);
	}
	get isExpanded() {
		return !!this._pane?.isExpanded();
	}
}, rn = class extends h {
	get element() {
		return this._element;
	}
	get width() {
		return this._width;
	}
	get height() {
		return this._height;
	}
	get params() {
		return this._params?.params;
	}
	constructor(e, t, n) {
		super(), this.id = e, this.component = t, this.api = n, this._height = 0, this._width = 0, this._element = document.createElement("div"), this._element.tabIndex = -1, this._element.style.outline = "none", this._element.style.height = "100%", this._element.style.width = "100%", this._element.style.overflow = "hidden";
		let r = ne(this._element);
		this.addDisposables(this.api, r.onDidFocus(() => {
			this.api._onDidChangeFocus.fire({ isFocused: !0 });
		}), r.onDidBlur(() => {
			this.api._onDidChangeFocus.fire({ isFocused: !1 });
		}), r);
	}
	focus() {
		let e = new $t();
		this.api._onWillFocus.fire(e), e.defaultPrevented || this._element.focus();
	}
	layout(e, t) {
		this._width = e, this._height = t, this.api._onDidDimensionChange.fire({
			width: e,
			height: t
		}), this.part && this._params && this.part.update({ params: this._params.params });
	}
	init(e) {
		this._params = e, this.part = this.getComponent();
	}
	update(e) {
		var t;
		this._params = V(V({}, this._params), {}, { params: V(V({}, this._params?.params), e.params) });
		for (let t of Object.keys(e.params)) e.params[t] === void 0 && delete this._params.params[t];
		(t = this.part) == null || t.update({ params: this._params.params });
	}
	toJSON() {
		let e = this._params?.params ?? {};
		return {
			id: this.id,
			component: this.component,
			params: Object.keys(e).length > 0 ? e : void 0
		};
	}
	dispose() {
		var e;
		this.api.dispose(), (e = this.part) == null || e.dispose(), super.dispose();
	}
}, an = class extends rn {
	set orientation(e) {
		this._orientation = e;
	}
	get orientation() {
		return this._orientation;
	}
	get minimumSize() {
		return this.headerSize + (this.isExpanded() ? this._minimumBodySize : 0);
	}
	get maximumSize() {
		return this.headerSize + (this.isExpanded() ? this._maximumBodySize : 0);
	}
	get size() {
		return this._size;
	}
	get orthogonalSize() {
		return this._orthogonalSize;
	}
	set orthogonalSize(e) {
		this._orthogonalSize = e;
	}
	get minimumBodySize() {
		return this._minimumBodySize;
	}
	set minimumBodySize(e) {
		this._minimumBodySize = typeof e == "number" ? e : 0;
	}
	get maximumBodySize() {
		return this._maximumBodySize;
	}
	set maximumBodySize(e) {
		this._maximumBodySize = typeof e == "number" ? e : 1e400;
	}
	get headerVisible() {
		return this._headerVisible;
	}
	set headerVisible(e) {
		this._headerVisible = e, this.header.style.display = e ? "" : "none";
	}
	constructor(e) {
		super(e.id, e.component, new nn(e.id, e.component)), this._onDidChangeExpansionState = new C({ replay: !0 }), this.onDidChangeExpansionState = this._onDidChangeExpansionState.event, this._onDidChange = new C(), this.onDidChange = this._onDidChange.event, this._orthogonalSize = 0, this._size = 0, this._isExpanded = !1, this.api.pane = this, this.api.initialize(this), this.headerSize = e.headerSize, this.headerComponent = e.headerComponent, this._minimumBodySize = e.minimumBodySize, this._maximumBodySize = e.maximumBodySize, this._isExpanded = e.isExpanded, this._headerVisible = e.isHeaderVisible, this._onDidChangeExpansionState.fire(this.isExpanded()), this._orientation = e.orientation, this.element.classList.add("dv-pane"), this.addDisposables(this.api.onWillVisibilityChange((e) => {
			let { isVisible: t } = e, { accessor: n } = this._params;
			n.setVisible(this, t);
		}), this.api.onDidSizeChange((e) => {
			this._onDidChange.fire({ size: e.size });
		}), w(this.element, "mouseenter", (e) => {
			this.api._onMouseEnter.fire(e);
		}), w(this.element, "mouseleave", (e) => {
			this.api._onMouseLeave.fire(e);
		})), this.addDisposables(this._onDidChangeExpansionState, this.onDidChangeExpansionState((e) => {
			this.api._onDidExpansionChange.fire({ isExpanded: e });
		}), this.api.onDidFocusChange((e) => {
			this.header && (e.isFocused ? O(this.header, "focused") : D(this.header, "focused"));
		})), this.renderOnce();
	}
	setVisible(e) {
		this.api._onDidVisibilityChange.fire({ isVisible: e });
	}
	setActive(e) {
		this.api._onDidActiveChange.fire({ isActive: e });
	}
	isExpanded() {
		return this._isExpanded;
	}
	setExpanded(e) {
		this._isExpanded !== e && (this._isExpanded = e, e ? (this.animationTimer && clearTimeout(this.animationTimer), this.body && this.element.appendChild(this.body)) : (this._expandedSize = this._size, this.animationTimer = setTimeout(() => {
			var e;
			(e = this.body) == null || e.remove();
		}, 200)), this._onDidChange.fire(e ? { size: this._expandedSize ?? this.width } : {}), this._onDidChangeExpansionState.fire(e));
	}
	layout(e, t) {
		this._size = e, this._orthogonalSize = t;
		let [n, r] = this.orientation === "HORIZONTAL" ? [e, t] : [t, e];
		super.layout(n, r);
	}
	init(e) {
		var t, n;
		super.init(e), typeof e.minimumBodySize == "number" && (this.minimumBodySize = e.minimumBodySize), typeof e.maximumBodySize == "number" && (this.maximumBodySize = e.maximumBodySize), this.bodyPart = this.getBodyComponent(), this.headerPart = this.getHeaderComponent(), this.bodyPart.init(V(V({}, e), {}, { api: this.api })), this.headerPart.init(V(V({}, e), {}, { api: this.api })), (t = this.body) == null || t.append(this.bodyPart.element), (n = this.header) == null || n.append(this.headerPart.element), typeof e.isExpanded == "boolean" && this.setExpanded(e.isExpanded);
	}
	toJSON() {
		let e = this._params;
		return V(V({}, super.toJSON()), {}, {
			headerComponent: this.headerComponent,
			title: e.title
		});
	}
	renderOnce() {
		this.header = document.createElement("div"), this.header.tabIndex = 0, this.header.className = "dv-pane-header", this.header.style.height = `${this.headerSize}px`, this.header.style.lineHeight = `${this.headerSize}px`, this.header.style.minHeight = `${this.headerSize}px`, this.header.style.maxHeight = `${this.headerSize}px`, this.element.appendChild(this.header), this.body = document.createElement("div"), this.body.className = "dv-pane-body", this.element.appendChild(this.body);
	}
	getComponent() {
		return {
			update: (e) => {
				var t, n;
				(t = this.bodyPart) == null || t.update(e), (n = this.headerPart) == null || n.update(e);
			},
			dispose: () => {
				var e, t;
				(e = this.bodyPart) == null || e.dispose(), (t = this.headerPart) == null || t.dispose();
			}
		};
	}
}, on = class extends an {
	constructor(e) {
		super({
			id: e.id,
			component: e.component,
			headerComponent: e.headerComponent,
			orientation: e.orientation,
			isExpanded: e.isExpanded,
			isHeaderVisible: !0,
			headerSize: e.headerSize,
			minimumBodySize: e.minimumBodySize,
			maximumBodySize: e.maximumBodySize
		}), this._onDidDrop = new C(), this.onDidDrop = this._onDidDrop.event, this._onUnhandledDragOver = new C(), this.onUnhandledDragOver = this._onUnhandledDragOver.event, this.accessor = e.accessor, this.addDisposables(this._onDidDrop, this._onUnhandledDragOver), e.disableDnd || this.initDragFeatures();
	}
	initDragFeatures() {
		if (!this.header) return;
		let e = this.id, t = this.accessor.id;
		this.header.draggable = !0;
		let n = { getData: () => (d.getInstance().setData([new u(t, e)], u.prototype), { dispose: () => {
			d.getInstance().clearData(u.prototype);
		} }) };
		this.html5DragSource = H.createDragSource(this.header, n), this.pointerDragSource = U.createDragSource(this.header, n);
		let r = {
			acceptedTargetZones: ["top", "bottom"],
			overlayModel: { activationSize: {
				type: "percentage",
				value: 50
			} },
			canDisplayOverlay: (e, t) => {
				let n = p();
				if (n && n.paneId !== this.id && n.viewId === this.accessor.id) return !0;
				let r = new Qt(e, t, p, this);
				return this._onUnhandledDragOver.fire(r), r.isAccepted;
			}
		};
		this.target = H.createDropTarget(this.element, r), this.pointerTarget = U.createDropTarget(this.element, r), this.addDisposables(this._onDidDrop, this.html5DragSource, this.pointerDragSource, this.target, this.pointerTarget, this.target.onDrop((e) => {
			this.onDrop(e);
		}), this.pointerTarget.onDrop((e) => {
			this.onDrop(e);
		}));
	}
	onDrop(e) {
		let t = p();
		if (t?.viewId !== this.accessor.id) {
			this._onDidDrop.fire(V(V({}, e), {}, {
				panel: this,
				api: new yt(this.accessor),
				getData: p
			}));
			return;
		}
		let n = this._params.containerApi, r = t.paneId, i = n.getPanel(r);
		if (!i) {
			this._onDidDrop.fire(V(V({}, e), {}, {
				panel: this,
				getData: p,
				api: new yt(this.accessor)
			}));
			return;
		}
		let a = n.panels, o = a.indexOf(i), s = n.panels.indexOf(this);
		(e.position === "left" || e.position === "top") && o < s && s--, (e.position === "right" || e.position === "bottom") && (o > s && s++, s = Math.min(a.length - 1, s)), n.movePanel(o, s);
	}
}, sn = 0, cn = () => `dv-tabpanel-${sn++}`, ln = class extends h {
	get element() {
		return this._element;
	}
	get dimensions() {
		return this._dimensions;
	}
	constructor(e, t) {
		var n, r, i;
		super(), this.accessor = e, this.group = t, this.disposable = new g(), this._onDidFocus = new C(), this.onDidFocus = this._onDidFocus.event, this._onDidBlur = new C(), this.onDidBlur = this._onDidBlur.event, this._onDidDimensionsChange = new C(), this.onDidDimensionsChange = this._onDidDimensionsChange.event, this._element = document.createElement("div"), this._element.className = "dv-content-container", this._element.tabIndex = -1, this._element.id = cn(), this._element.setAttribute("role", "tabpanel"), this.addDisposables(this._onDidFocus, this._onDidBlur, this._onDidDimensionsChange);
		let a = () => t.dropTargetContainer?.model, o = (e, t) => this.group.canDisplayContentOverlay(e, t);
		this.dropTarget = new It(this.element, {
			getOverlayOutline: () => e.options.theme?.dndPanelOverlay === "group" ? this.element.parentElement : null,
			className: "dv-drop-target-content",
			acceptedTargetZones: [
				"top",
				"bottom",
				"left",
				"right",
				"center"
			],
			canDisplayOverlay: o,
			getOverrideTarget: a,
			overlayModel: (n = this.accessor).resolveDropOverlayModel?.call(n, "content"),
			getPositionResolver: () => e.getDropPositionResolver?.call(e)
		}), this.pointerDropTarget = U.createDropTarget(this.element, {
			acceptedTargetZones: [
				"top",
				"bottom",
				"left",
				"right",
				"center"
			],
			canDisplayOverlay: o,
			getOverlayOutline: () => e.options.theme?.dndPanelOverlay === "group" ? this.element.parentElement : null,
			className: "dv-drop-target-content",
			getOverrideTarget: a,
			overlayModel: (r = this.accessor).resolveDropOverlayModel?.call(r, "content"),
			getPositionResolver: () => e.getDropPositionResolver?.call(e)
		}), this.addDisposables(this.dropTarget, this.pointerDropTarget, (i = this.accessor).onDidOptionsChange?.call(i, () => {
			var e;
			let t = (e = this.accessor).resolveDropOverlayModel?.call(e, "content") ?? {};
			this.dropTarget.setOverlayModel(t), this.pointerDropTarget.setOverlayModel(t);
		}) ?? m.NONE);
	}
	show() {
		this.element.style.display = "";
	}
	hide() {
		this.element.style.display = "none";
	}
	setLabelledBy(e) {
		e ? this._element.setAttribute("aria-labelledby", e) : this._element.removeAttribute("aria-labelledby");
	}
	renderPanel(e, t) {
		let n = (t?.asActive ?? !0) || this.group.isPanelActive(e);
		if (n || this.panel === e) {
			if (this.panel?.view.content.element.parentElement === this._element) {
				var r, i;
				this.panel.view.content.element.remove(), (r = (i = this.panel.view.content).onHide) == null || r.call(i);
			}
			this.panel = e;
		}
		let a;
		switch (e.api.renderer) {
			case "onlyWhenVisible":
				if (this.group.renderContainer.detatch(e), n) {
					var o, s;
					this._element.appendChild(e.view.content.element), (o = (s = e.view.content).onShow) == null || o.call(s);
				}
				a = this._element;
				break;
			case "always":
				e.view.content.element.parentElement === this._element && e.view.content.element.remove(), a = this.group.renderContainer.attach({
					panel: e,
					referenceContainer: this
				});
				break;
			default: throw Error(`dockview: invalid renderer type '${e.api.renderer}'`);
		}
		if (n) {
			let e = ne(a);
			this.focusTracker = e;
			let t = new h();
			t.addDisposables(e, e.onDidFocus(() => this._onDidFocus.fire()), e.onDidBlur(() => this._onDidBlur.fire())), this.disposable.value = t;
		}
	}
	openPanel(e) {
		this.panel !== e && this.renderPanel(e);
	}
	layout(e, t) {
		(this._dimensions?.width !== e || this._dimensions.height !== t) && (this._dimensions = {
			width: e,
			height: t
		}, this._onDidDimensionsChange.fire(this._dimensions));
	}
	closePanel() {
		if (this.panel && this.panel.api.renderer === "onlyWhenVisible") {
			var e, t;
			this.panel.view.content.element.remove(), (e = (t = this.panel.view.content).onHide) == null || e.call(t);
		}
		this.panel = void 0;
	}
	dispose() {
		this.disposable.dispose(), super.dispose();
	}
	refreshFocusState() {
		this.focusTracker?.refreshState && this.focusTracker.refreshState();
	}
}, un = (e) => {
	let t = document.createElementNS("http://www.w3.org/2000/svg", "svg");
	t.setAttributeNS(null, "height", e.height), t.setAttributeNS(null, "width", e.width), t.setAttributeNS(null, "viewBox", e.viewbox), t.setAttributeNS(null, "aria-hidden", "false"), t.setAttributeNS(null, "focusable", "false"), t.classList.add("dv-svg");
	let n = document.createElementNS("http://www.w3.org/2000/svg", "path");
	return n.setAttributeNS(null, "d", e.path), t.appendChild(n), t;
}, dn = () => un({
	width: "11",
	height: "11",
	viewbox: "0 0 28 28",
	path: "M2.1 27.3L0 25.2L11.55 13.65L0 2.1L2.1 0L13.65 11.55L25.2 0L27.3 2.1L15.75 13.65L27.3 25.2L25.2 27.3L13.65 15.75L2.1 27.3Z"
}), fn = () => un({
	width: "11",
	height: "11",
	viewbox: "0 0 24 24",
	path: "M16 9V4h1c.55 0 1-.45 1-1s-.45-1-1-1H6c-.55 0-1 .45-1 1s.45 1 1 1h1v5c0 1.66-1.34 3-3 3v2h5.97v7l1 1 1-1v-7H19v-2c-1.66 0-3-1.34-3-3z"
}), pn = () => un({
	width: "11",
	height: "11",
	viewbox: "0 0 24 15",
	path: "M12 14.15L0 2.15L2.15 0L12 9.9L21.85 0.0499992L24 2.2L12 14.15Z"
}), mn = () => un({
	width: "11",
	height: "11",
	viewbox: "0 0 15 25",
	path: "M2.15 24.1L0 21.95L9.9 12.05L0 2.15L2.15 0L14.2 12.05L2.15 24.1Z"
}), hn = 500, gn = 8, _n = class extends h {
	constructor(e, t) {
		super(), this.element = e, this.options = t, this._startX = 0, this._startY = 0, this.addDisposables(w(this.element, "pointerdown", (e) => {
			this._onPointerDown(e);
		}));
	}
	_onPointerDown(e) {
		if ((this.options.touchOnly ?? !0) && e.pointerType !== "touch" && e.pointerType !== "pen") return;
		this._cancelPending(), this._pointerId = e.pointerId, this._startX = e.clientX, this._startY = e.clientY;
		let t = this.options.delay ?? hn, n = this.options.tolerance ?? gn, r = this.element.ownerDocument?.defaultView ?? globalThis.window;
		this._timer = setTimeout(() => {
			this._timer = void 0, this._cancelPending(), this._installContextMenuGuard(r), this._installClickGuard(r), this.options.onLongPress(e);
		}, t), this._moveListener = w(r, "pointermove", (e) => {
			if (e.pointerId !== this._pointerId) return;
			let t = e.clientX - this._startX, r = e.clientY - this._startY;
			Math.hypot(t, r) > n && this._cancelPending();
		}), this._upListener = w(r, "pointerup", (e) => {
			e.pointerId === this._pointerId && this._cancelPending();
		}), this._cancelListener = w(r, "pointercancel", (e) => {
			e.pointerId === this._pointerId && this._cancelPending();
		});
	}
	_installContextMenuGuard(e) {
		let t, n = setTimeout(() => t?.dispose(), 500);
		t = w(e, "contextmenu", (e) => {
			e.preventDefault(), clearTimeout(n), t?.dispose();
		}, { capture: !0 });
	}
	_installClickGuard(e) {
		let t, n = setTimeout(() => t?.dispose(), 500);
		t = w(e, "click", (e) => {
			se(e, [this.element]) && (e.preventDefault(), e.stopPropagation()), clearTimeout(n), t?.dispose();
		}, { capture: !0 });
	}
	_cancelPending() {
		var e, t, n;
		this._timer !== void 0 && (clearTimeout(this._timer), this._timer = void 0), this._pointerId = void 0, (e = this._moveListener) == null || e.dispose(), (t = this._upListener) == null || t.dispose(), (n = this._cancelListener) == null || n.dispose(), this._moveListener = void 0, this._upListener = void 0, this._cancelListener = void 0;
	}
	dispose() {
		this._cancelPending(), super.dispose();
	}
};
function W(e) {
	if (e.disableDnd) return {
		html5: !1,
		pointer: !1,
		pointerHandlesMouse: !1
	};
	switch (e.dndStrategy) {
		case "pointer": return {
			html5: !1,
			pointer: !0,
			pointerHandlesMouse: !0
		};
		case "html5": return {
			html5: !0,
			pointer: !1,
			pointerHandlesMouse: !1
		};
		case "auto":
		case void 0:
		default: return vn() ? {
			html5: !1,
			pointer: !0,
			pointerHandlesMouse: !0
		} : {
			html5: !0,
			pointer: !0,
			pointerHandlesMouse: !1
		};
	}
}
function vn() {
	if (globalThis.window === void 0 || !globalThis.matchMedia) return !1;
	let e = globalThis.matchMedia("(pointer: coarse)").matches, t = globalThis.matchMedia("(pointer: fine)").matches;
	return e && !t;
}
var yn = 0, bn = () => `dv-tab-${yn++}`, xn = class extends h {
	get element() {
		return this._element;
	}
	constructor(e, t, n) {
		var r, i, a, o, s;
		super(), this.panel = e, this.accessor = t, this.group = n, this.content = void 0, this.panelTransfer = d.getInstance(), this._direction = "horizontal", this._pinIndicator = void 0, this._onPointDown = new C(), this.onPointerDown = this._onPointDown.event, this._onTabClick = new C(), this.onTabClick = this._onTabClick.event, this._onDropped = new C(), this.onDrop = this._onDropped.event, this._onDragStart = new C(), this.onDragStart = this._onDragStart.event, this._onDragEnd = new C(), this.onDragEnd = this._onDragEnd.event;
		let c = W(this.accessor.options);
		this._element = document.createElement("div"), this._element.className = "dv-tab", this._element.tabIndex = -1, this._element.draggable = c.html5, this._element.id = bn(), this._element.setAttribute("role", "tab"), this._element.setAttribute("aria-selected", "false"), this._element.setAttribute("aria-label", this.panel.title ?? this.panel.id), this._element.dataset.tabPanelId = this.panel.id;
		let u = (r = this.group) == null || (r = r.model) == null ? void 0 : r.contentContainerId;
		u && this._element.setAttribute("aria-controls", u), k(this.element, "dv-inactive-tab", !0), this._updatePinnedClasses();
		let p = (e, t) => {
			if (this.group.locked) return !1;
			let n = f();
			return this.accessor.id === n?.viewId ? !(this.accessor.options.theme?.tabAnimation === "smooth" || n.tabGroupId && n.groupId === this.group.id && this.group.model.getTabGroupForPanel(this.panel.id)) : this.group.model.canDisplayOverlay(e, t, "tab");
		};
		this.dropTarget = H.createDropTarget(this._element, {
			acceptedTargetZones: ["left", "right"],
			overlayModel: this._buildOverlayModel(),
			canDisplayOverlay: p,
			getOverrideTarget: () => n.model.dropTargetContainer?.model
		}), this.pointerDropTarget = U.createDropTarget(this._element, {
			acceptedTargetZones: ["left", "right"],
			overlayModel: this._buildOverlayModel(),
			canDisplayOverlay: p,
			getOverrideTarget: () => n.model.dropTargetContainer?.model
		});
		let m = {
			getData: () => (this.panelTransfer.setData([new l(this.accessor.id, this.group.id, this.panel.id)], l.prototype), { dispose: () => {
				this.panelTransfer.clearData(l.prototype);
			} }),
			createGhost: () => ({
				element: this._buildGhostElement(),
				offsetX: 30,
				offsetY: -10
			}),
			onDragStart: (e) => {
				this._onDragStart.fire(e), !e.defaultPrevented && !(e instanceof PointerEvent) && this.accessor.options.theme?.tabAnimation === "smooth" && requestAnimationFrame(() => {
					k(this.element, "dv-tab--dragging", !0);
				});
			},
			onDragEnd: (e) => {
				this._onDragEnd.fire(e);
			}
		};
		this.html5DragSource = H.createDragSource(this._element, V(V({}, m), {}, { disabled: !c.html5 })), this.pointerDragSource = U.createDragSource(this._element, V(V({}, m), {}, {
			disabled: !c.pointer,
			touchOnly: !c.pointerHandlesMouse,
			isCancelled: () => !W(this.accessor.options).pointer
		})), this.onWillShowOverlay = _.any(this.dropTarget.onWillShowOverlay, this.pointerDropTarget.onWillShowOverlay), this.addDisposables(this._onPointDown, this._onTabClick, this._onDropped, this._onDragStart, this._onDragEnd, this.accessor.onDidOptionsChange(() => {
			let e = this._buildOverlayModel();
			this.dropTarget.setOverlayModel(e), this.pointerDropTarget.setOverlayModel(e), this._updatePinnedClasses();
		}), ((i = this.panel.api) == null || (a = i.onDidChangePinned) == null ? void 0 : a.call(i, () => {
			this._updatePinnedClasses();
		})) ?? { dispose: () => {} }, ((o = this.panel.api) == null || (s = o.onDidTitleChange) == null ? void 0 : s.call(o, (e) => {
			this._element.setAttribute("aria-label", e.title ?? this.panel.id);
		})) ?? { dispose: () => {} }, w(this._element, "dragend", () => {
			k(this.element, "dv-tab--dragging", !1);
		}), this.html5DragSource, w(this._element, "pointerdown", (e) => {
			this._onPointDown.fire(e);
		}), w(this._element, "click", (e) => {
			this._onTabClick.fire(e);
		}), w(this._element, "contextmenu", (e) => {
			var t;
			(t = this.accessor.contextMenuService) == null || t.show(this.panel, this.group, e);
		}), new _n(this._element, { onLongPress: (e) => {
			var t;
			this.pointerDragSource.cancelPending(), (t = this.accessor.contextMenuService) == null || t.show(this.panel, this.group, e);
		} }), this.dropTarget.onDrop((e) => {
			this._onDropped.fire(e);
		}), this.pointerDropTarget.onDrop((e) => {
			this._onDropped.fire(e);
		}), this.dropTarget, this.pointerDropTarget, this.pointerDragSource);
	}
	_updatePinnedClasses() {
		let e = this.panel.api?.isPinned ?? !1, t = e && this.accessor.options.pinnedTabs?.compact === !0;
		k(this.element, "dv-tab--pinned", e), k(this.element, "dv-tab--pinned-compact", t);
		let n = e && !this.panel.api?.tabComponent;
		if (n && !this._pinIndicator) {
			let e = document.createElement("div");
			e.className = "dv-tab-pin", e.appendChild(fn()), this._element.insertBefore(e, this._element.firstChild), this._pinIndicator = e;
		} else !n && this._pinIndicator && (this._pinIndicator.remove(), this._pinIndicator = void 0);
	}
	setActive(e) {
		k(this.element, "dv-active-tab", e), k(this.element, "dv-inactive-tab", !e), this._element.setAttribute("aria-selected", e ? "true" : "false"), this._element.tabIndex = e ? 0 : -1;
	}
	setContent(e) {
		this.content && this.content.element.remove(), this.content = e, this._element.appendChild(this.content.element);
	}
	_buildOverlayModel() {
		var e;
		let t = (e = this.accessor).resolveDropOverlayModel?.call(e, "tab", this.group);
		if (t) return t;
		let n = this.accessor.options.theme?.dndTabIndicator === "line" ? 1e400 : 0;
		return {
			activationSize: {
				value: 50,
				type: "percentage"
			},
			smallWidthBoundary: n,
			smallHeightBoundary: n
		};
	}
	setDirection(e) {
		this._direction = e;
		let t = e === "vertical" ? ["top", "bottom"] : ["left", "right"];
		this.dropTarget.setTargetZones(t), this.pointerDropTarget.setTargetZones(t);
	}
	updateDragAndDropState() {
		let e = W(this.accessor.options);
		this._element.draggable = e.html5, this.html5DragSource.setDisabled(!e.html5), this.pointerDragSource.setDisabled(!e.pointer), this.pointerDragSource.setTouchOnly(!e.pointerHandlesMouse);
	}
	_buildGhostElement() {
		let e = getComputedStyle(this.element), t = this.element.cloneNode(!0), n = this._direction === "vertical", r = /* @__PURE__ */ new Set([
			"writing-mode",
			"inline-size",
			"block-size",
			"min-inline-size",
			"min-block-size",
			"max-inline-size",
			"max-block-size",
			"margin-inline",
			"margin-inline-start",
			"margin-inline-end",
			"margin-block",
			"margin-block-start",
			"margin-block-end",
			"padding-inline",
			"padding-inline-start",
			"padding-inline-end",
			"padding-block",
			"padding-block-start",
			"padding-block-end"
		]);
		return Array.from(e).forEach((i) => {
			n && r.has(i) || t.style.setProperty(i, e.getPropertyValue(i), e.getPropertyPriority(i));
		}), n && (t.style.setProperty("writing-mode", "horizontal-tb"), t.style.setProperty("width", e.height), t.style.setProperty("height", e.width)), t.style.position = "absolute", t.classList.add("dv-tab-ghost-drag"), t;
	}
}, Sn = class {
	get kind() {
		return this.options.kind;
	}
	get nativeEvent() {
		return this.event.nativeEvent;
	}
	get position() {
		return this.event.position;
	}
	get edge() {
		return this.event.edge;
	}
	get edgeGroup() {
		return this.event.edgeGroup;
	}
	get defaultPrevented() {
		return this.event.defaultPrevented;
	}
	get panel() {
		return this.options.panel;
	}
	get api() {
		return this.options.api;
	}
	get group() {
		return this.options.group;
	}
	preventDefault() {
		this.event.preventDefault();
	}
	getData() {
		return this.options.getData();
	}
	constructor(e, t) {
		this.event = e, this.options = t;
	}
}, Cn = class extends h {
	get group() {
		return this.groupAccessor();
	}
	constructor(e) {
		var t;
		super(), this.panelTransfer = d.getInstance(), this._onDragStart = new C(), this.onDragStart = this._onDragStart.event, this._element = e.element, this.accessor = e.accessor;
		let n = e.group;
		this.groupAccessor = typeof n == "function" ? n : () => n, this.isFloatingMoveHandle = e.isFloatingMoveHandle ?? (() => !0);
		let r = W(this.accessor.options);
		this._element.draggable = r.html5, k(this._element, "dv-draggable", r.html5 || r.pointer), this.addDisposables(this._onDragStart);
		let i = () => {
			let e = document.createElement("div"), t = globalThis.getComputedStyle(this._element), n = t.getPropertyValue("--dv-activegroup-visiblepanel-tab-background-color"), r = t.getPropertyValue("--dv-activegroup-visiblepanel-tab-color");
			return e.style.backgroundColor = n, e.style.color = r, e.style.padding = "2px 8px", e.style.height = "24px", e.style.fontSize = "11px", e.style.lineHeight = "20px", e.style.borderRadius = "12px", e.style.whiteSpace = "nowrap", e.style.boxSizing = "border-box", e.style.display = "inline-block", e.textContent = `Multiple Panels (${this.group.size})`, e;
		}, a = {
			getData: () => (this.panelTransfer.setData([new l(this.accessor.id, this.group.id, null)], l.prototype), { dispose: () => {
				this.panelTransfer.clearData(l.prototype);
			} }),
			createGhost: () => {
				var e;
				return (e = this.accessor).buildGroupDragGhost?.call(e, this.group) || {
					element: i(),
					offsetX: 30,
					offsetY: -10
				};
			},
			onDragStart: (e) => {
				this._onDragStart.fire(e);
			}
		};
		this.html5DragSource = H.createDragSource(this._element, V(V({}, a), {}, {
			disabled: !r.html5,
			isCancelled: (e) => !!(this.group.api.location.type === "floating" && this.isFloatingMoveHandle() && !e.shiftKey || this.group.api.location.type === "edge" && this.group.size === 0)
		}));
		let o = () => {
			var e;
			return ((e = this.group) == null || (e = e.api) == null || (e = e.location) == null ? void 0 : e.type) === "floating" && this.isFloatingMoveHandle();
		};
		this.pointerDragSource = U.createDragSource(this._element, V(V({}, a), {}, {
			disabled: !r.pointer,
			touchOnly: !r.pointerHandlesMouse,
			touchInitiationDelay: () => o() ? 500 : 250,
			pressTolerance: () => o() ? 1e400 : 8,
			isCancelled: () => !W(this.accessor.options).pointer || this.group.api.location.type === "edge" && this.group.size === 0,
			onDragStart: (e) => {
				var t;
				let n = e.defaultPrevented;
				this._onDragStart.fire(e), e.defaultPrevented && !n || (t = this.getFloatingOverlay()) == null || t.cancelPendingDrag();
			}
		}));
		let s = new g(), c = () => {
			let e = this.getFloatingOverlay();
			s.value = e ? e.onDidStartMoving(() => {
				this.pointerDragSource.cancelPending();
			}) : m.NONE;
		};
		c(), this.addDisposables(s);
		let u = (t = this.group) == null || (t = t.api) == null ? void 0 : t.onDidLocationChange;
		u && this.addDisposables(u(c)), this.addDisposables(this.html5DragSource, this.pointerDragSource);
	}
	updateDragAndDropState() {
		let e = W(this.accessor.options);
		this._element.draggable = e.html5, k(this._element, "dv-draggable", e.html5 || e.pointer), this.html5DragSource.setDisabled(!e.html5), this.pointerDragSource.setDisabled(!e.pointer), this.pointerDragSource.setTouchOnly(!e.pointerHandlesMouse);
	}
	getFloatingOverlay() {
		var e;
		if (this.group) return (e = this.accessor.floatingGroups) == null || (e = e.find((e) => e.group === this.group)) == null ? void 0 : e.overlay;
	}
}, wn = class extends h {
	get element() {
		return this._element;
	}
	constructor(e, t) {
		var n, r, i;
		super(), this.accessor = e, this.group = t, this._onDrop = new C(), this.onDrop = this._onDrop.event, this._onDragStart = new C(), this.onDragStart = this._onDragStart.event, this._element = document.createElement("div"), this._element.className = "dv-void-container", this.addDisposables(this._onDrop, this._onDragStart, w(this._element, "pointerdown", () => {
			this.accessor.doSetGroupActive(this.group);
		}), w(this._element, "pointerdown", (e) => {
			e.shiftKey && ae(e);
		}, !0)), this.dragSource = new Cn({
			element: this._element,
			accessor: this.accessor,
			group: this.group,
			isFloatingMoveHandle: () => !this._element.closest(".dv-resize-container-with-titlebar")
		});
		let a = (e, n) => {
			if (this.group.api.locked) return !1;
			let r = f();
			return this.accessor.id === r?.viewId || t.model.canDisplayOverlay(e, n, "header_space");
		};
		this.dropTarget = H.createDropTarget(this._element, {
			acceptedTargetZones: ["center"],
			canDisplayOverlay: a,
			getOverrideTarget: () => t.model.dropTargetContainer?.model,
			overlayModel: (n = this.accessor).resolveDropOverlayModel?.call(n, "header_space", this.group)
		}), this.pointerDropTarget = U.createDropTarget(this._element, {
			acceptedTargetZones: ["center"],
			canDisplayOverlay: a,
			getOverrideTarget: () => t.model.dropTargetContainer?.model,
			overlayModel: (r = this.accessor).resolveDropOverlayModel?.call(r, "header_space", this.group)
		}), this.onWillShowOverlay = _.any(this.dropTarget.onWillShowOverlay, this.pointerDropTarget.onWillShowOverlay), this.addDisposables(this.dragSource, this.dragSource.onDragStart((e) => {
			this._onDragStart.fire(e);
		}), this.dropTarget.onDrop((e) => {
			this._onDrop.fire(e);
		}), this.pointerDropTarget.onDrop((e) => {
			this._onDrop.fire(e);
		}), this.dropTarget, this.pointerDropTarget, (i = this.accessor).onDidOptionsChange?.call(i, () => {
			var e;
			let t = (e = this.accessor).resolveDropOverlayModel?.call(e, "header_space", this.group) ?? {};
			this.dropTarget.setOverlayModel(t), this.pointerDropTarget.setOverlayModel(t);
		}) ?? m.NONE);
	}
	updateDragAndDropState() {
		this.dragSource.updateDragAndDropState();
	}
}, Tn = class e extends h {
	get element() {
		return this._element;
	}
	get orientation() {
		return this._orientation;
	}
	set orientation(e) {
		this._orientation !== e && (this._scrollOffset = 0, this._orientation = e, D(this._scrollbar, "dv-scrollbar-vertical", "dv-scrollbar-horizontal"), e === "vertical" ? O(this._scrollbar, "dv-scrollbar-vertical") : O(this._scrollbar, "dv-scrollbar-horizontal"));
	}
	constructor(t) {
		super(), this.scrollableElement = t, this._scrollOffset = 0, this._orientation = "horizontal", this._element = document.createElement("div"), this._element.className = "dv-scrollable", this._scrollbar = document.createElement("div"), this._scrollbar.className = "dv-scrollbar dv-scrollbar-horizontal", this.element.appendChild(t), this.element.appendChild(this._scrollbar), this.addDisposables(w(this.element, "wheel", (t) => {
			this._scrollOffset += t.deltaY * e.MouseWheelSpeed, this.scheduleStyleUpdate();
		}), w(this._scrollbar, "pointerdown", (e) => {
			e.preventDefault();
			let t = this._scrollbar.ownerDocument ?? document;
			k(this.element, "dv-scrollable-scrolling", !0);
			let n = this._orientation === "horizontal" ? e.clientX : e.clientY, r = this._scrollOffset, i = (e) => {
				let t = this._orientation === "horizontal" ? e.clientX - n : e.clientY - n, i = (this._orientation === "horizontal" ? this.element.clientWidth : this.element.clientHeight) / (this._orientation === "horizontal" ? this.scrollableElement.scrollWidth : this.scrollableElement.scrollHeight);
				this._scrollOffset = r + t / i, this.scheduleStyleUpdate();
			}, a = () => {
				k(this.element, "dv-scrollable-scrolling", !1), t.removeEventListener("pointermove", i), t.removeEventListener("pointerup", a), t.removeEventListener("pointercancel", a);
			};
			t.addEventListener("pointermove", i), t.addEventListener("pointerup", a), t.addEventListener("pointercancel", a);
		}), w(this.element, "scroll", () => {
			this.scheduleStyleUpdate();
		}), w(this.scrollableElement, "scroll", () => {
			this._scrollOffset = this._orientation === "horizontal" ? this.scrollableElement.scrollLeft : this.scrollableElement.scrollTop, this.scheduleStyleUpdate();
		}), E(this.element, () => {
			k(this.element, "dv-scrollable-resizing", !0), this._animationTimer && clearTimeout(this._animationTimer), this._animationTimer = setTimeout(() => {
				clearTimeout(this._animationTimer), k(this.element, "dv-scrollable-resizing", !1);
			}, 500), this.scheduleStyleUpdate();
		}), m.from(() => {
			this._pendingStyleFrame !== void 0 && (cancelAnimationFrame(this._pendingStyleFrame), this._pendingStyleFrame = void 0), this._animationTimer !== void 0 && (clearTimeout(this._animationTimer), this._animationTimer = void 0);
		}));
	}
	scheduleStyleUpdate() {
		this._pendingStyleFrame === void 0 && (this._pendingStyleFrame = requestAnimationFrame(() => {
			this._pendingStyleFrame = void 0, this.calculateScrollbarStyles();
		}));
	}
	calculateScrollbarStyles() {
		let e = this._orientation === "horizontal" ? this.element.clientWidth : this.element.clientHeight, t = this._orientation === "horizontal" ? this.scrollableElement.scrollWidth : this.scrollableElement.scrollHeight;
		if (t > e) {
			let n = e / t * e;
			this._orientation === "horizontal" ? (this._scrollbar.style.width = `${n}px`, this._scrollbar.style.height = "") : (this._scrollbar.style.height = `${n}px`, this._scrollbar.style.width = ""), this._scrollOffset = M(this._scrollOffset, 0, t - e), this._orientation === "horizontal" ? this.scrollableElement.scrollLeft = this._scrollOffset : this.scrollableElement.scrollTop = this._scrollOffset;
			let r = this._scrollOffset / (t - e);
			this._orientation === "horizontal" ? (this._scrollbar.style.left = `${(e - n) * r}px`, this._scrollbar.style.top = "") : (this._scrollbar.style.top = `${(e - n) * r}px`, this._scrollbar.style.left = "");
		} else this._orientation === "horizontal" ? (this._scrollbar.style.width = "0px", this._scrollbar.style.left = "0px") : (this._scrollbar.style.height = "0px", this._scrollbar.style.top = "0px"), this._scrollOffset = 0;
	}
};
Tn.MouseWheelSpeed = 1;
var En = "dv-tabs-container--wrap";
function Dn(e, t) {
	return typeof e == "boolean" ? e : !!e?.[t];
}
function On(e) {
	return typeof e == "boolean" ? e : e ? Object.values(e).some(Boolean) : !1;
}
var kn = class extends y {
	constructor(e, t, n, r, i) {
		super(), this.nativeEvent = e, this.target = t, this.position = n, this.getData = r, this.group = i;
	}
}, An = Object.keys({
	disableAutoResizing: void 0,
	proportionalLayout: void 0,
	hideBorders: void 0,
	singleTabMode: void 0,
	disableFloatingGroups: void 0,
	floatingGroupBounds: void 0,
	transformFloatingGroupDrag: void 0,
	smartGuides: void 0,
	floatingGroupDragHandle: void 0,
	popoutUrl: void 0,
	nonce: void 0,
	defaultRenderer: void 0,
	defaultHeaderPosition: void 0,
	debug: void 0,
	locked: void 0,
	disableDnd: void 0,
	dndStrategy: void 0,
	className: void 0,
	noPanelsOverlay: void 0,
	closeEmptyGroups: void 0,
	groupIdGenerator: void 0,
	dndEdges: void 0,
	dropPositionResolver: void 0,
	dndCompass: void 0,
	dropSizing: void 0,
	theme: void 0,
	disableTabsOverflowList: void 0,
	overflow: void 0,
	scrollbars: void 0,
	getTabContextMenuItems: void 0,
	getTabGroupChipContextMenuItems: void 0,
	createTabGroupChipComponent: void 0,
	createGroupDragGhostComponent: void 0,
	dropOverlayModel: void 0,
	announcements: void 0,
	getAnnouncement: void 0,
	announcer: void 0,
	messages: void 0,
	keyboardNavigation: void 0,
	layoutHistory: void 0,
	autoHideEdgeGroups: void 0,
	dockToEdgeGroups: void 0,
	edgeGroupPeek: void 0,
	tabGroupColors: void 0,
	tabGroupAccent: void 0,
	pinnedTabs: void 0
});
function jn(e) {
	return !!e.referencePanel;
}
function Mn(e) {
	return !!e.referenceGroup;
}
function Nn(e) {
	return !!e.referencePanel;
}
function Pn(e) {
	return !!e.referenceGroup;
}
var Fn = [
	{
		id: "grey",
		value: "var(--dv-tab-group-color-grey)",
		label: "Grey"
	},
	{
		id: "blue",
		value: "var(--dv-tab-group-color-blue)",
		label: "Blue"
	},
	{
		id: "red",
		value: "var(--dv-tab-group-color-red)",
		label: "Red"
	},
	{
		id: "yellow",
		value: "var(--dv-tab-group-color-yellow)",
		label: "Yellow"
	},
	{
		id: "green",
		value: "var(--dv-tab-group-color-green)",
		label: "Green"
	},
	{
		id: "pink",
		value: "var(--dv-tab-group-color-pink)",
		label: "Pink"
	},
	{
		id: "purple",
		value: "var(--dv-tab-group-color-purple)",
		label: "Purple"
	},
	{
		id: "cyan",
		value: "var(--dv-tab-group-color-cyan)",
		label: "Cyan"
	},
	{
		id: "orange",
		value: "var(--dv-tab-group-color-orange)",
		label: "Orange"
	}
], In = class {
	constructor(e, t = !0) {
		this._entries = e.slice(), this._byId = new Map(e.map((e) => [e.id, e])), this._enabled = t;
	}
	get enabled() {
		return this._enabled;
	}
	set enabled(e) {
		this._enabled = e;
	}
	setEntries(e) {
		this._entries = e.slice(), this._byId = new Map(e.map((e) => [e.id, e]));
	}
	entries() {
		return this._entries;
	}
	has(e) {
		return this._byId.has(e);
	}
	get(e) {
		return this._byId.get(e);
	}
	defaultId() {
		return this._entries[0]?.id;
	}
	resolveValue(e) {
		if (!this._enabled || !e) return;
		let t = this._byId.get(e);
		return t ? t.value : e;
	}
}, Ln;
function Rn() {
	return Ln ??= new In(Fn, !0), Ln;
}
function zn(e, t, n) {
	let r = (n ?? Rn()).resolveValue(t);
	r === void 0 ? e.style.removeProperty("--dv-tab-group-color") : e.style.setProperty("--dv-tab-group-color", r);
}
function Bn(e, t) {
	return (t ?? Rn()).resolveValue(e);
}
var Vn = class extends h {
	get element() {
		return this._element;
	}
	constructor(e) {
		super(), this._palette = e, this._onClick = new C(), this.onClick = this._onClick.event, this._onContextMenu = new C(), this.onContextMenu = this._onContextMenu.event, this._element = document.createElement("div"), this._element.className = "dv-tab-group-chip", this._element.tabIndex = 0, this._label = document.createElement("span"), this._label.className = "dv-tab-group-chip-label", this._element.appendChild(this._label), this.addDisposables(this._onClick, this._onContextMenu, new _n(this._element, { onLongPress: (e) => {
			this._onContextMenu.fire(e);
		} }), w(this._element, "click", (e) => {
			this._onClick.fire(e);
		}), w(this._element, "contextmenu", (e) => {
			this._onContextMenu.fire(e);
		}));
	}
	init(e) {
		this._tabGroup = e.tabGroup, this.updateColor(e.tabGroup.color), this.updateLabel(e.tabGroup.label), this.updateCollapsed(e.tabGroup.collapsed), this.addDisposables(e.tabGroup.onDidChange(() => {
			this._tabGroup && (this.updateColor(this._tabGroup.color), this.updateLabel(this._tabGroup.label));
		}), e.tabGroup.onDidCollapseChange((e) => {
			this.updateCollapsed(e);
		}), this._onClick.event(() => {
			var e;
			(e = this._tabGroup) == null || e.toggle();
		}));
	}
	update(e) {
		this._tabGroup = e.tabGroup, this.updateColor(e.tabGroup.color), this.updateLabel(e.tabGroup.label), this.updateCollapsed(e.tabGroup.collapsed);
	}
	updateColor(e) {
		zn(this._element, e, this._palette), k(this._element, "dv-tab-group-chip--accent-off", this._palette?.enabled === !1);
	}
	updateLabel(e) {
		this._label.textContent = e, k(this._label, "dv-tab-group-chip-label--empty", !e);
	}
	updateCollapsed(e) {
		k(this._element, "dv-tab-group-chip--collapsed", e);
	}
}, Hn = "dv-tab-group-chip-continuation", Un = 8, Wn = class {
	get underlines() {
		return this._underlines;
	}
	constructor(e) {
		this._ctx = e, this._underlines = /* @__PURE__ */ new Map(), this._continuationMarkers = /* @__PURE__ */ new Map(), this._rafId = null, this._positionPending = !1;
	}
	positionUnderlines() {
		this._positionPending || (this._positionPending = !0, requestAnimationFrame(() => {
			this._positionPending = !1, this._positionUnderlinesSync();
		}));
	}
	trackUnderlines() {
		this._rafId !== null && cancelAnimationFrame(this._rafId);
		let e = performance.now(), t = () => {
			this._positionUnderlinesSync(), this._rafId = performance.now() - e < 250 ? requestAnimationFrame(t) : null;
		};
		this._rafId = requestAnimationFrame(t);
	}
	syncUnderlineElements(e) {
		for (let t of e) if (!this._underlines.has(t)) {
			let e = document.createElement("div");
			e.className = "dv-tab-group-underline", this._ctx.tabsList.appendChild(e), this._underlines.set(t, e);
		}
		for (let [t, n] of this._underlines) e.has(t) || (n.remove(), this._underlines.delete(t), this._clearContinuationMarkers(t));
	}
	getUnderline(e) {
		return this._underlines.get(e);
	}
	dispose() {
		this._rafId !== null && (cancelAnimationFrame(this._rafId), this._rafId = null);
		for (let [, e] of this._underlines) e.remove();
		this._underlines.clear(), this._clearContinuationMarkers();
	}
	_syncContinuationMarkers(e, t) {
		let n = this._continuationMarkers.get(e);
		for (n || (n = [], this._continuationMarkers.set(e, n)); n.length < t;) {
			let e = document.createElement("div");
			e.className = Hn, this._ctx.tabsList.appendChild(e), n.push(e);
		}
		for (; n.length > t;) n.pop()?.remove();
		return n;
	}
	_clearContinuationMarkers(e) {
		if (e === void 0) {
			for (let [, e] of this._continuationMarkers) for (let t of e) t.remove();
			this._continuationMarkers.clear();
			return;
		}
		let t = this._continuationMarkers.get(e);
		if (t) {
			for (let e of t) e.remove();
			this._continuationMarkers.delete(e);
		}
	}
	_positionUnderlinesSync() {
		let e = this._ctx.tabsList.getBoundingClientRect(), t = this._ctx.getTabGroups(), n = this._ctx.getDirection() === "vertical", r = this._ctx.tabsList.classList.contains(En);
		r || this._clearContinuationMarkers();
		let i = n ? e.width : e.height, a = this._ctx.getActivePanelId(), o = this._ctx.getTabMap();
		for (let s of t) {
			let t = this._underlines.get(s.id);
			if (!t) continue;
			let c = s.panelIds;
			if (c.length === 0) {
				t.style.display = "none";
				continue;
			}
			if (t.style.display = "", r) {
				this._positionWrappedUnderline(t, s, e, o, n);
				continue;
			}
			let l = this._ctx.getChipElement(s.id), u;
			if (l) {
				let t = l.getBoundingClientRect(), r = getComputedStyle(l), i = n ? Number.parseFloat(r.marginTop) || 0 : Number.parseFloat(r.marginLeft) || 0;
				u = n ? t.top - e.top - i : t.left - e.left - i;
			} else {
				let t = c[0], r = o.get(t);
				if (r) {
					let t = r.value.element.getBoundingClientRect();
					u = n ? t.top - e.top : t.left - e.left;
				} else u = 0;
			}
			let d = c[c.length - 1], f = o.get(d);
			if (!f) {
				n ? (t.style.top = `${u}px`, t.style.height = "0px", t.style.left = "", t.style.width = "") : (t.style.left = `${u}px`, t.style.width = "0px", t.style.top = "", t.style.height = "");
				continue;
			}
			let p = f.value.element.getBoundingClientRect(), m = n ? p.bottom - e.top : p.right - e.left, h = m - u;
			if ((s.collapsed || s.panelIds.some((e) => o.get(e)?.value.element.classList.contains("dv-tab--group-expanding"))) && l) {
				let t = l.getBoundingClientRect(), r = n ? t.top + t.height / 2 - e.top : t.left + t.width / 2 - e.left, i = 0, a = 0;
				for (let e of s.panelIds) {
					let t = o.get(e);
					if (!t) continue;
					let r = t.value.element;
					n ? (i += r.getBoundingClientRect().height, a += r.scrollHeight) : (i += r.getBoundingClientRect().width, a += r.scrollWidth);
				}
				let c = a > 0 ? Math.min(1, i / a) : 0;
				u = r + (u - r) * c, m = r + (m - r) * c, h = Math.max(0, m - u);
			}
			n ? (t.style.top = `${u}px`, t.style.height = `${Math.max(0, h)}px`, t.style.left = "", t.style.width = "", t.style.bottom = "") : (t.style.left = `${u}px`, t.style.width = `${Math.max(0, h)}px`, t.style.top = "", t.style.height = "", t.style.bottom = ""), this.applyShape(t, s, u, h, i, a, e, n);
		}
	}
	_positionWrappedUnderline(e, t, n, r, i) {
		let a = Bn(t.color, this._ctx.getColorPalette());
		if (a === void 0) {
			e.style.display = "none", this._clearContinuationMarkers(t.id);
			return;
		}
		let { runs: o, firstRun: s } = this._computeWrappedRuns(t, n, r, i);
		if (o.length === 0) {
			e.style.display = "none", this._clearContinuationMarkers(t.id);
			return;
		}
		this._positionContinuationMarkers(t.id, o, s, a, i);
		let c = Math.min(...o.map((e) => e.left)), l = Math.max(...o.map((e) => e.right)), u = Math.min(...o.map((e) => e.top)), d = Math.max(...o.map((e) => e.bottom)), f = i ? Math.max(0, l - c) : n.width, p = i ? n.height : Math.max(0, d - u);
		e.style.left = i ? `${c}px` : "0px", e.style.top = i ? "0px" : `${u}px`, e.style.bottom = "auto", e.style.width = `${f}px`, e.style.height = `${p}px`, e.style.backgroundColor = "";
		let { svg: m, path: h } = this.ensureSvgPath(e);
		m.setAttribute("width", String(f)), m.setAttribute("height", String(p)), h.setAttribute("stroke", a), h.setAttribute("stroke-width", "2");
		let g = this._ctx.getHeaderPosition(), _ = i ? g === "right" : g === "bottom";
		h.setAttribute("d", this._wrappedPathData(o, i, _, c, u, 2));
	}
	_computeWrappedRuns(e, t, n, r) {
		let i = [], a;
		for (let o of e.panelIds) {
			let e = n.get(o);
			if (!e) continue;
			let s = e.value.element.getBoundingClientRect();
			if (s.width === 0 && s.height === 0) continue;
			let c = s.top - t.top, l = s.bottom - t.top, u = s.left - t.left, d = s.right - t.left, f = r ? u : c, p = i.find((e) => Math.abs((r ? e.left : e.top) - f) <= 2);
			p ? (p.top = Math.min(p.top, c), p.bottom = Math.max(p.bottom, l), p.left = Math.min(p.left, u), p.right = Math.max(p.right, d)) : (p = {
				top: c,
				bottom: l,
				left: u,
				right: d
			}, i.push(p)), a ??= p;
		}
		return {
			runs: i,
			firstRun: a
		};
	}
	_wrappedPathData(e, t, n, r, i, a) {
		let o = "";
		for (let s of e) if (t) {
			let e = n ? s.right - r - a / 2 : s.left - r + a / 2;
			o += `M ${e},${s.top} L ${e},${s.bottom} `;
		} else {
			let e = n ? s.top - i + a / 2 : s.bottom - i - a / 2;
			o += `M ${s.left},${e} L ${s.right},${e} `;
		}
		return o.trim();
	}
	_positionContinuationMarkers(e, t, n, r, i) {
		let a = t.filter((e) => e !== n), o = this._syncContinuationMarkers(e, a.length);
		a.forEach((e, t) => {
			let n = o[t];
			if (n.style.backgroundColor = r, i) {
				let t = (e.left + e.right) / 2;
				n.style.left = `${t - Un / 2}px`, n.style.top = `${e.top}px`;
			} else {
				let t = (e.top + e.bottom) / 2;
				n.style.left = `${e.left}px`, n.style.top = `${t - Un / 2}px`;
			}
		});
	}
	ensureSvgPath(e) {
		let t = e.firstElementChild;
		if (t?.tagName === "svg") return {
			svg: t,
			path: t.firstElementChild
		};
		e.replaceChildren();
		let n = document.createElementNS("http://www.w3.org/2000/svg", "svg");
		n.style.display = "block";
		let r = document.createElementNS("http://www.w3.org/2000/svg", "path");
		return r.setAttribute("fill", "none"), n.appendChild(r), e.appendChild(n), {
			svg: n,
			path: r
		};
	}
}, Gn = class extends Wn {
	_applyStraightLine(e, t, n, r, i, a, o) {
		let s = o ? i : r, c = o ? r : i;
		e.setAttribute("width", String(s)), e.setAttribute("height", String(c)), n.style.width = `${s}px`, n.style.height = `${c}px`, t.setAttribute("d", o ? `M ${a},0 L ${a},${r}` : `M 0,${a} L ${r},${a}`);
	}
	applyShape(e, t, n, r, i, a, o, s) {
		let c = i, l = r, u = Bn(t.color, this._ctx.getColorPalette());
		if (l <= 0 || c <= 0 || u === void 0) {
			e.style.display = "none";
			return;
		}
		e.style.display = "";
		let d;
		a && t.panelIds.includes(a) && (d = this._ctx.getTabMap().get(a));
		let { svg: f, path: p } = this.ensureSvgPath(e);
		p.setAttribute("stroke", u), p.setAttribute("stroke-width", "2");
		let m = this._ctx.getHeaderPosition(), h = !s && m === "bottom", g = s && m === "right", _, v;
		if (s ? (_ = g ? c - 2 : 2, v = g ? 2 : c - 2) : (_ = h ? 2 : c - 2, v = h ? c - 2 : 2), !d) {
			this._applyStraightLine(f, p, e, l, c, _, s);
			return;
		}
		let y = d.value.element.getBoundingClientRect(), b, x;
		if (s ? (b = Math.max(0, y.top - o.top - n), x = Math.min(l, y.bottom - o.top - n)) : (b = Math.max(0, y.left - o.left - n), x = Math.min(l, y.right - o.left - n)), x <= b) {
			this._applyStraightLine(f, p, e, l, c, _, s);
			return;
		}
		let S = v > _ ? 1 : -1;
		if (s) {
			let t = c, n = l;
			f.setAttribute("width", String(t)), f.setAttribute("height", String(n)), e.style.width = `${t}px`, e.style.height = `${n}px`;
			let r = [
				`M ${_},0`,
				`L ${_},${b - 6}`,
				`Q ${_},${b} ${_ + S * 6},${b}`,
				`L ${v - S * 6},${b}`,
				`Q ${v},${b} ${v},${b + 6}`,
				`L ${v},${x - 6}`,
				`Q ${v},${x} ${v - S * 6},${x}`,
				`L ${_ + S * 6},${x}`,
				`Q ${_},${x} ${_},${x + 6}`,
				`L ${_},${n}`
			].join(" ");
			p.setAttribute("d", r);
		} else {
			let t = l, n = c;
			f.setAttribute("width", String(t)), f.setAttribute("height", String(n)), e.style.width = `${t}px`, e.style.height = `${n}px`;
			let r = [
				`M 0,${_}`,
				`L ${b - 6},${_}`,
				`Q ${b},${_} ${b},${_ + S * 6}`,
				`L ${b},${v - S * 6}`,
				`Q ${b},${v} ${b + 6},${v}`,
				`L ${x - 6},${v}`,
				`Q ${x},${v} ${x},${v - S * 6}`,
				`L ${x},${_ + S * 6}`,
				`Q ${x},${_} ${x + 6},${_}`,
				`L ${t},${_}`
			].join(" ");
			p.setAttribute("d", r);
		}
	}
}, Kn = class extends Wn {
	applyShape(e, t, n, r, i, a, o, s) {
		let c = Bn(t.color, this._ctx.getColorPalette());
		r <= 0 || c === void 0 ? e.style.display = "none" : (e.style.display = "", e.firstElementChild && e.replaceChildren(), e.style.backgroundColor = c, s ? (e.style.width = "2px", e.style.height = `${r}px`) : (e.style.width = `${r}px`, e.style.height = "2px"));
	}
}, qn = /* @__PURE__ */ new Map(), Jn = class {
	get chipRenderers() {
		return this._chipRenderers;
	}
	get groupUnderlines() {
		return this._indicator?.underlines ?? qn;
	}
	get skipNextCollapseAnimation() {
		return this._skipNextCollapseAnimation;
	}
	set skipNextCollapseAnimation(e) {
		this._skipNextCollapseAnimation = e;
	}
	constructor(e, t) {
		this._ctx = e, this._callbacks = t, this._chipRenderers = /* @__PURE__ */ new Map(), this._indicator = null, this._skipNextCollapseAnimation = !1, this._pendingTransitionCleanups = /* @__PURE__ */ new Map();
	}
	update() {
		let e = this._ctx.group.model.getTabGroups(), t = /* @__PURE__ */ new Set();
		for (let n of e) t.add(n.id), this._ensureChipForGroup(n);
		for (let [e, r] of this._chipRenderers) if (!t.has(e)) {
			var n;
			r.chip.element.remove(), r.chip.dispose(), (n = r.dragSourcesDisposable) == null || n.dispose(), r.disposable.dispose(), this._chipRenderers.delete(e);
		}
		this.render();
	}
	refreshAccents() {
		for (let n of this._ctx.group.model.getTabGroups()) {
			var e, t;
			let r = this._chipRenderers.get(n.id);
			r == null || (t = (e = r.chip).update) == null || t.call(e, { tabGroup: n });
		}
		this.render();
	}
	render() {
		if (this._chipRenderers.size === 0 && (this._indicator?.underlines.size ?? 0) === 0) return;
		let e = this._ctx.group.model.getTabGroups().filter((e) => this._chipRenderers.has(e.id)), t = this._renderTabs(e);
		for (let n of e) t = this._collapseTabs(n) || t;
		this._skipNextCollapseAnimation = !1, this._syncIndicator(e, t);
	}
	_renderTabs(e) {
		let t = /* @__PURE__ */ new Map();
		for (let n of e) for (let e of n.panelIds) t.set(e, n);
		let n = /* @__PURE__ */ new Set(), r = !1;
		for (let { value: e } of this._ctx.getTabs()) {
			let i = t.get(e.panel.id);
			i && this._placeChip(i, e.panel.id, e.element) && n.add(i.id), r = this._renderTab(e, i) || r;
		}
		for (let [e, t] of this._chipRenderers) n.has(e) || t.chip.element.remove();
		return r;
	}
	_placeChip(e, t, n) {
		if (e.panelIds[0] !== t) return !1;
		let r = this._chipRenderers.get(e.id)?.chip.element;
		return r ? (r.nextSibling !== n && this._ctx.tabsList.insertBefore(r, n), !0) : !1;
	}
	_syncIndicator(e, t) {
		this._ensureIndicator(), this._indicator && (this._indicator.syncUnderlineElements(new Set(e.map((e) => e.id))), t ? this._indicator.trackUnderlines() : this._indicator.positionUnderlines());
	}
	updateDirection() {
		let e = this._ctx.getDirection() === "vertical";
		for (let [, t] of this._chipRenderers) {
			let n = e ? ["top"] : ["left"];
			t.dropTarget.setTargetZones(n), t.pointerDropTarget.setTargetZones(n);
		}
	}
	clearChipDropOverlays() {
		for (let [, n] of this._chipRenderers) {
			var e, t;
			(e = n.dropTarget) == null || e.clearOverlay(), (t = n.pointerDropTarget) == null || t.clearOverlay();
		}
	}
	snapshotChipSizes() {
		let e = this._ctx.getDirection() === "vertical", t = /* @__PURE__ */ new Map();
		for (let [n, r] of this._chipRenderers) {
			let i = r.chip.element, a = i.getBoundingClientRect(), o = getComputedStyle(i), s = e ? Number.parseFloat(o.marginTop) + Number.parseFloat(o.marginBottom) : Number.parseFloat(o.marginLeft) + Number.parseFloat(o.marginRight);
			t.set(n, (e ? a.height : a.width) + (s || 0));
		}
		return t;
	}
	positionUnderlines() {
		var e;
		(e = this._indicator) == null || e.positionUnderlines();
	}
	trackUnderlines() {
		var e;
		(e = this._indicator) == null || e.trackUnderlines();
	}
	setGroupDragImage(e, t, n) {
		if (!e.dataTransfer) return;
		let r = this._ctx.getDirection() === "vertical", i = this._ctx.tabsList.cloneNode(!0);
		r ? (i.classList.remove("dv-tabs-container-vertical", "dv-vertical"), i.classList.add("dv-horizontal"), i.style.writingMode = "horizontal-tb", i.style.height = `${this._ctx.tabsList.offsetWidth}px`) : i.style.height = `${this._ctx.tabsList.offsetHeight}px`, i.style.width = "auto", i.style.overflow = "visible", i.style.pointerEvents = "none";
		let a = Array.from(i.children), o = Array.from(this._ctx.tabsList.children);
		for (let e = a.length - 1; e >= 0; e--) o[e] !== n && a[e].remove();
		let s = document.createElement("div");
		s.className = "dv-groupview dv-active-group", s.style.position = "fixed", s.style.top = "-10000px", s.style.left = "0px", s.style.height = "auto", s.style.width = "auto", s.style.pointerEvents = "none";
		let c = document.createElement("div");
		c.className = "dv-tabs-and-actions-container", c.style.height = "auto", c.style.width = "auto", s.appendChild(c), c.appendChild(i), this._ctx.accessor.element.appendChild(s);
		let l = i.querySelector(".dv-tab-group-chip"), u = n.getBoundingClientRect(), d = e.clientX - u.left, f = e.clientY - u.top;
		if (l) {
			let t = l.getBoundingClientRect(), n = s.getBoundingClientRect(), r = t.left - n.left + d, i = t.top - n.top + f;
			e.dataTransfer.setDragImage(s, r, i);
		} else e.dataTransfer.setDragImage(s, d, f);
		requestAnimationFrame(() => {
			s.remove();
		});
	}
	cleanupTransition(e) {
		var t;
		(t = this._pendingTransitionCleanups.get(e)) == null || t(), this._pendingTransitionCleanups.delete(e);
	}
	updateDragAndDropState() {
		let e = W(this._ctx.accessor.options);
		for (let i of this._chipRenderers.values()) {
			var t, n, r;
			i.chip.element.draggable = e.html5, (t = i.html5DragSource) == null || t.setDisabled(!e.html5), (n = i.pointerDragSource) == null || n.setDisabled(!e.pointer), (r = i.pointerDragSource) == null || r.setTouchOnly(!e.pointerHandlesMouse);
		}
	}
	disposeChipDrag(e) {
		var t;
		let n = this._chipRenderers.get(e);
		n && ((t = n.dragSourcesDisposable) == null || t.dispose(), n.html5DragSource = void 0, n.pointerDragSource = void 0, n.dragSourcesDisposable = void 0);
	}
	_buildChipGhostElement(e) {
		let t = getComputedStyle(e), n = e.cloneNode(!0);
		return Array.from(t).forEach((e) => {
			n.style.setProperty(e, t.getPropertyValue(e), t.getPropertyPriority(e));
		}), n.style.position = "absolute", n;
	}
	disposeAll() {
		var e;
		(e = this._indicator) == null || e.dispose(), this._indicator = null;
		for (let [, e] of this._pendingTransitionCleanups) e();
		this._pendingTransitionCleanups.clear();
		for (let [, e] of this._chipRenderers) {
			var t;
			e.chip.element.remove(), e.chip.dispose(), (t = e.dragSourcesDisposable) == null || t.dispose(), e.disposable.dispose();
		}
		this._chipRenderers.clear();
	}
	_ensureIndicator() {
		let e = (this._ctx.accessor.options.theme?.tabGroupIndicator ?? "wrap") === "none" ? Kn : Gn;
		this._indicator && !(this._indicator instanceof e) && (this._indicator.dispose(), this._indicator = null), this._indicator ??= new e({
			tabsList: this._ctx.tabsList,
			getTabGroups: () => this._ctx.group.model.getTabGroups(),
			getActivePanelId: () => this._ctx.group.activePanel?.id,
			getTabMap: () => this._ctx.getTabMap(),
			getChipElement: (e) => this._chipRenderers.get(e)?.chip.element,
			getDirection: () => this._ctx.getDirection(),
			getHeaderPosition: () => this._ctx.group.model.headerPosition,
			getColorPalette: () => this._ctx.accessor.tabGroupColorPalette
		});
	}
	_createChipDragSources(e, t) {
		let n = W(this._ctx.accessor.options);
		e.element.draggable = n.html5;
		let r = d.getInstance(), i = () => (r.setData([new l(this._ctx.accessor.id, this._ctx.group.id, null, t.id)], l.prototype), { dispose: () => {
			r.clearData(l.prototype);
		} }), a = H.createDragSource(e.element, {
			getData: i,
			disabled: !n.html5,
			isCancelled: () => !W(this._ctx.accessor.options).html5,
			onDragStart: (n) => {
				"dataTransfer" in n && n.dataTransfer && this.setGroupDragImage(n, t, e.element), this._callbacks.onChipDragStart(t, e, n);
			},
			onDragEnd: (n) => {
				var r, i;
				(r = (i = this._callbacks).onChipDragEnd) == null || r.call(i, t, e, n);
			}
		}), o = () => {
			r.clearData(l.prototype);
		};
		e.element.addEventListener("dragend", o, { once: !0 });
		let s = U.createDragSource(e.element, {
			getData: i,
			disabled: !n.pointer,
			touchOnly: !n.pointerHandlesMouse,
			isCancelled: () => !W(this._ctx.accessor.options).pointer,
			createGhost: () => ({
				element: this._buildChipGhostElement(e.element),
				offsetX: 8,
				offsetY: 8
			}),
			onDragStart: (n) => {
				this._callbacks.onChipDragStart(t, e, n);
			}
		});
		return {
			html5DragSource: a,
			pointerDragSource: s,
			disposable: { dispose: () => {
				a.dispose(), s.dispose(), e.element.removeEventListener("dragend", o);
			} }
		};
	}
	_ensureChipForGroup(e) {
		let t = this._chipRenderers.get(e.id);
		if (t) {
			if (!t.html5DragSource) {
				let n = this._createChipDragSources(t.chip, e);
				t.html5DragSource = n.html5DragSource, t.pointerDragSource = n.pointerDragSource, t.dragSourcesDisposable = n.disposable;
			}
			return;
		}
		let n = this._ctx.accessor.options.createTabGroupChipComponent, r = n ? n(e) : new Vn(this._ctx.accessor.tabGroupColorPalette);
		r.init({
			tabGroup: e,
			api: this._ctx.accessor.api
		});
		let i = this._createChipDragSources(r, e), a = [
			e.onDidChange(() => {
				var t;
				(t = r.update) == null || t.call(r, { tabGroup: e }), this.render();
			}),
			e.onDidPanelChange(() => this.render()),
			e.onDidCollapseChange(() => this.render())
		], o = (t) => {
			var n;
			(n = this._chipRenderers.get(e.id)) == null || (n = n.pointerDragSource) == null || n.cancelPending(), this._callbacks.onChipContextMenu(e, t);
		};
		r instanceof Vn ? a.push(r.onContextMenu(o)) : a.push(new _n(r.element, { onLongPress: o }), w(r.element, "contextmenu", o));
		let s = {
			acceptedTargetZones: this._ctx.getDirection() === "vertical" ? ["top"] : ["left"],
			overlayModel: { activationSize: {
				value: 100,
				type: "percentage"
			} },
			canDisplayOverlay: (e, t) => {
				if (this._ctx.group.locked || this._ctx.accessor.options.disableDnd) return !1;
				let n = f();
				return this._ctx.accessor.id === n?.viewId ? !(this._ctx.accessor.options.theme?.tabAnimation === "smooth" && !n.tabGroupId) : this._ctx.group.model.canDisplayOverlay(e, t, "tab");
			}
		}, c = H.createDropTarget(r.element, s), l = U.createDropTarget(r.element, s), u = (t) => {
			this._callbacks.onChipDrop(e, t);
		};
		a.push(c, c.onDrop(u), l, l.onDrop(u));
		let d = new h(...a);
		this._chipRenderers.set(e.id, {
			chip: r,
			html5DragSource: i.html5DragSource,
			pointerDragSource: i.pointerDragSource,
			dragSourcesDisposable: i.disposable,
			disposable: d,
			dropTarget: c,
			pointerDropTarget: l
		}), e.collapsed && (this._skipNextCollapseAnimation = !0);
	}
	_renderTab(e, t) {
		var n;
		let r = e.element;
		k(r, "dv-tab--grouped", !!t);
		let i = t?.panelIds ?? [];
		if (k(r, "dv-tab--group-first", i[0] === e.panel.id), k(r, "dv-tab--group-last", i[i.length - 1] === e.panel.id), !t) return r.classList.remove("dv-tab--group-collapsed", "dv-tab--group-expanding"), r.style.removeProperty("width"), r.style.removeProperty("--dv-tab-group-color"), !1;
		if (zn(r, t.color, this._ctx.accessor.tabGroupColorPalette), t.collapsed || !r.classList.contains("dv-tab--group-collapsed")) return !1;
		let a = e.panel.id;
		r.classList.remove("dv-tab--group-collapsed"), r.classList.add("dv-tab--group-expanding"), (n = this._pendingTransitionCleanups.get(a)) == null || n();
		let o = () => {
			r.classList.remove("dv-tab--group-expanding"), r.style.removeProperty("width"), r.removeEventListener("transitionend", o), clearTimeout(s), this._pendingTransitionCleanups.delete(a);
		}, s = setTimeout(o, 300);
		return this._pendingTransitionCleanups.set(a, o), r.addEventListener("transitionend", o), !0;
	}
	_collapseTabs(e) {
		if (!e.collapsed) return !1;
		let t = this._ctx.getTabMap(), n = e.panelIds.flatMap((e) => {
			let n = t.get(e)?.value.element;
			return n && !n.classList.contains("dv-tab--group-collapsed") ? [n] : [];
		});
		if (n.length === 0) return !1;
		if (this._skipNextCollapseAnimation) {
			let n = [];
			for (let r of e.panelIds) {
				let e = t.get(r)?.value.element;
				e && (e.style.transition = "none", e.classList.add("dv-tab--group-collapsed"), n.push(e));
			}
			T(n[0]);
			for (let e of n) e.style.removeProperty("transition");
			return !1;
		}
		let r = this._ctx.getDirection() === "vertical";
		for (let e of n) {
			let t = e.getBoundingClientRect();
			r ? e.style.height = `${t.height}px` : e.style.width = `${t.width}px`, T(e), e.classList.add("dv-tab--group-collapsed");
		}
		return !0;
	}
};
function Yn(e, t, n) {
	return e - t < n - e ? t : n;
}
var Xn = class {
	constructor(e) {
		this.isPinned = e, this._pinned = [], this._items = [], this._panels = /* @__PURE__ */ new Map();
	}
	get size() {
		return this._panels.size;
	}
	toArray() {
		let e = [...this._pinned];
		for (let t of this._items) if ("panel" in t) e.push(t.panel);
		else for (let n of t.tabGroup.panelIds) {
			let t = this._panels.get(n);
			t && e.push(t);
		}
		return e;
	}
	has(e) {
		return this._panels.has(e);
	}
	tabGroupOf(e) {
		for (let t of this._items) if ("tabGroup" in t && t.tabGroup.containsPanel(e)) return t.tabGroup;
	}
	tabGroups() {
		return this._items.flatMap((e) => "tabGroup" in e ? [e.tabGroup] : []);
	}
	add(e, t, n) {
		this._panels.set(e.id, e);
		let r = "tabGroup" in t ? n : t.index;
		this.isPinned(e) ? this._pinned.splice(this.clampPinned(r), 0, e) : "tabGroup" in t && !t.tabGroup.isDisposed ? this.addMember(e.id, t.tabGroup, t.index, () => this.slotForIndex(n)) : this._items.splice(this.slotForIndex(r), 0, { panel: e });
	}
	move(e, t) {
		let n = this._panels.get(e);
		if (!n) return;
		if (this._pinned.includes(n)) {
			"tabGroup" in t || (this._pinned.splice(this._pinned.indexOf(n), 1), this._pinned.splice(this.clampPinned(t.index), 0, n));
			return;
		}
		let r = this.tabGroupOf(e);
		if ("tabGroup" in t) {
			let n = t.tabGroup;
			if (n.isDisposed) return;
			if (n === r) {
				n.removeMember(e), n.insertMember(e, t.index);
				return;
			}
			r && this.leave(e);
			let i = this.slotOfPanel(e);
			this._items.splice(i, 1), this.addMember(e, n, t.index, () => i);
		} else this.detach(e), this._items.splice(this.slotForIndex(t.index), 0, { panel: n });
	}
	reconcilePinned() {
		let e = [], t = this._pinned.filter((e) => !this.isPinned(e));
		for (let e of t) this._pinned.splice(this._pinned.indexOf(e), 1);
		this._items.splice(0, 0, ...t.map((e) => ({ panel: e }))), e.push(...t.map((e) => ({ panel: e })));
		let n = this.toArray().filter((e) => this.isPinned(e) && !this._pinned.includes(e));
		for (let t of n) {
			let n = this.tabGroupOf(t.id);
			this.detach(t.id), this._pinned.push(t), e.push({
				panel: t,
				leftTabGroup: n
			});
		}
		return e;
	}
	leave(e) {
		let t = this.tabGroupOf(e), n = this._panels.get(e);
		if (!t || !n) return;
		let r = t.indexOfPanel(e) === 0, i = this.slotOfTabGroup(t);
		return this.removeMember(t, e), this.slotOfTabGroup(t) === -1 || r ? this._items.splice(i, 0, { panel: n }) : this._items.splice(i + 1, 0, { panel: n }), t;
	}
	remove(e) {
		let t = this.tabGroupOf(e), n = this._pinned.findIndex((t) => t.id === e);
		return n === -1 ? this.detach(e) : this._pinned.splice(n, 1), this._panels.delete(e), t;
	}
	moveTabGroup(e, t) {
		let n = this.slotOfTabGroup(e);
		n !== -1 && (this._items.splice(n, 1), this._items.splice(this.slotForIndex(t), 0, { tabGroup: e }));
	}
	unwrap(e) {
		let t = this.slotOfTabGroup(e);
		if (t === -1) return;
		let n = [];
		for (let t of e.panelIds) {
			let e = this._panels.get(t);
			e && n.push({ panel: e });
		}
		this._items.splice(t, 1, ...n);
	}
	slotForIndex(e) {
		let t = e - this._pinned.length, n = this._items.length, r = 0;
		for (let e = 0; e < this._items.length; e++) {
			if (t <= r) {
				n = e;
				break;
			}
			let i = r + this.lengthOf(this._items[e]);
			if (t < i) {
				n = Yn(t, r, i) === r ? e : e + 1;
				break;
			}
			r = i;
		}
		return n;
	}
	clampPinned(e) {
		return Math.max(0, Math.min(e, this._pinned.length));
	}
	addMember(e, t, n, r) {
		this.slotOfTabGroup(t) === -1 && this._items.splice(this.clampSlot(r()), 0, { tabGroup: t }), t.insertMember(e, n);
	}
	detach(e) {
		let t = this.tabGroupOf(e);
		if (t) {
			this.removeMember(t, e);
			return;
		}
		let n = this.slotOfPanel(e);
		n !== -1 && this._items.splice(n, 1);
	}
	removeMember(e, t) {
		if (e.removeMember(t), e.isEmpty) {
			let t = this.slotOfTabGroup(e);
			t !== -1 && this._items.splice(t, 1);
		}
	}
	lengthOf(e) {
		return "panel" in e ? 1 : e.tabGroup.size;
	}
	clampSlot(e) {
		return Math.max(0, Math.min(e, this._items.length));
	}
	slotOfPanel(e) {
		return this._items.findIndex((t) => "panel" in t && t.panel.id === e);
	}
	slotOfTabGroup(e) {
		return this._items.findIndex((t) => "tabGroup" in t && t.tabGroup === e);
	}
};
function Zn(e, t) {
	return e - +(t !== -1 && t < e);
}
function Qn(e) {
	return e.sourceIndex === -1 ? null : e.sourceTabId;
}
function $n(e, t) {
	return t === "vertical" ? e.height : e.width;
}
function er(e, t) {
	return t === "vertical" ? e.top : e.left;
}
function tr(e, t) {
	return t === "vertical" ? e.clientY : e.clientX;
}
var nr = class extends h {
	get _tabs() {
		return this.host.tabItems;
	}
	get _tabMap() {
		return this.host.tabMap;
	}
	get _tabsList() {
		return this.host.tabsList;
	}
	get _direction() {
		return this.host.direction;
	}
	get group() {
		return this.host.groupPanel;
	}
	get accessor() {
		return this.host.component;
	}
	get _tabGroupManager() {
		return this.host.tabGroupManager;
	}
	get _wrapMode() {
		return this._tabsList.classList.contains(En);
	}
	get animState() {
		return this._animState;
	}
	beginDrag(e, t = !1) {
		this._animState = e, this._pendingCollapse = t;
	}
	settleCollapse(e) {
		if (this._pendingCollapse = !1, this._animState) {
			var t;
			(t = this._animState).currentInsertionIndex ?? (t.currentInsertionIndex = e);
		}
		return this._animState;
	}
	take() {
		let e = this._animState;
		return this._animState = null, this._pendingCollapse = !1, e;
	}
	remeasure() {
		this._animState && (this._animState.tabPositions = this.snapshotTabPositions(), this._animState.chipSizes = this._tabGroupManager.snapshotChipSizes(), this.applyDragOverTransforms());
	}
	set voidContainerElement(e) {
		this._voidContainer = e;
	}
	constructor(e) {
		super(), this.host = e, this._animState = null, this._pendingMarginCleanups = /* @__PURE__ */ new Map(), this._pendingCollapse = !1, this._flipTransitionCleanup = null, this._voidContainer = null, this._extendedDropZone = null, this._pointerInsideTabsList = !1, this._wrapIndicatorEl = null, this.addDisposables({ dispose: () => {
			var e;
			(e = this._flipTransitionCleanup) == null || e.call(this);
		} });
	}
	setExtendedDropZone(e) {
		this._extendedDropZone = e;
	}
	setExternalInsertionIndex(e) {
		this._animState && e !== this._animState.currentInsertionIndex && (this._animState.currentInsertionIndex = e, this.applyDragOverTransforms());
	}
	clearExternalAnimState() {
		this._animState && (this.resetTabTransforms(), this._animState.sourceIndex === -1 ? this._animState = null : this._animState.currentInsertionIndex = null);
	}
	snapshotTabPositions() {
		let e = /* @__PURE__ */ new Map();
		for (let t of this._tabs) e.set(t.value.panel.id, t.value.element.getBoundingClientRect());
		return e;
	}
	_mainAxisSize(e) {
		return $n(e, this._direction);
	}
	_mainAxisStart(e) {
		return er(e, this._direction);
	}
	_mainAxisCoord(e, t) {
		return tr({
			clientX: e,
			clientY: t
		}, this._direction);
	}
	get _gapMarginProperty() {
		return this._direction === "vertical" ? "margin-top" : "margin-left";
	}
	_isFromThisStrip(e) {
		return e.viewId === this.accessor.id && e.groupId === this.group.id;
	}
	get _localSourceTabId() {
		return this._animState ? Qn(this._animState) : null;
	}
	getAverageTabSize() {
		if (this._tabs.length === 0) return 0;
		let e = 0;
		for (let t of this._tabs) e += this._mainAxisSize(t.value.element.getBoundingClientRect());
		return e / this._tabs.length;
	}
	handlePointerDragMove(e, t) {
		let n = me(this._tabsList).elementFromPoint(e, t);
		n && (this._tabsList.contains(n) || this._extendedDropZone && this._extendedDropZone.contains(n)) ? (this._pointerInsideTabsList = !0, this.processDragOver(e, t)) : this._pointerInsideTabsList && (this._pointerInsideTabsList = !1, this.processDragLeave(n));
	}
	handlePointerDragEnd(e) {
		if (e && this._animState?.currentInsertionIndex != null && this.shouldCommitPointerRelease(e)) {
			let t = this._animState.sourceTabGroupId;
			if (t) {
				let n = this._animState.currentInsertionIndex;
				this._animState = null, this.commitGroupMove(t, n, e.pointerEvent);
			} else this.commitPointerReorder(e.pointerEvent);
		}
		this._pointerInsideTabsList = !1, this.resetDragAnimation();
	}
	pointerReleaseOwner() {
		if ((this._animState?.sourceIndex ?? -1) !== -1) return "own";
		let e = f();
		return e?.viewId === this.accessor.id && e.groupId !== this.group.id && this.takesOverExternalDrag(e) ? "external" : null;
	}
	takesOverExternalDrag(e) {
		return this.accessor.options.theme?.tabAnimation === "smooth" && !this.group.locked && (e.panelId !== null || !!e.tabGroupId);
	}
	shouldCommitPointerRelease(e) {
		let t = this.pointerReleaseOwner();
		return t === null || t === "external" && !(e.dropped && he(e.pointerEvent) === this._tabsList.ownerDocument) ? !1 : this.isPointInsideTabsList(e.clientX, e.clientY);
	}
	isPointInsideTabsList(e, t) {
		let n = me(this._tabsList).elementFromPoint(e, t);
		return !!n && this._tabsList.contains(n);
	}
	resolveTabDrop(e) {
		let t = e.currentInsertionIndex;
		if (t === null) return null;
		let n = {
			id: Qn(e),
			index: e.sourceIndex
		}, r = this.dropAt(t, n, e.targetTabGroupId);
		return this.isNoOpDrop(r.index, n, r.targetTabGroupId) ? null : r;
	}
	dropAt(e, t, n) {
		let r = Zn(e, t.index), i = n === null ? void 0 : this.group.model.getTabGroups().find((e) => e.id === n);
		if (!i) return {
			index: r,
			targetTabGroupId: n
		};
		let a = 0;
		for (let n = 0; n < e && n < this._tabs.length; n++) {
			let e = this._tabs[n].value.panel.id;
			e !== t.id && i.panelIds.includes(e) && a++;
		}
		return {
			index: r,
			targetTabGroupId: n,
			indexInTabGroup: a
		};
	}
	isNoOpDrop(e, t, n) {
		return t.id !== null && e === t.index && n === (this.group.model.getTabGroupForPanel(t.id)?.id ?? null);
	}
	commitPointerReorder(e) {
		let t = this._animState;
		if (t?.currentInsertionIndex == null) return;
		let n = this.resolveTabDrop(t);
		this._animState = null, this.clearWrapDropIndicator(), this.uncollapseSourceTab(t.sourceTabId), n && (this.resetTabTransforms(), this.host.fireDrop(V({ event: e }, n)));
	}
	processDragOver(e, t) {
		if (this.accessor.options.disableDnd || (this._dropStaleAnimState(), !this._animState && !this._initAnimStateForExternalDrag())) return !1;
		if (this._animState.sourceIndex !== -1) {
			var n;
			(n = this.group.model.dropTargetContainer) == null || (n = n.model) == null || n.clear();
		}
		return this.handleDragOver({
			clientX: e,
			clientY: t
		}), !0;
	}
	_dropStaleAnimState() {
		if (!this._animState) return;
		let e = f();
		e?.tabGroupId && !this._isFromThisStrip(e) && this._animState.sourceTabGroupId !== e.tabGroupId && (this._animState = null);
	}
	_initAnimStateForExternalDrag() {
		let e = f();
		if (this.accessor.options.theme?.tabAnimation !== "smooth" && !e?.tabGroupId || !e || !(e.panelId || e.tabGroupId) || this._isFromThisStrip(e) || this.group.locked) return !1;
		let t = this.getAverageTabSize();
		return this._animState = e.tabGroupId ? this._makeGroupDragAnimState(e, t) : this._makeTabDragAnimState(e, t), !0;
	}
	_makeGroupDragAnimState(e, t) {
		let n = (e.viewId === this.accessor.id ? this.accessor.getPanel(e.groupId) : void 0)?.model.getTabGroups().find((t) => t.id === e.tabGroupId), r = t * (n?.panelIds.length ?? 1) + t;
		return {
			sourceTabId: "",
			sourceIndex: -1,
			tabPositions: this.snapshotTabPositions(),
			chipSizes: this._tabGroupManager.snapshotChipSizes(),
			currentInsertionIndex: null,
			targetTabGroupId: null,
			sourceTabGroupId: e.tabGroupId,
			sourceGroupPanelIds: n ? new Set(n.panelIds) : /* @__PURE__ */ new Set(),
			sourceChipSize: t,
			cursorOffsetFromDragStart: r / 2,
			sourceGapSize: r,
			containerStart: this._mainAxisStart(this._tabsList.getBoundingClientRect())
		};
	}
	_makeTabDragAnimState(e, t) {
		return {
			sourceTabId: e.panelId,
			sourceIndex: -1,
			tabPositions: this.snapshotTabPositions(),
			chipSizes: this._tabGroupManager.snapshotChipSizes(),
			currentInsertionIndex: null,
			targetTabGroupId: null,
			sourceTabGroupId: null,
			sourceGroupPanelIds: null,
			sourceChipSize: 0,
			cursorOffsetFromDragStart: t / 2,
			sourceGapSize: t,
			containerStart: this._mainAxisStart(this._tabsList.getBoundingClientRect())
		};
	}
	processDragLeave(e) {
		this._animState && (e && this._tabsList.contains(e) || (e && this._extendedDropZone?.contains(e) ? (this.resetTabTransforms(), this._animState.currentInsertionIndex = null) : this._voidContainer && e && (e === this._voidContainer || this._voidContainer.contains(e)) || (this.resetTabTransforms(), this._animState.sourceIndex === -1 ? (this.clearHeaderAnchorOverlay(), this._animState = null) : this._animState.currentInsertionIndex = null)));
	}
	clearHeaderAnchorOverlay() {
		var e;
		let t = this.group.model.dropTargetContainer, n = t?.renderedOutline;
		n && ![
			this._tabsList,
			this._voidContainer,
			this._extendedDropZone
		].some((e) => e?.contains(n)) || t == null || (e = t.model) == null || e.clear();
	}
	handleDragOver(e) {
		if (!this._animState) return;
		if (this._wrapMode && !this._animState.sourceTabGroupId) {
			this.handleWrappedDragOver(e.clientX, e.clientY ?? 0);
			return;
		}
		let t = this._mainAxisCoord(e.clientX, e.clientY ?? 0), n = this._walkStrip(), { insertionIndex: r, targetTabGroupId: i } = this._resolveDragOver(t, n);
		(r !== this._animState.currentInsertionIndex || i !== this._animState.targetTabGroupId) && (this._animState.currentInsertionIndex = r, this._animState.targetTabGroupId = i, this.accessor.options.theme?.tabAnimation === "smooth" && this.applyDragOverTransforms(!1, n));
	}
	_walkStrip() {
		let e = this._animState, t = [], n = [], r = 0;
		for (let i = 0; i < this._tabs.length; i++) {
			let a = this._tabs[i].value, o = a.panel.id;
			if (o === this._localSourceTabId || e.sourceGroupPanelIds?.has(o)) continue;
			let s = this._tabGroupAt(i), c = s?.panelIds[0] === o ? e.chipSizes.get(s.id) ?? 0 : 0, l = this._mainAxisSize(e.tabPositions.get(o) ?? a.element.getBoundingClientRect());
			t.push({
				index: i,
				start: r,
				chip: c,
				size: l
			}), r += c + l;
			let u = n[n.length - 1];
			s && u?.tabGroup === s ? u.last = i : s && n.push({
				tabGroup: s,
				first: i,
				last: i
			});
		}
		return {
			stops: t,
			spans: n,
			end: r
		};
	}
	_resolveDragOver(e, t) {
		let n = this._animState, r = this._insertionIndex(e, t);
		if (r === null) return {
			insertionIndex: null,
			targetTabGroupId: null
		};
		if (n.sourceTabGroupId) {
			let e = t.spans.find(({ first: e, last: t }) => r >= e && r <= t);
			return {
				insertionIndex: e ? Yn(r, e.first, e.last + 1) : r,
				targetTabGroupId: null
			};
		}
		let i = n.containerStart + this._offsetAt(t, r), { prev: a, next: o } = this._slotNeighbours(r, this._localSourceTabId), s = this.tabGroupAtSlot(r, {
			id: this._localSourceTabId,
			index: n.sourceIndex
		}, (t, a) => {
			let s = t.collapsed && a === o && o !== r ? .5 : 1, c = n.chipSizes.get(t.id) ?? 0;
			return e >= i + c * s;
		}), c = this._tabGroupAt(o);
		return {
			insertionIndex: o !== r && c && c.id === s && this._tabGroupAt(a) !== c ? o : r,
			targetTabGroupId: s
		};
	}
	_insertionIndex(e, t) {
		let n = this._animState, r = e - n.cursorOffsetFromDragStart - n.containerStart, i = null;
		for (let e of t.stops) if (e.start + e.chip + e.size / 2 <= r) i = e.index + 1;
		else {
			i ??= e.index;
			break;
		}
		return i;
	}
	_offsetAt(e, t) {
		return e.stops.find((e) => e.index >= t)?.start ?? e.end;
	}
	handleWrappedDragOver(e, t) {
		if (!this._animState) return;
		let n = this.computeWrappedInsertionIndex(e, t), r = this._wrappedTargetTabGroup(n, e, t);
		(n !== this._animState.currentInsertionIndex || r !== this._animState.targetTabGroupId) && (this._animState.currentInsertionIndex = n, this._animState.targetTabGroupId = r, this.updateWrapDropIndicator(n));
	}
	_wrappedTargetTabGroup(e, t, n) {
		return this.tabGroupAtSlot(e, {
			id: this._localSourceTabId,
			index: this._animState.sourceIndex
		}, (e, r) => this._pastChip(e, r, t, n));
	}
	tabGroupAtSlot(e, t, n) {
		if (this._tabGroupManager.chipRenderers.size === 0) return null;
		let { prev: r, next: i } = this._slotNeighbours(e, t.id), a = this._tabGroupAt(i);
		if (a && (a === this._tabGroupAt(r) || n(a, i))) return a.id;
		let o = this._tabGroupAt(t.index);
		return !o || e !== t.index && e !== t.index + 1 ? null : o.panelIds[0] !== t.id || n(o, t.index) ? o.id : null;
	}
	_slotNeighbours(e, t) {
		let n = (e) => this._tabs[e].value.panel.id === t, r = e - 1;
		for (; r >= 0 && n(r);) r--;
		let i = e;
		for (; i < this._tabs.length && n(i);) i++;
		return {
			prev: r,
			next: i
		};
	}
	_tabGroupAt(e) {
		if (!(e < 0 || e >= this._tabs.length || this._tabGroupManager.chipRenderers.size === 0)) return this.group.model.getTabGroupForPanel(this._tabs[e].value.panel.id);
	}
	_pastChip(e, t, n, r) {
		let i = this._direction === "vertical", a = i ? n : r, o = i ? r : n, s = this._tabs[t].value.element.getBoundingClientRect(), c = i ? s.left : s.top, l = i ? s.right : s.bottom;
		if (a < c || a > l) return !1;
		let u = this._tabGroupManager.chipRenderers.get(e.id)?.chip.element.getBoundingClientRect();
		if (!u) return !0;
		let [d, f] = i ? [u.left, u.right] : [u.top, u.bottom];
		return f <= c || d >= l || o >= (i ? u.bottom : u.right);
	}
	computeWrappedInsertionIndex(e, t) {
		let n = this._direction === "vertical", r = this._wrappedDragEntries();
		if (r.length === 0) return this._tabs.length;
		let i = n ? e : t, a = n ? t : e, o = (e) => n ? e.left : e.top, s = (e) => n ? e.right : e.bottom, c = (e) => n ? e.top : e.left, l = (e) => n ? e.height : e.width, u = this._bucketWrappedLines(r, o, s), d = [...(u.find((e) => i >= e.start && i <= e.end) ?? this._nearestWrappedLine(u, i)).items].sort((e, t) => c(e.rect) - c(t.rect));
		for (let e of d) if (a < c(e.rect) + l(e.rect) / 2) return e.index;
		return d[d.length - 1].index + 1;
	}
	_wrappedDragEntries() {
		let e = this._localSourceTabId, t = this._animState?.sourceGroupPanelIds, n = [];
		for (let r = 0; r < this._tabs.length; r++) {
			let i = this._tabs[r].value;
			i.panel.id !== e && (t?.has(i.panel.id) || n.push({
				index: r,
				rect: i.element.getBoundingClientRect()
			}));
		}
		return n;
	}
	_bucketWrappedLines(e, t, n) {
		let r = [];
		for (let i of e) {
			let e = t(i.rect), a = r.find((t) => Math.abs(t.start - e) <= 2);
			a ? (a.items.push(i), a.end = Math.max(a.end, n(i.rect))) : r.push({
				start: e,
				end: n(i.rect),
				items: [i]
			});
		}
		return r.sort((e, t) => e.start - t.start), r;
	}
	_nearestWrappedLine(e, t) {
		let n = (e) => t < e.start ? e.start - t : t - e.end;
		return e.reduce((e, t) => n(t) < n(e) ? t : e, e[0]);
	}
	updateWrapDropIndicator(e) {
		this.clearWrapDropIndicator();
		let t = this._tabs.length;
		if (t === 0) return;
		let n = this._localSourceTabId;
		if (e < t) {
			let t = this._tabs[e].value.element;
			if (this._tabs[e].value.panel.id === n) return;
			t.classList.add("dv-tab--reorder-before"), this._wrapIndicatorEl = t;
		} else {
			let e = this._tabs[t - 1].value.element;
			e.classList.add("dv-tab--reorder-after"), this._wrapIndicatorEl = e;
		}
	}
	clearWrapDropIndicator() {
		var e;
		(e = this._wrapIndicatorEl) == null || e.classList.remove("dv-tab--reorder-before", "dv-tab--reorder-after"), this._wrapIndicatorEl = null;
	}
	_removeClassInstantlyBatch(e, t) {
		let n = [];
		for (let r of e) r.classList.contains(t) && (r.style.transition = "none", k(r, t, !1), n.push(r));
		if (n.length > 0) {
			T(n[0]);
			for (let e of n) e.style.removeProperty("transition");
		}
	}
	uncollapseSourceTab(e) {
		let t = this._tabMap.get(e);
		t && this._removeClassInstantlyBatch([t.value.element], "dv-tab--dragging");
	}
	applyDragOverTransforms(e = !1, t) {
		if (this._wrapMode) return;
		if (this._animState?.currentInsertionIndex == null) {
			this.resetTabTransforms();
			return;
		}
		if (this._pendingCollapse) return;
		let n = this._animState.currentInsertionIndex, r = this._computeGapSize(), i = this._computeChipToShift(n, t ?? this._walkStrip());
		this._applyGapMargins(n, r, i, e);
	}
	_computeGapSize() {
		let e = this._animState;
		if (e.sourceTabGroupId && e.sourceGroupPanelIds) return e.sourceGapSize;
		let t = this._localSourceTabId, n = t === null ? void 0 : e.tabPositions.get(t);
		return n ? this._mainAxisSize(n) : this.getAverageTabSize();
	}
	_computeChipToShift(e, { stops: t, spans: n }) {
		let r = this._animState, i = t.find((t) => t.index >= e), a = n.find((e) => e.first === i?.index)?.tabGroup;
		return !a || a.panelIds.includes(this._localSourceTabId ?? "") || r.targetTabGroupId !== null && !(r.targetTabGroupId === a.id && a.collapsed) ? null : this._tabGroupManager.chipRenderers.get(a.id)?.chip.element ?? null;
	}
	_applyGapMargins(e, t, n, r) {
		let i = this._animState, a = i.sourceGroupPanelIds, o = !1;
		for (let [e, t] of this._tabGroupManager.chipRenderers) e !== i.sourceTabGroupId && this._clearMargin(t.chip.element, r);
		n && (this._setMargin(n, `${t}px`, r), o = !0);
		for (let n = 0; n < this._tabs.length; n++) {
			let s = this._tabs[n].value;
			s.panel.id !== i.sourceTabId && (a?.has(s.panel.id) || (!o && n >= e ? (this._setMargin(s.element, `${t}px`, r), o = !0) : this._clearMargin(s.element, r)));
		}
		this._tabGroupManager.trackUnderlines();
	}
	_shiftingClass(e) {
		return e.classList.contains("dv-tab-group-chip") ? "dv-tab-group-chip--shifting" : "dv-tab--shifting";
	}
	_setMargin(e, t, n) {
		let r = this._gapMarginProperty;
		n ? (e.style.transition = "none", e.style.setProperty(r, t), T(e), e.style.removeProperty("transition")) : e.style.setProperty(r, t), k(e, this._shiftingClass(e), !0);
	}
	_clearMargin(e, t) {
		let n = this._shiftingClass(e), r = this._gapMarginProperty, i = this._pendingMarginCleanups.get(e);
		if (i && i(), t || !e.style.getPropertyValue(r)) e.style.removeProperty(r), k(e, n, !1);
		else {
			e.style.setProperty(r, "0px"), k(e, n, !0);
			let t = () => {
				e.style.removeProperty(r), k(e, n, !1), e.removeEventListener("transitionend", t), clearTimeout(i), this._pendingMarginCleanups.delete(e);
			}, i = setTimeout(t, 300);
			this._pendingMarginCleanups.set(e, t), e.addEventListener("transitionend", t);
		}
	}
	resetTabTransforms() {
		this.clearWrapDropIndicator();
		for (let [, e] of this._pendingMarginCleanups) e();
		this._pendingMarginCleanups.clear();
		for (let e of this._tabs) e.value.element.style.removeProperty("margin-left"), e.value.element.style.removeProperty("margin-right"), e.value.element.style.removeProperty("margin-top"), e.value.element.style.removeProperty("margin-bottom"), e.value.element.style.removeProperty("transform"), k(e.value.element, "dv-tab--shifting", !1);
		for (let [, e] of this._tabGroupManager.chipRenderers) e.chip.element.style.removeProperty("margin-left"), e.chip.element.style.removeProperty("margin-top"), k(e.chip.element, "dv-tab-group-chip--shifting", !1);
		this._tabGroupManager.positionUnderlines();
	}
	commitGroupMove(e, t, n) {
		let r = f();
		this._tabGroupManager.disposeChipDrag(e), this._tabGroupManager.clearChipDropOverlays();
		let i = this.group.model.getTabGroups().some((t) => t.id === e);
		if (!i && !r || !this.group.model.confirmTabGroupDrop(n, t, r)) this._clearGroupDragClasses(e), this.resetTabTransforms();
		else if (i) {
			if (this.accessor.options.theme?.tabAnimation === "smooth") {
				this._clearGroupDragClasses(e);
				let n = this.snapshotTabPositions();
				this.resetTabTransforms(), this.group.model.moveTabGroup(e, t), this.runFlipAnimation(n, "", !1);
			} else this._tabGroupManager.skipNextCollapseAnimation = !0, this.group.model.moveTabGroup(e, t);
		} else r && (this.resetTabTransforms(), this.accessor.moveGroupOrPanel({
			from: {
				groupId: r.groupId,
				tabGroupId: r.tabGroupId ?? e
			},
			to: {
				group: this.group,
				position: "center",
				index: t
			}
		}));
	}
	_clearGroupDragClasses(e) {
		let t = this._tabGroupManager.chipRenderers.get(e);
		t && this._removeClassInstantlyBatch([t.chip.element], "dv-tab-group-chip--dragging"), this._removeClassInstantlyBatch(this._tabs.map((e) => e.value.element), "dv-tab--dragging");
		let n = this._tabGroupManager.groupUnderlines.get(e);
		n && n.style.removeProperty("display"), this._tabGroupManager.skipNextCollapseAnimation = !0;
	}
	resetDragAnimation() {
		if (this._pendingCollapse = !1, this._animState) {
			this.resetTabTransforms(), this._animState.sourceTabGroupId ? this._clearGroupDragClasses(this._animState.sourceTabGroupId) : this._removeClassInstantlyBatch(this._tabs.map((e) => e.value.element), "dv-tab--dragging"), this._animState = null;
			for (let [, e] of this._tabGroupManager.groupUnderlines) e.style.removeProperty("display");
		}
	}
	runFlipAnimation(e, t, n = !1, r) {
		if (this._wrapMode) return;
		let i = !1;
		for (let a = 0; a < this._tabs.length; a++) this._applyFlipTransform(this._tabs[a], a, t, n, e, r) && (i = !0);
		i && this._scheduleFlipReset();
	}
	_applyFlipTransform(e, t, n, r, i, a) {
		let o = this._direction === "vertical", s = e.value.panel.id;
		if (s === n) {
			if (!r) return !1;
			let t = e.value.element.getBoundingClientRect();
			return e.value.element.style.transform = o ? `translateY(${t.height}px)` : `translateX(${t.width}px)`, k(e.value.element, "dv-tab--shifting", !0), !0;
		}
		if (a !== void 0 && (t < a.from || t > a.to)) return !1;
		let c = i.get(s);
		if (!c) return !1;
		let l = e.value.element.getBoundingClientRect(), u = o ? c.top - l.top : c.left - l.left;
		return Math.abs(u) < 1 ? !1 : (e.value.element.style.transform = o ? `translateY(${u}px)` : `translateX(${u}px)`, k(e.value.element, "dv-tab--shifting", !0), !0);
	}
	_scheduleFlipReset() {
		requestAnimationFrame(() => {
			var e;
			for (let e of this._tabs) e.value.element.style.transform && (e.value.element.style.transform = "");
			this._tabGroupManager.trackUnderlines(), (e = this._flipTransitionCleanup) == null || e.call(this);
			let t = (e) => {
				if (e.propertyName === "transform") {
					n();
					for (let e of this._tabs) k(e.value.element, "dv-tab--shifting", !1);
					this._tabGroupManager.positionUnderlines();
				}
			}, n = () => {
				this._tabsList.removeEventListener("transitionend", t), this._flipTransitionCleanup = null;
			};
			this._flipTransitionCleanup = n, this._tabsList.addEventListener("transitionend", t);
		});
	}
}, rr = class extends h {
	get _animState() {
		return this._reorder.animState;
	}
	get tabItems() {
		return this._tabs;
	}
	get tabMap() {
		return this._tabMap;
	}
	get tabsList() {
		return this._tabsList;
	}
	get groupPanel() {
		return this.group;
	}
	get component() {
		return this.accessor;
	}
	get tabGroupManager() {
		return this._tabGroupManager;
	}
	fireDrop(e) {
		this._onDrop.fire(e);
	}
	setOverflowExclude(e) {
		this._overflowExclude = e, this.refreshOverflow();
	}
	_isExcludedFromOverflow(e) {
		return !!e.panel.api?.isPinned || this._overflowExclude(e.panel.id);
	}
	setForcedOverflow(e) {
		this._forcedOverflow = e, this.refreshOverflow();
	}
	refreshOverflow() {
		this._showTabsOverflowControl && this.toggleDropdown({ reset: !1 }), this._applyPinnedSticky();
	}
	setPinnedSticky(e) {
		this._pinnedSticky !== e && (this._pinnedSticky = e, this._applyPinnedSticky());
	}
	_applyPinnedSticky() {
		let e = this._pinnedSticky ? this._tabs.filter((e) => this._isExcludedFromOverflow(e.value)) : [];
		if (e.length === 0 && !this._hasPinnedStickyStyling) return;
		for (let e of this._tabs) {
			let t = e.value.element;
			t.classList.contains("dv-tab--pinned-sticky") && (t.classList.remove("dv-tab--pinned-sticky"), t.style.removeProperty("--dv-pinned-sticky-left"));
		}
		if (e.length === 0) {
			this._hasPinnedStickyStyling = !1;
			return;
		}
		let t = e.map((e) => e.value.element.offsetLeft);
		e.forEach((e, n) => {
			let r = e.value.element;
			r.classList.add("dv-tab--pinned-sticky"), r.style.setProperty("--dv-pinned-sticky-left", `${t[n]}px`);
		}), this._hasPinnedStickyStyling = !0;
	}
	get showTabsOverflowControl() {
		return this._showTabsOverflowControl;
	}
	set showTabsOverflowControl(e) {
		if (this._showTabsOverflowControl != e) {
			if (this._showTabsOverflowControl = e, e) {
				let e = new te(this._tabsList);
				this._observerDisposable.value = new h(e, e.onDidChange((e) => {
					let t = e.hasScrollX || e.hasScrollY;
					this.toggleDropdown({ reset: !t }), this._applyPinnedSticky(), this._tabGroupManager.groupUnderlines.size > 0 && this._tabGroupManager.positionUnderlines();
				}), w(this._tabsList, "scroll", () => {
					this.toggleDropdown({ reset: !1 }), this._applyPinnedSticky(), this._tabGroupManager.groupUnderlines.size > 0 && this._tabGroupManager.positionUnderlines();
				}));
			} else this._observerDisposable.value = m.NONE;
		}
	}
	get element() {
		return this._element;
	}
	get tabsListElement() {
		return this._tabsList;
	}
	set voidContainer(e) {
		var t;
		(t = this._voidContainerListeners) == null || t.dispose(), this._voidContainerListeners = null, this._reorder.voidContainerElement = e, e && (this._voidContainerListeners = new h(w(e, "dragover", (e) => {
			this._animState && e.preventDefault();
		}), w(e, "drop", (e) => {
			this._animState?.sourceTabGroupId && this._animState.currentInsertionIndex !== null && (e.preventDefault(), e.stopPropagation(), this.handleVoidDrop(e));
		})));
	}
	handleVoidDrop(e) {
		if (!this._animState?.sourceTabGroupId) return !1;
		let t = this._animState.sourceTabGroupId, n = this._animState.currentInsertionIndex ?? this._tabs.length;
		return this._reorder.take(), this._commitGroupMove(t, n, e), !0;
	}
	get panels() {
		return this._tabs.map((e) => e.value.panel.id);
	}
	get size() {
		return this._tabs.length;
	}
	get tabs() {
		return this._tabs.map((e) => e.value);
	}
	get direction() {
		return this._direction;
	}
	set direction(e) {
		if (this._direction !== e) {
			this._direction = e, this._tabsList.setAttribute("aria-orientation", e === "vertical" ? "vertical" : "horizontal"), this._scrollbar && (this._scrollbar.orientation = e), D(this._tabsList, "dv-horizontal", "dv-vertical"), e === "vertical" ? O(this._tabsList, "dv-tabs-container-vertical", "dv-vertical") : (D(this._tabsList, "dv-tabs-container-vertical"), O(this._tabsList, "dv-horizontal"));
			for (let t of this._tabs) t.value.setDirection(e);
			this._tabGroupManager.updateDirection();
		}
	}
	constructor(e, t, n) {
		super(), this.group = e, this.accessor = t, this._observerDisposable = new g(), this._pointerActivation = new g(), this._scrollbar = null, this._tabs = [], this._overflowRefreshPending = !1, this._tabMap = /* @__PURE__ */ new Map(), this.selectedIndex = -1, this._showTabsOverflowControl = !1, this._overflowExclude = () => !1, this._forcedOverflow = () => !1, this._pinnedSticky = !1, this._hasPinnedStickyStyling = !1, this._direction = "horizontal", this._voidContainerListeners = null, this._onTabDragStart = new C(), this.onTabDragStart = this._onTabDragStart.event, this._onDrop = new C(), this.onDrop = this._onDrop.event, this._onWillShowOverlay = new C(), this.onWillShowOverlay = this._onWillShowOverlay.event, this._onOverflowTabsChange = new C(), this.onOverflowTabsChange = this._onOverflowTabsChange.event, this._tabsList = document.createElement("div"), this._tabsList.className = "dv-tabs-container", this._tabsList.setAttribute("role", "tablist"), this._tabsList.setAttribute("aria-orientation", this._direction === "vertical" ? "vertical" : "horizontal"), this.showTabsOverflowControl = n.showTabsOverflowControl, t.options.scrollbars === "native" ? this._element = this._tabsList : (this._scrollbar = new Tn(this._tabsList), this._scrollbar.orientation = this.direction, this._element = this._scrollbar.element, this.addDisposables(this._scrollbar)), this._tabGroupManager = new Jn({
			group: this.group,
			accessor: this.accessor,
			tabsList: this._tabsList,
			getTabs: () => this._tabs,
			getTabMap: () => this._tabMap,
			getDirection: () => this._direction
		}, {
			onChipContextMenu: (e, t) => {
				var n;
				(n = this.accessor.contextMenuService) == null || n.showForChip(e, this.group, t);
			},
			onChipDragStart: (e, t, n) => {
				this._handleChipDragStart(e, t, n);
			},
			onChipDragEnd: () => {
				this._reorder.resetDragAnimation();
			},
			onChipDrop: (e, t) => {
				this._handleChipDrop(e, t);
			}
		}), this._reorder = new nr(this);
		let r = U.createDropTarget(this._tabsList, {
			acceptedTargetZones: ["center"],
			canDisplayOverlay: () => !1,
			isHitTestTransparent: () => this._reorder.pointerReleaseOwner() === null
		});
		this.addDisposables(r, this._onOverflowTabsChange, this._observerDisposable, this._pointerActivation, this._onWillShowOverlay, this._onDrop, this._onTabDragStart, this._reorder, Bt.getInstance().onDragEnd((e) => {
			this._reorder.handlePointerDragEnd(e);
		}), Bt.getInstance().onDragMove((e) => {
			this._reorder.handlePointerDragMove(e.clientX, e.clientY);
		}), w(this.element, "pointerdown", (e) => {
			e.defaultPrevented || e.button === 0 && this.accessor.doSetGroupActive(this.group);
		}), w(this._tabsList, "wheel", (e) => {
			let t = this._direction === "vertical", n = t ? e.deltaY || e.deltaX : e.deltaX || e.deltaY;
			if (n === 0) return;
			let r = t ? this._tabsList.scrollHeight - this._tabsList.clientHeight : this._tabsList.scrollWidth - this._tabsList.clientWidth;
			if (r <= 0) return;
			let i = t ? this._tabsList.scrollTop : this._tabsList.scrollLeft;
			n < 0 && i <= 0 || n > 0 && i >= r || (e.preventDefault(), e.stopPropagation(), t ? this._tabsList.scrollTop = i + n : this._tabsList.scrollLeft = i + n);
		}, { passive: !1 }), w(this._tabsList, "keydown", (e) => {
			this._onKeyDown(e);
		}), w(this._tabsList, "dragover", (e) => {
			this._reorder.processDragOver(e.clientX, e.clientY) && e.preventDefault();
		}, !0), w(this._tabsList, "dragleave", (e) => {
			this._reorder.processDragLeave(e.relatedTarget);
		}, !0), w(this._tabsList, "dragend", () => {
			this._reorder.resetDragAnimation();
		}), w(this._tabsList, "drop", (e) => {
			var t;
			if (this._animState?.currentInsertionIndex == null || this.accessor.options.theme?.tabAnimation !== "smooth" && !this._animState.sourceTabGroupId) return;
			e.stopPropagation(), e.preventDefault(), (t = this.group.model.dropTargetContainer) == null || (t = t.model) == null || t.clear();
			let n = this._reorder.take();
			if (!n) return;
			if (n.sourceTabGroupId) {
				this._commitGroupMove(n.sourceTabGroupId, n.currentInsertionIndex, e);
				return;
			}
			let r = this._reorder.resolveTabDrop(n);
			if (this._reorder.uncollapseSourceTab(n.sourceTabId), !r) {
				this.resetTabTransforms();
				return;
			}
			let i = n.sourceIndex, a = this.snapshotTabPositions();
			this.resetTabTransforms(), this._onDrop.fire(V({ event: e }, r)), this.runFlipAnimation(a, n.sourceTabId, i === -1, {
				from: Math.min(i, r.index),
				to: Math.max(i, r.index)
			});
		}, !0), m.from(() => {
			var e;
			(e = this._voidContainerListeners) == null || e.dispose(), this._reorder.resetDragAnimation(), this._tabGroupManager.disposeAll();
			for (let { value: e, disposable: t } of this._tabs) t.dispose(), e.dispose();
			this._tabs = [], this._tabMap.clear();
		}));
	}
	indexOf(e) {
		return this._tabs.findIndex((t) => t.value.panel.id === e);
	}
	getTabId(e) {
		return this._tabMap.get(e)?.value.element.id;
	}
	getPanelForTab(e) {
		for (let { value: t } of this._tabs) if (t.element === e || t.element.contains(e)) return t.panel;
	}
	isActive(e) {
		return this.selectedIndex > -1 && this._tabs[this.selectedIndex].value === e;
	}
	_onKeyDown(e) {
		let t = this._tabs.findIndex((t) => t.value.element === e.target);
		if (t === -1) return;
		let n = this._direction === "vertical", r = n ? "ArrowDown" : "ArrowRight", i = n ? "ArrowUp" : "ArrowLeft", a = this._tabs.length - 1;
		switch (e.key) {
			case r:
				e.preventDefault(), this._focusTab(Math.min(t + 1, a));
				break;
			case i:
				e.preventDefault(), this._focusTab(Math.max(t - 1, 0));
				break;
			case "Home":
				e.preventDefault(), this._focusTab(0);
				break;
			case "End":
				e.preventDefault(), this._focusTab(a);
				break;
			case "Enter":
			case " ":
				e.preventDefault(), this.accessor.withOrigin("user", () => this._tabs[t].value.panel.api.setActive());
				break;
			case "Delete":
			case "Backspace": e.preventDefault(), this._closeTab(t);
		}
	}
	_closeTab(e) {
		let t = this._tabs[e]?.value;
		if (!t) return;
		let n = (this._tabs[e + 1]?.value ?? this._tabs[e - 1]?.value)?.panel.id;
		if (t.panel.api.close(), n !== void 0) {
			let e = this._tabs.findIndex((e) => e.value.panel.id === n);
			e > -1 && this._focusTab(e);
		}
	}
	_focusTab(e) {
		for (let t = 0; t < this._tabs.length; t++) this._tabs[t].value.element.tabIndex = t === e ? 0 : -1;
		this._tabs[e].value.element.focus();
	}
	focusActiveTab() {
		if (this._tabs.length === 0) return;
		let e = this.group.activePanel?.id, t = e ? this._tabs.findIndex((t) => t.value.panel.id === e) : -1;
		this._focusTab(t > -1 ? t : 0);
	}
	setActivePanel(e) {
		let t = this._direction === "vertical";
		for (let n of this._tabs) {
			let r = e?.id === n.value.panel.id;
			n.value.setActive(r), r && this._scrollTabIntoView(n.value.element, t);
		}
		this._tabGroupManager.groupUnderlines.size > 0 && this._tabGroupManager.positionUnderlines();
	}
	_scrollTabIntoView(e, t) {
		let n = e.parentElement;
		if (!n) return;
		let r = t ? e.offsetTop : e.offsetLeft, i = t ? e.offsetHeight : e.offsetWidth, a = t ? n.scrollTop : n.scrollLeft, o = t ? n.clientHeight : n.clientWidth;
		(r < a || r + i > a + o) && (t ? n.scrollTop = r : n.scrollLeft = r);
	}
	_activateOnPointerDown(e) {
		if (!W(this.accessor.options).html5) {
			this.group.model.openPanel(e);
			return;
		}
		let t = requestAnimationFrame(() => {
			this._tabMap.has(e.id) && this.group.model.openPanel(e);
		});
		this._pointerActivation.value = { dispose: () => cancelAnimationFrame(t) };
	}
	openPanel(e, t = this._tabs.length) {
		if (this._tabMap.has(e.id)) return;
		let n = new xn(e, this.accessor, this.group);
		n.setContent(e.view.tab), this._direction !== "horizontal" && n.setDirection(this._direction);
		let r = {
			value: n,
			disposable: new h(n.onDragStart((t) => {
				let r = t.defaultPrevented;
				if (this._onTabDragStart.fire({
					nativeEvent: t,
					panel: e
				}), (!t.defaultPrevented || r) && this.accessor.options.theme?.tabAnimation === "smooth") {
					let t = $n(n.element.getBoundingClientRect(), this._direction), r = this._tabs.findIndex((e) => e.value === n);
					this._reorder.beginDrag({
						sourceTabId: e.id,
						sourceIndex: r,
						tabPositions: this.snapshotTabPositions(),
						chipSizes: this._tabGroupManager.snapshotChipSizes(),
						currentInsertionIndex: null,
						targetTabGroupId: null,
						sourceTabGroupId: null,
						sourceGroupPanelIds: null,
						sourceChipSize: 0,
						cursorOffsetFromDragStart: t / 2,
						sourceGapSize: t,
						containerStart: er(this._tabsList.getBoundingClientRect(), this._direction)
					}, !0), requestAnimationFrame(() => {
						this._reorder.settleCollapse(r) && (this._tabsList.classList.contains("dv-tabs-container--wrap") || (n.element.style.transition = "none", k(n.element, "dv-tab--dragging", !0), T(n.element)), this.applyDragOverTransforms(!0), n.element.style.removeProperty("transition"));
					});
				}
			}), n.onTabClick((t) => {
				t.defaultPrevented || this.group.api.location.type === "edge" && (this.group.activePanel === e ? this.group.api.isCollapsed() ? this.group.api.expand() : this.group.api.collapse() : (this.group.model.openPanel(e), this.group.api.isCollapsed() && this.group.api.expand()));
			}), n.onPointerDown((t) => {
				if (t.defaultPrevented) return;
				let r = !this.accessor.options.disableFloatingGroups, i = this.group.api.location.type === "floating" && this.size === 1;
				if (r && !i && t.shiftKey) {
					t.preventDefault();
					let e = this.accessor.getGroupPanel(n.panel.id), { top: r, left: i } = n.element.getBoundingClientRect(), { top: a, left: o } = this.accessor.element.getBoundingClientRect();
					this.accessor.addFloatingGroup(e, {
						x: i - o,
						y: r - a,
						inDragMode: !0
					});
				} else t.button === 0 && this.group.api.location.type !== "edge" && this.group.activePanel !== e && this._activateOnPointerDown(e);
			}), n.onDrop((e) => {
				let t = this._reorder.take(), r = this._tabs.findIndex((e) => e.value === n);
				if (!t) {
					let t = this._resolveDropOnTab(r, e.position);
					this._onDrop.fire(V({ event: e.nativeEvent }, t));
					return;
				}
				if (t.sourceTabGroupId) {
					this._commitGroupMove(t.sourceTabGroupId, t.currentInsertionIndex ?? this._slotOnTab(r, e.position), e.nativeEvent);
					return;
				}
				let i = t.currentInsertionIndex === null ? this._resolveDropOnTab(r, e.position) : this._reorder.resolveTabDrop(t);
				if (this._reorder.uncollapseSourceTab(t.sourceTabId), !i) {
					this.resetTabTransforms();
					return;
				}
				let a = this.snapshotTabPositions();
				if (this.resetTabTransforms(), this._onDrop.fire(V({ event: e.nativeEvent }, i)), this.accessor.options.theme?.tabAnimation === "smooth") {
					let { sourceIndex: e } = t;
					this.runFlipAnimation(a, t.sourceTabId, e === -1, e === -1 ? void 0 : {
						from: Math.min(e, i.index),
						to: Math.max(e, i.index)
					});
				}
			}), n.onWillShowOverlay((e) => {
				this._onWillShowOverlay.fire(new Sn(e, {
					kind: "tab",
					panel: this.group.activePanel,
					api: this.accessor.api,
					group: this.group,
					getData: f
				}));
			}))
		};
		this.addTab(r, t), this._scheduleOverflowRefresh(), this._tabGroupManager.render(), this._reorder.remeasure();
	}
	reorder(e) {
		let t = e.map((e) => this._tabMap.get(e)).filter((e) => e !== void 0);
		if (t.length !== this._tabs.length) return;
		let n = new Map(this._tabs.map((e, t) => [e, t])), r = He(t, (e) => n.get(e));
		if (r.size === t.length) return;
		let i = this._tabsList.ownerDocument.activeElement, a;
		for (let e = t.length - 1; e >= 0; e--) {
			let n = t[e];
			if (r.has(n)) continue;
			i && n.value.element.contains(i) && (a = i);
			let o = e + 1 < t.length ? t[e + 1].value.element : null;
			this._tabsList.insertBefore(n.value.element, o);
		}
		this._tabs = t, a?.focus(), this._tabGroupManager.render(), this._scheduleOverflowRefresh(), this._reorder.remeasure();
	}
	delete(e) {
		let t = this.indexOf(e);
		if (t === -1) return;
		this._animState?.sourceTabId === e && (this.resetTabTransforms(), this._reorder.take()), this._tabGroupManager.cleanupTransition(e);
		let { value: n, disposable: r } = this._tabs.splice(t, 1)[0];
		this._tabMap.delete(e), r.dispose(), n.dispose(), n.element.remove(), this._scheduleOverflowRefresh(), this._reorder.remeasure();
	}
	addTab(e, t = this._tabs.length) {
		if (t < 0 || t > this._tabs.length) throw Error("invalid location");
		let n = t < this._tabs.length ? this._tabs[t].value.element : null;
		this._tabsList.insertBefore(e.value.element, n), this._tabs = [
			...this._tabs.slice(0, t),
			e,
			...this._tabs.slice(t)
		], this._tabMap.set(e.value.panel.id, e), this.selectedIndex < 0 && (this.selectedIndex = t);
	}
	_scheduleOverflowRefresh() {
		!this._overflowRefreshPending && this._showTabsOverflowControl && (this._overflowRefreshPending = !0, queueMicrotask(() => {
			if (this._overflowRefreshPending = !1, this.isDisposed || !this._showTabsOverflowControl) return;
			let e = this._tabsList, t = e.scrollWidth > e.clientWidth || e.scrollHeight > e.clientHeight;
			this.toggleDropdown({ reset: !t }), this._applyPinnedSticky();
		}));
	}
	toggleDropdown(e) {
		let t = this._tabs.some((e) => !this._isExcludedFromOverflow(e.value) && this._forcedOverflow(e.value.panel.id));
		if (e.reset && !t) {
			this._onOverflowTabsChange.fire({
				tabs: [],
				tabGroups: [],
				pinnedTabs: [],
				reset: !0
			});
			return;
		}
		let n = this._tabs.filter((t) => !this._isExcludedFromOverflow(t.value) && (this._forcedOverflow(t.value.panel.id) || !e.reset && !Ce(t.value.element, this._tabsList))).map((e) => e.value.panel.id), r = e.reset ? [] : this._tabs.filter((e) => this._isExcludedFromOverflow(e.value) && e.value.element.getBoundingClientRect().width > 0 && !Ce(e.value.element, this._tabsList)).map((e) => e.value.panel.id), i = new Set(n), a = [];
		for (let e of this.group.model.getTabGroups()) {
			let t = this._tabGroupManager.chipRenderers.get(e.id), r = t && !Ce(t.chip.element, this._tabsList), o = e.panelIds.length > 0 && e.panelIds.every((e) => i.has(e));
			if ((r || o) && (a.push(e.id), e.collapsed)) for (let t of e.panelIds) i.has(t) || (i.add(t), n.push(t));
		}
		this._onOverflowTabsChange.fire({
			tabs: n,
			tabGroups: a,
			pinnedTabs: r,
			reset: !1
		});
	}
	updateDragAndDropState() {
		for (let e of this._tabs) e.value.updateDragAndDropState();
		this._tabGroupManager.updateDragAndDropState();
	}
	updateTabGroups() {
		this._tabGroupManager.update();
	}
	refreshTabGroupAccent() {
		this._tabGroupManager.refreshAccents();
	}
	_handleChipDragStart(e, t, n) {
		let r = e.panelIds[0], i = r ? this._tabs.findIndex((e) => e.value.panel.id === r) : -1, a = t.element.getBoundingClientRect(), o = $n(a, this._direction);
		for (let t of e.panelIds) {
			let e = this._tabMap.get(t);
			e && (o += $n(e.value.element.getBoundingClientRect(), this._direction));
		}
		let s = this.accessor.options.theme?.tabAnimation === "smooth";
		if (this._reorder.beginDrag({
			sourceTabId: "",
			sourceIndex: i,
			tabPositions: this.snapshotTabPositions(),
			chipSizes: this._tabGroupManager.snapshotChipSizes(),
			currentInsertionIndex: null,
			targetTabGroupId: null,
			sourceTabGroupId: e.id,
			sourceGroupPanelIds: new Set(e.panelIds),
			sourceChipSize: $n(a, this._direction),
			cursorOffsetFromDragStart: tr(n, this._direction) - er(a, this._direction),
			sourceGapSize: o,
			containerStart: er(this._tabsList.getBoundingClientRect(), this._direction)
		}, s), !s) return;
		let c = new Set(e.panelIds);
		requestAnimationFrame(() => {
			if (!this._reorder.settleCollapse(i)) return;
			for (let e of this._tabs) c.has(e.value.panel.id) && (e.value.element.style.transition = "none", k(e.value.element, "dv-tab--dragging", !0));
			let t = this._tabGroupManager.chipRenderers.get(e.id);
			t && (t.chip.element.style.transition = "none", k(t.chip.element, "dv-tab-group-chip--dragging", !0)), T(this._tabsList);
			let n = this._tabGroupManager.groupUnderlines.get(e.id);
			n && (n.style.display = "none"), this.applyDragOverTransforms(!0);
			for (let e of this._tabs) c.has(e.value.panel.id) && e.value.element.style.removeProperty("transition");
			t && t.chip.element.style.removeProperty("transition");
		});
	}
	_slotOnTab(e, t) {
		return t === (this._direction === "vertical" ? "bottom" : "right") ? e + 1 : e;
	}
	_resolveDropOnTab(e, t) {
		let n = this._slotOnTab(e, t), r = this._source(this._localSourceIndex(f()));
		return this._reorder.dropAt(n, r, this._reorder.tabGroupAtSlot(n, r, (t, n) => n === e));
	}
	_localSourceIndex(e) {
		return !e?.panelId || e.viewId !== this.accessor.id || e.groupId !== this.group.id ? -1 : this._tabs.findIndex((t) => t.value.panel.id === e.panelId);
	}
	_source(e) {
		return {
			id: e === -1 ? null : this._tabs[e].value.panel.id,
			index: e
		};
	}
	_handleChipDrop(e, t) {
		let n = e.panelIds[0];
		if (!n) return;
		let r = this._tabs.findIndex((e) => e.value.panel.id === n);
		if (r === -1) return;
		let i = f();
		if (i?.tabGroupId) {
			let e = this._reorder.take();
			this._commitGroupMove(i.tabGroupId, e?.currentInsertionIndex ?? r, t.nativeEvent);
			return;
		}
		let a = this._source(this._localSourceIndex(i)), o = this._reorder.dropAt(r, a, this._reorder.tabGroupAtSlot(r, a, (t) => t.id !== e.id));
		this._reorder.isNoOpDrop(o.index, a, o.targetTabGroupId) || this._onDrop.fire(V({ event: t.nativeEvent }, o));
	}
	setExtendedDropZone(e) {
		this._reorder.setExtendedDropZone(e);
	}
	setExternalInsertionIndex(e) {
		this._reorder.setExternalInsertionIndex(e);
	}
	clearExternalAnimState() {
		this._reorder.clearExternalAnimState();
	}
	snapshotTabPositions() {
		return this._reorder.snapshotTabPositions();
	}
	handleDragOver(e) {
		this._reorder.handleDragOver(e);
	}
	applyDragOverTransforms(e = !1) {
		this._reorder.applyDragOverTransforms(e);
	}
	resetTabTransforms() {
		this._reorder.resetTabTransforms();
	}
	_commitGroupMove(e, t, n) {
		this._reorder.commitGroupMove(e, t, n);
	}
	runFlipAnimation(e, t, n = !1, r) {
		this._reorder.runFlipAnimation(e, t, n, r);
	}
};
function ir() {
	let e = document.createElement("div");
	e.className = "dv-tabs-overflow-dropdown-default";
	let t = document.createElement("span");
	t.textContent = "";
	let n = mn();
	return e.appendChild(n), e.appendChild(t), {
		element: e,
		update: (e) => {
			t.textContent = `${e.tabs}`;
		}
	};
}
var ar = class extends h {
	get onTabDragStart() {
		return this.tabs.onTabDragStart;
	}
	get panels() {
		return this.tabs.panels;
	}
	get size() {
		return this.tabs.size;
	}
	get hidden() {
		return this._hidden;
	}
	set hidden(e) {
		this._hidden = e, this.element.style.display = e ? "none" : "";
	}
	get direction() {
		return this._direction;
	}
	set direction(e) {
		this._direction = e, e === "vertical" ? (O(this._element, "dv-groupview-header-vertical"), O(this.rightActionsContainer, "dv-right-actions-container-vertical"), this.tabs.direction = e) : (D(this._element, "dv-groupview-header-vertical"), D(this.rightActionsContainer, "dv-right-actions-container-vertical"), this.tabs.direction = e);
	}
	get element() {
		return this._element;
	}
	get tabsListElement() {
		return this.tabs.tabsListElement;
	}
	constructor(e, t) {
		super(), this.accessor = e, this.group = t, this._hidden = !1, this._direction = "horizontal", this._dropIndexResolver = (e, t) => t, this._pinnedRow = void 0, this.dropdownPart = null, this._overflowTabs = [], this._overflowTabGroups = [], this._overflowPinnedTabs = [], this._dropdownDisposable = new g(), this._onDrop = new C(), this.onDrop = this._onDrop.event, this._onGroupDragStart = new C(), this.onGroupDragStart = this._onGroupDragStart.event, this._onWillShowOverlay = new C(), this.onWillShowOverlay = this._onWillShowOverlay.event, this._element = document.createElement("div"), this._element.className = "dv-tabs-and-actions-container", k(this._element, "dv-full-width-single-tab", this.accessor.options.singleTabMode === "fullwidth"), this.rightActionsContainer = document.createElement("div"), this.rightActionsContainer.className = "dv-right-actions-container", this.leftActionsContainer = document.createElement("div"), this.leftActionsContainer.className = "dv-left-actions-container", this.preActionsContainer = document.createElement("div"), this.preActionsContainer.className = "dv-pre-actions-container", this.tabs = new rr(t, e, { showTabsOverflowControl: !e.options.disableTabsOverflowList }), this.voidContainer = new wn(this.accessor, this.group), this.tabs.voidContainer = this.voidContainer.element, this._element.appendChild(this.preActionsContainer), this._element.appendChild(this.tabs.element), this._element.appendChild(this.leftActionsContainer), this._element.appendChild(this.voidContainer.element), this._element.appendChild(this.rightActionsContainer), this.tabs.setExtendedDropZone(this._element), this.addDisposables(this.tabs.onDrop((e) => this._onDrop.fire(e)), this.tabs.onWillShowOverlay((e) => this._onWillShowOverlay.fire(e)), e.onDidOptionsChange(() => {
			this.tabs.showTabsOverflowControl = !e.options.disableTabsOverflowList;
		}), this.tabs.onOverflowTabsChange((e) => {
			this.toggleDropdown(e);
		}), this.tabs, this._onWillShowOverlay, this._onDrop, this._onGroupDragStart, this.voidContainer, this.voidContainer.onDragStart((e) => {
			this._onGroupDragStart.fire({
				nativeEvent: e,
				group: this.group
			});
		}), this.voidContainer.onDrop((e) => {
			this.tabs.handleVoidDrop(e.nativeEvent) || this._onDrop.fire({
				event: e.nativeEvent,
				index: this.tabs.size
			});
		}), this.voidContainer.onWillShowOverlay((e) => {
			this._onWillShowOverlay.fire(new Sn(e, {
				kind: "header_space",
				panel: this.group.activePanel,
				api: this.accessor.api,
				group: this.group,
				getData: f
			}));
		}), w(this.leftActionsContainer, "dragleave", (e) => {
			let t = e.relatedTarget;
			!this.leftActionsContainer.contains(t) && !this._element.contains(t) && this.tabs.clearExternalAnimState();
		}), w(this.voidContainer.element, "dragleave", (e) => {
			let t = e.relatedTarget;
			this.voidContainer.element.contains(t) || (this._element.contains(t) ? this.tabs.setExternalInsertionIndex(null) : this.tabs.clearExternalAnimState());
		}), w(this.voidContainer.element, "pointerdown", (e) => {
			if (!e.defaultPrevented && !this.accessor.options.disableFloatingGroups && e.shiftKey && this.group.api.location.type !== "floating" && this.group.api.location.type !== "edge") {
				e.preventDefault();
				let { top: t, left: n } = this.element.getBoundingClientRect(), { top: r, left: i } = this.accessor.element.getBoundingClientRect();
				this.accessor.addFloatingGroup(this.group, {
					x: n - i + 20,
					y: t - r + 20,
					inDragMode: !0
				});
			}
		}));
	}
	show() {
		this.hidden || (this.element.style.display = "");
	}
	hide() {
		this._element.style.display = "none";
	}
	setRightActionsElement(e) {
		this.rightActions !== e && (this.rightActions &&= (this.rightActions.remove(), void 0), e && (this.rightActionsContainer.appendChild(e), this.rightActions = e));
	}
	setLeftActionsElement(e) {
		this.leftActions !== e && (this.leftActions &&= (this.leftActions.remove(), void 0), e && (this.leftActionsContainer.appendChild(e), this.leftActions = e));
	}
	setPrefixActionsElement(e) {
		this.preActions !== e && (this.preActions &&= (this.preActions.remove(), void 0), e && (this.preActionsContainer.appendChild(e), this.preActions = e));
	}
	isActive(e) {
		return this.tabs.isActive(e);
	}
	indexOf(e) {
		return this.tabs.indexOf(e);
	}
	getTabId(e) {
		return this.tabs.getTabId(e);
	}
	getPanelForTab(e) {
		return this.tabs.getPanelForTab(e);
	}
	setActive(e) {}
	reorder(e) {
		this.tabs.reorder(e);
	}
	delete(e) {
		this.tabs.delete(e), this.updateClassnames();
	}
	setActivePanel(e) {
		this.tabs.setActivePanel(e);
	}
	focusActiveTab() {
		this.tabs.focusActiveTab();
	}
	openPanel(e, t = this.tabs.size) {
		this.tabs.openPanel(e, t), this.updateClassnames();
	}
	closePanel(e) {
		this.delete(e.id);
	}
	setOverflowExclude(e) {
		this.tabs.setOverflowExclude(e);
	}
	setForcedOverflow(e) {
		this.tabs.setForcedOverflow(e);
	}
	setPinnedSticky(e) {
		this.tabs.setPinnedSticky(e);
	}
	refreshOverflow() {
		this.tabs.refreshOverflow();
	}
	setPinnedRow(e) {
		this._pinnedRow !== e && (this._pinnedRow && this._pinnedRow.remove(), this._pinnedRow = e, e && (e.classList.add("dv-pinned-row"), this._element.insertBefore(e, this._element.firstChild)), k(this._element, "dv-tabs-and-actions-container--pinned-row", !!e));
	}
	setDropIndexResolver(e) {
		this._dropIndexResolver = e;
	}
	resolveDrop(e, t) {
		let n = this._dropIndexResolver(e, t);
		return typeof n == "number" ? { index: n } : n;
	}
	updateClassnames() {
		k(this._element, "dv-single-tab", this.size === 1);
	}
	toggleDropdown(e) {
		let t = e.reset ? [] : e.tabs, n = e.reset ? [] : e.tabGroups, r = e.reset ? [] : e.pinnedTabs;
		this._overflowTabs = t, this._overflowTabGroups = n, this._overflowPinnedTabs = r;
		let i = this._overflowTabs.length + this._overflowPinnedTabs.length;
		if (i > 0 && this.dropdownPart) {
			this.dropdownPart.update({ tabs: i });
			return;
		}
		if (i === 0) {
			this._dropdownDisposable.dispose();
			return;
		}
		let a = document.createElement("div");
		a.className = "dv-tabs-overflow-dropdown-root";
		let o = ir();
		o.update({ tabs: i }), this.dropdownPart = o, a.appendChild(o.element), this.rightActionsContainer.prepend(a), this._dropdownDisposable.value = new h(m.from(() => {
			var e, t;
			a.remove(), (e = this.dropdownPart) == null || (t = e.dispose) == null || t.call(e), this.dropdownPart = null;
		}), w(a, "pointerdown", (e) => {
			e.preventDefault();
		}, { capture: !0 }), w(a, "click", (e) => {
			let t = De(a), n = {
				x: e.clientX,
				y: e.clientY,
				zIndex: t?.style.zIndex ? `calc(${t.style.zIndex} * 2)` : void 0
			}, { context: r, rowRenderers: i } = this.createOverflowRenderContext(a, n), o = this.accessor.advancedOverflowService;
			try {
				o ? o.renderOverflow({
					group: this.group,
					overflowTabs: [...this._overflowTabs],
					overflowTabGroups: [...this._overflowTabGroups],
					pinnedOverflowTabs: [...this._overflowPinnedTabs],
					context: r
				}) : r.open(this.renderFreeOverflowList(r));
			} catch (e) {
				throw i.dispose(), e;
			}
		}));
	}
	createOverflowRenderContext(e, t) {
		let n = new Set(this._overflowTabGroups), r = this.group.model.getTabGroups(), i = /* @__PURE__ */ new Map(), a = /* @__PURE__ */ new Map();
		for (let e of r) if (a.set(e.id, e), n.has(e.id)) for (let t of e.panelIds) i.set(t, e);
		let o = () => this.accessor.getPopupServiceForGroup(this.group), s = new h(), c = (e) => {
			let t = document.createElement("div");
			t.className = "dv-tabs-overflow-group-header";
			let n = document.createElement("span");
			n.className = "dv-tabs-overflow-group-color", zn(n, e.color, this.accessor.tabGroupColorPalette), t.appendChild(n);
			let r = document.createElement("span");
			if (r.className = "dv-tabs-overflow-group-label", r.textContent = e.label || e.id, t.appendChild(r), e.collapsed) {
				let n = document.createElement("span");
				n.className = "dv-tabs-overflow-group-collapsed-badge", n.textContent = `${e.panelIds.length}`, t.appendChild(n);
			}
			return t.addEventListener("click", () => {
				o().close(), e.collapsed && e.expand();
				let t = e.panelIds[0];
				if (t) {
					let e = this.group.panels.find((e) => e.id === t);
					this.accessor.withOrigin("user", () => e?.api.setActive());
				}
			}), t;
		};
		return {
			context: {
				overflowGroupIdForPanel: (e) => i.get(e)?.id,
				buildGroupHeader: (e) => {
					let t = a.get(e);
					if (t && n.has(t.id)) return c(t);
				},
				buildPinnedHeader: () => {
					let e = document.createElement("div");
					e.className = "dv-tabs-overflow-group-header dv-tabs-overflow-pinned-header";
					let t = fn();
					t.classList.add("dv-tabs-overflow-pinned-icon"), e.appendChild(t);
					let n = document.createElement("span");
					return n.className = "dv-tabs-overflow-group-label", n.textContent = "Pinned", e.appendChild(n), e;
				},
				buildRow: (e) => {
					let t = this.group.panels.find((t) => t.id === e);
					if (!t) return;
					let n = this.tabs.tabs.find((t) => t.panel.id === e), r = i.get(e), a = t.view.createTabRenderer("headerOverflow"), c = !1, l = m.from(() => {
						if (!c) {
							var e;
							c = !0, (e = a.dispose) == null || e.call(a);
						}
					});
					s.isDisposed ? l.dispose() : s.addDisposables(l);
					let u = a.element, d = document.createElement("div");
					k(d, "dv-tab", !0), k(d, "dv-active-tab", t.api.isActive), k(d, "dv-inactive-tab", !t.api.isActive), r && k(d, "dv-tab--grouped", !0);
					let f = () => {
						r?.collapsed && r.expand(), n?.element.scrollIntoView({
							block: "nearest",
							inline: "nearest"
						}), this.accessor.withOrigin("user", () => t.api.setActive());
					};
					return d.addEventListener("click", (e) => {
						o().close(), e.defaultPrevented || f();
					}), d.appendChild(u), {
						element: d,
						panel: t,
						activate: () => {
							o().close(), f();
						},
						dispose: () => {
							s.removeDisposable(l), l.dispose();
						}
					};
				},
				open: (e) => {
					o().openPopover(e, t, { onClose: () => s.dispose() });
				},
				close: () => o().close(),
				focusTrigger: () => {
					e.tabIndex = -1, e.focus();
				}
			},
			rowRenderers: s
		};
	}
	renderFreeOverflowList(e) {
		let t = document.createElement("div");
		t.style.overflow = "auto", t.className = "dv-tabs-overflow-container";
		let n = this._overflowPinnedTabs.map((t) => e.buildRow(t)).filter((e) => e != null);
		if (n.length > 0) {
			t.appendChild(e.buildPinnedHeader());
			for (let e of n) t.appendChild(e.element);
		}
		let r = /* @__PURE__ */ new Set();
		for (let n of this.tabs.tabs.filter((e) => this._overflowTabs.includes(e.panel.id))) {
			let i = e.overflowGroupIdForPanel(n.panel.id);
			if (i && !r.has(i)) {
				r.add(i);
				let n = e.buildGroupHeader(i);
				n && t.appendChild(n);
			}
			let a = e.buildRow(n.panel.id);
			a && t.appendChild(a.element);
		}
		return t;
	}
	updateDragAndDropState() {
		this.tabs.updateDragAndDropState(), this.voidContainer.updateDragAndDropState();
	}
	updateTabGroups() {
		this.tabs.updateTabGroups();
	}
	refreshTabGroupAccent() {
		this.tabs.refreshTabGroupAccent();
	}
}, or = class extends h {
	get label() {
		return this._label;
	}
	get color() {
		return this._color;
	}
	get componentParams() {
		return this._componentParams;
	}
	setLabel(e) {
		this.isDisposed || this._label === e || (this._label = e, this._onDidChange.fire());
	}
	setColor(e) {
		if (this.isDisposed) return;
		let t = e === "" ? void 0 : e;
		this._color !== t && (this._color = t, this._onDidChange.fire());
	}
	setComponentParams(e) {
		this.isDisposed || (this._componentParams = e, this._onDidChange.fire());
	}
	get collapsed() {
		return this._collapsed;
	}
	get panelIds() {
		return this._panelIds;
	}
	get size() {
		return this._panelIds.length;
	}
	get isEmpty() {
		return this._panelIds.length === 0;
	}
	constructor(e, t) {
		super(), this.id = e, this._collapsed = !1, this._panelIds = [], this._onDidChange = new C(), this.onDidChange = this._onDidChange.event, this._onDidPanelChange = new C(), this.onDidPanelChange = this._onDidPanelChange.event, this._onDidCollapseChange = new C(), this.onDidCollapseChange = this._onDidCollapseChange.event, this._onDidDestroy = new C(), this.onDidDestroy = this._onDidDestroy.event, this._label = t?.label ?? "", this._color = t?.color === "" ? void 0 : t?.color, this._collapsed = t?.collapsed ?? !1, this._componentParams = t?.componentParams, this.addDisposables(this._onDidChange, this._onDidPanelChange, this._onDidCollapseChange, this._onDidDestroy);
	}
	setOwner(e) {
		this._owner = e;
	}
	addPanel(e, t) {
		this.isDisposed || (this._owner ? this._owner.addPanel(e, t) : this._panelIds.includes(e) || (this.insertMember(e, t), this.notifyPanelChange(e, "add")));
	}
	removePanel(e) {
		if (this.isDisposed) return !1;
		if (this._owner) return this._owner.removePanel(e);
		let t = this.removeMember(e);
		return t && this.notifyPanelChange(e, "remove"), t;
	}
	insertMember(e, t) {
		if (this.isDisposed || this._panelIds.includes(e)) return;
		let n = t === void 0 ? this._panelIds.length : Math.max(0, Math.min(t, this._panelIds.length));
		this._panelIds.splice(n, 0, e);
	}
	notifyPanelChange(e, t) {
		this.isDisposed || this._onDidPanelChange.fire({
			panelId: e,
			type: t
		});
	}
	removeMember(e) {
		if (this.isDisposed) return !1;
		let t = this._panelIds.indexOf(e);
		return t !== -1 && (this._panelIds.splice(t, 1), !0);
	}
	indexOfPanel(e) {
		return this._panelIds.indexOf(e);
	}
	containsPanel(e) {
		return this._panelIds.includes(e);
	}
	collapse() {
		this.isDisposed || this._collapsed || (this._collapsed = !0, this._onDidCollapseChange.fire(!0));
	}
	expand() {
		!this.isDisposed && this._collapsed && (this._collapsed = !1, this._onDidCollapseChange.fire(!1));
	}
	toggle() {
		this._collapsed ? this.expand() : this.collapse();
	}
	toJSON() {
		let e = {
			id: this.id,
			collapsed: this._collapsed,
			panelIds: [...this._panelIds]
		};
		return this._label && (e.label = this._label), this._color !== void 0 && (e.color = this._color), this._componentParams !== void 0 && (e.componentParams = this._componentParams), e;
	}
	dispose() {
		this._onDidDestroy.fire(), super.dispose();
	}
};
function sr(e) {
	let { at: t, index: n } = e;
	if (t !== void 0 && n !== void 0) throw Error("dockview: index cannot be combined with at");
	return t === void 0 ? n === void 0 ? void 0 : { index: n } : t;
}
function cr(e) {
	return e?.tabGroup ?? void 0;
}
function lr(e) {
	return cr(e) === void 0 ? e?.index : void 0;
}
var ur = class extends v {
	get nativeEvent() {
		return this.options.nativeEvent;
	}
	get position() {
		return this.options.position;
	}
	get panel() {
		return this.options.panel;
	}
	get index() {
		return this.options.index;
	}
	get at() {
		return this.options.at;
	}
	get group() {
		return this.options.group;
	}
	get api() {
		return this.options.api;
	}
	constructor(e) {
		super(), this.options = e;
	}
	getData() {
		return this.options.getData();
	}
}, dr = class extends ur {
	get kind() {
		return this._kind;
	}
	get edgeGroup() {
		return this._edgeGroup;
	}
	constructor(e) {
		super(e), this._kind = e.kind, this._edgeGroup = !!e.edgeGroup;
	}
}, fr = class extends h {
	get tabGroups() {
		return this._tabGroups;
	}
	get element() {
		throw Error("dockview: not supported");
	}
	get activePanel() {
		return this._activePanel;
	}
	get contentContainerId() {
		return this.contentContainer.element.id;
	}
	get contentDropTarget() {
		return this.contentContainer.dropTarget;
	}
	get locked() {
		return this._locked;
	}
	set locked(e) {
		this._locked = e, k(this.container, "dv-locked-groupview", e === "no-drop-target" || e);
	}
	get isActive() {
		return this._isGroupActive;
	}
	get panels() {
		return this._panels;
	}
	get size() {
		return this._panels.length;
	}
	get isEmpty() {
		return this._panels.length === 0;
	}
	get hasWatermark() {
		return !!(this.watermark && this.container.contains(this.watermark.element));
	}
	get header() {
		return this.tabsContainer;
	}
	get tabsListElement() {
		return this.tabsContainer.tabsListElement;
	}
	getPanelForTab(e) {
		return this.tabsContainer.getPanelForTab(e);
	}
	get isContentFocused() {
		let e = this.contentContainer.element, t = Oe(e);
		return t ? A(t, e) : !1;
	}
	get headerPosition() {
		return this._headerPosition ?? "top";
	}
	set headerPosition(e) {
		this._headerPosition = e, this.invalidateHeaderSize(), D(this.container, "dv-groupview-header-top", "dv-groupview-header-bottom", "dv-groupview-header-left", "dv-groupview-header-right"), O(this.container, `dv-groupview-header-${e}`);
		let t = e === "top" || e === "bottom" ? "horizontal" : "vertical", n = this._headerDirection;
		if (this._headerDirection = t, this.tabsContainer.direction = t, this.header.direction = t, this.panels.length > 0 && this.layoutContent(), this.updateHeaderActions(), n !== void 0 && n !== t) {
			var r;
			(r = this.groupPanel) == null || r.api._onDidHeaderDirectionChange.fire({
				direction: t,
				position: e
			});
		}
	}
	get location() {
		return this._location;
	}
	set location(e) {
		this._location = e, k(this.container, "dv-groupview-floating", !1), k(this.container, "dv-groupview-popout", !1), k(this.container, "dv-groupview-edge", !1);
		let t = (e) => {
			this.contentContainer.dropTarget.setTargetZones(e), this.contentContainer.pointerDropTarget.setTargetZones(e);
		};
		switch (e.type) {
			case "grid":
				t([
					"top",
					"bottom",
					"left",
					"right",
					"center"
				]);
				break;
			case "floating":
				t([
					"top",
					"bottom",
					"left",
					"right",
					"center"
				]), k(this.container, "dv-groupview-floating", !0);
				break;
			case "popout":
				t([
					"top",
					"bottom",
					"left",
					"right",
					"center"
				]), k(this.container, "dv-groupview-popout", !0);
				break;
			case "edge": t(["center"]), k(this.container, "dv-groupview-edge", !0);
		}
		this.groupPanel.api._onDidLocationChange.fire({ location: this.location });
	}
	constructor(e, t, n, r, i) {
		super(), this.container = e, this.accessor = t, this.id = n, this.options = r, this.groupPanel = i, this._isGroupActive = !1, this._locked = !1, this._location = { type: "grid" }, this.mostRecentlyUsed = [], this._overwriteRenderContainer = null, this._overwriteDropTargetContainer = null, this._onDidChange = new C(), this.onDidChange = this._onDidChange.event, this._width = 0, this._height = 0, this._panels = [], this._panelDisposables = /* @__PURE__ */ new Map(), this._tabGroupDisposables = /* @__PURE__ */ new Map(), this._pendingMicrotaskDisposables = /* @__PURE__ */ new Set(), this._onMove = new C(), this.onMove = this._onMove.event, this._onDidDrop = new C(), this.onDidDrop = this._onDidDrop.event, this._onWillDrop = new C(), this.onWillDrop = this._onWillDrop.event, this._onWillShowOverlay = new C(), this.onWillShowOverlay = this._onWillShowOverlay.event, this._onTabDragStart = new C(), this.onTabDragStart = this._onTabDragStart.event, this._onGroupDragStart = new C(), this.onGroupDragStart = this._onGroupDragStart.event, this._onDidAddPanel = new C(), this.onDidAddPanel = this._onDidAddPanel.event, this._onDidPanelTitleChange = new C(), this.onDidPanelTitleChange = this._onDidPanelTitleChange.event, this._onDidPanelParametersChange = new C(), this.onDidPanelParametersChange = this._onDidPanelParametersChange.event, this._onDidRemovePanel = new C(), this.onDidRemovePanel = this._onDidRemovePanel.event, this._onDidChangeTabOrder = new C(), this.onDidChangeTabOrder = this._onDidChangeTabOrder.event, this._onDidActivePanelChange = new C(), this.onDidActivePanelChange = this._onDidActivePanelChange.event, this._onUnhandledDragOver = new C(), this.onUnhandledDragOver = this._onUnhandledDragOver.event, this._pinChangesBatched = !1, this._tabGroups = [], this._tabGroupMap = /* @__PURE__ */ new Map(), this._strip = new Xn((e) => this._isPinned(e)), this._tabGroupIdCounter = 0, this._pendingTabGroupUpdate = !1, this._onDidCreateTabGroup = new C(), this.onDidCreateTabGroup = this._onDidCreateTabGroup.event, this._onDidDestroyTabGroup = new C(), this.onDidDestroyTabGroup = this._onDidDestroyTabGroup.event, this._onDidAddPanelToTabGroup = new C(), this.onDidAddPanelToTabGroup = this._onDidAddPanelToTabGroup.event, this._onDidRemovePanelFromTabGroup = new C(), this.onDidRemovePanelFromTabGroup = this._onDidRemovePanelFromTabGroup.event, this._onDidTabGroupChange = new C(), this.onDidTabGroupChange = this._onDidTabGroupChange.event, this._onDidTabGroupCollapsedChange = new C(), this.onDidTabGroupCollapsedChange = this._onDidTabGroupCollapsedChange.event, k(this.container, "dv-groupview", !0), this.container.setAttribute("role", "region"), this._api = new xt(this.accessor), this.tabsContainer = new ar(this.accessor, this.groupPanel), this.contentContainer = new ln(this.accessor, this), e.append(this.tabsContainer.element, this.contentContainer.element), this.header.hidden = !!r.hideHeader, this.locked = r.locked ?? !1, this.headerPosition = r.headerPosition ?? t.defaultHeaderPosition, this.addDisposables(E(this.tabsContainer.element, () => {
			if (this.isDisposed) return;
			let e = this.measureHeaderSize();
			e !== this._cachedHeaderSize && (this._cachedHeaderSize = e, this.layout(this._width, this._height));
		}), this._onDidPanelTitleChange.event(() => this.updateAccessibleLabel()), this._onTabDragStart, this._onGroupDragStart, this._onWillShowOverlay, this.tabsContainer.onTabDragStart((e) => {
			this._onTabDragStart.fire(e);
		}), this.tabsContainer.onGroupDragStart((e) => {
			this._onGroupDragStart.fire(e);
		}), this.tabsContainer.onDrop((e) => {
			let t = f(), n = t?.viewId === this.accessor.id ? t.panelId : null, r = n ? this.tabsContainer.resolveDrop(n, e.index) : { index: e.index };
			this.handleDropEvent("header", e.event, "center", r.index, void 0, void 0, {
				target: this._pinnedSafeTarget(n, r, this._tabDropTarget(e, r.index)),
				pinned: r.pinned
			});
		}), this.contentContainer.onDidFocus(() => {
			this.accessor.doSetGroupActive(this.groupPanel);
		}), this.contentContainer.onDidBlur(() => {}), this.contentContainer.dropTarget.onDrop((e) => {
			this.handleDropEvent("content", e.nativeEvent, e.position, void 0, e.edge, e.edgeGroup);
		}), this.contentContainer.pointerDropTarget.onDrop((e) => {
			this.handleDropEvent("content", e.nativeEvent, e.position, void 0, e.edge, e.edgeGroup);
		}), this.tabsContainer.onWillShowOverlay((e) => {
			this._onWillShowOverlay.fire(e);
		}), this.contentContainer.dropTarget.onWillShowOverlay((e) => {
			this._onWillShowOverlay.fire(new Sn(e, {
				kind: "content",
				panel: this.activePanel,
				api: this._api,
				group: this.groupPanel,
				getData: f
			}));
		}), this.contentContainer.pointerDropTarget.onWillShowOverlay((e) => {
			this._onWillShowOverlay.fire(new Sn(e, {
				kind: "content",
				panel: this.activePanel,
				api: this._api,
				group: this.groupPanel,
				getData: f
			}));
		}), this._onMove, this._onDidChange, this._onDidDrop, this._onWillDrop, this._onDidAddPanel, this._onDidRemovePanel, this._onDidChangeTabOrder, this._onDidActivePanelChange, this._onUnhandledDragOver, this._onDidPanelTitleChange, this._onDidPanelParametersChange, this._onDidCreateTabGroup, this._onDidDestroyTabGroup, this._onDidAddPanelToTabGroup, this._onDidRemovePanelFromTabGroup, this._onDidTabGroupChange, this._onDidTabGroupCollapsedChange, this._onDidCreateTabGroup.event(() => {
			this._scheduleTabGroupUpdate();
		}), this._onDidDestroyTabGroup.event(() => {
			this._scheduleTabGroupUpdate();
		}), this._onDidAddPanelToTabGroup.event(() => {
			this._scheduleTabGroupUpdate();
		}), this._onDidRemovePanelFromTabGroup.event(() => {
			this._scheduleTabGroupUpdate();
		}), this._onDidTabGroupChange.event(() => {
			this._scheduleTabGroupUpdate();
		}), this._onDidTabGroupCollapsedChange.event(() => {
			this._scheduleTabGroupUpdate();
		}));
	}
	_scheduleTabGroupUpdate() {
		this._pendingTabGroupUpdate || (this._pendingTabGroupUpdate = !0, queueMicrotask(() => {
			this._pendingTabGroupUpdate = !1, this.isDisposed || this.tabsContainer.updateTabGroups();
		}));
	}
	_bracketTabGroupMutation(e) {
		return this.accessor.mutation ? this.accessor.mutation("tab-group", e) : e();
	}
	createTabGroup(e) {
		return this._bracketTabGroupMutation(() => this._doCreateTabGroup(e));
	}
	_doCreateTabGroup(e) {
		let t = e?.id ?? `tg-${this.id}-${this._tabGroupIdCounter++}`, n = new or(t, {
			label: e?.label,
			color: e?.color,
			collapsed: e?.collapsed,
			componentParams: e?.componentParams
		});
		return this._tabGroups.push(n), this._tabGroupMap.set(t, n), n.setOwner({
			addPanel: (e, n) => this.addPanelToTabGroup(t, e, n),
			removePanel: (e) => this._strip.tabGroupOf(e) === n && (this.removePanelFromTabGroup(e), !0)
		}), this._tabGroupDisposables.set(t, new h(n.onDidChange(() => {
			this._onDidTabGroupChange.fire({ tabGroup: n });
		}), n.onDidCollapseChange((e) => {
			e ? this._handleGroupCollapse(n) : this._handleGroupExpand(n), this._onDidTabGroupCollapsedChange.fire({ tabGroup: n });
		}), n.onDidDestroy(() => {
			this._removeTabGroupInternal(n);
		}))), this._onDidCreateTabGroup.fire({ tabGroup: n }), n;
	}
	dissolveTabGroup(e) {
		let t = this._tabGroupMap.get(e);
		t && this._bracketTabGroupMutation(() => {
			this._releaseMembers(t), t.dispose();
		});
	}
	_releaseMembers(e) {
		let t = [...e.panelIds];
		this._strip.unwrap(e);
		for (let n of t) e.removeMember(n), e.notifyPanelChange(n, "remove"), this._onDidRemovePanelFromTabGroup.fire({
			tabGroup: e,
			panelId: n
		});
	}
	addPanelToTabGroup(e, t, n) {
		let r = this._tabGroupMap.get(e);
		r && this._strip.has(t) && this._strip.tabGroupOf(t)?.id !== e && (this._bracketTabGroupMutation(() => {
			this._unpinToJoin(this._panels.find((e) => e.id === t)), this._moveInStrip(t, () => this._strip.move(t, {
				tabGroup: r,
				index: n
			}));
		}), this._keepActivePanelVisible());
	}
	movePanelWithinGroup(e, t, n) {
		let r = this._tabGroupMap.get(e);
		r?.containsPanel(t) && (this._moveInStrip(t, () => this._strip.move(t, {
			tabGroup: r,
			index: n
		})), this.tabsContainer.updateTabGroups());
	}
	movePanelBetweenGroups(e, t, n) {
		let r = this._tabGroupMap.get(t);
		r && this._strip.has(e) && this._moveInStrip(e, () => this._strip.move(e, {
			tabGroup: r,
			index: n
		}));
	}
	moveTabGroup(e, t) {
		let n = this._tabGroupMap.get(e);
		if (!n || n.panelIds.length === 0) return;
		let r = new Set(n.panelIds), i = 0;
		for (let e = 0; e < Math.min(t, this._panels.length); e++) r.has(this._panels[e].id) && i++;
		this._strip.moveTabGroup(n, Math.max(0, t - i)), this._applyStrip(), this.tabsContainer.updateTabGroups();
	}
	_isPinned(e) {
		return e.api.isPinned;
	}
	_unpinToJoin(e) {
		e?.isPinned && (this._isPinned(e) ? e.api.setPinned(!1) : e.setPinned(!1));
	}
	batchPinChanges(e) {
		this._pinChangesBatched = !0;
		try {
			e();
		} finally {
			this._pinChangesBatched = !1;
		}
		this.reconcilePinnedOrder(), this.tabsContainer.refreshOverflow();
	}
	reconcilePinnedOrder() {
		let e = this._strip.reconcilePinned();
		if (e.length === 0) return;
		let t = () => {
			this._applyStrip();
			for (let { panel: t, leftTabGroup: n } of e) n && (n.notifyPanelChange(t.id, "remove"), this._onDidRemovePanelFromTabGroup.fire({
				tabGroup: n,
				panelId: t.id
			}), n.isEmpty && n.dispose());
		};
		e.some(({ leftTabGroup: e }) => e) ? this._bracketTabGroupMutation(t) : t();
	}
	_moveInStrip(e, t) {
		let n = this._strip.tabGroupOf(e);
		t();
		let r = this._strip.tabGroupOf(e);
		this._applyStrip(), n && n === r ? (n.notifyPanelChange(e, "remove"), n.notifyPanelChange(e, "add")) : (n && (n.notifyPanelChange(e, "remove"), this._onDidRemovePanelFromTabGroup.fire({
			tabGroup: n,
			panelId: e
		}), n.isEmpty && n.dispose()), r && (r.notifyPanelChange(e, "add"), this._onDidAddPanelToTabGroup.fire({
			tabGroup: r,
			panelId: e
		})));
	}
	_applyStrip() {
		let e = this._panels.map((e) => e.id), t = this._strip.toArray();
		this._panels.splice(0, this._panels.length, ...t);
		let n = new Set(t.map((e) => e.id)), r = new Set(e), i = t.map((e) => e.id).filter((e) => r.has(e)), a = e.filter((e) => n.has(e));
		i.some((e, t) => a[t] !== e) && (this.tabsContainer.reorder(i), this._onDidChangeTabOrder.fire());
	}
	_syncActiveTab() {
		this._activePanel && (this.tabsContainer.setActivePanel(this._activePanel), this.contentContainer.setLabelledBy(this.tabsContainer.getTabId(this._activePanel.id)));
	}
	removePanelFromTabGroup(e) {
		this._strip.tabGroupOf(e) && this._bracketTabGroupMutation(() => this._moveInStrip(e, () => this._strip.leave(e)));
	}
	getTabGroups() {
		return this._tabGroups;
	}
	getTabGroupsInTabOrder() {
		let e = this._strip.tabGroups();
		return [...e, ...this._tabGroups.filter((t) => !e.includes(t))];
	}
	updateTabGroups() {
		this.tabsContainer.updateTabGroups();
	}
	refreshTabGroupAccent() {
		this.tabsContainer.refreshTabGroupAccent();
	}
	refreshWatermark() {
		if (this.watermark) {
			var e, t;
			this.watermark.element.remove(), (e = (t = this.watermark).dispose) == null || e.call(t), this.watermark = void 0;
		}
		this.updateContainer();
	}
	getTabGroupForPanel(e) {
		return this._findTabGroupForPanel(e);
	}
	tabStripTargetOf(e) {
		let t = this._strip.tabGroupOf(e);
		return t ? {
			tabGroup: t,
			index: t.indexOfPanel(e)
		} : { index: this._panels.findIndex((t) => t.id === e) };
	}
	_findTabGroupForPanel(e) {
		return this._strip.tabGroupOf(e);
	}
	_removeTabGroupInternal(e) {
		let t = this._tabGroups.indexOf(e);
		if (t !== -1) {
			this._tabGroups.splice(t, 1), this._tabGroupMap.delete(e.id), e.setOwner(void 0), e.isEmpty || this.isDisposed ? this._strip.unwrap(e) : this._bracketTabGroupMutation(() => this._releaseMembers(e)), this._applyStrip(), this._onDidDestroyTabGroup.fire({ tabGroup: e });
			let n = this._tabGroupDisposables.get(e.id);
			this._tabGroupDisposables.delete(e.id), n && (this._pendingMicrotaskDisposables.add(n), queueMicrotask(() => {
				this._pendingMicrotaskDisposables.delete(n), n.dispose();
			}));
		}
	}
	_keepActivePanelVisible() {
		let e = this._activePanel && this._findTabGroupForPanel(this._activePanel.id);
		e?.collapsed && this._handleGroupCollapse(e);
	}
	_handleGroupCollapse(e) {
		if (!this._activePanel || !e.containsPanel(this._activePanel.id)) return;
		let t = this._panels.indexOf(this._activePanel);
		for (let e = t + 1; e < this._panels.length; e++) {
			let t = this._panels[e];
			if (!this._findTabGroupForPanel(t.id)?.collapsed) {
				this.doSetActivePanel(t), this.updateContainer();
				return;
			}
		}
		for (let e = t - 1; e >= 0; e--) {
			let t = this._panels[e];
			if (!this._findTabGroupForPanel(t.id)?.collapsed) {
				this.doSetActivePanel(t), this.updateContainer();
				return;
			}
		}
		this.contentContainer.closePanel(), this.doSetActivePanel(void 0), this.updateContainer();
	}
	_handleGroupExpand(e) {
		if (this._activePanel) return;
		let t = e.panelIds[0];
		if (t) {
			let e = this._panels.find((e) => e.id === t);
			e && (this.doSetActivePanel(e), this.updateContainer());
		}
	}
	restoreTabGroups(e) {
		for (let t of e) {
			let e = /-(\d+)$/.exec(t.id);
			if (e) {
				let t = Number.parseInt(e[1], 10) + 1;
				t > this._tabGroupIdCounter && (this._tabGroupIdCounter = t);
			}
		}
		for (let t of e) {
			let e = this.createTabGroup({
				id: t.id,
				label: t.label,
				color: t.color,
				componentParams: t.componentParams
			}), n = this._tabGroupMap.get(e.id);
			for (let e of t.panelIds) this._strip.has(e) && !this._strip.tabGroupOf(e) && (this._strip.move(e, { tabGroup: n }), this._strip.tabGroupOf(e) === n && n.notifyPanelChange(e, "add"));
			this._applyStrip(), t.collapsed && e.collapse(), e.isEmpty && e.dispose();
		}
	}
	focusContent() {
		this.contentContainer.element.focus();
	}
	focusActiveTab() {
		this.tabsContainer.focusActiveTab();
	}
	set renderContainer(e) {
		this.panels.forEach((e) => {
			this.renderContainer.detatch(e);
		}), this._overwriteRenderContainer = e, this.panels.forEach((e) => {
			this.rerender(e);
		}), this.panels.length > 0 && this.layoutContent();
	}
	get renderContainer() {
		return this._overwriteRenderContainer ?? this.accessor.overlayRenderContainer;
	}
	set dropTargetContainer(e) {
		this._overwriteDropTargetContainer = e;
	}
	get dropTargetContainer() {
		return this._location.type === "floating" && this.accessor.rootDropTargetContainer.disabled ? this.accessor.floatingDropTargetContainer : this._overwriteDropTargetContainer ?? this.accessor.rootDropTargetContainer;
	}
	initialize() {
		this.options.panels && this.options.panels.forEach((e) => {
			this.doAddPanel(e);
		}), this.options.activePanel && this.openPanel(this.options.activePanel), this.setActive(this.isActive, !0), this.updateContainer(), this.updateHeaderActions();
	}
	updateHeaderActions() {
		var e;
		(e = this.accessor.headerActionsService) == null || e.refresh(this.groupPanel);
	}
	attachHeaderAction(e, t) {
		switch (e) {
			case "left":
				this.tabsContainer.setLeftActionsElement(t);
				break;
			case "right":
				this.tabsContainer.setRightActionsElement(t);
				break;
			case "prefix": this.tabsContainer.setPrefixActionsElement(t);
		}
	}
	rerender(e) {
		this.contentContainer.renderPanel(e, { asActive: !1 });
	}
	indexOf(e) {
		return this._panels.indexOf(e);
	}
	toJSON() {
		let e = {
			views: this._panels.map((e) => e.id),
			activeView: this._activePanel?.id,
			id: this.id
		};
		return this.locked !== !1 && (e.locked = this.locked), this.header.hidden && (e.hideHeader = !0), this.headerPosition !== "top" && (e.headerPosition = this.headerPosition), this._tabGroups.length > 0 && (e.tabGroups = this._tabGroups.map((e) => e.toJSON())), e;
	}
	moveToNext(e) {
		var t;
		e ??= {}, (t = e).panel ?? (t.panel = this.activePanel);
		let n = e.panel ? this.panels.indexOf(e.panel) : -1, r;
		if (n < this.panels.length - 1) r = n + 1;
		else if (e.suppressRoll) return;
		else r = 0;
		this.openPanel(this.panels[r]);
	}
	moveToPrevious(e) {
		var t;
		if (e ??= {}, (t = e).panel ?? (t.panel = this.activePanel), !e.panel) return;
		let n = this.panels.indexOf(e.panel), r;
		if (n > 0) r = n - 1;
		else if (e.suppressRoll) return;
		else r = this.panels.length - 1;
		this.openPanel(this.panels[r]);
	}
	containsPanel(e) {
		return this.panels.includes(e);
	}
	init(e) {}
	update(e) {}
	focus() {
		var e;
		(e = this._activePanel) == null || e.focus();
	}
	openPanel(e, t = {}) {
		let n = sr(t), r = lr(n), i = typeof r != "number" || r > this.panels.length ? this.panels.length : Math.max(0, r), a = this._strip.has(e.id) ? void 0 : this._tabGroupNamedBy(n);
		a?.isDisposed === !1 && this._unpinToJoin(e);
		let o = !!t.skipSetActive || !!a?.collapsed;
		return e.updateParentGroup(this.groupPanel, { skipSetActive: o }), this.doAddPanel(e, i, {
			skipSetActive: o,
			target: a ? {
				tabGroup: a,
				index: n?.index
			} : void 0
		}), a && this._strip.tabGroupOf(e.id) === a && this._bracketTabGroupMutation(() => {
			a.notifyPanelChange(e.id, "add"), this._onDidAddPanelToTabGroup.fire({
				tabGroup: a,
				panelId: e.id
			});
		}), this.invalidateHeaderSize(), this._activePanel === e ? (this.contentContainer.openPanel(e), this._panels.indexOf(e)) : (o || this.doSetActivePanel(e), t.skipSetGroupActive || this.accessor.doSetGroupActive(this.groupPanel), o ? e.runEvents() : this.updateContainer(), this._panels.indexOf(e));
	}
	movePanel(e, t = {}) {
		if (!this._strip.has(e.id)) return;
		let { at: n } = t, r = this._tabGroupNamedBy(n);
		this._bracketTabGroupMutation(() => {
			r && this._unpinToJoin(e), this._moveInStrip(e.id, () => this._strip.move(e.id, r ? {
				tabGroup: r,
				index: n?.index
			} : { index: lr(n) ?? this._panels.length }));
		}), !t.skipSetActive && !r?.collapsed && (this.doSetActivePanel(e), this.updateContainer()), r && this._keepActivePanelVisible();
	}
	removePanel(e, t) {
		let n = typeof e == "string" ? e : e.id, r = this._panels.find((e) => e.id === n);
		if (!r) throw Error("invalid operation");
		return this._removePanel(r, t);
	}
	closeAllPanels() {
		if (this.panels.length > 0) {
			let e = [...this.panels];
			for (let t of e) this.doClose(t);
		} else this.accessor.removeGroup(this.groupPanel);
	}
	closePanel(e) {
		this.doClose(e);
	}
	doClose(e) {
		let t = this.panels.length === 1 && this.accessor.isLastGridGroup(this.groupPanel);
		this.accessor.removePanel(e, t && this.accessor.options.noPanelsOverlay === "emptyGroup" ? { removeEmptyGroup: !1 } : void 0);
	}
	isPanelActive(e) {
		return this._activePanel === e;
	}
	updateActions(e) {
		this.tabsContainer.setRightActionsElement(e);
	}
	setActive(e, t = !1) {
		if (!this.isDisposed && (t || this.isActive !== e)) {
			if (this._isGroupActive = e, k(this.container, "dv-active-group", e), k(this.container, "dv-inactive-group", !e), this.tabsContainer.setActive(this.isActive), !this._activePanel && this.panels.length > 0) {
				let e = this._panels.find((e) => !this._findTabGroupForPanel(e.id)?.collapsed);
				e && this.doSetActivePanel(e);
			}
			this.updateContainer();
		}
	}
	layout(e, t) {
		this._width = e, this._height = t, this.layoutContent();
	}
	layoutContent() {
		let { width: e, height: t } = this.contentDimensions();
		this.contentContainer.layout(e, t), this._activePanel?.layout && this._activePanel.layout(e, t);
	}
	relayout() {
		this.invalidateHeaderSize(), this.layout(this._width, this._height);
	}
	measureHeaderSize() {
		let e = this.tabsContainer.element;
		return this.headerPosition === "top" || this.headerPosition === "bottom" ? e.offsetHeight : e.offsetWidth;
	}
	invalidateHeaderSize() {
		this._cachedHeaderSize = void 0;
	}
	contentDimensions() {
		let e = this.headerPosition === "top" || this.headerPosition === "bottom", t = this._cachedHeaderSize ??= this.measureHeaderSize();
		return {
			width: e ? this._width : Math.max(0, this._width - t),
			height: e ? Math.max(0, this._height - t) : this._height
		};
	}
	_removePanel(e, t) {
		let n = this._activePanel === e;
		if (this.doRemovePanel(e), this.invalidateHeaderSize(), n && this.panels.length > 0) {
			let e = this.mostRecentlyUsed[0];
			this.openPanel(e, {
				skipSetActive: t?.skipSetActive,
				skipSetGroupActive: t?.skipSetActiveGroup
			});
		}
		return t?.skipSetActive || this.updateContainer(), e;
	}
	doRemovePanel(e) {
		if (this._activePanel === e && this.contentContainer.closePanel(), this.tabsContainer.delete(e.id), this.mostRecentlyUsed.includes(e)) {
			let t = this.mostRecentlyUsed.indexOf(e);
			this.mostRecentlyUsed.splice(t, 1);
		}
		let t = this._panelDisposables.get(e.id);
		t && (t.dispose(), this._panelDisposables.delete(e.id));
		let n = this._strip.tabGroupOf(e.id);
		n ? this._bracketTabGroupMutation(() => {
			this._strip.remove(e.id), this._applyStrip(), n.notifyPanelChange(e.id, "remove"), this._onDidRemovePanelFromTabGroup.fire({
				tabGroup: n,
				panelId: e.id
			}), n.isEmpty && n.dispose();
		}) : (this._strip.remove(e.id), this._applyStrip()), this._activePanel === e && this._panels.length === 0 && this.doSetActivePanel(void 0), this._onDidRemovePanel.fire({ panel: e });
	}
	doAddPanel(e, t = this.panels.length, n) {
		let r = this._strip.has(e.id);
		r || (this._strip.add(e, n?.target ?? { index: t }, t), t = this._strip.toArray().indexOf(e)), this.tabsContainer.show(), this.contentContainer.show(), this.tabsContainer.openPanel(e, t), n?.skipSetActive ? e.api.renderer === "always" && this.contentContainer.renderPanel(e, { asActive: !1 }) : this.contentContainer.openPanel(e), r || (this.updateMru(e), this._panels.splice(0, this._panels.length, ...this._strip.toArray()), this._panelDisposables.set(e.id, new h(e.api.onDidTitleChange((e) => this._onDidPanelTitleChange.fire(e)), e.api.onDidParametersChange((e) => this._onDidPanelParametersChange.fire(e)), e.api.onDidChangePinned(() => {
			this._pinChangesBatched || (this.reconcilePinnedOrder(), this.tabsContainer.refreshOverflow());
		}))), this._onDidAddPanel.fire({ panel: e }));
	}
	doSetActivePanel(e) {
		if (this._activePanel !== e) {
			if (this._activePanel = e, e) {
				var t;
				this._syncActiveTab(), this.contentContainer.openPanel(e), this.layoutContent(), this.updateMru(e), this.contentContainer.refreshFocusState(), this._onDidActivePanelChange.fire({
					panel: e,
					origin: (t = this.accessor).currentOrigin?.call(t) ?? "user"
				});
			} else this.tabsContainer.setActivePanel(void 0);
			this.updateAccessibleLabel();
		}
	}
	updateAccessibleLabel() {
		let e = this._activePanel?.title;
		e ? this.container.setAttribute("aria-label", e) : this.container.removeAttribute("aria-label");
	}
	updateMru(e) {
		this.mostRecentlyUsed.includes(e) && this.mostRecentlyUsed.splice(this.mostRecentlyUsed.indexOf(e), 1), this.mostRecentlyUsed = [e, ...this.mostRecentlyUsed];
	}
	updateContainer() {
		this.panels.forEach((e) => e.runEvents());
		let e = this.isEmpty || !this._activePanel;
		if (e && !this.watermark) {
			let e = this.accessor.createWatermarkComponent();
			e.init({
				containerApi: this._api,
				group: this.groupPanel
			}), this.watermark = e, w(this.watermark.element, "pointerdown", () => {
				this.isActive || this.accessor.doSetGroupActive(this.groupPanel);
			}), this.contentContainer.element.appendChild(this.watermark.element);
		}
		if (!e && this.watermark) {
			var t, n;
			this.watermark.element.remove(), (t = (n = this.watermark).dispose) == null || t.call(n), this.watermark = void 0;
		}
	}
	canDisplayOverlay(e, t, n) {
		let r = new kn(e, n, t, f, this.accessor.getPanel(this.id));
		return this._onUnhandledDragOver.fire(r), r.isAccepted;
	}
	acceptsUserDrop(e) {
		return this.locked !== "no-drop-target" && !(this.locked && e === "center");
	}
	canDisplayContentOverlay(e, t) {
		if (!this.acceptsUserDrop(t)) return !1;
		let n = f();
		return !n && e.shiftKey && this.location.type !== "floating" ? !1 : n?.viewId === this.accessor.id || this.canDisplayOverlay(e, t, "content");
	}
	_tabGroupNamedBy(e) {
		let t = cr(e);
		if (t !== void 0) return this._tabGroupMap.get(typeof t == "string" ? t : t.id);
	}
	_pinnedSafeTarget(e, t, n) {
		return (e ? this.accessor.getGroupPanel(e) : void 0)?.api.isPinned && t.pinned !== !1 && cr(n) !== void 0 ? { index: t.index } : n;
	}
	_changesTabGroup(e, t) {
		return cr(t) !== this._strip.tabGroupOf(e);
	}
	_tabDropTarget(e, t) {
		let { targetTabGroupId: n, indexInTabGroup: r } = e;
		if (n === void 0) return;
		let i = n === null ? void 0 : this._tabGroupMap.get(n);
		return i ? {
			tabGroup: i,
			index: r ?? i.size
		} : { index: t };
	}
	confirmTabGroupDrop(e, t, n) {
		if (this.locked === "no-drop-target" || this.locked && n?.groupId !== this.id) return !1;
		let r = {
			nativeEvent: e,
			position: "center",
			panel: this.panels[t],
			index: t,
			at: { index: t },
			getData: () => n,
			group: this.groupPanel,
			api: this._api
		}, i = new dr(V(V({}, r), {}, { kind: "tab" }));
		return this._onWillDrop.fire(i), i.defaultPrevented ? !1 : n && n.viewId !== this.accessor.id ? (this._onDidDrop.fire(new ur(r)), !1) : !0;
	}
	handleDropEvent(e, t, n, r, i, a, o) {
		let s = o?.target;
		if (this.locked === "no-drop-target" || this.locked && e === "header" && f()?.groupId !== this.id) return !1;
		if (e === "content" && i) return this.accessor.dockToLayoutEdge(t, n, a), !1;
		function c() {
			switch (e) {
				case "header": return typeof r == "number" ? "tab" : "header_space";
				case "content": return "content";
			}
		}
		let l = typeof r == "number" ? this.panels[r] : void 0, u = e === "header" && typeof r == "number" ? s ?? { index: r } : void 0, d = new dr({
			nativeEvent: t,
			position: n,
			panel: l,
			index: r,
			at: u,
			getData: () => f(),
			kind: c(),
			group: this.groupPanel,
			api: this._api
		});
		if (this._onWillDrop.fire(d), d.defaultPrevented) return !1;
		let p = f();
		if (p?.viewId === this.accessor.id) {
			if (e === "content" && p.groupId === this.id && (n === "center" || p.panelId === null && !p.tabGroupId) || e === "header" && p.groupId === this.id && p.panelId === null && !p.tabGroupId) return !1;
			if (p.panelId === null) {
				let { groupId: e } = p;
				return this._onMove.fire({
					target: n,
					groupId: e,
					at: r === void 0 ? void 0 : { index: r },
					tabGroupId: p.tabGroupId
				}), !1;
			}
			if (this._strip.has(p.panelId) && this._panels.length === 1 && this.accessor.options.closeEmptyGroups !== !1 && !(e === "header" && s !== void 0 && this._changesTabGroup(p.panelId, s))) return !1;
			let { groupId: t, panelId: i } = p;
			return this.id === t && !n && this._panels.findIndex((e) => e.id === i) === r ? !1 : (o?.pinned !== void 0 && this._panels.find((e) => e.id === p.panelId)?.api.setPinned(o.pinned), this._onMove.fire({
				target: n,
				groupId: p.groupId,
				itemId: p.panelId,
				at: u
			}), !0);
		}
		return this._onDidDrop.fire(new ur({
			nativeEvent: t,
			position: n,
			panel: l,
			index: r,
			at: u,
			getData: () => f(),
			group: this.groupPanel,
			api: this._api
		})), !1;
	}
	updateDragAndDropState() {
		this.tabsContainer.updateDragAndDropState();
	}
	dispose() {
		var e, t, n;
		super.dispose(), (e = this.watermark) == null || e.element.remove(), (t = this.watermark) == null || (n = t.dispose) == null || n.call(t), this.watermark = void 0;
		for (let e of [...this._tabGroups]) e.dispose();
		for (let e of this._tabGroupDisposables.values()) e.dispose();
		this._tabGroupDisposables.clear();
		for (let e of this._pendingMicrotaskDisposables) e.dispose();
		this._pendingMicrotaskDisposables.clear();
		for (let e of this.panels) e.dispose();
		this.tabsContainer.dispose(), this.contentContainer.dispose();
	}
}, pr = class extends en {
	constructor(e, t, n) {
		super(e, t), this._onDidConstraintsChangeInternal = new C(), this.onDidConstraintsChangeInternal = this._onDidConstraintsChangeInternal.event, this._onDidConstraintsChange = new C(), this.onDidConstraintsChange = this._onDidConstraintsChange.event, this._onDidSizeChange = new C(), this.onDidSizeChange = this._onDidSizeChange.event, this.addDisposables(this._onDidConstraintsChangeInternal, this._onDidConstraintsChange, this._onDidSizeChange), n && this.initialize(n);
	}
	setConstraints(e) {
		this._onDidConstraintsChangeInternal.fire(e);
	}
	setSize(e) {
		this._onDidSizeChange.fire(e);
	}
}, mr = class extends rn {
	get priority() {
		return this._priority;
	}
	get snap() {
		return this._snap;
	}
	get minimumWidth() {
		return this.__minimumWidth();
	}
	get minimumHeight() {
		return this.__minimumHeight();
	}
	get maximumHeight() {
		return this.__maximumHeight();
	}
	get maximumWidth() {
		return this.__maximumWidth();
	}
	__minimumWidth() {
		let e = typeof this._minimumWidth == "function" ? this._minimumWidth() : this._minimumWidth;
		return e !== this._evaluatedMinimumWidth && (this._evaluatedMinimumWidth = e, this.updateConstraints()), e;
	}
	__maximumWidth() {
		let e = typeof this._maximumWidth == "function" ? this._maximumWidth() : this._maximumWidth;
		return e !== this._evaluatedMaximumWidth && (this._evaluatedMaximumWidth = e, this.updateConstraints()), e;
	}
	__minimumHeight() {
		let e = typeof this._minimumHeight == "function" ? this._minimumHeight() : this._minimumHeight;
		return e !== this._evaluatedMinimumHeight && (this._evaluatedMinimumHeight = e, this.updateConstraints()), e;
	}
	__maximumHeight() {
		let e = typeof this._maximumHeight == "function" ? this._maximumHeight() : this._maximumHeight;
		return e !== this._evaluatedMaximumHeight && (this._evaluatedMaximumHeight = e, this.updateConstraints()), e;
	}
	get isActive() {
		return this.api.isActive;
	}
	get isVisible() {
		return this.api.isVisible;
	}
	constructor(e, t, n, r) {
		super(e, t, r ?? new pr(e, t)), this._evaluatedMinimumWidth = 0, this._evaluatedMaximumWidth = 2 ** 53 - 1, this._evaluatedMinimumHeight = 0, this._evaluatedMaximumHeight = 2 ** 53 - 1, this._minimumWidth = 0, this._minimumHeight = 0, this._maximumWidth = 2 ** 53 - 1, this._maximumHeight = 2 ** 53 - 1, this._snap = !1, this._onDidChange = new C(), this.onDidChange = this._onDidChange.event, typeof n?.minimumWidth == "number" && (this._minimumWidth = n.minimumWidth), typeof n?.maximumWidth == "number" && (this._maximumWidth = n.maximumWidth), typeof n?.minimumHeight == "number" && (this._minimumHeight = n.minimumHeight), typeof n?.maximumHeight == "number" && (this._maximumHeight = n.maximumHeight), this.api.initialize(this), this.addDisposables(this.api.onWillVisibilityChange((e) => {
			let { isVisible: t } = e, { accessor: n } = this._params;
			n.setVisible(this, t);
		}), this.api.onActiveChange(() => {
			let { accessor: e } = this._params;
			e.doSetGroupActive(this);
		}), this.api.onDidConstraintsChangeInternal((e) => this.applyConstraints(e)), this.api.onDidSizeChange((e) => {
			this._onDidChange.fire({
				height: e.height,
				width: e.width
			});
		}), this._onDidChange);
	}
	setVisible(e) {
		this.api._onDidVisibilityChange.fire({ isVisible: e });
	}
	setActive(e) {
		this.api._onDidActiveChange.fire({ isActive: e });
	}
	init(e) {
		e.maximumHeight && (this._maximumHeight = e.maximumHeight), e.minimumHeight && (this._minimumHeight = e.minimumHeight), e.maximumWidth && (this._maximumWidth = e.maximumWidth), e.minimumWidth && (this._minimumWidth = e.minimumWidth), this._priority = e.priority, this._snap = !!e.snap, super.init(e), typeof e.isVisible == "boolean" && this.setVisible(e.isVisible);
	}
	applyConstraints(e) {
		(typeof e.minimumWidth == "number" || typeof e.minimumWidth == "function") && (this._minimumWidth = e.minimumWidth), (typeof e.minimumHeight == "number" || typeof e.minimumHeight == "function") && (this._minimumHeight = e.minimumHeight), (typeof e.maximumWidth == "number" || typeof e.maximumWidth == "function") && (this._maximumWidth = e.maximumWidth), (typeof e.maximumHeight == "number" || typeof e.maximumHeight == "function") && (this._maximumHeight = e.maximumHeight), this.notifyConstraintsChanged();
	}
	notifyConstraintsChanged() {
		this._onDidChange.fire(void 0);
	}
	updateConstraints() {
		this.api._onDidConstraintsChange.fire({
			minimumWidth: this._evaluatedMinimumWidth,
			maximumWidth: this._evaluatedMaximumWidth,
			minimumHeight: this._evaluatedMinimumHeight,
			maximumHeight: this._evaluatedMaximumHeight
		});
	}
	toJSON() {
		let e = super.toJSON(), t = (e) => e === 2 ** 53 - 1 ? void 0 : e, n = (e) => e <= 0 ? void 0 : e;
		return V(V({}, e), {}, {
			minimumHeight: n(this.minimumHeight),
			maximumHeight: t(this.maximumHeight),
			minimumWidth: n(this.minimumWidth),
			maximumWidth: t(this.maximumWidth),
			snap: this.snap,
			priority: this.priority
		});
	}
}, G = "dockview: DockviewGroupPanelApiImpl not initialized", hr = class extends pr {
	get location() {
		if (!this._group) throw Error(G);
		return this._group.model.location;
	}
	get boundingBox() {
		if (!this._group || this._group.model.location.type === "popout") return;
		let e = this.accessor.element.getBoundingClientRect(), t = this._group.element.getBoundingClientRect();
		return {
			left: t.left - e.left,
			top: t.top - e.top,
			width: t.width,
			height: t.height
		};
	}
	get locked() {
		if (!this._group) throw Error(G);
		return this._group.locked;
	}
	set locked(e) {
		if (!this._group) throw Error(G);
		this._group.locked = e;
	}
	constructor(e, t) {
		super(e, "__dockviewgroup__"), this.accessor = t, this._isApplyingSize = !1, this._onDidLocationChange = new C(), this.onDidLocationChange = this._onDidLocationChange.event, this._onDidActivePanelChange = new C(), this.onDidActivePanelChange = this._onDidActivePanelChange.event, this._onDidCollapsedChange = new C(), this.onDidCollapsedChange = this._onDidCollapsedChange.event, this._onDidPeekChange = new C(), this.onDidPeekChange = this._onDidPeekChange.event, this._onDidHeaderDirectionChange = new C(), this.onDidHeaderDirectionChange = this._onDidHeaderDirectionChange.event, this.addDisposables(this._onDidLocationChange, this._onDidActivePanelChange, this._onDidCollapsedChange, this._onDidPeekChange, this._onDidHeaderDirectionChange, this._onDidVisibilityChange.event((e) => {
			if (e.isVisible && this._pendingSize) {
				let e = this._pendingSize;
				this._pendingSize = void 0, super.setSize(e);
			}
		}), this.onDidDimensionsChange((e) => {
			let t = e.width !== this._reportedSize?.width || e.height !== this._reportedSize?.height;
			this._reportedSize = {
				width: e.width,
				height: e.height
			}, t && this.isVisible && !this._isApplyingSize && (this._pendingSize = void 0);
		}));
	}
	setSize(e) {
		(typeof e.width == "number" || typeof e.height == "number") && (this._pendingSize = V({}, e));
		let t = this._isApplyingSize;
		this._isApplyingSize = !0;
		try {
			super.setSize(e);
		} finally {
			this._isApplyingSize = t;
		}
	}
	close() {
		if (this._group) return this.accessor.removeGroup(this._group);
	}
	getWindow() {
		return this.location.type === "popout" ? this.location.getWindow() : globalThis.window;
	}
	setHeaderPosition(e) {
		if (!this._group) throw Error(G);
		this._group.model.headerPosition = e;
	}
	getHeaderPosition() {
		if (!this._group) throw Error(G);
		return this._group.model.headerPosition;
	}
	moveTo(e) {
		if (!this._group) throw Error(G);
		this.accessor.withOrigin("api", () => {
			let t = e.group ?? this.accessor.addGroup({
				direction: Pt(e.position ?? "right"),
				skipSetActive: e.skipSetActive ?? !1
			});
			this.accessor.moveGroupOrPanel({
				from: { groupId: this._group.id },
				to: {
					group: t,
					position: e.group ? e.position ?? "center" : "center",
					index: e.index
				},
				skipSetActive: e.skipSetActive
			});
		});
	}
	maximize() {
		if (!this._group) throw Error(G);
		this.location.type === "grid" && this.accessor.maximizeGroup(this._group);
	}
	isMaximized() {
		if (!this._group) throw Error(G);
		return this.accessor.isMaximizedGroup(this._group);
	}
	exitMaximized() {
		if (!this._group) throw Error(G);
		this.isMaximized() && this.accessor.exitMaximizedGroup();
	}
	collapse() {
		this._group && this.accessor.setEdgeGroupCollapsed(this._group, !0);
	}
	expand() {
		this._group && this.accessor.setEdgeGroupCollapsed(this._group, !1);
	}
	isCollapsed() {
		return this._group ? this.accessor.isEdgeGroupCollapsed(this._group) : !1;
	}
	isPeeking() {
		return this._group ? this.accessor.isEdgeGroupPeeking(this._group) : !1;
	}
	setAutoHide(e) {
		this._group && this.accessor.setEdgeGroupAutoHide(this._group, e);
	}
	isAutoHide() {
		return this._group ? this.accessor.isEdgeGroupAutoHide(this._group) : !1;
	}
	initialize(e) {
		this._group = e;
	}
}, gr = 100, _r = 100, vr = class extends mr {
	get minimumWidth() {
		if (typeof this._explicitConstraints.minimumWidth == "number") return this._explicitConstraints.minimumWidth;
		let e = this.activePanel?.minimumWidth;
		return typeof e == "number" ? e : super.__minimumWidth();
	}
	get minimumHeight() {
		if (typeof this._explicitConstraints.minimumHeight == "number") return this._explicitConstraints.minimumHeight;
		let e = this.activePanel?.minimumHeight;
		return typeof e == "number" ? e : super.__minimumHeight();
	}
	get maximumWidth() {
		if (typeof this._explicitConstraints.maximumWidth == "number") return this._explicitConstraints.maximumWidth;
		let e = this.activePanel?.maximumWidth;
		return typeof e == "number" ? e : super.__maximumWidth();
	}
	get maximumHeight() {
		if (typeof this._explicitConstraints.maximumHeight == "number") return this._explicitConstraints.maximumHeight;
		let e = this.activePanel?.maximumHeight;
		return typeof e == "number" ? e : super.__maximumHeight();
	}
	get panels() {
		return this._model.panels;
	}
	get activePanel() {
		return this._model.activePanel;
	}
	get size() {
		return this._model.size;
	}
	get model() {
		return this._model;
	}
	get locked() {
		return this._model.locked;
	}
	set locked(e) {
		this._model.locked = e;
	}
	get header() {
		return this._model.header;
	}
	constructor(e, t, n) {
		super(t, "groupview_default", {
			minimumHeight: n.constraints?.minimumHeight ?? _r,
			minimumWidth: n.constraints?.minimumWidth ?? gr,
			maximumHeight: n.constraints?.maximumHeight,
			maximumWidth: n.constraints?.maximumWidth
		}, new hr(t, e)), this._explicitConstraints = {}, this.api.initialize(this), this._model = new fr(this.element, e, t, n, this), this._lastConstraints = this.currentConstraints(), this.addDisposables(this.model.onDidActivePanelChange((e) => {
			this.api._onDidActivePanelChange.fire(e), this.notifyIfConstraintsChanged();
		}), this.model.onDidRemovePanel(() => {
			this.notifyIfConstraintsChanged();
		}));
	}
	applyConstraints(e) {
		e.minimumWidth !== void 0 && (this._explicitConstraints.minimumWidth = typeof e.minimumWidth == "function" ? e.minimumWidth() : e.minimumWidth), e.minimumHeight !== void 0 && (this._explicitConstraints.minimumHeight = typeof e.minimumHeight == "function" ? e.minimumHeight() : e.minimumHeight), e.maximumWidth !== void 0 && (this._explicitConstraints.maximumWidth = typeof e.maximumWidth == "function" ? e.maximumWidth() : e.maximumWidth), e.maximumHeight !== void 0 && (this._explicitConstraints.maximumHeight = typeof e.maximumHeight == "function" ? e.maximumHeight() : e.maximumHeight), super.applyConstraints(e), this._lastConstraints = this.currentConstraints();
	}
	currentConstraints() {
		return {
			minimumWidth: this.minimumWidth,
			maximumWidth: this.maximumWidth,
			minimumHeight: this.minimumHeight,
			maximumHeight: this.maximumHeight
		};
	}
	notifyIfConstraintsChanged() {
		let e = this._lastConstraints, t = this.currentConstraints();
		(e.minimumWidth !== t.minimumWidth || e.maximumWidth !== t.maximumWidth || e.minimumHeight !== t.minimumHeight || e.maximumHeight !== t.maximumHeight) && (this._lastConstraints = t, this.notifyConstraintsChanged());
	}
	focus() {
		this.api.isActive || this.api.setActive(), super.focus();
	}
	initialize() {
		this._model.initialize();
	}
	setActive(e) {
		super.setActive(e), this.model.setActive(e);
	}
	layout(e, t) {
		super.layout(e, t), this.model.layout(e, t);
	}
	relayout() {
		this.model.relayout();
	}
	getComponent() {
		return this._model;
	}
	toJSON() {
		return this.model.toJSON();
	}
}, yr = {
	name: "abyss",
	className: "dockview-theme-abyss",
	colorScheme: "dark",
	tabGroupIndicator: "none"
}, br = class extends pr {
	get location() {
		return this.group.api.location;
	}
	get title() {
		return this.panel.title;
	}
	get isPinned() {
		return this.panel.isPinned && this.accessor.isPinningActive;
	}
	get isGroupActive() {
		return this.group.isActive;
	}
	get renderer() {
		return this.panel.renderer;
	}
	set group(e) {
		if (this._group !== e) {
			let t = this._group.isActive;
			this._group = e, this._onDidGroupChange.fire({}), this.setupGroupEventListeners(), t !== this.isGroupActive && this._onDidActiveGroupChange.fire({ isActive: this.isGroupActive }), this.fireLocationChange();
		}
	}
	get group() {
		return this._group;
	}
	get tabComponent() {
		return this._tabComponent;
	}
	constructor(e, t, n, r, i) {
		super(e.id, r), this.panel = e, this.accessor = n, this._onDidTitleChange = new C(), this.onDidTitleChange = this._onDidTitleChange.event, this._onDidChangePinned = new C(), this.onDidChangePinned = this._onDidChangePinned.event, this._onDidActiveGroupChange = new C(), this.onDidActiveGroupChange = this._onDidActiveGroupChange.event, this._onDidGroupChange = new C(), this.onDidGroupChange = this._onDidGroupChange.event, this._onDidRendererChange = new C(), this.onDidRendererChange = this._onDidRendererChange.event, this._onDidLocationChange = new C(), this.onDidLocationChange = this._onDidLocationChange.event, this.groupEventsDisposable = new g(), this._tabComponent = i, this.initialize(e), this._group = t, this.setupGroupEventListeners(), this.addDisposables(this.groupEventsDisposable, this._onDidRendererChange, this._onDidTitleChange, this._onDidChangePinned, this._onDidGroupChange, this._onDidActiveGroupChange, this._onDidLocationChange);
	}
	getWindow() {
		return this.group.api.getWindow();
	}
	setActive() {
		this.accessor.withOrigin("api", () => super.setActive());
	}
	moveTo(e) {
		let t = sr(e);
		this.accessor.withOrigin("api", () => this.accessor.moveGroupOrPanel({
			from: {
				groupId: this._group.id,
				panelId: this.panel.id
			},
			to: {
				group: e.group ?? this._group,
				position: e.group ? e.position ?? "center" : "center",
				at: t
			},
			skipSetActive: e.skipSetActive
		}));
	}
	setTitle(e) {
		this.panel.setTitle(e);
	}
	setPinned(e) {
		this.accessor.setPanelPinned(this.panel, e);
	}
	setRenderer(e) {
		this.panel.setRenderer(e);
	}
	close() {
		this.group.model.closePanel(this.panel);
	}
	maximize() {
		this.group.api.maximize();
	}
	isMaximized() {
		return this.group.api.isMaximized();
	}
	exitMaximized() {
		this.group.api.exitMaximized();
	}
	fireLocationChange() {
		this.accessor.deferLocationChange(this, () => {
			this.isDisposed || this._onDidLocationChange.fire({ location: this.location });
		});
	}
	setupGroupEventListeners() {
		let e = this.isGroupActive;
		this.groupEventsDisposable.value = new h(this.group.api.onDidVisibilityChange((e) => {
			let t = !e.isVisible && this.isVisible, n = e.isVisible && !this.isVisible, r = this.group.model.isPanelActive(this.panel);
			(t || n && r) && this._onDidVisibilityChange.fire(e);
		}), this.group.api.onDidLocationChange(() => {
			this.group === this.panel.group && this.fireLocationChange();
		}), this.group.api.onDidActiveChange(() => {
			this.group === this.panel.group && e !== this.isGroupActive && (e = this.isGroupActive, this._onDidActiveGroupChange.fire({ isActive: this.isGroupActive }));
		}));
	}
}, K = class extends h {
	get params() {
		return this._params;
	}
	get title() {
		return this._title;
	}
	get isPinned() {
		return this._pinned;
	}
	get group() {
		return this._group;
	}
	get renderer() {
		return this._renderer ?? this.accessor.renderer;
	}
	get minimumWidth() {
		return this._minimumWidth;
	}
	get minimumHeight() {
		return this._minimumHeight;
	}
	get maximumWidth() {
		return this._maximumWidth;
	}
	get maximumHeight() {
		return this._maximumHeight;
	}
	constructor(e, t, n, r, i, a, o, s) {
		super(), this.id = e, this.accessor = r, this.containerApi = i, this.view = o, this._pinned = !1, this._renderer = s.renderer, this._group = a, this._minimumWidth = s.minimumWidth, this._minimumHeight = s.minimumHeight, this._maximumWidth = s.maximumWidth, this._maximumHeight = s.maximumHeight, this.api = new br(this, this._group, r, t, n), this.addDisposables(this.api.onActiveChange(() => {
			r.setActivePanel(this);
		}), this.api.onDidSizeChange((e) => {
			this.group.api.setSize(e);
		}), this.api.onDidRendererChange(() => {
			this.group.model.rerender(this);
		}));
	}
	init(e) {
		this._params = e.params, this.view.init(V(V({}, e), {}, {
			api: this.api,
			containerApi: this.containerApi
		})), this.setTitle(e.title);
	}
	focus() {
		let e = new $t();
		this.api._onWillFocus.fire(e), e.defaultPrevented || this.api.isActive || this.api.setActive();
	}
	toJSON() {
		return {
			id: this.id,
			contentComponent: this.view.contentComponent,
			tabComponent: this.view.tabComponent,
			params: Object.keys(this._params || {}).length > 0 ? this._params : void 0,
			title: this.title,
			renderer: this._renderer,
			minimumHeight: this._minimumHeight,
			maximumHeight: this._maximumHeight,
			minimumWidth: this._minimumWidth,
			maximumWidth: this._maximumWidth,
			pinned: this._pinned ? !0 : void 0
		};
	}
	setTitle(e) {
		e !== this.title && (this._title = e, this.view.setTitle(e), this.api._onDidTitleChange.fire({ title: e }));
	}
	setPinned(e) {
		if (this._pinned === e) return;
		let t = this.api.isPinned;
		this._pinned = e, this.api.isPinned !== t && this.api._onDidChangePinned.fire({ isPinned: this.api.isPinned });
	}
	setRenderer(e) {
		e !== this.renderer && (this._renderer = e, this.api._onDidRendererChange.fire({ renderer: e }));
	}
	update(e) {
		this._params = V(V({}, this._params), e.params);
		for (let t of Object.keys(e.params)) e.params[t] === void 0 && delete this._params[t];
		this.view.update({ params: this._params });
	}
	updateFromStateModel(e) {
		this._maximumHeight = e.maximumHeight, this._minimumHeight = e.minimumHeight, this._maximumWidth = e.maximumWidth, this._minimumWidth = e.minimumWidth, this._params = e.params ?? {}, this.view.update({ params: this._params }), this.setTitle(e.title ?? this.id), this.setRenderer(e.renderer ?? this.accessor.renderer), this.setPinned(e.pinned ?? !1);
	}
	updateParentGroup(e, t) {
		this._group = e, this.api.group = this._group;
		let n = this._group.model.isPanelActive(this), r = this.group.api.isActive && n;
		t?.skipSetActive || this.api.isActive !== r && this.api._onDidActiveChange.fire({ isActive: this.group.api.isActive && n }), this.api.isVisible !== n && this.api._onDidVisibilityChange.fire({ isVisible: n });
	}
	runEvents() {
		let e = this._group.model.isPanelActive(this), t = this.group.api.isActive && e;
		this.api.isActive !== t && this.api._onDidActiveChange.fire({ isActive: this.group.api.isActive && e }), this.api.isVisible !== e && this.api._onDidVisibilityChange.fire({ isVisible: e });
	}
	layout(e, t) {
		this.api._onDidDimensionChange.fire({
			width: e,
			height: t
		}), this.view.layout(e, t);
	}
	dispose() {
		this.api.dispose(), this.view.dispose();
	}
}, xr = class extends h {
	get element() {
		return this._element;
	}
	constructor() {
		super(), this._messages = gt, this._element = document.createElement("div"), this._element.className = "dv-default-tab", this._content = document.createElement("div"), this._content.className = "dv-default-tab-content", this.action = document.createElement("div"), this.action.className = "dv-default-tab-action", this.action.setAttribute("role", "button"), this.action.setAttribute("tabindex", "-1");
		let e = dn();
		e.setAttribute("aria-hidden", "true"), this.action.appendChild(e), this._element.appendChild(this._content), this._element.appendChild(this.action), this.render();
	}
	init(e) {
		this._title = e.title, this._messages = e.containerApi.messages ?? gt, this.addDisposables(e.api.onDidTitleChange((e) => {
			this._title = e.title, this.render();
		}), w(this.action, "pointerdown", (e) => {
			e.preventDefault();
		}), w(this.action, "click", (t) => {
			t.defaultPrevented || (t.preventDefault(), e.api.close());
		})), this.render();
	}
	render() {
		this._content.textContent !== this._title && (this._content.textContent = this._title ?? ""), this.action.setAttribute("aria-label", this._title ? this._messages.closeTab(this._title) : this._messages.closeTabPlain());
	}
}, Sr = class {
	get content() {
		return this._content;
	}
	get tab() {
		return this._tab;
	}
	constructor(e, t, n, r) {
		this.accessor = e, this.id = t, this.contentComponent = n, this.tabComponent = r, this._content = this.createContentComponent(this.id, n), this._tab = this.createTabComponent(this.id, r);
	}
	createTabRenderer(e) {
		let t = this.createTabComponent(this.id, this.tabComponent);
		if (this._params && t.init(V(V({}, this._params), {}, { tabLocation: e })), this._updateEvent) {
			var n;
			(n = t.update) == null || n.call(t, this._updateEvent);
		}
		return t;
	}
	init(e) {
		this._params = e, this.content.init(e), this.tab.init(V(V({}, e), {}, { tabLocation: "header" }));
	}
	setTitle(e) {
		this._params && (this._params.title = e);
	}
	layout(e, t) {
		var n, r;
		(n = (r = this.content).layout) == null || n.call(r, e, t);
	}
	update(e) {
		var t, n, r, i;
		this._updateEvent = e, (t = (n = this.content).update) == null || t.call(n, e), (r = (i = this.tab).update) == null || r.call(i, e);
	}
	dispose() {
		var e, t, n, r;
		(e = (t = this.content).dispose) == null || e.call(t), (n = (r = this.tab).dispose) == null || n.call(r);
	}
	createContentComponent(e, t) {
		return this.accessor.options.createComponent({
			id: e,
			name: t
		});
	}
	createTabComponent(e, t) {
		let n = t ?? this.accessor.options.defaultTabComponent;
		if (n) {
			if (this.accessor.options.createTabComponent) return this.accessor.options.createTabComponent({
				id: e,
				name: n
			}) || new xr();
			console.warn(`dockview: tabComponent '${t}' was not found. falling back to the default tab.`);
		}
		return new xr();
	}
}, Cr = class {
	constructor(e) {
		this.accessor = e;
	}
	fromJSON(e, t) {
		let n = e.id, r = e.params, i = e.title, a = e.view, o = a ? a.content.id : e.contentComponent ?? "unknown", s = a ? a.tab?.id : e.tabComponent, c = new Sr(this.accessor, n, o, s), l = new K(n, o, s, this.accessor, new xt(this.accessor), t, c, {
			renderer: e.renderer,
			minimumWidth: e.minimumWidth,
			minimumHeight: e.minimumHeight,
			maximumWidth: e.maximumWidth,
			maximumHeight: e.maximumHeight
		});
		return l.init({
			title: i ?? n,
			params: r ?? {}
		}), e.pinned && l.setPinned(!0), l;
	}
}, wr = class extends h {
	get element() {
		return this._element;
	}
	constructor() {
		super(), this._element = document.createElement("div"), this._element.className = "dv-watermark";
	}
	init(e) {}
}, Tr = new class {
	constructor() {
		this._orderedList = [];
	}
	push(e) {
		this._orderedList = [...this._orderedList.filter((t) => t !== e), e], this.update();
	}
	destroy(e) {
		this._orderedList = this._orderedList.filter((t) => t !== e), this.update();
	}
	update() {
		for (let e = 0; e < this._orderedList.length; e++) this._orderedList[e].setAttribute("aria-level", `${e}`), this._orderedList[e].style.zIndex = `calc(var(--dv-overlay-z-index, 999) + ${e * 2})`;
	}
}();
function Er(e) {
	return e.width > 0 && e.height > 0;
}
var Dr = class e extends h {
	set minimumInViewportWidth(e) {
		this.options.minimumInViewportWidth = e;
	}
	set minimumInViewportHeight(e) {
		this.options.minimumInViewportHeight = e;
	}
	get element() {
		return this._element;
	}
	get isVisible() {
		return this._isVisible;
	}
	get headerHeight() {
		return this.options.header?.offsetHeight ?? 0;
	}
	constructor(e) {
		super(), this.options = e, this._element = document.createElement("div"), this._onDidChange = new C(), this.onDidChange = this._onDidChange.event, this._onDidChangeEnd = new C(), this.onDidChangeEnd = this._onDidChangeEnd.event, this._onDidStartMoving = new C(), this.onDidStartMoving = this._onDidStartMoving.event, this._dragMove = new g(), this._dragCancelled = !1, this.addDisposables(this._onDidChange, this._onDidChangeEnd, this._onDidStartMoving, this._dragMove), this._element.className = "dv-resize-container", this._element.setAttribute("role", "dialog"), this._element.setAttribute("aria-modal", "false"), this._isVisible = !0, this.setupResize("top"), this.setupResize("bottom"), this.setupResize("left"), this.setupResize("right"), this.setupResize("topleft"), this.setupResize("topright"), this.setupResize("bottomleft"), this.setupResize("bottomright"), this.options.header && (k(this._element, "dv-resize-container-with-titlebar", !0), this._element.appendChild(this.options.header)), this._element.appendChild(this.options.content), this.options.container.appendChild(this._element), this.setBounds(V(V(V(V({
			height: this.options.height,
			width: this.options.width
		}, "top" in this.options && { top: this.options.top }), "bottom" in this.options && { bottom: this.options.bottom }), "left" in this.options && { left: this.options.left }), "right" in this.options && { right: this.options.right })), Tr.push(this._element);
	}
	setVisible(e) {
		e !== this.isVisible && (this._isVisible = e, k(this.element, "dv-hidden", !this.isVisible));
	}
	bringToFront() {
		Tr.push(this._element);
	}
	setBounds(e = {}) {
		typeof e.height == "number" && (this._element.style.height = `${e.height}px`), typeof e.width == "number" && (this._element.style.width = `${e.width}px`), "top" in e && typeof e.top == "number" && (this._element.style.top = `${e.top}px`, this._element.style.bottom = "auto", this.verticalAlignment = "top"), "bottom" in e && typeof e.bottom == "number" && (this._element.style.bottom = `${e.bottom}px`, this._element.style.top = "auto", this.verticalAlignment = "bottom"), "left" in e && typeof e.left == "number" && (this._element.style.left = `${e.left}px`, this._element.style.right = "auto", this.horiziontalAlignment = "left"), "right" in e && typeof e.right == "number" && (this._element.style.right = `${e.right}px`, this._element.style.left = "auto", this.horiziontalAlignment = "right");
		let t = this.options.container.getBoundingClientRect(), n = this._element.getBoundingClientRect();
		if (!Er(t) || !Er(n)) {
			this._onDidChange.fire();
			return;
		}
		let r = Math.max(0, this.getMinimumWidth(n.width)), i = Math.max(0, this.getMinimumHeight(n.height));
		if (this.verticalAlignment === "top") {
			let e = M(n.top - t.top, -i, Math.max(0, t.height - n.height + i));
			this._element.style.top = `${e}px`, this._element.style.bottom = "auto";
		}
		if (this.verticalAlignment === "bottom") {
			let e = M(t.bottom - n.bottom, -i, Math.max(0, t.height - n.height + i));
			this._element.style.bottom = `${e}px`, this._element.style.top = "auto";
		}
		if (this.horiziontalAlignment === "left") {
			let e = M(n.left - t.left, -r, Math.max(0, t.width - n.width + r));
			this._element.style.left = `${e}px`, this._element.style.right = "auto";
		}
		if (this.horiziontalAlignment === "right") {
			let e = M(t.right - n.right, -r, Math.max(0, t.width - n.width + r));
			this._element.style.right = `${e}px`, this._element.style.left = "auto";
		}
		this._onDidChange.fire();
	}
	toJSON() {
		let e = this.options.container.getBoundingClientRect(), t = this._element.getBoundingClientRect(), n = {};
		return this.verticalAlignment === "top" ? n.top = Number.parseFloat(this._element.style.top) : this.verticalAlignment === "bottom" ? n.bottom = Number.parseFloat(this._element.style.bottom) : n.top = t.top - e.top, this.horiziontalAlignment === "left" ? n.left = Number.parseFloat(this._element.style.left) : this.horiziontalAlignment === "right" ? n.right = Number.parseFloat(this._element.style.right) : n.left = t.left - e.left, Er(t) ? (n.width = t.width, n.height = t.height) : (n.width = Number.parseFloat(this._element.style.width) || 0, n.height = Number.parseFloat(this._element.style.height) || 0), n;
	}
	cancelPendingDrag() {
		this._dragMove.value && (this._dragCancelled = !0, k(this._element, "dv-resize-container-dragging", !1), this._dragMove.value = m.NONE);
	}
	setupDrag(e, t) {
		let n = (e, t) => {
			var n;
			let r = null, i = !1;
			this._dragCancelled = !1;
			let a = this.options.transformDragPosition ? (n = this.options).getSiblingBoxes?.call(n) ?? [] : [], o = ve();
			if (e && typeof t == "number" && typeof e.setPointerCapture == "function") try {
				e.setPointerCapture(t);
			} catch {}
			let s = () => {
				k(this._element, "dv-resize-container-dragging", !1), this._dragMove.value = m.NONE, this._onDidChangeEnd.fire();
			};
			this._dragMove.value = new h({ dispose: () => {
				if (o.release(), e && typeof t == "number" && typeof e.releasePointerCapture == "function") try {
					e.releasePointerCapture(t);
				} catch {}
			} }, w(globalThis.window, "pointermove", (e) => {
				if (this._dragCancelled) return;
				let t = this.options.container.getBoundingClientRect(), n = e.clientX - t.left, o = e.clientY - t.top;
				k(this._element, "dv-resize-container-dragging", !0);
				let s = this._element.getBoundingClientRect();
				r ??= {
					x: e.clientX - s.left,
					y: e.clientY - s.top
				};
				let c = Math.max(0, this.getMinimumWidth(s.width)), l = Math.max(0, this.getMinimumHeight(s.height)), u = o - r.y, d = n - r.x;
				if (this.options.transformDragPosition) {
					let n = this.options.transformDragPosition({
						proposed: {
							top: u,
							left: d,
							width: s.width,
							height: s.height
						},
						container: {
							width: t.width,
							height: t.height
						},
						others: a,
						modifiers: {
							altKey: e.altKey,
							ctrlKey: e.ctrlKey,
							metaKey: e.metaKey,
							shiftKey: e.shiftKey
						}
					});
					n && (u = n.top, d = n.left);
				}
				let f = Math.max(0, t.height - s.height + l), p = Math.max(0, t.width - s.width + c), m = M(u, -l, f), h = M(t.height - s.height - u, -l, f), g = M(d, -c, p), _ = M(t.width - s.width - d, -c, p), v = {};
				m <= h ? v.top = m : v.bottom = h, g <= _ ? v.left = g : v.right = _, this.setBounds(v), i || (i = !0, this._onDidStartMoving.fire());
			}), w(globalThis.window, "pointerup", s), w(globalThis.window, "pointercancel", s));
		};
		this.addDisposables(w(e, "pointerdown", (t) => {
			t.defaultPrevented ? t.preventDefault() : oe(t) || n(e, t.pointerId);
		}), w(this.options.content, "pointerdown", (e) => {
			e.defaultPrevented || oe(e) || e.shiftKey && n(this.options.content, e.pointerId);
		}), w(this.options.content, "pointerdown", () => {
			Tr.push(this._element);
		}, !0)), t?.inDragMode && n();
	}
	setupResize(t) {
		let n = document.createElement("div");
		n.className = `dv-resize-handle-${t}`, this._element.appendChild(n);
		let r = new g();
		this.addDisposables(r, w(n, "pointerdown", (i) => {
			i.preventDefault();
			let a = null, o = ve(), s = i.pointerId;
			if (typeof n.setPointerCapture == "function") try {
				n.setPointerCapture(s);
			} catch {}
			let c = () => {
				r.dispose(), this._onDidChangeEnd.fire();
			};
			r.value = new h(w(globalThis.window, "pointermove", (n) => {
				let r = this.options.container.getBoundingClientRect(), i = this._element.getBoundingClientRect(), o = n.clientY - r.top, s = n.clientX - r.left;
				a ??= {
					originalY: o,
					originalHeight: i.height,
					originalX: s,
					originalWidth: i.width
				};
				let c, l, u, d, f, p, m = () => {
					let t = a.originalY + a.originalHeight > r.height ? Math.max(0, r.height - e.MINIMUM_HEIGHT) : Math.max(0, a.originalY + a.originalHeight - e.MINIMUM_HEIGHT);
					c = M(o, 0, t), u = a.originalY + a.originalHeight - c, l = r.height - c - u;
				}, h = () => {
					c = a.originalY - a.originalHeight;
					let t = c < 0 && typeof this.options.minimumInViewportHeight == "number" ? -c + this.options.minimumInViewportHeight : e.MINIMUM_HEIGHT, n = r.height - Math.max(0, c);
					u = M(o - c, t, n), l = r.height - c - u;
				}, g = () => {
					let t = a.originalX + a.originalWidth > r.width ? Math.max(0, r.width - e.MINIMUM_WIDTH) : Math.max(0, a.originalX + a.originalWidth - e.MINIMUM_WIDTH);
					d = M(s, 0, t), p = a.originalX + a.originalWidth - d, f = r.width - d - p;
				}, _ = () => {
					d = a.originalX - a.originalWidth;
					let t = d < 0 && typeof this.options.minimumInViewportWidth == "number" ? -d + this.options.minimumInViewportWidth : e.MINIMUM_WIDTH, n = r.width - Math.max(0, d);
					p = M(s - d, t, n), f = r.width - d - p;
				};
				switch (t) {
					case "top":
						m();
						break;
					case "bottom":
						h();
						break;
					case "left":
						g();
						break;
					case "right":
						_();
						break;
					case "topleft":
						m(), g();
						break;
					case "topright":
						m(), _();
						break;
					case "bottomleft":
						h(), g();
						break;
					case "bottomright": h(), _();
				}
				let v = {};
				c <= l ? v.top = c : v.bottom = l, d <= f ? v.left = d : v.right = f, v.height = u, v.width = p, this.setBounds(v);
			}), { dispose: () => {
				if (o.release(), typeof n.releasePointerCapture == "function") try {
					n.releasePointerCapture(s);
				} catch {}
			} }, w(globalThis.window, "pointerup", c), w(globalThis.window, "pointercancel", c));
		}));
	}
	getMinimumWidth(e) {
		return typeof this.options.minimumInViewportWidth == "number" ? e - this.options.minimumInViewportWidth : 0;
	}
	getMinimumHeight(e) {
		return typeof this.options.minimumInViewportHeight == "number" ? e - this.options.minimumInViewportHeight : 0;
	}
	dispose() {
		Tr.destroy(this._element), this._element.remove(), super.dispose();
	}
};
Dr.MINIMUM_HEIGHT = 20, Dr.MINIMUM_WIDTH = 20;
var Or = class extends h {
	get element() {
		return this._element;
	}
	get group() {
		return this._group;
	}
	setGroup(e) {
		this._group = e;
	}
	constructor(e, t) {
		super(), this.accessor = e, this._onDragStart = new C(), this.onDragStart = this._onDragStart.event, this._group = t, this._element = document.createElement("div"), this._element.className = "dv-floating-titlebar", this.addDisposables(this._onDragStart, w(this._element, "pointerdown", () => {
			this.accessor.doSetGroupActive(this._group);
		}), w(this._element, "pointerdown", (e) => {
			e.shiftKey && ae(e);
		}, !0)), this.dragSource = new Cn({
			element: this._element,
			accessor: this.accessor,
			group: () => this._group
		}), this.addDisposables(this.dragSource, this.dragSource.onDragStart((e) => {
			this._onDragStart.fire(e);
		}));
	}
	updateDragAndDropState() {
		this.dragSource.updateDragAndDropState();
	}
};
function q(e) {
	return {
		moduleName: e.name,
		options: e.options,
		services: { [e.serviceKey]: e.create },
		init: e.init ? (t, n) => e.init(t, n[e.serviceKey]) : void 0,
		dependsOn: e.dependsOn
	};
}
var kr = /* @__PURE__ */ new Set([
	"AdvancedOverflow",
	"AutoEdgeGroup",
	"AutoHideEdgeGroup",
	"DndCompass",
	"KeyboardDocking",
	"KeyboardNavigation",
	"LayoutHistory",
	"License",
	"MultiRowTabs",
	"PinnedTabs",
	"SmartGuides"
]), Ar = /* @__PURE__ */ new Set();
function jr(e, t) {
	let n = t === void 0 ? [] : [].concat(t), r = n.map((e) => `\`${e}\``).join(", "), i = n.length > 1 ? "require" : "requires", a = n.length ? `${r} ${i} the "${e}" module` : `The "${e}" module is required`;
	return kr.has(e) ? `dockview: ${a}, which ships in dockview-enterprise.\n\n  npm install dockview-enterprise\n  import 'dockview-enterprise'; // self-registers every enterprise module\n` : `dockview: ${a}, but it is not registered.`;
}
function Mr(e, t) {
	let n = `${e}|${(t === void 0 ? [] : [].concat(t)).join("|")}`;
	Ar.has(n) || (Ar.add(n), console.error(jr(e, t)));
}
function J(e, t, n) {
	if (e !== void 0) return e;
	Mr(t, n);
}
var Nr = class {
	constructor() {
		this._modules = /* @__PURE__ */ new Map(), this._services = {}, this._initDisposables = [];
	}
	get services() {
		return this._services;
	}
	register(e) {
		if (!this._modules.has(e.moduleName)) {
			if (e.dependsOn) for (let t of e.dependsOn) this.register(t);
			this._modules.set(e.moduleName, e);
		}
	}
	initialize(e) {
		for (let t of this._modules.values()) if (t.services) for (let [n, r] of Object.entries(t.services)) this._services[n] = r(e);
	}
	postConstruct(e) {
		for (let t of this._modules.values()) t.init && this._initDisposables.push(t.init(e, this._services));
	}
	has(e) {
		return this._modules.has(e);
	}
	dispose() {
		for (let e of this._initDisposables) e.dispose();
		this._initDisposables.length = 0;
		for (let e of Object.values(this._services)) e !== void 0 && typeof e.dispose == "function" && e.dispose();
	}
}, Pr = [];
function Fr() {
	return [...Pr];
}
var Ir = [
	{
		optionKey: "smartGuides",
		reason: "smartGuides",
		moduleName: "SmartGuides",
		when: (e) => !!e.smartGuides && e.smartGuides.enabled !== !1
	},
	{
		optionKey: "layoutHistory",
		reason: "layoutHistory.enabled: true",
		moduleName: "LayoutHistory",
		when: (e) => e.layoutHistory?.enabled === !0
	},
	{
		optionKey: "pinnedTabs",
		reason: "pinnedTabs.enabled: true",
		moduleName: "PinnedTabs",
		when: (e) => e.pinnedTabs?.enabled === !0
	},
	{
		optionKey: "overflow",
		reason: "overflow.mode: 'wrap'",
		moduleName: "MultiRowTabs",
		when: (e) => e.overflow?.mode === "wrap"
	},
	{
		optionKey: "overflow",
		reason: "overflow.maxRows",
		moduleName: "MultiRowTabs",
		when: (e) => e.overflow?.maxRows != null
	},
	{
		optionKey: "overflow",
		reason: "overflow.search",
		moduleName: "AdvancedOverflow",
		when: (e) => !!e.overflow?.search
	},
	{
		optionKey: "overflow",
		reason: "overflow.mru",
		moduleName: "AdvancedOverflow",
		when: (e) => !!e.overflow?.mru
	},
	{
		optionKey: "autoHideEdgeGroups",
		reason: "autoHideEdgeGroups",
		moduleName: "AutoHideEdgeGroup",
		when: (e) => On(e.autoHideEdgeGroups)
	},
	{
		optionKey: "dockToEdgeGroups",
		reason: "dockToEdgeGroups",
		moduleName: "AutoEdgeGroup",
		when: (e) => On(e.dockToEdgeGroups)
	},
	{
		optionKey: "dndCompass",
		reason: "dndCompass",
		moduleName: "DndCompass",
		when: (e) => !!e.dndCompass
	},
	{
		optionKey: "keyboardNavigation",
		reason: "keyboardNavigation",
		moduleName: "KeyboardNavigation",
		when: (e) => !!e.keyboardNavigation
	}
];
function Lr(e, t) {
	let n = /* @__PURE__ */ new Map();
	for (let r of Ir) {
		if (!r.when(e) || t(r.moduleName)) continue;
		let i = n.get(r.moduleName);
		i ? i.push(r.reason) : n.set(r.moduleName, [r.reason]);
	}
	for (let [e, t] of n) Mr(e, t);
}
var Y = {
	left: 100,
	top: 100,
	width: 300,
	height: 300
}, Rr = class extends h {
	get group() {
		return this._group;
	}
	setTitleBar(e) {
		this._titleBar = e;
	}
	setAnchorGroup(e) {
		var t;
		this._group = e, (t = this._titleBar) == null || t.setGroup(e), this._onDidChangeAnchorGroup.fire(e);
	}
	constructor(e, t, n) {
		super(), this.overlay = t, this.gridview = n, this._onDidChangeAnchorGroup = new C(), this.onDidChangeAnchorGroup = this._onDidChangeAnchorGroup.event, this._group = e, this.addDisposables(this._onDidChangeAnchorGroup, t, { dispose: () => this.gridview.dispose() });
	}
	position(e) {
		this.overlay.setBounds(e);
	}
}, zr = class {
	get floatingGroups() {
		return this._floatingGroups;
	}
	constructor(e) {
		this._floatingGroups = [], this._host = e;
	}
	add(e, t, n) {
		let r = new Rr(e, t, n), i = new h((() => {
			let e = -1, t = -1;
			return E(n.element, (r) => {
				let i = Math.round(r.contentRect.width), a = Math.round(r.contentRect.height);
				(i !== e || a !== t) && (e = i, t = a, n.layout(i, a));
			});
		})()), a = (e) => {
			let n = e.activePanel?.title;
			n ? t.element.setAttribute("aria-label", n) : t.element.removeAttribute("aria-label");
		}, o = new g(), s = (e) => {
			a(e), o.value = new h(e.api.onDidActiveChange((e) => {
				e.isActive && t.bringToFront();
			}), e.api.onDidActivePanelChange(() => a(e)), e.onDidChange((e) => {
				t.setBounds({
					height: typeof e?.height == "number" ? e.height + t.headerHeight : e?.height,
					width: e?.width
				});
			}));
		};
		return s(e), r.addDisposables(o, r.onDidChangeAnchorGroup((e) => s(e)), t.onDidChange(() => {
			n.layout(n.width, n.height);
		}), t.onDidChangeEnd(() => {
			this._host.fireLayoutChange("geometry");
		}), { dispose: () => {
			i.dispose(), Ve(this._floatingGroups, r), e.model.location = { type: "grid" };
		} }), this._floatingGroups.push(r), r;
	}
	findByGroup(e) {
		return this._floatingGroups.find((t) => t.group === e || t.gridview.element.contains(e.element));
	}
	serialize() {
		return this._floatingGroups.map((e) => {
			let t = e.gridview.serialize(), n = e.overlay.toJSON(), r = t.root;
			return r.type === "branch" && r.data.length === 1 && r.data[0].type === "leaf" ? {
				data: r.data[0].data,
				position: n
			} : {
				grid: t,
				position: n
			};
		});
	}
	constrainBounds() {
		for (let e of this._floatingGroups) e.overlay.setBounds();
	}
	updateBounds(e) {
		if ("floatingGroupBounds" in e) for (let t of this._floatingGroups) {
			switch (e.floatingGroupBounds) {
				case "boundedWithinViewport":
					t.overlay.minimumInViewportHeight = void 0, t.overlay.minimumInViewportWidth = void 0;
					break;
				case void 0:
					t.overlay.minimumInViewportHeight = 100, t.overlay.minimumInViewportWidth = 100;
					break;
				default: t.overlay.minimumInViewportHeight = e.floatingGroupBounds?.minimumHeightWithinViewport, t.overlay.minimumInViewportWidth = e.floatingGroupBounds?.minimumWidthWithinViewport;
			}
			t.overlay.setBounds();
		}
	}
	disposeAll() {
		for (let e of [...this._floatingGroups]) e.dispose();
	}
	dispose() {
		this.disposeAll();
	}
}, Br = q({
	name: "FloatingGroup",
	serviceKey: "floatingGroupService",
	create: (e) => new zr(e)
}), Vr = class {
	constructor(e) {
		this._entries = [], this._restorationCleanups = /* @__PURE__ */ new Set(), this._restorationPromise = Promise.resolve(), this._onDidRemove = new C(), this.onDidRemove = this._onDidRemove.event, this._host = e;
	}
	get entries() {
		return this._entries;
	}
	get restorationPromise() {
		return this._restorationPromise;
	}
	add(e) {
		this._entries.push(e);
	}
	remove(e) {
		Ve(this._entries, e) && !this._host.isDisposed && this._onDidRemove.fire(e);
	}
	findByGroup(e) {
		return this._entries.find((t) => t.popoutGroup === e || t.gridview.element.contains(e.element));
	}
	findReferenceGroupId(e) {
		return this._entries.find((t) => t.popoutGroup === e)?.referenceGroup;
	}
	observeGridviewSize(e, t, n) {
		let r = e.window?.ResizeObserver;
		if (!r) return;
		let i = -1, a = -1, o = () => {
			let r = e.window;
			if (this._host.isDisposed || !r || r.closed) return;
			let o = Math.round(t.element.clientWidth), s = Math.round(t.element.clientHeight);
			(o !== i || s !== a) && (i = o, a = s, o > 0 && s > 0 && t.layout(o, s), n.updateAllPositions());
		}, s = new r(() => {
			let t = e.window?.requestAnimationFrame;
			t ? t.call(e.window, o) : o();
		});
		return s.observe(t.element), { dispose: () => s.disconnect() };
	}
	scheduleRestoration(e, t, n) {
		return new Promise((r) => {
			let i = () => {
				this._restorationCleanups.delete(i), clearTimeout(a), n?.(), r();
			}, a = setTimeout(() => {
				this._restorationCleanups.delete(i), this._host.isDisposed ? r() : Promise.resolve(t()).then(() => r(), () => r());
			}, e);
			this._restorationCleanups.add(i);
		});
	}
	finishRestoration(e) {
		this._restorationPromise = Promise.all(e).then(() => void 0);
	}
	cancelPendingRestorations() {
		for (let e of [...this._restorationCleanups]) e();
		this._restorationCleanups.clear();
	}
	serialize() {
		return this._entries.map((e) => {
			let t = e.gridview.serialize(), n = t.root, r = e.popoutGroup.api.location.type === "popout" ? e.popoutGroup.api.location.popoutUrl : void 0, i = {
				gridReferenceGroup: e.referenceGroup,
				position: e.window.dimensions(),
				url: r
			};
			return n.type === "branch" && n.data.length === 1 && n.data[0].type === "leaf" ? V(V({}, i), {}, { data: n.data[0].data }) : V(V({}, i), {}, { grid: t });
		});
	}
	disposeAll() {
		for (let e of [...this._entries]) e.disposable.dispose();
	}
	dispose() {
		this.cancelPendingRestorations(), this.disposeAll(), this._onDidRemove.dispose();
	}
}, Hr = q({
	name: "PopoutWindow",
	serviceKey: "popoutWindowService",
	create: (e) => new Vr(e)
}), Ur = class {
	constructor(e) {
		this._watermark = null, this._host = e;
	}
	update() {
		if (this._host.hasVisibleGridGroup()) {
			this._unmount();
			return;
		}
		if (this._watermark) return;
		this._watermark = this._host.createWatermarkComponent(), this._watermark.init({ containerApi: this._host.api });
		let e = document.createElement("div");
		e.className = "dv-watermark-container", ge(e, "watermark-component"), e.appendChild(this._watermark.element), this._host.mountElement.appendChild(e);
	}
	refresh() {
		this._unmount(), this.update();
	}
	_unmount() {
		var e, t;
		this._watermark &&= (this._watermark.element.parentElement.remove(), (e = (t = this._watermark).dispose) == null || e.call(t), null);
	}
	dispose() {
		this._unmount();
	}
}, Wr = q({
	name: "Watermark",
	serviceKey: "watermarkService",
	create: (e) => new Ur(e),
	init: (e, t) => (t.update(), new h(_.any(e.onDidAdd, e.onDidRemove)(() => {
		t.update();
	}), e.onDidViewVisibilityChangeMicroTaskQueue(() => {
		t.update();
	})))
}), Gr = class {
	constructor() {
		this._edgeGroups = /* @__PURE__ */ new Map(), this._edgeGroupDisposables = /* @__PURE__ */ new Map(), this._autoHide = /* @__PURE__ */ new WeakMap(), this._autoReveal = /* @__PURE__ */ new WeakMap();
	}
	add(e, t, n) {
		this._edgeGroups.set(e, t), this._edgeGroupDisposables.set(e, n);
	}
	remove(e) {
		var t;
		(t = this._edgeGroupDisposables.get(e)) == null || t.dispose(), this._edgeGroupDisposables.delete(e), this._edgeGroups.delete(e);
	}
	get(e) {
		return this._edgeGroups.get(e);
	}
	has(e) {
		return this._edgeGroups.has(e);
	}
	hasAny() {
		return this._edgeGroups.size > 0;
	}
	entries() {
		return this._edgeGroups.entries();
	}
	includes(e) {
		for (let t of this._edgeGroups.values()) if (t === e) return !0;
		return !1;
	}
	findPositionOf(e) {
		for (let [t, n] of this._edgeGroups) if (n === e) return t;
	}
	setAutoHide(e, t) {
		t === void 0 ? this._autoHide.delete(e) : this._autoHide.set(e, t);
	}
	isAutoHide(e) {
		return this._autoHide.get(e);
	}
	setAutoReveal(e, t) {
		this._autoReveal.set(e, t);
	}
	isAutoReveal(e) {
		return this._autoReveal.get(e) ?? !1;
	}
	disposeAll() {
		for (let e of this._edgeGroupDisposables.values()) e.dispose();
		this._edgeGroupDisposables.clear(), this._edgeGroups.clear();
	}
	dispose() {
		this.disposeAll();
	}
}, Kr = q({
	name: "EdgeGroup",
	serviceKey: "edgeGroupService",
	create: () => new Gr()
}), qr = [
	"left",
	"right",
	"top",
	"bottom"
], Jr = 10, Yr = 32, Xr = {
	activationSize: {
		type: "pixels",
		value: Jr
	},
	size: {
		type: "pixels",
		value: 20
	}
}, Zr = {
	activationSize: {
		type: "pixels",
		value: Yr
	},
	size: {
		type: "pixels",
		value: 20
	}
};
function Qr(e) {
	return typeof e.dndEdges == "object" && e.dndEdges !== null;
}
function $r(e, t) {
	return !Qr(e) && t && On(e.dockToEdgeGroups);
}
function ei(e, t) {
	return Qr(e) ? e.dndEdges : $r(e, t) ? Zr : Xr;
}
function ti(e, t) {
	if (!$r(e, t)) return;
	let n = (t) => Dn(e.dockToEdgeGroups, t) ? Yr : Jr;
	return {
		left: n("left"),
		right: n("right"),
		top: n("top"),
		bottom: n("bottom")
	};
}
function ni(e) {
	return { resolve: ({ x: t, y: n, width: r, height: i, zones: a }) => {
		let o = Rt(a, t, n, r, i, e);
		return o ? {
			position: o,
			edge: !1
		} : null;
	} };
}
var ri = ".dv-tabs-and-actions-container";
function ii(e, t) {
	var n;
	let r = e.type.startsWith("drag") ? e.target : (n = me(t)).elementFromPoint?.call(n, e.clientX, e.clientY);
	return r instanceof Element && r.closest(ri) !== null;
}
var ai = class {
	constructor(e) {
		this._widenedEdges = /* @__PURE__ */ new Set(), this._host = e;
		let t = (t, n) => {
			if (this._widenedEdges.has(n) && ii(t, e.element)) return !1;
			let r = f();
			return r ? r.viewId === e.id ? n !== "center" || e.isGridEmpty() : !1 : n === "center" && !e.isGridEmpty() ? !1 : e.dispatchUnhandledDragOver(t, n);
		}, n = ei(e.options, !1), r = () => e.options.dropPositionResolver ?? this._edgeBandResolver;
		this._html5Target = H.createDropTarget(e.element, {
			className: "dv-drop-target-edge",
			canDisplayOverlay: t,
			acceptedTargetZones: [
				"top",
				"bottom",
				"left",
				"right",
				"center"
			],
			overlayModel: n,
			getOverrideTarget: () => e.rootDropTargetOverrideTarget(),
			getPositionResolver: r
		}), this._pointerTarget = U.createDropTarget(e.element, {
			className: "dv-drop-target-edge",
			canDisplayOverlay: t,
			acceptedTargetZones: [
				"top",
				"bottom",
				"left",
				"right",
				"center"
			],
			overlayModel: n,
			getOverrideTarget: () => e.rootDropTargetOverrideTarget(),
			getPositionResolver: r
		}), this.onWillShowOverlay = _.any(this._html5Target.onWillShowOverlay, this._pointerTarget.onWillShowOverlay), this.onDrop = _.any(this._html5Target.onDrop, this._pointerTarget.onDrop), this.setOptions(e.options);
	}
	setOptions(e) {
		if ("dndEdges" in e) {
			let t = typeof e.dndEdges == "boolean" && e.dndEdges === !1;
			this._html5Target.disabled = t, this._pointerTarget.disabled = t;
		}
		if ("dndEdges" in e || "dockToEdgeGroups" in e) {
			let t = {
				dndEdges: "dndEdges" in e ? e.dndEdges : this._host.options.dndEdges,
				dockToEdgeGroups: "dockToEdgeGroups" in e ? e.dockToEdgeGroups : this._host.options.dockToEdgeGroups
			}, n = ei(t, this._host.hasEdgeDragReveal);
			this._html5Target.setOverlayModel(n), this._pointerTarget.setOverlayModel(n);
			let r = ti(t, this._host.hasEdgeDragReveal);
			this._edgeBandResolver = r ? ni(r) : void 0, this._widenedEdges = new Set(qr.filter((e) => r?.[e] === Yr));
		}
	}
	dispose() {
		this._html5Target.dispose(), this._pointerTarget.dispose();
	}
}, oi = q({
	name: "RootDropTarget",
	serviceKey: "rootDropTargetService",
	create: (e) => new ai(e),
	init: (e, t) => (t.setOptions(e.options), m.NONE)
}), si = {
	left: "createLeftHeaderActionComponent",
	right: "createRightHeaderActionComponent",
	prefix: "createPrefixHeaderActionComponent"
}, ci = class {
	constructor(e) {
		this._perGroup = /* @__PURE__ */ new Map(), this._host = e;
	}
	refresh(e) {
		if (!e?.model) return;
		let t = this._ensureState(e);
		this._refreshSlot("left", e, t.left), this._refreshSlot("right", e, t.right), this._refreshSlot("prefix", e, t.prefix);
	}
	refreshAll() {
		for (let e of this._host.groups) this.refresh(e);
	}
	disposeGroup(e) {
		let t = this._perGroup.get(e);
		t && (t.left.dispose(), t.right.dispose(), t.prefix.dispose(), this._perGroup.delete(e));
	}
	dispose() {
		for (let e of [...this._perGroup.keys()]) this.disposeGroup(e);
	}
	_ensureState(e) {
		let t = this._perGroup.get(e);
		return t || (t = {
			left: new g(),
			right: new g(),
			prefix: new g()
		}, this._perGroup.set(e, t)), t;
	}
	_refreshSlot(e, t, n) {
		let r = this._host.options[si[e]];
		if (r) {
			let i = r(t);
			n.value = i, i.init({
				containerApi: this._host.api,
				api: t.api,
				group: t
			}), t.model.attachHeaderAction(e, i.element);
		} else n.dispose(), t.model.attachHeaderAction(e, void 0);
	}
}, li = q({
	name: "HeaderActions",
	serviceKey: "headerActionsService",
	create: (e) => new ci(e),
	init: (e, t) => new h(e.onDidRemoveGroup((e) => {
		t.disposeGroup(e);
	}))
}), ui = (e) => e === "load" || e === "clear";
function di(e, t) {
	let n = e.createElement("div");
	return n.className = t === "assertive" ? "dv-live-region-assertive" : "dv-live-region", n.setAttribute("role", t === "assertive" ? "alert" : "status"), n.setAttribute("aria-live", t), n.setAttribute("aria-atomic", "true"), Object.assign(n.style, {
		position: "absolute",
		width: "1px",
		height: "1px",
		margin: "-1px",
		padding: "0",
		overflow: "hidden",
		clip: "rect(0 0 0 0)",
		clipPath: "inset(50%)",
		whiteSpace: "nowrap",
		border: "0"
	}), n;
}
var fi = class extends h {
	constructor(e) {
		super(), this._regions = /* @__PURE__ */ new Map(), this._suppressDepth = 0, this._locationSubs = /* @__PURE__ */ new Map(), this._host = e;
		let t = e.element.ownerDocument;
		this._mainWindow = t.defaultView ?? window;
		let n = {
			polite: di(t, "polite"),
			assertive: di(t, "assertive")
		};
		e.element.appendChild(n.polite), e.element.appendChild(n.assertive), this._regions.set(this._mainWindow, n), this._syncPopoutRegions(), this.addDisposables({ dispose: () => this._disposeRegions() }, e.onDidChangePopouts(() => this._syncPopoutRegions()), e.onDidAddPanel((e) => this._announce(e, "open")), e.onDidRemovePanel((e) => this._announce(e, "close")), e.onWillMutateLayout((e) => {
			ui(e.kind) && this._suppressDepth++;
		}), e.onDidMutateLayout((e) => {
			ui(e.kind) && (this._suppressDepth = Math.max(0, this._suppressDepth - 1));
		}), e.onDidMaximizedGroupChange((e) => {
			let t = e.group.activePanel;
			t && this._announce(t, e.isMaximized ? "maximize" : "restore");
		}), e.onDidAddGroup((e) => this._trackLocation(e)), e.onDidRemoveGroup((e) => {
			var t;
			(t = this._locationSubs.get(e.id)) == null || t.dispose(), this._locationSubs.delete(e.id);
		}), { dispose: () => {
			this._locationSubs.forEach((e) => e.dispose()), this._locationSubs.clear();
		} });
	}
	_syncPopoutRegions() {
		let e = this._host.element.ownerDocument, t = /* @__PURE__ */ new Set([this._mainWindow]);
		for (let n of this._host.getPopoutWindows()) {
			if (n.document === e || (t.add(n), this._regions.has(n))) continue;
			let r = n.document, i = r.body ?? r.documentElement, a = {
				polite: di(r, "polite"),
				assertive: di(r, "assertive")
			};
			i.appendChild(a.polite), i.appendChild(a.assertive), this._regions.set(n, a);
		}
		for (let [e, n] of this._regions) t.has(e) || (n.polite.remove(), n.assertive.remove(), this._regions.delete(e));
	}
	_disposeRegions() {
		for (let e of this._regions.values()) e.polite.remove(), e.assertive.remove();
		this._regions.clear();
	}
	_focusedRegions() {
		for (let [e, t] of this._regions) if (e !== this._mainWindow) try {
			if (e.document.hasFocus()) return t;
		} catch {}
		return this._regions.get(this._mainWindow);
	}
	_trackLocation(e) {
		let t = e.api.location.type, n = e.api.onDidLocationChange((n) => {
			let r = n.location.type;
			if (r === t) return;
			t = r;
			let i = e.activePanel;
			if (!i) return;
			let a;
			switch (r) {
				case "floating":
					a = "float";
					break;
				case "popout":
					a = "popout";
					break;
				default: a = "dock";
			}
			this._announce(i, a);
		});
		this._locationSubs.set(e.id, n);
	}
	announce(e, t = "polite") {
		if (this._host.options.announcements === !1 || this._suppressDepth > 0 || !e) return;
		let n = this._host.options.announcer;
		if (n) {
			n({
				message: e,
				politeness: t
			});
			return;
		}
		let r = this._focusedRegions(), i = t === "assertive" ? r.assertive : r.polite;
		i.textContent = "", i.textContent = e;
	}
	_announce(e, t) {
		var n;
		let r = (n = this._host.options).getAnnouncement?.call(n, {
			kind: t,
			panel: e
		});
		r !== null && r !== "" && this.announce(r ?? this._defaultMessage(e, t));
	}
	_defaultMessage(e, t) {
		let n = _t(this._host.options.messages), r = e.title ?? e.id;
		switch (t) {
			case "open": return n.panelOpened(r);
			case "close": return n.panelClosed(r);
			case "maximize": return n.groupMaximized(r);
			case "restore": return n.groupRestored(r);
			case "float": return n.groupFloated(r);
			case "dock": return n.groupDocked(r);
			case "popout": return n.groupPoppedOut(r);
		}
	}
}, pi = q({
	name: "LiveRegion",
	serviceKey: "liveRegionService",
	create: (e) => new fi(e)
}), mi = 30, hi = -10, gi = class {
	constructor(e) {
		this.host = e;
	}
	dispatchWillDragPanel(e) {
		this.host.fireWillDragPanel(e);
	}
	dispatchWillDragGroup(e) {
		this.host.fireWillDragGroup(e);
	}
	dispatchWillDrop(e) {
		this.host.fireWillDrop(e);
	}
	dispatchWillShowOverlay(e) {
		this.host.fireWillShowOverlay(e);
	}
	buildGroupDragGhost(e) {
		let t = this.host.options.createGroupDragGhostComponent;
		if (!t) return;
		let n = t(e);
		return n.init({
			group: e,
			api: this.host.api
		}), {
			element: n.element,
			offsetX: mi,
			offsetY: hi,
			dispose: n.dispose ? () => n.dispose?.call(n) : void 0
		};
	}
	resolveOverlayModel(e, t) {
		var n;
		return (n = this.host.options).dropOverlayModel?.call(n, {
			location: e,
			group: t
		});
	}
	showPreviewOverlay(e, t) {
		let n = e.model.contentDropTarget;
		return n.showOverlay(t), m.from(() => n.clearOverlay());
	}
	dispose() {}
}, _i = q({
	name: "AdvancedDnD",
	serviceKey: "advancedDnDService",
	create: (e) => new gi(e)
}), vi = class {
	constructor(e) {
		this._host = e;
	}
	attachToGroup(e) {
		return new h(e.model.onDidCreateTabGroup((e) => {
			this._host.fireDidCreateTabGroup(e);
		}), e.model.onDidDestroyTabGroup((e) => {
			this._host.fireDidDestroyTabGroup(e);
		}), e.model.onDidAddPanelToTabGroup((e) => {
			this._host.fireDidAddPanelToTabGroup(e);
		}), e.model.onDidRemovePanelFromTabGroup((e) => {
			this._host.fireDidRemovePanelFromTabGroup(e);
		}), e.model.onDidTabGroupChange((e) => {
			this._host.fireDidTabGroupChange(e);
		}), e.model.onDidTabGroupCollapsedChange((e) => {
			this._host.fireDidTabGroupCollapsedChange(e);
		}));
	}
	dispose() {}
}, yi = q({
	name: "TabGroupChips",
	serviceKey: "tabGroupChipsService",
	create: (e) => new vi(e),
	init: (e, t) => {
		let n = /* @__PURE__ */ new Map();
		return new h(e.onDidAddGroup((e) => {
			n.set(e, t.attachToGroup(e));
		}), e.onDidRemoveGroup((e) => {
			var t;
			(t = n.get(e)) == null || t.dispose(), n.delete(e);
		}), { dispose: () => {
			for (let e of n.values()) e.dispose();
			n.clear();
		} });
	}
});
function bi(e, t) {
	var n, r;
	if ((n = t.api) != null && (r = n.isPeeking) != null && r.call(n)) return "calc(var(--dv-overlay-z-index, 999) + 100)";
	if (!(e instanceof HTMLElement)) return;
	let i = De(e);
	return i?.style.zIndex ? `calc(${i.style.zIndex} * 2)` : void 0;
}
var xi = 0, Si = () => `dv-ctx-menu-item-${xi++}`;
function Ci(e) {
	return typeof e == "object";
}
function X(e, t, n, r) {
	let i = document.createElement("div");
	return i.className = "dv-context-menu-item", i.setAttribute("role", "menuitem"), r && (i.classList.add("dv-context-menu-item--disabled"), i.setAttribute("aria-disabled", "true")), i.textContent = e, r || i.addEventListener("click", () => {
		n(), t();
	}), i;
}
function wi() {
	let e = document.createElement("div");
	return e.className = "dv-context-menu-separator", e.setAttribute("role", "separator"), e;
}
function Ti() {
	if (globalThis.window === void 0 || !globalThis.matchMedia) return !1;
	let e = globalThis.matchMedia("(pointer: coarse)").matches, t = globalThis.matchMedia("(pointer: fine)").matches;
	return e && !t;
}
function Ei(e) {
	let t = document.createElement("div");
	t.className = "dv-context-menu-rename";
	let n = document.createElement("input");
	return n.className = "dv-context-menu-rename-input", n.type = "text", n.placeholder = "Name This Group", n.value = e.label, n.addEventListener("input", () => {
		e.setLabel(n.value);
	}), n.addEventListener("keydown", (e) => {
		e.key !== "Escape" && e.key !== "Enter" && e.stopPropagation();
	}), n.addEventListener("click", (e) => {
		e.stopPropagation();
	}), t.appendChild(n), Ti() || requestAnimationFrame(() => {
		n.focus(), n.select();
	}), t;
}
function Di(e, t) {
	let n = document.createElement("div");
	if (n.className = "dv-context-menu-color-picker", !t.enabled) return n;
	for (let r of t.entries()) {
		let t = document.createElement("div");
		t.className = "dv-context-menu-color-swatch", t.style.setProperty("--dv-tab-group-color", r.value), r.label && (t.title = r.label), e.color === r.id && t.classList.add("dv-context-menu-color-swatch--selected"), t.addEventListener("click", () => {
			e.setColor(r.id);
		}), n.appendChild(t);
	}
	return n;
}
var Oi = class {
	constructor(e) {
		this.accessor = e;
	}
	buildMaximizeItem(e, t) {
		let n = e.api.isMaximized();
		return X(n ? "Restore" : "Maximize", t, n ? () => e.api.exitMaximized() : () => e.api.maximize(), !n && e.api.location.type !== "grid");
	}
	buildCollapseItem(e, t) {
		return X(e.collapsed ? "Expand" : "Collapse", t, () => e.toggle());
	}
	_shouldInjectPin() {
		return this._isPinningActive() && this.accessor.options.pinnedTabs?.contextMenuItem !== !1;
	}
	_isPinningActive() {
		return !!this.accessor.pinnedTabsService && !!this.accessor.options.pinnedTabs?.enabled;
	}
	_resolveTabItems(e, t, n) {
		var r;
		let i = (r = this.accessor.options).getTabContextMenuItems?.call(r, {
			panel: e,
			group: t,
			api: this.accessor.api,
			event: n
		}) ?? [];
		return this._shouldInjectPin() ? ["pin", ...i] : i;
	}
	appendComponentItem(e, t, n, r, i, a) {
		var o;
		let s = (o = this.accessor.options).createContextMenuItemComponent?.call(o, {
			id: Si(),
			component: t.component
		});
		s && (a.addDisposables(s), s.init(V(V({}, n), {}, {
			group: r,
			api: this.accessor.api,
			close: i,
			componentProps: t.componentProps
		})), e.appendChild(s.element));
	}
	buildBuiltInTabItem(e, t, n, r) {
		switch (e) {
			case "separator": return wi();
			case "close": return X("Close", r, () => t.api.close());
			case "closeOthers": return X("Close Others", r, () => {
				n.panels.filter((e) => e !== t).forEach((e) => e.api.close());
			});
			case "closeAll": return X("Close All", r, () => {
				[...n.panels].forEach((e) => e.api.close());
			});
			case "closeLeft": {
				let e = n.panels.indexOf(t);
				return X("Close to the Left", r, () => {
					n.panels.filter((t, n) => n < e).forEach((e) => e.api.close());
				}, e <= 0);
			}
			case "closeRight": {
				let e = n.panels.indexOf(t);
				return X("Close to the Right", r, () => {
					n.panels.filter((t, n) => n > e).forEach((e) => e.api.close());
				}, e === -1 || e >= n.panels.length - 1);
			}
			case "maximize": return this.buildMaximizeItem(t, r);
			case "float": return X("Float", r, () => this.accessor.api.addFloatingGroup(t), t.api.location.type === "floating");
			case "popout": return X("Open in New Window", r, () => {
				this.accessor.api.addPopoutGroup(t);
			}, t.api.location.type === "popout");
			case "pin": return this._isPinningActive() ? X(t.api.isPinned ? "Unpin tab" : "Pin tab", r, () => t.api.setPinned(!t.api.isPinned)) : void 0;
			default: return;
		}
	}
	appendConfigItem(e, t, n, r, i, a) {
		t.element ? e.appendChild(t.element) : t.component ? this.appendComponentItem(e, t, n, r, i, a) : t.label && e.appendChild(X(t.label, i, () => t.action?.call(t), t.disabled));
	}
	show(e, t, n) {
		let r = this._resolveTabItems(e, t, n);
		if (r.length === 0) return;
		n.preventDefault();
		let i = this.accessor.getPopupServiceForGroup(t), a = () => i.close(), o = new h(), s = document.createElement("div");
		s.className = "dv-context-menu", s.setAttribute("role", "menu");
		try {
			for (let n of r) {
				if (Ci(n)) {
					this.appendConfigItem(s, n, { panel: e }, t, a, o);
					continue;
				}
				let r = this.buildBuiltInTabItem(n, e, t, a);
				r && s.appendChild(r);
			}
		} catch (e) {
			throw o.dispose(), e;
		}
		i.openPopover(s, {
			x: n.clientX,
			y: n.clientY,
			zIndex: bi(n.target, t)
		}, { onClose: () => o.dispose() });
	}
	showForChip(e, t, n) {
		if (!this.accessor.options.getTabGroupChipContextMenuItems) return;
		let r = this.accessor.options.getTabGroupChipContextMenuItems({
			tabGroup: e,
			group: t,
			api: this.accessor.api,
			event: n
		});
		if (r.length === 0) return;
		n.preventDefault();
		let i = this.accessor.getPopupServiceForGroup(t), a = () => i.close(), o = new h(), s = document.createElement("div");
		s.className = "dv-context-menu", s.setAttribute("role", "menu");
		try {
			for (let n of r) n === "separator" ? s.appendChild(wi()) : n === "rename" ? s.appendChild(Ei(e)) : n === "colorPicker" ? s.appendChild(Di(e, this.accessor.tabGroupColorPalette)) : n === "collapse" ? s.appendChild(this.buildCollapseItem(e, a)) : n === "close" ? s.appendChild(X("Close All", a, () => {
				t.panels.filter((t) => e.containsPanel(t.id)).forEach((e) => e.api.close());
			})) : Ci(n) && this.appendConfigItem(s, n, { tabGroup: e }, t, a, o);
		} catch (e) {
			throw o.dispose(), e;
		}
		i.openPopover(s, {
			x: n.clientX,
			y: n.clientY,
			zIndex: bi(n.target, t)
		}, { onClose: () => o.dispose() });
	}
}, ki = [
	Br,
	Hr,
	Wr,
	Kr,
	oi,
	li,
	pi,
	_i,
	yi,
	q({
		name: "ContextMenu",
		serviceKey: "contextMenuService",
		create: (e) => new Oi(e)
	})
], Ai = class {
	constructor() {
		this.cache = /* @__PURE__ */ new WeakMap(), this.currentFrameId = 0, this.rafId = null;
	}
	getPosition(e) {
		let t = this.cache.get(e);
		if (t?.frameId === this.currentFrameId) return t.rect;
		this.scheduleFrameUpdate();
		let n = de(e);
		return this.cache.set(e, {
			rect: n,
			frameId: this.currentFrameId
		}), n;
	}
	invalidate() {
		this.currentFrameId++;
	}
	scheduleFrameUpdate() {
		this.rafId ||= requestAnimationFrame(() => {
			this.currentFrameId++, this.rafId = null;
		});
	}
}, ji = -1;
function Mi(e) {
	let t = e.group.api;
	return t.location.type === "edge" && t.isCollapsed();
}
function Ni() {
	let e = document.createElement("div");
	return e.tabIndex = -1, e;
}
function Pi(e, t, n) {
	let r = `${n}px`;
	e[t] !== r && (e[t] = r);
}
var Fi = /* @__PURE__ */ new WeakMap(), Ii = class extends h {
	constructor(e, t) {
		super(), this.element = e, this.accessor = t, this.map = {}, this._disposed = !1, this._generation = 0, this.positionCache = new Ai(), this.addDisposables(m.from(() => {
			for (let e of Object.values(this.map)) Fi.get(e.panel) === this && Fi.delete(e.panel), e.disposable.dispose(), e.destroy.dispose(), this.cancelPendingUpdate(e);
			this._disposed = !0;
		}));
	}
	updateAllPositions() {
		if (!this._disposed) {
			this.positionCache.invalidate();
			for (let e of Object.values(this.map)) e.panel.api.isVisible && e.resize && e.resize();
		}
	}
	repositionPanelOverlay(e, t = !1, n) {
		var r;
		if (this._disposed) return;
		let i = this.map[e];
		i && (i.forceVisible = t, i.clip = n, this.positionCache.invalidate(), (r = i.resize) == null || r.call(i));
	}
	cancelPendingUpdate(e) {
		e.pendingUpdate !== void 0 && (cancelAnimationFrame(e.pendingUpdate), e.pendingUpdate = void 0);
	}
	detatch(e) {
		if (this.map[e.api.id]) {
			let t = this.map[e.api.id];
			return t.disposable.dispose(), t.destroy.dispose(), this.cancelPendingUpdate(t), delete this.map[e.api.id], Fi.get(t.panel) === this && Fi.delete(t.panel), !0;
		}
		return !1;
	}
	attach(e) {
		var t;
		let { panel: n, referenceContainer: r } = e, i = Fi.get(n);
		if (i && i !== this && i.detatch(n), this._disposed ? Fi.delete(n) : Fi.set(n, this), !this.map[n.api.id]) {
			let e = Ni();
			e.className = "dv-render-overlay", e.style.visibility = "hidden", this.map[n.api.id] = {
				panel: n,
				disposable: m.NONE,
				destroy: m.NONE,
				element: e,
				retainPreviousGeometry: !1,
				positioned: !1,
				generation: ++this._generation
			};
		}
		let a = this.map[n.api.id];
		if (a.referenceContainer !== r) {
			a.generation = ++this._generation, this.cancelPendingUpdate(a), a.referenceContainer = r;
			let e = Mi(n);
			a.retainPreviousGeometry = a.positioned && !e, e && !a.forceVisible && (a.element.style.visibility = "hidden", a.element.style.pointerEvents = "none");
		}
		let o = a.generation, s = a.element, c = n.view.content.element, l = (e) => {
			if (!e || e.width <= 0 || e.height <= 0) return;
			let t = this.map[n.api.id];
			!t || t.forceVisible || t.positioned && n.api.isVisible || (Pi(s.style, "width", e.width), Pi(s.style, "height", e.height));
		};
		l(r.dimensions), c.parentElement !== s && s.appendChild(c), s.parentElement !== this.element && this.element.appendChild(s);
		let u = () => {
			let e = n.api.id, t = this.map[e];
			if (t?.generation !== o || t.pendingUpdate !== void 0) return;
			t.pendingUpdate = ji;
			let i = requestAnimationFrame(() => {
				let t = this.map[e];
				if (t && (t.pendingUpdate = void 0), this.isDisposed || t?.generation !== o) return;
				let i = t.forceVisible ?? !1, a = t.clip, c = Mi(n), l = !i && (!n.api.isVisible || c), u = this.positionCache.getPosition(r.element), d = this.positionCache.getPosition(this.element), f = u.left - d.left, p = u.top - d.top, m = u.width, h = u.height;
				if (m === 0 || h === 0) {
					if (c && !i) {
						t.retainPreviousGeometry = !1, s.style.visibility = "hidden", s.style.pointerEvents = "none", s.style.clipPath = "", s.style.zIndex = "";
						return;
					}
					if (t.retainPreviousGeometry) {
						l && (s.style.visibility = "hidden", s.style.pointerEvents = "none");
						return;
					}
				}
				if (t.retainPreviousGeometry = !1, t.positioned = !0, Pi(s.style, "left", f), Pi(s.style, "top", p), Pi(s.style, "width", m), Pi(s.style, "height", h), l ? (s.style.visibility = "hidden", s.style.pointerEvents = "none") : (s.style.visibility = "", s.style.pointerEvents = ""), i ? s.style.zIndex = "1000" : n.api.location.type !== "floating" && (s.style.zIndex = ""), a) {
					let e = this.element.ownerDocument.defaultView, t = e?.scrollX ?? 0, n = e?.scrollY ?? 0, r = a.top + n, i = a.left + t, o = Math.max(0, r - u.top), c = Math.max(0, i - u.left), l = Math.max(0, u.left + m - (a.right + t)), d = Math.max(0, u.top + h - (a.bottom + n));
					s.style.clipPath = `inset(${o}px ${l}px ${d}px ${c}px)`;
				} else s.style.clipPath = "";
				k(s, "dv-render-overlay-float", n.group.api.location.type === "floating");
			});
			t.pendingUpdate === ji && (t.pendingUpdate = i);
		}, d = () => {
			let e = !this.map[n.api.id]?.forceVisible && Mi(n);
			n.api.isVisible && !e ? (this.positionCache.invalidate(), u(), this.map[n.api.id]?.retainPreviousGeometry && (s.style.visibility = ""), s.style.pointerEvents = "") : (s.style.visibility = "hidden", s.style.pointerEvents = "none");
		}, f = new g(), p = () => {
			n.api.location.type === "floating" ? queueMicrotask(() => {
				if (_.isDisposed) return;
				let e = this.accessor.getFloatingWindowForGroup(n.api.group);
				if (!e) return;
				let t = e.overlay.element, r = () => {
					let e = Number(t.getAttribute("aria-level"));
					s.style.zIndex = `calc(var(--dv-overlay-z-index, 999) + ${e * 2 + 1})`;
				}, i = new MutationObserver(() => {
					r();
				});
				f.value = m.from(() => i.disconnect()), i.observe(t, {
					attributeFilter: ["aria-level"],
					attributes: !0
				}), r();
			}) : s.style.zIndex = "";
		}, _ = new h(f, new St(s, {
			onDragEnd: (e) => {
				r.dropTarget.dnd.onDragEnd(e);
			},
			onDragEnter: (e) => {
				r.dropTarget.dnd.onDragEnter(e);
			},
			onDragLeave: (e) => {
				r.dropTarget.dnd.onDragLeave(e);
			},
			onDrop: (e) => {
				r.dropTarget.dnd.onDrop(e);
			},
			onDragOver: (e) => {
				r.dropTarget.dnd.onDragOver(e);
			}
		}), n.api.onDidVisibilityChange(() => {
			d();
		}), n.api.onDidDimensionsChange(() => {
			n.api.isVisible && u();
		}), (t = n.group.api).onDidCollapsedChange?.call(t, () => {
			this.positionCache.invalidate(), u();
		}) ?? m.NONE, r.onDidDimensionsChange((e) => {
			l(e);
		}), n.api.onDidLocationChange(() => {
			p();
		}));
		return this.map[n.api.id].destroy = m.from(() => {
			c.parentElement === s && c.remove(), s.remove();
		}), p(), queueMicrotask(() => {
			this.isDisposed || d();
		}), this.map[n.api.id].disposable.dispose(), this.map[n.api.id].disposable = _, this.map[n.api.id].resize = u, s;
	}
}, Li = class extends h {
	constructor(e) {
		super(), this.accessor = e, this.init();
	}
	init() {
		let e = /* @__PURE__ */ new Set(), t = /* @__PURE__ */ new Set();
		this.addDisposables(this.accessor.onDidAddPanel((t) => {
			if (e.has(t.api.id)) throw Error(`dockview: Invalid event sequence. [onDidAddPanel] called for panel ${t.api.id} but panel already exists`);
			e.add(t.api.id);
		}), this.accessor.onDidRemovePanel((t) => {
			if (e.has(t.api.id)) e.delete(t.api.id);
			else throw Error(`dockview: Invalid event sequence. [onDidRemovePanel] called for panel ${t.api.id} but panel does not exists`);
		}), this.accessor.onDidAddGroup((e) => {
			if (t.has(e.api.id)) throw Error(`dockview: Invalid event sequence. [onDidAddGroup] called for group ${e.api.id} but group already exists`);
			t.add(e.api.id);
		}), this.accessor.onDidRemoveGroup((e) => {
			if (t.has(e.api.id)) t.delete(e.api.id);
			else throw Error(`dockview: Invalid event sequence. [onDidRemoveGroup] called for group ${e.api.id} but group does not exists`);
		}));
	}
};
function Ri(e) {
	if (!e.matchMedia) return !1;
	let t = e.matchMedia("(pointer: coarse)").matches, n = e.matchMedia("(pointer: fine)").matches;
	return t && !n;
}
function zi(e) {
	let t = e.window ?? window, n = e.capture ?? !1, r = e.escape ?? !0, i = e.keys ?? [], a = e.outsidePointerDown ?? !0, o = e.pointerDownGraceMs ?? 0, s = e.now ?? Date.now, c = s(), l = new h(), u = (t) => e.isInside ? e.isInside(t) : se(t, e.elements?.call(e) ?? []);
	if ((r || i.length > 0) && l.addDisposables(w(t, "keydown", (t) => {
		(r && t.key === "Escape" || i.includes(t.key)) && e.onDismiss();
	}, n)), (a || e.onInsidePointerDown) && l.addDisposables(w(t, "pointerdown", (t) => {
		if (u(t)) {
			var n;
			(n = e.onInsidePointerDown) == null || n.call(e, t);
		} else !a || s() - c < o || e.onDismiss();
	}, n)), e.resize && l.addDisposables(w(t, "resize", () => {
		Ri(t) || e.onDismiss();
	})), e.focusOut) {
		let r = () => e.anchor?.call(e) ?? e.elements?.call(e)[0], i = /* @__PURE__ */ new WeakSet(), a = (t) => {
			if (i.has(t)) return;
			i.add(t);
			let n = t.target;
			n instanceof Element && ((e.isFocusInside ? e.isFocusInside(le(n, r())) : se(t, e.elements?.call(e) ?? [])) || e.onDismiss());
		}, o = /* @__PURE__ */ new Map(), s = () => {
			let t = /* @__PURE__ */ new Set(), r = e.anchor?.call(e), i = [...e.elements?.call(e) ?? [], ...r ? [r] : []];
			for (let e of i) for (let n of ce(e)) t.add(n);
			for (let [e, n] of o) t.has(e) || (n.dispose(), o.delete(e));
			for (let e of t) o.has(e) || o.set(e, w(e, "focusin", a, n));
		};
		l.addDisposables(w(t, "focusin", (e) => {
			s(), a(e);
		}, n), { dispose: () => {
			for (let [, e] of o) e.dispose();
			o.clear();
		} }), s();
	}
	return l;
}
var Bi = class extends h {
	constructor(e, t = globalThis.window) {
		super(), this._active = null, this._activeDisposable = new g(), this._root = e, this._window = t, this._element = t.document.createElement("div"), this._element.className = "dv-popover-anchor", this._element.style.position = "relative", this._root.prepend(this._element), this.addDisposables(m.from(() => {
			this.close();
		}), this._activeDisposable);
	}
	updateRoot(e) {
		e.prepend(this._element), this._root = e;
	}
	openPopover(e, t, n) {
		this.close();
		let r = this._window.document.createElement("div");
		r.style.position = "absolute", r.style.zIndex = t.zIndex ?? "var(--dv-overlay-z-index)", r.appendChild(e);
		let i = this._element.getBoundingClientRect(), a = i.left, o = i.top;
		r.style.top = `${t.y - o}px`, r.style.left = `${t.x - a}px`, this._element.appendChild(r), this._active = r, this._activeDisposable.value = new h(zi({
			window: this._window,
			onDismiss: () => this.close(),
			elements: () => this._active ? [this._active] : [],
			keys: ["Enter"],
			pointerDownGraceMs: 200,
			resize: !0
		}), n?.onClose ? m.from(n.onClose) : m.NONE), this._window.requestAnimationFrame(() => {
			Ee(r, this._root);
		});
	}
	close() {
		this._active &&= (this._active.remove(), this._activeDisposable.dispose(), null);
	}
}, Vi = class extends h {
	get renderedOutline() {
		return this._model ? this._outline : void 0;
	}
	get disabled() {
		return this._disabled;
	}
	set disabled(e) {
		this.disabled !== e && (this._disabled = e, e && this._clearNow());
	}
	_cancelPendingClear() {
		this._pendingClear !== void 0 && (clearTimeout(this._pendingClear), this._pendingClear = void 0);
	}
	_clearNow() {
		this._cancelPendingClear(), this._model && this._model.root.remove(), this._model = void 0;
	}
	get model() {
		if (!this.disabled) return {
			clear: () => {
				this._clearNow();
			},
			scheduleClear: () => {
				this._pendingClear === void 0 && this._model && (this._pendingClear = setTimeout(() => {
					this._pendingClear = void 0, this._clearNow();
				}, 0));
			},
			exists: () => !!this._model,
			getElements: (e, t) => {
				this._cancelPendingClear();
				let n = this._outline !== t;
				if (this._outline = t, this._model) return this._model.changed = n, this._model;
				let r = this.createContainer(), i = this.createAnchor();
				if (this._model = {
					root: r,
					overlay: i,
					changed: n
				}, r.appendChild(i), this.element.appendChild(r), e?.target instanceof HTMLElement) {
					let t = e.target.getBoundingClientRect(), n = this.element.getBoundingClientRect();
					i.style.left = `${t.left - n.left}px`, i.style.top = `${t.top - n.top}px`;
				}
				return this._model;
			}
		};
	}
	constructor(e, t) {
		super(), this.element = e, this._disabled = !1, this._disabled = t.disabled, this.addDisposables(m.from(() => {
			var e;
			(e = this.model) == null || e.clear();
		}));
	}
	createContainer() {
		let e = document.createElement("div");
		return e.className = "dv-drop-target-container", e;
	}
	createAnchor() {
		let e = document.createElement("div");
		return e.className = "dv-drop-target-anchor", e.style.visibility = "hidden", e;
	}
}, Hi = [
	"left",
	"right",
	"top",
	"bottom"
];
function Ui(e) {
	return e === "left" || e === "right";
}
var Wi = {
	marginShare: 0,
	size: 1e400
}, Gi = class {
	get _effectiveBaseCollapsed() {
		return this._measuredTabSize ?? this._baseCollapsedSize;
	}
	get minimumSize() {
		return this._isCollapsed ? this.collapsedSize : this._baseMinimumSize === void 0 ? this._effectiveBaseCollapsed + 50 + this._axis.marginShare : this._baseMinimumSize + this._axis.marginShare;
	}
	get maximumSize() {
		return this._isCollapsed ? this.collapsedSize : this._expandedMaximumSize;
	}
	get element() {
		return this._group.element;
	}
	get isCollapsed() {
		return this._isCollapsed;
	}
	get lastExpandedSize() {
		return this._lastExpandedSize;
	}
	get lastExpandedContentSize() {
		return this._lastExpandedSize - this._axis.marginShare;
	}
	get collapsedSize() {
		return this._effectiveBaseCollapsed + this._axis.marginShare;
	}
	get configuredMinimumSize() {
		return this._baseMinimumSize;
	}
	get configuredMaximumSize() {
		return this._expandedMaximumSize;
	}
	get configuredCollapsedSize() {
		return this._baseCollapsedSize;
	}
	constructor(e, t, n, r = Wi) {
		this._onDidChange = new C(), this.onDidChange = this._onDidChange.event, this.snap = !1, this.priority = "low", this._isCollapsed = !1, this._isVisible = !0, this._tabSizeDisposables = new h(), this._group = t, this._orientation = n, t.element.classList.add("dv-edge-group"), t.element.dataset.testid = `dv-edge-group-${e.id}`, this._baseCollapsedSize = e.collapsedSize ?? 35, this._baseMinimumSize = e.minimumSize, this._axis = r, this._expandedMaximumSize = e.maximumSize ?? 1e400, this._lastExpandedSize = e.initialSize ?? 200, e.collapsed && (this._isCollapsed = !0, t.element.classList.add("dv-edge-collapsed")), this._observeTabStrip();
	}
	_observeTabStrip() {
		let e = this._group.element.querySelector(".dv-tabs-and-actions-container");
		e && this._tabSizeDisposables.addDisposables(E(e, () => {
			let { headerPosition: t } = this._group;
			(t === "left" || t === "right") == (this._orientation === "horizontal") && this._applyMeasuredTabSize(this._orientation === "vertical" ? e.offsetHeight : e.offsetWidth);
		}));
	}
	_applyMeasuredTabSize(e) {
		e <= 0 || e === this._measuredTabSize || (this._measuredTabSize = e, this._isCollapsed && this._onDidChange.fire({ size: this.collapsedSize }));
	}
	layout(e, t) {
		!this._isCollapsed && this._isVisible && this._axis.size > 0 && (this._lastExpandedSize = e + this._axis.marginShare), this._orientation === "horizontal" ? this._group.layout(e, t) : this._group.layout(t, e);
	}
	setCollapsed(e) {
		this._isCollapsed !== e && (this._isCollapsed = e, this._group.element.classList.toggle("dv-edge-collapsed", e));
	}
	setVisible(e) {
		this._isVisible = e;
	}
	restoreExpandedSize(e) {
		this._lastExpandedSize = e;
	}
	updateSizing(e, t) {
		this._baseCollapsedSize = e, this._baseMinimumSize = t;
	}
	dispose() {
		this._tabSizeDisposables.dispose(), this._onDidChange.dispose();
	}
}, Ki = class {
	get element() {
		return this._dockviewElement;
	}
	constructor(e, t) {
		this._dockviewElement = e, this._layoutDockview = t, this.priority = "high", this.minimumSize = 100, this.maximumSize = 1e400, this._onDidChange = new C(), this.onDidChange = this._onDidChange.event;
	}
	layout(e, t) {
		this._layoutDockview(t, e);
	}
	setVisible(e) {}
	dispose() {
		this._onDidChange.dispose();
	}
}, qi = class {
	get element() {
		return this._element;
	}
	constructor(e, t = 0) {
		this._onDidChange = new C(), this.onDidChange = this._onDidChange.event, this.minimumSize = 100, this.maximumSize = 1e400, this.priority = "high", this._element = document.createElement("div"), this._element.className = "dv-shell-middle-column", this._element.style.height = "100%", this._element.style.width = "100%", this._splitview = new F(this._element, {
			orientation: "VERTICAL",
			proportionalLayout: !1,
			margin: t
		}), this._centerIndex = 0, this._splitview.addView(e, { type: "distribute" }, 0);
	}
	addTopView(e, t) {
		this._splitview.addView(e, t, 0), this._topIndex = 0, this._centerIndex += 1, this._bottomIndex !== void 0 && (this._bottomIndex += 1);
	}
	addBottomView(e, t) {
		let n = this._splitview.length;
		this._splitview.addView(e, t, n), this._bottomIndex = n;
	}
	removeView(e) {
		let t = e === "top" ? this._topIndex : this._bottomIndex;
		t !== void 0 && (this._splitview.removeView(t), e === "top" ? (this._topIndex = void 0, --this._centerIndex, this._bottomIndex !== void 0 && --this._bottomIndex) : this._bottomIndex = void 0);
	}
	layout(e, t) {
		this._splitview.layout(t, e);
	}
	setVisible(e) {}
	setViewVisible(e, t) {
		let n = e === "top" ? this._topIndex : this._bottomIndex;
		n !== void 0 && this._splitview.setViewVisible(n, t);
	}
	isViewVisible(e) {
		let t = e === "top" ? this._topIndex : this._bottomIndex;
		return t !== void 0 && this._splitview.isViewVisible(t);
	}
	getViewSize(e) {
		let t = e === "top" ? this._topIndex : this._bottomIndex;
		return t === void 0 ? 0 : this._splitview.getViewSize(t);
	}
	getViewCachedVisibleSize(e) {
		let t = e === "top" ? this._topIndex : this._bottomIndex;
		if (t !== void 0) return this._splitview.getViewCachedVisibleSize(t);
	}
	resizeView(e, t) {
		let n = e === "top" ? this._topIndex : this._bottomIndex;
		n !== void 0 && this._splitview.resizeView(n, t);
	}
	get axis() {
		return this._splitview;
	}
	updateMargin(e) {
		this._splitview.margin = e;
	}
	get disabled() {
		return this._splitview.disabled;
	}
	set disabled(e) {
		this._splitview.disabled = e;
	}
	dispose() {
		this._onDidChange.dispose(), this._splitview.dispose();
	}
}, Ji = class {
	constructor(e, t, n, r = 0, i = 35) {
		this._disposables = new h(), this._viewConfigs = /* @__PURE__ */ new Map(), this._pendingSizes = /* @__PURE__ */ new Map(), this._currentWidth = 0, this._currentHeight = 0, this._gap = r, this._defaultCollapsedSize = i, this._shellElement = document.createElement("div"), this._shellElement.className = "dv-shell", this._shellElement.style.height = "100%", this._shellElement.style.width = "100%", this._shellElement.style.position = "relative", e.appendChild(this._shellElement);
		let a = new Ki(t, n);
		this._middleColumn = new qi(a, r), this._outerSplitview = new F(this._shellElement, {
			orientation: "HORIZONTAL",
			proportionalLayout: !1,
			margin: r
		}), this._middleIndex = 0, this._outerSplitview.addView(this._middleColumn, { type: "distribute" }, 0), this._disposables.addDisposables(E(this._shellElement, (e) => {
			if (!this._shellElement.offsetParent || !fe(this._shellElement)) return;
			let t = Math.round(e.contentRect.width), n = Math.round(e.contentRect.height);
			(t !== this._currentWidth || n !== this._currentHeight) && this.layout(t, n);
		}), this._outerSplitview, this._middleColumn, a);
	}
	get element() {
		return this._shellElement;
	}
	get locked() {
		return this._outerSplitview.disabled;
	}
	set locked(e) {
		this._outerSplitview.disabled = e, this._middleColumn.disabled = e;
	}
	addEdgeView(e, t, n) {
		if (this.hasEdgeGroup(e)) throw Error(`dockview: edge group already registered at position '${e}'`);
		this._viewConfigs.set(e, t);
		let r = new Gi(V(V({}, t), {}, { collapsedSize: t.collapsedSize ?? this._defaultCollapsedSize }), n, Ui(e) ? "horizontal" : "vertical", this._axisFor(e)), i = r.isCollapsed ? r.collapsedSize : r.lastExpandedSize;
		switch (e) {
			case "left":
				this._outerSplitview.addView(r, i, 0), this._leftIndex = 0, this._middleIndex += 1, this._rightIndex !== void 0 && (this._rightIndex += 1), this._leftView = r;
				break;
			case "right":
				{
					let e = this._outerSplitview.length;
					this._outerSplitview.addView(r, i, e), this._rightIndex = e, this._rightView = r;
				}
				break;
			case "top":
				this._middleColumn.addTopView(r, i), this._topView = r;
				break;
			case "bottom": this._middleColumn.addBottomView(r, i), this._bottomView = r;
		}
		return this._disposables.addDisposables(r), !r.isCollapsed && !this._canResize(e) && this._pendingSizes.set(e, i), this._relayout(), r;
	}
	layoutFromElement() {
		if (!this._shellElement.offsetParent || !fe(this._shellElement)) return;
		let e = Math.round(this._shellElement.clientWidth), t = Math.round(this._shellElement.clientHeight);
		e !== 0 && t !== 0 && this.layout(e, t);
	}
	layout(e, t) {
		this._currentWidth = e, this._currentHeight = t, this._outerSplitview.layout(e, t), this._flushPendingSizes();
	}
	updateTheme(e, t) {
		this._gap = e, this._defaultCollapsedSize = t, this._outerSplitview.margin = e, this._middleColumn.updateMargin(e), this._applyThemeSizing(), this._relayout();
	}
	_hasSiblingOn(e) {
		return Ui(e) ? this._leftView !== void 0 && this._rightView !== void 0 : this._topView !== void 0 && this._bottomView !== void 0;
	}
	_axisFor(e) {
		return Ui(e) ? this._outerSplitview : this._middleColumn.axis;
	}
	_applyThemeSizing() {
		for (let e of Hi) {
			let t = this._getView(e), n = this._viewConfigs.get(e);
			t && n && t.updateSizing(n.collapsedSize ?? this._defaultCollapsedSize, n.minimumSize);
		}
	}
	_relayout() {
		this._currentWidth > 0 && this._currentHeight > 0 && this.layout(this._currentWidth, this._currentHeight);
	}
	_slotSize(e) {
		switch (e) {
			case "left": return this._leftIndex === void 0 ? 0 : this._outerSplitview.getViewSize(this._leftIndex);
			case "right": return this._rightIndex === void 0 ? 0 : this._outerSplitview.getViewSize(this._rightIndex);
			case "top":
			case "bottom": return this._middleColumn.getViewSize(e);
		}
	}
	removeEdgeView(e) {
		let t = this._getView(e);
		if (t) {
			switch (e) {
				case "left":
					this._outerSplitview.removeView(this._leftIndex), this._leftIndex = void 0, this._leftView = void 0, --this._middleIndex, this._rightIndex !== void 0 && --this._rightIndex;
					break;
				case "right":
					this._outerSplitview.removeView(this._rightIndex), this._rightIndex = void 0, this._rightView = void 0;
					break;
				case "top":
					this._middleColumn.removeView("top"), this._topView = void 0;
					break;
				case "bottom": this._middleColumn.removeView("bottom"), this._bottomView = void 0;
			}
			this._disposables.removeDisposable(t), t.dispose(), this._viewConfigs.delete(e), this._pendingSizes.delete(e), this._relayout();
		}
	}
	hasEdgeGroup(e) {
		switch (e) {
			case "top": return this._topView !== void 0;
			case "bottom": return this._bottomView !== void 0;
			case "left": return this._leftView !== void 0;
			case "right": return this._rightView !== void 0;
		}
	}
	setEdgeGroupVisible(e, t) {
		let n = this._getView(e) !== void 0 && t !== this.isEdgeGroupVisible(e);
		switch (e) {
			case "left":
				this._leftIndex !== void 0 && this._outerSplitview.setViewVisible(this._leftIndex, t);
				break;
			case "right":
				this._rightIndex !== void 0 && this._outerSplitview.setViewVisible(this._rightIndex, t);
				break;
			case "top":
			case "bottom": this._middleColumn.setViewVisible(e, t);
		}
		n && this._gap > 0 && this._hasSiblingOn(e) && this._relayout(), t && this._flushPendingSizes();
	}
	isEdgeGroupVisible(e) {
		switch (e) {
			case "left": return this._leftIndex !== void 0 && this._outerSplitview.isViewVisible(this._leftIndex);
			case "right": return this._rightIndex !== void 0 && this._outerSplitview.isViewVisible(this._rightIndex);
			case "top":
			case "bottom": return this._middleColumn.isViewVisible(e);
		}
	}
	setEdgeGroupCollapsed(e, t) {
		let n = this._getView(e);
		n && (n.setCollapsed(t), t ? (this._pendingSizes.delete(e), this._resizeView(e, n.collapsedSize)) : this.resizeEdgeGroup(e, n.lastExpandedSize));
	}
	resizeEdgeGroup(e, t) {
		let n = this._getView(e);
		if (!n || !Number.isFinite(t)) return;
		let r = Math.round(t);
		r <= 0 || (n.restoreExpandedSize(r), n.isCollapsed ? this._pendingSizes.delete(e) : this._canResize(e) ? (this._pendingSizes.delete(e), this._resizeView(e, r)) : this._pendingSizes.set(e, r));
	}
	_canResize(e) {
		return this.isEdgeGroupVisible(e) && this._axisFor(e).size > 0;
	}
	_resizeView(e, t) {
		switch (e) {
			case "left":
				this._leftIndex !== void 0 && this._outerSplitview.resizeView(this._leftIndex, t);
				break;
			case "right":
				this._rightIndex !== void 0 && this._outerSplitview.resizeView(this._rightIndex, t);
				break;
			case "top":
			case "bottom": this._middleColumn.resizeView(e, t);
		}
	}
	_flushPendingSizes() {
		if (this._pendingSizes.size !== 0) for (let [e, t] of this._pendingSizes) {
			let n = this._getView(e);
			n && !n.isCollapsed && this._canResize(e) && (this._pendingSizes.delete(e), this._resizeView(e, t));
		}
	}
	isEdgeGroupCollapsed(e) {
		return this._getView(e)?.isCollapsed ?? !1;
	}
	getEdgeGroupExpandedSize(e) {
		return this._getView(e)?.lastExpandedContentSize ?? 0;
	}
	_getView(e) {
		switch (e) {
			case "top": return this._topView;
			case "bottom": return this._bottomView;
			case "left": return this._leftView;
			case "right": return this._rightView;
		}
	}
	toJSON() {
		let e = {};
		for (let t of Hi) {
			let n = this._getView(t);
			if (!n) continue;
			let r = this.isEdgeGroupVisible(t);
			e[t] = {
				size: this._expandedSize(n, t, r),
				visible: r,
				collapsed: n.isCollapsed || void 0,
				minimumSize: n.configuredMinimumSize,
				maximumSize: Number.isFinite(n.configuredMaximumSize) ? n.configuredMaximumSize : void 0,
				collapsedSize: n.configuredCollapsedSize
			};
		}
		return e;
	}
	_expandedSize(e, t, n) {
		if (e.isCollapsed) return e.lastExpandedSize;
		let r = this._pendingSizes.get(t);
		return r === void 0 ? n ? this._slotSize(t) : this._cachedVisibleSize(t) ?? e.lastExpandedSize : r;
	}
	_cachedVisibleSize(e) {
		switch (e) {
			case "left": return this._leftIndex === void 0 ? void 0 : this._outerSplitview.getViewCachedVisibleSize(this._leftIndex);
			case "right": return this._rightIndex === void 0 ? void 0 : this._outerSplitview.getViewCachedVisibleSize(this._rightIndex);
			case "top":
			case "bottom": return this._middleColumn.getViewCachedVisibleSize(e);
		}
	}
	fromJSON(e) {
		for (let t of Hi) {
			let n = e[t], r = this._getView(t);
			n && r && (r.restoreExpandedSize(n.size), r.setCollapsed(n.collapsed ?? !1), n.collapsed ? (this._pendingSizes.delete(t), this._resizeView(t, r.collapsedSize)) : this.resizeEdgeGroup(t, n.size), this.setEdgeGroupVisible(t, !!n.visible));
		}
	}
	dispose() {
		this._disposables.dispose(), this._shellElement.remove();
	}
};
function Yi(e) {
	e.error ? console.error("dockview: failed to create popout.", e.error) : e.reason === "blocked" ? console.error("dockview: failed to create popout. perhaps you need to allow pop-ups for this website") : console.error(`dockview: failed to create popout (${e.reason}).`);
}
function Xi(e) {
	return new In(e.tabGroupColors ?? Fn, e.tabGroupAccent !== "off");
}
function Zi(e) {
	let t = e.from.activePanel;
	[...e.from.panels].map((t) => {
		let n = e.from.model.removePanel(t);
		return e.from.model.renderContainer.detatch(t), n;
	}).forEach((n) => {
		e.to.model.openPanel(n, {
			skipSetActive: t !== n,
			skipSetGroupActive: !0
		});
	});
}
var Qi = () => ({ dispose: () => {} }), $i = Qi, ea = 100, ta = class extends ct {
	fireDidCreateTabGroup(e) {
		this._onDidCreateTabGroup.fire(e);
	}
	fireDidDestroyTabGroup(e) {
		this._onDidDestroyTabGroup.fire(e);
	}
	fireDidAddPanelToTabGroup(e) {
		this._onDidAddPanelToTabGroup.fire(e);
	}
	fireDidRemovePanelFromTabGroup(e) {
		this._onDidRemovePanelFromTabGroup.fire(e);
	}
	fireDidTabGroupChange(e) {
		this._onDidTabGroupChange.fire(e);
	}
	fireDidTabGroupCollapsedChange(e) {
		this._onDidTabGroupCollapsedChange.fire(e);
	}
	get orientation() {
		return this.gridview.orientation;
	}
	get totalPanels() {
		return this.panels.length;
	}
	get panels() {
		return this.groups.flatMap((e) => e.panels);
	}
	get dndCapabilities() {
		return W(this.options);
	}
	get options() {
		return this._options;
	}
	get tabGroupColorPalette() {
		return this._tabGroupColorPalette;
	}
	get activePanel() {
		let e = this.activeGroup;
		if (e) return e.activePanel;
	}
	get renderer() {
		return this.options.defaultRenderer ?? "onlyWhenVisible";
	}
	get defaultHeaderPosition() {
		return this.options.defaultHeaderPosition ?? "top";
	}
	get api() {
		return this._api;
	}
	get floatingGroups() {
		var e;
		return ((e = this._moduleRegistry) == null || (e = e.services.floatingGroupService) == null ? void 0 : e.floatingGroups) ?? [];
	}
	getFloatingWindowForGroup(e) {
		return this._floatingGroupService?.findByGroup(e);
	}
	_gatherFloatingGroupBoxes(e) {
		return this.getFloatingGroupSnapshots(e).map((e) => e.box);
	}
	getFloatingContainer() {
		return this._floatingOverlayHost ?? this.gridview.element;
	}
	getFloatingGroupSnapshots(e) {
		let t = this.getFloatingContainer().getBoundingClientRect();
		return this.floatingGroups.filter((t) => t.group !== e).map((e) => {
			let n = e.overlay.element.getBoundingClientRect();
			return {
				group: e.group,
				box: {
					left: n.left - t.left,
					top: n.top - t.top,
					width: n.width,
					height: n.height
				}
			};
		});
	}
	mergeFloatInto(e, t, n) {
		e !== t && this.getPanel(t.id) && this.moveGroupOrPanel({
			from: { groupId: e.id },
			to: {
				group: t,
				position: n
			}
		});
	}
	getGridSplitterRects() {
		let e = this.getFloatingContainer().getBoundingClientRect(), t = [];
		return this.gridview.element.querySelectorAll(".dv-sash").forEach((n) => {
			let r = n.getBoundingClientRect();
			t.push({
				left: r.left - e.left,
				top: r.top - e.top,
				width: r.width,
				height: r.height
			});
		}), t;
	}
	get _smartGuidesService() {
		return this._moduleRegistry.services.smartGuidesService;
	}
	get smartGuidesEnabled() {
		return this._smartGuidesService?.enabled ?? !1;
	}
	setSmartGuidesEnabled(e) {
		var t;
		(t = J(this._smartGuidesService, "SmartGuides", "api.setSmartGuidesEnabled")) == null || t.setEnabled(e);
	}
	updateSmartGuidesOptions(e) {
		var t;
		(t = J(this._smartGuidesService, "SmartGuides", "api.updateSmartGuidesOptions")) == null || t.updateOptions(e);
	}
	get onDidSnapFloat() {
		return this._smartGuidesService?.onDidSnapFloat ?? Qi;
	}
	get onDidSnapTogether() {
		return this._smartGuidesService?.onDidSnapTogether ?? Qi;
	}
	_buildFloatingDragTransform(e, t) {
		let n = this.options.transformFloatingGroupDrag, r = !t;
		if (n || r && this._smartGuidesService) return (t) => {
			let i = n?.({
				group: e,
				proposed: t.proposed,
				container: t.container,
				others: t.others,
				modifiers: t.modifiers
			}), a = i ? V(V({}, t.proposed), i) : t.proposed;
			return (r ? this._smartGuidesService?.transformFloatingGroupDrag({
				group: e,
				proposed: a,
				container: t.container,
				others: t.others,
				modifiers: t.modifiers
			}) : void 0) ?? i ?? void 0;
		};
	}
	get _floatingGroupService() {
		return this._moduleRegistry.services.floatingGroupService;
	}
	get _popoutWindowService() {
		return this._moduleRegistry.services.popoutWindowService;
	}
	get _watermarkService() {
		return this._moduleRegistry.services.watermarkService;
	}
	get _edgeGroupService() {
		return this._moduleRegistry.services.edgeGroupService;
	}
	get _rootDropTargetService() {
		return this._moduleRegistry.services.rootDropTargetService;
	}
	get _advancedDnDService() {
		return this._moduleRegistry.services.advancedDnDService;
	}
	get _dndCompassService() {
		return this._moduleRegistry.services.dndCompassService;
	}
	canDropOnGroup(e, t, n) {
		return e.model.canDisplayContentOverlay(n, t);
	}
	getDropOverlayElement(e) {
		let t = e.element.querySelector(".dv-content-container");
		if (t) return this.options.theme?.dndPanelOverlay === "group" ? t.parentElement ?? t : t;
	}
	getTabsListElement(e) {
		return e.model.header.hidden ? void 0 : e.model.tabsListElement;
	}
	relayoutGroup(e) {
		e.relayout();
	}
	setForcedOverflow(e, t) {
		e.model.header.setForcedOverflow(t);
	}
	getLayoutElement() {
		return this.gridview.element;
	}
	getDropPositionResolver() {
		if (this.options.dropPositionResolver) return this.options.dropPositionResolver;
		let e = this._dndCompassService?.resolver, t = this._moduleRegistry.services.autoEdgeGroupService;
		return e && t ? { resolve: (n) => t.resolveEdge(n) ?? e.resolve(n) } : e ?? t?.resolver;
	}
	wireEdgeDropTarget(e) {
		return [e.onWillShowOverlay((e) => {
			this.gridview.length > 0 && e.position === "center" || this._onWillShowOverlay.fire(new Sn(e, {
				kind: "edge",
				panel: void 0,
				api: this._api,
				group: void 0,
				getData: f
			}));
		}), e.onDrop((e) => this.dockToLayoutEdge(e.nativeEvent, e.position, e.edgeGroup))];
	}
	createEdgeDropTarget(e, t) {
		let n = {
			acceptedTargetZones: [t],
			canDisplayOverlay: () => f()?.viewId === this.id,
			getPositionResolver: () => ({ resolve: () => ({
				position: t,
				edge: !0,
				edgeGroup: !0
			}) })
		}, r = [H.createDropTarget(e, n), U.createDropTarget(e, n)], i = new h(...r);
		for (let e of r) i.addDisposables(...this.wireEdgeDropTarget(e));
		return i;
	}
	dockToLayoutEdge(e, t, n = !1) {
		let r = new dr({
			nativeEvent: e,
			position: t,
			panel: void 0,
			api: this._api,
			group: void 0,
			getData: f,
			kind: "edge",
			edgeGroup: n
		});
		if (this._onWillDrop.fire(r), r.defaultPrevented) return;
		let i = f();
		i ? this.moveGroupOrPanel({
			from: {
				groupId: i.groupId,
				panelId: i.panelId ?? void 0
			},
			to: {
				group: this.orthogonalize(t),
				position: "center"
			}
		}) : this._onDidDrop.fire(new ur({
			nativeEvent: e,
			position: t,
			panel: void 0,
			api: this._api,
			group: void 0,
			getData: f
		}));
	}
	get headerActionsService() {
		return this._moduleRegistry.services.headerActionsService;
	}
	get _layoutHistoryService() {
		return this._moduleRegistry.services.layoutHistoryService;
	}
	undo() {
		var e;
		(e = J(this._layoutHistoryService, "LayoutHistory", "api.undo")) == null || e.undo();
	}
	redo() {
		var e;
		(e = J(this._layoutHistoryService, "LayoutHistory", "api.redo")) == null || e.redo();
	}
	get canUndo() {
		return this._layoutHistoryService?.canUndo ?? !1;
	}
	get canRedo() {
		return this._layoutHistoryService?.canRedo ?? !1;
	}
	clearHistory() {
		var e;
		(e = this._layoutHistoryService) == null || e.clear();
	}
	get onDidChangeHistory() {
		return this._layoutHistoryService?.onDidChangeHistory ?? $i;
	}
	get hasEdgeDragReveal() {
		return !!this._moduleRegistry.services.autoEdgeGroupService;
	}
	isGridEmpty() {
		return this.gridview.length === 0;
	}
	rootDropTargetOverrideTarget() {
		return this.rootDropTargetContainer?.model;
	}
	dispatchUnhandledDragOver(e, t) {
		let n = new kn(e, "edge", t, f);
		return this._onUnhandledDragOver.fire(n), n.isAccepted;
	}
	fireWillDragPanel(e) {
		this._onWillDragPanel.fire(e);
	}
	fireWillDragGroup(e) {
		this._onWillDragGroup.fire(e);
	}
	fireWillDrop(e) {
		this._onWillDrop.fire(e);
	}
	fireWillShowOverlay(e) {
		this._onWillShowOverlay.fire(e);
	}
	buildGroupDragGhost(e) {
		return this._advancedDnDService?.buildGroupDragGhost(e);
	}
	resolveDropOverlayModel(e, t) {
		return this._advancedDnDService?.resolveOverlayModel(e, t);
	}
	get rootElement() {
		return this._shellManager?.element ?? this.element;
	}
	ownsElement(e) {
		if (this.rootElement.contains(e)) return !0;
		let t = this.rootElement.ownerDocument, n = e.ownerDocument;
		return !n || n === t ? !1 : this.getPopoutWindows().some((e) => e.document === n);
	}
	adjacentGroup(e, t) {
		let n = this.getGridviewForGroup(e);
		if (!n.element.contains(e.element)) return;
		let r = R(e.element), i = (t ? n.previous(r) : n.next(r)).view;
		if (n === this.gridview || i !== e) return i;
	}
	adjacentGroupInDirection(e, t) {
		if (e.api.location.type !== "grid") return;
		let n = e.element.getBoundingClientRect(), r = n.left + n.width / 2, i = n.top + n.height / 2, a, o = 1e400;
		for (let n of this.groups) {
			if (n === e || n.api.location.type !== "grid") continue;
			let s = n.element.getBoundingClientRect(), c = s.left + s.width / 2 - r, l = s.top + s.height / 2 - i, u;
			switch (t) {
				case "left":
					u = c < 0 && Math.abs(c) >= Math.abs(l);
					break;
				case "right":
					u = c > 0 && Math.abs(c) >= Math.abs(l);
					break;
				case "up":
					u = l < 0 && Math.abs(l) >= Math.abs(c);
					break;
				default: u = l > 0 && Math.abs(l) >= Math.abs(c);
			}
			if (!u) continue;
			let d = c * c + l * l;
			d < o && (o = d, a = n);
		}
		return a;
	}
	showDropPreview(e, t) {
		return this._advancedDnDService?.showPreviewOverlay(e, t) ?? m.NONE;
	}
	announce(e) {
		var t;
		(t = this._moduleRegistry.services.liveRegionService) == null || t.announce(e);
	}
	dockPanel(e, t, n) {
		this.moveGroupOrPanel({
			from: {
				groupId: e.group.id,
				panelId: e.id
			},
			to: {
				group: t,
				position: n
			}
		});
	}
	floatPanel(e) {
		this.addFloatingGroup(e);
	}
	get contextMenuService() {
		return this._moduleRegistry.services.contextMenuService;
	}
	get pinnedTabsService() {
		return this._moduleRegistry.services.pinnedTabsService;
	}
	get isPinningActive() {
		return !!this.options.pinnedTabs?.enabled && !!this.pinnedTabsService;
	}
	get advancedOverflowService() {
		return this._moduleRegistry.services.advancedOverflowService;
	}
	setPanelPinned(e, t) {
		e.isPinned !== t && this.isPinningActive && (e.setPinned(t), this._onDidPanelPinnedChange.fire({
			panel: e,
			isPinned: t
		}));
	}
	get mountElement() {
		return this.gridview.element;
	}
	hasVisibleGridGroup() {
		return this.groups.some((e) => e.api.location.type === "grid" && e.api.isVisible);
	}
	isLastGridGroup(e) {
		return e.api.location.type === "grid" && !this.groups.some((t) => t !== e && t.api.location.type === "grid");
	}
	fireLayoutChange(e) {
		this._bufferOnDidLayoutChange.fire(e);
	}
	get popoutRestorationPromise() {
		return this._popoutWindowService?.restorationPromise ?? Promise.resolve();
	}
	constructor(e, t) {
		super(e, {
			proportionalLayout: t.proportionalLayout ?? !0,
			orientation: "HORIZONTAL",
			styles: t.hideBorders ? { separatorBorder: "transparent" } : void 0,
			disableAutoResizing: t.disableAutoResizing,
			locked: t.locked,
			margin: t.theme?.gap ?? 0,
			className: t.className
		}), this.nextGroupId = Ue(), this._deserializer = new Cr(this), this._moduleRegistry = new Nr(), this._onWillDragPanel = new C(), this.onWillDragPanel = this._onWillDragPanel.event, this._onWillDragGroup = new C(), this.onWillDragGroup = this._onWillDragGroup.event, this._onDidDrop = new C(), this.onDidDrop = this._onDidDrop.event, this._onWillDrop = new C(), this.onWillDrop = this._onWillDrop.event, this._mutationDepth = 0, this._syncMutationDepth = 0, this._pendingLocationChanges = /* @__PURE__ */ new Map(), this._openingPopoutWindows = /* @__PURE__ */ new Set(), this._origin = "user", this._originDepth = 0, this._onWillMutateLayout = new C(), this.onWillMutateLayout = this._onWillMutateLayout.event, this._onDidMutateLayout = new C(), this.onDidMutateLayout = this._onDidMutateLayout.event, this._onWillShowOverlay = new C(), this.onWillShowOverlay = this._onWillShowOverlay.event, this._onUnhandledDragOver = new C(), this.onUnhandledDragOver = this._onUnhandledDragOver.event, this._onDidRemovePanel = new C(), this.onDidRemovePanel = this._onDidRemovePanel.event, this._onDidAddPanel = new C(), this.onDidAddPanel = this._onDidAddPanel.event, this._onDidPopoutGroupSizeChange = new C(), this.onDidPopoutGroupSizeChange = this._onDidPopoutGroupSizeChange.event, this._onDidPopoutGroupPositionChange = new C(), this.onDidPopoutGroupPositionChange = this._onDidPopoutGroupPositionChange.event, this._onDidAddPopoutGroup = new C(), this.onDidAddPopoutGroup = this._onDidAddPopoutGroup.event, this._onDidRemovePopoutGroup = new C(), this.onDidRemovePopoutGroup = this._onDidRemovePopoutGroup.event, this._onDidChangePopouts = new C(), this.onDidChangePopouts = this._onDidChangePopouts.event, this._onDidOpenPopoutWindowFail = new C(), this.onDidOpenPopoutWindowFail = this._onDidOpenPopoutWindowFail.event, this._onWillClosePopoutWindow = new C(), this.onWillClosePopoutWindow = this._onWillClosePopoutWindow.event, this._onDidStartFloatingGroupDrag = new C(), this.onDidStartFloatingGroupDrag = this._onDidStartFloatingGroupDrag.event, this._onDidEndFloatingGroupDrag = new C(), this.onDidEndFloatingGroupDrag = this._onDidEndFloatingGroupDrag.event, this._onDidLayoutFromJSON = new C(), this.onDidLayoutFromJSON = this._onDidLayoutFromJSON.event, this._onDidActivePanelChange = new C({ replay: !0 }), this.onDidActivePanelChange = this._onDidActivePanelChange.event, this._onDidPanelPinnedChange = new C(), this.onDidPanelPinnedChange = this._onDidPanelPinnedChange.event, this._onDidMovePanel = new C(), this.onDidMovePanel = this._onDidMovePanel.event, this._onDidCreateTabGroup = new C(), this.onDidCreateTabGroup = this._onDidCreateTabGroup.event, this._onDidDestroyTabGroup = new C(), this.onDidDestroyTabGroup = this._onDidDestroyTabGroup.event, this._onDidAddPanelToTabGroup = new C(), this.onDidAddPanelToTabGroup = this._onDidAddPanelToTabGroup.event, this._onDidRemovePanelFromTabGroup = new C(), this.onDidRemovePanelFromTabGroup = this._onDidRemovePanelFromTabGroup.event, this._onDidTabGroupChange = new C(), this.onDidTabGroupChange = this._onDidTabGroupChange.event, this._onDidTabGroupCollapsedChange = new C(), this.onDidTabGroupCollapsedChange = this._onDidTabGroupCollapsedChange.event, this._onDidMaximizedGroupChange = new C(), this.onDidMaximizedGroupChange = this._onDidMaximizedGroupChange.event, this._inShellLayout = !1, this._onDidRemoveGroup = new C(), this.onDidRemoveGroup = this._onDidRemoveGroup.event, this._onDidEdgeGroupAutoHideChange = new C(), this.onDidEdgeGroupAutoHideChange = this._onDidEdgeGroupAutoHideChange.event, this._onDidAddGroup = new C(), this.onDidAddGroup = this._onDidAddGroup.event, this._onDidOptionsChange = new C(), this.onDidOptionsChange = this._onDidOptionsChange.event, this._onDidActiveGroupChange = new C(), this.onDidActiveGroupChange = this._onDidActiveGroupChange.event, this._peekingGroups = /* @__PURE__ */ new Set(), this._moving = !1, this._options = t, this._tabGroupColorPalette = Xi(t);
		let n = t.modules ?? [...ki, ...Fr()];
		for (let e of n) this._moduleRegistry.register(e);
		this._moduleRegistry.initialize(this), this.reportMissingOptionModules(t);
		let r = this._popoutWindowService;
		r && this.addDisposables(r.onDidRemove((e) => {
			this._onDidRemovePopoutGroup.fire({
				id: e.popoutGroup.id,
				group: e.popoutGroup,
				window: e.getWindow()
			});
		})), this.popupService = new Bi(this.element), this.addDisposables(this.popupService, m.from(() => {
			for (let e of this._openingPopoutWindows) e.dispose();
			this._openingPopoutWindows.clear();
		})), this._api = new xt(this), this.disableResizing = !0, this.element.remove(), this._shellManager = new Ji(e, this.element, (e, t) => this._layoutFromShell(e, t), t.theme?.gap ?? 0, t.theme?.edgeGroupCollapsedSize), this._shellManager.locked = !!t.locked, this.popupService.updateRoot(this._shellManager.element), this._shellThemeClassnames = new xe(this._shellManager.element), this.rootDropTargetContainer = new Vi(this._shellManager.element, { disabled: !0 }), this.floatingDropTargetContainer = new Vi(this._shellManager.element, { disabled: !1 }), this.overlayRenderContainer = new Ii(this._shellManager.element, this), this._floatingOverlayHost = document.createElement("div"), this._floatingOverlayHost.className = "dv-floating-overlay-host", this._shellManager.element.appendChild(this._floatingOverlayHost), k(this.gridview.element, "dv-dockview", !0), k(this.element, "dv-debug", !!t.debug), this.updateTheme(), t.debug && this.addDisposables(new Li(this)), this.addDisposables(m.from(() => this._pendingLocationChanges.clear()), this.rootDropTargetContainer, this.floatingDropTargetContainer, w(this._shellManager.element, "dragend", () => {
			var e, t;
			(e = this.rootDropTargetContainer.model) == null || e.clear(), (t = this.floatingDropTargetContainer.model) == null || t.clear();
		}, !0), this.overlayRenderContainer, this._onWillDragPanel, this._onWillDragGroup, this._onWillShowOverlay, this._onDidActivePanelChange, this._onDidPanelPinnedChange, this._onDidAddPanel, this._onDidRemovePanel, this._onDidLayoutFromJSON, this._onDidDrop, this._onWillDrop, this._onWillMutateLayout, this._onDidMutateLayout, this._onDidMovePanel, this._onDidMovePanel.event(() => {
			this.debouncedUpdateAllPositions();
		}), this._onDidAddGroup, this._onDidRemoveGroup, this._onDidEdgeGroupAutoHideChange, this._onDidActiveGroupChange, this._onUnhandledDragOver, this._onDidMaximizedGroupChange, this._onDidPopoutGroupSizeChange, this._onDidPopoutGroupPositionChange, this._onDidAddPopoutGroup, this._onDidRemovePopoutGroup, this._onDidChangePopouts, this._onDidAddPopoutGroup.event(() => this._onDidChangePopouts.fire()), this._onDidRemovePopoutGroup.event(() => this._onDidChangePopouts.fire()), this._onDidOpenPopoutWindowFail, this._onDidStartFloatingGroupDrag, this._onDidEndFloatingGroupDrag, this._onDidCreateTabGroup, this._onDidDestroyTabGroup, this._onDidAddPanelToTabGroup, this._onDidRemovePanelFromTabGroup, this._onDidTabGroupChange, this._onDidTabGroupCollapsedChange, _.any(this.onDidPopoutGroupSizeChange, this.onDidPopoutGroupPositionChange)(() => {
			this.fireLayoutChange("geometry");
		}), _.any(this.onDidCreateTabGroup, this.onDidDestroyTabGroup, this.onDidAddPanelToTabGroup, this.onDidRemovePanelFromTabGroup, this.onDidTabGroupChange, this.onDidTabGroupCollapsedChange)(() => {
			this.fireLayoutChange("structure");
		}), this._onDidOptionsChange, this.onDidAdd((e) => {
			this._moving || this._onDidAddGroup.fire(e);
		}), this.onDidRemove((e) => {
			this._moving || this._onDidRemoveGroup.fire(e);
		}), this.onDidActiveChange((e) => {
			this._moving || this._onDidActiveGroupChange.fire(e);
		}), this.onDidMaximizedChange((e) => {
			this._onDidMaximizedGroupChange.fire({
				group: e.panel,
				isMaximized: e.isMaximized
			});
		}), _.any(this.onDidAddPanel, this.onDidRemovePanel, this.onDidAddGroup, this.onDidRemove, this.onDidRemoveGroup, this.onDidMovePanel)(() => {
			this._bufferOnDidLayoutChange.fire("structure");
		}), this.onDidActivePanelChange(() => {
			this._bufferOnDidLayoutChange.fire("activePanel");
		}), m.from(() => {
			var e;
			this._moduleRegistry.dispose(), (e = this._shellManager) == null || e.dispose();
		}), this._onWillClosePopoutWindow);
		let i = this._rootDropTargetService;
		i && this.addDisposables(...this.wireEdgeDropTarget(i)), this._moduleRegistry.postConstruct(this), this._shellManager.layoutFromElement();
	}
	setVisible(e, t) {
		switch (e.api.location.type) {
			case "grid":
				super.setVisible(e, t);
				break;
			case "floating": {
				let n = this.floatingGroups.find((t) => t.group === e);
				n && (n.overlay.setVisible(t), e.api._onDidVisibilityChange.fire({ isVisible: t }));
				break;
			}
			case "popout": console.warn("dockview: You cannot hide a group that is in a popout window");
		}
	}
	getPopupServiceForGroup(e) {
		var t;
		return ((t = this._popoutWindowService) == null || (t = t.findByGroup(e)) == null ? void 0 : t.popupService) ?? this.popupService;
	}
	addPopoutGroup(e, t) {
		return this.mutationAsync("popout", () => this._doAddPopoutGroup(e, t));
	}
	getPopouts() {
		return this._popoutWindowService?.entries.map((e) => ({
			id: e.popoutGroup.id,
			group: e.popoutGroup,
			window: e.getWindow()
		})) ?? [];
	}
	getPopoutWindows() {
		return this.getPopouts().map((e) => e.window);
	}
	_doAddPopoutGroup(e, t) {
		var n;
		let r = J(this._popoutWindowService, "PopoutWindow", "api.addPopoutGroup");
		if (!r || e instanceof vr && e.model.location.type === "edge") return Promise.resolve(!1);
		if (e instanceof K && e.group.size === 1 && this.closeEmptyGroups) return this.addPopoutGroup(e.group, t);
		let i = be(this.gridview.element), a = this.element;
		function o() {
			if (t?.position) return t.position;
			let n = (e instanceof vr ? e.element : e.group?.element ?? a).getBoundingClientRect();
			return {
				left: window.screenX + n.left,
				top: window.screenY + n.top,
				width: n.width,
				height: n.height
			};
		}
		let s = o(), c = (t == null || (n = t.overridePopoutGroup) == null ? void 0 : n.id) ?? this.getNextGroupId(), l = t?.popoutUrl ?? this.options?.popoutUrl, u = l ?? "/popout.html", d = new Ie(`${this.id}-${c}`, i ?? "", {
			url: u,
			left: s.left,
			top: s.top,
			width: s.width,
			height: s.height,
			onDidOpen: t?.onDidOpen,
			onWillClose: (e) => {
				var n;
				t == null || (n = t.onWillClose) == null || n.call(t, e), this._onWillClosePopoutWindow.fire(e);
			},
			nonce: this.options?.nonce,
			styleRoot: () => this.element.getRootNode()
		}), f = new h(d, d.onDidClose(() => {
			f.dispose();
		}));
		this._openingPopoutWindows.add(f);
		let p = Fe(u);
		return (p ? Promise.resolve(null) : d.open()).then((n) => {
			if (this._openingPopoutWindows.delete(f), this.isDisposed) return f.dispose(), !1;
			if (d.isDisposed) {
				let e = d.failure;
				return e && !this.isDisposed && (Yi(e), this._onDidOpenPopoutWindowFail.fire(e)), !1;
			}
			let i = t?.referenceGroup ?? (e instanceof K ? e.group : e), a = e.api.location.type, o = i.element.parentElement !== null, s;
			if (t?.overridePopoutGridview ? s = t.overridePopoutGroup ?? i : o ? t?.overridePopoutGroup ? s = t.overridePopoutGroup : (s = this.createGroup({ id: c }), n && this._onDidAddGroup.fire(s)) : s = i, n === null) return this.handleBlockedPopout({
				group: s,
				referenceGroup: i,
				options: t,
				popoutWindowDisposable: f,
				failure: p ? {
					reason: "url-refused",
					error: p
				} : d.failure ?? { reason: "blocked" }
			}), !1;
			let u = document.createElement("div");
			u.className = "dv-overlay-render-container";
			let _ = new Ii(u, this);
			s.model.renderContainer = _;
			let v = t?.overridePopoutGridview ?? this.createNestedGridview();
			t?.overridePopoutGridview ? v.locked = this.gridview.locked : v.addView(s, P.Distribute, [0]), v.element.style.width = "100%", v.element.style.height = "100%", v.layout(d.window.innerWidth, d.window.innerHeight);
			let y = !1, b = () => {
				y || (y = !0, v.dispose());
			}, x, S = [];
			if (!t?.overridePopoutGroup && !t?.overridePopoutGridview && o) {
				if (e instanceof K) {
					let t = e.group;
					this.movingLock(() => {
						let t = i.model.removePanel(e);
						s.model.openPanel(t);
					}), S = [{
						panel: e,
						from: t
					}];
				} else switch (this.movingLock(() => Zi({
					from: i,
					to: s
				})), S = s.panels.map((e) => ({
					panel: e,
					from: i
				})), a) {
					case "grid":
						i.api.setVisible(!1);
						break;
					case "floating":
					case "popout": x = this.floatingGroups.find((t) => t.group.api.id === e.api.id)?.overlay.toJSON(), this.removeGroup(i);
				}
			}
			n.classList.add("dv-dockview"), n.style.overflow = "hidden", n.appendChild(u), n.appendChild(v.element);
			let C = document.createElement("div"), ee = new Vi(C, { disabled: this.rootDropTargetContainer.disabled });
			n.appendChild(C), s.model.dropTargetContainer = ee;
			let te = new Bi(n, d.window);
			if (f.addDisposables(te), s.model.location = {
				type: "popout",
				getWindow: () => d.window,
				popoutUrl: l
			}, t?.overridePopoutGridview) {
				let e = this.groups.filter((e) => v.element.contains(e.element));
				for (let t of e) t.model.renderContainer = _, t.model.dropTargetContainer = ee, t.model.location = {
					type: "popout",
					getWindow: () => d.window,
					popoutUrl: l
				};
			}
			o && e.api.location.type === "grid" && e.api.setVisible(!1), this.doSetGroupAndPanelActive(s);
			let T = r.observeGridviewSize(d, v, _);
			T && f.addDisposables(T);
			let E = new g();
			f.addDisposables(E);
			let D = (e) => {
				E.value = new h(e.api.onDidActiveChange((e) => {
					if (e.isActive) {
						var t;
						(t = d.window) == null || t.focus();
					}
				}), e.api.onWillFocus(() => {
					var e;
					(e = d.window) == null || e.focus();
				}));
			};
			D(s);
			let O = {}, k = o && i && this.getPanel(i.id), A = {
				window: d,
				popoutGroup: s,
				gridview: v,
				overlayRenderContainer: _,
				dropTargetContainer: ee,
				getWindow: () => d.window,
				popoutUrl: l,
				referenceGroup: k ? i.id : void 0,
				popupService: te,
				setAnchorGroup: (e) => {
					A.popoutGroup = e, D(e);
				},
				disposable: { dispose: () => (f.dispose(), O.returnedGroup) }
			}, ne = we(d.window);
			f.addDisposables(ne, Te(d.window, () => {
				this._onDidPopoutGroupSizeChange.fire({
					width: d.window.innerWidth,
					height: d.window.innerHeight,
					group: A.popoutGroup
				});
			}), ne.event(() => {
				this._onDidPopoutGroupPositionChange.fire({
					screenX: d.window.screenX,
					screenY: d.window.screenY,
					group: A.popoutGroup
				});
			}), w(d.window, "resize", () => {
				v.layout(d.window.innerWidth, d.window.innerHeight);
			}), _, m.from(() => this.disposePopoutWindow({
				group: s,
				referenceGroup: i,
				popoutGridview: v,
				isGroupAddedToDom: o,
				floatingBox: x,
				disposePopoutGridview: b,
				closeResult: O
			}))), r.add(A), this._onDidAddPopoutGroup.fire({
				id: A.popoutGroup.id,
				group: A.popoutGroup,
				window: A.getWindow()
			});
			for (let { panel: e, from: t } of S) this.fireDidMovePanel(e, t);
			return !0;
		}).catch((e) => (this._openingPopoutWindows.delete(f), console.error("dockview: failed to create popout.", e), !1));
	}
	handleBlockedPopout(e) {
		let { group: t, referenceGroup: n, options: r, popoutWindowDisposable: i, failure: a } = e;
		if (Yi(a), i.dispose(), this._onDidOpenPopoutWindowFail.fire(a), r?.overridePopoutGridview) {
			let e = r.overridePopoutGridview, t = this.groups.filter((t) => e.element.contains(t.element));
			for (let n of t) this.movingLock(() => {
				e.remove(n), this.redockGroupToMainGrid(n);
			});
			e.dispose(), n && !n.api.isVisible && n.api.setVisible(!0);
		} else t === n ? this.gridview.element.contains(t.element) || (this.movingLock(() => this.doAddGroup(t, [0])), t.model.location = { type: "grid" }) : (this.movingLock(() => Zi({
			from: t,
			to: n
		})), t.model.size === 0 && this._groups.has(t.id) && (t.dispose(), this._groups.delete(t.id), this._onDidRemoveGroup.fire(t))), n.api.isVisible || n.api.setVisible(!0);
	}
	redockGroupToMainGrid(e) {
		e.model.renderContainer = this.overlayRenderContainer, e.model.dropTargetContainer = this.rootDropTargetContainer, e.model.location = { type: "grid" }, this.doAddGroup(e, [0]);
	}
	disposePopoutWindow(e) {
		let { group: t, referenceGroup: n, popoutGridview: r, isGroupAddedToDom: i, floatingBox: a, disposePopoutGridview: o, closeResult: s } = e;
		if (this.isDisposed) {
			o();
			return;
		}
		let c = !!this._popoutWindowService?.entries.find((e) => e.gridview === r), l = this.groups.filter((e) => r.element.contains(e.element)), u = l.includes(t), d = u && l.length === 1;
		if (!c) {
			u && this.getPanel(t.id) && (t.model.renderContainer = this.overlayRenderContainer, t.model.dropTargetContainer = this.rootDropTargetContainer, s.returnedGroup = t), o();
			return;
		}
		let f = [];
		for (let e of l) if (e !== t) {
			this.movingLock(() => {
				this.doRemoveGroup(e, {
					skipDispose: !0,
					skipActive: !0,
					skipPopoutReturn: !0
				}), this.redockGroupToMainGrid(e);
			});
			for (let t of e.panels) f.push({
				panel: t,
				from: e
			});
		}
		if (u && i && this.getPanel(n.id)) {
			let e = [...t.panels];
			this.movingLock(() => Zi({
				from: t,
				to: n
			}));
			for (let n of e) f.push({
				panel: n,
				from: t
			});
			n.api.isVisible || n.api.setVisible(!0), this.getPanel(t.id) && this.doRemoveGroup(t, { skipPopoutAssociated: !0 });
		} else if (u && this.getPanel(t.id)) {
			if (t.model.renderContainer = this.overlayRenderContainer, t.model.dropTargetContainer = this.rootDropTargetContainer, s.returnedGroup = t, a && d) this.addFloatingGroup(t, {
				height: a.height,
				width: a.width,
				position: a
			});
			else {
				this.doRemoveGroup(t, {
					skipDispose: !0,
					skipActive: !0,
					skipPopoutReturn: !0
				}), t.model.location = { type: "grid" }, this.movingLock(() => {
					this.doAddGroup(t, [0]);
				});
				for (let e of t.panels) f.push({
					panel: e,
					from: t
				});
			}
			this.doSetGroupAndPanelActive(t);
		}
		o();
		for (let { panel: e, from: t } of f) this.fireDidMovePanel(e, t);
	}
	addFloatingGroup(e, t) {
		this.mutation("float", () => this._doAddFloatingGroup(e, t));
	}
	_doAddFloatingGroup(e, t) {
		if (!J(this._floatingGroupService, "FloatingGroup", "api.addFloatingGroup") || e instanceof vr && e.model.location.type === "edge") return;
		let n, r = [];
		if (e instanceof K) {
			let t = e.group;
			n = this.createGroup(), this._onDidAddGroup.fire(n), this.movingLock(() => this.removePanel(e, {
				removeEmptyGroup: !1,
				skipDispose: !0,
				skipSetActiveGroup: !0
			})), this.removeGroupIfEmpty(t), this.movingLock(() => n.model.openPanel(e, { skipSetGroupActive: !0 })), r = [{
				panel: e,
				from: t
			}];
		} else {
			n = e;
			let i = this._popoutWindowService?.findReferenceGroupId(n), a = i ? this.getPanel(i) : void 0;
			typeof t?.skipRemoveGroup == "boolean" && t.skipRemoveGroup || (a ? (this.movingLock(() => Zi({
				from: e,
				to: a
			})), this.doRemoveGroup(e, {
				skipPopoutReturn: !0,
				skipPopoutAssociated: !0
			}), this.doRemoveGroup(a, { skipDispose: !0 }), n = a, r = n.panels.map((t) => ({
				panel: t,
				from: e
			}))) : (this.doRemoveGroup(e, {
				skipDispose: !0,
				skipPopoutReturn: !0,
				skipPopoutAssociated: !1
			}), r = n.panels.map((e) => ({
				panel: e,
				from: n
			}))));
		}
		function i() {
			if (t?.position) {
				let e = {};
				return "left" in t.position ? e.left = Math.max(t.position.left, 0) : "right" in t.position ? e.right = Math.max(t.position.right, 0) : e.left = Y.left, "top" in t.position ? e.top = Math.max(t.position.top, 0) : "bottom" in t.position ? e.bottom = Math.max(t.position.bottom, 0) : e.top = Y.top, e.width = typeof t.width == "number" ? Math.max(t.width, 0) : Y.width, e.height = typeof t.height == "number" ? Math.max(t.height, 0) : Y.height, e;
			}
			return {
				left: typeof t?.x == "number" ? Math.max(t.x, 0) : Y.left,
				top: typeof t?.y == "number" ? Math.max(t.y, 0) : Y.top,
				width: typeof t?.width == "number" ? Math.max(t.width, 0) : Y.width,
				height: typeof t?.height == "number" ? Math.max(t.height, 0) : Y.height
			};
		}
		let a = i(), o = this.createNestedGridview();
		o.addView(n, P.Distribute, [0]), this.mountFloatingWindow(o, n, [n], a, {
			dragHandle: t?.dragHandle,
			inDragMode: t?.inDragMode,
			skipActiveGroup: t?.skipActiveGroup,
			disableSmartGuides: t?.disableSmartGuides
		});
		for (let { panel: e, from: t } of r) this.fireDidMovePanel(e, t);
	}
	get closeEmptyGroups() {
		return this.options.closeEmptyGroups !== !1;
	}
	keepEmptyGroups(e) {
		return e.keepEmptyGroups ?? !this.closeEmptyGroups;
	}
	removeGroupIfEmpty(e) {
		e.model.size === 0 && this.closeEmptyGroups && this.doRemoveGroup(e, { skipActive: !0 });
	}
	get locked() {
		return this.gridview.locked;
	}
	set locked(e) {
		this.gridview.locked = e, this._shellManager && (this._shellManager.locked = e);
		for (let t of this.nestedGridviews()) t.locked = e;
	}
	nestedGridviews() {
		return [...this.floatingGroups.map((e) => e.gridview), ...(this._popoutWindowService?.entries ?? []).map((e) => e.gridview)];
	}
	createNestedGridview(e = "HORIZONTAL") {
		return new rt(this.gridview.proportionalLayout, this.options.hideBorders ? { separatorBorder: "transparent" } : void 0, e, this.gridview.locked, this.options.theme?.gap ?? 0);
	}
	mountFloatingWindow(e, t, n, r, i) {
		let a = J(this._floatingGroupService, "FloatingGroup", "api.addFloatingGroup");
		if (!a) return;
		let o = (i?.dragHandle ?? this.options.floatingGroupDragHandle ?? "titlebar") === "titlebar" ? new Or(this, t) : void 0, s = new Dr(V(V({
			container: this._floatingOverlayHost ?? this.gridview.element,
			content: e.element,
			header: o?.element
		}, r), {}, {
			minimumInViewportWidth: this.options.floatingGroupBounds === "boundedWithinViewport" ? void 0 : this.options.floatingGroupBounds?.minimumWidthWithinViewport ?? 100,
			minimumInViewportHeight: this.options.floatingGroupBounds === "boundedWithinViewport" ? void 0 : this.options.floatingGroupBounds?.minimumHeightWithinViewport ?? 100,
			transformDragPosition: this._buildFloatingDragTransform(t, i?.disableSmartGuides ?? !1),
			getSiblingBoxes: () => this._gatherFloatingGroupBoxes(t)
		})), c = o?.element ?? t.element.querySelector(".dv-void-container");
		if (!c) throw Error("dockview: failed to find drag handle");
		s.setupDrag(c, { inDragMode: typeof i?.inDragMode == "boolean" && i.inDragMode });
		let l = a.add(t, s, e);
		l.addDisposables(s.onDidStartMoving(() => this._onDidStartFloatingGroupDrag.fire(t)), s.onDidChangeEnd(() => this._onDidEndFloatingGroupDrag.fire(t))), o && (l.setTitleBar(o), l.addDisposables(o, m.from(() => l.setTitleBar(void 0)), o.onDragStart((e) => {
			this._onWillDragGroup.fire({
				nativeEvent: e,
				group: l.group
			});
		})));
		for (let e of n) e.model.location = { type: "floating" };
		i?.skipActiveGroup || this.doSetGroupAndPanelActive(t);
	}
	orthogonalize(e, t) {
		switch (this.gridview.normalize(), e) {
			case "top":
			case "bottom":
				this.gridview.orientation === "HORIZONTAL" && this.gridview.insertOrthogonalSplitviewAtRoot();
				break;
			case "left":
			case "right": this.gridview.orientation === "VERTICAL" && this.gridview.insertOrthogonalSplitviewAtRoot();
		}
		switch (e) {
			case "top":
			case "left":
			case "center": return this.createGroupAtLocation([0], void 0, t);
			case "bottom":
			case "right": return this.createGroupAtLocation([this.gridview.length], void 0, t);
			default: throw Error(`dockview: unsupported position ${e}`);
		}
	}
	updateOptions(e) {
		var t, n;
		super.updateOptions(e), this.reportMissingOptionModules(e), (t = this._floatingGroupService) == null || t.updateBounds(e), (n = this._rootDropTargetService) == null || n.setOptions(e);
		let r = this.options.disableDnd, i = this.options.dndStrategy, a = this.isPinningActive;
		this._options = V(V({}, this.options), e);
		let o = this.options.disableDnd, s = this.options.dndStrategy;
		if ((r !== o || i !== s) && this.updateDragAndDropState(), "proportionalLayout" in e) {
			let e = this.gridview.proportionalLayout;
			for (let t of this.nestedGridviews()) t.proportionalLayout = e;
		}
		if ("theme" in e && this.updateTheme(), "createRightHeaderActionComponent" in e || "createLeftHeaderActionComponent" in e || "createPrefixHeaderActionComponent" in e) {
			var c;
			(c = this.headerActionsService) == null || c.refreshAll();
		}
		if ("createWatermarkComponent" in e) {
			var l;
			(l = this._watermarkService) == null || l.refresh();
			for (let e of this.groups) e.model.refreshWatermark();
		}
		if ("tabGroupColors" in e || "tabGroupAccent" in e) {
			this._tabGroupColorPalette.setEntries(this._options.tabGroupColors ?? Fn), this._tabGroupColorPalette.enabled = this._options.tabGroupAccent !== "off";
			for (let e of this.groups) e.model.refreshTabGroupAccent();
		}
		if (this.isPinningActive !== a) for (let e of this.groups) e.model.batchPinChanges(() => {
			for (let t of e.panels) if (t.isPinned && t instanceof K) {
				let e = t.api.isPinned;
				t.api._onDidChangePinned.fire({ isPinned: e }), this._onDidPanelPinnedChange.fire({
					panel: t,
					isPinned: e
				});
			}
		});
		this._onDidOptionsChange.fire(), this._layoutFromShell(this.gridview.width, this.gridview.height);
	}
	reportMissingOptionModules(e) {
		Lr(e, (e) => this._moduleRegistry.has(e));
	}
	layout(e, t, n) {
		var r;
		this._shellManager && !this._inShellLayout ? this._shellManager.layout(e, t) : super.layout(e, t, n), this._syncFloatingOverlayHost(), (r = this._moduleRegistry) == null || (r = r.services.floatingGroupService) == null || r.constrainBounds();
	}
	_syncFloatingOverlayHost() {
		if (!this._floatingOverlayHost || !this._shellManager) return;
		let e = this._shellManager.element.getBoundingClientRect(), t = this.element.getBoundingClientRect(), n = this._floatingOverlayHost;
		n.style.left = `${t.left - e.left}px`, n.style.top = `${t.top - e.top}px`, n.style.width = `${t.width}px`, n.style.height = `${t.height}px`;
	}
	_layoutFromShell(e, t) {
		this._inShellLayout = !0, this.layout(e, t, !0), this._inShellLayout = !1;
	}
	forceRelayout() {
		this._shellManager ? this._layoutFromShell(this.width, this.height) : super.forceRelayout();
	}
	addEdgeGroup(e, t) {
		let n = this._edgeGroupService;
		if (!n) throw Error(jr("EdgeGroup", "api.addEdgeGroup"));
		if (n.has(e)) throw Error(`dockview: edge group already exists at position '${e}'`);
		return this.mutation("add", () => {
			let r = this.createGroup({ id: t.id });
			r.model.location = {
				type: "edge",
				position: e
			}, r.model.headerPosition = e;
			let i = r.onDidChange((t) => {
				var n;
				if (!t) return;
				let r = Ui(e) ? t.width : t.height;
				typeof r == "number" && ((n = this._shellManager) == null || n.resizeEdgeGroup(e, r));
			}), a = r.model.onDidRemovePanel(() => {
				r.model.isEmpty && (n.isAutoReveal(r) ? queueMicrotask(() => {
					r.model.isEmpty && this._edgeGroupService?.includes(r) && this.removeEdgeGroup(e);
				}) : this.setEdgeGroupCollapsed(r, !0));
			});
			n.add(e, r, new h(a, i)), t.autoHide !== void 0 && n.setAutoHide(r, t.autoHide), t.autoReveal !== void 0 && n.setAutoReveal(r, t.autoReveal), this._onDidAddGroup.fire(r);
			let o = {
				element: r.element,
				get headerPosition() {
					return r.model.headerPosition;
				},
				layout: (e, t) => r.layout(e, t)
			};
			return this._shellManager.addEdgeView(e, t, o), r.api;
		});
	}
	revealEdgeGroupWithData(e, t, n) {
		let r = this._edgeGroupService;
		r && this.mutation("add", () => {
			let i = r.get(e);
			i ||= (this.addEdgeGroup(e, {
				id: this.getNextGroupId(),
				autoReveal: !0,
				autoHide: n?.autoHide,
				collapsed: !0
			}), r.get(e)), i && this.moveGroupOrPanel({
				from: {
					groupId: t.groupId,
					panelId: t.panelId ?? void 0
				},
				to: {
					group: i,
					position: "center"
				}
			});
		});
	}
	getEdgeGroup(e) {
		var t;
		return (t = this._edgeGroupService) == null || (t = t.get(e)) == null ? void 0 : t.api;
	}
	getEdgeGroupPanel(e) {
		return this._edgeGroupService?.get(e);
	}
	pinEdgeGroup(e) {
		var t;
		(t = J(this._moduleRegistry.services.autoHideEdgeGroupService, "AutoHideEdgeGroup", "api.pinEdgeGroup")) == null || t.pin(e);
	}
	autoHideEdgeGroup(e) {
		var t;
		(t = J(this._moduleRegistry.services.autoHideEdgeGroupService, "AutoHideEdgeGroup", "api.autoHideEdgeGroup")) == null || t.autoHide(e);
	}
	peekEdgeGroup(e, t) {
		var n;
		(n = J(this._moduleRegistry.services.autoHideEdgeGroupService, "AutoHideEdgeGroup", "api.peekEdgeGroup")) == null || n.peek(e, t);
	}
	get overlayRoot() {
		return this.rootElement;
	}
	getDropZoneRect() {
		return this.element.getBoundingClientRect();
	}
	getEdgeGroupExpandedSize(e) {
		return this._shellManager?.getEdgeGroupExpandedSize(e) ?? 0;
	}
	repositionPanelOverlay(e, t, n) {
		this.overlayRenderContainer.repositionPanelOverlay(e.api.id, t, n);
	}
	setEdgeGroupVisible(e, t) {
		this._shellManager.setEdgeGroupVisible(e, t);
	}
	isEdgeGroupVisible(e) {
		return this._shellManager.isEdgeGroupVisible(e);
	}
	removeEdgeGroup(e) {
		let t = J(this._edgeGroupService, "EdgeGroup", "api.removeEdgeGroup");
		if (!t) return;
		let n = t.get(e);
		if (!n) throw Error(`dockview: no edge group exists at position '${e}'`);
		this.mutation("remove", () => {
			for (let e of [...n.panels]) this.removePanel(e, {
				removeEmptyGroup: !1,
				skipDispose: !1
			});
			this._shellManager.removeEdgeView(e), t.remove(e), n.dispose(), this._groups.delete(n.id), this._onDidRemoveGroup.fire(n), this.activateFallbackGroupIfRemoved(n);
		});
	}
	setEdgeGroupCollapsed(e, t) {
		let n = this._edgeGroupService?.findPositionOf(e);
		n && this._shellManager.isEdgeGroupCollapsed(n) !== t && (this._shellManager.setEdgeGroupCollapsed(n, t), e.api._onDidCollapsedChange.fire({ isCollapsed: t }));
	}
	isEdgeGroupCollapsed(e) {
		let t = this._edgeGroupService?.findPositionOf(e);
		return t ? this._shellManager.isEdgeGroupCollapsed(t) : !1;
	}
	isEdgeGroupPeeking(e) {
		return this._peekingGroups.has(e);
	}
	setEdgeGroupPeeking(e, t) {
		this._peekingGroups.has(e) !== t && (t ? this._peekingGroups.add(e) : this._peekingGroups.delete(e), e.api._onDidPeekChange.fire({ isPeeking: t }));
	}
	isEdgeGroupAutoHide(e) {
		let t = this._edgeGroupService?.isAutoHide(e);
		if (t !== void 0) return t;
		let n = this._edgeGroupService?.findPositionOf(e);
		return n !== void 0 && Dn(this.options.autoHideEdgeGroups, n);
	}
	setEdgeGroupAutoHide(e, t) {
		let n = this._edgeGroupService;
		n?.includes(e) && (n.setAutoHide(e, t), this._onDidEdgeGroupAutoHideChange.fire(e));
	}
	updateDragAndDropState() {
		for (let e of this.groups) e.model.updateDragAndDropState();
	}
	focus() {
		var e;
		(e = this.activeGroup) == null || e.focus();
	}
	getGroupPanel(e) {
		return this.panels.find((t) => t.id === e);
	}
	setActivePanel(e) {
		e.group.model.openPanel(e), this.doSetGroupAndPanelActive(e.group);
	}
	activateNext(e = {}) {
		if (!e.group) {
			if (!this.activeGroup) return;
			e.group = this.activeGroup;
		}
		if (e.includePanel && e.group && e.group.activePanel !== e.group.panels[e.group.panels.length - 1]) {
			e.group.model.moveToNext({ suppressRoll: !0 });
			return;
		}
		let t = this.activationTarget(e.group, !1);
		t && this.doSetGroupAndPanelActive(t);
	}
	activatePrevious(e = {}) {
		if (!e.group) {
			if (!this.activeGroup) return;
			e.group = this.activeGroup;
		}
		if (e.includePanel && e.group && e.group.activePanel !== e.group.panels[0]) {
			e.group.model.moveToPrevious({ suppressRoll: !0 });
			return;
		}
		let t = this.activationTarget(e.group, !0);
		t && this.doSetGroupAndPanelActive(t);
	}
	activationTarget(e, t) {
		let n = this.getGridviewForGroup(e);
		if (n.element.contains(e.element)) {
			let r = R(e.element), i = (t ? n.previous(r) : n.next(r)).view;
			if (n === this.gridview || i !== e) return i;
		}
		let r = [], i = (e) => {
			tt(e) ? e.children.forEach(i) : r.push(e.view);
		};
		i(this.gridview.getView());
		let a = r.filter((e) => e.api.isVisible);
		return a[t ? a.length - 1 : 0];
	}
	toJSON() {
		let e = this.gridview.serialize(), t = this.panels.reduce((e, t) => (e[t.id] = t.toJSON(), e), {}), n = this._floatingGroupService?.serialize() ?? [], r = this._popoutWindowService?.serialize() ?? [], i = {
			grid: e,
			panels: t,
			activeGroup: this.activeGroup?.id
		};
		n.length > 0 && (i.floatingGroups = n), r.length > 0 && (i.popoutGroups = r);
		let a = this._serializeEdgeGroups();
		return a && (i.edgeGroups = a), i;
	}
	_serializeEdgeGroups() {
		if (!this._edgeGroupService?.hasAny()) return;
		let e = this._shellManager.toJSON();
		for (let [t, n] of this._edgeGroupService.entries()) {
			let r = e[t];
			if (!r) continue;
			if (this._edgeGroupService.isAutoReveal(n) && n.model.isEmpty) {
				delete e[t];
				continue;
			}
			r.group = n.toJSON(), this._edgeGroupService.isAutoReveal(n) && (r.autoReveal = !0);
			let i = this._edgeGroupService.isAutoHide(n);
			i !== void 0 && (r.autoHide = i);
		}
		return e;
	}
	fromJSON(e, t) {
		this.mutation("load", () => this._doFromJSON(e, t));
	}
	_doFromJSON(e, t) {
		var n;
		if ((n = this._popoutWindowService) == null || n.cancelPendingRestorations(), typeof e != "object" || !e) throw Error("dockview: serialized layout must be a non-null object");
		if (!e.grid || e.grid.root?.type !== "branch" || !Array.isArray(e.grid.root.data)) throw Error("dockview: root must be of type branch");
		let r = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Map(), a = [], o = [], s = () => {
			for (let e of o) try {
				e.dispose();
			} catch (e) {
				console.error("dockview: failed to dispose a temporary group created for reuseExistingPanels", e);
			}
			o.length = 0;
		};
		if (t?.reuseExistingPanels) {
			let t = Object.keys(e.panels), n, c = () => {
				let e = this.createGroup(), t = this._groups.get(e.api.id);
				return this._groups.delete(e.api.id), o.push(m.from(() => {
					var n;
					this.movingLock(() => {
						for (let t of e.panels.slice()) e.model.removePanel(t);
					}), t?.disposable.dispose(), (n = this.headerActionsService) == null || n.disposeGroup(e), e.dispose();
				})), e;
			};
			try {
				for (let e of this.panels) if (t.includes(e.api.id)) {
					r.set(e.api.id, e);
					let t;
					e.api.renderer === "always" && e.api.isVisible ? t = c() : (n ??= c(), t = n), i.set(e.api.id, t), a.push({
						panel: e,
						temporaryGroup: t
					});
				}
				this.movingLock(() => {
					a.forEach(({ panel: e, temporaryGroup: t }) => {
						this.moveGroupOrPanel({
							from: {
								groupId: e.api.group.api.id,
								panelId: e.api.id
							},
							to: {
								group: t,
								position: "center"
							},
							keepEmptyGroups: !0
						});
					});
				}), this.clear();
			} catch (e) {
				throw s(), e;
			}
		} else this.clear();
		let { grid: c, panels: l, activeGroup: u } = e;
		try {
			var d, f, p;
			let t = this.width, n = this.height, a = (e) => {
				let { id: t, locked: n, hideHeader: a, headerPosition: o, views: s, activeView: c } = e;
				if (typeof t != "string") throw TypeError("dockview: group id must be of type string");
				let u = this.createGroup({
					id: t,
					locked: n ?? !1,
					hideHeader: !!a,
					headerPosition: o
				});
				this._onDidAddGroup.fire(u);
				let d = [], f = s.filter((e) => l[e]);
				for (let e of f) {
					let t = r.get(e), n = i.get(e);
					if (n && t) this.movingLock(() => {
						n.model.removePanel(t);
					}), d.push(t), t.updateFromStateModel(l[e]);
					else {
						let t = this._deserializer.fromJSON(l[e], u);
						d.push(t);
					}
				}
				for (let e of d) {
					let t = typeof c == "string" && c === e.id;
					r.has(e.api.id) ? this.movingLock(() => {
						u.model.openPanel(e, {
							skipSetActive: !t,
							skipSetGroupActive: !0
						});
					}) : u.model.openPanel(e, {
						skipSetActive: !t,
						skipSetGroupActive: !0
					});
				}
				return e.tabGroups && e.tabGroups.length > 0 && u.model.restoreTabGroups(e.tabGroups), !u.activePanel && u.panels.length > 0 && u.model.openPanel(u.panels[u.panels.length - 1], { skipSetGroupActive: !0 }), u;
			};
			this.gridview.deserialize(c, { fromJSON: (e) => a(e.data) }), this._layoutFromShell(t, n), e.edgeGroups && this.deserializeEdgeGroups(e.edgeGroups, l, r, i), this.deserializeFloatingWindows(e.floatingGroups ?? [], a);
			let o = this.deserializePopoutWindows(e.popoutGroups ?? [], a);
			if ((d = this._popoutWindowService) == null || d.finishRestoration(o), (f = this._floatingGroupService) == null || f.constrainBounds(), typeof u == "string") {
				let e = this.getPanel(u);
				e && this.doSetGroupAndPanelActive(e);
			}
			(p = this._watermarkService) == null || p.update();
		} catch (e) {
			var h;
			console.error("dockview: failed to deserialize layout. Reverting changes", e);
			for (let e of this.groups) for (let t of e.panels.slice()) this.removePanel(t, {
				removeEmptyGroup: !1,
				skipDispose: !1
			});
			for (let e of this.groups) this._edgeGroupService?.includes(e) || (e.dispose(), this._groups.delete(e.id), this._onDidRemoveGroup.fire(e));
			throw (h = this._floatingGroupService) == null || h.disposeAll(), this.clear(), e;
		} finally {
			s();
		}
		this.debouncedUpdateAllPositions(), this._onDidLayoutFromJSON.fire();
	}
	deserializeNestedGridview(e, t) {
		let n = this.createNestedGridview(e.orientation), r = [];
		return n.deserialize(e, { fromJSON: (e) => {
			let n = t(e.data);
			return r.push(n), n;
		} }), {
			gridview: n,
			members: r
		};
	}
	deserializeEdgeGroups(e, t, n, r) {
		let i = J(this._edgeGroupService, "EdgeGroup", "fromJSON edge restoration");
		if (i) {
			for (let t of [
				"top",
				"bottom",
				"left",
				"right"
			]) {
				let n = e[t];
				if (n && !i.has(t)) {
					let e = n.group?.id ?? `${t}-group`;
					this.addEdgeGroup(t, {
						id: e,
						autoReveal: n.autoReveal,
						autoHide: n.autoHide,
						minimumSize: n.minimumSize,
						maximumSize: n.maximumSize,
						collapsedSize: n.collapsedSize
					});
				}
			}
			for (let [a, o] of i.entries()) {
				let i = e[a]?.group;
				if (i) {
					let { views: e, activeView: a, locked: s, hideHeader: c } = i;
					o.locked = s ?? !1, o.header.hidden = !!c;
					let l = [];
					for (let i of e) {
						if (!t[i]) continue;
						let e = n.get(i), a = r.get(i);
						if (a && e) this.movingLock(() => {
							a.model.removePanel(e);
						}), l.push(e), e.updateFromStateModel(t[i]);
						else {
							let e = this._deserializer.fromJSON(t[i], o);
							l.push(e);
						}
					}
					for (let e of l) {
						let t = a === e.id;
						n.has(e.api.id) ? this.movingLock(() => {
							o.model.openPanel(e, {
								skipSetActive: !t,
								skipSetGroupActive: !0
							});
						}) : o.model.openPanel(e, {
							skipSetActive: !t,
							skipSetGroupActive: !0
						});
					}
					i.tabGroups && i.tabGroups.length > 0 && o.model.restoreTabGroups(i.tabGroups), !o.activePanel && o.panels.length > 0 && o.model.openPanel(o.panels[o.panels.length - 1], { skipSetGroupActive: !0 });
				}
			}
			this._shellManager.fromJSON(e);
		}
	}
	deserializeFloatingWindows(e, t) {
		for (let n of e) {
			let { data: e, grid: r, position: i } = n;
			if (r) {
				let { gridview: e, members: n } = this.deserializeNestedGridview(r, t);
				if (n.length === 0) continue;
				this.mountFloatingWindow(e, n[0], n, i, { inDragMode: !1 });
			} else if (e) {
				let n = t(e);
				this.addFloatingGroup(n, {
					position: i,
					width: i.width,
					height: i.height,
					skipRemoveGroup: !0,
					inDragMode: !1
				});
			}
		}
	}
	deserializePopoutWindows(e, t) {
		let n = e.length > 0 ? J(this._popoutWindowService, "PopoutWindow", "fromJSON popout restoration") : this._popoutWindowService;
		return n ? e.flatMap((e, r) => {
			let { data: i, grid: a, position: o, gridReferenceGroup: s, url: c } = e, l, u = [];
			if (a) {
				let e = this.deserializeNestedGridview(a, t);
				if (l = e.gridview, u = e.members, u.length === 0) return l.dispose(), [];
			}
			let d = a ? u[0] : t(i);
			return n.scheduleRestoration(r * 100, () => this.addPopoutGroup(d, {
				position: o ?? void 0,
				overridePopoutGroup: s ? d : void 0,
				overridePopoutGridview: l,
				referenceGroup: s ? this.getPanel(s) : void 0,
				popoutUrl: c
			}), () => {
				for (let e of u.length > 0 ? u : [d]) if (!this.isDisposed && this._groups.has(e.id) && e.element.parentElement === null) {
					for (let t of [...e.panels]) this.removePanel(t, { removeEmptyGroup: !1 });
					e.dispose(), this._groups.delete(e.id), this._onDidRemoveGroup.fire(e);
				}
			});
		}) : [];
	}
	clear() {
		this.mutation("clear", () => this._doClear());
	}
	_doClear() {
		let e = Array.from(this._groups.values()).map((e) => e.value), t = !!this.activeGroup;
		for (let t of e) if (this._edgeGroupService?.includes(t)) {
			let e = [...t.panels];
			for (let t of e) this.removePanel(t, { removeEmptyGroup: !1 });
		} else this.removeGroup(t, { skipActive: !0 });
		t && this.doSetGroupAndPanelActive(void 0), this.gridview.clear();
	}
	closeAllGroups() {
		this.mutation("remove", () => {
			let e = Array.from(this._groups.values()).map((e) => e.value);
			for (let t of e) {
				if (!this._groups.has(t.id)) continue;
				let e = this.options.noPanelsOverlay === "emptyGroup" && this.isLastGridGroup(t);
				e && t.model.size === 0 || (t.model.closeAllPanels(), !this.closeEmptyGroups && !e && this._groups.has(t.id) && t.model.size === 0 && this.removeGroup(t, { skipActive: !0 }));
			}
		});
	}
	addPanel(e) {
		return this.validateAddPanelPlacement(e), this.mutation("add", () => this._doAddPanel(e));
	}
	validateAddPanelPlacement(e) {
		let t = e?.position;
		if (!t || !(jn(t) || Mn(t))) return;
		let n = cr(sr(t));
		if (n === void 0) return;
		let r;
		if (jn(t)) {
			let e = typeof t.referencePanel == "string" ? this.getGroupPanel(t.referencePanel) : t.referencePanel;
			r = e ? this.findGroup(e) : void 0;
		} else r = typeof t.referenceGroup == "string" ? this._groups.get(t.referenceGroup)?.value : t.referenceGroup;
		if (!r) return;
		let i = st(t.direction || "within");
		this.validateTabGroupPlacement(r, !e?.floating && (r.api.location.type === "edge" || i === "center"), n);
	}
	addPanelFromJSON(e, t) {
		if (!e.contentComponent) throw Error(`dockview: serialized panel ${e.id} has no contentComponent`);
		return this.validateAddPanelPlacement(t), this.mutation("add", () => {
			let n = this._doAddPanel(V(V({}, t), {}, {
				id: e.id,
				component: e.contentComponent,
				tabComponent: e.tabComponent,
				title: e.title,
				renderer: e.renderer,
				params: e.params,
				minimumWidth: e.minimumWidth,
				minimumHeight: e.minimumHeight,
				maximumWidth: e.maximumWidth,
				maximumHeight: e.maximumHeight
			}));
			return e.pinned && (this.isPinningActive ? this.setPanelPinned(n, !0) : n.setPinned(!0)), n;
		});
	}
	_doAddPanel(e) {
		if (this.panels.some((t) => t.id === e.id)) throw Error(`dockview: panel with id ${e.id} already exists`);
		let t;
		if (e.position && e.floating) throw Error("dockview: you can only provide one of: position, floating as arguments to .addPanel(...)");
		let n = {
			width: e.initialWidth,
			height: e.initialHeight
		}, r, i = (t) => !!e.inactive && t.model.size > 0;
		if (e.position) {
			if (jn(e.position)) {
				let n = typeof e.position.referencePanel == "string" ? this.getGroupPanel(e.position.referencePanel) : e.position.referencePanel;
				if (r = sr(e.position), !n) {
					let t = typeof e.position.referencePanel == "string" ? e.position.referencePanel : e.position.referencePanel?.id;
					throw Error(`dockview: referencePanel '${t}' does not exist`);
				}
				t = this.findGroup(n);
			} else if (Mn(e.position)) {
				if (t = typeof e.position.referenceGroup == "string" ? this._groups.get(e.position.referenceGroup)?.value : e.position.referenceGroup, r = sr(e.position), !t) {
					let t = typeof e.position.referenceGroup == "string" ? e.position.referenceGroup : e.position.referenceGroup?.id;
					throw Error(`dockview: referenceGroup '${t}' does not exist`);
				}
			} else {
				let t = this.orthogonalize(Nt(e.position.direction)), a = this.createPanel(e, t);
				return t.model.openPanel(a, {
					skipSetActive: i(t),
					skipSetGroupActive: e.inactive,
					at: r
				}), e.inactive || this.doSetGroupAndPanelActive(t), t.api.setSize({
					height: n?.height,
					width: n?.width
				}), a;
			}
		} else t = this.activeGroup;
		let a;
		if (t) {
			let o = st(e.position?.direction || "within"), s = !e.floating && (t.api.location.type === "edge" || o === "center");
			if (e.floating) {
				let t = this.createGroup();
				this._onDidAddGroup.fire(t);
				let n = typeof e.floating == "object" && e.floating !== null ? e.floating : {};
				this.addFloatingGroup(t, V(V({}, n), {}, {
					inDragMode: !1,
					skipRemoveGroup: !0,
					skipActiveGroup: !0
				})), a = this.createPanel(e, t), t.model.openPanel(a, {
					skipSetActive: i(t),
					skipSetGroupActive: e.inactive,
					at: r
				});
			} else if (s) a = this.createPanel(e, t), t.model.openPanel(a, {
				skipSetActive: i(t),
				skipSetGroupActive: e.inactive,
				at: r
			}), t.api.setSize({
				width: n?.width,
				height: n?.height
			}), e.inactive || this.doSetGroupAndPanelActive(t);
			else {
				let s = this.getGridviewForGroup(t), c = R(t.element), l = z(s.orientation, c, o), u = this.createGroupAtLocation(l, this.orientationAtLocation(l, s) === "VERTICAL" ? n?.height : n?.width, void 0, s);
				a = this.createPanel(e, u), u.model.openPanel(a, {
					skipSetActive: i(u),
					skipSetGroupActive: e.inactive,
					at: r
				}), e.inactive || this.doSetGroupAndPanelActive(u);
			}
		} else if (e.floating) {
			let t = this.createGroup();
			this._onDidAddGroup.fire(t);
			let n = typeof e.floating == "object" && e.floating !== null ? e.floating : {};
			this.addFloatingGroup(t, V(V({}, n), {}, {
				inDragMode: !1,
				skipRemoveGroup: !0,
				skipActiveGroup: !0
			})), a = this.createPanel(e, t), t.model.openPanel(a, {
				skipSetActive: i(t),
				skipSetGroupActive: e.inactive,
				at: r
			});
		} else {
			let t = this.createGroupAtLocation([0], this.gridview.orientation === "VERTICAL" ? n?.height : n?.width);
			a = this.createPanel(e, t), t.model.openPanel(a, {
				skipSetActive: i(t),
				skipSetGroupActive: e.inactive,
				at: r
			}), e.inactive || this.doSetGroupAndPanelActive(t);
		}
		return a;
	}
	removePanel(e, t) {
		this.mutation("remove", () => this._doRemovePanel(e, {
			removeEmptyGroup: t?.removeEmptyGroup ?? this.closeEmptyGroups,
			skipDispose: t?.skipDispose,
			skipSetActiveGroup: t?.skipSetActiveGroup
		}));
	}
	_doRemovePanel(e, t) {
		let n = e.group;
		if (!n) throw Error(`dockview: cannot remove panel ${e.id}. it's missing a group.`);
		n.model.removePanel(e, { skipSetActiveGroup: t.skipSetActiveGroup }), t.skipDispose || (e.group.model.renderContainer.detatch(e), e.dispose()), n.size === 0 && t.removeEmptyGroup && this.removeGroup(n, { skipActive: t.skipSetActiveGroup });
	}
	createWatermarkComponent() {
		return this.options.createWatermarkComponent ? this.options.createWatermarkComponent() : new wr();
	}
	addGroup(e) {
		return this.mutation("add", () => this._doAddGroup(e));
	}
	serializeGroup(e) {
		let t = {};
		for (let n of e.panels) t[n.id] = n.toJSON();
		return {
			group: e.model.toJSON(),
			panels: t
		};
	}
	addGroupFromJSON(e, t) {
		return this.validateSerializedGroup(e), this.mutation("add", () => this._doAddGroupFromJSON(e, t));
	}
	validateSerializedGroup(e) {
		let t = e?.group;
		if (typeof t?.id != "string") throw TypeError("dockview: group id must be of type string");
		if (!Array.isArray(t.views)) throw TypeError(`dockview: serialized group ${t.id} has no views`);
		for (let n of t.views) {
			if (!e.panels?.[n]) throw Error(`dockview: serialized group ${t.id} is missing panel state for ${n}`);
			if (this.panels.some((e) => e.id === n)) throw Error(`dockview: panel with id ${n} already exists`);
		}
	}
	_doAddGroupFromJSON(e, t) {
		let { id: n, locked: r, hideHeader: i, headerPosition: a, constraints: o, activeView: s, tabGroups: c } = e.group;
		if (t && (t.direction ?? "within") === "within") {
			let n = this.resolveReferenceGroup(t);
			if (n) return this.mergeGroupFromJSON(e, n, t);
		}
		let l = {
			id: n,
			locked: r ?? !1,
			hideHeader: !!i,
			headerPosition: a,
			constraints: o,
			initialWidth: t?.initialWidth,
			initialHeight: t?.initialHeight,
			skipSetActive: !0
		}, u = this.addEmptyGroupAt(l, t), d;
		try {
			d = this.deserializePanels(e, u);
		} catch (e) {
			throw this.doRemoveGroup(u, { skipActive: !0 }), e;
		}
		for (let e of d) u.model.openPanel(e, {
			skipSetActive: e.id !== s,
			skipSetGroupActive: !0
		});
		return c && c.length > 0 && u.model.restoreTabGroups(c), !u.activePanel && u.panels.length > 0 && u.model.openPanel(u.panels[u.panels.length - 1], { skipSetGroupActive: !0 }), t?.skipSetActive || this.doSetGroupAndPanelActive(u), u;
	}
	addEmptyGroupAt(e, t) {
		if (t !== void 0 && (Nn(t) || Pn(t) || typeof t.direction == "string")) return this._doAddGroup(V(V({}, t), e));
		let n = this.createGroup(e);
		return this.doAddGroup(n), n;
	}
	deserializePanels(e, t) {
		let n = [];
		try {
			for (let r of e.group.views) n.push(this._deserializer.fromJSON(e.panels[r], t));
		} catch (e) {
			for (let e of n) e.dispose();
			throw e;
		}
		return n;
	}
	resolveReferenceGroup(e) {
		if (Nn(e)) {
			let t = typeof e.referencePanel == "string" ? e.referencePanel : e.referencePanel.id, n = this.getGroupPanel(t);
			if (!n) throw Error(`dockview: reference panel ${t} does not exist`);
			return n.group;
		}
		if (Pn(e)) {
			let t = typeof e.referenceGroup == "string" ? e.referenceGroup : e.referenceGroup.id, n = this.getPanel(t);
			if (!n) throw Error(`dockview: reference group ${t} does not exist`);
			return n;
		}
	}
	mergeGroupFromJSON(e, t, n) {
		let { activeView: r } = e.group, i = n.index, a = this.deserializePanels(e, t), o = i;
		for (let e of a) o = t.model.openPanel(e, {
			index: o,
			skipSetActive: e.id !== r,
			skipSetGroupActive: !0
		}) + 1;
		return n.skipSetActive || this.doSetGroupAndPanelActive(t), t;
	}
	_doAddGroup(e) {
		if (e) {
			let t;
			if (Nn(e)) {
				let n = typeof e.referencePanel == "string" ? this.panels.find((t) => t.id === e.referencePanel) : e.referencePanel, r = typeof e.referencePanel == "string" ? e.referencePanel : e.referencePanel?.id;
				if (!n) throw Error(`dockview: reference panel ${r} does not exist`);
				if (t = this.findGroup(n), !t) throw Error(`dockview: reference group for reference panel ${r} does not exist`);
			} else if (Pn(e)) {
				if (t = typeof e.referenceGroup == "string" ? this._groups.get(e.referenceGroup)?.value : e.referenceGroup, !t) {
					let t = typeof e.referenceGroup == "string" ? e.referenceGroup : e.referenceGroup?.id;
					throw Error(`dockview: reference group ${t} does not exist`);
				}
			} else {
				let t = this.orthogonalize(Nt(e.direction), e);
				return e.skipSetActive || this.doSetGroupAndPanelActive(t), t;
			}
			let n = st(e.direction || "within");
			if (t.api.location.type === "edge") throw Error(`dockview: cannot add a group relative to edge group ${t.id}; edge groups cannot be split`);
			let r = this.getGridviewForGroup(t), i = R(t.element), a = z(r.orientation, i, n), o = this.orientationAtLocation(a, r) === "VERTICAL" ? e.initialHeight : e.initialWidth, s = this.createGroupAtLocation(a, o, e, r);
			return e.skipSetActive || this.doSetGroupAndPanelActive(s), s;
		}
		{
			let t = this.createGroup(e);
			return this.doAddGroup(t), this.doSetGroupAndPanelActive(t), t;
		}
	}
	removeGroup(e, t) {
		this.mutation("remove", () => this.doRemoveGroup(e, t));
	}
	detachFromNestedWindow(e) {
		let t = this._floatingGroupService?.findByGroup(e);
		if (t) {
			let n = this.nestedWindowMembers(e);
			return n.length <= 1 ? !1 : (t.gridview.remove(e), t.group === e && t.setAnchorGroup(n.find((t) => t !== e)), !0);
		}
		let n = this._popoutWindowService?.findByGroup(e);
		if (n) {
			let t = this.nestedWindowMembers(e);
			return t.length <= 1 ? !1 : (n.gridview.remove(e), n.popoutGroup === e && n.setAnchorGroup(t.find((t) => t !== e)), !0);
		}
		return !1;
	}
	disposeGroupRecord(e) {
		e.dispose(), this._groups.delete(e.id), this._onDidRemoveGroup.fire(e);
	}
	activateFallbackGroupIfRemoved(e, t) {
		if (!t && this._activeGroup === e) {
			let e = Array.from(this._groups.values());
			this.doSetGroupAndPanelActive(e.length > 0 ? e[0].value : void 0);
		}
	}
	doRemoveGroup(e, t) {
		if (this._edgeGroupService?.includes(e)) return e;
		let n = [...e.panels];
		if (!t?.skipDispose) for (let e of n) this.removePanel(e, {
			removeEmptyGroup: !1,
			skipDispose: t?.skipDispose ?? !1
		});
		let r = this.activePanel;
		if (e.api.location.type === "floating") {
			let n = this._floatingGroupService?.findByGroup(e);
			if (!n) throw Error("dockview: failed to find floating group");
			return this.detachFromNestedWindow(e) ? (t?.skipDispose ? e.model.location = { type: "grid" } : this.disposeGroupRecord(e), this.activateFallbackGroupIfRemoved(e, t?.skipActive), e) : (t?.skipDispose || this.disposeGroupRecord(e), n.dispose(), this.activateFallbackGroupIfRemoved(e, t?.skipActive), e);
		}
		if (e.api.location.type === "popout") {
			var i;
			let n = this._popoutWindowService?.findByGroup(e);
			if (!n) throw Error("dockview: failed to find popout group");
			if (this.detachFromNestedWindow(e)) return t?.skipDispose ? e.model.location = { type: "grid" } : this.disposeGroupRecord(e), this.activateFallbackGroupIfRemoved(e, t?.skipActive), e;
			if (!t?.skipDispose) {
				if (!t?.skipPopoutAssociated) {
					let e = n.referenceGroup ? this.getPanel(n.referenceGroup) : void 0;
					e?.panels.length === 0 && (this.closeEmptyGroups || !e.api.isVisible) && this.removeGroup(e);
				}
				n.popoutGroup.dispose(), this._groups.delete(e.id), this._onDidRemoveGroup.fire(e);
			}
			(i = this._popoutWindowService) == null || i.remove(n);
			let r = n.disposable.dispose();
			return !t?.skipPopoutReturn && r && (this.doAddGroup(r, [0]), this.doSetGroupAndPanelActive(r)), this.activateFallbackGroupIfRemoved(e, t?.skipActive), n.popoutGroup;
		}
		if (!this.gridview.element.contains(e.element)) return t?.skipDispose || (this._groups.get(e.id)?.disposable.dispose(), this.disposeGroupRecord(e)), this.activateFallbackGroupIfRemoved(e, t?.skipActive), e;
		let a = super.doRemoveGroup(e, t);
		return t?.skipActive || this.activePanel !== r && this.fireActivePanelChange(this.activePanel), a;
	}
	debouncedUpdateAllPositions() {
		this._updatePositionsFrameId !== void 0 && cancelAnimationFrame(this._updatePositionsFrameId), this._updatePositionsFrameId = requestAnimationFrame(() => {
			this._updatePositionsFrameId = void 0, this.overlayRenderContainer.updateAllPositions();
			for (let e of this._popoutWindowService?.entries ?? []) e.overlayRenderContainer.updateAllPositions();
		});
	}
	movingLock(e) {
		let t = this._moving;
		try {
			return this._moving = !0, e();
		} finally {
			this._moving = t;
		}
	}
	mutation(e, t) {
		let n = this.openMutation(e);
		this._syncMutationDepth++;
		try {
			return t();
		} finally {
			this._syncMutationDepth--, this._syncMutationDepth === 0 && this.releaseDisposedActiveGroup(), n();
		}
	}
	mutationAsync(e, t) {
		var n = this;
		return je(function* () {
			let r = n.openMutation(e);
			try {
				return yield t();
			} finally {
				r();
			}
		})();
	}
	openMutation(e) {
		let t = this._origin;
		return this._mutationDepth === 0 && this._onWillMutateLayout.fire({
			kind: e,
			origin: t
		}), this._mutationDepth++, () => {
			this._mutationDepth--, this._mutationDepth === 0 && (this.releaseDisposedActiveGroup(), this.flushLocationChanges(), this._onDidMutateLayout.fire({
				kind: e,
				origin: t
			}));
		};
	}
	releaseDisposedActiveGroup() {
		!this.isDisposed && this._activeGroup?.model.isDisposed && this.activateFallbackGroupIfRemoved(this._activeGroup);
	}
	deferLocationChange(e, t) {
		this._mutationDepth === 0 ? t() : this._pendingLocationChanges.set(e, t);
	}
	flushLocationChanges() {
		if (this._pendingLocationChanges.size === 0) return;
		let e = Array.from(this._pendingLocationChanges.values());
		this._pendingLocationChanges.clear();
		for (let t of e) t();
	}
	currentOrigin() {
		return this._origin;
	}
	withOrigin(e, t) {
		if (this._originDepth > 0 || this._mutationDepth > 0) return t();
		let n = this._origin;
		this._origin = e, this._originDepth++;
		try {
			return t();
		} finally {
			this._originDepth--, this._origin = n;
		}
	}
	fireActivePanelChange(e) {
		this._onDidActivePanelChange.fire({
			panel: e,
			origin: this._origin
		});
	}
	fireDidMovePanel(e, t) {
		this._onDidMovePanel.fire({
			panel: e,
			from: t,
			to: e.group,
			at: e.group.model.tabStripTargetOf(e.id)
		});
	}
	moveGroupOrPanel(e) {
		let t = cr(e.to.at);
		t !== void 0 && this.validateTabGroupPlacement(e.to.group, !e.to.position || e.to.position === "center", t), this.mutation("move", () => this._doMoveGroupOrPanel(e));
	}
	validateTabGroupPlacement(e, t, n) {
		let r = typeof n == "string" ? n : n.id;
		if (!t) throw Error("dockview: a tab group can only be given when placing a panel within a group");
		if (!e.model.getTabGroups().some((e) => e.id === r)) throw Error(`dockview: tab group ${r} does not exist in group ${e.id}`);
	}
	movePanelIntoGroup(e, t, n) {
		let r = e.to.group, i = sr(e.to);
		if (t === r) {
			let a = t.panels.find((e) => e.id === n);
			if (!a) throw Error(`dockview: No panel with id ${n}`);
			this.movingLock(() => t.model.movePanel(a, {
				at: i,
				skipSetActive: e.skipSetActive
			})), e.skipSetActive || this.doSetGroupAndPanelActive(r), this.fireDidMovePanel(a, t);
			return;
		}
		let a = this.movingLock(() => t.model.removePanel(n, {
			skipSetActive: !1,
			skipSetActiveGroup: !0
		}));
		if (!a) throw Error(`dockview: No panel with id ${n}`);
		!this.keepEmptyGroups(e) && t.model.size === 0 && this.doRemoveGroup(t, { skipActive: !0 });
		let o = r.model.size === 0;
		this.movingLock(() => r.model.openPanel(a, {
			at: i,
			skipSetActive: (e.skipSetActive ?? !1) && !o,
			skipSetGroupActive: !0
		})), e.skipSetActive || this.doSetGroupAndPanelActive(r), this.fireDidMovePanel(a, t);
	}
	_doMoveGroupOrPanel(e) {
		let t = e.to.group, n = e.from.groupId, r = e.from.panelId, i = e.to.position, a = e.to.index ?? lr(e.to.at), o = n ? this._groups.get(n)?.value : void 0;
		if (!o) throw Error(`dockview: Failed to find group id ${n}`);
		if (r === void 0) e.from.tabGroupId ? this.moveTabGroupToGroup({
			sourceGroup: o,
			tabGroupId: e.from.tabGroupId,
			destinationGroup: t,
			destinationTarget: i,
			destinationIndex: a,
			skipSetActive: e.skipSetActive,
			keepEmptyGroups: e.keepEmptyGroups
		}) : this.moveGroup({
			from: { group: o },
			to: {
				group: t,
				position: i
			},
			skipSetActive: e.skipSetActive
		});
		else if (!i || i === "center") this.movePanelIntoGroup(e, o, r);
		else {
			let n = this.getGridviewForGroup(t), a = R(t.element), s = z(n.orientation, a, i);
			if (o.size < 2 && !this.keepEmptyGroups(e)) {
				if (o === t) return;
				let [e, c] = j(s);
				if (o.api.location.type === "grid" && n === this.gridview) {
					let [n, i] = j(R(o.element));
					if ((this.options.dropSizing !== "distribute" || o === t) && Le(n, e)) {
						this.gridview.moveView(n, i, c), this.fireDidMovePanel(this.getGroupPanel(r), o);
						return;
					}
				}
				if (o.api.location.type === "popout" && this.nestedWindowMembers(o).length <= 1) {
					let e = this._popoutWindowService?.findByGroup(o);
					if (!e) return;
					let a = this.movingLock(() => e.popoutGroup.model.removePanel(e.popoutGroup.panels[0], {
						skipSetActive: !0,
						skipSetActiveGroup: !0
					}));
					this.doRemoveGroup(o, { skipActive: !0 });
					let s = z(n.orientation, R(t.element), i), c = this.createGroupAtLocation(s, this.sizingForDrop(R(t.element)), void 0, n);
					this.movingLock(() => c.model.openPanel(a, { skipSetActive: !0 })), this.doSetGroupAndPanelActive(c), this.fireDidMovePanel(this.getGroupPanel(r), o);
					return;
				}
				if (o.api.location.type === "edge") {
					let e = this.movingLock(() => o.model.removePanel(r, {
						skipSetActive: !1,
						skipSetActiveGroup: !0
					}));
					if (!e) throw Error(`dockview: No panel with id ${r}`);
					let t = this.createGroupAtLocation(s, this.sizingForDrop(a), void 0, n);
					this.movingLock(() => t.model.openPanel(e, { skipSetGroupActive: !0 })), this.doSetGroupAndPanelActive(t), this.fireDidMovePanel(e, o);
					return;
				}
				let l = this.movingLock(() => this.doRemoveGroup(o, {
					skipActive: !0,
					skipDispose: !0
				})), u = R(t.element), d = z(n.orientation, u, i);
				this.movingLock(() => this.doAddGroup(l, d, this.sizingForDrop(u), n)), this.setGroupLocationForRoot(l, n), this.doSetGroupAndPanelActive(l), this.fireDidMovePanel(this.getGroupPanel(r), o);
			} else {
				let e = this.movingLock(() => o.model.removePanel(r, {
					skipSetActive: !1,
					skipSetActiveGroup: !0
				}));
				if (!e) throw Error(`dockview: No panel with id ${r}`);
				let t = z(n.orientation, a, i), s = this.createGroupAtLocation(t, this.sizingForDrop(a), void 0, n);
				this.movingLock(() => s.model.openPanel(e, { skipSetGroupActive: !0 })), this.doSetGroupAndPanelActive(s), this.fireDidMovePanel(e, o);
			}
		}
	}
	moveTabGroupToGroup(e) {
		let { sourceGroup: t, tabGroupId: n, destinationGroup: r, destinationTarget: i, destinationIndex: a } = e, o = t.model.getTabGroups().find((e) => e.id === n);
		if (!o || o.panelIds.length === 0) return;
		let s = o.label, c = o.color, l = o.collapsed, u = o.componentParams, d = [...o.panelIds], f = i && i !== "center" ? R(r.element) : void 0, p = this.movingLock(() => d.map((e) => t.model.removePanel(e, {
			skipSetActive: !1,
			skipSetActiveGroup: !0
		})).filter((e) => e !== void 0));
		if (p.length === 0) return;
		let m = (r) => {
			this.movingLock(() => {
				let e = a;
				for (let t of p) e = r.model.openPanel(t, {
					index: e,
					skipSetActive: !0,
					skipSetGroupActive: !0
				}) + 1;
			});
			let i = r.model.getTabGroups().some((e) => e.id === n), o = r.model.createTabGroup({
				id: i ? void 0 : n,
				label: s,
				color: c,
				collapsed: l,
				componentParams: u
			});
			for (let e of p) r.model.addPanelToTabGroup(o.id, e.id);
			e.skipSetActive || this.doSetGroupAndPanelActive(r);
			for (let e of p) this.fireDidMovePanel(e, t);
		}, h;
		if (!i || i === "center" || !f) h = r;
		else {
			let e = this.getGridviewForGroup(r), t = z(e.orientation, f, i);
			h = this.createGroupAtLocation(t, this.sizingForDrop(f), void 0, e);
		}
		!this.keepEmptyGroups(e) && t.model.size === 0 && t !== h && this.doRemoveGroup(t, { skipActive: !0 }), m(h);
	}
	moveGroup(e) {
		this.mutation("move", () => this._doMoveGroup(e));
	}
	maximizeGroup(e) {
		this.mutation("maximize", () => super.maximizeGroup(e));
	}
	exitMaximizedGroup() {
		this.mutation("maximize", () => super.exitMaximizedGroup());
	}
	_doMoveGroup(e) {
		let t = e.from.group, n = e.to.group, r = e.to.position;
		if (t === n) return;
		let i = t, a;
		if (r === "center") {
			let r = t.activePanel, i = t.model.getTabGroups().map((e) => ({
				label: e.label,
				color: e.color,
				collapsed: e.collapsed,
				componentParams: e.componentParams,
				panelIds: [...e.panelIds]
			})), o = this.movingLock(() => [...t.panels].map((e) => t.model.removePanel(e.id, { skipSetActive: !0 })));
			t?.model.size === 0 && this.doRemoveGroup(t, { skipActive: !0 }), this.movingLock(() => {
				for (let e of o) n.model.openPanel(e, {
					skipSetActive: e !== r,
					skipSetGroupActive: !0
				});
			}), a = o;
			for (let e of i) {
				let t = n.model.createTabGroup({
					label: e.label,
					color: e.color,
					collapsed: e.collapsed,
					componentParams: e.componentParams
				});
				for (let r of e.panelIds) n.model.addPanelToTabGroup(t.id, r);
			}
			e.skipSetActive === !0 && this.activePanel || this.doSetGroupAndPanelActive(n);
		} else {
			let e = (() => {
				if (t.api.location.type === "edge" || n.api.location.type === "edge") return !1;
				let e = this.getGridviewForGroup(t);
				if (e !== this.getGridviewForGroup(n)) return !1;
				let i, a;
				try {
					i = R(t.element), a = R(n.element);
				} catch {
					return !1;
				}
				return i.length === 0 || a.length === 0 ? !1 : Le(j(i)[0], j(a)[0]) && et(e.orientation, a) === $e(r);
			})();
			if (t.api.location.type === "edge") {
				let e = t.activePanel, n = t.model.getTabGroups().map((e) => ({
					label: e.label,
					color: e.color,
					collapsed: e.collapsed,
					componentParams: e.componentParams,
					panelIds: [...e.panelIds]
				})), r = this.movingLock(() => [...t.panels].map((e) => t.model.removePanel(e.id, { skipSetActive: !0 })));
				i = this.createGroup(), this._onDidAddGroup.fire(i), this.movingLock(() => {
					for (let t of r) i.model.openPanel(t, {
						skipSetActive: t !== e,
						skipSetGroupActive: !0
					});
				});
				for (let e of n) {
					let t = i.model.createTabGroup({
						label: e.label,
						color: e.color,
						collapsed: e.collapsed,
						componentParams: e.componentParams
					});
					for (let n of e.panelIds) i.model.addPanelToTabGroup(t.id, n);
				}
			} else switch (t.api.location.type) {
				case "grid":
					this.gridview.removeView(R(t.element));
					break;
				case "floating": {
					let e = this._floatingGroupService?.findByGroup(t);
					if (!e) throw Error("dockview: failed to find floating group");
					this.detachFromNestedWindow(t) || e.dispose();
					break;
				}
				case "popout": {
					var o;
					let e = this._popoutWindowService?.findByGroup(t);
					if (!e) throw Error("dockview: failed to find popout group");
					if (this.detachFromNestedWindow(t)) break;
					if ((o = this._popoutWindowService) == null || o.remove(e), e.referenceGroup) {
						let t = this.getPanel(e.referenceGroup);
						t && !t.api.isVisible && this.doRemoveGroup(t, { skipActive: !0 });
					}
					e.window.dispose();
					break;
				}
			}
			if (n.api.location.type === "grid" || n.api.location.type === "floating" || n.api.location.type === "popout") {
				let a = this.getGridviewForGroup(n), o = R(n.element), s = z(a.orientation, o, r), c;
				c = e && this.options.dropSizing !== "distribute" ? $e(r) === "HORIZONTAL" ? t.api.width : t.api.height : this.sizingForDrop(o), a.addView(i, c, s), this.setGroupLocationForRoot(i, a);
			}
		}
		if ((a ?? i.panels).forEach((e) => {
			this.fireDidMovePanel(e, t);
		}), this.debouncedUpdateAllPositions(), e.skipSetActive === !1) {
			let e = n ?? t;
			this.doSetGroupAndPanelActive(e);
		} else i !== t && e.skipSetActive !== !0 && this.doSetGroupAndPanelActive(i);
	}
	doSetGroupActive(e) {
		super.doSetGroupActive(e);
		let t = this.activePanel;
		!this._moving && t !== this._onDidActivePanelChange.value?.panel && this.fireActivePanelChange(t);
	}
	doSetGroupAndPanelActive(e) {
		super.doSetGroupActive(e);
		let t = this.activePanel;
		e && this.hasMaximizedGroup() && !this.isMaximizedGroup(e) && this.exitMaximizedGroup(), !this._moving && t !== this._onDidActivePanelChange.value?.panel && this.fireActivePanelChange(t);
	}
	getNextGroupId() {
		let e = this.options.groupIdGenerator;
		if (!e) {
			let e = this.nextGroupId.next();
			for (; this._groups.has(e);) e = this.nextGroupId.next();
			return e;
		}
		for (let t = 0; t < ea; t++) {
			let t = e();
			if (typeof t != "string" || t.length === 0) throw TypeError("dockview: groupIdGenerator must return a non-empty string");
			if (!this._groups.has(t)) return t;
		}
		throw Error(`dockview: groupIdGenerator returned an id already in use ${ea} times in a row`);
	}
	createGroup(e) {
		e ??= {};
		let t = e?.id;
		t && this._groups.has(e.id) && (console.warn(`dockview: Duplicate group id ${e?.id}. reassigning group id to avoid errors`), t = void 0), t ||= this.getNextGroupId();
		let n = new vr(this, t, e);
		if (n.init({
			params: {},
			accessor: this
		}), !this._groups.has(n.id)) {
			let e = new h(n.model.onTabDragStart((e) => {
				var t;
				(t = this._advancedDnDService) == null || t.dispatchWillDragPanel(e);
			}), n.model.onGroupDragStart((e) => {
				var t;
				(t = this._advancedDnDService) == null || t.dispatchWillDragGroup(e);
			}), n.model.onMove((e) => {
				let { groupId: t, itemId: r, target: i, tabGroupId: a, at: o } = e;
				this.moveGroupOrPanel({
					from: {
						groupId: t,
						panelId: r,
						tabGroupId: a
					},
					to: {
						group: n,
						position: i,
						at: o
					}
				});
			}), n.model.onDidDrop((e) => {
				this._onDidDrop.fire(e);
			}), n.model.onWillDrop((e) => {
				var t;
				(t = this._advancedDnDService) == null || t.dispatchWillDrop(e);
			}), n.model.onWillShowOverlay((e) => {
				var t;
				this.options.disableDnd ? e.preventDefault() : (t = this._advancedDnDService) == null || t.dispatchWillShowOverlay(e);
			}), n.model.onUnhandledDragOver((e) => {
				this._onUnhandledDragOver.fire(e);
			}), n.model.onDidAddPanel((e) => {
				this._moving || this._onDidAddPanel.fire(e.panel);
			}), n.model.onDidRemovePanel((e) => {
				this._moving || this._onDidRemovePanel.fire(e.panel);
			}), n.model.onDidActivePanelChange((e) => {
				this._moving || e.panel === this.activePanel && this._onDidActivePanelChange.value?.panel !== e.panel && this.fireActivePanelChange(e.panel);
			}), n.model.onDidPanelTitleChange(() => {
				this._bufferOnDidLayoutChange.fire("panelTitle");
			}), n.model.onDidPanelParametersChange(() => {
				this._bufferOnDidLayoutChange.fire("panelParameters");
			}));
			this._groups.set(n.id, {
				value: n,
				disposable: e
			});
		}
		return n.initialize(), n;
	}
	createPanel(e, t) {
		let n = e.component, r = e.tabComponent ?? this.options.defaultTabComponent, i = new Sr(this, e.id, n, r), a = new K(e.id, n, r, this, this._api, t, i, {
			renderer: e.renderer,
			minimumWidth: e.minimumWidth,
			minimumHeight: e.minimumHeight,
			maximumWidth: e.maximumWidth,
			maximumHeight: e.maximumHeight
		});
		return a.init({
			title: e.title ?? e.id,
			params: e?.params ?? {}
		}), a;
	}
	sizingForDrop(e) {
		return this.options.dropSizing === "distribute" ? P.Distribute : P.Split(e.length === 0 ? 0 : e[e.length - 1]);
	}
	createGroupAtLocation(e, t, n, r = this.gridview) {
		let i = this.createGroup(n);
		return this.doAddGroup(i, e, t, r), this.setGroupLocationForRoot(i, r), i;
	}
	setGroupLocationForRoot(e, t) {
		let n = this._popoutWindowService?.entries.find((e) => e.gridview === t);
		n ? (e.model.renderContainer !== n.overlayRenderContainer && (e.model.renderContainer = n.overlayRenderContainer), e.model.dropTargetContainer = n.dropTargetContainer, e.model.location = {
			type: "popout",
			getWindow: n.getWindow,
			popoutUrl: n.popoutUrl
		}) : (e.model.renderContainer !== this.overlayRenderContainer && (e.model.renderContainer = this.overlayRenderContainer), e.model.dropTargetContainer = this.rootDropTargetContainer, e.model.location = t === this.gridview ? { type: "grid" } : { type: "floating" });
	}
	getGridviewForGroup(e) {
		let t = this._floatingGroupService?.findByGroup(e);
		if (t) return t.gridview;
		let n = this._popoutWindowService?.findByGroup(e);
		return n ? n.gridview : this.gridview;
	}
	nestedWindowMembers(e) {
		let t = this.getGridviewForGroup(e);
		return t === this.gridview ? [] : this.groups.filter((e) => t.element.contains(e.element));
	}
	findGroup(e) {
		return Array.from(this._groups.values()).find((t) => t.value.model.containsPanel(e))?.value;
	}
	orientationAtLocation(e, t = this.gridview) {
		let n = t.orientation;
		return e.length % 2 == 1 ? n : B(n);
	}
	updateTheme() {
		var e, t;
		let n = this._options.theme ?? yr;
		(e = this._shellThemeClassnames) == null || e.setClassNames(n.className);
		let r = n.gap ?? 0;
		this.gridview.margin = r;
		for (let e of this.nestedGridviews()) e.margin = r;
		if ((t = this._shellManager) == null || t.updateTheme(r, n.edgeGroupCollapsedSize ?? 35), n.dndOverlayBorder === void 0) {
			var i;
			this.element.style.removeProperty("--dv-drag-over-border"), (i = this._shellManager) == null || i.element.style.removeProperty("--dv-drag-over-border");
		} else {
			var a;
			this.element.style.setProperty("--dv-drag-over-border", n.dndOverlayBorder), (a = this._shellManager) == null || a.element.style.setProperty("--dv-drag-over-border", n.dndOverlayBorder);
		}
		n.dndOverlayMounting === "absolute" ? this.rootDropTargetContainer.disabled = !1 : this.rootDropTargetContainer.disabled = !0;
		let o = (n.tabGroupIndicator ?? "wrap") === "none";
		k(this.element, "dv-tab-group-indicator-none", o), this._shellManager && k(this._shellManager.element, "dv-tab-group-indicator-none", o);
		for (let e of this.groups) e.model.updateTabGroups();
	}
}, na = class extends ct {
	get orientation() {
		return this.gridview.orientation;
	}
	set orientation(e) {
		this.gridview.orientation = e;
	}
	get options() {
		return this._options;
	}
	get deserializer() {
		return this._deserializer;
	}
	set deserializer(e) {
		this._deserializer = e;
	}
	constructor(e, t) {
		super(e, {
			proportionalLayout: t.proportionalLayout ?? !0,
			orientation: t.orientation,
			styles: t.hideBorders ? { separatorBorder: "transparent" } : void 0,
			disableAutoResizing: t.disableAutoResizing,
			className: t.className
		}), this._onDidLayoutfromJSON = new C(), this.onDidLayoutFromJSON = this._onDidLayoutfromJSON.event, this._onDidRemoveGroup = new C(), this.onDidRemoveGroup = this._onDidRemoveGroup.event, this._onDidAddGroup = new C(), this.onDidAddGroup = this._onDidAddGroup.event, this._onDidActiveGroupChange = new C(), this.onDidActiveGroupChange = this._onDidActiveGroupChange.event, this._options = t, this.addDisposables(this._onDidAddGroup, this._onDidRemoveGroup, this._onDidActiveGroupChange, this.onDidAdd((e) => {
			this._onDidAddGroup.fire(e);
		}), this.onDidRemove((e) => {
			this._onDidRemoveGroup.fire(e);
		}), this.onDidActiveChange((e) => {
			this._onDidActiveGroupChange.fire(e);
		})), this.layoutFromElement();
	}
	updateOptions(e) {
		super.updateOptions(e);
		let t = typeof e.orientation == "string" && this.gridview.orientation !== e.orientation;
		this._options = V(V({}, this.options), e), t && (this.gridview.orientation = e.orientation), this.layout(this.gridview.width, this.gridview.height, !0);
	}
	removePanel(e) {
		this.removeGroup(e);
	}
	toJSON() {
		return {
			grid: this.gridview.serialize(),
			activePanel: this.activeGroup?.id
		};
	}
	setVisible(e, t) {
		this.gridview.setViewVisible(R(e.element), t);
	}
	setActive(e) {
		this._groups.forEach((t, n) => {
			t.value.setActive(e === t.value);
		});
	}
	focus() {
		var e;
		(e = this.activeGroup) == null || e.focus();
	}
	fromJSON(e) {
		this.clear();
		let { grid: t, activePanel: n } = e;
		try {
			let e = [], r = this.width, i = this.height;
			if (this.gridview.deserialize(t, { fromJSON: (t) => {
				let { data: n } = t, r = this.options.createComponent({
					id: n.id,
					name: n.component
				});
				return e.push(() => r.init({
					params: n.params,
					minimumWidth: n.minimumWidth,
					maximumWidth: n.maximumWidth,
					minimumHeight: n.minimumHeight,
					maximumHeight: n.maximumHeight,
					priority: n.priority,
					snap: !!n.snap,
					accessor: this,
					isVisible: t.visible
				})), this._onDidAddGroup.fire(r), this.registerPanel(r), r;
			} }), this.layout(r, i, !0), e.forEach((e) => e()), typeof n == "string") {
				let e = this.getPanel(n);
				e && this.doSetGroupActive(e);
			}
		} catch (e) {
			for (let e of this.groups) e.dispose(), this._groups.delete(e.id), this._onDidRemoveGroup.fire(e);
			throw this.clear(), e;
		}
		this._onDidLayoutfromJSON.fire();
	}
	clear() {
		let e = this.activeGroup, t = Array.from(this._groups.values());
		for (let e of t) e.disposable.dispose(), this.doRemoveGroup(e.value, { skipActive: !0 });
		e && this.doSetGroupActive(void 0), this.gridview.clear();
	}
	movePanel(e, t) {
		let n = this._groups.get(t.reference)?.value;
		if (!n) throw Error(`reference group ${t.reference} does not exist`);
		let r = st(t.direction);
		if (r === "center") throw Error(`${r} not supported as an option`);
		let i = R(n.element), a = z(this.gridview.orientation, i, r), o = this.gridview.remove(e);
		this.doAddGroup(o, a, t.size);
	}
	addPanel(e) {
		let t = e.location ?? [0];
		if (e.position?.referencePanel) {
			let n = this._groups.get(e.position.referencePanel)?.value;
			if (!n) throw Error(`reference group ${e.position.referencePanel} does not exist`);
			let r = st(e.position.direction);
			if (r === "center") throw Error(`${r} not supported as an option`);
			{
				let e = R(n.element);
				t = z(this.gridview.orientation, e, r);
			}
		}
		let n = this.options.createComponent({
			id: e.id,
			name: e.component
		});
		return n.init({
			params: e.params ?? {},
			minimumWidth: e.minimumWidth,
			maximumWidth: e.maximumWidth,
			minimumHeight: e.minimumHeight,
			maximumHeight: e.maximumHeight,
			priority: e.priority,
			snap: !!e.snap,
			accessor: this,
			isVisible: !0
		}), this.doAddGroup(n, t, e.size), this.registerPanel(n), this.doSetGroupActive(n), n;
	}
	registerPanel(e) {
		let t = new h(e.api.onDidFocusChange((t) => {
			t.isFocused && this._groups.forEach((t) => {
				let n = t.value;
				n.setActive(n === e);
			});
		}));
		this._groups.set(e.id, {
			value: e,
			disposable: t
		});
	}
	moveGroup(e, t, n) {
		let r = this.getPanel(t);
		if (!r) throw Error("invalid operation");
		let i = R(e.element), [a, o] = j(z(this.gridview.orientation, i, n)), [s, c] = j(R(r.element));
		if (Le(s, a)) {
			this.gridview.moveView(s, c, o);
			return;
		}
		let l = this.doRemoveGroup(r, {
			skipActive: !0,
			skipDispose: !0
		}), u = R(e.element), d = z(this.gridview.orientation, u, n);
		this.doAddGroup(l, d);
	}
	removeGroup(e) {
		super.removeGroup(e);
	}
	dispose() {
		super.dispose(), this._onDidLayoutfromJSON.dispose();
	}
}, ra = class extends at {
	get panels() {
		return this.splitview.getViews();
	}
	get options() {
		return this._options;
	}
	get length() {
		return this._panels.size;
	}
	get orientation() {
		return this.splitview.orientation;
	}
	get splitview() {
		return this._splitview;
	}
	set splitview(e) {
		this._splitview && this._splitview.dispose(), this._splitview = e, this._splitviewChangeDisposable.value = new h(this._splitview.onDidSashEnd(() => {
			this._onDidLayoutChange.fire({ reasons: /* @__PURE__ */ new Set(["geometry"]) });
		}), this._splitview.onDidAddView((e) => this._onDidAddView.fire(e)), this._splitview.onDidRemoveView((e) => this._onDidRemoveView.fire(e)));
	}
	get minimumSize() {
		return this.splitview.minimumSize;
	}
	get maximumSize() {
		return this.splitview.maximumSize;
	}
	get height() {
		return this.splitview.orientation === "HORIZONTAL" ? this.splitview.orthogonalSize : this.splitview.size;
	}
	get width() {
		return this.splitview.orientation === "HORIZONTAL" ? this.splitview.size : this.splitview.orthogonalSize;
	}
	constructor(e, t) {
		super(document.createElement("div"), t.disableAutoResizing), this._splitviewChangeDisposable = new g(), this._panels = /* @__PURE__ */ new Map(), this._onDidLayoutfromJSON = new C(), this.onDidLayoutFromJSON = this._onDidLayoutfromJSON.event, this._onDidAddView = new C(), this.onDidAddView = this._onDidAddView.event, this._onDidRemoveView = new C(), this.onDidRemoveView = this._onDidRemoveView.event, this._onDidLayoutChange = new C(), this.onDidLayoutChange = this._onDidLayoutChange.event, this.element.style.height = "100%", this.element.style.width = "100%", this._classNames = new xe(this.element), this._classNames.setClassNames(t.className ?? ""), e.appendChild(this.element), this._options = t, this.splitview = new F(this.element, t), this.addDisposables(this._onDidAddView, this._onDidLayoutfromJSON, this._onDidRemoveView, this._onDidLayoutChange), this.layoutFromElement();
	}
	updateOptions(e) {
		if ("className" in e && this._classNames.setClassNames(e.className ?? ""), "disableAutoResizing" in e && (this.disableResizing = e.disableAutoResizing ?? !1), typeof e.orientation == "string" && e.orientation !== this.splitview.orientation) {
			this.splitview.orientation = e.orientation;
			for (let t of this.panels) t.orientation = e.orientation;
		}
		this._options = V(V({}, this.options), e), this.splitview.layout(this.splitview.size, this.splitview.orthogonalSize);
	}
	focus() {
		var e;
		(e = this._activePanel) == null || e.focus();
	}
	movePanel(e, t) {
		this.splitview.moveView(e, t);
	}
	setVisible(e, t) {
		let n = this.panels.indexOf(e);
		this.splitview.setViewVisible(n, t);
	}
	setActive(e, t) {
		this._activePanel = e, this.panels.filter((t) => t !== e).forEach((e) => {
			e.api._onDidActiveChange.fire({ isActive: !1 }), t || e.focus();
		}), e.api._onDidActiveChange.fire({ isActive: !0 }), t || e.focus();
	}
	removePanel(e, t) {
		let n = this._panels.get(e.id);
		if (!n) throw Error(`unknown splitview panel ${e.id}`);
		n.dispose(), this._panels.delete(e.id);
		let r = this.panels.indexOf(e);
		this.splitview.removeView(r, t).dispose();
		let i = this.panels;
		i.length > 0 && this.setActive(i[i.length - 1]);
	}
	getPanel(e) {
		return this.panels.find((t) => t.id === e);
	}
	addPanel(e) {
		if (this._panels.has(e.id)) throw Error(`panel ${e.id} already exists`);
		let t = this.options.createComponent({
			id: e.id,
			name: e.component
		});
		t.orientation = this.splitview.orientation, t.init({
			params: e.params ?? {},
			minimumSize: e.minimumSize,
			maximumSize: e.maximumSize,
			snap: e.snap,
			priority: e.priority,
			accessor: this
		});
		let n = typeof e.size == "number" ? e.size : P.Distribute, r = typeof e.index == "number" ? e.index : void 0;
		return this.splitview.addView(t, n, r), this.doAddView(t), this.setActive(t), t;
	}
	layout(e, t) {
		let [n, r] = this.splitview.orientation === "HORIZONTAL" ? [e, t] : [t, e];
		this.splitview.layout(n, r);
	}
	doAddView(e) {
		let t = e.api.onDidFocusChange((t) => {
			t.isFocused && this.setActive(e, !0);
		});
		this._panels.set(e.id, t);
	}
	toJSON() {
		return {
			views: this.splitview.getViews().map((e, t) => {
				let n = this.splitview.getViewCachedVisibleSize(t), r = typeof n == "number";
				return V({
					size: r ? n : this.splitview.getViewSize(t),
					data: e.toJSON(),
					snap: !!e.snap,
					priority: e.priority
				}, r ? { visible: !1 } : {});
			}),
			activeView: this._activePanel?.id,
			size: this.splitview.size,
			orientation: this.splitview.orientation
		};
	}
	fromJSON(e) {
		this.clear();
		let { views: t, orientation: n, size: r, activeView: i } = e, a = [], o = this.width, s = this.height;
		if (this.splitview = new F(this.element, {
			orientation: n,
			proportionalLayout: this.options.proportionalLayout,
			descriptor: {
				size: r,
				views: t.map((e) => {
					let t = e.data;
					if (this._panels.has(t.id)) throw Error(`panel ${t.id} already exists`);
					let r = this.options.createComponent({
						id: t.id,
						name: t.component
					});
					return a.push(() => {
						r.init({
							params: t.params ?? {},
							minimumSize: t.minimumSize,
							maximumSize: t.maximumSize,
							snap: e.snap,
							priority: e.priority,
							accessor: this
						}), e.visible === !1 && r.setVisible(!1);
					}), r.orientation = n, this.doAddView(r), setTimeout(() => {
						this._onDidAddView.fire(r);
					}, 0), {
						size: e.size,
						view: r,
						visible: e.visible
					};
				})
			}
		}), this.layout(o, s), a.forEach((e) => e()), typeof i == "string") {
			let e = this.getPanel(i);
			e && this.setActive(e);
		}
		this._onDidLayoutfromJSON.fire();
	}
	clear() {
		for (let e of this._panels.values()) e.dispose();
		for (this._panels.clear(); this.splitview.length > 0;) this.splitview.removeView(0, P.Distribute, !0).dispose();
	}
	dispose() {
		for (let e of this._panels.values()) e.dispose();
		this._panels.clear();
		let e = this.splitview.getViews();
		this._splitviewChangeDisposable.dispose(), this.splitview.dispose();
		for (let t of e) t.dispose();
		this.element.remove(), super.dispose();
	}
}, ia = class extends h {
	get element() {
		return this._element;
	}
	constructor() {
		super(), this._expandedIcon = pn(), this._collapsedIcon = mn(), this.disposable = new g(), this.apiRef = { api: null }, this._element = document.createElement("div"), this.element.className = "dv-default-header", this._content = document.createElement("span"), this._expander = document.createElement("div"), this._expander.className = "dv-pane-header-icon", this.element.appendChild(this._expander), this.element.appendChild(this._content), this.addDisposables(w(this._element, "click", () => {
			var e;
			(e = this.apiRef.api) == null || e.setExpanded(!this.apiRef.api.isExpanded);
		}));
	}
	init(e) {
		this.apiRef.api = e.api, this._content.textContent = e.title, this.updateIcon(), this.disposable.value = e.api.onDidExpansionChange(() => {
			this.updateIcon();
		});
	}
	updateIcon() {
		let e = !!this.apiRef.api?.isExpanded;
		k(this._expander, "collapsed", !e), e ? (this._expander.contains(this._collapsedIcon) && this._collapsedIcon.remove(), this._expander.contains(this._expandedIcon) || this._expander.appendChild(this._expandedIcon)) : (this._expander.contains(this._expandedIcon) && this._expandedIcon.remove(), this._expander.contains(this._collapsedIcon) || this._expander.appendChild(this._collapsedIcon));
	}
	update(e) {}
	dispose() {
		this.disposable.dispose(), super.dispose();
	}
}, aa = Ue(), oa = 22, sa = 0, ca = 2 ** 53 - 1, la = class extends on {
	constructor(e) {
		super({
			accessor: e.accessor,
			id: e.id,
			component: e.component,
			headerComponent: e.headerComponent,
			orientation: e.orientation,
			isExpanded: e.isExpanded,
			disableDnd: e.disableDnd,
			headerSize: e.headerSize,
			minimumBodySize: e.minimumBodySize,
			maximumBodySize: e.maximumBodySize
		}), this.options = e;
	}
	getBodyComponent() {
		return this.options.body;
	}
	getHeaderComponent() {
		return this.options.header;
	}
}, ua = class extends at {
	get id() {
		return this._id;
	}
	get panels() {
		return this.paneview.getPanes();
	}
	set paneview(e) {
		this._paneview = e, this._disposable.value = new h(this._paneview.onDidChange(() => {
			this._onDidLayoutChange.fire({ reasons: /* @__PURE__ */ new Set(["geometry"]) });
		}), this._paneview.onDidAddView((e) => this._onDidAddView.fire(e)), this._paneview.onDidRemoveView((e) => this._onDidRemoveView.fire(e)));
	}
	get paneview() {
		return this._paneview;
	}
	get minimumSize() {
		return this.paneview.minimumSize;
	}
	get maximumSize() {
		return this.paneview.maximumSize;
	}
	get height() {
		return this.paneview.orientation === "HORIZONTAL" ? this.paneview.orthogonalSize : this.paneview.size;
	}
	get width() {
		return this.paneview.orientation === "HORIZONTAL" ? this.paneview.size : this.paneview.orthogonalSize;
	}
	get options() {
		return this._options;
	}
	constructor(e, t) {
		super(document.createElement("div"), t.disableAutoResizing), this._id = aa.next(), this._disposable = new g(), this._viewDisposables = /* @__PURE__ */ new Map(), this._onDidLayoutfromJSON = new C(), this.onDidLayoutFromJSON = this._onDidLayoutfromJSON.event, this._onDidLayoutChange = new C(), this.onDidLayoutChange = this._onDidLayoutChange.event, this._onDidDrop = new C(), this.onDidDrop = this._onDidDrop.event, this._onDidAddView = new C(), this.onDidAddView = this._onDidAddView.event, this._onDidRemoveView = new C(), this.onDidRemoveView = this._onDidRemoveView.event, this._onUnhandledDragOver = new C(), this.onUnhandledDragOver = this._onUnhandledDragOver.event, this.element.style.height = "100%", this.element.style.width = "100%", this.addDisposables(this._onDidLayoutChange, this._onDidLayoutfromJSON, this._onDidDrop, this._onDidAddView, this._onDidRemoveView, this._onUnhandledDragOver), this._classNames = new xe(this.element), this._classNames.setClassNames(t.className ?? ""), e.appendChild(this.element), this._options = t, this.paneview = new qe(this.element, { orientation: "VERTICAL" }), this.addDisposables(this._disposable);
	}
	setVisible(e, t) {
		let n = this.panels.indexOf(e);
		this.paneview.setViewVisible(n, t);
	}
	focus() {}
	updateOptions(e) {
		"className" in e && this._classNames.setClassNames(e.className ?? ""), "disableAutoResizing" in e && (this.disableResizing = e.disableAutoResizing ?? !1), this._options = V(V({}, this.options), e);
	}
	addPanel(e) {
		let t = this.options.createComponent({
			id: e.id,
			name: e.component
		}), n;
		e.headerComponent && this.options.createHeaderComponent && (n = this.options.createHeaderComponent({
			id: e.id,
			name: e.headerComponent
		})), n ??= new ia();
		let r = new la({
			id: e.id,
			component: e.component,
			headerComponent: e.headerComponent,
			header: n,
			body: t,
			orientation: "VERTICAL",
			isExpanded: !!e.isExpanded,
			disableDnd: !!this.options.disableDnd,
			accessor: this,
			headerSize: e.headerSize ?? oa,
			minimumBodySize: sa,
			maximumBodySize: ca
		});
		this.doAddPanel(r);
		let i = typeof e.size == "number" ? e.size : P.Distribute, a = typeof e.index == "number" ? e.index : void 0;
		return r.init({
			params: e.params ?? {},
			minimumBodySize: e.minimumBodySize,
			maximumBodySize: e.maximumBodySize,
			isExpanded: e.isExpanded,
			title: e.title,
			containerApi: new yt(this),
			accessor: this
		}), this.paneview.addPane(r, i, a), r.orientation = this.paneview.orientation, r;
	}
	removePanel(e) {
		let t = this.panels.indexOf(e);
		if (t < 0) throw Error(`unknown paneview panel ${e.id}`);
		this.paneview.removePane(t), this.doRemovePanel(e);
	}
	movePanel(e, t) {
		this.paneview.moveView(e, t);
	}
	getPanel(e) {
		return this.panels.find((t) => t.id === e);
	}
	layout(e, t) {
		let [n, r] = this.paneview.orientation === "HORIZONTAL" ? [e, t] : [t, e];
		this.paneview.layout(n, r);
	}
	toJSON() {
		let e = (e) => e === 2 ** 53 - 1 || e === 1e400 ? void 0 : e, t = (e) => e <= 0 ? void 0 : e;
		return {
			views: this.paneview.getPanes().map((n, r) => {
				let i = this.paneview.getViewCachedVisibleSize(r), a = typeof i == "number";
				return V({
					size: a ? i : this.paneview.getViewSize(r),
					data: n.toJSON(),
					minimumSize: t(n.minimumBodySize),
					maximumSize: e(n.maximumBodySize),
					headerSize: n.headerSize,
					expanded: n.isExpanded()
				}, a ? { visible: !1 } : {});
			}),
			size: this.paneview.size
		};
	}
	fromJSON(e) {
		this.clear();
		let { views: t, size: n } = e, r = [], i = this.width, a = this.height;
		this.paneview.dispose(), this.paneview = new qe(this.element, {
			orientation: "VERTICAL",
			descriptor: {
				size: n,
				views: t.map((e) => {
					let t = e.data, n = this.options.createComponent({
						id: t.id,
						name: t.component
					}), i;
					t.headerComponent && this.options.createHeaderComponent && (i = this.options.createHeaderComponent({
						id: t.id,
						name: t.headerComponent
					})), i ??= new ia();
					let a = new la({
						id: t.id,
						component: t.component,
						headerComponent: t.headerComponent,
						header: i,
						body: n,
						orientation: "VERTICAL",
						isExpanded: !!e.expanded,
						disableDnd: !!this.options.disableDnd,
						accessor: this,
						headerSize: e.headerSize ?? oa,
						minimumBodySize: e.minimumSize ?? sa,
						maximumBodySize: e.maximumSize ?? ca
					});
					return this.doAddPanel(a), r.push(() => {
						a.init({
							params: t.params ?? {},
							minimumBodySize: e.minimumSize,
							maximumBodySize: e.maximumSize,
							title: t.title,
							isExpanded: !!e.expanded,
							containerApi: new yt(this),
							accessor: this
						}), a.orientation = this.paneview.orientation, e.visible === !1 && a.setVisible(!1);
					}), setTimeout(() => {
						this._onDidAddView.fire(a);
					}, 0), {
						size: e.size,
						view: a,
						visible: e.visible
					};
				})
			}
		}), this.layout(i, a), r.forEach((e) => e()), this._onDidLayoutfromJSON.fire();
	}
	clear() {
		for (let [e, t] of this._viewDisposables.entries()) t.dispose();
		this._viewDisposables.clear();
		let e = this.width, t = this.height;
		this.paneview.dispose(), this.paneview = new qe(this.element, { orientation: "VERTICAL" }), this.layout(e, t);
	}
	doAddPanel(e) {
		let t = new h(e.onDidDrop((e) => {
			this._onDidDrop.fire(e);
		}), e.onUnhandledDragOver((e) => {
			this._onUnhandledDragOver.fire(e);
		}));
		this._viewDisposables.set(e.id, t);
	}
	doRemovePanel(e) {
		let t = this._viewDisposables.get(e.id);
		t && (t.dispose(), this._viewDisposables.delete(e.id));
	}
	dispose() {
		super.dispose();
		for (let [e, t] of this._viewDisposables.entries()) t.dispose();
		this._viewDisposables.clear(), this.element.remove(), this.paneview.dispose();
	}
}, da = class extends rn {
	get priority() {
		return this._priority;
	}
	set orientation(e) {
		this._orientation = e;
	}
	get orientation() {
		return this._orientation;
	}
	get minimumSize() {
		let e = typeof this._minimumSize == "function" ? this._minimumSize() : this._minimumSize;
		return e !== this._evaluatedMinimumSize && (this._evaluatedMinimumSize = e, this.updateConstraints()), e;
	}
	get maximumSize() {
		let e = typeof this._maximumSize == "function" ? this._maximumSize() : this._maximumSize;
		return e !== this._evaluatedMaximumSize && (this._evaluatedMaximumSize = e, this.updateConstraints()), e;
	}
	get snap() {
		return this._snap;
	}
	constructor(e, t) {
		super(e, t, new tn(e, t)), this._evaluatedMinimumSize = 0, this._evaluatedMaximumSize = 1e400, this._minimumSize = 0, this._maximumSize = 1e400, this._snap = !1, this._onDidChange = new C(), this.onDidChange = this._onDidChange.event, this.api.initialize(this), this.addDisposables(this._onDidChange, this.api.onWillVisibilityChange((e) => {
			let { isVisible: t } = e, { accessor: n } = this._params;
			n.setVisible(this, t);
		}), this.api.onActiveChange(() => {
			let { accessor: e } = this._params;
			e.setActive(this);
		}), this.api.onDidConstraintsChangeInternal((e) => {
			(typeof e.minimumSize == "number" || typeof e.minimumSize == "function") && (this._minimumSize = e.minimumSize), (typeof e.maximumSize == "number" || typeof e.maximumSize == "function") && (this._maximumSize = e.maximumSize), this.updateConstraints();
		}), this.api.onDidSizeChange((e) => {
			this._onDidChange.fire({ size: e.size });
		}));
	}
	setVisible(e) {
		this.api._onDidVisibilityChange.fire({ isVisible: e });
	}
	setActive(e) {
		this.api._onDidActiveChange.fire({ isActive: e });
	}
	layout(e, t) {
		let [n, r] = this.orientation === "HORIZONTAL" ? [e, t] : [t, e];
		super.layout(n, r);
	}
	init(e) {
		super.init(e), this._priority = e.priority, e.minimumSize && (this._minimumSize = e.minimumSize), e.maximumSize && (this._maximumSize = e.maximumSize), e.snap && (this._snap = e.snap);
	}
	toJSON() {
		return V(V({}, super.toJSON()), {}, {
			minimumSize: ((e) => e <= 0 ? void 0 : e)(this.minimumSize),
			maximumSize: ((e) => e === 2 ** 53 - 1 || e === 1e400 ? void 0 : e)(this.maximumSize)
		});
	}
	updateConstraints() {
		this.api._onDidConstraintsChange.fire({
			maximumSize: this._evaluatedMaximumSize,
			minimumSize: this._evaluatedMinimumSize
		});
	}
};
function fa(e, t) {
	return new ta(e, t).api;
}
function pa(e, t) {
	return new vt(new ra(e, t));
}
function ma(e, t) {
	return new bt(new na(e, t));
}
function ha(e, t) {
	return new yt(new ua(e, t));
}
// node_modules/dockview-react/dist/package/main.esm.mjs
var Z = /* @__PURE__ */ e(r(), 1), ga = /* @__PURE__ */ e(n(), 1);
function _a(e) {
	"@babel/helpers - typeof";
	return _a = typeof Symbol == "function" && typeof Symbol.iterator == "symbol" ? function(e) {
		return typeof e;
	} : function(e) {
		return e && typeof Symbol == "function" && e.constructor === Symbol && e !== Symbol.prototype ? "symbol" : typeof e;
	}, _a(e);
}
function va(e, t) {
	if (_a(e) != "object" || !e) return e;
	var n = e[Symbol.toPrimitive];
	if (n !== void 0) {
		var r = n.call(e, t || "default");
		if (_a(r) != "object") return r;
		throw TypeError("@@toPrimitive must return a primitive value.");
	}
	return (t === "string" ? String : Number)(e);
}
function ya(e) {
	var t = va(e, "string");
	return _a(t) == "symbol" ? t : t + "";
}
function ba(e, t, n) {
	return (t = ya(t)) in e ? Object.defineProperty(e, t, {
		value: n,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[t] = n, e;
}
function xa(e, t) {
	var n = Object.keys(e);
	if (Object.getOwnPropertySymbols) {
		var r = Object.getOwnPropertySymbols(e);
		t && (r = r.filter(function(t) {
			return Object.getOwnPropertyDescriptor(e, t).enumerable;
		})), n.push.apply(n, r);
	}
	return n;
}
function Q(e) {
	for (var t = 1; t < arguments.length; t++) {
		var n = arguments[t] == null ? {} : arguments[t];
		t % 2 ? xa(Object(n), !0).forEach(function(t) {
			ba(e, t, n[t]);
		}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : xa(Object(n)).forEach(function(t) {
			Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
		});
	}
	return e;
}
var Sa = (e, t) => {
	let [, n] = Z.useState(0), r = Z.useRef(e.componentProps);
	return Z.useImperativeHandle(t, () => ({ update: (e) => {
		r.current = Q(Q({}, r.current), e), n((e) => e + 1);
	} }), []), Z.createElement(e.component, r.current);
};
Sa.displayName = "DockviewReactJsBridge";
var Ca = (() => {
	let e = 1;
	return { next: () => `dockview_react_portal_key_${(e++).toString()}` };
})(), wa = Z.createContext({}), $ = class {
	constructor(e, t, n, r, i) {
		this.parent = e, this.portalStore = t, this.component = n, this.parameters = r, this.context = i, this._initialProps = {}, this.disposed = !1, this.createPortal();
	}
	update(e) {
		if (this.disposed) throw Error("invalid operation: resource is already disposed");
		this.componentInstance ? this.componentInstance.update(e) : this._initialProps = Q(Q({}, this._initialProps), e);
	}
	createPortal() {
		if (this.disposed) throw Error("invalid operation: resource is already disposed");
		if (!Ea(this.component)) throw Error("Dockview: Only React.memo(...), React.ForwardRef(...) and functional components are accepted as components");
		let e = Z.createElement(Z.forwardRef(Sa), {
			component: this.component,
			componentProps: this.parameters,
			ref: (e) => {
				this.componentInstance = e, Object.keys(this._initialProps).length > 0 && (this.componentInstance.update(this._initialProps), this._initialProps = {});
			}
		}), t = this.context ? Z.createElement(wa.Provider, { value: this.context }, e) : e, n = ga.createPortal(t, this.parent, Ca.next());
		this.ref = {
			portal: n,
			disposable: this.portalStore.addPortal(n)
		};
	}
	dispose() {
		var e;
		(e = this.ref) == null || e.disposable.dispose(), this.disposed = !0;
	}
}, Ta = () => {
	let [e, t] = Z.useState([]);
	return Z.useDebugValue(`Portal count: ${e.length}`), [e, Z.useCallback((e) => {
		t((t) => [...t, e]);
		let n = !1;
		return m.from(() => {
			if (n) throw Error("invalid operation: resource already disposed");
			n = !0, t((t) => t.filter((t) => t !== e));
		});
	}, [])];
};
function Ea(e) {
	return typeof e == "function" || !!e?.$$typeof;
}
function Da(e, t) {
	let n = (e) => e instanceof ShadowRoot ? e.host : e.parentNode, r = /* @__PURE__ */ new Set(), i = new MutationObserver((n) => {
		if (!e.isConnected) i.disconnect(), t();
		else for (let e of n) for (let t of e.removedNodes) if (r.has(t)) {
			a();
			return;
		}
	}), a = () => {
		i.disconnect(), r.clear();
		for (let t = n(e); t; t = n(t)) r.add(t), i.observe(t, { childList: !0 });
	};
	return a(), m.from(() => i.disconnect());
}
var Oa = Number.parseInt("19.3.1", 10) >= 18;
function ka(e, t, n) {
	let r = Z.useRef(void 0);
	Z.useEffect(() => {
		var i;
		let a = e.current;
		if (!a) return;
		(i = r.current) == null || i.dispose(), r.current = void 0;
		let o = t.current ?? n(a);
		return t.current = o, () => {
			let e = () => {
				r.current = void 0, t.current = void 0, o.dispose();
			};
			Oa && a.isConnected && typeof MutationObserver < "u" ? r.current = Da(a, e) : e();
		};
	}, []);
}
function Aa(e) {
	let t = Z.useRef({
		instance: void 0,
		values: /* @__PURE__ */ new Map()
	});
	return Z.useCallback((n) => {
		t.current.instance !== e.current && (t.current = {
			instance: e.current,
			values: /* @__PURE__ */ new Map()
		});
		let r = t.current.values, i = !0;
		for (let [e, t] of Object.entries(n)) r.has(e) && r.get(e) !== t && (i = !1), r.set(e, t);
		return i;
	}, [e]);
}
var ja = class {
	get element() {
		return this._element;
	}
	constructor(e, t, n) {
		this.id = e, this.component = t, this.reactPortalStore = n, this._onDidFocus = new C(), this.onDidFocus = this._onDidFocus.event, this._onDidBlur = new C(), this.onDidBlur = this._onDidBlur.event, this._element = document.createElement("div"), this._element.className = "dv-react-part", this._element.style.height = "100%", this._element.style.width = "100%";
	}
	focus() {}
	init(e) {
		this.part = new $(this.element, this.reactPortalStore, this.component, {
			params: e.params,
			api: e.api,
			containerApi: e.containerApi
		});
	}
	update(e) {
		var t;
		(t = this.part) == null || t.update({ params: e.params });
	}
	layout(e, t) {}
	dispose() {
		var e;
		this._onDidFocus.dispose(), this._onDidBlur.dispose(), (e = this.part) == null || e.dispose();
	}
}, Ma = class {
	get element() {
		return this._element;
	}
	constructor(e, t, n) {
		this.id = e, this.component = t, this.reactPortalStore = n, this._element = document.createElement("div"), this._element.className = "dv-react-part", this._element.style.height = "100%", this._element.style.width = "100%";
	}
	focus() {}
	init(e) {
		this.part = new $(this.element, this.reactPortalStore, this.component, {
			params: e.params,
			api: e.api,
			containerApi: e.containerApi,
			tabLocation: e.tabLocation
		});
	}
	update(e) {
		var t;
		(t = this.part) == null || t.update({ params: e.params });
	}
	layout(e, t) {}
	dispose() {
		var e;
		(e = this.part) == null || e.dispose();
	}
}, Na = class {
	get element() {
		return this._element;
	}
	constructor(e, t, n) {
		this.id = e, this.component = t, this.reactPortalStore = n, this._element = document.createElement("div"), this._element.className = "dv-react-part", this._element.style.height = "100%", this._element.style.width = "100%";
	}
	init(e) {
		this.part = new $(this.element, this.reactPortalStore, this.component, {
			group: e.group,
			containerApi: e.containerApi
		});
	}
	focus() {}
	update(e) {
		var t;
		this.parameters && (this.parameters.params = e.params), (t = this.part) == null || t.update({ params: this.parameters?.params ?? {} });
	}
	layout(e, t) {}
	dispose() {
		var e;
		(e = this.part) == null || e.dispose();
	}
}, Pa = class {
	get element() {
		return this._element;
	}
	get part() {
		return this._part;
	}
	constructor(e, t, n) {
		this.component = e, this.reactPortalStore = t, this._group = n, this.mutableDisposable = new g(), this._element = document.createElement("div"), this._element.className = "dv-react-part", this._element.style.height = "100%", this._element.style.width = "100%";
	}
	init(e) {
		this.mutableDisposable.value = new h(this._group.model.onDidAddPanel(() => {
			this.updatePanels();
		}), this._group.model.onDidRemovePanel(() => {
			this.updatePanels();
		}), this._group.model.onDidChangeTabOrder(() => {
			this.updatePanels();
		}), this._group.model.onDidActivePanelChange(() => {
			this.updateActivePanel();
		}), e.api.onDidActiveChange(() => {
			this.updateGroupActive();
		}), e.api.onDidLocationChange((e) => {
			this.updateLocation(e.location);
		})), this._part = new $(this.element, this.reactPortalStore, this.component, {
			api: e.api,
			containerApi: e.containerApi,
			panels: this._group.model.panels,
			activePanel: this._group.model.activePanel,
			isGroupActive: this._group.api.isActive,
			group: this._group,
			headerPosition: this._group.model.headerPosition,
			location: e.api.location
		});
	}
	dispose() {
		var e;
		this.mutableDisposable.dispose(), (e = this._part) == null || e.dispose();
	}
	update(e) {
		var t;
		(t = this._part) == null || t.update(e.params);
	}
	updatePanels() {
		this.update({ params: { panels: this._group.model.panels } });
	}
	updateActivePanel() {
		this.update({ params: { activePanel: this._group.model.activePanel } });
	}
	updateGroupActive() {
		this.update({ params: { isGroupActive: this._group.api.isActive } });
	}
	updateLocation(e) {
		this.update({ params: { location: e } });
	}
}, Fa = class {
	get element() {
		return this._element;
	}
	constructor(e, t, n) {
		this.id = e, this.component = t, this.reactPortalStore = n, this._element = document.createElement("div"), this._element.className = "dv-react-part", this._element.style.height = "100%", this._element.style.width = "100%";
	}
	init(e) {
		this.part = new $(this._element, this.reactPortalStore, this.component, e);
	}
	dispose() {
		var e;
		(e = this.part) == null || e.dispose();
	}
}, Ia = class {
	get element() {
		return this._element;
	}
	constructor(e, t) {
		this.component = e, this.reactPortalStore = t, this._element = document.createElement("div"), this._element.className = "dv-react-part", this._element.style.display = "inline-flex";
	}
	init(e) {
		this.part = new $(this._element, this.reactPortalStore, this.component, {
			tabGroup: e.tabGroup,
			api: e.api
		});
	}
	update(e) {
		var t;
		(t = this.part) == null || t.update({ tabGroup: e.tabGroup });
	}
	dispose() {
		var e;
		(e = this.part) == null || e.dispose();
	}
}, La = class {
	get element() {
		return this._element;
	}
	constructor(e, t) {
		this.component = e, this.reactPortalStore = t, this._element = document.createElement("div"), this._element.className = "dv-react-part", this._element.style.display = "inline-flex";
	}
	init(e) {
		this.part = new $(this._element, this.reactPortalStore, this.component, {
			group: e.group,
			api: e.api
		});
	}
	dispose() {
		var e;
		(e = this.part) == null || e.dispose();
	}
};
function Ra(e, t) {
	return e ? (n) => new Pa(e, t, n) : void 0;
}
var za = "props.defaultTabComponent";
function Ba(e) {
	return An.reduce((t, n) => (n in e && (t[n] = e[n]), t), {});
}
var Va = Z.forwardRef((e, t) => {
	let n = Z.useRef(null), r = Z.useRef(void 0), [i, a] = Ta(), o = Aa(r);
	Z.useImperativeHandle(t, () => n.current, []);
	let s = Z.useRef({});
	return Z.useEffect(() => {
		let t = {};
		An.forEach((n) => {
			let r = n, i = e[r];
			r in e && i !== s.current[r] && (t[r] = i);
		}), r.current && Object.keys(t).length > 0 && r.current.updateOptions(t), s.current = e;
	}, An.map((t) => e[t])), ka(n, r, (t) => {
		let n = Q({}, e.tabComponents);
		e.defaultTabComponent && (n[za] = e.defaultTabComponent);
		let r = {
			createLeftHeaderActionComponent: Ra(e.leftHeaderActionsComponent, { addPortal: a }),
			createRightHeaderActionComponent: Ra(e.rightHeaderActionsComponent, { addPortal: a }),
			createPrefixHeaderActionComponent: Ra(e.prefixHeaderActionsComponent, { addPortal: a }),
			createComponent: (t) => new ja(t.id, e.components[t.name], { addPortal: a }),
			createTabComponent(e) {
				return new Ma(e.id, n[e.name], { addPortal: a });
			},
			createWatermarkComponent: e.watermarkComponent ? () => new Na("watermark", e.watermarkComponent, { addPortal: a }) : void 0,
			defaultTabComponent: e.defaultTabComponent ? za : void 0,
			createContextMenuItemComponent: (e) => {
				if (e.component) return new Fa(e.id, e.component, { addPortal: a });
			}
		}, i = Ba(e);
		if (e.tabGroupChipComponent) {
			let t = e.tabGroupChipComponent;
			i.createTabGroupChipComponent = () => new Ia(t, { addPortal: a });
		}
		if (e.groupDragGhostComponent) {
			let t = e.groupDragGhostComponent;
			i.createGroupDragGhostComponent = () => new La(t, { addPortal: a });
		}
		let o = fa(t, Q(Q({}, i), r)), { clientWidth: s, clientHeight: c } = t;
		return o.layout(s, c), e.onReady && e.onReady({ api: o }), o;
	}), Z.useEffect(() => {
		if (!r.current) return () => {};
		let t = r.current.onDidDrop((t) => {
			e.onDidDrop && e.onDidDrop(t);
		});
		return () => {
			t.dispose();
		};
	}, [e.onDidDrop]), Z.useEffect(() => {
		if (!r.current) return () => {};
		let t = r.current.onWillDrop((t) => {
			e.onWillDrop && e.onWillDrop(t);
		});
		return () => {
			t.dispose();
		};
	}, [e.onWillDrop]), Z.useEffect(() => {
		r.current && !o({ tabGroupChipComponent: e.tabGroupChipComponent }) && r.current.updateOptions({ createTabGroupChipComponent: e.tabGroupChipComponent ? () => new Ia(e.tabGroupChipComponent, { addPortal: a }) : void 0 });
	}, [e.tabGroupChipComponent]), Z.useEffect(() => {
		r.current && !o({ groupDragGhostComponent: e.groupDragGhostComponent }) && r.current.updateOptions({ createGroupDragGhostComponent: e.groupDragGhostComponent ? () => new La(e.groupDragGhostComponent, { addPortal: a }) : void 0 });
	}, [e.groupDragGhostComponent]), Z.useEffect(() => {
		r.current && !o({ components: e.components }) && r.current.updateOptions({ createComponent: (t) => new ja(t.id, e.components[t.name], { addPortal: a }) });
	}, [e.components]), Z.useEffect(() => {
		if (!r.current || o({
			tabComponents: e.tabComponents,
			defaultTabComponent: e.defaultTabComponent
		})) return;
		let t = Q({}, e.tabComponents);
		e.defaultTabComponent && (t[za] = e.defaultTabComponent), r.current.updateOptions({
			defaultTabComponent: e.defaultTabComponent ? za : void 0,
			createTabComponent(e) {
				return new Ma(e.id, t[e.name], { addPortal: a });
			}
		});
	}, [e.tabComponents, e.defaultTabComponent]), Z.useEffect(() => {
		r.current && !o({ watermarkComponent: e.watermarkComponent }) && r.current.updateOptions({ createWatermarkComponent: e.watermarkComponent ? () => new Na("watermark", e.watermarkComponent, { addPortal: a }) : void 0 });
	}, [e.watermarkComponent]), Z.useEffect(() => {
		r.current && !o({ rightHeaderActionsComponent: e.rightHeaderActionsComponent }) && r.current.updateOptions({ createRightHeaderActionComponent: Ra(e.rightHeaderActionsComponent, { addPortal: a }) });
	}, [e.rightHeaderActionsComponent]), Z.useEffect(() => {
		r.current && !o({ leftHeaderActionsComponent: e.leftHeaderActionsComponent }) && r.current.updateOptions({ createLeftHeaderActionComponent: Ra(e.leftHeaderActionsComponent, { addPortal: a }) });
	}, [e.leftHeaderActionsComponent]), Z.useEffect(() => {
		r.current && !o({ prefixHeaderActionsComponent: e.prefixHeaderActionsComponent }) && r.current.updateOptions({ createPrefixHeaderActionComponent: Ra(e.prefixHeaderActionsComponent, { addPortal: a }) });
	}, [e.prefixHeaderActionsComponent]), /* @__PURE__ */ Z.createElement("div", {
		style: {
			height: "100%",
			width: "100%"
		},
		ref: n
	}, i);
});
Va.displayName = "DockviewComponent";
var Ha = class extends da {
	constructor(e, t, n, r) {
		super(e, t), this.reactComponent = n, this.reactPortalStore = r;
	}
	getComponent() {
		return new $(this.element, this.reactPortalStore, this.reactComponent, {
			params: this._params?.params ?? {},
			api: this.api,
			containerApi: new vt(this._params.accessor)
		});
	}
};
function Ua(e) {
	return Ke.reduce((t, n) => (n in e && (t[n] = e[n]), t), {});
}
var Wa = Z.forwardRef((e, t) => {
	let n = Z.useRef(null), r = Z.useRef(void 0), [i, a] = Ta(), o = Aa(r);
	Z.useImperativeHandle(t, () => n.current, []);
	let s = Z.useRef({});
	return Z.useEffect(() => {
		let t = {};
		Ke.forEach((n) => {
			let r = n, i = e[r];
			r in e && i !== s.current[r] && (t[r] = i);
		}), r.current && Object.keys(t).length > 0 && r.current.updateOptions(t), s.current = e;
	}, Ke.map((t) => e[t])), ka(n, r, (t) => {
		let n = pa(t, Q(Q({}, Ua(e)), { createComponent: (t) => new Ha(t.id, t.name, e.components[t.name], { addPortal: a }) })), { clientWidth: r, clientHeight: i } = t;
		return n.layout(r, i), e.onReady && e.onReady({ api: n }), n;
	}), Z.useEffect(() => {
		r.current && !o({ components: e.components }) && r.current.updateOptions({ createComponent: (t) => new Ha(t.id, t.name, e.components[t.name], { addPortal: a }) });
	}, [e.components]), /* @__PURE__ */ Z.createElement("div", {
		style: {
			height: "100%",
			width: "100%"
		},
		ref: n
	}, i);
});
Wa.displayName = "SplitviewComponent";
var Ga = class extends mr {
	constructor(e, t, n, r) {
		super(e, t), this.reactComponent = n, this.reactPortalStore = r;
	}
	getComponent() {
		return new $(this.element, this.reactPortalStore, this.reactComponent, {
			params: this._params?.params ?? {},
			api: this.api,
			containerApi: new bt(this._params.accessor)
		});
	}
};
function Ka(e) {
	return it.reduce((t, n) => (n in e && (t[n] = e[n]), t), {});
}
var qa = Z.forwardRef((e, t) => {
	let n = Z.useRef(null), r = Z.useRef(void 0), [i, a] = Ta(), o = Aa(r);
	Z.useImperativeHandle(t, () => n.current, []);
	let s = Z.useRef({});
	return Z.useEffect(() => {
		let t = {};
		it.forEach((n) => {
			let r = n, i = e[r];
			r in e && i !== s.current[r] && (t[r] = i);
		}), r.current && Object.keys(t).length > 0 && r.current.updateOptions(t), s.current = e;
	}, it.map((t) => e[t])), ka(n, r, (t) => {
		let n = ma(t, Q(Q({}, Ka(e)), { createComponent: (t) => new Ga(t.id, t.name, e.components[t.name], { addPortal: a }) })), { clientWidth: r, clientHeight: i } = t;
		return n.layout(r, i), e.onReady && e.onReady({ api: n }), n;
	}), Z.useEffect(() => {
		r.current && !o({ components: e.components }) && r.current.updateOptions({ createComponent: (t) => new Ga(t.id, t.name, e.components[t.name], { addPortal: a }) });
	}, [e.components]), /* @__PURE__ */ Z.createElement("div", {
		style: {
			height: "100%",
			width: "100%"
		},
		ref: n
	}, i);
});
qa.displayName = "GridviewComponent";
var Ja = class {
	get element() {
		return this._element;
	}
	constructor(e, t, n) {
		this.id = e, this.component = t, this.reactPortalStore = n, this._element = document.createElement("div"), this._element.style.height = "100%", this._element.style.width = "100%";
	}
	init(e) {
		this.part = new $(this.element, this.reactPortalStore, this.component, {
			params: e.params,
			api: e.api,
			title: e.title,
			containerApi: e.containerApi
		});
	}
	toJSON() {
		return { id: this.id };
	}
	update(e) {
		var t;
		(t = this.part) == null || t.update({ params: e.params });
	}
	dispose() {
		var e;
		(e = this.part) == null || e.dispose();
	}
};
function Ya(e) {
	return Zt.reduce((t, n) => (n in e && (t[n] = e[n]), t), {});
}
var Xa = Z.forwardRef((e, t) => {
	let n = Z.useRef(null), r = Z.useRef(void 0), [i, a] = Ta(), o = Aa(r);
	Z.useImperativeHandle(t, () => n.current, []);
	let s = Z.useRef({});
	return Z.useEffect(() => {
		let t = {};
		Zt.forEach((n) => {
			let r = n, i = e[r];
			r in e && i !== s.current[r] && (t[r] = i);
		}), r.current && Object.keys(t).length > 0 && r.current.updateOptions(t), s.current = e;
	}, Zt.map((t) => e[t])), ka(n, r, (t) => {
		let n = e.headerComponents ?? {}, r = ha(t, Q(Q({}, Ya(e)), {
			createComponent: (t) => new Ja(t.id, e.components[t.name], { addPortal: a }),
			createHeaderComponent: (e) => new Ja(e.id, n[e.name], { addPortal: a })
		})), { clientWidth: i, clientHeight: o } = t;
		return r.layout(i, o), e.onReady && e.onReady({ api: r }), r;
	}), Z.useEffect(() => {
		r.current && !o({ components: e.components }) && r.current.updateOptions({ createComponent: (t) => new Ja(t.id, e.components[t.name], { addPortal: a }) });
	}, [e.components]), Z.useEffect(() => {
		if (!r.current || o({ headerComponents: e.headerComponents })) return;
		let t = e.headerComponents ?? {};
		r.current.updateOptions({ createHeaderComponent: (e) => new Ja(e.id, t[e.name], { addPortal: a }) });
	}, [e.headerComponents]), Z.useEffect(() => {
		if (!r.current) return () => {};
		let t = r.current.onDidDrop((t) => {
			e.onDidDrop && e.onDidDrop(t);
		});
		return () => {
			t.dispose();
		};
	}, [e.onDidDrop]), /* @__PURE__ */ Z.createElement("div", {
		style: {
			height: "100%",
			width: "100%"
		},
		ref: n
	}, i);
});
Xa.displayName = "PaneviewComponent";
// frontend/src/code-workspace.tsx
var Za = t();
function Qa({ params: e }) {
	let t = (0, Z.useRef)(null);
	return (0, Z.useLayoutEffect)(() => {
		t.current.append(e.element);
	}, [e.element]), /* @__PURE__ */ (0, Za.jsx)("div", {
		className: "fusion-native-panel",
		ref: t
	});
}
var $a = { workspace: Qa };
function eo({ api: e }) {
	return /* @__PURE__ */ (0, Za.jsx)("span", {
		className: "fusion-dock-tab",
		children: e.title
	});
}
function to(e, t) {
	let n = e.querySelector(".desk-body"), r = n.querySelector(".desk-workspace"), s = n.querySelector(".desk-agent"), c = n.querySelector(".desk-resizer"), l = document.createElement("div");
	l.className = "fusion-code-dock";
	let u = matchMedia("(min-width: 961px)"), d, f = !1, p = (e) => {
		let t = n.clientWidth;
		if (!t || t < 680) return 320;
		let r = Math.min(480, Math.round(t * .56)), i = Math.max(310, Math.min(460, Math.round(t * .4), t - r)), a = Math.min(420, Math.round(t * .35));
		return Math.max(310, Math.min(i, Math.round(Number.isFinite(e) ? e : a)));
	};
	function m(e) {
		if (!d || f) return;
		let t = n.clientWidth;
		if (!t || t < 680) return;
		let r = d.getPanel("agent"), i = d.getPanel("source");
		if (!r || !i) return;
		let a = r.group?.api?.width || r.api.width, o = p(Number.isFinite(e) ? e : a), s = Math.min(480, Math.round(t * .56));
		if (Math.abs(a - o) > 2 || (i.group?.api?.width || i.api.width) < s) {
			f = !0;
			try {
				r.group.api.setSize({ width: o });
			} finally {
				f = !1;
			}
		}
	}
	let h = document.createElement("button");
	h.type = "button", h.className = "fusion-layout-reset", h.textContent = "重置布局", h.title = "恢复默认左右分屏比例", h.onclick = function() {
		if (!d) return;
		let e = p(Math.min(420, Math.round(n.clientWidth * .35)));
		m(e);
		try {
			localStorage.setItem("moshu:code-layout:" + t, JSON.stringify({ agentWidth: e }));
		} catch {}
		d.getPanel("source")?.api.setActive();
	}, (e.querySelector(".panel-tabs") || e.querySelector(".desk-heading"))?.append(h);
	let g = ({ api: e }) => {
		d = e;
		let i;
		try {
			let e = JSON.parse(localStorage.getItem("moshu:code-layout:" + t) || "null");
			e && Number.isFinite(e.agentWidth) && (i = e.agentWidth);
		} catch {}
		let a = p(i);
		e.addPanel({
			id: "source",
			component: "workspace",
			title: "文件与作品",
			params: { element: r },
			minimumWidth: 360
		}), e.addPanel({
			id: "agent",
			component: "workspace",
			title: "小枢 · 编程助手",
			params: { element: s },
			minimumWidth: 300,
			position: {
				referencePanel: "source",
				direction: "right"
			},
			initialWidth: a
		}), requestAnimationFrame(() => m(a)), setTimeout(() => {
			d && m(a);
		}, 80), e.onDidLayoutChange(() => {
			if (f) return;
			let r = e.getPanel("agent")?.group?.api?.width || e.getPanel("agent")?.api.width, i = n.clientWidth;
			if (Number.isFinite(r) && i >= 680) {
				let e = p(r);
				if (Math.abs(r - e) > 6) {
					requestAnimationFrame(() => m(e));
					return;
				}
				try {
					localStorage.setItem("moshu:code-layout:" + t, JSON.stringify({ agentWidth: Math.round(e) }));
				} catch {}
			}
		});
	}, _ = 0;
	function v() {
		let e = document.documentElement.dataset.theme === "dark", t = l.firstElementChild;
		t && (t.classList.toggle("dockview-theme-dark", e), t.classList.toggle("dockview-theme-light", !e)), requestAnimationFrame(() => m());
	}
	function y() {
		n.append(r, c, s), o.get(l)?.unmount(), o.delete(l), l.remove(), d = void 0, e.classList.remove("fusion-docked");
	}
	function b() {
		if (u.matches && !l.isConnected) {
			n.append(l), e.classList.add("fusion-docked");
			let t = document.documentElement.dataset.theme === "dark" ? "dockview-theme-dark" : "dockview-theme-light";
			a(l, /* @__PURE__ */ (0, Za.jsx)(Va, {
				className: t,
				components: $a,
				defaultTabComponent: eo,
				getTabContextMenuItems: () => [],
				announcements: !1,
				onReady: g,
				disableFloatingGroups: !0,
				disableDnd: !0
			}));
		} else !u.matches && l.isConnected ? y() : d && requestAnimationFrame(() => m());
		h.hidden = !u.matches;
	}
	let x = new ResizeObserver(() => {
		let e = n.clientWidth;
		d && u.matches && Math.abs(e - _) > 2 && (_ = e, requestAnimationFrame(() => m()));
	});
	x.observe(n);
	let S = (e) => {
		d && [
			"ArrowLeft",
			"ArrowRight",
			"Home",
			"End"
		].includes(e.key) && requestAnimationFrame(() => {
			let e = Number(c.getAttribute("aria-valuenow")) || 34;
			m(p(Math.round(n.clientWidth * e / 100)));
		});
	};
	c.addEventListener("keydown", S), u.addEventListener("change", b), window.addEventListener("moshu:theme-change", v), b(), i.set(e, () => {
		x.disconnect(), c.removeEventListener("keydown", S), u.removeEventListener("change", b), window.removeEventListener("moshu:theme-change", v), y(), h.remove();
	});
}
export { to as mountCodeWorkspace };

//# sourceMappingURL=code.js.map