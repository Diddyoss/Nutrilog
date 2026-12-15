export type Sex = 'male' | 'female';
export type Goal = 'cutting' | 'maintenance' | 'bulking';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'very' | 'athlete';
export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snacks';
export type FoodSource = 'scan' | 'ai_photo' | 'search' | 'manual';
export type Units = 'metric' | 'imperial';

// Trackable micronutrient field names — identical to the food_log / supplement_log columns,
// so values map 1:1 to the database with no remapping.
export type NutrientKey =
  | 'vitamin_a_mcg'
  | 'vitamin_c_mg'
  | 'vitamin_d_mcg'
  | 'vitamin_e_mg'
  | 'vitamin_k_mcg'
  | 'vitamin_b6_mg'
  | 'vitamin_b12_mcg'
  | 'folate_mcg'
  | 'calcium_mg'
  | 'iron_mg'
  | 'magnesium_mg'
  | 'potassium_mg'
  | 'zinc_mg'
  | 'sodium_mg'
  | 'saturated_fat_g'
  | 'unsaturated_fat_g'
  | 'trans_fat_g'
  | 'fiber_g'
  | 'omega_3_g'
  | 'omega_6_g'
  | 'monounsaturated_fat_g'
  | 'polyunsaturated_fat_g';

export type NutrientValues = Record<NutrientKey, number>;

export interface Profile {
  id: string;
  user_id: string;
  name: string | null;
  sex: Sex;
  age: number;
  height_cm: number;
  weight_kg: number;
  goal: Goal;
  activity_level: ActivityLevel;
  calorie_target: number;
  protein_target_g: number;
  carbs_target_g: number;
  fat_target_g: number;
  calorie_override: number | null;
  units: Units;
  wake_time: string;
  sleep_time: string;
}

export interface ProfileInput {
  sex: Sex;
  age: number;
  height_cm: number;
  weight_kg: number;
  goal: Goal;
  activity_level: ActivityLevel;
}

export interface Targets {
  calorie_target: number;
  protein_target_g: number;
  carbs_target_g: number;
  fat_target_g: number;
}

export type FoodEntry = {
  id: string;
  log_date: string;
  meal: Meal;
  food_name: string;
  serving_size: string | null;
  calories: number;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  source: FoodSource;
  logged_at: string;
} & Partial<Record<NutrientKey, number | null>>;

export type FoodSaveFields = {
  food_name: string;
  serving_size: string | null;
  meal: Meal;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  source: FoodSource;
} & NutrientValues;

/** per-gram nutrition basis, when known, used to recalculate on serving change */
export type PerGram = { calories: number; protein_g: number; carbs_g: number; fat_g: number } & Partial<
  Record<NutrientKey, number>
>;

export interface FoodDraft {
  food_name: string;
  serving_size: string;
  calories: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  source: FoodSource;
  confidence?: 'high' | 'medium' | 'low';
  note?: string;
  /** false when a scanned product had no nutriment data */
  has_macros?: boolean;
  perGram?: PerGram | null;
  /** micronutrient values at the current serving */
  micros?: Partial<NutrientValues>;
  /** id of the saved custom food this draft was loaded from (My Foods) */
  custom_food_id?: string;
}

/** A manually entered food saved to the user's personal library ("My Foods"). */
export type CustomFood = {
  id: string;
  food_name: string;
  serving_size: string | null;
  calories: number;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  use_count: number;
  last_used_at: string;
  created_at: string;
} & Partial<Record<NutrientKey, number | null>>;

export type CustomFoodSaveFields = {
  food_name: string;
  serving_size: string | null;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
} & NutrientValues;

export interface WeightEntry {
  id: string;
  log_date: string;
  weight_kg: number;
}

export type SupplementEntry = {
  id: string;
  log_date: string;
  supplement_name: string;
  dose: string | null;
  logged_at: string;
} & Partial<Record<NutrientKey, number | null>>;

export type SupplementSaveFields = {
  supplement_name: string;
  dose: string | null;
} & Partial<NutrientValues>;

export interface ActivityEntry {
  id: string;
  log_date: string;
  activity_name: string;
  calories_burned: number;
  logged_at: string;
}

export interface ActivitySaveFields {
  activity_name: string;
  calories_burned: number;
}

export interface SearchResult {
  name: string;
  brand: string | null;
  serving_size: string | null;
  kcal_per_100g: number | null;
  protein_per_100g: number | null;
  carbs_per_100g: number | null;
  fat_per_100g: number | null;
  kcal_serving: number | null;
  protein_serving: number | null;
  carbs_serving: number | null;
  fat_serving: number | null;
  micros_per_100g?: Partial<Record<NutrientKey, number>>;
  micros_serving?: Partial<Record<NutrientKey, number>>;
}

// ============ Workouts (migration 007) ============

/** Muscle regions drawn on the body map. Stored as plain text in exercise.primary/secondary_muscles. */
export type MuscleId =
  | 'chest'
  | 'shoulders'
  | 'rear_delts'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'abs'
  | 'obliques'
  | 'traps'
  | 'upper_back'
  | 'lats'
  | 'lower_back'
  | 'glutes'
  | 'quads'
  | 'hamstrings'
  | 'adductors'
  | 'calves';

export interface Exercise {
  id: string;
  name: string;
  muscle_group: string;
  equipment: string;
  primary_muscles: MuscleId[];
  secondary_muscles: MuscleId[];
}

export type ExerciseSaveFields = Omit<Exercise, 'id'>;

export interface TemplateExercise {
  exercise_id: string;
  sets: number;
  reps_min: number;
  reps_max: number;
  rest_seconds: number;
}

export interface WorkoutTemplate {
  id: string;
  name: string;
  notes: string | null;
  exercises: TemplateExercise[];
  updated_at: string;
}

export interface WorkoutSession {
  id: string;
  log_date: string;
  name: string;
  template_id: string | null;
  started_at: string;
  ended_at: string | null;
  notes: string | null;
  calories_burned: number | null;
}

export interface WorkoutSet {
  id: string;
  session_id: string;
  exercise_id: string;
  set_number: number;
  weight_kg: number;
  reps: number;
  rpe: number | null;
  completed: boolean;
  created_at: string;
}
