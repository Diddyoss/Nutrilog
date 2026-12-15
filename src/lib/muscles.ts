import type { MuscleId } from '../types';

export const MUSCLE_LABELS: Record<MuscleId, string> = {
  chest: 'Chest',
  shoulders: 'Shoulders',
  rear_delts: 'Rear delts',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Forearms',
  abs: 'Abs',
  obliques: 'Obliques',
  traps: 'Traps',
  upper_back: 'Upper back',
  lats: 'Lats',
  lower_back: 'Lower back',
  glutes: 'Glutes',
  quads: 'Quads',
  hamstrings: 'Hamstrings',
  adductors: 'Adductors',
  calves: 'Calves',
};

export const ALL_MUSCLES = Object.keys(MUSCLE_LABELS) as MuscleId[];

export const MUSCLE_GROUPS = ['Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core', 'Other'] as const;

export const EQUIPMENT = ['Barbell', 'Dumbbell', 'Cable', 'Machine', 'Bodyweight', 'Other'] as const;

export function isMuscleId(v: string): v is MuscleId {
  return v in MUSCLE_LABELS;
}
