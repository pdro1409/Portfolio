import { execFileSync } from "node:child_process";

/**
 * Data do último commit, para lastmod e dateModified. Usar a hora do build
 * faria toda página parecer alterada a cada deploy, e o Google passa a
 * ignorar um lastmod que muda sem motivo.
 */
export function getLastModified(): string {
  try {
    const commitDate = execFileSync("git", ["log", "-1", "--format=%cI"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    if (commitDate) return commitDate;
  } catch {
    // Sem git no ambiente de build (ex.: deploy a partir de um tarball):
    // a data do build é o melhor substituto disponível.
  }
  return new Date().toISOString();
}
