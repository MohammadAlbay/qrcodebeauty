//#region src/core/galois.ts
var e = class e {
	static {
		this.EXP_TABLE = Array(512);
	}
	static {
		this.LOG_TABLE = Array(256);
	}
	static {
		this.initialized = !1;
	}
	static init() {
		if (e.initialized) return;
		let t = 1;
		for (let n = 0; n < 255; n++) e.EXP_TABLE[n] = t, e.LOG_TABLE[t] = n, t <<= 1, t & 256 && (t ^= 285);
		for (let t = 255; t < 512; t++) e.EXP_TABLE[t] = e.EXP_TABLE[t - 255];
		e.initialized = !0;
	}
	static exp(t) {
		e.init();
		let n = t;
		for (; n < 0;) n += 255;
		return e.EXP_TABLE[n % 255];
	}
	static log(t) {
		if (e.init(), t === 0) throw Error("log(0) is undefined in GF(256)");
		return e.LOG_TABLE[t];
	}
	static multiply(t, n) {
		return t === 0 || n === 0 ? 0 : e.exp(e.log(t) + e.log(n));
	}
	static divide(t, n) {
		if (n === 0) throw Error("Division by zero in GF(256)");
		return t === 0 ? 0 : e.exp(e.log(t) - e.log(n));
	}
}, t = class t {
	constructor(e) {
		if (e.length === 0) throw Error("GFPoly requires at least one coefficient");
		let t = 0;
		for (; t < e.length - 1 && e[t] === 0;) t++;
		this.coefficients = e.slice(t);
	}
	get degree() {
		return this.coefficients.length - 1;
	}
	isZero() {
		return this.coefficients[0] === 0;
	}
	coeffAt(e) {
		return this.coefficients[this.coefficients.length - 1 - e] ?? 0;
	}
	multiply(n) {
		if (this.isZero() || n.isZero()) return new t([0]);
		let r = this.coefficients, i = n.coefficients, a = Array(r.length + i.length - 1).fill(0);
		for (let t = 0; t < r.length; t++) for (let n = 0; n < i.length; n++) a[t + n] ^= e.multiply(r[t], i[n]);
		return new t(a);
	}
	multiplyByMonomial(n, r) {
		if (r === 0) return new t([0]);
		let i = Array(this.coefficients.length + n).fill(0);
		for (let t = 0; t < this.coefficients.length; t++) i[t] = e.multiply(this.coefficients[t], r);
		return new t(i);
	}
	xor(e) {
		if (this.isZero()) return e;
		if (e.isZero()) return this;
		let n = this.coefficients, r = e.coefficients;
		n.length > r.length && ([n, r] = [r, n]);
		let i = r.length - n.length, a = r.slice(0, i);
		for (let e = i; e < r.length; e++) a.push(r[e] ^ n[e - i]);
		return new t(a);
	}
	divide(n) {
		let r = this, i = Array(Math.max(0, this.degree - n.degree + 1)).fill(0);
		for (; !r.isZero() && r.degree >= n.degree;) {
			let t = r.degree - n.degree, a = e.divide(r.coeffAt(r.degree), n.coeffAt(n.degree));
			i[i.length - 1 - t] = a;
			let o = n.multiplyByMonomial(t, a);
			r = r.xor(o);
		}
		return {
			quotient: new t(i.length ? i : [0]),
			remainder: r
		};
	}
}, n = class n {
	static {
		this.generatorCache = /* @__PURE__ */ new Map();
	}
	static buildGenerator(r) {
		let i = n.generatorCache.get(r);
		if (i) return i;
		let a = new t([1]);
		for (let n = 0; n < r; n++) a = a.multiply(new t([1, e.exp(n)]));
		return n.generatorCache.set(r, a), a;
	}
	static encode(e, r) {
		let i = n.buildGenerator(r), { remainder: a } = new t([...e, ...Array(r).fill(0)]).divide(i), o = a.coefficients, s = Array(r).fill(0), c = r - o.length;
		for (let e = 0; e < o.length; e++) s[c + e] = o[e];
		return s;
	}
}, r = class e {
	constructor() {
		this.bits = [];
	}
	get length() {
		return this.bits.length;
	}
	putBit(e) {
		this.bits.push(e);
	}
	putBits(e, t) {
		for (let n = t - 1; n >= 0; n--) this.putBit(e >>> n & 1);
	}
	toBytes() {
		let e = [];
		for (let t = 0; t < this.bits.length; t += 8) {
			let n = 0;
			for (let e = 0; e < 8; e++) n = n << 1 | (this.bits[t + e] ?? 0);
			e.push(n);
		}
		return e;
	}
	clone() {
		let t = new e();
		return t.bits = [...this.bits], t;
	}
};
function i(e) {
	return Array.from(new TextEncoder().encode(e));
}
//#endregion
//#region src/core/tables.ts
var a = /* @__PURE__ */ function(e) {
	return e.L = "L", e.M = "M", e.Q = "Q", e.H = "H", e;
}({}), o = /* @__PURE__ */ function(e) {
	return e.Numeric = "Numeric", e.Alphanumeric = "Alphanumeric", e.Byte = "Byte", e;
}({}), s = {
	Numeric: 1,
	Alphanumeric: 2,
	Byte: 4
}, c = {
	L: 1,
	M: 0,
	Q: 3,
	H: 2
};
function l(e) {
	return c[e];
}
var u = [
	null,
	{
		L: {
			totalCodewords: 26,
			ecCodewordsPerBlock: 7,
			group1Blocks: 1,
			group1DataCodewords: 19,
			group2Blocks: 0,
			group2DataCodewords: 0
		},
		M: {
			totalCodewords: 26,
			ecCodewordsPerBlock: 10,
			group1Blocks: 1,
			group1DataCodewords: 16,
			group2Blocks: 0,
			group2DataCodewords: 0
		},
		Q: {
			totalCodewords: 26,
			ecCodewordsPerBlock: 13,
			group1Blocks: 1,
			group1DataCodewords: 13,
			group2Blocks: 0,
			group2DataCodewords: 0
		},
		H: {
			totalCodewords: 26,
			ecCodewordsPerBlock: 17,
			group1Blocks: 1,
			group1DataCodewords: 9,
			group2Blocks: 0,
			group2DataCodewords: 0
		}
	},
	{
		L: {
			totalCodewords: 44,
			ecCodewordsPerBlock: 10,
			group1Blocks: 1,
			group1DataCodewords: 34,
			group2Blocks: 0,
			group2DataCodewords: 0
		},
		M: {
			totalCodewords: 44,
			ecCodewordsPerBlock: 16,
			group1Blocks: 1,
			group1DataCodewords: 28,
			group2Blocks: 0,
			group2DataCodewords: 0
		},
		Q: {
			totalCodewords: 44,
			ecCodewordsPerBlock: 22,
			group1Blocks: 1,
			group1DataCodewords: 22,
			group2Blocks: 0,
			group2DataCodewords: 0
		},
		H: {
			totalCodewords: 44,
			ecCodewordsPerBlock: 28,
			group1Blocks: 1,
			group1DataCodewords: 16,
			group2Blocks: 0,
			group2DataCodewords: 0
		}
	},
	{
		L: {
			totalCodewords: 70,
			ecCodewordsPerBlock: 15,
			group1Blocks: 1,
			group1DataCodewords: 55,
			group2Blocks: 0,
			group2DataCodewords: 0
		},
		M: {
			totalCodewords: 70,
			ecCodewordsPerBlock: 26,
			group1Blocks: 1,
			group1DataCodewords: 44,
			group2Blocks: 0,
			group2DataCodewords: 0
		},
		Q: {
			totalCodewords: 70,
			ecCodewordsPerBlock: 18,
			group1Blocks: 2,
			group1DataCodewords: 17,
			group2Blocks: 0,
			group2DataCodewords: 0
		},
		H: {
			totalCodewords: 70,
			ecCodewordsPerBlock: 22,
			group1Blocks: 2,
			group1DataCodewords: 13,
			group2Blocks: 0,
			group2DataCodewords: 0
		}
	},
	{
		L: {
			totalCodewords: 100,
			ecCodewordsPerBlock: 20,
			group1Blocks: 1,
			group1DataCodewords: 80,
			group2Blocks: 0,
			group2DataCodewords: 0
		},
		M: {
			totalCodewords: 100,
			ecCodewordsPerBlock: 18,
			group1Blocks: 2,
			group1DataCodewords: 32,
			group2Blocks: 0,
			group2DataCodewords: 0
		},
		Q: {
			totalCodewords: 100,
			ecCodewordsPerBlock: 26,
			group1Blocks: 2,
			group1DataCodewords: 24,
			group2Blocks: 0,
			group2DataCodewords: 0
		},
		H: {
			totalCodewords: 100,
			ecCodewordsPerBlock: 16,
			group1Blocks: 4,
			group1DataCodewords: 9,
			group2Blocks: 0,
			group2DataCodewords: 0
		}
	},
	{
		L: {
			totalCodewords: 134,
			ecCodewordsPerBlock: 26,
			group1Blocks: 1,
			group1DataCodewords: 108,
			group2Blocks: 0,
			group2DataCodewords: 0
		},
		M: {
			totalCodewords: 134,
			ecCodewordsPerBlock: 24,
			group1Blocks: 2,
			group1DataCodewords: 43,
			group2Blocks: 0,
			group2DataCodewords: 0
		},
		Q: {
			totalCodewords: 134,
			ecCodewordsPerBlock: 18,
			group1Blocks: 2,
			group1DataCodewords: 15,
			group2Blocks: 2,
			group2DataCodewords: 16
		},
		H: {
			totalCodewords: 134,
			ecCodewordsPerBlock: 22,
			group1Blocks: 2,
			group1DataCodewords: 11,
			group2Blocks: 2,
			group2DataCodewords: 12
		}
	},
	{
		L: {
			totalCodewords: 172,
			ecCodewordsPerBlock: 18,
			group1Blocks: 2,
			group1DataCodewords: 68,
			group2Blocks: 0,
			group2DataCodewords: 0
		},
		M: {
			totalCodewords: 172,
			ecCodewordsPerBlock: 16,
			group1Blocks: 4,
			group1DataCodewords: 27,
			group2Blocks: 0,
			group2DataCodewords: 0
		},
		Q: {
			totalCodewords: 172,
			ecCodewordsPerBlock: 24,
			group1Blocks: 4,
			group1DataCodewords: 19,
			group2Blocks: 0,
			group2DataCodewords: 0
		},
		H: {
			totalCodewords: 172,
			ecCodewordsPerBlock: 28,
			group1Blocks: 4,
			group1DataCodewords: 15,
			group2Blocks: 0,
			group2DataCodewords: 0
		}
	},
	{
		L: {
			totalCodewords: 196,
			ecCodewordsPerBlock: 20,
			group1Blocks: 2,
			group1DataCodewords: 78,
			group2Blocks: 0,
			group2DataCodewords: 0
		},
		M: {
			totalCodewords: 196,
			ecCodewordsPerBlock: 18,
			group1Blocks: 4,
			group1DataCodewords: 31,
			group2Blocks: 0,
			group2DataCodewords: 0
		},
		Q: {
			totalCodewords: 196,
			ecCodewordsPerBlock: 18,
			group1Blocks: 2,
			group1DataCodewords: 14,
			group2Blocks: 4,
			group2DataCodewords: 15
		},
		H: {
			totalCodewords: 196,
			ecCodewordsPerBlock: 26,
			group1Blocks: 4,
			group1DataCodewords: 13,
			group2Blocks: 1,
			group2DataCodewords: 14
		}
	},
	{
		L: {
			totalCodewords: 242,
			ecCodewordsPerBlock: 24,
			group1Blocks: 2,
			group1DataCodewords: 97,
			group2Blocks: 0,
			group2DataCodewords: 0
		},
		M: {
			totalCodewords: 242,
			ecCodewordsPerBlock: 22,
			group1Blocks: 2,
			group1DataCodewords: 38,
			group2Blocks: 2,
			group2DataCodewords: 39
		},
		Q: {
			totalCodewords: 242,
			ecCodewordsPerBlock: 22,
			group1Blocks: 4,
			group1DataCodewords: 18,
			group2Blocks: 2,
			group2DataCodewords: 19
		},
		H: {
			totalCodewords: 242,
			ecCodewordsPerBlock: 26,
			group1Blocks: 4,
			group1DataCodewords: 14,
			group2Blocks: 2,
			group2DataCodewords: 15
		}
	},
	{
		L: {
			totalCodewords: 292,
			ecCodewordsPerBlock: 30,
			group1Blocks: 2,
			group1DataCodewords: 116,
			group2Blocks: 0,
			group2DataCodewords: 0
		},
		M: {
			totalCodewords: 292,
			ecCodewordsPerBlock: 22,
			group1Blocks: 3,
			group1DataCodewords: 36,
			group2Blocks: 2,
			group2DataCodewords: 37
		},
		Q: {
			totalCodewords: 292,
			ecCodewordsPerBlock: 20,
			group1Blocks: 4,
			group1DataCodewords: 16,
			group2Blocks: 4,
			group2DataCodewords: 17
		},
		H: {
			totalCodewords: 292,
			ecCodewordsPerBlock: 24,
			group1Blocks: 4,
			group1DataCodewords: 12,
			group2Blocks: 4,
			group2DataCodewords: 13
		}
	},
	{
		L: {
			totalCodewords: 346,
			ecCodewordsPerBlock: 18,
			group1Blocks: 2,
			group1DataCodewords: 68,
			group2Blocks: 2,
			group2DataCodewords: 69
		},
		M: {
			totalCodewords: 346,
			ecCodewordsPerBlock: 26,
			group1Blocks: 4,
			group1DataCodewords: 43,
			group2Blocks: 1,
			group2DataCodewords: 44
		},
		Q: {
			totalCodewords: 346,
			ecCodewordsPerBlock: 24,
			group1Blocks: 6,
			group1DataCodewords: 19,
			group2Blocks: 2,
			group2DataCodewords: 20
		},
		H: {
			totalCodewords: 346,
			ecCodewordsPerBlock: 28,
			group1Blocks: 6,
			group1DataCodewords: 15,
			group2Blocks: 2,
			group2DataCodewords: 16
		}
	}
], d = [
	[],
	[],
	[6, 18],
	[6, 22],
	[6, 26],
	[6, 30],
	[6, 34],
	[
		6,
		22,
		38
	],
	[
		6,
		24,
		42
	],
	[
		6,
		26,
		46
	],
	[
		6,
		28,
		50
	]
];
function f(e) {
	return 17 + 4 * e;
}
function p(e, t) {
	if (e < 1 || e > 9 || !u[e]) throw Error(`QRCodeBeauty: version ${e} is outside the supported range (1-9). This range covers payloads up to ~270 bytes at L correction, sufficient for URLs, phone numbers, SMS, and short vCards/WiFi configs. For larger payloads, shorten the data (e.g. use a short-link redirect) rather than requesting a higher version.`);
	return u[e][t];
}
function m(e, t) {
	let n = p(e, t);
	return n.group1Blocks * n.group1DataCodewords + n.group2Blocks * n.group2DataCodewords;
}
function h(e, t) {
	return t <= 9 ? {
		Numeric: 10,
		Alphanumeric: 9,
		Byte: 8
	}[e] : t <= 26 ? {
		Numeric: 12,
		Alphanumeric: 11,
		Byte: 16
	}[e] : {
		Numeric: 14,
		Alphanumeric: 13,
		Byte: 16
	}[e];
}
//#endregion
//#region src/core/matrix.ts
var g = /* @__PURE__ */ function(e) {
	return e[e.Unset = 0] = "Unset", e[e.FinderPattern = 1] = "FinderPattern", e[e.Separator = 2] = "Separator", e[e.TimingPattern = 3] = "TimingPattern", e[e.AlignmentPattern = 4] = "AlignmentPattern", e[e.FormatInfo = 5] = "FormatInfo", e[e.VersionInfo = 6] = "VersionInfo", e[e.Data = 7] = "Data", e[e.QuietZone = 8] = "QuietZone", e;
}({}), _ = class e {
	constructor(e) {
		this.version = e, this.size = f(e), this.modules = Array.from({ length: this.size }, () => Array(this.size).fill(null));
	}
	get(e, t) {
		return this.modules[e]?.[t] ?? null;
	}
	set(e, t, n, r, i = !0) {
		e < 0 || e >= this.size || t < 0 || t >= this.size || (this.modules[e][t] = {
			dark: n,
			type: r,
			reserved: i
		});
	}
	isReserved(e, t) {
		return this.modules[e]?.[t]?.reserved ?? !1;
	}
	placeFinderPattern(e, t) {
		for (let n = -1; n <= 7; n++) for (let r = -1; r <= 7; r++) {
			let i = e + n, a = t + r;
			if (!(i < 0 || i >= this.size || a < 0 || a >= this.size)) if (n >= 0 && n <= 6 && r >= 0 && r <= 6) {
				let e = n === 0 || n === 6 || r === 0 || r === 6 || n >= 2 && n <= 4 && r >= 2 && r <= 4;
				this.set(i, a, e, 1);
			} else this.set(i, a, !1, 2);
		}
	}
	placeAlignmentPattern(e, t) {
		for (let n = -2; n <= 2; n++) for (let r = -2; r <= 2; r++) {
			let i = n === -2 || n === 2 || r === -2 || r === 2 || n === 0 && r === 0;
			this.set(e + n, t + r, i, 4);
		}
	}
	placeAllAlignmentPatterns() {
		let e = d[this.version] ?? [];
		for (let t of e) for (let n of e) t <= 8 && n <= 8 || t <= 8 && n >= this.size - 9 || t >= this.size - 9 && n <= 8 || this.placeAlignmentPattern(t, n);
	}
	placeTimingPatterns() {
		for (let e = 8; e < this.size - 8; e++) {
			let t = e % 2 == 0;
			this.get(6, e) || this.set(6, e, t, 3), this.get(e, 6) || this.set(e, 6, t, 3);
		}
	}
	reserveFormatInfoAreas() {
		for (let e = 0; e <= 8; e++) this.get(8, e) || this.set(8, e, !1, 5), this.get(e, 8) || this.set(e, 8, !1, 5);
		for (let e = 0; e < 8; e++) this.set(8, this.size - 1 - e, !1, 5), this.set(this.size - 1 - e, 8, !1, 5);
		this.set(4 * this.version + 9, 8, !0, 5);
	}
	placeVersionInfo() {
		if (this.version < 7) return;
		let e = C(this.version);
		for (let t = 0; t < 18; t++) {
			let n = (e >> t & 1) == 1, r = Math.floor(t / 3), i = t % 3;
			this.set(r, this.size - 11 + i, n, 6), this.set(this.size - 11 + i, r, n, 6);
		}
	}
	placeFormatInfo(e, t) {
		let n = w(e, t);
		for (let e = 0; e < 15; e++) {
			let t = (n >> 14 - e & 1) == 1;
			e < 6 ? this.set(e, 8, t, 5) : e < 8 ? this.set(e + 1, 8, t, 5) : this.set(8, this.size - 15 + e, t, 5), e < 8 ? this.set(8, this.size - 1 - e, t, 5) : this.set(this.size - 15 + e, 8, t, 5);
		}
	}
	placeData(e) {
		let t = 0, n = !0, r = this.size - 1;
		for (; r > 0;) {
			r === 6 && r--;
			for (let i = 0; i < this.size; i++) {
				let a = n ? this.size - 1 - i : i;
				for (let n of [r, r - 1]) {
					if (this.isReserved(a, n)) continue;
					let r = t < e.length ? e[t] : 0;
					this.set(a, n, r === 1, 7, !1), t++;
				}
			}
			n = !n, r -= 2;
		}
	}
	applyMask(e) {
		let t = v[e];
		for (let e = 0; e < this.size; e++) for (let n = 0; n < this.size; n++) {
			let r = this.get(e, n);
			!r || r.reserved || t(e, n) && (this.modules[e][n] = {
				...r,
				dark: !r.dark
			});
		}
	}
	toDarkGrid() {
		return this.modules.map((e) => e.map((e) => e?.dark ?? !1));
	}
	toTypeGrid() {
		return this.modules.map((e) => e.map((e) => e?.type ?? 0));
	}
	clone() {
		let t = new e(this.version);
		return t.modules = this.modules.map((e) => e.map((e) => e ? { ...e } : null)), t;
	}
}, v = [
	(e, t) => (e + t) % 2 == 0,
	(e, t) => e % 2 == 0,
	(e, t) => t % 3 == 0,
	(e, t) => (e + t) % 3 == 0,
	(e, t) => (Math.floor(e / 2) + Math.floor(t / 3)) % 2 == 0,
	(e, t) => e * t % 2 + e * t % 3 == 0,
	(e, t) => (e * t % 2 + e * t % 3) % 2 == 0,
	(e, t) => ((e + t) % 2 + e * t % 3) % 2 == 0
], y = 1335, b = 21522, x = 7973, S = 0;
function C(e) {
	let t = e << 12;
	for (let e = 17; e >= 12; e--) t >> e & 1 && (t ^= x << e - 12);
	return (e << 12 | t) ^ S;
}
function w(e, t) {
	let n = l(e) << 3 | t, r = n << 10;
	for (let e = 14; e >= 10; e--) r >> e & 1 && (r ^= y << e - 10);
	return (n << 10 | r) ^ b;
}
function T(e) {
	let t = e.length, n = 0;
	for (let r = 0; r < t; r++) n += E(e[r]), n += E(e.map((e) => e[r]));
	for (let r = 0; r < t - 1; r++) for (let i = 0; i < t - 1; i++) {
		let t = e[r][i];
		t === e[r][i + 1] && t === e[r + 1][i] && t === e[r + 1][i + 1] && (n += 3);
	}
	let r = [
		!0,
		!1,
		!0,
		!0,
		!0,
		!1,
		!0,
		!1,
		!1,
		!1,
		!1
	], i = [
		!1,
		!1,
		!1,
		!1,
		!0,
		!1,
		!0,
		!0,
		!0,
		!1,
		!0
	];
	for (let a = 0; a < t; a++) n += D(e[a], r) * 40, n += D(e[a], i) * 40;
	for (let a = 0; a < t; a++) {
		let t = e.map((e) => e[a]);
		n += D(t, r) * 40, n += D(t, i) * 40;
	}
	let a = 0;
	for (let t of e) for (let e of t) e && a++;
	let o = a / (t * t) * 100, s = Math.abs(o - 50);
	return n += Math.floor(s / 5) * 10, n;
}
function E(e) {
	let t = 0, n = 1;
	for (let r = 1; r < e.length; r++) e[r] === e[r - 1] ? n++ : (n >= 5 && (t += n - 2), n = 1);
	return n >= 5 && (t += n - 2), t;
}
function D(e, t) {
	let n = 0;
	for (let r = 0; r <= e.length - t.length; r++) {
		let i = !0;
		for (let n = 0; n < t.length; n++) if (e[r + n] !== t[n]) {
			i = !1;
			break;
		}
		i && n++;
	}
	return n;
}
//#endregion
//#region src/core/dataTypes.ts
function O(e) {
	return e.replace(/([\\:;,])/g, "\\$1");
}
function k(e) {
	switch (e.type) {
		case "url": return /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(e.url) ? e.url : `https://${e.url}`;
		case "text": return e.text;
		case "phone": return `tel:${e.number.replace(/[^\d+]/g, "")}`;
		case "sms": return `sms:${e.number.replace(/[^\d+]/g, "")}${e.message ? `?body=${encodeURIComponent(e.message)}` : ""}`;
		case "email": {
			let t = [];
			e.subject && t.push(`subject=${encodeURIComponent(e.subject)}`), e.body && t.push(`body=${encodeURIComponent(e.body)}`);
			let n = t.length ? `?${t.join("&")}` : "";
			return `mailto:${e.address}${n}`;
		}
		case "wifi": {
			let t = e.encryption ?? "WPA", n = [`WIFI:T:${t === "nopass" ? "nopass" : t}`, `S:${O(e.ssid)}`];
			return t !== "nopass" && e.password && n.push(`P:${O(e.password)}`), e.hidden && n.push("H:true"), n.join(";") + ";;";
		}
		case "vcard": {
			let t = ["BEGIN:VCARD", "VERSION:3.0"], n = [e.firstName, e.lastName].filter(Boolean).join(" ");
			return t.push(`N:${O(e.lastName ?? "")};${O(e.firstName)};;;`), t.push(`FN:${O(n)}`), e.organization && t.push(`ORG:${O(e.organization)}`), e.phone && t.push(`TEL:${e.phone}`), e.email && t.push(`EMAIL:${e.email}`), e.url && t.push(`URL:${e.url}`), t.push("END:VCARD"), t.join("\n");
		}
		case "geo": return `geo:${e.latitude},${e.longitude}`;
		default: throw Error(`QRCodeBeauty: unsupported data input type: ${JSON.stringify(e)}`);
	}
}
//#endregion
//#region src/core/encoder.ts
function A(e, t) {
	let n = new r(), a = i(e), c = o.Byte;
	n.putBits(s[c], 4), n.putBits(a.length, h(c, t));
	for (let e of a) n.putBits(e, 8);
	return n;
}
var j = [236, 17];
function M(e, t) {
	let n = t * 8, r = Math.min(4, n - e.length);
	for (r > 0 && e.putBits(0, r); e.length % 8 != 0;) e.putBit(0);
	let i = e.toBytes(), a = 0;
	for (; i.length < t;) i.push(j[a % 2]), a++;
	if (i.length > t) throw Error(`QRCodeBeauty: encoded data (${i.length} codewords) exceeds capacity (${t} codewords) even after selecting the largest supported version. Shorten the input data or use a higher error-correction-capable version range.`);
	return i;
}
function N(e, t) {
	let n = i(e).length;
	for (let e = 1; e <= 9; e++) {
		let r = 4 + h(o.Byte, e), i = m(e, t) * 8;
		if (n <= Math.floor((i - r) / 8)) return e;
	}
	throw Error(`QRCodeBeauty: payload of ${n} bytes is too long to encode at error-correction level ${t} within supported versions 1-9 (max ~${Math.floor((m(9, t) * 8 - 16) / 8)} bytes at this level). Use a shorter payload (e.g. a short link instead of a long URL), or a lower EC level if a logo overlay is not required.`);
}
function ee(e, t, r) {
	let i = p(t, r), a = [], o = 0;
	for (let t = 0; t < i.group1Blocks; t++) {
		let t = e.slice(o, o + i.group1DataCodewords);
		o += i.group1DataCodewords;
		let r = n.encode(t, i.ecCodewordsPerBlock);
		a.push({
			data: t,
			ec: r
		});
	}
	for (let t = 0; t < i.group2Blocks; t++) {
		let t = e.slice(o, o + i.group2DataCodewords);
		o += i.group2DataCodewords;
		let r = n.encode(t, i.ecCodewordsPerBlock);
		a.push({
			data: t,
			ec: r
		});
	}
	let s = Math.max(...a.map((e) => e.data.length)), c = [];
	for (let e = 0; e < s; e++) for (let t of a) e < t.data.length && c.push(t.data[e]);
	for (let e = 0; e < i.ecCodewordsPerBlock; e++) for (let t of a) c.push(t.ec[e]);
	return c;
}
function te(e) {
	let t = [];
	for (let n of e) for (let e = 7; e >= 0; e--) t.push(+((n >> e & 1) == 1));
	return t;
}
function P(e) {
	let t = new _(e);
	return t.placeFinderPattern(0, 0), t.placeFinderPattern(0, t.size - 7), t.placeFinderPattern(t.size - 7, 0), t.placeAllAlignmentPatterns(), t.placeTimingPatterns(), t.reserveFormatInfoAreas(), t.placeVersionInfo(), t;
}
function F(t, n = a.H) {
	e.init();
	let r = k(t);
	if (r.length === 0) throw Error("QRCodeBeauty: cannot encode an empty payload.");
	let i = N(r, n), o = m(i, n), s = te(ee(M(A(r, i), o), i, n)), c = null;
	for (let e = 0; e < 8; e++) {
		let t = P(i);
		t.placeData(s), t.applyMask(e), t.placeFormatInfo(n, e);
		let r = T(t.toDarkGrid());
		(!c || r < c.score) && (c = {
			matrix: t,
			mask: e,
			score: r
		});
	}
	if (!c) throw Error("QRCodeBeauty: internal error — no mask candidate was produced.");
	return {
		matrix: c.matrix,
		version: i,
		errorCorrectionLevel: n,
		maskPattern: c.mask,
		payload: r,
		moduleCount: c.matrix.size
	};
}
//#endregion
//#region src/style/types.ts
function I(e) {
	return {
		type: "solid",
		color: e
	};
}
function ne(e, t = 0) {
	if (e.length < 2) throw Error("QRCodeBeauty: a gradient needs at least 2 color stops.");
	return {
		type: "linearGradient",
		stops: e,
		angleDegrees: t
	};
}
function re(e) {
	if (e.length < 2) throw Error("QRCodeBeauty: a gradient needs at least 2 color stops.");
	return {
		type: "radialGradient",
		stops: e
	};
}
var ie = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/, ae = /^(rgb|rgba|hsl|hsla)\(.+\)$|^[a-zA-Z]+$/;
function L(e) {
	return ie.test(e) || ae.test(e.trim());
}
function R(e, t) {
	if (e.type === "solid") {
		if (!L(e.color)) throw Error(`QRCodeBeauty: invalid color "${e.color}" for ${t}. Use a hex code (#rrggbb), rgb()/rgba()/hsl()/hsla(), or a CSS named color.`);
		return;
	}
	if (e.stops.length < 2) throw Error(`QRCodeBeauty: ${t} gradient needs at least 2 stops, got ${e.stops.length}.`);
	for (let n of e.stops) {
		if (n.offset < 0 || n.offset > 1) throw Error(`QRCodeBeauty: gradient stop offset for ${t} must be between 0 and 1, got ${n.offset}.`);
		if (!L(n.color)) throw Error(`QRCodeBeauty: invalid gradient stop color "${n.color}" for ${t}.`);
	}
}
//#endregion
//#region src/style/logo.ts
function oe(e) {
	let t = e.trim();
	return t.startsWith("data:image/png") ? "png" : t.startsWith("data:image/jpeg") || t.startsWith("data:image/jpg") ? "jpeg" : t.startsWith("data:image/svg+xml") || t.startsWith("<svg") ? "svg" : /^https?:\/\//.test(t) ? "url" : "unknown";
}
function se(e) {
	if (!e || e.trim().length === 0) throw Error("QRCodeBeauty: logo source cannot be empty.");
	let t = oe(e);
	if (t === "unknown") throw Error(`QRCodeBeauty: logo source format not recognized. Supported formats: PNG (data:image/png;base64,...), JPEG (data:image/jpeg;base64,...), SVG (data:image/svg+xml;...  or raw "<svg>...</svg>" markup), or an http(s) URL. Got a string starting with "${e.trim().slice(0, 30)}${e.trim().length > 30 ? "..." : ""}".`);
	t === "url" && console.warn("QRCodeBeauty: logo source is an external URL. This works, but means the rendered SVG depends on that URL staying reachable — if it goes offline, printed cards already in circulation are unaffected (the QR code's data doesn't change), but anyone re-rendering or re-exporting the SVG later (e.g. regenerating a PNG/PDF for reprint) will get a broken logo. A data: URI is recommended for anything intended for print.");
}
var z = {
	[a.L]: 0,
	[a.M]: .12,
	[a.Q]: .18,
	[a.H]: .24
}, B = {
	[a.L]: 0,
	[a.M]: .12,
	[a.Q]: .26,
	[a.H]: .33
};
function V(e) {
	return z[e];
}
function H(e) {
	return B[e];
}
function U(e, t, n = !1) {
	let r = V(t);
	if (r === 0) throw Error("QRCodeBeauty: a center logo requires error correction level M, Q, or H. Level L does not leave enough redundancy to safely cover the center with a logo. Re-create this code with a higher error correction level (recommended: H) before adding a logo.");
	let i = n ? H(t) : r;
	n && i === r && console.warn(`QRCodeBeauty: allowUnsafeSize has no additional headroom at error correction level ${t} (the safe and unsafe ceilings are the same at this level). Use level H for the largest available logo size.`);
	let a = e ?? r;
	if (a > i) throw Error(`QRCodeBeauty: requested logo size ratio ${a} exceeds the ${n ? "maximum (even with allowUnsafeSize)" : "safe maximum"} of ${i} for error correction level ${t}. ` + (n ? "This is a hard ceiling — beyond it, even a perfect scan can fail. Reduce sizeRatio, or reduce other sources of damage (use level H, avoid heavy dot insets, ensure clean prints)." : `Either reduce sizeRatio to ${i} or below, set allowUnsafeSize: true to opt into a higher (riskier) ceiling of ${H(t)}, or regenerate the code at a higher error correction level.`));
	if (a > r && n && console.warn(`QRCodeBeauty: logo size ratio ${a} exceeds the conservative safe default of ${r} for error correction level ${t}. This trades scan reliability for a larger logo — test the printed/displayed result with multiple phone cameras before shipping it to customers.`), a <= 0) throw Error(`QRCodeBeauty: logo sizeRatio must be greater than 0, got ${a}.`);
	return a;
}
function W(e, t) {
	let n = Math.max(1, Math.round(e * t)), r = Math.floor((e - n) / 2);
	return {
		startModule: r,
		endModule: r + n,
		moduleSpan: n
	};
}
//#endregion
//#region src/style/quality.ts
function G(e) {
	let t = [], { moduleCount: n, errorCorrectionLevel: r, moduleSize: i, quietZoneModules: o, dotRegion: s, finderRingRegion: c, finderEyeRegion: l, logoConfig: u } = e;
	o < 2 ? t.push({
		severity: "error",
		message: `Quiet zone is ${o} modules, below the safe minimum of 2. The ISO/IEC 18004 spec recommends 4. A too-small quiet zone is one of the most common real-world causes of scan failures, especially when the code is placed near other graphics or text (e.g. on a printed card next to other design elements) — scanners use the quiet zone to locate the code's edges.`
	}) : o < 4 && t.push({
		severity: "warning",
		message: `Quiet zone is ${o} modules; the spec-recommended value is 4. This may still scan reliably in good conditions but has less margin for off-angle or lower-quality scans.`
	});
	let d = n <= 25, f = s.inset ?? 0;
	d && f > .2 && t.push({
		severity: "warning",
		message: `This code is small (${n}x${n} modules — typical of short payloads like a phone number or short URL) and uses a dot inset of ${f}. Insets that look fine on larger codes shrink each module's effective printed/displayed size more noticeably on small codes. If this code will be printed small (e.g. on a business card) or displayed at a small size, consider reducing inset to 0.2 or lower, or increasing moduleSize to compensate.`
	}), d && s.shape && s.shape !== "square" && s.shape !== "circle" && s.shape !== "roundedSquare" && t.push({
		severity: "info",
		message: `This code is small (${n}x${n} modules) and uses the "${s.shape}" dot shape. Simpler shapes (square, circle, roundedSquare) tend to scan more reliably at small sizes than star/diamond/hexagon, since they preserve more fill area near each module's center.`
	});
	let p = s.shape && s.shape !== "square" || f > 0 || (s.cornerRadius ?? 0) > 0;
	if (r === a.L && p && t.push({
		severity: "warning",
		message: "Error correction level is L (~7% recovery) and custom dot styling is in use. L leaves very little margin for the module-shape/inset effects described above, print imperfections, or screen glare. Consider M or Q as a safer default whenever any styling beyond plain square modules is used; reserve L only for plain, unstyled codes where file size or visual density is the priority."
	}), c.fill.type === "solid" && K(c.fill.color) && t.push({
		severity: "error",
		message: `Finder ring color is set to a near-white color ("${c.fill.color}"). Against a typical white or light background, this makes the finder pattern (the 3 corner squares scanners use to locate the code) effectively invisible, which will cause scan failures regardless of error correction level.`
	}), l.fill.type === "solid" && K(l.fill.color) && t.push({
		severity: "warning",
		message: `Finder eye color is set to a near-white color ("${l.fill.color}"). If the ring around it is also light, the finder pattern as a whole will be hard for scanners to detect.`
	}), u) {
		let e = u.sizeRatio ?? V(r), n = V(r);
		u.allowUnsafeSize && e > n && t.push({
			severity: "warning",
			message: `Logo size ratio (${e}) exceeds the conservative safe default (${n}) for error correction level ${r}, using the allowUnsafeSize escape hatch. This trades scan reliability for a larger logo. Test the actual printed or displayed output with several different phone cameras before shipping this to customers — don't rely on a single test scan.`
		}), r !== a.H && t.push({
			severity: "info",
			message: `A logo is in use with error correction level ${r}. Level H is recommended whenever a logo is present, since it provides the most redundancy budget to spend on the area the logo covers.`
		});
	}
	return i < 4 && t.push({
		severity: "warning",
		message: `moduleSize is ${i}px. If this SVG is rendered/printed at native size rather than scaled up, modules this small risk falling below the minimum reliably-printable dot size on typical home/office printers (roughly 0.3-0.5mm per module is a common safe floor, depending on printer DPI).`
	}), {
		passed: !t.some((e) => e.severity === "error"),
		issues: t
	};
}
function K(e) {
	let t = e.trim().toLowerCase();
	if (t === "white" || t === "#fff" || t === "#ffffff") return !0;
	let n = t.match(/^#([0-9a-f]{6})$/);
	if (n) {
		let e = n[1], t = parseInt(e.slice(0, 2), 16), r = parseInt(e.slice(2, 4), 16), i = parseInt(e.slice(4, 6), 16);
		return t > 240 && r > 240 && i > 240;
	}
	return !1;
}
//#endregion
//#region src/style/render.ts
function ce() {
	let e = 0, t = Math.random().toString(36).slice(2, 8);
	return () => (e += 1, `qrb-grad-${t}-${e}`);
}
function q(e) {
	return e.map((e) => `<stop offset="${(e.offset * 100).toFixed(2)}%" stop-color="${Y(e.color)}" />`).join("");
}
function J(e, t, n) {
	if (e.type === "solid") return e.color;
	let r = n();
	if (e.type === "linearGradient") {
		let n = (e.angleDegrees ?? 0) * Math.PI / 180, i = 50 - Math.cos(n) * 50, a = 50 - Math.sin(n) * 50, o = 50 + Math.cos(n) * 50, s = 50 + Math.sin(n) * 50;
		t.push(`<linearGradient id="${r}" x1="${i}%" y1="${a}%" x2="${o}%" y2="${s}%">${q(e.stops)}</linearGradient>`);
	} else t.push(`<radialGradient id="${r}" cx="50%" cy="50%" r="50%">${q(e.stops)}</radialGradient>`);
	return `url(#${r})`;
}
function Y(e) {
	return e.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function X(e, t, n, r, i, a, o) {
	let s = n * i / 2, c = n - s * 2, l = e + n / 2, u = t + n / 2, d = e + s, f = t + s;
	switch (r) {
		case "circle": return `<circle cx="${l}" cy="${u}" r="${c / 2}" fill="${o}" />`;
		case "diamond": {
			let e = c / 2;
			return `<polygon points="${l},${u - e} ${l + e},${u} ${l},${u + e} ${l - e},${u}" fill="${o}" />`;
		}
		case "star": return `<polygon points="${le(l, u, c / 2, c / 4.5, 5)}" fill="${o}" />`;
		case "hexagon": return `<polygon points="${ue(l, u, c / 2)}" fill="${o}" />`;
		case "roundedSquare": {
			let e = c / 2 * Math.max(0, Math.min(1, a || .5));
			return `<rect x="${d}" y="${f}" width="${c}" height="${c}" rx="${e}" ry="${e}" fill="${o}" />`;
		}
		default: {
			let e = c / 2 * Math.max(0, Math.min(1, a || 0));
			return `<rect x="${d}" y="${f}" width="${c}" height="${c}" rx="${e}" ry="${e}" fill="${o}" />`;
		}
	}
}
function le(e, t, n, r, i) {
	let a = [], o = Math.PI / i, s = -Math.PI / 2;
	for (let c = 0; c < i * 2; c++) {
		let i = c % 2 == 0 ? n : r;
		a.push(`${e + Math.cos(s) * i},${t + Math.sin(s) * i}`), s += o;
	}
	return a.join(" ");
}
function ue(e, t, n) {
	let r = [];
	for (let i = 0; i < 6; i++) {
		let a = Math.PI / 3 * i - Math.PI / 2;
		r.push(`${e + Math.cos(a) * n},${t + Math.sin(a) * n}`);
	}
	return r.join(" ");
}
function de(e, t, n, r, i, a, o, s, c, l) {
	let u = J(a.fill, c, l), d = J(o.fill, c, l), f = a.backgroundFill ? J(a.backgroundFill, c, l) : s, p = r + t * n, m = i + e * n, h = n * Math.max(.4, Math.min(2, a.ringWidth ?? 1)), g, _ = a.shape ?? "square";
	if (_ === "circle") {
		let e = n * 7 / 2, t = e - h, r = p + n * 7 / 2, i = m + n * 7 / 2;
		g = `<circle cx="${r}" cy="${i}" r="${e}" fill="${u}" /><circle cx="${r}" cy="${i}" r="${Math.max(0, t)}" fill="${f}" />`;
	} else {
		let e = _ === "roundedSquare" ? n * 1.5 * Math.max(0, Math.min(1, a.cornerRadius ?? .5)) : 0, t = n * 7, r = Math.max(0, t - h * 2), i = h;
		g = `<rect x="${p}" y="${m}" width="${t}" height="${t}" rx="${e}" ry="${e}" fill="${u}" /><rect x="${p + i}" y="${m + i}" width="${r}" height="${r}" rx="${Math.max(0, e - h)}" ry="${Math.max(0, e - h)}" fill="${f}" />`;
	}
	let v = o.shape ?? "square", y = p + n * 2, b = m + n * 2, x = n * 3, S;
	if (v === "circle") S = `<circle cx="${y + x / 2}" cy="${b + x / 2}" r="${x / 2}" fill="${d}" />`;
	else if (v === "diamond") {
		let e = y + x / 2, t = b + x / 2, n = x / 2;
		S = `<polygon points="${e},${t - n} ${e + n},${t} ${e},${t + n} ${e - n},${t}" fill="${d}" />`;
	} else {
		let e = v === "roundedSquare" ? x / 2 * Math.max(0, Math.min(1, o.cornerRadius ?? .5)) : 0;
		S = `<rect x="${y}" y="${b}" width="${x}" height="${x}" rx="${e}" ry="${e}" fill="${d}" />`;
	}
	return `<g>${g}${S}</g>`;
}
function Z(e, t, n) {
	return e < 8 && t < 8 || e < 8 && t >= n - 8 || e >= n - 8 && t < 8;
}
function fe(e) {
	let { encoded: t, moduleSize: n, quietZoneModules: r, backgroundFill: i, dotRegion: a, finderRingRegion: o, finderEyeRegion: s, separatorFill: c, timingPatternRegion: l, alignmentPatternRegion: u, logoConfig: d, borderConfig: f } = e._internal(), p = t.moduleCount, m = (p + r * 2) * n, h = f ? f.width : 0, _ = m + h * 2, v = h, y = r * n + v, b = [], x = ce(), S = t.matrix.toDarkGrid(), C = t.matrix.toTypeGrid(), w = null;
	d && (w = W(p, U(d.sizeRatio, t.errorCorrectionLevel, d.allowUnsafeSize ?? !1)));
	let T = J(i, b, x), E = J(a.fill, b, x), D = J(c, b, x), O = J(l.fill, b, x), k = J(u.fill, b, x), A = [];
	if (A.push(`<rect x="${v}" y="${v}" width="${m}" height="${m}" fill="${T}" />`), f) {
		let e = J(f.color, b, x), t = f.width / 2, n = f.cornerRadius ?? 0;
		A.push(`<rect x="${t}" y="${t}" width="${_ - f.width}" height="${_ - f.width}" rx="${n}" ry="${n}" fill="none" stroke="${e}" stroke-width="${f.width}" />`);
	}
	let j = [
		[0, 0],
		[0, p - 7],
		[p - 7, 0]
	];
	for (let [e, t] of j) A.push(de(e, t, n, y, y, o, s, T, b, x));
	for (let e = 0; e < p; e++) for (let t = 0; t < p; t++) {
		if (Z(e, t, p) || w && e >= w.startModule && e < w.endModule && t >= w.startModule && t < w.endModule) continue;
		let r = C[e][t], i = S[e][t], o = y + t * n, s = y + e * n;
		if (r === g.Separator) {
			A.push(`<rect x="${o}" y="${s}" width="${n}" height="${n}" fill="${D}" />`);
			continue;
		}
		if (r === g.TimingPattern) {
			if (!i) continue;
			A.push(X(o, s, n, l.shape, l.inset ?? 0, l.cornerRadius ?? 0, O));
			continue;
		}
		if (r === g.AlignmentPattern) {
			if (!i) continue;
			let e = u.shape ?? "square", t = e === "roundedSquare" ? n * Math.max(0, Math.min(1, u.cornerRadius ?? .5)) : 0;
			e === "circle" ? A.push(`<circle cx="${o + n / 2}" cy="${s + n / 2}" r="${n / 2}" fill="${k}" />`) : A.push(`<rect x="${o}" y="${s}" width="${n}" height="${n}" rx="${t}" ry="${t}" fill="${k}" />`);
			continue;
		}
		i && A.push(X(o, s, n, a.shape, a.inset ?? 0, a.cornerRadius ?? 0, E));
	}
	if (d && w) {
		let e = y + w.startModule * n, t = y + w.startModule * n, r = w.moduleSpan * n, i = d.frameShape ?? "roundedSquare", a = d.cornerRadius ?? .18, o = (d.padding ?? .08) * r, s = e + o, c = t + o, l = r - o * 2;
		if (d.backgroundFill) if (i === "circle") A.push(`<circle cx="${e + r / 2}" cy="${t + r / 2}" r="${r / 2}" fill="${Y(d.backgroundFill)}" />`);
		else {
			let n = i === "roundedSquare" ? a * r : 0;
			A.push(`<rect x="${e}" y="${t}" width="${r}" height="${r}" rx="${n}" ry="${n}" fill="${Y(d.backgroundFill)}" />`);
		}
		let u = `logo-clip-${x()}`;
		if (i === "circle") {
			let e = s + l / 2, t = c + l / 2, n = l / 2;
			b.push(`<clipPath id="${u}" clipPathUnits="userSpaceOnUse"><circle cx="${e}" cy="${t}" r="${n}" /></clipPath>`);
		} else {
			let e = i === "roundedSquare" ? Math.max(0, Math.min(1, a)) * l : 0;
			b.push(`<clipPath id="${u}" clipPathUnits="userSpaceOnUse"><rect x="${s}" y="${c}" width="${l}" height="${l}" rx="${e}" ry="${e}" /></clipPath>`);
		}
		A.push(`<image x="${s}" y="${c}" width="${l}" height="${l}" href="${Y(d.source)}" preserveAspectRatio="xMidYMid meet" clip-path="url(#${u})" />`);
	}
	let M = b.length ? `<defs>${b.join("")}</defs>` : "";
	return `<svg xmlns="http://www.w3.org/2000/svg" width="${_}" height="${_}" viewBox="0 0 ${_} ${_}">` + M + A.join("") + "</svg>";
}
//#endregion
//#region src/style/QRCodeBeauty.ts
var Q = I("#000000"), $ = I("#ffffff"), pe = class {
	constructor(e) {
		this.backgroundFill = $, this.dotRegion = {
			fill: Q,
			shape: "square",
			inset: 0,
			cornerRadius: 0
		}, this.finderRingRegion = {
			fill: Q,
			shape: "square"
		}, this.finderEyeRegion = {
			fill: Q,
			shape: "square"
		}, this.separatorFill = $, this.timingPatternRegion = null, this.alignmentPatternRegion = null, this.logoConfig = null, this.borderConfig = null;
		let t = e.errorCorrectionLevel ?? a.H;
		if (this.encoded = F(e.data, t), this.moduleSize = e.moduleSize ?? 10, this.quietZoneModules = e.quietZoneModules ?? 4, this.moduleSize <= 0) throw Error(`QRCodeBeauty: moduleSize must be greater than 0, got ${this.moduleSize}.`);
		if (this.quietZoneModules < 0) throw Error(`QRCodeBeauty: quietZoneModules cannot be negative, got ${this.quietZoneModules}.`);
		this.quietZoneModules < 2 && console.warn(`QRCodeBeauty: quietZoneModules is set to ${this.quietZoneModules}, below the recommended minimum of 2. This increases the risk of scan failures, especially on lower-quality prints. Recommended: 4.`);
	}
	setBackgroundColor(e) {
		return R(e, "background"), this.backgroundFill = e, this;
	}
	setDotColor(e) {
		return R(e, "data modules"), this.dotRegion = {
			...this.dotRegion,
			fill: e
		}, this;
	}
	setDotShape(e) {
		let t = this.dotRegion.inset ?? 0;
		if (e === "star" && t > .4) throw Error(`QRCodeBeauty: cannot switch to the "star" shape while dot inset is set to ${t}. The star shape has less fill area per inset step than other shapes, so it requires inset <= 0.4. Call setDotInset(0.4) or lower before switching to star, or reduce the inset after switching.`);
		return this.dotRegion = {
			...this.dotRegion,
			shape: e
		}, this;
	}
	setDotInset(e) {
		let t = this.dotRegion.shape ?? "square", n = t === "star" ? .4 : .6;
		if (e < 0 || e > n) throw Error(`QRCodeBeauty: dot inset must be between 0 and ${n} for shape "${t}"` + (t === "star" ? " (the star shape has less fill area per inset step than other shapes, so its safe ceiling is lower)." : " (values above this risk unscannable modules).") + ` Got ${e}.`);
		return this.dotRegion = {
			...this.dotRegion,
			inset: e
		}, this;
	}
	setDotCornerRadius(e) {
		if (e < 0 || e > 1) throw Error(`QRCodeBeauty: corner radius must be between 0 and 1, got ${e}.`);
		return this.dotRegion = {
			...this.dotRegion,
			cornerRadius: e
		}, this;
	}
	setFinderRingColor(e) {
		return R(e, "finder ring"), this.finderRingRegion = {
			...this.finderRingRegion,
			fill: e
		}, this;
	}
	setFinderRingShape(e) {
		return this.finderRingRegion = {
			...this.finderRingRegion,
			shape: e
		}, this;
	}
	setFinderRingCornerRadius(e) {
		if (e < 0 || e > 1) throw Error(`QRCodeBeauty: corner radius must be between 0 and 1, got ${e}.`);
		return this.finderRingRegion = {
			...this.finderRingRegion,
			cornerRadius: e
		}, this;
	}
	setFinderRingWidth(e) {
		if (e < .4 || e > 2) throw Error(`QRCodeBeauty: finder ring width must be between 0.4 and 2.0 (1.0 = standard), got ${e}. Below 0.4 risks scanners failing to detect the finder pattern; above 2.0 encroaches on the separator and eye.`);
		return this.finderRingRegion = {
			...this.finderRingRegion,
			ringWidth: e
		}, this;
	}
	setFinderRingBackground(e) {
		return R(e, "finder ring background"), this.finderRingRegion = {
			...this.finderRingRegion,
			backgroundFill: e
		}, this;
	}
	setFinderEyeColor(e) {
		return R(e, "finder eye"), this.finderEyeRegion = {
			...this.finderEyeRegion,
			fill: e
		}, this;
	}
	setFinderEyeShape(e) {
		return this.finderEyeRegion = {
			...this.finderEyeRegion,
			shape: e
		}, this;
	}
	setFinderEyeCornerRadius(e) {
		if (e < 0 || e > 1) throw Error(`QRCodeBeauty: corner radius must be between 0 and 1, got ${e}.`);
		return this.finderEyeRegion = {
			...this.finderEyeRegion,
			cornerRadius: e
		}, this;
	}
	setFinderPatternColor(e) {
		return this.setFinderRingColor(e), this.setFinderEyeColor(e), this;
	}
	setSeparatorColor(e) {
		return R(e, "separator"), this.separatorFill = e, this;
	}
	setTimingPatternColor(e) {
		R(e, "timing pattern");
		let t = this.timingPatternRegion ?? { ...this.dotRegion };
		return this.timingPatternRegion = {
			...t,
			fill: e
		}, this;
	}
	setTimingPatternShape(e) {
		let t = this.timingPatternRegion ?? { ...this.dotRegion };
		return this.timingPatternRegion = {
			...t,
			shape: e
		}, this;
	}
	setAlignmentPatternColor(e) {
		R(e, "alignment pattern");
		let t = this.alignmentPatternRegion ?? { ...this.dotRegion };
		return this.alignmentPatternRegion = {
			...t,
			fill: e
		}, this;
	}
	setAlignmentPatternShape(e) {
		let t = this.alignmentPatternRegion ?? { ...this.dotRegion };
		return this.alignmentPatternRegion = {
			...t,
			shape: e
		}, this;
	}
	matchAlignmentPatternToFinderEye() {
		return this.alignmentPatternRegion = { ...this.finderEyeRegion }, this;
	}
	setLogo(e) {
		return se(e.source), U(e.sizeRatio, this.encoded.errorCorrectionLevel, e.allowUnsafeSize ?? !1), this.logoConfig = e, this;
	}
	clearLogo() {
		return this.logoConfig = null, this;
	}
	setQRBorder(e) {
		if (R(e.color, "QR border"), e.width <= 0) throw Error(`QRCodeBeauty: border width must be greater than 0, got ${e.width}.`);
		return this.borderConfig = e, this;
	}
	clearQRBorder() {
		return this.borderConfig = null, this;
	}
	getErrorCorrectionLevel() {
		return this.encoded.errorCorrectionLevel;
	}
	getVersion() {
		return this.encoded.version;
	}
	getModuleCount() {
		return this.encoded.moduleCount;
	}
	getPayload() {
		return this.encoded.payload;
	}
	getImageSizePixels() {
		return (this.encoded.moduleCount + this.quietZoneModules * 2) * this.moduleSize + (this.borderConfig ? this.borderConfig.width * 2 : 0);
	}
	getScanQualityReport() {
		return G({
			moduleCount: this.encoded.moduleCount,
			errorCorrectionLevel: this.encoded.errorCorrectionLevel,
			moduleSize: this.moduleSize,
			quietZoneModules: this.quietZoneModules,
			dotRegion: this.dotRegion,
			finderRingRegion: this.finderRingRegion,
			finderEyeRegion: this.finderEyeRegion,
			logoConfig: this.logoConfig
		});
	}
	toSVG(e) {
		if (!e?.skipQualityCheck) {
			let e = this.getScanQualityReport();
			for (let t of e.issues) {
				let e = t.severity === "error" ? "QRCodeBeauty [SCAN RISK]" : t.severity === "warning" ? "QRCodeBeauty [warning]" : "QRCodeBeauty [info]";
				t.severity === "error" ? console.error(`${e}: ${t.message}`) : console.warn(`${e}: ${t.message}`);
			}
		}
		return fe(this);
	}
	_internal() {
		return {
			encoded: this.encoded,
			moduleSize: this.moduleSize,
			quietZoneModules: this.quietZoneModules,
			backgroundFill: this.backgroundFill,
			dotRegion: this.dotRegion,
			finderRingRegion: this.finderRingRegion,
			finderEyeRegion: this.finderEyeRegion,
			separatorFill: this.separatorFill,
			timingPatternRegion: this.timingPatternRegion ?? this.dotRegion,
			alignmentPatternRegion: this.alignmentPatternRegion ?? this.dotRegion,
			logoConfig: this.logoConfig,
			borderConfig: this.borderConfig
		};
	}
};
//#endregion
export { a as ErrorCorrectionLevel, pe as QRCodeBeauty, ne as linearGradient, re as radialGradient, I as solid };
