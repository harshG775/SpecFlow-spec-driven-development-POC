import type { Issue, IssueCode } from '../src/api';
import type { SourceFile } from '../src/parse';
import { buildVault, type Vault } from '../src/vault';

export function md(path: string, frontmatter: string[], body = ''): SourceFile {
  return { path, raw: ['---', ...frontmatter, '---', body].join('\n') };
}

export const requirement = (id: string, status = 'draft', body = '') =>
  md(`${id}.md`, [`id: ${id}`, 'type: requirement', `title: ${id}`, `status: ${status}`], body);

export const criterion = (id: string, req: string) =>
  md(`${id}.md`, [
    `id: ${id}`,
    'type: criterion',
    `title: ${id}`,
    'status: pending',
    `requirement: [${req}]`,
  ]);

export const task = (id: string, extra: string[] = [], body = '') =>
  md(`${id}.md`, [`id: ${id}`, 'type: task', `title: ${id}`, 'status: todo', ...extra], body);

export const test_ = (id: string, verifies: string[]) =>
  md(`${id}.md`, [
    `id: ${id}`,
    'type: test',
    `title: ${id}`,
    'status: ready',
    `verifies: [${verifies.join(', ')}]`,
    'command: pnpm test',
  ]);

export const plan = (id: string, covers: string[]) =>
  md(`${id}.md`, [
    `id: ${id}`,
    'type: plan',
    `title: ${id}`,
    'status: active',
    `covers: [${covers.join(', ')}]`,
  ]);

/** One requirement with a plan, criterion, test and task: no issues at all. */
export const completeSpec = (): SourceFile[] => [
  requirement('R-1', 'approved'),
  criterion('AC-1', 'R-1'),
  plan('P-1', ['R-1']),
  test_('TS-1', ['AC-1']),
  task('T-1', ['implements: [R-1]', 'criteria: [AC-1]']),
];

export function issuesWith(vault: Vault, code: IssueCode): Issue[] {
  return vault.graph.issues.filter((issue) => issue.code === code);
}

export const build = (files: SourceFile[]) => buildVault(files);
