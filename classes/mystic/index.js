'use strict';
// elin-sp 0.22.0-ascendant.3

const { profile } = require('../../lib/profile');

const BLAZE = [
    [27070, 8018, 'Arun\'s Vitae'],
    [27080, 8018, 'Arun\'s Vitae'],
    [27090, 8027, 'Thrall of Life'],
    [27100, 8022, 'Arun\'s Tears'],
];
const HASTENED = [[7, 'Mana Infusion'], [34, 'Thrall of Wrath']];

module.exports = profile({
    key: 'mystic',
    name: 'Elin Mystic',
    templateId: 11008,
    speedOfBase: true,
    fixedTypes: ['movingSkill'],
    paceTypes: ['movingSkill'],
    attackSpeedTypes: ['movingCharge'],
    plainConnect: [8024],
    lockOn: true,
    teleports: { 17: { stage: 218, move: 30, back: 16, up: 15 }, 44: { stage: 218, move: 30, back: 16, up: 15 } },
    charges: { glyphs: [], buffs: {} },
    shown: [10, 13, 14, 15, 16, 25, 27, 29, 33, 34, 43, 45, 47, 902, 903, 910],
    peace: [901, 902, 903],
    holds: { 2: { end: 11, tap: 70 } },
    glyphSpeeds: [
        { group: 7, glyphs: { 27044: 1.25 } },
        { group: 34, glyphs: { 27057: 1.3 } },
    ],
    boosts: BLAZE.map(b => ({ buff: b[0], cat: b[1], mul: 1.25, start: false })),
    status(core) {
        const f = g => core.book.glyphF[g], known = HASTENED.every(h => f(h[0]) !== null), on = HASTENED.filter(h => f(h[0]) > 1).map(h => h[1] + ' x ' + f(h[0]));
        return ['cast speed glyphs: ' + (known ? on.join(', ') || 'none on' : 'not known yet (the glyph list comes at login)')]
            .concat(BLAZE.filter(b => core.abn.has(b[0])).map(b => 'Blazing buff on (' + b[2] + ' x 1.25)'));
    },
});
