'use strict';
// elin-sp 1.6.4

const fs = require('fs');
const path = require('path');
const { PERIOD } = require('./tick');

const FIXED_SPEED_TYPES = new Set(['shootingmovingskill', 'movingCharge']);
const SAMPLES = 15, BUFF_SAMPLES = 30;
const KINDS = ['len', 'lsp', 'dist', 'aos', 'bt'];
const NOCTENIUM = [71, 920, 921, 922, 4048, 6054, 6066, 5010043, 5010054, 5010059, 5010064, 5010085, 999010000, 999020109, 999020117];
const SETUPS = 24;
const SPREAD = 15;

function median(a) {
    const s = a.slice().sort((x, y) => x - y);
    return s[Math.floor(s.length / 2)];
}

const isObject = v => !!v && typeof v === 'object' && !Array.isArray(v);
const isList = v => Array.isArray(v) && v.length > 0 && v.every(Number.isFinite);

const NO_BUFFS = { has: () => false };

class SkillBook {
    constructor(data, opts) {
        opts = opts || {};
        this.templateId = data.templateId;
        this.skills = data.skills;
        this.seed = opts.seed || null;
        this.file = opts.file || null;
        this.blockers = opts.blockers || {};
        this.ofBase = !!opts.speedOfBase;
        this.fixedTypes = opts.fixedTypes || [];
        this.freeTypes = opts.attackSpeedTypes || [];
        this.paceTypes = opts.paceTypes || [];
        this.plainConnect = opts.plainConnect || [];
        this.walkConnect = opts.walkConnect || [];
        this.lockOn = !!opts.lockOn;
        this.holds = opts.holds || {};
        this.buffChain = !!opts.buffChain;
        this.rearOnly = new Map();
        const ro = opts.rearOnly || {};
        for (const id of Object.keys(this.skills)) if (ro[Math.floor(id / 10000)] !== undefined) this.rearOnly.set(this.skills[id], ro[Math.floor(id / 10000)]);
        this.again = opts.again || [];
        this.closed = new Set(Object.keys(this.skills).filter(id => (opts.closed || []).indexOf(Math.floor(id / 10000)) !== -1).map(id => this.skills[id]));
        this.abn = NO_BUFFS;
        this.stances = opts.stances || [];
        this.epData = opts.ep || { perks: {}, polish: [] };
        this.perks = null;
        this.polish = null;
        this.learned = this.blank();
        this.glyphSpeeds = opts.glyphSpeeds || [];
        this.glyphF = {};
        for (const r of this.glyphSpeeds) this.glyphF[r.group] = null;
        this.glyphConnect = opts.glyphConnect || {};
        this.instead = {};
        this.charges = opts.charges || null;
        this.chargeF = {};
        this.odd = {};
        this.dirty = false;
        this.touched = {};
        this.chars = {};
        this.char = null;
        this.mine = new Set();
        this.wiped = false;
        if (this.file || this.seed) this.load();
    }

    blank() { return Object.assign({ v: 1 }, this.ofBase ? { ofBase: true } : {}, this.fixedTypes.length ? { fixed: this.fixedTypes.join() } : {}, { len: {}, lsp: {}, mul: {}, scale: {}, dist: {}, aos: {}, bt: {} }); }

