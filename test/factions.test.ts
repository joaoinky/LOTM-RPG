import { it, expect } from 'vitest';
import cards from '../src/worker/factions.json';

it('mantém fontes do Livro 1, preços e recorte inicial das facções', () => {
  expect(new Set(cards.map(c=>c.name)).size).toBe(cards.length);
  expect(cards.filter(c=>c.type==='Igreja')).toHaveLength(7);
  const start=cards.filter(c=>c.period==='Início');
  expect(start).toHaveLength(7);
  expect(start.every(c=>c.region==='Tingen')).toBe(true);
  expect(start.some(c=>c.alias==='Tarot Club')).toBe(false);
  for(const card of cards){
    expect(card.url).toMatch(/^https:\/\/www\.webnovel\.com\/book\/11022733006234505\/\d+$/);
    expect(card.chapter).toBeGreaterThan(0);
    expect(card.evidence).toBeTruthy();
    expect(card.offer).not.toBe(card.cost);
    expect(card.cost.length).toBeGreaterThan(10);
    expect(card.pressure.length).toBeLessThanOrEqual(140);
  }
});
