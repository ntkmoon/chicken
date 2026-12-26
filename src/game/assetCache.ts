import {
  BIG_WHITE_DIGIT_PATHS,
  COMBO_GLOW_DIGIT_PATHS,
  CYAN_COMBO_DIGIT_PATHS,
  EFFECT_SPRITE_PATHS,
  GAME_ASSETS,
  NPC_SPRITE_PATHS,
  NpcSpriteKey,
} from './constants';
import { getEquippedHelmetDef } from './helmets';
import { CombatEffectSpriteKey } from './types';
import { getAllArsenalSpriteEntries, getEquippedWeaponDef } from './weapons';

/**
 * Persistent global image cache shared across all screens and matches.
 * Prevents recreating 100+ HTMLImageElement instances on every battle start
 * and ensures equipped weapons, helmets, enemies, and VFX render from frame 0.
 */
const imageCache = new Map<string, HTMLImageElement>();
const decodePromises = new Map<string, Promise<void>>();

export function getCachedImage(url: string): HTMLImageElement {
  let img = imageCache.get(url);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.src = url;
    imageCache.set(url, img);
  }
  return img;
}

export function preloadImage(url: string): Promise<void> {
  const existing = decodePromises.get(url);
  if (existing) return existing;
  const img = getCachedImage(url);
  const p = new Promise<void>((resolve) => {
    const finish = () => resolve();
    if (img.complete && img.naturalWidth > 0) {
      if (typeof img.decode === 'function') {
        img.decode().then(finish, finish);
      } else {
        finish();
      }
      return;
    }
    const onDone = () => {
      img.removeEventListener('load', onDone);
      img.removeEventListener('error', onDone);
      if (typeof img.decode === 'function' && img.naturalWidth > 0) {
        img.decode().then(finish, finish);
      } else {
        finish();
      }
    };
    img.addEventListener('load', onDone);
    img.addEventListener('error', onDone);
  });
  decodePromises.set(url, p);
  return p;
}

let corePreloadStarted = false;

/**
 * Warms up all core sprites, equipment, effects, and backgrounds in the background
 * once when the app starts so entering any battle is instantaneous with zero pop-in.
 */
export function preloadCoreAssets(equippedWeaponId?: string, equippedHelmetId?: string): void {
  // Always prioritize currently equipped gear first (instant decode)
  if (equippedWeaponId) {
    const wDef = getEquippedWeaponDef(equippedWeaponId);
    if (wDef?.spriteUrl) void preloadImage(wDef.spriteUrl);
  }
  if (equippedHelmetId) {
    const hDef = getEquippedHelmetDef(equippedHelmetId);
    if (hDef?.spriteUrl) void preloadImage(hDef.spriteUrl);
  }

  if (corePreloadStarted) return;
  corePreloadStarted = true;

  const priorityUrls: string[] = [
    GAME_ASSETS.skyForest,
    GAME_ASSETS.groundForest,
    GAME_ASSETS.goldCoin,
    GAME_ASSETS.iconMysteryQuestion,
    GAME_ASSETS.labelComboCyan,
    GAME_ASSETS.comboGlowMask,
    GAME_ASSETS.fxShockwaveRing,
    GAME_ASSETS.fxGoldFlare,
    GAME_ASSETS.btnPadBg,
    GAME_ASSETS.btnRed,
    GAME_ASSETS.btnAttackYellow,
    GAME_ASSETS.btnCircleRed,
    ...Object.values(NPC_SPRITE_PATHS),
    ...Object.values(EFFECT_SPRITE_PATHS),
    ...CYAN_COMBO_DIGIT_PATHS,
    ...COMBO_GLOW_DIGIT_PATHS,
    ...BIG_WHITE_DIGIT_PATHS,
  ];

  // Queue priority URLs immediately
  for (const url of priorityUrls) {
    getCachedImage(url);
  }

  // Warm up remaining biomes & full arsenal smoothly without blocking first frame
  const scheduleRest = () => {
    const restUrls = [
      GAME_ASSETS.skyFortress,
      GAME_ASSETS.groundFortress,
      GAME_ASSETS.skyVolcano,
      GAME_ASSETS.groundVolcano,
      ...getAllArsenalSpriteEntries().map((e) => e.url),
    ];
    for (const url of restUrls) {
      getCachedImage(url);
    }
  };
  if (typeof window !== 'undefined') {
    window.setTimeout(scheduleRest, 180);
  } else {
    scheduleRest();
  }
}

export function getCachedEffectImages(): Partial<Record<CombatEffectSpriteKey, HTMLImageElement>> {
  const map: Partial<Record<CombatEffectSpriteKey, HTMLImageElement>> = {};
  (Object.keys(EFFECT_SPRITE_PATHS) as CombatEffectSpriteKey[]).forEach((k) => {
    map[k] = getCachedImage(EFFECT_SPRITE_PATHS[k]);
  });
  return map;
}

export function getCachedNpcSprites(): Partial<Record<NpcSpriteKey, HTMLImageElement>> {
  const map: Partial<Record<NpcSpriteKey, HTMLImageElement>> = {};
  (Object.keys(NPC_SPRITE_PATHS) as NpcSpriteKey[]).forEach((k) => {
    map[k] = getCachedImage(NPC_SPRITE_PATHS[k]);
  });
  return map;
}

export function getCachedArsenalSprites(): Record<string, HTMLImageElement> {
  const map: Record<string, HTMLImageElement> = {};
  for (const entry of getAllArsenalSpriteEntries()) {
    map[entry.key] = getCachedImage(entry.url);
  }
  return map;
}

export function preloadMatchCriticalAssets(
  biome: 'forest' | 'fortress' | 'volcano',
  equippedWeaponId: string,
  equippedHelmetId: string | undefined,
  extraWeaponIds: string[] = []
): Promise<void> {
  const urls: string[] = [];
  if (biome === 'forest') {
    urls.push(GAME_ASSETS.skyForest, GAME_ASSETS.groundForest);
  } else if (biome === 'fortress') {
    urls.push(GAME_ASSETS.skyFortress, GAME_ASSETS.groundFortress);
  } else {
    urls.push(GAME_ASSETS.skyVolcano, GAME_ASSETS.groundVolcano);
  }
  const wDef = getEquippedWeaponDef(equippedWeaponId);
  if (wDef?.spriteUrl) urls.push(wDef.spriteUrl);
  if (equippedHelmetId) {
    const hDef = getEquippedHelmetDef(equippedHelmetId);
    if (hDef?.spriteUrl) urls.push(hDef.spriteUrl);
  }
  for (const wid of extraWeaponIds) {
    const d = getEquippedWeaponDef(wid);
    if (d?.spriteUrl) urls.push(d.spriteUrl);
  }
  // Ensure core hero sprites & bomb rocket are decoded before match frame 0
  const keySprites: NpcSpriteKey[] = [
    'gearRocketFly',
    'shadow',
    'idle',
    'walk1',
    'walk2',
    'walk3',
    'heroPowerStance',
    'heroLungeThrust',
    'heroGroundSlam',
    'heroHead',
  ];
  for (const k of keySprites) {
    const u = NPC_SPRITE_PATHS[k];
    if (u) urls.push(u);
  }
  return Promise.race([
    Promise.all(urls.map(preloadImage)).then(() => undefined),
    new Promise<void>((resolve) => window.setTimeout(resolve, 450)),
  ]);
}
