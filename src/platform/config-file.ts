// src/platform/config-file.ts
import type { Fs } from "./fs";

export interface ImportPlan {
  configPath: string;
  importLine: string;
}

export const MARKER = "added by ttm";

export function hasImport(source: string, importLine: string): boolean {
  return source.includes(importLine);
}

/**
 * Edit a config the user owns: only if it already exists, and only after a
 * backup. `edit` returns the new contents, or the same string for "nothing to
 * do" — in which case neither the file nor the backup is written.
 */
export async function editConfig(
  fs: Fs,
  configPath: string,
  edit: (source: string) => string,
): Promise<{ added: boolean; backup?: string }> {
  if (!(await fs.exists(configPath))) {
    throw new Error(
      `config not found: ${configPath} — create it first, then run ttm again`,
    );
  }

  const source = await fs.readFile(configPath);
  const updated = edit(source);
  if (updated === source) return { added: false };

  const backup = `${configPath}.ttm-backup`;
  await fs.copyFile(configPath, backup);
  await fs.writeFile(configPath, updated);

  return { added: true, backup };
}

/**
 * The ttm owns its own theme file and never rewrites the user's config. The
 * single exception is this: adding one import line, once, with a backup — and
 * only when the user's config already exists. We do not invent config files.
 *
 * The line goes at the END, so this is only for formats where position does not
 * change meaning (kitty.conf). In TOML it would land in the last open table.
 */
export async function addImport(
  fs: Fs,
  plan: ImportPlan,
): Promise<{ added: boolean; backup?: string }> {
  return editConfig(fs, plan.configPath, (source) => {
    if (hasImport(source, plan.importLine)) return source;
    const separator = source.endsWith("\n") ? "" : "\n";
    return `${source}${separator}\n# ${MARKER}\n${plan.importLine}\n`;
  });
}