    load() {
        this.learned = this.blank(); this.odd = {}; this.touched = {}; this.chars = {}; this.mine = new Set(); this.char = null;
        const read = f => { try { const l = JSON.parse(fs.readFileSync(f, 'utf8')); return isObject(l) && l.v === 1 ? l : {}; } catch (e) { return {}; } };
        const own = this.file ? read(this.file) : {};
        for (const l of [this.seed ? read(this.seed) : {}, own]) for (const k of KINDS) if (isObject(l[k])) for (const id of Object.keys(l[k])) if (k === 'path' || isList(l[k][id])) this.learned[k] = Object.assign(this.learned[k] || {}, { [id]: l[k][id] });
        for (const id of Object.keys(this.learned.len)) if (this.tail(id) && this.learned.len[id].some(v => v > this.skills[id].len * 1.3)) { delete this.learned.len[id]; delete this.learned.lsp[id]; }
        if (!this.fits(own)) return;
        if (isObject(own.chars)) for (const c of Object.keys(own.chars)) this.chars[c] = this.character(own.chars[c]);
    }
    fits(l) { return !!l.ofBase === this.ofBase && (l.fixed || '') === this.fixedTypes.join(); }
    character(c) {
        const out = { mul: {}, scale: {} };
        if (!isObject(c)) return out;
        if (isObject(c.mul)) for (const id of Object.keys(c.mul)) if (isObject(c.mul[id]) && !(this.skills[id] && this.skills[id].ias)) for (const k of Object.keys(c.mul[id])) if (isList(c.mul[id][k])) (out.mul[id] || (out.mul[id] = {}))[k] = c.mul[id][k];
        if (isObject(c.scale)) for (const id of Object.keys(c.scale)) if (c.scale[id] > 0) out.scale[id] = c.scale[id];
        return out;
    }
    setCharacter(key) {
        key = key || null;
        if (key === this.char) return;
        this.stash();
        const c = key && this.chars[key], first = this.char === null && key;
        this.char = key;
        if (c) { this.learned.mul = c.mul; this.learned.scale = c.scale; }
        else if (first) this.dirty = true;
        else { this.learned.mul = {}; this.learned.scale = {}; }
    }
    stash() { if (!this.char) return; this.chars[this.char] = { mul: this.learned.mul, scale: this.learned.scale }; if (this.dirty) this.mine.add(this.char); }
    touch(kind, id) { this.dirty = true; (this.touched[kind] || (this.touched[kind] = new Set())).add(String(id)); }

    save() {
        if (!this.file || !this.dirty) return true;
        this.stash();
        const tmp = this.file + '.tmp';
        try {
            let l = {};
            if (!this.wiped) {
                let text = null;
                try { text = fs.readFileSync(this.file, 'utf8'); } catch (e) { if (e.code !== 'ENOENT') throw e; }
                if (text !== null) { try { l = JSON.parse(text); } catch (e) {} }
                if (!isObject(l) || l.v !== 1) l = {};
            }
            if (!this.fits(l)) { delete l.mul; delete l.chars; }
            delete l.ofBase; delete l.fixed;
            l = Object.assign({ v: 1 }, this.ofBase ? { ofBase: true } : {}, this.fixedTypes.length ? { fixed: this.fixedTypes.join() } : {}, l);
            for (const t of Object.keys(this.touched)) for (const k of t === 'len' ? ['len', 'lsp'] : [t]) {
                if (!isObject(l[k])) l[k] = {};
                for (const id of this.touched[t]) if ((this.learned[k] || {})[id] === undefined) delete l[k][id]; else l[k][id] = this.learned[k][id];
            }
            if (this.mine.size) { if (!isObject(l.chars)) l.chars = {}; for (const c of this.mine) l.chars[c] = this.chars[c]; delete l.mul; delete l.scale; }
            fs.mkdirSync(path.dirname(this.file), { recursive: true });
            fs.writeFileSync(tmp, JSON.stringify(l));
            fs.renameSync(tmp, this.file);
        } catch (e) {
            this.saveError = e.message;
            try { fs.unlinkSync(tmp); } catch (e2) {}
            return false;
        }
        this.dirty = false; this.touched = {}; this.mine = new Set(); this.wiped = false;
        return true;
    }

    forget() {
        const file = this.file, char = this.char;
        this.file = null; this.load();
        this.file = file; this.char = char; this.wiped = this.dirty = true;
    }

    get(id) { return this.skills[id] || null; }
    group(id) { return Math.floor(id / 10000); }
    stem(id) {
        const d = this.skills[id];
        if (!d) return '#' + id;
        if (d.stem === undefined) d.stem = d.name.replace(/^Lv\d+_/, '').replace(/_(rearCancel|immediateCancel|Continuous|Countinuous|Change|Long|Short)$/, '');
        return d.stem;
    }
    sameSkill(a, b) { return this.group(a) === this.group(b) && this.stem(a) === this.stem(b); }

