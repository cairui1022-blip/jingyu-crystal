// Filesystem-backed media storage for standalone Node deployments.
export async function localMedia(request: Request) {
  if (!process.env.MEDIA_DIR && !["localhost", "127.0.0.1", "[::1]"].includes(new URL(request.url).hostname)) return undefined;
  const { mkdir, readFile, writeFile } = await import("node:fs/promises");
  const { resolve } = await import("node:path");
  const directory = resolve(process.env.MEDIA_DIR || ".wrangler/local-media");
  const safeKey = (key: string) => /^content\/[a-f0-9-]+\.(png|jpe?g|webp|gif|avif)$/i.test(key);
  return {
    async put(key: string, value: ArrayBuffer, options: { httpMetadata: { contentType: string } }) {
      if (!safeKey(key)) throw new Error("Invalid media key");
      await mkdir(resolve(directory, "content"), { recursive: true });
      await writeFile(resolve(directory, key), new Uint8Array(value));
      await writeFile(resolve(directory, `${key}.json`), JSON.stringify(options.httpMetadata));
    },
    async get(key: string) {
      if (!safeKey(key)) return null;
      try {
        const bytes = await readFile(resolve(directory, key));
        const metadata = JSON.parse(await readFile(resolve(directory, `${key}.json`), "utf8"));
        return { body: new Response(bytes).body!, httpMetadata: metadata };
      } catch { return null; }
    },
  };
}
