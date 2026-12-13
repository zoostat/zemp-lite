// Projects given to the computer as zips without being opened: **Export project** of a row of
// the projects screen, **Export all projects** there and in Settings (release 0.4, step 15),
// and the projects ticked on a shared computer (step 17). Each is its own zip, one after
// another, as `zeff` would pack it (`project/export.ts`).
import { exportProject } from "../project/export";
import type { ProjectInfo, Projects } from "../project/projects";
import { saveToComputer } from "./save";

/** Give one project to the computer as a zip: the zip's name, or none where it is gone. */
export async function exportedZip(projects: Projects, info: ProjectInfo): Promise<string | null> {
  const project = await projects.peek(info.folder);
  if (project === null) return null;
  const made = await exportProject(project, Date.now());
  saveToComputer(made.name, made.bytes, "application/zip");
  project.noteExported();
  return made.name;
}

/**
 * Give several projects to the computer, each as a zip of its own, one after another, saying
 * which is being packed; the zips' names, by project, in the order given.
 */
export async function exportedZips(
  projects: Projects,
  infos: readonly ProjectInfo[],
  say: (words: string) => void,
): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  for (const info of infos) {
    say(`Exporting ${info.name}…`);
    const name = await exportedZip(projects, info);
    if (name !== null) names.set(info.folder, name);
  }
  return names;
}

/** What is said once several were exported. */
export function exportedWords(names: readonly string[]): string {
  return names.length === 1
    ? `1 project exported: ${names[0]}`
    : `${names.length} projects exported: ${names.join(", ")}`;
}
