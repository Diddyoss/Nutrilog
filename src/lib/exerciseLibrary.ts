import type { ExerciseSaveFields, MuscleId } from '../types';

// Starter list inserted the first time a user opens Train. Names, groups and equipment come from
// StrongSplit's seed list; primary/secondary muscles were added for the body map.
type Row = [name: string, group: string, equipment: string, primary: MuscleId[], secondary: MuscleId[]];

const ROWS: Row[] = [
  ['Bench Press', 'Chest', 'Barbell', ['chest'], ['triceps', 'shoulders']],
  ['Incline Dumbbell Press', 'Chest', 'Dumbbell', ['chest', 'shoulders'], ['triceps']],
  ['Cable Crossover', 'Chest', 'Cable', ['chest'], ['shoulders']],
  ['Push-ups', 'Chest', 'Bodyweight', ['chest'], ['triceps', 'shoulders', 'abs']],
  ['Pec Deck Machine', 'Chest', 'Machine', ['chest'], []],
  ['Decline Bench Press', 'Chest', 'Barbell', ['chest'], ['triceps']],
  ['Dumbbell Flyes', 'Chest', 'Dumbbell', ['chest'], ['shoulders']],
  ['Deadlift', 'Back', 'Barbell', ['lower_back', 'glutes', 'hamstrings'], ['traps', 'forearms', 'quads', 'lats']],
  ['Pull-ups', 'Back', 'Bodyweight', ['lats'], ['biceps', 'upper_back', 'forearms']],
  ['Barbell Row', 'Back', 'Barbell', ['upper_back', 'lats'], ['biceps', 'rear_delts', 'lower_back']],
  ['Lat Pulldown', 'Back', 'Cable', ['lats'], ['biceps', 'upper_back']],
  ['Seated Cable Row', 'Back', 'Cable', ['upper_back', 'lats'], ['biceps', 'rear_delts']],
  ['T-Bar Row', 'Back', 'Barbell', ['upper_back', 'lats'], ['biceps', 'lower_back']],
  ['Straight Arm Pulldown', 'Back', 'Cable', ['lats'], ['triceps']],
  ['Overhead Press', 'Shoulders', 'Barbell', ['shoulders'], ['triceps', 'traps']],
  ['Lateral Raise', 'Shoulders', 'Dumbbell', ['shoulders'], ['traps']],
  ['Front Raise', 'Shoulders', 'Dumbbell', ['shoulders'], []],
  ['Face Pull', 'Shoulders', 'Cable', ['rear_delts'], ['upper_back', 'traps']],
  ['Reverse Pec Deck', 'Shoulders', 'Machine', ['rear_delts'], ['upper_back']],
  ['Arnold Press', 'Shoulders', 'Dumbbell', ['shoulders'], ['triceps']],
  ['Upright Row', 'Shoulders', 'Barbell', ['shoulders', 'traps'], ['biceps']],
  ['Barbell Curl', 'Arms', 'Barbell', ['biceps'], ['forearms']],
  ['Dumbbell Curl', 'Arms', 'Dumbbell', ['biceps'], ['forearms']],
  ['Hammer Curl', 'Arms', 'Dumbbell', ['biceps', 'forearms'], []],
  ['Tricep Pushdown', 'Arms', 'Cable', ['triceps'], []],
  ['Overhead Tricep Extension', 'Arms', 'Dumbbell', ['triceps'], []],
  ['Skullcrushers', 'Arms', 'Barbell', ['triceps'], []],
  ['Close Grip Bench Press', 'Arms', 'Barbell', ['triceps'], ['chest', 'shoulders']],
  ['Squat', 'Legs', 'Barbell', ['quads', 'glutes'], ['adductors', 'lower_back', 'hamstrings']],
  ['Leg Press', 'Legs', 'Machine', ['quads'], ['glutes', 'adductors']],
  ['Romanian Deadlift', 'Legs', 'Barbell', ['hamstrings', 'glutes'], ['lower_back', 'forearms']],
  ['Leg Extension', 'Legs', 'Machine', ['quads'], []],
  ['Leg Curl', 'Legs', 'Machine', ['hamstrings'], ['calves']],
  ['Calf Raise', 'Legs', 'Machine', ['calves'], []],
  ['Bulgarian Split Squat', 'Legs', 'Dumbbell', ['quads', 'glutes'], ['adductors', 'hamstrings']],
  ['Crunch', 'Core', 'Bodyweight', ['abs'], []],
  ['Plank', 'Core', 'Bodyweight', ['abs'], ['obliques', 'shoulders']],
  ['Hanging Leg Raise', 'Core', 'Bodyweight', ['abs'], ['obliques', 'forearms']],
  ['Cable Woodchopper', 'Core', 'Cable', ['obliques'], ['abs']],
  ['Ab Wheel Rollout', 'Core', 'Other', ['abs'], ['lats', 'obliques']],
];

export const STARTER_EXERCISES: ExerciseSaveFields[] = ROWS.map(
  ([name, muscle_group, equipment, primary_muscles, secondary_muscles]) => ({
    name,
    muscle_group,
    equipment,
    primary_muscles,
    secondary_muscles,
  })
);
