'use strict';
// elin-sp 1.5.2

const { profile } = require('../../lib/profile');

const BLAZING = 22035, BLAZE = 22060;

module.exports = profile({
    key: 'lancer',
    name: 'Elin Lancer',
    templateId: 11002,
    speedOfBase: true,
    fixedTypes: ['movingSkill', 'defence', 'dash'],
    paceTypes: ['movingSkill'],
    blocks: [2, 29],
    blockRules: { release: 51, counter: 6, guards: [3, 25, 28], guard: 3, proof: true, walk: true },
    rearOnly: { 1: 190 },
    plainConnect: [2002],
    lockOn: true,
    shown: [16, 17, 19, 22, 902, 903, 910],
    peace: [901, 902, 903],
    glyphSpeeds: [{ group: 4, glyphs: { 22056: 1.25, 22085: 1.25 } }],
    staGlyphs: { 22067: [2026, -100], 22089: [2026, -100] },
    oneBoost: true,
    boosts: [
        { buff: BLAZE, cat: 2003, mul: 1.25, start: false },
        { buff: 201550, cat: 2018, mul: 1.2, start: true },
    ],
    status(core) {
        const shout = core.book.glyphF[4];
        return ['Challenging Shout speed glyph ' + (shout === null || shout === undefined ? 'not known yet (the glyph list comes at login)' : shout > 1 ? 'on (x ' + shout + ')' : 'off') +
            (core.glyphs.get(BLAZING) || core.abn.has(BLAZE) ? ', Shield Bash speed glyph on, its buff ' + (core.abn.has(BLAZE) ? 'on (Onslaught x 1.25)' : 'off') : '')];
    },
});
