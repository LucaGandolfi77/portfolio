/* AlcoTracker — drink catalogue, meal presets and categories */

import { grams } from './model.js';

export const DRINK_CATEGORIES = Object.freeze([
  { id: 'all', key: 'catAll' },
  { id: 'beer', key: 'catBeer' },
  { id: 'wine', key: 'catWine' },
  { id: 'cocktail', key: 'catCocktail' },
  { id: 'spirits', key: 'catSpirits' }
]);

export const DRINKS = Object.freeze([
  { id: 'beer-small', key: 'drinkBeerSmall', em: '🍺', cat: 'beer', vol: 330, abv: 4.7, img: 'assets/drinks/beer.webp' },
  { id: 'beer-medium', key: 'drinkBeerMedium', em: '🍺', cat: 'beer', vol: 660, abv: 4.7, img: 'assets/drinks/beer.webp' },
  { id: 'beer-craft', key: 'drinkBeerCraft', em: '🍺', cat: 'beer', vol: 500, abv: 6.0, img: 'assets/drinks/beer.webp' },
  { id: 'wine-red', key: 'drinkWineRed', em: '🍷', cat: 'wine', vol: 125, abv: 13, img: 'assets/drinks/wine.webp' },
  { id: 'wine-white', key: 'drinkWineWhite', em: '🍷', cat: 'wine', vol: 125, abv: 12, img: 'assets/drinks/wine.webp' },
  { id: 'sparkling', key: 'drinkSparkling', em: '🥂', cat: 'wine', vol: 125, abv: 11.5, img: 'assets/drinks/sparkling.webp' },
  { id: 'spritz', key: 'drinkSpritz', em: '🍹', cat: 'cocktail', vol: 220, abv: 11, img: 'assets/drinks/cocktail.webp' },
  { id: 'negroni', key: 'drinkNegroni', em: '🍸', cat: 'cocktail', vol: 90, abv: 26, img: 'assets/drinks/cocktail.webp' },
  { id: 'gin-tonic', key: 'drinkGinTonic', em: '🍸', cat: 'cocktail', vol: 200, abv: 15, img: 'assets/drinks/cocktail.webp' },
  { id: 'cocktail-strong', key: 'drinkCocktailStrong', em: '🍻', cat: 'cocktail', vol: 200, abv: 25, img: 'assets/drinks/cocktail.webp' },
  { id: 'whisky', key: 'drinkWhisky', em: '🥃', cat: 'spirits', vol: 40, abv: 40, img: 'assets/drinks/spirits.webp' },
  { id: 'vodka-shot', key: 'drinkVodkaShot', em: '🥃', cat: 'spirits', vol: 30, abv: 40, img: 'assets/drinks/shot.webp' },
  { id: 'grappa', key: 'drinkGrappa', em: '🍾', cat: 'spirits', vol: 30, abv: 40, img: 'assets/drinks/shot.webp' },
  { id: 'amaro', key: 'drinkAmaro', em: '🍹', cat: 'spirits', vol: 30, abv: 30, img: 'assets/drinks/liqueur.webp' },
  { id: 'liqueur', key: 'drinkLiqueur', em: '🍹', cat: 'spirits', vol: 30, abv: 25, img: 'assets/drinks/liqueur.webp' }
]);

export const FOODS = Object.freeze([
  { factor: 0.9, key: 'foodSnack', em: '🥨' },
  { factor: 0.8, key: 'foodLight', em: '🥗' },
  { factor: 0.7, key: 'foodFull', em: '🍝' },
  { factor: 0.6, key: 'foodAbundant', em: '🍖' }
]);

export function drinkKeyFor(cat) {
  return { beer: 'catBeer', wine: 'catWine', cocktail: 'catCocktail', spirits: 'catSpirits' }[cat] || 'catAll';
}

export function foodForFactor(factor) {
  const f = Number(factor);
  return FOODS.find((food) => Math.abs(food.factor - f) < 0.001) || FOODS[1];
}

export function drinkGrams(drink) {
  return grams(drink.vol, drink.abv);
}

/* Static favourites use "drink:<id>" or "food:<factor>"; custom drinks use "custom:<id>". */
export function resolveFavourite(key, customDrinks = []) {
  const parts = String(key || '').split(':');
  const kind = parts[0];
  const id = parts.slice(1).join(':');
  if (kind === 'drink') {
    const d = DRINKS.find((item) => item.id === id);
    return d ? { kind: 'drink', entry: d } : null;
  }
  if (kind === 'food') {
    const f = FOODS.find((item) => String(item.factor) === id);
    return f ? { kind: 'food', entry: f } : null;
  }
  if (kind === 'custom') {
    const d = customDrinks.find((item) => item.id === id);
    return d ? { kind: 'drink', entry: d } : null;
  }
  return null;
}
