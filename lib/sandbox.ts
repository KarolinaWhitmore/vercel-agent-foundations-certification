import { Sandbox } from "@vercel/sandbox";

const ADMIN_SANDBOX_NAME =
  process.env.ADMIN_SANDBOX_NAME || "ship-it-shop-admin";
export const ADMIN_MEMORY_PATH = "admin-memory.md";
const SANDBOX_TIMEOUT_MS = 5 * 60 * 1000;
const COMMAND_TIMEOUT_MS = 30 * 1000;
const MAX_OUTPUT_CHARS = 16_000;

function truncateOutput(text: string): string {
  if (text.length <= MAX_OUTPUT_CHARS) return text;
  return `${text.slice(0, MAX_OUTPUT_CHARS)}\n...[truncated ${text.length - MAX_OUTPUT_CHARS} chars]`;
}

/**
 * Returns the persistent admin Vercel Sandbox instance.
 * Never passes store secrets or gateway keys into the sandbox environment.
 */
export async function getAdminSandbox(): Promise<Sandbox> {
  return Sandbox.getOrCreate({
    name: ADMIN_SANDBOX_NAME,
    persistent: true,
    snapshotExpiration: 0,
    timeout: SANDBOX_TIMEOUT_MS,
  });
}

/**
 * Reads persistent admin memory from the sandbox at the start of a request.
 * Returns an empty string if no memory file exists yet.
 */
export async function readAdminMemory(): Promise<string> {
  try {
    const sandbox = await getAdminSandbox();
    const buf = await sandbox.readFileToBuffer({ path: ADMIN_MEMORY_PATH });
    if (!buf) return "";
    return buf.toString("utf8").trim();
  } catch (err) {
    console.error("[sandbox] Failed to read admin memory:", err);
    return "";
  }
}

export async function appendAdminMemory(params: {
  note: string;
  category?: "preference" | "correction" | "business_context";
}): Promise<{
  memoryPath: string;
  totalLines: number;
}> {
  const sandbox = await getAdminSandbox();
  const existingBuf = await sandbox.readFileToBuffer({
    path: ADMIN_MEMORY_PATH,
  });
  const existing = existingBuf ? existingBuf.toString("utf8") : "";
  const timestamp = new Date().toISOString().slice(0, 10);
  const tag = params.category ? `[${params.category}] ` : "";
  const line = `- (${timestamp}) ${tag}${params.note.trim()}`;

  const header = existing.trim()
    ? existing.trimEnd()
    : "# Ship It Shop Admin Memory";
  const nextContent = `${header}\n${line}\n`;

  await sandbox.writeFiles([
    {
      path: ADMIN_MEMORY_PATH,
      content: Buffer.from(nextContent, "utf8"),
    },
  ]);

  const totalLines = nextContent
    .split("\n")
    .filter((l) => l.trim().startsWith("- ")).length;

  return {
    memoryPath: ADMIN_MEMORY_PATH,
    totalLines,
  };
}

export async function runAdminSandboxBash(params: {
  command: string;
  files?: { path: string; content: string }[];
}): Promise<{
  ok: boolean;
  command: string;
  exitCode: number | null;
  stdout: string;
  stderr: string;
  durationMs?: number;
}> {
  const sandbox = await getAdminSandbox();

  if (params.files && params.files.length > 0) {
    const dirs = new Set<string>();
    for (const file of params.files) {
      const idx = file.path.lastIndexOf("/");
      if (idx > 0) {
        dirs.add(file.path.slice(0, idx));
      }
    }
    for (const dir of dirs) {
      await sandbox.fs.mkdir(dir, { recursive: true });
    }
    await sandbox.writeFiles(
      params.files.map((file) => ({
        path: file.path,
        content: Buffer.from(file.content, "utf8"),
      })),
    );
  }

  const result = await sandbox.runCommand({
    cmd: "bash",
    args: ["-lc", params.command],
    timeoutMs: COMMAND_TIMEOUT_MS,
  });

  const [stdout, stderr] = await Promise.all([
    result.stdout(),
    result.stderr(),
  ]);

  return {
    ok: result.exitCode === 0,
    command: params.command,
    exitCode: result.exitCode,
    stdout: truncateOutput(stdout),
    stderr: truncateOutput(stderr),
    durationMs: result.durationMs,
  };
}
