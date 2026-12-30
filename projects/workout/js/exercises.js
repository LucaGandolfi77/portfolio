/* Pulse — curated bodyweight exercise library (exercises-dataset, 180×180 GIF/JPG) */

import { EXERCISES, EXERCISE_DATASET } from './exercises-data.js';
import { CATEGORIES } from './config.js';

export { EXERCISES, EXERCISE_DATASET };

export const EXERCISE_MAP = new Map(EXERCISES.map((exercise) => [exercise.id, exercise]));

export function exerciseById(id) {
  return EXERCISE_MAP.get(id) || null;
}

export function categoryOf(exercise) {
  return CATEGORIES.includes(exercise?.category) && exercise.category !== 'all' ? exercise.category : 'chest';
}

function normalize(value) {
  return String(value == null ? '' : value).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function filterExercises({ category = 'all', query = '' } = {}) {
  const q = normalize(query).trim();
  return EXERCISES.filter((exercise) => {
    if (category !== 'all' && exercise.category !== category) return false;
    if (!q) return true;
    const haystack = normalize([
      exercise.name, exercise.datasetName, exercise.category, exercise.bodyPart,
      exercise.target, exercise.equipment, exercise.muscleGroup,
      (exercise.secondaryMuscles || []).join(' ')
    ].join(' '));
    return haystack.includes(q);
  });
}

export function stepsFor(exercise, lang) {
  if (!exercise || !exercise.steps) return [];
  return exercise.steps[lang] || exercise.steps.en || [];
}

export function instructionsFor(exercise, lang) {
  if (!exercise || !exercise.instructions) return '';
  return exercise.instructions[lang] || exercise.instructions.en || '';
}
