#!/usr/bin/env node
/**
 * Converts the 5e-bits/5e-database SRD JSON (src/2014/en/*.json) into this app's
 * "dnd-pack/1" format and writes public/srd-5.1.json.
 *
 * Usage: node scripts/build-srd.mjs <path-to-5e-database/src/2014/en>
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
if (!dir) {
  console.error('Usage: node scripts/build-srd.mjs <dir with 5e-SRD-*.json>');
  process.exit(1);
}
const load = (n) => JSON.parse(readFileSync(join(dir, `5e-SRD-${n}.json`), 'utf8'));
const txt = (d) => (Array.isArray(d) ? d.join('\n\n') : d ?? '');
const ab = (i) => i?.toLowerCase().slice(0, 3);
const titleCase = (s) => s.replace(/\b\w/g, (c) => c.toUpperCase());

// ---------- spells
const spells = load('Spells').map((s) => {
  const out = {
    id: s.index,
    name: s.name,
    level: s.level,
    school: s.school.name,
    classes: s.classes.map((c) => c.name),
    castingTime: s.casting_time,
    range: s.range,
    components: s.components,
    material: s.material,
    duration: s.duration,
    concentration: s.concentration,
    ritual: s.ritual,
    text: txt(s.desc),
    higherLevels: s.higher_level?.length ? txt(s.higher_level) : undefined,
    attack: s.attack_type,
  };
  if (s.dc) out.save = { ability: ab(s.dc.dc_type.index), onSuccess: s.dc.dc_success };
  if (s.damage) {
    out.damage = { type: s.damage.damage_type?.name };
    if (s.damage.damage_at_slot_level) out.damage.bySlot = s.damage.damage_at_slot_level;
    if (s.damage.damage_at_character_level) out.damage.byCharacterLevel = s.damage.damage_at_character_level;
  }
  if (s.heal_at_slot_level) out.heal = s.heal_at_slot_level;
  return out;
});

// ---------- monsters
const fmtSpeed = (sp) => Object.entries(sp).map(([k, v]) => (k === 'walk' ? v : k === 'hover' ? 'hover' : `${k} ${v}`)).join(', ');
const fmtSenses = (s) => Object.entries(s).map(([k, v]) => `${k.replace(/_/g, ' ')} ${v}`).join(', ');
const dmgList = (l) => l?.length ? l.join(', ') : undefined;
const monsterAction = (a) => {
  const out = { name: a.name, text: a.desc };
  if (a.attack_bonus != null) out.attackBonus = a.attack_bonus;
  const dmg = (a.damage ?? []).filter((d) => d.damage_dice).map((d) => ({ dice: d.damage_dice.replace(/\s/g, ''), type: d.damage_type?.name }));
  if (dmg.length) out.damage = dmg;
  if (a.dc) out.dc = { ability: ab(a.dc.dc_type.index), value: a.dc.dc_value };
  return out;
};
const monsters = load('Monsters').map((m) => {
  const saves = {}, skills = {};
  for (const p of m.proficiencies) {
    const n = p.proficiency.name;
    if (n.startsWith('Saving Throw: ')) saves[ab(n.slice(14))] = p.value;
    else if (n.startsWith('Skill: ')) skills[n.slice(7)] = p.value;
  }
  const ac = m.armor_class[0];
  return {
    id: m.index,
    name: m.name,
    size: m.size,
    type: m.type,
    subtype: m.subtype || undefined,
    alignment: m.alignment,
    ac: ac.value,
    acNote: ac.type !== 'dex' ? (ac.armor?.map((a) => a.name).join(', ') || ac.type) : undefined,
    hp: m.hit_points,
    hitDice: m.hit_points_roll,
    speed: fmtSpeed(m.speed),
    abilities: { str: m.strength, dex: m.dexterity, con: m.constitution, int: m.intelligence, wis: m.wisdom, cha: m.charisma },
    saves: Object.keys(saves).length ? saves : undefined,
    skills: Object.keys(skills).length ? skills : undefined,
    vulnerabilities: dmgList(m.damage_vulnerabilities),
    resistances: dmgList(m.damage_resistances),
    immunities: dmgList(m.damage_immunities),
    conditionImmunities: m.condition_immunities?.length ? m.condition_immunities.map((c) => c.name).join(', ') : undefined,
    senses: fmtSenses(m.senses),
    languages: m.languages || '—',
    cr: m.challenge_rating,
    xp: m.xp,
    traits: m.special_abilities?.map((t) => ({ name: t.name, text: t.desc })),
    actions: m.actions?.map(monsterAction),
    reactions: m.reactions?.map((t) => ({ name: t.name, text: t.desc })),
    legendary: m.legendary_actions?.length ? m.legendary_actions.map(monsterAction) : undefined,
  };
});

// ---------- items
const catType = { weapon: 'weapon', armor: 'armor', 'adventuring-gear': 'gear', tools: 'tool', 'mounts-and-vehicles': 'mount' };
const cost = (c) => (c ? `${c.quantity} ${c.unit}` : undefined);
const items = [];
for (const e of load('Equipment')) {
  const it = { id: e.index, name: e.name, type: catType[e.equipment_category.index] ?? 'gear', cost: cost(e.cost), weight: e.weight, text: e.desc?.length ? txt(e.desc) : undefined };
  if (e.weapon_category) {
    it.weapon = {
      category: e.weapon_category.toLowerCase(),
      range: e.weapon_range.toLowerCase(),
      damage: e.damage?.damage_dice ?? '0',
      damageType: e.damage?.damage_type?.name ?? '',
      versatile: e.two_handed_damage?.damage_dice,
      properties: e.properties.map((p) => p.name),
      normalRange: e.range?.normal,
      longRange: e.range?.long,
    };
  }
  if (e.armor_category) {
    it.armor = {
      category: e.armor_category.toLowerCase(),
      base: e.armor_class.base,
      dexBonus: e.armor_class.dex_bonus,
      maxDex: e.armor_class.max_bonus ?? undefined,
      strMin: e.str_minimum || undefined,
      stealthDisadvantage: e.stealth_disadvantage || undefined,
    };
  }
  items.push(it);
}
const magicType = (m) => {
  const c = m.equipment_category.index;
  if (c === 'weapon' || c === 'armor' || c === 'potion' || c === 'ring' || c === 'rod' || c === 'scroll' || c === 'staff' || c === 'wand') return c;
  return 'wondrous';
};
for (const m of load('Magic-Items')) {
  if (m.variant) continue; // keep the parent entry, which lists the variants
  const desc = [...m.desc];
  const head = desc[0] ?? '';
  items.push({
    id: m.index,
    name: m.name,
    type: magicType(m),
    magic: true,
    rarity: m.rarity?.name,
    attunement: /requires attunement/i.test(head),
    text: (/(uncommon|common|rare|legendary|artifact|varies)/i.test(head) && desc.length > 1 ? desc.slice(1) : desc).join('\n\n'),
  });
}

// ---------- classes
const levels = load('Levels');
const features = load('Features');
const featText = (f) => {
  const kids = features.filter((k) => k.parent?.index === f.index);
  return txt(f.desc) + (kids.length ? `\n\nOptions: ${kids.map((k) => k.name).join(', ')}.` : '');
};
const progression = { bard: 'full', cleric: 'full', druid: 'full', sorcerer: 'full', wizard: 'full', paladin: 'half', ranger: 'half', warlock: 'pact' };
const prepares = { cleric: true, druid: true, paladin: true, wizard: true };
const subclassTitles = {};
for (const s of load('Subclasses')) subclassTitles[s.class.index] = s.subclass_flavor;
const byLevel = (cls, key) => Array.from({ length: 20 }, (_, i) => levels.find((l) => l.index === `${cls}-${i + 1}`)?.[key]);
const resourcesFor = (cls) => {
  const cs = byLevel(cls, 'class_specific');
  const arr = (k) => cs.map((c) => c?.[k] ?? 0);
  switch (cls) {
    case 'barbarian': return [{ name: 'Rage', recharge: 'long', max: arr('rage_count').map((n, i) => (i === 19 ? 99 : n)) }];
    case 'bard': return [{ name: 'Bardic Inspiration', recharge: 'long', max: { ability: 'cha', min: 1 }, shortRestFromLevel: 5 }];
    case 'cleric': return [{ name: 'Channel Divinity', recharge: 'short', max: arr('channel_divinity_charges') }];
    case 'druid': return [{ name: 'Wild Shape', recharge: 'short', max: Array.from({ length: 20 }, (_, i) => (i === 0 ? 0 : i === 19 ? 99 : 2)) }];
    case 'fighter': return [
      { name: 'Second Wind', recharge: 'short', max: Array(20).fill(1) },
      { name: 'Action Surge', recharge: 'short', max: arr('action_surges') },
      { name: 'Indomitable', recharge: 'long', max: arr('indomitable_uses') },
    ];
    case 'monk': return [{ name: 'Ki', recharge: 'short', max: arr('ki_points') }];
    case 'paladin': return [
      { name: 'Lay on Hands', recharge: 'long', max: { perLevel: 5 } },
      { name: 'Divine Sense', recharge: 'long', max: { ability: 'cha', min: 0 } },
      { name: 'Channel Divinity', recharge: 'short', max: Array.from({ length: 20 }, (_, i) => (i >= 2 ? 1 : 0)) },
    ];
    case 'sorcerer': return [{ name: 'Sorcery Points', recharge: 'long', max: arr('sorcery_points') }];
    case 'wizard': return [{ name: 'Arcane Recovery', recharge: 'long', max: Array(20).fill(1) }];
    default: return undefined;
  }
};
const profName = (p) => p.name.replace(/^Skill: /, '');
const classes = load('Classes').map((c) => {
  const lv = levels.filter((l) => l.class.index === c.index && !l.subclass).sort((a, b) => a.level - b.level);
  const asiLevels = lv.filter((l, i) => i > 0 && l.ability_score_bonuses > lv[i - 1].ability_score_bonuses).map((l) => l.level);
  const feats = [];
  for (const l of lv) for (const ref of l.features) {
    const f = features.find((x) => x.index === ref.index);
    if (f && !f.parent) feats.push({ level: l.level, name: f.name, text: featText(f) });
  }
  const skillChoice = c.proficiency_choices.find((p) => p.from.options?.some((o) => o.item?.index?.startsWith('skill-')));
  const out = {
    id: c.index,
    name: c.name,
    hitDie: c.hit_die,
    savingThrows: c.saving_throws.map((s) => ab(s.index)),
    skillChoices: { count: skillChoice?.choose ?? 0, from: skillChoice?.from.options.map((o) => profName(o.item)) ?? [] },
    proficiencies: c.proficiencies.filter((p) => !p.index.startsWith('saving-throw')).map((p) => p.name),
    subclassLevel: Math.min(...features.filter((f) => f.subclass && f.class.index === c.index).map((f) => f.level)),
    subclassTitle: subclassTitles[c.index] ?? 'Subclass',
    asiLevels,
    features: feats,
    resources: resourcesFor(c.index),
    startingEquipment: c.starting_equipment.map((e) => (e.quantity > 1 ? `${e.equipment.name} ×${e.quantity}` : e.equipment.name)).concat(c.starting_equipment_options.map((o) => o.desc).filter(Boolean)),
  };
  const mc = c.multi_classing;
  if (mc) {
    const pre = mc.prerequisites ?? mc.prerequisite_options?.from.options ?? [];
    out.multiclass = { abilities: pre.map((p) => ab(p.ability_score.index)), any: !!mc.prerequisite_options, min: pre[0]?.minimum_score ?? 13, proficiencies: (mc.proficiencies ?? []).map((p) => p.name) };
  }
  if (c.spellcasting || progression[c.index]) {
    const sc = byLevel(c.index, 'spellcasting');
    out.spellcasting = {
      ability: ab(c.spellcasting?.spellcasting_ability.index ?? 'cha'),
      progression: progression[c.index],
      prepares: !!prepares[c.index],
      cantripsKnown: sc.some((s) => s?.cantrips_known) ? sc.map((s) => s?.cantrips_known ?? 0) : undefined,
      spellsKnown: sc.some((s) => s?.spells_known) ? sc.map((s) => s?.spells_known ?? 0) : undefined,
    };
    if (c.index === 'warlock') {
      out.spellcasting.pactSlots = sc.map((s) => {
        for (let k = 9; k >= 1; k--) if (s[`spell_slots_level_${k}`]) return { count: s[`spell_slots_level_${k}`], level: k };
        return { count: 0, level: 1 };
      });
    }
  }
  return out;
});
// Fighter's subclass level from features can be 3; make sure Infinity never leaks.
for (const c of classes) if (!Number.isFinite(c.subclassLevel)) c.subclassLevel = 3;

const subclasses = load('Subclasses').map((s) => ({
  id: s.index,
  class: s.class.name,
  name: s.name,
  text: txt(s.desc),
  features: features.filter((f) => f.subclass?.index === s.index && !f.parent).sort((a, b) => a.level - b.level).map((f) => ({ level: f.level, name: f.name, text: featText(f) })),
}));

// ---------- races
const traits = load('Traits');
const traitText = (refs) => refs.map((r) => { const t = traits.find((x) => x.index === r.index); return { name: r.name, text: txt(t?.desc) }; });
const subraces = load('Subraces');
const bonuses = (list) => Object.fromEntries((list ?? []).map((b) => [ab(b.ability_score.index), b.bonus]));
const races = load('Races').map((r) => {
  const out = {
    id: r.index,
    name: r.name,
    speed: r.speed,
    size: r.size,
    abilityBonuses: bonuses(r.ability_bonuses),
    traits: traitText(r.traits),
    languages: r.language_desc,
    skills: (r.starting_proficiencies ?? []).filter((p) => p.index.startsWith('skill-')).map(profName),
    text: [r.age, r.alignment, r.size_description].filter(Boolean).join('\n\n'),
    subraces: subraces.filter((s) => s.race.index === r.index).map((s) => ({ name: s.name, abilityBonuses: bonuses(s.ability_bonuses), traits: traitText(s.racial_traits), text: s.desc })),
  };
  if (r.ability_bonus_options) out.abilityChoice = { count: r.ability_bonus_options.choose, amount: 1, exclude: Object.keys(out.abilityBonuses) };
  if (!out.subraces.length) delete out.subraces;
  if (!out.skills.length) delete out.skills;
  return out;
});

// ---------- backgrounds, feats, conditions, rules
const backgrounds = load('Backgrounds').map((b) => ({
  id: b.index,
  name: b.name,
  skills: b.starting_proficiencies.filter((p) => p.index.startsWith('skill-')).map(profName),
  tools: b.starting_proficiencies.filter((p) => !p.index.startsWith('skill-')).map((p) => p.name),
  languages: b.language_options ? `${b.language_options.choose} of your choice` : undefined,
  equipment: b.starting_equipment.map((e) => e.equipment.name).concat(b.starting_gold ? [`${b.starting_gold.quantity} ${b.starting_gold.unit}`] : []),
  feature: { name: b.feature.name, text: txt(b.feature.desc) },
}));
const feats = load('Feats').map((f) => ({
  id: f.index,
  name: f.name,
  prerequisite: f.prerequisites?.map((p) => `${p.ability_score.name} ${p.minimum_score}`).join(', ') || undefined,
  text: txt(f.desc),
}));
const conditions = load('Conditions').map((c) => ({ id: c.index, name: c.name, text: txt(c.desc) }));
const ruleParents = {};
for (const r of load('Rules')) for (const s of r.subsections) ruleParents[s.index] = r.name;
const rules = load('Rule-Sections').map((r) => ({
  id: r.index,
  name: r.name,
  category: ruleParents[r.index],
  text: r.desc.replace(/^#+ .*\n+/, ''),
}));

const pack = {
  format: 'dnd-pack/1',
  id: 'srd-5.1',
  name: 'SRD 5.1',
  abbreviation: 'SRD',
  version: '5.1.0',
  author: 'Wizards of the Coast',
  license: 'CC BY 4.0',
  url: 'https://www.dndbeyond.com/srd',
  description: 'System Reference Document 5.1 by Wizards of the Coast LLC, licensed under CC BY 4.0. Converted from the 5e-bits/5e-database project.',
  spells, monsters, items, classes, subclasses, races, backgrounds, feats, rules, conditions,
};
const json = JSON.stringify(pack, (k, v) => (v === undefined || v === null ? undefined : v));
writeFileSync('public/srd-5.1.json', json);
const count = ['spells', 'monsters', 'items', 'classes', 'subclasses', 'races', 'backgrounds', 'feats', 'rules', 'conditions'].map((k) => `${k} ${pack[k].length}`).join(', ');
console.log(`Wrote public/srd-5.1.json (${(json.length / 1024).toFixed(0)} KB): ${count}`);
