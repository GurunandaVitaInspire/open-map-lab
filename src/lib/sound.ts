import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

/**
 * Game sounds. All files are CC0 (public domain): effects and jingles by Kenney (kenney.nl),
 * music "Happy Adventure (Loop)" by TinyWorlds (opengameart.org). See assets/sounds/CREDITS.md.
 */
const SFX = {
  tap: require('../../assets/sounds/tap.mp3'),
  pickup: require('../../assets/sounds/pickup.mp3'),
  drop: require('../../assets/sounds/drop.mp3'),
  snap: require('../../assets/sounds/snap.mp3'),
  correct: require('../../assets/sounds/correct.mp3'),
  wrong: require('../../assets/sounds/wrong.mp3'),
  great: require('../../assets/sounds/great.mp3'),
  perfect: require('../../assets/sounds/perfect.mp3'),
  complete: require('../../assets/sounds/complete.mp3'),
} as const;
const MUSIC = require('../../assets/sounds/music-happy-adventure.mp3');

export type Sfx = keyof typeof SFX;

const VOLUME: Partial<Record<Sfx, number>> = { tap: 0.5, pickup: 0.6, drop: 0.6, wrong: 0.55 };
const MUSIC_VOLUME = 0.3;
const KEY = 'sound-settings';

export type VoiceLang = 'en' | 'te';
type Settings = { sfx: boolean; music: boolean; voice: boolean; voiceLang: VoiceLang };
// Effects and English voice on, music off by default (music on a classroom smartboard can be disruptive).
let settings: Settings = { sfx: true, music: false, voice: true, voiceLang: 'en' };
const listeners = new Set<() => void>();
const players: Partial<Record<Sfx, AudioPlayer>> = {};
let music: AudioPlayer | null = null;
let started = false;

function emit() {
  listeners.forEach((l) => l());
}

function player(name: Sfx) {
  let p = players[name];
  if (!p) {
    p = createAudioPlayer(SFX[name]);
    p.volume = VOLUME[name] ?? 0.85;
    players[name] = p;
  }
  return p;
}

function syncMusic() {
  try {
    if (settings.music) {
      if (!music) {
        music = createAudioPlayer(MUSIC);
        music.loop = true;
        music.volume = MUSIC_VOLUME;
      }
      if (!music.playing) music.play();
    } else if (music?.playing) {
      music.pause();
    }
  } catch {
    // audio can be unavailable (e.g. blocked autoplay); the game works without it
  }
}

/** Call once at app start: loads saved settings and preloads the effects. */
export async function initSound() {
  if (started) return;
  started = true;
  try {
    await setAudioModeAsync({ playsInSilentMode: true });
  } catch {}
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) settings = { ...settings, ...JSON.parse(raw) };
  } catch {}
  emit();
  // Preload the (small) effects a moment after start-up, so they never compete with the first
  // paint for bandwidth. playSfx() also creates players on demand if someone is faster.
  setTimeout(() => {
    (Object.keys(SFX) as Sfx[]).forEach((n) => {
      try {
        player(n);
      } catch {}
    });
    if (!said.length) say('home'); // nobody has opened a game yet
  }, 2500);
}

export function playSfx(name: Sfx) {
  // Browsers only allow audio after a user gesture, so this is also where saved music resumes.
  if (settings.music && !music?.playing) syncMusic();
  if (!settings.sfx) return;
  try {
    const p = player(name);
    p.seekTo(0).catch(() => {});
    p.play();
  } catch {}
}

function save() {
  AsyncStorage.setItem(KEY, JSON.stringify(settings)).catch(() => {});
  emit();
}

export function toggleSfx() {
  settings = { ...settings, sfx: !settings.sfx };
  save();
  if (settings.sfx) playSfx('tap');
}

export function toggleMusic() {
  settings = { ...settings, music: !settings.music };
  syncMusic();
  save();
}

// ---- recorded voice, English or Telugu -------------------------------------------------

// separate downloads, like the world map, so they never slow the first page load
const TABLES = {
  en: () => import('../data/voiceClipsEn').then((m) => m.VOICE_CLIPS),
  te: () => import('../data/voiceClips').then((m) => m.VOICE_CLIPS),
};
let voice: AudioPlayer | null = null;
const clips: Partial<Record<VoiceLang, Record<string, number>>> = {};
const lastPick: Record<string, string> = {};
let said: string[] = []; // the latest request, repeated when the voice is switched back on
let queue: string[] = [];

/**
 * Says these recorded lines one after another, replacing whatever is being said.
 * The keys are listed in english-audio/lines.txt and telugu-audio/lines.txt; missing ones are skipped.
 * A key with numbered wordings (quiz.wrong.1, quiz.wrong.2 …) plays one of them, never the same twice in a row.
 */
export function say(...keys: (string | false | undefined)[]) {
  said = keys.filter((k): k is string => !!k);
  speak();
}

export function stopVoice() {
  say();
}

async function speak() {
  const request = (queue = [...said]);
  try {
    voice?.pause();
    if (!settings.voice || !request.length) return;
    const lang = settings.voiceLang;
    clips[lang] ??= await TABLES[lang]();
    if (queue === request) nextClip(); // unless something newer was asked for meanwhile
  } catch {
    // the game works without the voice
  }
}

function nextClip() {
  const key = queue.shift();
  if (!key) return;
  const clip = pickClip(clips[settings.voiceLang] ?? {}, key);
  if (!clip) {
    if (__DEV__) console.warn(`No voice clip for "${key}"`);
    nextClip();
    return;
  }
  if (!voice) {
    voice = createAudioPlayer();
    voice.addListener('playbackStatusUpdate', (status) => {
      if (status.didJustFinish) nextClip();
      else if (status.error && Platform.OS === 'web') {
        // browsers block sound until the first tap: say it then, unless that tap asked for another line
        const blocked = said;
        document.addEventListener('click', () => said === blocked && speak(), { once: true });
      }
    });
  }
  voice.replace(clip);
  voice.play();
}

function pickClip(table: Record<string, number>, key: string) {
  if (table[key]) return table[key];
  const options = Object.keys(table).filter((k) => k.startsWith(`${key}.`) && /^\d+$/.test(k.slice(key.length + 1)));
  const fresh = options.length > 1 ? options.filter((k) => k !== lastPick[key]) : options;
  const k = fresh[Math.floor(Math.random() * fresh.length)];
  if (!k) return undefined;
  lastPick[key] = k;
  return table[k];
}

/** English, then Telugu, then off. */
export function toggleVoice() {
  settings = !settings.voice
    ? { ...settings, voice: true, voiceLang: 'en' }
    : settings.voiceLang === 'en'
      ? { ...settings, voiceLang: 'te' }
      : { ...settings, voice: false };
  save();
  speak();
}

export function useSoundSettings(): Settings {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => settings,
    () => settings,
  );
}