    aim(d) { return this.lockOn && !!d && d.type === 'movingSkill' && d.next > 0; }
    shot(id) {
        if (!this.lockOn) return false;
        if (!this._shots) { this._shots = new Set(); for (const k of Object.keys(this.skills)) if (this.aim(this.skills[k])) this._shots.add(this.skills[k].next); }
        return this._shots.has(id);
    }

    charging(id) { const d = this.skills[id]; return !!this.charges && !!d && d.type === 'movingCharge' && !!d.charge && d.charge.stages.length > 0; }
    grants(id) { if (!this._grants) { this._grants = new Map(); for (const k of Object.keys(this.skills)) { const c = this.skills[k].charge; if (c && c.grant) this._grants.set(c.grant, Number(k)); } } return this._grants.get(id) || 0; }
    chargeShot(id, k) { const d = this.skills[id], s = d && d.charge && d.charge.stages[k]; return s && this.skills[s.shot] ? s.shot : 0; }
    oneShot(id) { const d = this.skills[id]; return !!(d && d.charge) && d.charge.stages.every(s => s.shot === d.charge.stages[0].shot); }
    shotOf(id, shot) { const d = this.skills[id]; return !!(d && d.charge && d.charge.stages.some(s => s.shot === shot)); }
    chargeRate(id, base, abn) {
        let v = base + (this.chargeF[this.group(id)] || 0);
        const b = (this.charges && this.charges.buffs) || {};
        for (const k of Object.keys(b)) if (abn.has(Number(k))) { const x = [].concat(b[k]); if (x.length === 1 || x.indexOf(this.group(id), 1) !== -1) v += x[0] - 1; }
        return v > 0.1 ? v : 1;
    }
    stageStarts(id, rate) {
        const st = this.skills[id].charge.stages, out = [0];
        for (let k = 1; k < st.length; k++) out.push(out[k - 1] + st[k - 1].dur / rate);
        return out;
    }

    drain(id) { const d = this.skills[id]; return !!d && d.type === 'drain' && !!this.holds[this.group(id)]; }

