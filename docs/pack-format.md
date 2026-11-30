# Source pack format (`dnd-pack/1`)

A source pack is a single `.json` file that adds spells, monsters, items, classes and more to the app. Import it from **Sources › Import pack**. Packs can be turned off without deleting them, and importing a pack with the same `id` replaces the older version.

The built-in SRD is shipped in this same format (`public/srd-5.1.json`), so it doubles as a large worked example.

## Top level

| Field | Required | Notes |
|---|---|---|
| `format` | yes | Always `"dnd-pack/1"`. |
| `id` | yes | Unique, lowercase, e.g. `"frost-isles"`. `srd-5.1` is reserved. |
| `name` | yes | Shown in Sources and on every entry. |
| `abbreviation` | yes | Up to 8 characters, e.g. `"FI"`. Shown as the source tag, and added to names that clash with another pack: *Longbow (FI)*. |
| `version` | yes | Any string; semantic versions like `"1.2.0"` are recommended. |
| `author`, `license`, `url`, `description` | no | Shown in Sources. |
| `spells`, `monsters`, `items`, `classes`, `subclasses`, `races`, `backgrounds`, `feats`, `rules`, `conditions` | no | Lists of entries, described below. |

Every entry needs a `name`. `id` is optional (it's generated from the name) but set it if you plan to update the pack, so characters keep pointing at the right entry. Text fields accept simple Markdown: paragraphs, `**bold**`, `*italic*`, `#` headings, `-` lists and `|` tables.

If an entry is missing a required field it is **skipped** and listed in the pack's validation report; the rest of the pack still installs. If a top-level field is missing the pack is **rejected**.

Abilities are written `str`, `dex`, `con`, `int`, `wis`, `cha`.

## Spells

```json
{
  "name": "Frostwake Arrow",
  "level": 1,
  "school": "Evocation",
  "classes": ["Ranger", "Wizard"],
  "castingTime": "1 bonus action",
  "range": "Self",
  "components": ["V"],
  "duration": "Up to 1 minute",
  "concentration": true,
  "ritual": false,
  "text": "The next time you hit with a ranged weapon attack…",
  "higherLevels": "Damage increases by 1d6 for each slot level above 1st.",
  "attack": "ranged",
  "save": { "ability": "con", "onSuccess": "half" },
  "damage": { "type": "Cold", "bySlot": { "1": "2d6", "2": "3d6" } },
  "heal": { "1": "1d8 + MOD" }
}
```

Required: `name`, `level` (0 for cantrips), `school`. `damage.byCharacterLevel` (e.g. `{ "1": "1d10", "5": "2d10" }`) is used for cantrips. In `heal`, `MOD` is replaced by the caster's spellcasting modifier. Healing is rolled but never applied to HP automatically.

## Monsters

```json
{
  "name": "Frost Wolf",
  "size": "Medium", "type": "beast", "alignment": "unaligned",
  "ac": 13, "acNote": "natural armor",
  "hp": 22, "hitDice": "4d8+4",
  "speed": "40 ft.",
  "abilities": { "str": 14, "dex": 15, "con": 12, "int": 3, "wis": 12, "cha": 6 },
  "saves": { "dex": 4 },
  "skills": { "Perception": 3, "Stealth": 4 },
  "resistances": "cold",
  "senses": "passive Perception 13",
  "languages": "—",
  "cr": 1, "xp": 200,
  "traits": [{ "name": "Pack Tactics", "text": "…" }],
  "actions": [{
    "name": "Bite",
    "text": "Melee Weapon Attack: +4 to hit, reach 5 ft., one target. Hit: 7 (2d4 + 2) piercing damage plus 2 (1d4) cold damage.",
    "attackBonus": 4,
    "damage": [{ "dice": "2d4+2", "type": "Piercing" }, { "dice": "1d4", "type": "Cold" }]
  }],
  "reactions": [], "legendary": []
}
```

Required: `name`, `ac`, `hp`, `cr` (use `0.125`, `0.25`, `0.5` for fractions), `abilities`. Actions with `attackBonus` and `damage` get a one-tap *roll attack and damage* button when DM tools are on.

## Items

```json
{
  "name": "Ice Pick",
  "type": "weapon",
  "cost": "5 gp", "weight": 1,
  "magic": false, "rarity": "Uncommon", "attunement": false,
  "text": "…",
  "weapon": { "category": "simple", "range": "melee", "damage": "1d4", "damageType": "Piercing", "properties": ["Finesse", "Light"] },
  "armor": { "category": "light", "base": 12, "dexBonus": true, "maxDex": null, "strMin": 0, "stealthDisadvantage": false }
}
```

Required: `name`, `type`. Types used by the filters: `weapon`, `armor`, `gear`, `tool`, `mount`, `potion`, `ring`, `rod`, `scroll`, `staff`, `wand`, `wondrous`. Shields are armor with `"category": "shield"` and `base` as the bonus (2).

## Classes and subclasses

```json
{
  "name": "Skald",
  "hitDie": 8,
  "savingThrows": ["dex", "cha"],
  "skillChoices": { "count": 2, "from": ["Athletics", "History", "Performance"] },
  "proficiencies": ["Light Armor", "Simple Weapons"],
  "multiclass": { "abilities": ["cha"], "any": false, "min": 13, "proficiencies": ["Light Armor"] },
  "spellcasting": { "ability": "cha", "progression": "half", "prepares": false, "spellsKnown": [0, 2, 3] },
  "subclassLevel": 3,
  "subclassTitle": "Saga",
  "asiLevels": [4, 8, 12, 16, 19],
  "features": [{ "level": 1, "name": "War Chant", "text": "…" }],
  "resources": [{ "name": "War Chant", "recharge": "short", "max": { "ability": "cha", "min": 1 } }]
}
```

Required: `name`, `hitDie`. `progression` is `full`, `half`, `third` or `pact` (with `pactSlots`); it drives the multiclass spell slot table. Per-level arrays (`cantripsKnown`, `spellsKnown`, numeric `resources[].max`) start at level 1. A resource `max` can also be `{ "ability": "cha", "min": 1 }` or `{ "perLevel": 5 }`, and `recharge` is `short`, `long` or `dawn`.

Subclasses: `{ "name", "class": "Skald", "text", "features": [...] }`. Required: `name`, `class` (the class *name*).

## Races, backgrounds, feats, rules, conditions

```json
{ "name": "Frostborn", "speed": 30, "size": "Medium",
  "abilityBonuses": { "con": 2 }, "abilityChoice": { "count": 1, "amount": 1 },
  "traits": [{ "name": "Cold Resistance", "text": "…" }],
  "subraces": [{ "name": "Highland", "abilityBonuses": { "wis": 1 }, "traits": [] }] }

{ "name": "Ice Fisher", "skills": ["Survival", "Nature"], "feature": { "name": "Hole in the Ice", "text": "…" } }

{ "name": "Cold Blooded", "prerequisite": "CON 13", "text": "…" }

{ "name": "Extreme Cold", "category": "Environment", "text": "…" }

{ "name": "Frostbitten", "text": "…" }
```

## Sharing a pack

Host the `.json` anywhere people can download it, and open a pull request adding a line to [sources.md](sources.md) so it shows up behind the app's **Get more sources** button. A complete small example lives in [examples/frost-isles.json](examples/frost-isles.json).
