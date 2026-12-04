export const NODE_TYPES = [
  'requirement',
  'criterion',
  'constraint',
  'plan',
  'task',
  'test',
] as const;

export type NodeType = (typeof NODE_TYPES)[number];

export const ID_PREFIXES: Record<NodeType, string> = {
  requirement: 'R-',
  criterion: 'AC-',
  constraint: 'C-',
  plan: 'P-',
  task: 'T-',
  test: 'TS-',
};