    fixedSpeed(d) { return d.ias || (FIXED_SPEED_TYPES.has(d.type) && this.freeTypes.indexOf(d.type) === -1) || this.fixedTypes.indexOf(d.type) !== -1; }
    speed(id, base) {
        const d = this.skills[id];
        return (d && this.fixedSpeed(d) ? 1 : base) * this.factor(id);
    }
    pace(id, base) {
        const d = this.skills[id];
        return this.hasPace(d) && base > 0 ? base * this.glyphFactor(id, true) : 1;
    }
    afterBlock(g) { return Object.keys(this.skills).some(id => this.group(Number(id)) === Number(g) && this.skills[id].oads); }
    hasPace(d) { return !!d && this.paceTypes.indexOf(d.type) !== -1 && !this.aim(d) && !d.ias; }
    epFor(id) {
        if (!this._ep) this._ep = {};
        const cat = (this.skills[id] && this.skills[id].cat) || [], P = this.epData.perks;
        return this._ep[id] || (this._ep[id] = Object.keys(P).filter(k => cat.indexOf(P[k].cat) !== -1).map(k => ({ perk: Number(k), v: P[k].v })));
    }
    epAdds(id) {
        let a = 0;
        for (const e of this.epFor(id)) { if (!this.perks) return null; const l = Math.min(this.perks[e.perk] || 0, e.v.length); if (l > 0) a += e.v[l - 1] - 1; }
        return Math.round(a * 1000) / 1000;
    }
    glyphFactor(id, pace) { return this.explained(id, this.glyphF[this.group(id)] || 1, this.epAdds(id) || 0, pace); }
    explained(id, glyph, ep, pace) { const d = this.skills[id]; return (d && this.aim(d) && this.fixedSpeed(d)) || (!pace && this.hasPace(d)) ? 1 : Math.round((glyph + ep) * 1000) / 1000; }
    setBuild(perks, polish) { this.perks = perks; this.polish = polish; }
    setGlyphs(on, one) {
        this.instead = {};
        if (on) for (const id of Object.keys(this.glyphConnect)) if (on.get(Number(id))) Object.assign(this.instead, this.glyphConnect[id]);
        if (this.charges) for (const r of this.charges.glyphs || []) {
            let v = 0;
            if (on) for (const id of Object.keys(r.glyphs)) if (on.get(Number(id))) v = Math.max(v, r.glyphs[id] - 1);
            this.chargeF[r.group] = v;
        }
        for (const r of this.glyphSpeeds) {
            if (one && !r.glyphs[one]) continue;
            let f = null;
            if (on) { f = 1; for (const id of Object.keys(r.glyphs)) if (on.get(Number(id))) f = Math.max(f, r.glyphs[id]); }
            this.glyphF[r.group] = f;
        }
    }
    setup(id) {
        const out = [], g = this.glyphF[this.group(id)], e = this.epAdds(id);
        if (g === null) out.push('?g'); else if (g > 1) out.push('g' + g);
        if (e === null) out.push('?e'); else if (e > 0) out.push('e' + e);
        for (const o of this.polish || []) out.push('p' + o);
        if (NOCTENIUM.some(b => this.abn.has(b))) out.push('n');
        for (const b of this.stances) if (this.abn.has(b)) out.push('s' + b);
        return out.join(' ');
    }
    factor(id) {
        const m = this.learned.mul[id], known = this.glyphFactor(id);
        if (!m) return known;
        const key = this.setup(id);
        if (m[key]) return this.usual(m[key], known);
        const here = key.split(' '), noG = here.indexOf('?g') !== -1, noE = here.indexOf('?e') !== -1;
        let best = null, most = -1;
        for (const k of Object.keys(m)) {
            const had = k ? k.split(' ') : [];
            if (had.some(x => here.indexOf(x) === -1 && !(noG && x[0] === 'g') && !(noE && x[0] === 'e') && (x[0] !== 'p' || this.epData.polish.indexOf(Number(x.slice(1))) !== -1))) continue;
            const n = had.filter(x => here.indexOf(x) !== -1).length;
            if (n >= most) { most = n; best = k; }
        }
        if (best === null) return known;
        const part = c => { const x = best.split(' ').find(y => y[0] === c); return x ? Number(x.slice(1)) : 0; }, then = this.explained(id, part('g') || 1, part('e')), was = this.usual(m[best], then);
        if (noG) return was;
        const f = Math.round((known + was - (noE ? this.explained(id, part('g') || 1, 0) : then)) * 1000) / 1000;
        return f > 0.2 ? f : known;
    }
    usual(h, plain) {
        if (!h || !h.length) return 0;
        const at = v => Math.abs(v - plain) < 0.003;
        if (!at(h[h.length - 1]) && h.slice(0, -1).every(at)) return h[h.length - 1];
        if (h[h.length - 1] === h[h.length - 2]) return h[h.length - 1];
        let best = h[h.length - 1], bestN = 0;
        for (let i = h.length - 1; i >= 0; i--) {
            let n = 0;
            for (const v of h) if (v === h[i]) n++;
            if (n > bestN) { bestN = n; best = h[i]; }
        }
        return best;
    }
    learnSpeed(id, observed, base) {
        const d = this.skills[id];
        if (!d || !(observed > 0) || !(base > 0)) return;
        const f = Math.round(observed / (this.fixedSpeed(d) ? 1 : base) * 1000) / 1000;
        if (!(f > 0.2 && f < 5)) return;
        const key = this.setup(id), m = this.learned.mul[id] || (this.learned.mul[id] = {}), h = m[key] || [];
        h.push(f);
        if (h.length > 5) h.shift();
        delete m[key]; m[key] = h;
        const all = Object.keys(m);
        if (all.length > SETUPS) delete m[all[0]];
        this.dirty = true;
    }

