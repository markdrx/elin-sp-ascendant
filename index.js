'use strict';
// elin-sp 1.6.4

const fs = require('fs');
const path = require('path');
const { RealClock } = require('./lib/clock');
const { SkillBook } = require('./lib/skills');
const { Core, NONE } = require('./lib/core');
const { Recorder } = require('./lib/recorder');
const { DEFAULTS, fillClasses } = require('./settings-migrator');
const CLASSES = require('./classes');

let VERSION = null;
try { VERSION = JSON.parse(fs.readFileSync(path.join(__dirname, 'module.json'), 'utf8')).version; } catch (e) {}

const SEED = 'timings.json';
const BUILD = 'release';
const learnedFile = (dir, key) => path.join(dir, 'learned', key + '.json');
const PREDICTORS = ['osto-pr', 'ping-remover', 'pr-classic', 'skill-prediction', 'sp', 'ngsp', 'psp', 'ping-compensation', 'sp-test', 'kuma-prediction', 'ngsp_100', 'ping-remover-asura'];

class ElinSP {
    constructor(mod, inject) {
        inject = this.inject = inject || {};
        this.mod = mod;
        this.classes = inject.profiles || CLASSES;
        const s = mod.settings;
        for (const k of Object.keys(DEFAULTS)) if (s[k] === undefined) s[k] = k === 'classes' ? {} : DEFAULTS[k];
        fillClasses(s, this.classes);
        this.ownClock = !inject.clock;
        this.clock = inject.clock || new RealClock();
        if (this.ownClock && this.clock.setPrecise) this.clock.setPrecise(true);
        if (this.ownClock) this.clock.onError = e => { try { mod.error('clock: ' + ((e && e.stack) || e)); } catch (e2) {} };

        this.books = {};
        this.blockers = inject.blockers;
        if (!this.blockers) { try { this.blockers = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'blockers.json'), 'utf8')).blockers; } catch (e) { this.blockers = {}; } }
        this.ep = null;
        try { this.ep = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'ep.json'), 'utf8')); } catch (e) {}

        this.core = null;
        this.core = new Core(mod, {
            clock: this.clock, settings: s,
            classFor: id => this.classFor(id),
            conflict: cls => this.conflict(cls),
            onLogin: () => {
                if (this.recorder) this.recorder.begin();
            },
            onFail: (where, e) => { if (this.recorder) this.recorder.error(where, e); },
            onLeave: () => this.leave(),
        });
        this.openRecorder();
        this.saveTimer = this.ownClock ? setInterval(() => { if (this.clock.kick) this.clock.kick(); this.saveBooks(); }, 60000) : null;
        this.commands();
    }

    classFor(templateId) {
        const cls = this.classes.find(c => c.templateId === templateId);
        if (!cls) return null;
        let book = this.books[cls.key];
        if (book && book.file && !book.dirty && this.core && this.core.cls !== cls) book.load();
        if (!book) {
            const inj = (this.inject.classes || {})[cls.key] || {}, dir = path.join(__dirname, 'classes', cls.key, 'data');
            let data = inj.data;
            if (!data) {
                try { data = JSON.parse(fs.readFileSync(path.join(dir, 'skills.json'), 'utf8')); } catch (e) {
                    this.mod.error('no skill table for ' + cls.name + ', so nothing is done on this character: ' + e.message);
                    return null;
                }
            }
            book = this.books[cls.key] = new SkillBook(data, { blockers: this.blockers, glyphSpeeds: cls.glyphSpeeds, stances: cls.stances, ep: this.ep, again: cls.again, charges: cls.charges, speedOfBase: cls.speedOfBase, fixedTypes: cls.fixedTypes, attackSpeedTypes: cls.attackSpeedTypes, paceTypes: cls.paceTypes, plainConnect: cls.plainConnect, walkConnect: cls.walkConnect, lockOn: cls.lockOn, holds: cls.holds, buffChain: cls.buffChain, closed: cls.closed, rearOnly: cls.rearOnly, glyphConnect: cls.glyphConnect, seed: inj.seedFile || (SEED ? path.join(dir, SEED) : null), file: inj.learnedFile === undefined ? learnedFile(this.inject.home || __dirname, cls.key) : inj.learnedFile });
            book.buffData = inj.buffs !== undefined ? inj.buffs : inj.data ? null : undefined;
            if (book.buffData === undefined) { try { book.buffData = JSON.parse(fs.readFileSync(path.join(dir, 'buffs.json'), 'utf8')); } catch (e) { book.buffData = null; } }
        }
        return { cls, book, settings: this.mod.settings.classes[cls.key] };
    }

    version() { return VERSION || (this.mod.info && this.mod.info.version) || '?'; }

    leave() {
        if (!this.core) return;
        this.saveBooks();
    }
    openRecorder() {
        const core = this.core, s = this.mod.settings;
        this.recorder = null;
        if (!this.ownClock && !this.inject.record) return;
        try {
            this.recorder = new Recorder(this.mod, { dir: this.inject.record || __dirname, clock: this.clock, real: this.ownClock, core, on: () => !!s.record, limits: this.inject.limits,
                head: () => Object.assign({ version: this.version(), build: BUILD }, this.setup()) });
            if (!s.recordTold) this.recorder.onPlay = () => { s.recordTold = true; this.mod.saveSettings(); this.mod.command.message('elin-sp now keeps the last hours of your play on this computer, so that you can report a problem with `esp report`. Nothing is sent anywhere. `esp record off` stops it.'); };
        } catch (e) { this.mod.warn('no recording, so no `esp report`: ' + e.message); }
    }
    setup() {
        const s = this.mod.settings, set = {};
        for (const k of Object.keys(DEFAULTS)) if (k !== 'classes' && k !== 'recordTold') set[k] = s[k];
        set.own = s.classes[this.core.cls.key];
        return { settings: set, predictor: this.conflict(this.core.cls) || undefined };
    }
    saveBooks() {
        let ok = true;
        for (const k of Object.keys(this.books)) if (!this.books[k].save()) { ok = false; if (!this.told) { this.told = true; this.mod.warn('could not save what was learned: ' + this.books[k].saveError); } }
        return ok;
    }

    conflict(cls) {
        const m = this.mod.manager;
        if (!m || typeof m.isLoaded !== 'function') return null;
        for (const list of [PREDICTORS, (cls || NONE).predictors]) for (const n of list) { try { if (m.isLoaded(n)) return n; } catch (e) {} }
        return null;
    }

    commands() {
        const mod = this.mod, s = mod.settings, core = this.core;
        const say = m => mod.command.message(String(m).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'));
        const num = v => Math.round(v * 10) / 10;
        const save = () => mod.saveSettings();
        const covered = () => this.classes.map(c => c.name).join(', ');
        const inGame = () => core.gameId !== null && core.cls !== NONE;
        const status = () => {
            const other = this.conflict(core.cls);
            const who = core.gameId === null ? 'not in game' : core.cls !== NONE ? core.cls.name : 'other character (template ' + core.templateId + '): inactive';
            say('elin-sp ' + this.version() + ' ' + (s.enabled ? 'on' : 'OFF') + (other ? ' (inactive: ' + other + ' is loaded, two skill predictors must not run together)' : '') + ', ' + who);
            if (!inGame()) { say('covers: ' + covered()); return; }
            const l = core.latency;
            say('attack speed ' + (core.baseSpeed || '?') + ', round trip ' + (l.ready ? num(l.rtt) + ' ms' : 'not measured yet'));
            for (const line of core.cls.status(core)) say(line);
            if (core.bf.data) say(core.bf.status());
        };
        const list = {
            $none: status,
            status,
            on() { s.enabled = true; save(); status(); },
            off() { core.destroyActions(); s.enabled = false; save(); status(); },
            buffs(v) {
                const want = v === 'on' ? true : v === 'off' ? false : v === undefined ? !s.buffs : null;
                if (want !== null && want !== !!s.buffs) { core.bf.reset(); s.buffs = want; save(); }
                say(inGame() ? core.bf.status() : 'buffs shown at once: ' + (s.buffs ? 'on' : 'OFF'));
            },
            report: async (...words) => {
                const r = this.recorder, l = core.latency;
                if (!r) return say('no recording here, so no report');
                if (!inGame()) return say('log in on the character it is about first (' + covered() + ')');
                if (!s.record) return say('nothing is recorded: type `esp record on`, play until it happens again, then `esp report`');
                if (this.packing) return say('the last report is still being packed');
                this.packing = true;
                try {
                    const made = await r.report(core.cls.key, Object.assign({ version: this.version(), build: BUILD, cls: core.cls.key, templateId: core.templateId, note: words.join(' ').slice(0, 500), speed: core.baseSpeed,
                        trip: l.ready ? { rtt: num(l.rtt), min: num(l.min), jitter: num(l.jitter) } : undefined }, this.setup()));
                    if (!made) say('nothing recorded yet: use a few skills first');
                    else say('report made (' + (made.size < 1048576 ? Math.ceil(made.size / 1024) + ' KB' : num(made.size / 1048576) + ' MB') + '): ' + made.file + ' . It has no names in it and was sent nowhere: pass it on yourself');
                } catch (e) { say('the report could not be made: ' + e.message); }
                this.packing = false;
            },
            record: async v => {
                if (v === 'on' || v === 'off') { s.record = v === 'on'; save(); }
                if (v === 'off' && this.recorder) await this.recorder.clear();
                say(s.record ? 'the last hours of play are kept on this computer for `esp report`. `esp record off` stops that and deletes them' : 'recording is OFF' + (v === 'off' ? ', and what was recorded is deleted' : '') + '. `esp record on` starts it');
            },
            forget: () => {
                if (!inGame()) { say('log in on a character this mod covers first (' + covered() + ')'); return; }
                core.book.forget();
                say(core.book.save() ? 'what was learned for ' + core.cls.name + ' is forgotten' : 'forgotten, but the file could not be written: ' + core.book.saveError);
            },
            $default() {
                say('esp [status|on|off|buffs on|buffs off|report [what was wrong]|record on|record off|forget]');
            },
        };
        mod.command.add('esp', list);
    }

    saveState() { try { return this.core.saveState(); } catch (e) { return null; } }
    loadState(st) {
        try { this.core.loadState(st); } catch (e) { this.core.fail('loadState', e); }
    }

    destructor() {
        if (this.saveTimer) clearInterval(this.saveTimer);
        try { this.mod.command.remove('esp'); } catch (e) {}
        if (this.recorder) this.recorder.destroy();
        this.core.destroy();
        this.saveBooks();
        if (this.ownClock && this.clock.destroy) this.clock.destroy();
    }
}

module.exports = ElinSP;
module.exports.NetworkMod = ElinSP;
