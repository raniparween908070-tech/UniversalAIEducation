const PAGES = {
  about: { title: "About Us", path: "/about" },
  contact: { title: "Contact Us", path: "/contact" },
  privacy: { title: "Privacy Policy", path: "/privacy-policy" },
  disclaimer: { title: "Disclaimer", path: "/disclaimer" },
  terms: { title: "Terms and Conditions", path: "/terms" }
};

const DEFAULT_CONTENT = {
  about: "<h2>About Us</h2><p>Edit this page anytime from /admin.</p>",
  contact: "<h2>Contact Us</h2><p>Edit this page anytime from /admin.</p>",
  privacy: "<h2>Privacy Policy</h2><p>Edit this page anytime from /admin.</p>",
  disclaimer: "<h2>Disclaimer</h2><p>Edit this page anytime from /admin.</p>",
  terms: "<h2>Terms and Conditions</h2><p>Edit this page anytime from /admin.</p>"
};

function escapeHtml(str = "") {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function renderPublicPage(slug, pageMeta, htmlContent) {
  const links = Object.entries(PAGES)
    .map(([key, item]) => {
      const activeStyle = key === slug ? "font-weight:700;text-decoration:underline;" : "";
      return `<a href="${item.path}" style="margin-right:12px;color:#93c5fd;text-decoration:none;${activeStyle}">${escapeHtml(item.title)}</a>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(pageMeta.title)}</title>
  <style>
    body { font-family: system-ui, sans-serif; background: #0f172a; color: #e2e8f0; margin: 0; padding: 20px; line-height: 1.6; }
    .box { max-width: 820px; margin: 0 auto; background: #1e293b; padding: 24px; border-radius: 12px; }
    nav { margin-bottom: 18px; padding-bottom: 12px; border-bottom: 1px solid #334155; display: flex; flex-wrap: wrap; gap: 8px; }
  </style>
</head>
<body>
  <div class="box">
    <nav>
      <a href="/" style="margin-right:12px;color:#cbd5e1;text-decoration:none;">Home</a>
      ${links}
    </nav>
    <main>${htmlContent}</main>
  </div>
</body>
</html>`;
}

function renderAdminPage() {
  const options = Object.entries(PAGES)
    .map(([key, item]) => `<option value="${key}">${escapeHtml(item.title)} (${item.path})</option>`)
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Admin Panel</title>
  <style>
    body { font-family: system-ui, sans-serif; background: #090d16; color: #f1f5f9; margin: 0; padding: 20px; }
    .wrap { max-width: 760px; margin: 0 auto; background: #111827; padding: 24px; border-radius: 12px; }
    label { display: block; margin-top: 14px; margin-bottom: 6px; font-weight: 600; }
    input, select, textarea { width: 100%; box-sizing: border-box; padding: 12px; border-radius: 8px; border: 1px solid #374151; background: #1f2937; color: #fff; font-size: 15px; }
    textarea { min-height: 240px; font-family: monospace; }
    button { margin-top: 16px; padding: 12px 20px; border: none; border-radius: 8px; background: #2563eb; color: #fff; font-size: 15px; font-weight: 600; cursor: pointer; }
    #msg { margin-top: 12px; font-weight: 600; }
  </style>
</head>
<body>
  <div class="wrap">
    <h2>Admin Panel</h2>
    <label for="pass">Admin Password</label>
    <input type="password" id="pass" placeholder="Enter admin password" />

    <label for="page">Select Page</label>
    <select id="page">${options}</select>

    <label for="content">Content (HTML or Text)</label>
    <textarea id="content"></textarea>

    <button type="button" id="save">Save</button>
    <div id="msg"></div>
  </div>

  <script>
    const passEl = document.getElementById("pass");
    const pageEl = document.getElementById("page");
    const contentEl = document.getElementById("content");
    const msgEl = document.getElementById("msg");

    async function loadPage() {
      const res = await fetch("/api/page?slug=" + encodeURIComponent(pageEl.value));
      const data = await res.json();
      contentEl.value = data.content || "";
      msgEl.textContent = "";
    }

    document.getElementById("save").addEventListener("click", async () => {
      const res = await fetch("/api/page", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: pageEl.value,
          password: passEl.value,
          content: contentEl.value
        })
      });
      const data = await res.json();
      msgEl.textContent = res.ok ? "Saved!" : (data.error || "Error");
    });

    pageEl.addEventListener("change", loadPage);
    loadPage();
  </script>
</body>
</html>`;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const pathname = url.pathname.replace(/\/+$/, "") || "/";

    if (pathname === "/admin" && request.method === "GET") {
      return new Response(renderAdminPage(), {
        headers: {
          "Content-Type": "text/html; charset=UTF-8",
          "Cache-Control": "no-store"
        }
      });
    }

    if (pathname === "/api/page" && request.method === "GET") {
      const slug = url.searchParams.get("slug");
      if (!PAGES[slug]) {
        return Response.json({ error: "Invalid slug" }, { status: 400 });
      }
      const saved = env.PAGES_KV ? await env.PAGES_KV.get(`page:${slug}`) : null;
      return Response.json({ slug, content: saved ?? DEFAULT_CONTENT[slug] });
    }

    if (pathname === "/api/page" && request.method === "POST") {
      let body = {};
      try {
        body = await request.json();
      } catch {
        return Response.json({ error: "Invalid JSON" }, { status: 400 });
      }

      const { slug, password, content } = body;
      if (!env.ADMIN_PASSWORD || password !== env.ADMIN_PASSWORD) {
        return Response.json({ error: "Wrong password" }, { status: 401 });
      }
      if (!PAGES[slug]) {
        return Response.json({ error: "Invalid slug" }, { status: 400 });
      }
      if (!env.PAGES_KV) {
        return Response.json({ error: "PAGES_KV binding missing" }, { status: 500 });
      }
      await env.PAGES_KV.put(`page:${slug}`, String(content ?? ""));
      return Response.json({ ok: true });
    }

    // Agar static HTML file (.html) ya asset (.js, .css, .png, etc.) maangi gayi hai
    if (env.ASSETS && typeof env.ASSETS.fetch === "function" && request.method === "GET") {
      if (pathname.includes(".")) {
        const directRes = await env.ASSETS.fetch(request);
        if (directRes && directRes.status === 200) {
          return directRes;
        }
      }

      // Agar /about, /contact, /privacy-policy, /disclaimer, /terms hai toh pehle .html asset check karein
      const slugMatch = Object.entries(PAGES).find(([, meta]) => meta.path === pathname);
      if (slugMatch) {
        const htmlRes = await env.ASSETS.fetch(
          new Request(new URL(`${pathname}.html`, url.origin).toString(), request)
        );
        const contentType = htmlRes.headers.get("content-type") || "";
        // SPA fallback se aaye index.html ko alag pehchanne ke liye check
        if (htmlRes && htmlRes.status === 200 && contentType.includes("text/html")) {
          const text = await htmlRes.text();
          if (!text.includes("Edit this page anytime from /admin")) {
            return new Response(text, {
              status: 200,
              headers: { "Content-Type": "text/html; charset=UTF-8" }
            });
          }
        }
      }
    }

    // Pages route (/about, /contact, etc.) ke liye KV / default content
    for (const [slug, meta] of Object.entries(PAGES)) {
      if (pathname === meta.path && request.method === "GET") {
        const saved = env.PAGES_KV ? await env.PAGES_KV.get(`page:${slug}`) : null;
        return new Response(renderPublicPage(slug, meta, saved ?? DEFAULT_CONTENT[slug]), {
          headers: { "Content-Type": "text/html; charset=UTF-8" }
        });
      }
    }

    // Root ya baaki routes ke liye static asset / index.html
    if (env.ASSETS && typeof env.ASSETS.fetch === "function") {
      const assetRes = await env.ASSETS.fetch(request);
      if (assetRes && assetRes.status !== 404) {
        return assetRes;
      }
      const indexRes = await env.ASSETS.fetch(
        new Request(new URL("/index.html", url.origin).toString(), request)
      );
      if (indexRes && indexRes.status !== 404) {
        return indexRes;
      }
    }

    return new Response("Not found", { status: 404 });
  }
};
