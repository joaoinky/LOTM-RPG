import { expect, it } from 'vitest';
import records from '../src/worker/artifacts.json';
import deferred from '../docs/artefatos-pendentes.json';

it('mantém o inventário conciliado por identidade e distingue exemplo de exemplar', () => {
  const cards = records.filter((a) => a.status !== 'example');
  expect(cards).toHaveLength(96);
  expect(new Set(records.map((a) => a.id)).size).toBe(records.length);
  const names = [...cards.map((a) => a.indexName), ...deferred.map((a) => a.name)];
  expect(names).toHaveLength(141);
  expect(new Set(names).size).toBe(names.length);
  expect(records.filter((a) => a.status === 'example').map((a) => a.code)).toEqual(['2-125']);
  expect([0, 1, 2, 3, null].map((g) => cards.filter((a) => a.grade === g).length)).toEqual([19, 22, 38, 10, 7]);
  expect(cards.find((a) => a.code === '3-0217')?.aliases).toContain('3-0271');
  expect(cards.find((a) => a.code === '2-111')).toMatchObject({ name: 'Arrodes', formerGrade: 2, grade: 1 });
  expect(cards.find((a) => a.code === '2-081')?.name).not.toBe('Arrodes');
});

it('rastreia fontes, variantes e lacunas sem completar automaticamente os campos públicos', () => {
  for (const a of records) {
    expect(a.id).toMatch(/^lotm-[a-z0-9-]+$/);
    expect(a.name.length).toBeLessThanOrEqual(80);
    expect(a.table.trim()).toBeTruthy();
    if (a.code) expect(a.code).toMatch(/^[0-3]-\d{2,4}$/);
    expect(a.aliases.every((v) => v.trim() && v !== a.code && v !== a.name)).toBe(true);
    expect(new Set(a.aliases).size).toBe(a.aliases.length);
    expect(a.chapters.length).toBeGreaterThan(0);
    expect(a.chapters.every((c) => Number.isInteger(c) && c > 0 && c <= 1432)).toBe(true);
    if (a.status !== 'example') expect(a.index).toMatch(/^https:\/\/lordofmysteries\.wiki\.gg\/wiki\//);
    if (a.primary) {
      expect(a.primary.url).toContain('11022733006234505/');
      expect(a.chapters).toContain(a.primary.chapter);
    } else expect(a.status).toBe('index');
    for (const v of [a.effect, a.description, a.cost, a.containment])
      expect(v === null || (!!v.trim() && v.length <= 600)).toBe(true);
  }
  expect(records.find((a) => a.code === '0-01')?.effect).toBeNull();
  expect(records.find((a) => a.code === '1-63')?.cost).toBeNull();
});