    lenOf(id) {
        const own = this.learned.len[id];
        if (own && own.length) return id;
        const d = this.skills[id];
        if (!d || !d.ag) return id;
        if (!this._kin) { this._kin = {}; for (const k of Object.keys(this.skills)) { const g = this.skills[k].ag; if (g) (this._kin[g] = this._kin[g] || []).push(Number(k)); } }
        let best = id, n = 0;
        for (const k of this._kin[d.ag]) { const o = this.skills[k], s = o.move === d.move && this.learned.len[k]; if (s && s.length > n) { n = s.length; best = k; } }
        return best;
    }
    plainIn(d) { return this.plainConnect.some(c => (d.cat || []).indexOf(c) !== -1); }
    len(id, sp) { const l = this.lenBase(id); return l && sp > 0 ? l + this.tail(id) * sp : l; }
    tail(id) { const d = this.skills[id]; return (d && d.tail) || 0; }
    lenBase(id) {
        const s = this.learned.len[this.lenOf(id)], d = this.skills[id];
        if (d && (d.type === 'dash' || this.aim(d) || this.drain(id) || this.charging(id))) return 0;
        if (s && (s.length >= 3 || (s.length && !(d && d.len && (d.move > 0 || d.fix))))) return median(s);
        return d && d.len ? d.len : 0;
    }
    lenHi(id, sp) { const l = this.lenBase(id); return l ? this.highest(id, l) + (sp > 0 ? this.tail(id) * sp : 0) : 0; }
    highest(id, l) {
        const s = this.learned.len[this.lenOf(id)];
        if (!s || s.length < 5) return l + 12;
        let hi = l;
        for (const v of s) if (v > hi && v <= l + SPREAD) hi = v;
        return Math.max(l + 6, hi + 3);
    }
    lenLo(id, sp) { const l = this.lenBase(id); return l ? this.lowest(id, l) + (sp > 0 ? this.tail(id) * sp : 0) : 0; }
    lowest(id, l) {
        const s = this.learned.len[this.lenOf(id)];
        if (!s || s.length < 5) return l - 12;
        let lo = l;
        for (const v of s) if (v < lo && v >= l - SPREAD) lo = v;
        return Math.min(l - 6, lo - 3);
    }
    learnLen(id, v, sp) {
        if (!(v > 30 && v < 120000)) return false;
        if (this.skills[id] && (this.skills[id].type === 'dash' || this.aim(this.skills[id]) || this.drain(id) || this.charging(id))) return false;
        v -= this.tail(id) * (sp > 0 ? sp : 1);
        if (!(v > 30)) return false;
        sp = sp > 0 ? Math.round(sp * 1000) / 1000 : 1;
        const own = this.learned.len[id];
        const cur = (own && own.length) || (this.skills[id] && this.skills[id].len) ? this.lenBase(id) : 0;
        if (cur && Math.abs(v - cur) > cur * 0.15) {
            const o = this.odd[id] || (this.odd[id] = []);
            o.push(v);
            if (o.length > 3) o.shift();
            if (o.length === 3 && Math.max.apply(null, o) - Math.min.apply(null, o) <= median(o) * 0.08) {
                this.learned.len[id] = o.map(x => Math.round(x * 10) / 10);
                delete this.learned.lsp[id];
                delete this.odd[id];
                this.touch('len', id);
                return true;
            }
            return false;
        }
        delete this.odd[id];
        const s = this.learned.len[id] || (this.learned.len[id] = []);
        let p = this.learned.lsp[id];
        if (!p || p.length !== s.length) p = this.learned.lsp[id] = s.map(() => 0);
        s.push(Math.round(v * 10) / 10); p.push(sp);
        if (s.length > SAMPLES) { s.shift(); p.shift(); }
        this.touch('len', id);
        return true;
    }

