/** Registry of game modes. Add a new mode's rules here and its text in catalog.ts. */
import type { ModeId, ModeRules } from '../engine/gameTypes';
import { mutationRules } from './mutation/rules';
import { contractRules } from './contract/rules';
import { architectRules } from './architect/rules';
import { timeDebtRules } from './timeDebt/rules';
import { prophecyRules } from './prophecy/rules';

export const MODE_RULES: Record<ModeId, ModeRules> = {
  mutation: mutationRules,
  contract: contractRules,
  architect: architectRules,
  timeDebt: timeDebtRules,
  prophecy: prophecyRules,
};
