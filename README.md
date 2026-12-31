# Elin SP for Ascendant

Skill prediction for **Elins** on **Ascendant** (patch 100.02), for TERA Toolbox. Version 1.5.0.

Your skills show the moment you press them instead of waiting for the server, so they chain as if you had almost no ping. The higher
your ping, the bigger the difference.

It covers seven classes so far: the **[Elin Mystic](classes/mystic/README.md)**, the **[Elin Priest](classes/priest/README.md)**, the **[Elin Lancer](classes/lancer/README.md)**, the **[Elin Warrior](classes/warrior/README.md)**, the **[Elin Reaper](classes/reaper/README.md)**, the **[Elin Ninja](classes/ninja/README.md)** and the **[Elin Gunner](classes/gunner/README.md)**. On any other character it does nothing.

## Install

1. Close the game and Toolbox.
2. Disable every other skill prediction mod and ping remover, such as ngsp_100, ping-remover and ping-remover-asura. Elin SP stays inactive while
   one of them is loaded.
3. Download `elin-sp-1.5.0.zip` from the [releases page](https://github.com/markdrx/elin-sp-ascendant/releases/latest), unzip it, and put the `elin-sp` folder into Toolbox's `mods` folder (`Client\Toolbox\app\mods` in your Ascendant folder).
4. Start Toolbox and the game, log in on your Mystic, Priest, Lancer, Warrior, Reaper, Ninja or Gunner, and type `/8 esp`. It should say "on" and the name of your class.

The first few skills after login can feel less smooth while the mod measures your connection.

**Updating:** Toolbox installs new versions by itself when it starts, and your settings stay. To stop that, set `disableAutoUpdate` to
`true` in `module.config.json` in the mod's folder. If the file is not there, create it with `{ "disableAutoUpdate": true }`.

## Commands

Type these in the Toolbox chat channel (`/8`), or in any other chat with a `!` in front.

| command | what it does |
|---|---|
| `esp` | shows the status, your class, attack speed and ping |
| `esp on`, `esp off` | turns the mod on or off |
| `esp buffs on`, `esp buffs off` | buffs shown at once, on or off |

## Good to know

- The mod only shows what **you** press. It never presses skills for you. If the server refuses a press that came a moment too early, the mod
  sends it once more.
- The server still decides damage, heals, hits, cooldowns and whether a skill is cast. If it disagrees with what you were shown, your screen
  is corrected: the skill starts and then vanishes.
- When a skill is certain to give you a buff, you see the buff as soon as the server gives it, not one round trip later.
- So far one player has tested it, at about 95 ms ping. With a very different ping it may need a few reports first.

## Problems

| what you see | what to do |
|---|---|
| "inactive", with the name of a mod | disable that mod and restart Toolbox |
| "not in game" while you are playing | go back to character selection and log in again |
| "other character" | this race or class is not covered |
| round trip "not measured yet" | use a few skills |
| skills often start and vanish | your connection is probably unstable: raise `margin` to 6 or 10 (see Settings) |
| a buff appears and vanishes again | type `esp buffs off` and please report the skill and the buff |
| anything else | type `esp off`. If that cures it, please [report it](https://github.com/markdrx/elin-sp-ascendant/issues) |

When you report a problem, please include the skill, the skill you used right before it, and what `esp` shows.

## Settings

The defaults suit most connections. To change them, close the game and Toolbox, then edit `module_settings.json` in the mod's folder.
Toolbox creates that file the first time you close it with the mod installed.

| setting | default | meaning |
|---|---|---|
| `enabled` | `true` | the same as `esp on` and `esp off` |
| `margin` | `3` | extra wait in ms before one skill cancels another |
| `autoMargin` | `true` | raises the margin by itself when your ping varies |
| `maxHold` | `40` | the longest the mod may hold back a press that comes too early, in ms |
| `cooldownComp` | `true` | shortens cooldowns by your ping, so you can press a skill as soon as the server accepts it |
| `correctPosition` | `true` | moves your character to the server's position when the two differ after a skill |
| `buffs` | `true` | the same as `esp buffs on` and `esp buffs off` |

## Privacy

The mod keeps no logs, collects nothing and sends nothing anywhere. The only file it writes is its own settings file.
To look for updates, Toolbox downloads the file list of this mod from GitHub when it starts.
