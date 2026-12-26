import { readFileSync } from "node:fs"

const report = JSON.parse(readFileSync(0, "utf8"))

if (report.kind !== "duplication" || report.exit_code !== 0) {
  throw new Error(report.message ?? "Fallow did not produce a successful duplication report")
}

const nearClones = report.near_clone_groups
if (!Array.isArray(nearClones)) {
  throw new Error("Fallow duplication report is missing near_clone_groups")
}

for (const group of nearClones) {
  const locations = group.instances.map(({ file, start_line }) => `${file}:${start_line}`)
  console.error(`Fallow near clone ${group.fingerprint}: ${locations.join(", ")}`)
  process.exitCode = 1
}
