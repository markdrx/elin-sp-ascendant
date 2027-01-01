'use strict';
// elin-sp 1.6.4

const { profile } = require('../../lib/profile');

const BLAZING = 29010, BLAZE = 29030;
const HASTENED = 29036, HASTE = 29090;

module.exports = profile({
    key: 'reaper',
    name: 'Elin Reaper',
    templateId: 11009,
    speedOfBase: false,
    fixedTypes: ['movingSkill', 'defence', 'dash', 'counter'],
    paceTypes: ['movingSkill'],
    lockOn: true,
    shown: [15, 16, 902, 903, 910],
    needs: { 19: 10151220, 21: 10151221 },
    coolAfter: { 6: 10151131 },
    peace: [901, 902, 903],
    buffChain: true,
    asks: { 4: [30] },
    glyphSpeeds: [{ group: 12, glyphs: { 29026: 1.25 } }],
    boosts: [{ buff: BLAZE, cat: 90003, mul: 1.25, start: false }],
    statBuffs: [{ buff: HASTE, share: 0.5, lasts: true }],
    status(core) {
        const burst = core.book.glyphF[12], on = id => core.glyphs.get(id);
        return ['Shadow Burst speed glyph ' + (burst === null || burst === undefined ? 'not known yet (the glyph list comes at login)' : burst > 1 ? 'on (x ' + burst + ')' : 'off') +
            (on(BLAZING) || core.abn.has(BLAZE) ? ', Grim Strike speed glyph on, its buff ' + (core.abn.has(BLAZE) ? 'on (Double Shear x 1.25)' : 'off') : '') +
            (on(HASTENED) || core.abn.has(HASTE) ? ', Cable Step speed glyph on, its buff ' + (core.abn.has(HASTE) ? 'on' : 'off') : '')];
    },
});