    len0(id, sp) {
        const src = this.lenOf(id);
        const s = this.learned.len[src], p = this.learned.lsp[src];
        if (!s || !p || s.length !== p.length) return null;
        const iv = [];
        for (let i = 0; i < s.length; i++) if (p[i] > 0) iv.push([s[i] - PERIOD * p[i], s[i]]);
        if (iv.length < 6) return null;
        const pts = [];
        for (const x of iv) { pts.push(x[0]); pts.push(x[1]); }
        pts.sort((a, b) => a - b);
        let best = null;
        for (let i = 0; i + 1 < pts.length; i++) {
            if (pts[i + 1] - pts[i] < 0.05) continue;
            const m = (pts[i] + pts[i + 1]) / 2;
            let n = 0;
            for (const x of iv) if (m > x[0] && m <= x[1]) n++;
            if (!best || n >= best.agree) best = { l0: m, n: iv.length, agree: n };
        }
        if (best && sp > 0) best.l0 += this.tail(id) * sp;
        return best;
    }

    animSeq(id, walking) {
        const d = this.skills[id];
        return d && d.stay && !walking ? d.stay.map(x => ({ duration: x[0], xyRate: x[1], zRate: x[2], distance: 0 })) : [];
    }

    scale(id) { const v = this.learned.scale[id]; return v > 0 ? v : 1; }
    learnScale(id, v) { if (v > 0 && this.learned.scale[id] !== v) { this.learned.scale[id] = v; this.dirty = true; } }
    dist(id, walking) {
        const s = this.learned.dist[id], d = this.skills[id];
        if (d && (d.step || d.stay) && !walking) return 0;
        if (d && d.step) return d.step;
        if (s && s.length >= 3) { const m = median(s); return Math.abs(m) >= 10 ? m : 0; }
        if (d && d.dist) return d.dist;
        if (d && !this._distBusy) {
            this._distBusy = true;
            let v = 0;
            const base = Math.floor(id / 100);
            for (const k of Object.keys(this.skills)) { if (Number(k) !== Number(id) && Math.floor(k / 100) === base && this.skills[k].type === d.type && this.skills[k].ag === d.ag) { v = this.dist(Number(k)); if (v) break; } }
            this._distBusy = false;
            return v;
        }
        return 0;
    }
    learnDist(id, v, walking) {
        const d = this.skills[id];
        if (!(Math.abs(v) < 2000) || (d && (d.step || (d.stay && !walking)))) return;
        const s = this.learned.dist[id] || (this.learned.dist[id] = []);
        s.push(Math.round(v * 10) / 10);
        if (s.length > SAMPLES) s.shift();
        this.touch('dist', id);
    }

    aosHi(skill) {
        const d = this.skills[skill], s = this.learned.aos[skill];
        if (s && s.length >= 8) { const o = s.slice().sort((a, b) => a - b); return o[Math.floor(0.95 * (o.length - 1))] + 2; }
        return d.aosT + 8;
    }
    learnAos(skill, v) {
        const d = this.skills[skill];
        if (!d || !(Math.abs(v - d.aosT) < 60)) return;
        const s = this.learned.aos[skill] || (this.learned.aos[skill] = []);
        s.push(Math.round(v * 10) / 10);
        if (s.length > SAMPLES) s.shift();
        this.touch('aos', skill);
    }
    learnBuff(key, v) {
        const s = this.learned.bt[key] || (this.learned.bt[key] = []);
        s.push(Math.round(v * 10) / 10);
        if (s.length > BUFF_SAMPLES) s.shift();
        this.touch('bt', key);
    }

    swap(id, abn, extra) {
        const v = this.variant(id, abn, extra);
        return v !== id && this.family[id].def === id ? v : 0;
    }
    variant(id, abn, extra) {
        if (!this.family) {
            this.family = {};
            for (const k of Object.keys(this.skills)) {
                const d = this.skills[k];
                if (d.type !== 'change' || !d.change) continue;
                for (const v of [d.change.def].concat(d.change.abn.map(p => p[1]))) if (v) this.family[v] = d.change;
            }
        }
        const c = this.family[id];
        if (!c) return id;
        for (const pair of c.abn) if (abn.has(pair[0]) || pair[0] === extra) return pair[1];
        return c.def || id;
    }

