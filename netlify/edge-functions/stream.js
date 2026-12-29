export default async (request) => {
  const url = new URL(request.url);
  const target = url.searchParams.get("url");
  if (!target) return new Response("URL ausente", { status: 400 });

  try {
    const res = await fetch(target, { redirect: "follow" });
    const headers = new Headers(res.headers);
    headers.set("Access-Control-Allow-Origin", "*");
    headers.delete("Content-Security-Policy");

    const contentType = headers.get("content-type") || "";
    if (target.includes(".m3u8") || contentType.includes("mpegurl")) {
      const text = await res.text();
      const baseUrl = new URL(res.url);

      const rewritten = text.split("\n").map(line => {
        const trimmed = line.trim();
        if (!trimmed) return line;

        // Reescreve atributos URI="..." dentro de tags como #EXT-X-MEDIA (áudio separado)
        if (trimmed.startsWith("#")) {
          return line.replace(/URI="([^"]+)"/g, (match, uri) => {
            const absUri = new URL(uri, baseUrl).href;
            return `URI="/api/stream?url=${encodeURIComponent(absUri)}"`;
          });
        }

        // Reescreve linhas normais de segmentos (.ts / .aac) ou sub-playlists (.m3u8)
        const absUrl = new URL(trimmed, baseUrl).href;
        return `/api/stream?url=${encodeURIComponent(absUrl)}`;
      }).join("\n");

      return new Response(rewritten, { status: 200, headers });
    }

    return new Response(res.body, { status: res.status, headers });
  } catch (e) {
    return new Response("Erro ao carregar stream: " + e.message, { status: 502 });
  }
};

export const config = { path: "/api/stream" };
