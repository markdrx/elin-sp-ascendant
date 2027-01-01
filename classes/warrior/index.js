'use strict';
// elin-sp 1.6.1

const { profile } = require('../../lib/profile');

module.exports = profile({
    key: 'warrior',
    name: 'Elin Warrior',
    templateId: 11001,
    speedOfBase: true,
    fixedTypes: ['movingSkill', 'defence', 'dash'],
    paceTypes: ['movingSkill'],
    lockOn: true,
    dashes: [16],
    dashAhead: true,
    teleports: { 22: { behind: 80, move: 180 }, 33: { behind: 80, move: 180 } },
    shown: [8, 9, 20, 24, 902, 903, 910],
    stances: [100103, 100201],
    needs: { 23: 100700, 32: 100201, 33: 100201 },
    blocks: [32],
    blockRules: { release: 10, counter: 3, proof: true, chain: true, early: 600 },
    left: [400119, 400129],
    locks: { 104101: 130 },
    peace: [901, 902, 903],
    rearOnly: { 10: -1, 19: 350 },
    buffChain: true,
    closed: [42],
    glyphSpeeds: [{ group: 17, glyphs: { 21040: 1.3 } }, { group: 12, glyphs: { 21048: 1.2, 21082: 1.2 } }, { group: 5, glyphs: { 21109: 1.5 } }],
    staGlyphs: { 21015: [1002, -100], 21067: [1002, -100], 21101: [1002, -120] },
    boosts: [{ buff: 101750, cat: 1001, mul: 1.2, start: false }],
});
