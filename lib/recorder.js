'use strict';
// elin-sp 1.6.4

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const { pack } = require('./zip');

const MB = 1048576;
const LIMITS = {
    total: 8 * MB,
    part: 1.5 * MB,
    time: 15 * 60000,
    days: 14,
};
const TICK = 1000;
const QUEUE = 20000;
const FAKE = 1, BLOCKED = 2, EARLY = 4;
const FILTER = { fake: null, incoming: null, modified: null, silenced: null };

const ALL = ['C_START_SKILL', 'C_START_COMBO_INSTANT_SKILL', 'C_START_INSTANCE_SKILL_EX', 'C_START_TARGETED_SKILL', 'C_START_INSTANCE_SKILL', 'C_PRESS_SKILL', 'C_NOTIMELINE_SKILL',
    'C_CANCEL_SKILL', 'C_PLAYER_LOCATION', 'C_NOTIFY_LOCATION_IN_ACTION', 'S_LOAD_TOPO', 'S_RETURN_TO_LOBBY', 'S_SPAWN_ME', 'S_PLAYER_STAT_UPDATE', 'S_PLAYER_CHANGE_STAMINA',
    'S_CREST_INFO', 'S_CREST_APPLY', 'S_LOAD_EP_INFO', 'S_LEARN_EP_PERK', 'TTB_S_LOAD_EP_PAGE', 'S_RESET_EP_PERK', 'S_RP_SKILL_POLISHING_LIST', 'S_CANNOT_START_SKILL', 'S_GRANT_SKILL', 'S_CONNECT_SKILL_ARROW',
    'S_START_COOLTIME_SKILL', 'S_DECREASE_COOLTIME_SKILL'];
const MINE = { S_ABNORMALITY_BEGIN: [4, 'target'], S_ABNORMALITY_REFRESH: [2, 'target'], S_ABNORMALITY_END: [1, 'target'], S_CREATURE_LIFE: [3, 'gameId'], S_DEFEND_SUCCESS: [3, 'gameId'], S_USER_STATUS: [3, 'gameId'],
    S_ACTION_STAGE: [9, 'gameId'], S_ACTION_END: [5, 'gameId'], S_INSTANT_MOVE: [3, 'gameId'], S_INSTANT_DASH: [3, 'gameId'] };
const PLACES = { S_ACTION_STAGE: MINE.S_ACTION_STAGE, S_ACTION_END: MINE.S_ACTION_END, S_INSTANT_MOVE: MINE.S_INSTANT_MOVE, S_INSTANT_DASH: MINE.S_INSTANT_DASH,
    S_NPC_LOCATION: [3, 'gameId'], S_CREATURE_ROTATE: [2, 'gameId'], S_SPAWN_NPC: [11, 'gameId'], S_DESPAWN_NPC: [3, 'gameId'] };
const LIST = ALL.concat(Object.keys(MINE), Object.keys(PLACES), ['S_GROUP_NPC_LOCATION', 'S_EACH_SKILL_RESULT']);
const PRESS = new Set(ALL.slice(0, 7));
const NPC_NAME = 'S_SPAWN_NPC';
const PART = /^\d{4}-\d\d-\d\d_\d\d-\d\d-\d\d-[0-9a-f]{4}\.jsonl\.gz$/;

