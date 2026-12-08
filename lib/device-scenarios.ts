import type { LocalScenario } from './planner-insights';

export const deviceSortOrder = ['recent', 'name', 'benefit'] as const;
export type DeviceSort = typeof deviceSortOrder[number];

export function bestBillBenefit(s: LocalScenario) {
  return Math.max(0, ...s.result.options.map(o => o.annual.billBenefit));
}

/** Filter without storing or changing the user's search terms or saves. */
export function findDeviceScenarios(scenarios: readonly LocalScenario[], search: string, sort: DeviceSort) {
  const normalize = (value: string) => value.normalize('NFKC').toLocaleLowerCase('en-IN');
  const words = normalize(search).trim().split(/\s+/).filter(Boolean);
  return scenarios.filter(s => {
    const searchable = normalize([s.title, s.input.location, ...s.result.options.map(o => o.system.sizeKw + ' kW')].join(' '));
    return words.every(word => searchable.includes(word));
  }).sort((a, b) => {
    if (sort === 'name') return a.title.localeCompare(b.title, 'en-IN') || b.updatedAt.localeCompare(a.updatedAt);
    if (sort === 'benefit') return bestBillBenefit(b) - bestBillBenefit(a) || b.updatedAt.localeCompare(a.updatedAt);
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

export function reportFilename(title: string): string {
  const name = title.normalize('NFKC').trim().toLocaleLowerCase('en-IN')
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, '-').replace(/^-|-$/g, '');
  const shortened = Array.from(name).slice(0, 72).join('');
  return 'suryasight-' + (shortened || 'comparison') + '.csv';
}
