// Puts the site live on the server (README → «Сервер»):
//   npm run deploy               — the files as they are on this computer (committed or not) go to
//                                  the server, which installs, builds and switches to them;
//   npm run deploy -- --setup    — the first time (and after changing deploy/*): set the server up
//                                  first, then deploy. Also gets the HTTPS certificate once the
//                                  domain points at the server.
//   npm run deploy:preview       — the same files to the preview copy instead (README → «Превью»:
//                                  preview.ideluxe.pro, its own service and database; the live
//                                  site isn't touched); `-- --setup` the first time.
// Needs ssh and tar (both come with Windows 10+) and an SSH key the server accepts.
// Server: DEPLOY_HOST (default root@2.26.162.66: by IP, so a deploy never depends on what DNS
// answers, and the server's key is checked against the one saved at the first connection).
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const host = process.env.DEPLOY_HOST || "root@2.26.162.66";
const setup = process.argv.includes("--setup");
const preview = process.argv.includes("--preview");
const REMOTE_ARCHIVE = preview ? "/tmp/ideluxe-preview.tgz" : "/tmp/ideluxe-release.tgz";
const REMOTE_SCRIPTS = preview ? "/tmp/ideluxe-preview-deploy" : "/tmp/ideluxe-deploy";
/** Not needed on the server: tools with their own packages, editor settings, source artwork and design kits. */
const SKIP = ["tools/", ".kiro/", ".vscode/", "assets/", "media-source/", "data/", "IDX ORBIT KIT/", "IDX CARDS/"];

const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { stdio: "inherit", ...opts });
const ssh = (command) => run("ssh", ["-o", "BatchMode=yes", "-o", "ConnectTimeout=20", host, command]);

// What goes: everything git knows or would add (tracked and new files, minus .gitignore: no
// secrets, database, node_modules or builds), only what still exists on disk
const files = execFileSync("git", ["-c", "core.quotepath=off", "ls-files", "-z", "--cached", "--others", "--exclude-standard"], {
  encoding: "utf8",
})
  .split("\0")
  .filter((f) => f && !SKIP.some((p) => f.startsWith(p)) && existsSync(f));

const tmp = mkdtempSync(join(tmpdir(), "ideluxe-"));
try {
  const list = join(tmp, "files.txt");
  const archive = join(tmp, "release.tgz");
  writeFileSync(list, files.join("\n") + "\n");
  run("tar", ["-czf", archive, "-T", list]);
  console.log(`${files.length} files, ${(statSync(archive).size / 1024 / 1024).toFixed(1)} MB → ${host}${preview ? " (preview)" : ""}`);

  run("scp", ["-q", "-o", "BatchMode=yes", archive, `${host}:${REMOTE_ARCHIVE}`]);
  // The scripts come from the same archive, so the server always runs the version being deployed
  ssh(`rm -rf ${REMOTE_SCRIPTS} && mkdir -p ${REMOTE_SCRIPTS} && tar -xzf ${REMOTE_ARCHIVE} -C ${REMOTE_SCRIPTS} deploy`);

  if (preview) {
    if (setup) ssh(`bash ${REMOTE_SCRIPTS}/deploy/preview/setup.sh`);
    ssh(`bash ${REMOTE_SCRIPTS}/deploy/preview/release.sh ${REMOTE_ARCHIVE}; code=$?; rm -rf ${REMOTE_SCRIPTS}; exit $code`);
  } else {
    if (setup) {
      // The admins' emails go into the server's settings when they're created (only then)
      const adminEmails = existsSync(".env.local")
        ? (readFileSync(".env.local", "utf8").match(/^ADMIN_EMAILS=(.*)$/m)?.[1] ?? "").trim().replace(/[^\w@.,+-]/g, "")
        : "";
      ssh(`ADMIN_EMAILS='${adminEmails}' bash ${REMOTE_SCRIPTS}/deploy/setup-server.sh`);
    }
    ssh(`bash ${REMOTE_SCRIPTS}/deploy/release.sh ${REMOTE_ARCHIVE}; code=$?; rm -rf ${REMOTE_SCRIPTS}; exit $code`);
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
