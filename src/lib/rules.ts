export type SourceRule = {
  multiplier: number;
  addition: number;
  updateStock: boolean;
  updatePrice: boolean;
  addNew: boolean;
};

const KEY = 'xml_source_rules';

export function loadRules(): Record<string, SourceRule> {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return {};
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export function saveRule(sourceId: string, rule: SourceRule) {
  const all = loadRules();
  all[sourceId] = rule;
  localStorage.setItem(KEY, JSON.stringify(all));
}

export function getRule(sourceId: string): SourceRule {
  const all = loadRules();
  return (
    all[sourceId] || {
      multiplier: 2,
      addition: 90,
      updateStock: true,
      updatePrice: true,
      addNew: false,
    }
  );
}