    ownBuff(id) {
        this.variant(id, NO_BUFFS);
        const c = this.family[id], d = c && this.skills[c.def];
        return d && d.aos && c.abn.some(p => p[0] === d.aos) ? d.aos : 0;
    }

    resolve(id, cur, abn) {
        let d = this.skills[id], cast = id, via = null;
        if (!d) return { cast, via };
        if (d.charge && d.charge.over && this.charging(id) && cur && cur.d && cur.d.cat) {
            for (const o of d.charge.over) if (this.skills[o[0]] && o[1].every(c => cur.d.cat.indexOf(c) !== -1)) return { cast: o[0], via: 'connect', over: true };
        }
        if (d.type === 'change' && d.change) {
            cast = d.change.def || id;
            for (const pair of d.change.abn) if (abn.has(pair[0])) { cast = pair[1]; break; }
            via = 'change';
            d = this.skills[cast];
            if (!d) return { cast, via };
        }
        if (d.cabn) for (const pair of d.cabn) if (abn.has(pair[0]) && this.skills[pair[1]]) {
            if (this.buffChain) {
                let t = pair[1], next;
                while (this.skills[t].type === 'connect' && this.skills[t].cabn && (next = this.skills[t].cabn.find(p => abn.has(p[0]) && this.skills[p[1]]))) t = next[1];
                const c = this.skills[t].type === 'connect' && cur && cur.d ? this.connectOf(this.skills[t], cur) : 0;
                if (!c && cur && cur.d && this.skills[t] === cur.d && this.again.indexOf(this.group(t)) !== -1) return { cast: id, via: null, again: true };
                return c ? { cast: c, via: 'connect' } : { cast: t, via: cur && cur.d && (this.skills[t].type === 'connect' || this.closed.has(cur.d) || this.skills[t] === cur.d) ? 'buff' : 'connect' };
            }
            return { cast: pair[1], via: 'connect' };
        }
        const c = this.connectOf(d, cur);
        if (c) return { cast: c, via: 'connect' };
        if (d.evade && abn.has(d.evade[0]) && this.skills[d.evade[1]]) return { cast: d.evade[1], via: 'evade' };
        return { cast: this.instead[cast] || cast, via };
    }

    chains(id, abn) {
        const d = this.skills[id];
        if (!d || d.type !== 'change' || !d.change) return !!d && d.type === 'connect';
        const v = this.skills[(d.change.abn.find(p => abn.has(p[0])) || [0, d.change.def])[1]];
        return !!v && v.type === 'connect';
    }
    connectOf(d, cur) {
        if (!d.connect || !cur || !cur.d || (cur.d.type === 'shootingmovingskill' && !(d.spt === 'rearCancel' && this.walkConnect.indexOf(this.group(cur.skill)) !== -1))) return 0;
        const cats = cur.d.cat;
        for (const entry of d.connect) {
            let hit = false;
            for (const cond of entry[1]) {
                if (typeof cond === 'number' ? cats.indexOf(cond) !== -1 : cond.every(c => cats.indexOf(c) !== -1)) { hit = true; break; }
            }
            if (hit && this.skills[entry[0]]) return this.instead[entry[0]] || entry[0];
        }
        return 0;
    }

    window(spt, curData) {
        if (spt === 'immediateCancel') return curData.pend;
        if (spt === 'rearCancelOnly') { const own = this.rearOnly.get(curData); return own !== undefined ? own : curData.rear > 0 ? curData.rear : curData.pend; }
        if (spt === 'rearCancel') return curData.rear;
        if (spt === 'superCancel') return 0;
        return -1;
    }
}

module.exports = { SkillBook, median };