const stamp = t => new Date(t).toISOString().slice(0, 19).replace('T', '_').replace(/:/g, '-');
const noPaths = s => String(s).replace(/(?:file:\/{2,3})?[A-Za-z]:[\\/](?:[^\\/:*?"<>|\r\n]+[\\/])*/g, '');
const id64 = v => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt.asUintN(64, BigInt(v))); return b; };

class Recorder {
    constructor(mod, o) {
        this.mod = mod; this.dir = o.dir; this.clock = o.clock; this.core = o.core; this.head = o.head || (() => ({})); this.on = o.on || (() => true);
        this.limits = Object.assign({}, LIMITS, o.limits);
        this.parts = path.join(this.dir, 'recordings'); this.reports = path.join(this.dir, 'reports');
        this.names = new Map(); this.at = {}; this.open = []; this.queue = []; this.lost = 0;
        this.part = null; this.ending = new Set(); this.errors = []; this.failed = null;
        this.onPlay = null;
        const map = mod.dispatch.protocolMap.name;
        for (const name of new Set(LIST)) {
            const code = map.get(name);
            if (code === undefined || code === null) continue;
            try {
                const f = MINE[name] || PLACES[name];
                if (f) this.at[name] = this.place(name, f[0], f[1]);
                mod.hook(name, 'raw', { order: -Infinity, filter: FILTER }, (c, data, incoming, fake) => { this.first(c, data, fake); });
                mod.hook(name, 'raw', { order: Infinity, filter: FILTER }, (c, data) => { this.last(c, data); });
                this.names.set(code, name);
            } catch (e) { this.error('recorder ' + name, e); }
        }
        if (o.real) { this.timer = setInterval(() => this.tick(), TICK); if (this.timer.unref) this.timer.unref(); } else this.again();
    }
    again() { this.timer = this.clock.after(TICK, () => { this.tick(); if (this.timer) this.again(); }); this.virtual = true; }

    place(name, ver, field) {
        const mark = 0x1122334455667788n, at = this.mod.dispatch.toRaw(name, ver, { [field]: mark }).indexOf(id64(mark));
        if (at < 0) throw new Error('no field ' + field);
        return at;
    }

    first(code, data, fake) {
        if (!this.part) return;
        const r = [this.clock.now(), code, data, (fake ? FAKE : 0) | (data.$modified ? EARLY : 0), null];
        this.open.push(r);
        if (this.queue.length < QUEUE) this.queue.push(r); else this.lost++;
    }
    last(code, data) {
        if (!this.open.length) return;
        const r = this.open.pop();
        if (r[1] !== code || this.open.length > 32) { this.open.length = 0; return; }
        if (data.$silenced) r[3] |= BLOCKED;
        if (data.$modified && !data.equals(r[2])) r[4] = data;
    }

    tick() {
        try {
            const c = this.core, p = this.part, now = this.clock.now();
            this.flush();
            if (!this.on() || c.gameId === null || !c.cls.key) { if (p) this.close(); return; }
            if (!p) { this.begin(); return; }
            if (this.onPlay && p.presses) { const f = this.onPlay; this.onPlay = null; f(); }
            const old = Math.max((now - p.t) / this.limits.time, p.size / this.limits.part), idle = !(c.act && !c.act.ended) && !c.presses.length;
            if (old >= 1 && (idle || old >= 1.5)) this.begin();
        } catch (e) { this.error('recorder', e); }
    }
    begin() {
        this.close();
        const c = this.core;
        if (!this.on() || this.failed || c.gameId === null || !c.cls.key) return;
        const now = this.clock.now(), wall = Date.now();
        this.part = { t: now, off: wall - now, wall, me: id64(c.gameId), head: this.state(wall), size: 0, presses: 0, gz: null, file: path.join(this.parts, stamp(wall) + '-' + crypto.randomBytes(2).toString('hex') + '.jsonl.gz') };
    }
    state(wall) {
        const c = this.core, now = this.clock.now(), b = c.book, l = b.learned, kept = {}, pad = this.mod.dispatch.protocolMap.padding || [];
        for (const k of Object.keys(l)) if (k !== 'mul' && k !== 'scale') kept[k] = l[k];
        kept.chars = { '1-1': { mul: l.mul, scale: l.scale } };
        const esp = Object.assign(c.saveState(), { who: '1-1', glyphs: Array.from(c.glyphs), cd: Array.from(c.cdUntil, ([id, t]) => [id, Math.round(t - now)]).filter(x => x[1] > 0), combat: c.combat, pos: c.pos || undefined, w: c.w, trip: c.latency.samples.slice() });
        return JSON.stringify(Object.assign({ type: 'header', format: 1, from: 'elin-sp', protocol: this.mod.dispatch.protocolVersion, start: wall, iso: new Date(wall).toISOString(), cls: c.cls.key,
            padded: Array.from(this.names).filter(n => pad[n[0]]).map(n => n[1]), state: { me: { gameId: String(c.gameId), templateId: c.templateId } } }, this.head(), { esp, learned: kept }));
    }
    wanted(name, data, me) {
        const at = this.at[name];
        if (at === undefined) return name === 'S_EACH_SKILL_RESULT' ? data.includes(me) : name === 'S_GROUP_NPC_LOCATION' ? this.core.npcs.size > 0 : true;
        if (data.length < at + 8) return false;
        if (MINE[name] && data.compare(me, 0, 8, at, at + 8) === 0) return true;
        const npcs = this.core.npcs;
        return !!PLACES[name] && npcs.size > 0 && (name === 'S_DESPAWN_NPC' || npcs.has(String(data.readBigUInt64LE(at))));
    }
    clean(data) {
        const d = this.mod.dispatch, buf = Buffer.from(data);
        try {
            const text = d.fromRaw(NPC_NAME, PLACES[NPC_NAME][0], buf).npcName;
            if (!text) return buf;
            const b = Buffer.from(text, 'utf16le');
            for (let at = buf.indexOf(b); at !== -1; at = buf.indexOf(b, at + b.length)) for (let i = 0; i < b.length; i += 2) buf.writeUInt16LE(120, at + i);
            return /^x*$/.test(d.fromRaw(NPC_NAME, PLACES[NPC_NAME][0], buf).npcName) ? buf : null;
        } catch (e) { return null; }
    }
    line(r) {
        const name = this.names.get(r[1]), p = this.part;
        let x = r[2], y = r[4];
        if (!this.wanted(name, x, p.me)) return '';
        if (name === NPC_NAME) { x = this.clean(x); y = y && this.clean(y); if (!x || (r[4] && !y)) return ''; }
        if (PRESS.has(name)) p.presses++;
        return '{"t":' + (p.off + r[0]).toFixed(3) + ',"n":"' + name + '"' + (r[3] & FAKE ? ',"f":1' : '') + (r[3] & BLOCKED ? ',"s":1' : '') + (r[3] & EARLY ? ',"c":1' : '') + ',"x":"' + x.toString('hex') + '"' + (y ? ',"y":"' + y.toString('hex') + '"' : '') + '}\n';
    }
    flush() {
        const q = this.queue, p = this.part;
        if (!p || !q.length) return;
        this.queue = [];
        const text = q.map(r => this.line(r)).join('');
        if (!text) return;
        if (!p.gz) this.create(p);
        p.gz.write(text);
        p.gz.flush(zlib.constants.Z_SYNC_FLUSH);
    }
    create(p) {
        fs.mkdirSync(this.parts, { recursive: true });
        const gz = p.gz = zlib.createGzip({ level: 6 }), out = fs.createWriteStream(p.file, { flags: 'wx' });
        gz.on('data', d => { p.size += d.length; });
        p.done = new Promise(ok => { out.on('close', ok); out.on('error', e => { this.fail(e); ok(); }); gz.on('error', e => { this.fail(e); ok(); }); });
        gz.pipe(out);
        gz.write(p.head + '\n');
        this.prune(p.file);
    }
    fail(e) { if (this.failed) return; this.failed = e; this.part = null; this.queue = []; this.error('recorder', e); }
    close() {
        const p = this.part;
        if (!p) return;
        this.flush();
        this.part = null; this.queue = []; this.open.length = 0;
        if (!p.gz) return;
        const end = p.done.then(() => { this.ending.delete(end); if (!p.presses) { try { fs.unlinkSync(p.file); } catch (e) {} } });
        this.ending.add(end);
        p.gz.end();
    }

    list() {
        let names = [];
        try { names = fs.readdirSync(this.parts).filter(f => PART.test(f)).sort(); } catch (e) {}
        const out = [];
        for (const f of names) { const file = path.join(this.parts, f); try { const s = fs.statSync(file); out.push({ name: f, file, size: s.size, t: s.mtimeMs }); } catch (e) {} }
        return out;
    }
    prune(own) {
        const l = this.list().filter(f => f.file !== own), old = Date.now() - this.limits.days * 86400000;
        let room = this.limits.total - this.limits.part;
        for (const f of l.reverse()) { room -= f.size; if (room < 0 || f.t < old) { try { fs.unlinkSync(f.file); } catch (e) {} } }
    }
    async clear() {
        this.close();
        await Promise.all(this.ending);
        for (const f of this.list()) { try { fs.unlinkSync(f.file); } catch (e) {} }
    }
    error(where, e) {
        const msg = noPaths((e && e.stack) || e).slice(0, 800), had = this.errors.find(x => x.where === where && x.msg === msg);
        if (had) { had.n++; return; }
        if (this.errors.push({ at: new Date().toISOString(), where, msg, n: 1 }) > 20) this.errors.shift();
    }
    async report(cls, info) {
        this.begin();
        await Promise.all(this.ending);
        const files = [];
        let room = this.limits.total;
        for (const f of this.list().reverse()) { if (this.part && f.file === this.part.file) continue; room -= f.size; if (room < 0) break; files.unshift(f); }
        if (!files.length) return null;
        const made = Date.now(), text = JSON.stringify(Object.assign({ format: 1, from: 'elin-sp', made: new Date(made).toISOString() }, info, { lost: this.lost || undefined, errors: this.errors }), null, 1);
        const zip = await pack([['info.json', async () => Buffer.from(text)]].concat(files.map(f => ['recordings/' + f.name, () => fs.promises.readFile(f.file)])), new Date(made));
        const file = path.join(this.reports, 'elin-sp-report-' + cls + '-' + stamp(made) + '.zip');
        await fs.promises.mkdir(this.reports, { recursive: true });
        await fs.promises.writeFile(file, zip);
        return { file, size: zip.length, parts: files.length };
    }

    destroy() {
        if (this.timer) { if (this.virtual) this.clock.cancel(this.timer); else clearInterval(this.timer); this.timer = null; }
        try { this.close(); } catch (e) {}
    }
}

module.exports = { Recorder, noPaths };
