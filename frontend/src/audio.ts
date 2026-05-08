type AudioCategory = 'ui' | 'cantina' | 'pazaak' | 'sabacc' | 'rpg';
type SoundId =
  | 'ui_click'
  | 'ui_back'
  | 'ui_open_modal'
  | 'ui_close_modal'
  | 'ui_error'
  | 'ui_success'
  | 'ui_locked'
  | 'ui_tab_switch'
  | 'ui_timer_tick'
  | 'ui_timer_low'
  | 'cantina_enter'
  | 'cantina_lobby_select'
  | 'cantina_bet_change'
  | 'cantina_match_found'
  | 'cantina_ambience_loop'
  | 'pazaak_card_draw'
  | 'pazaak_card_place'
  | 'pazaak_side_card'
  | 'pazaak_bust_warning'
  | 'pazaak_stand'
  | 'pazaak_round_win'
  | 'pazaak_round_loss'
  | 'pazaak_match_win'
  | 'pazaak_match_loss'
  | 'pazaak_deck_add'
  | 'pazaak_deck_remove'
  | 'pazaak_deck_save'
  | 'sabacc_draw_sand'
  | 'sabacc_draw_blood'
  | 'sabacc_card_reveal'
  | 'sabacc_stand'
  | 'sabacc_chip_move'
  | 'sabacc_shift_token_select'
  | 'sabacc_shift_token_use'
  | 'sabacc_shift_token_disabled'
  | 'sabacc_dice_roll'
  | 'sabacc_impostor_reveal'
  | 'sabacc_sylop_effect'
  | 'sabacc_round_win'
  | 'sabacc_round_loss'
  | 'sabacc_match_win'
  | 'sabacc_match_loss'
  | 'credits_gain'
  | 'job_complete'
  | 'shop_buy'
  | 'item_equip'
  | 'travel_launch'
  | 'travel_arrive'
  | 'chat_message';

interface SoundManifestEntry {
  id: SoundId;
  file: string;
  fallback?: string;
  category: AudioCategory;
  loop: boolean;
  volume: number;
}

interface SoundManifest {
  master?: {
    volume?: number;
  };
  sounds: SoundManifestEntry[];
}

const manifestUrl = `${import.meta.env.BASE_URL}audio/audio-manifest.json`;
const manifestBaseUrl = new URL(manifestUrl, window.location.href);
const missingSounds = new Set<SoundId>();

let manifestPromise: Promise<SoundManifest | null> | null = null;
let unlocked = false;
let muted = localStorage.getItem('sw-rpg-audio-muted') === 'true';
let audioContext: AudioContext | null = null;

function canPlayOgg() {
  return Boolean(document.createElement('audio').canPlayType('audio/ogg'));
}

function soundUrl(entry: SoundManifestEntry) {
  const preferred = canPlayOgg() ? entry.file : entry.fallback ?? entry.file;
  return new URL(preferred, manifestBaseUrl).toString();
}

function loadManifest() {
  manifestPromise ??= fetch(manifestUrl)
    .then((response) => response.ok ? response.json() as Promise<SoundManifest> : null)
    .catch(() => null);
  return manifestPromise;
}

function context() {
  audioContext ??= new AudioContext();
  if (audioContext.state === 'suspended') {
    void audioContext.resume();
  }
  return audioContext;
}

function tone(id: SoundId) {
  if (id.includes('error') || id.includes('loss') || id.includes('locked') || id.includes('bust')) {
    return { start: 240, end: 110, duration: 0.22, type: 'sawtooth' as OscillatorType, volume: 0.09 };
  }
  if (id.includes('win') || id.includes('success') || id.includes('complete') || id.includes('match_found')) {
    return { start: 520, end: 940, duration: 0.34, type: 'triangle' as OscillatorType, volume: 0.08 };
  }
  if (id.includes('sabacc')) {
    return { start: id.includes('blood') ? 320 : 420, end: id.includes('blood') ? 190 : 620, duration: 0.18, type: 'square' as OscillatorType, volume: 0.055 };
  }
  if (id.includes('pazaak')) {
    return { start: 660, end: 380, duration: 0.14, type: 'triangle' as OscillatorType, volume: 0.06 };
  }
  if (id.includes('credits') || id.includes('chip') || id.includes('bet')) {
    return { start: 880, end: 1320, duration: 0.12, type: 'triangle' as OscillatorType, volume: 0.07 };
  }
  return { start: 720, end: 520, duration: 0.08, type: 'sine' as OscillatorType, volume: 0.045 };
}

function playSynthetic(id: SoundId) {
  if (muted) {
    return;
  }

  const ctx = context();
  const now = ctx.currentTime;
  const spec = tone(id);
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();

  oscillator.type = spec.type;
  oscillator.frequency.setValueAtTime(spec.start, now);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(40, spec.end), now + spec.duration);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(spec.volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + spec.duration);

  oscillator.connect(gain);
  gain.connect(ctx.destination);
  oscillator.start(now);
  oscillator.stop(now + spec.duration + 0.02);
}

function playElement(entry: SoundManifestEntry, masterVolume: number) {
  const element = new Audio(soundUrl(entry));
  let fallbackPlayed = false;
  const fallback = () => {
    if (fallbackPlayed) {
      return;
    }
    fallbackPlayed = true;
    missingSounds.add(entry.id);
    playSynthetic(entry.id);
  };

  element.loop = entry.loop;
  element.volume = Math.min(0.95, Math.max(0, entry.volume * masterVolume));
  element.addEventListener('error', fallback, { once: true });
  void element.play().catch(fallback);
  return element;
}

export const audio = {
  unlock() {
    unlocked = true;
  },
  isMuted() {
    return muted;
  },
  setMuted(nextMuted: boolean) {
    muted = nextMuted;
    localStorage.setItem('sw-rpg-audio-muted', String(nextMuted));
  },
  async play(id: SoundId) {
    if (muted) {
      return;
    }

    if (missingSounds.has(id)) {
      playSynthetic(id);
      return;
    }

    const manifest = await loadManifest();
    const entry = manifest?.sounds.find((sound) => sound.id === id);
    if (!entry) {
      playSynthetic(id);
      return;
    }

    playElement(entry, manifest?.master?.volume ?? 0.75);
  },
  async playAfterGesture(id: SoundId) {
    unlocked = true;
    await this.play(id);
  },
  async startAmbience(id: SoundId) {
    if (!unlocked) {
      return;
    }
    await this.play(id);
  },
};
