/**
 * Piece sounds, synthesised with the Web Audio API so the site ships no audio files.
 * A knock is a short burst of filtered noise (the click of wood) over a low thump.
 */
export type SoundName = 'move' | 'capture';

const KEY = 'rookvanta.sound';
let context: AudioContext | null = null;
let enabled = readPreference();

function readPreference(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}

export const soundEnabled = () => enabled;

export function setSoundEnabled(on: boolean) {
  enabled = on;
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    // Private windows may refuse storage; the choice then lasts until reload.
  }
}

function knock(ctx: AudioContext, at: number, pitch: number, volume: number) {
  const click = ctx.createBufferSource();
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.06), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.008));
  click.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = pitch * 6;
  filter.Q.value = 1.2;
  const clickGain = ctx.createGain();
  clickGain.gain.value = volume;
  click.connect(filter).connect(clickGain).connect(ctx.destination);
  click.start(at);

  const thump = ctx.createOscillator();
  thump.frequency.setValueAtTime(pitch, at);
  thump.frequency.exponentialRampToValueAtTime(pitch / 2, at + 0.08);
  const thumpGain = ctx.createGain();
  thumpGain.gain.setValueAtTime(volume * 0.6, at);
  thumpGain.gain.exponentialRampToValueAtTime(0.001, at + 0.1);
  thump.connect(thumpGain).connect(ctx.destination);
  thump.start(at);
  thump.stop(at + 0.11);
}

/** Call from a click handler: browsers only allow sound after the player has interacted. */
export function playSound(sound: SoundName) {
  if (!enabled || typeof AudioContext === 'undefined') return;
  try {
    context ??= new AudioContext();
    if (context.state === 'suspended') void context.resume();
    const now = context.currentTime + 0.01;
    if (sound === 'move') knock(context, now, 190, 0.5);
    else {
      // A sharp strike, then the taker settling on the square.
      knock(context, now, 300, 0.9);
      knock(context, now + 0.085, 130, 0.8);
    }
  } catch {
    // Sound is a nicety; a game must never fail because of it.
  }
}
