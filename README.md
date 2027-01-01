# Elin SP for Ascendant

Skill prediction for **Elins** on **Ascendant** (patch 100.02), for TERA Toolbox. Version 1.6.1.

Your skills show the moment you press them instead of waiting for the server, so they chain as if you had almost no ping. The higher
your ping, the bigger the difference.

It covers eight classes so far: the **[Elin Mystic](classes/mystic/README.md)**, the **[Elin Priest](classes/priest/README.md)**, the **[Elin Lancer](classes/lancer/README.md)**, the **[Elin Warrior](classes/warrior/README.md)**, the **[Elin Reaper](classes/reaper/README.md)**, the **[Elin Ninja](classes/ninja/README.md)**, the **[Elin Gunner](classes/gunner/README.md)** and the **[Elin Sorcerer](classes/sorcerer/README.md)**. On any other character it does nothing.

## Install

1. Close the game and Toolbox.
2. Disable every other skill prediction mod and ping remover, such as ngsp_100, ping-remover and ping-remover-asura. Elin SP stays inactive while
   one of them is loaded.
3. Download `elin-sp-1.6.1.zip` from the [releases page](https://github.com/markdrx/elin-sp-ascendant/releases/latest), unzip it, and put the `elin-sp` folder into Toolbox's `mods` folder (`Client\Toolbox\app\mods` in your Ascendant folder).
4. Start Toolbox and the game, log in on your Mystic, Priest, Lancer, Warrior, Reaper, Ninja, Gunner or Sorcerer, and type `/8 esp`. It should say "on" and the name of your class.

The first few skills after login can feel less smooth while the mod measures your connection.

**It learns as you play:** how fast each skill runs on each of your characters (EP, glyphs, nostrums and skill polishing change that), how long it lasts
and how far it moves you. What it has learned is saved and is there the next time you log in. Speed glyphs and EP it
knows by itself. For the rest it keeps a speed for each combination you play with, so going back to one you used before is right from the first cast. Only
in a new combination can the first cast or two of a skill look a little too fast or too slow.

**Updating:** Toolbox installs new versions by itself when it starts, and your settings and what the mod has learned stay. To stop that, set `disableAutoUpdate` to
`true` in `module.config.json` in the mod's folder. If the file is not there, create it with `{ "disableAutoUpdate": true }`.

## Commands

Type these in the Toolbox chat channel (`/8`), or in any other chat with a `!` in front.

| command | what it does |
|---|---|
| `esp` | shows the status, your class, attack speed and ping |
| `esp on`, `esp off` | turns the mod on or off |
| `esp buffs on`, `esp buffs off` | buffs shown at once, on or off |
| `esp report` | packs your last hours of play into one file, for a problem report. You can say what was wrong: `esp report Nova looked too fast` |
| `esp record off`, `esp record on` | stops keeping your play and deletes what was kept, or starts again |
| `esp forget` | forgets what the mod has learned about the class you are playing, for all your characters of that class, and starts over |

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
| one skill is always shown too long, too short or too fast, even after several casts | type `esp forget`, then use the skill a few times |
| a buff appears and vanishes again | type `esp buffs off` and please report the skill and the buff |
| anything else | type `esp off`. If that cures it, please report it |

## Report a problem

So far only a few people have played with this mod, so reports help a lot, also when something only looked a little off.

1. Soon after it happened, type `esp report` and what was wrong, for example `esp report Hail Storm vanished after Nova`.
2. The mod makes one zip file, at most about 8 MB, in the folder `reports` in the mod's folder, and tells you where.
3. Open an [issue](https://github.com/markdrx/elin-sp-ascendant/issues), drag the file into it, and name the skill and the one you used right before it.

Everyone can see and download files in a GitHub issue. What is in the file is listed under Privacy.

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
| `record` | `true` | the same as `esp record on` and `esp record off` |

## Privacy

The mod sends nothing anywhere. All it writes stays on your computer, in the mod's folder:

- its settings file
- `learned`: one small file per class with what it has learned: skill speeds, lengths and distances and how long buffs take to appear. To keep your
  characters apart, it holds their server and character numbers, but no names
- `recordings`: your last few hours of play, at most about 8 MB and two weeks, for `esp report`. The oldest is deleted as you play on
- `reports`: the files you made with `esp report`. They stay until you delete them

Recordings and reports hold what the mod needs to replay your skills: your key presses for skills, the skills cast, your position, buffs, cooldowns, hits, stats,
glyphs, EP and skill polishing, your ping, the mod's settings, and what it has learned. On a Ninja or Warrior also where the monsters and players around you are, as numbers.
**Not** in them: your character's name, its server or character number, the names of other players or pets, chat, whispers, mail, trades, your account or password.
What you write behind `esp report` is in the report as you wrote it.

If you do not want this, type `esp record off`. It stops the recording and deletes it.

To look for updates, Toolbox downloads the file list of this mod from GitHub when it starts.
