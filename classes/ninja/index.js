'use strict';
// elin-sp 1.6.4

const { profile } = require('../../lib/profile');

const BLAZES = { 32033: 1.2, 32058: 1.3 };
const HARMONY = 10154480;

module.exports = profile({
    key: 'ninja',
    name: 'Elin Ninja',
    templateId: 11012,
    speedOfBase: false,
    fixedTypes: ['movingSkill', 'defence', 'dash'],
    paceTypes: ['movingSkill'],
    lockOn: true,
    dashes: [4],
    dashAhead: true,
    dashReach: 494,
    teleports: { 7: { behind: 80, move: 180 } },
    shown: [11, 902, 903, 910],
    left: [200100],
    peace: [901, 902, 903],
    buffChain: true,
    again: [3],
    againFrom: { 3: 670 },
    asks: { 3: [30], 5: [30], 21: [15, 16, 17], 22: [50, 60] },
    askAs: { 53130: 50930, 53230: 50930, 53330: 50930 },
    coolShared: [22],
    glyphConnect: { 32065: { 90100: 90131, 90130: 90131 } },
    boosts: Object.keys(BLAZES).map(b => ({ buff: Number(b), cat: 903, mul: BLAZES[b], start: false })),
    status(core) {
        const b = Object.keys(BLAZES).find(x => core.abn.has(Number(x)));
        return ['Inner Harmony ' + (core.abn.has(HARMONY) ? 'on' : 'off') + ', Attunement speed buff ' + (b ? 'on (Burning Heart and Fire Avalanche x ' + BLAZES[b] + ')' : 'off')];
    },
});
