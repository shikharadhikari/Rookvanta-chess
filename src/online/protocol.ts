/** Messages shared by the browser and the room server. */
import type { Color, ContractId, GameAction, GameState, ModeId } from '../engine/gameTypes';

export const CODE_LENGTH = 6;
/** No 0/O or 1/I/L, so codes survive being read aloud. */
export const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const cleanCode = (text: string) =>
  text.toUpperCase().split('').filter((c) => CODE_ALPHABET.includes(c)).join('').slice(0, CODE_LENGTH);

export type OfferKind = 'undo' | 'draw' | 'rematch';

export interface RoomView {
  code: string;
  mode: ModeId;
  you: Color;
  /** Increases with every change to the match. */
  seq: number;
  /** Null until both players are seated (and, in The Contract, have signed). */
  state: GameState | null;
  opponent: 'absent' | 'offline' | 'online';
  picked: { you: boolean; them: boolean };
  offer: { kind: OfferKind; from: Color } | null;
  canUndo: boolean;
}

export type ClientMessage =
  | { t: 'hello'; token: string | null; spare: string | null }
  | { t: 'pick'; cards: ContractId[] }
  | { t: 'act'; action: GameAction; seq: number }
  | { t: 'offer'; kind: OfferKind }
  | { t: 'answer'; accept: boolean };

export type ServerMessage =
  | { t: 'welcome'; token: string }
  | { t: 'view'; view: RoomView }
  | { t: 'error'; message: string; fatal?: boolean };
