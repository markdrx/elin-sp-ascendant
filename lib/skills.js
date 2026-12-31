'use strict';
// elin-sp 1.5.2

const fs = require('fs');
const { PERIOD } = require('./tick');

const FIXED_SPEED_TYPES = new Set(['shootingmovingskill', 'movingCharge']);
const SPREAD = 15;

function median(a) {
    const s = a.slice().sort((x, y) => x - y);
    return s[Math.floor(s.length / 2)];
}

const NO_BUFFS = { has: () => false };

class SkillBook {
    constructor(data, opts) {
        opts = opts || {};
        this.templateId = data.templateId;
        this.skills = data.skills;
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
        this.learned = this.blank();
        this.glyphSpeeds = opts.glyphSpeeds || [];
        this.glyphF = {};
        for (const r of this.glyphSpeeds) this.glyphF[r.group] = null;
        this.glyphConnect = opts.glyphConnect || {};
        this.instead = {};
        this.charges = opts.charges || null;
        this.chargeF = {};
        if (this.file) this.load();
    }

    blank() { return Object.assign({ v: 1 }, this.ofBase ? { ofBase: true } : {}, this.fixedTypes.length ? { fixed: this.fixedTypes.join() } : {}, { len: {}, lsp: {}, mul: {}, scale: {}, dist: {}, aos: {}, bt: {} }); }

    load() {
        try {
            const l = JSON.parse(fs.readFileSync(this.file, 'utf8'));
            if (l && l.v === 1) for (const k of ['len', 'lsp', 'mul', 'scale', 'dist', 'aos']) if (l[k] && typeof l[k] === 'object') this.learned[k] = l[k];
            if (l && l.v === 1 && l.bt && typeof l.bt === 'object') this.learned.bt = l.bt;
            if (!!l.ofBase !== this.ofBase || (l.fixed || '') !== this.fixedTypes.join()) this.learned.mul = {};
            for (const k of Object.keys(this.learned.mul)) if (this.skills[k] && this.skills[k].ias) delete this.learned.mul[k];
        } catch (e) {}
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
        for (const k of Object.keys(b)) if (abn.has(Number(k))) v += b[k] - 1;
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
    glyphFactor(id, pace) { const d = this.skills[id]; if (d && this.aim(d) && this.fixedSpeed(d)) return 1; return !pace && this.hasPace(this.skills[id]) ? 1 : this.glyphF[this.group(id)] || 1; }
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
            if (f === this.glyphF[r.group]) continue;
            this.glyphF[r.group] = f;
            if (f === null) continue;
            for (const id of Object.keys(this.learned.mul)) if (this.group(Number(id)) === r.group) { delete this.learned.mul[id]; }
        }
    }
    factor(id) {
        const h = this.learned.mul[id];
        if (!h || !h.length) return this.glyphFactor(id);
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
        const want = this.glyphFactor(id);
        let h = this.learned.mul[id];
        if (!h) { if (f === want) return; h = this.learned.mul[id] = []; }
        h.push(f);
        if (h.length > 5) h.shift();
        if (h.every(v => v === want)) delete this.learned.mul[id];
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
    len(id) {
        const s = this.learned.len[this.lenOf(id)], d = this.skills[id];
        if (d && (d.type === 'dash' || this.aim(d) || this.drain(id) || this.charging(id))) return 0;
        if (s && (s.length >= 3 || (s.length && !(d && d.len && (d.move > 0 || d.fix))))) return median(s);
        return d && d.len ? d.len : 0;
    }
    lenHi(id) {
        const l = this.len(id);
        if (!l) return 0;
        const s = this.learned.len[this.lenOf(id)];
        if (!s || s.length < 5) return l + 12;
        let hi = l;
        for (const v of s) if (v > hi && v <= l + SPREAD) hi = v;
        return Math.max(l + 6, hi + 3);
    }
    lenLo(id) {
        const l = this.len(id);
        if (!l) return 0;
        const s = this.learned.len[this.lenOf(id)];
        if (!s || s.length < 5) return l - 12;
        let lo = l;
        for (const v of s) if (v < lo && v >= l - SPREAD) lo = v;
        return Math.min(l - 6, lo - 3);
    }

    len0(id) {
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
        return best;
    }

    animSeq(id, walking) {
        const d = this.skills[id];
        return d && d.stay && !walking ? d.stay.map(x => ({ duration: x[0], xyRate: x[1], zRate: x[2], distance: 0 })) : [];
    }

    scale(id) { const v = this.learned.scale[id]; return v > 0 ? v : 1; }
    learnScale(id, v) { if (v > 0 && this.learned.scale[id] !== v) { this.learned.scale[id] = v; } }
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

    aosHi(skill) {
        const d = this.skills[skill], s = this.learned.aos[skill];
        if (s && s.length >= 8) { const o = s.slice().sort((a, b) => a - b); return o[Math.floor(0.95 * (o.length - 1))] + 2; }
        return d.aosT + 8;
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
