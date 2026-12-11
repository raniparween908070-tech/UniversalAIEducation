const PRIMARY_HOST = "www.universalailearning.in";
const NON_WWW_HOST = "universalailearning.in";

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

const AI_MODEL = "@cf/meta/llama-3.1-8b-instruct-fp8-fast";
const MAX_AI_QUESTIONS = 2;
const MAX_STORY_WORDS = 2000;
const STORIES_INDEX_KEY = "stories:index";

function escapeHtml(str = "") {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function getCookies(request) {
  const cookieHeader = request.headers.get("Cookie") || "";
  const map = {};
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx > -1) {
      map[part.slice(0, idx).trim()] = part.slice(idx + 1).trim();
    }
  }
  return map;
}

async function getVisitorKey(request) {
  const cookies = getCookies(request);
  let uid = cookies.uai_uid;
  let isNew = false;

  if (!uid || !/^[a-zA-Z0-9_-]{8,40}$/.test(uid)) {
    uid = crypto.randomUUID().replaceAll("-", "");
    isNew = true;
  }

  const ip =
    request.headers.get("CF-Connecting-IP") ||
    request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() ||
    "0.0.0.0";

  const raw = `${uid}:${ip}`;
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
  const hash = Array.from(new Uint8Array(buf))
    .slice(0, 12)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  return {
    uid,
    isNew,
    kvKey: `ai_used:${hash}`
  };
}

function makeSlug(text = "") {
  return (
    String(text)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .slice(0, 60) || `story-${Date.now()}`
  );
}

function countWords(text = "") {
  const clean = String(text).trim();
  if (!clean) return 0;
  return clean.split(/\s+/).length;
}

function sanitizeImageUrl(urlStr = "") {
  const clean = String(urlStr || "").trim();
  if (!clean) return "";
  try {
    const parsed = new URL(clean);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return "";
  } catch {
    return "";
  }
}

function formatStoryParagraphs(rawText = "") {
  const paragraphs = String(rawText)
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (!paragraphs.length) {
    return `<p>${escapeHtml(String(rawText).trim()).replaceAll("\n", "<br>")}</p>`;
  }

  return paragraphs
    .map((p) => `<p>${escapeHtml(p).replaceAll("\n", "<br>")}</p>`)
    .join("\n");
}

async function getStoriesIndex(kv) {
  if (!kv) return [];
  const raw = await kv.get(STORIES_INDEX_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function saveStoriesIndex(kv, list) {
  await kv.put(STORIES_INDEX_KEY, JSON.stringify(list));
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
      <a href="/stories" style="margin-right:12px;color:#6ee7b7;text-decoration:none;">Stories</a>
      <a href="/assessment" style="margin-right:12px;color:#6ee7b7;text-decoration:none;">AI Assessment</a>
      ${links}
    </nav>
    <main>${htmlContent}</main>
  </div>
</body>
</html>`;
}

function renderAssessmentPage() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>AI Assessment – Universal AI Education</title>
  <style>
    body { font-family: system-ui, sans-serif; background: #090d16; color: #f1f5f9; margin: 0; padding: 20px; line-height: 1.6; }
    .wrap { max-width: 760px; margin: 0 auto; background: #111827; padding: 24px; border-radius: 12px; border: 1px solid #1f2937; }
    nav { margin-bottom: 18px; padding-bottom: 12px; border-bottom: 1px solid #1f2937; display: flex; flex-wrap: wrap; gap: 10px; font-size: 14px; }
    nav a { color: #93c5fd; text-decoration: none; }
    .badge { display: inline-block; background: #172554; color: #93c5fd; border: 1px solid #1d4ed8; padding: 6px 12px; border-radius: 999px; font-size: 13px; font-weight: 600; margin-bottom: 14px; }
    label { display: block; margin-top: 12px; margin-bottom: 6px; font-weight: 600; }
    textarea { width: 100%; box-sizing: border-box; min-height: 120px; padding: 12px; border-radius: 8px; border: 1px solid #374151; background: #1f2937; color: #fff; font-size: 15px; }
    button { margin-top: 14px; padding: 12px 20px; border: none; border-radius: 8px; background: #2563eb; color: #fff; font-size: 15px; font-weight: 600; cursor: pointer; }
    button:disabled { opacity: 0.5; cursor: not-allowed; }
    .ans { margin-top: 18px; background: #0f172a; border-left: 4px solid #10b981; padding: 16px; border-radius: 8px; white-space: pre-wrap; display: none; }
    .err { margin-top: 12px; color: #fca5a5; font-weight: 600; }
  </style>
</head>
<body>
  <div class="wrap">
    <nav>
      <a href="/">Home</a>
      <a href="/stories">Stories</a>
      <a href="/assessment" style="font-weight:700;text-decoration:underline;color:#6ee7b7;">AI Assessment</a>
      <a href="/about">About Us</a>
      <a href="/contact">Contact Us</a>
      <a href="/privacy-policy">Privacy Policy</a>
      <a href="/disclaimer">Disclaimer</a>
      <a href="/terms">Terms</a>
    </nav>

    <h2>Cloudflare AI Assessment</h2>
    <p style="color:#cbd5e1;margin-top:0;">Har visitor ko sirf <strong>1 se 2 questions</strong> ka answer mil sakta hai.</p>
    <div id="quotaBadge" class="badge">Checking remaining questions...</div>

    <label for="question">Apna Question Likhein</label>
    <textarea id="question" placeholder="Yahan apna study ya assessment question likhein..."></textarea>

    <button type="button" id="askBtn">Get Answer</button>
    <div id="errBox" class="err"></div>
    <div id="ansBox" class="ans"></div>
  </div>

  <script>
    const qEl = document.getElementById("question");
    const askBtn = document.getElementById("askBtn");
    const errBox = document.getElementById("errBox");
    const ansBox = document.getElementById("ansBox");
    const badge = document.getElementById("quotaBadge");

    function updateBadge(used, max) {
      const left = Math.max(0, max - used);
      badge.textContent = "Used: " + used + " / " + max + " questions | Remaining: " + left;
      if (left <= 0) {
        askBtn.disabled = true;
        qEl.disabled = true;
      }
    }

    async function loadQuota() {
      try {
        const res = await fetch("/api/assess");
        const data = await res.json();
        if (typeof data.used === "number" && typeof data.max === "number") {
          updateBadge(data.used, data.max);
        }
      } catch {}
    }

    askBtn.addEventListener("click", async () => {
      errBox.textContent = "";
      ansBox.style.display = "none";
      const question = qEl.value.trim();
      if (!question) {
        errBox.textContent = "Pehle apna question likhein.";
        return;
      }

      askBtn.disabled = true;
      askBtn.textContent = "Thinking...";

      try {
        const res = await fetch("/api/assess", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ question })
        });
        const data = await res.json();

        if (typeof data.used === "number" && typeof data.max === "number") {
          updateBadge(data.used, data.max);
        }

        if (!res.ok) {
          errBox.textContent = data.error || "Limit reached or error occurred.";
        } else {
          ansBox.style.display = "block";
          ansBox.textContent = data.answer || "No answer returned.";
          qEl.value = "";
        }
      } catch {
        errBox.textContent = "Network error. Please try again.";
      } finally {
        if (!qEl.disabled) {
          askBtn.disabled = false;
        }
        askBtn.textContent = "Get Answer";
      }
    });

    loadQuota();
  </script>
</body>
</html>`;
}

function renderStoriesListPage(stories = []) {
  const cards = stories.length
    ? stories
        .map((st) => {
          const safeImg = sanitizeImageUrl(st.imageUrl);
          const imgHtml = safeImg
            ? `<img src="${escapeHtml(safeImg)}" alt="${escapeHtml(st.title)}" style="width:100%;max-height:220px;object-fit:cover;border-radius:8px;margin-bottom:12px;" />`
            : "";
          const rawPreview = String(st.body || "").trim();
          const preview = escapeHtml(rawPreview.slice(0, 180)) + (rawPreview.length > 180 ? "..." : "");
          return `
            <article style="background:#0f172a;border:1px solid #334155;border-radius:10px;padding:16px;margin-bottom:16px;">
              ${imgHtml}
              <h3 style="margin:0 0 6px 0;color:#f8fafc;">${escapeHtml(st.title)}</h3>
              ${st.heading ? `<div style="color:#93c5fd;font-weight:600;margin-bottom:8px;">${escapeHtml(st.heading)}</div>` : ""}
              <p style="color:#cbd5e1;margin:0 0 12px 0;">${preview}</p>
              <a href="/story?slug=${encodeURIComponent(st.slug)}" style="display:inline-block;background:#2563eb;color:#fff;padding:8px 14px;border-radius:8px;text-decoration:none;font-weight:600;">Poori Story Padhein</a>
            </article>
          `;
        })
        .join("\n")
    : `<p style="color:#94a3b8;">Abhi koi story publish nahi hui hai. /admin se story add karein.</p>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Education Stories – Universal AI Learning</title>
  <style>
    body { font-family: system-ui, sans-serif; background: #090d16; color: #f1f5f9; margin: 0; padding: 20px; line-height: 1.6; }
    .wrap { max-width: 820px; margin: 0 auto; background: #111827; padding: 24px; border-radius: 12px; border: 1px solid #1f2937; }
    nav { margin-bottom: 18px; padding-bottom: 12px; border-bottom: 1px solid #1f2937; display: flex; flex-wrap: wrap; gap: 12px; font-size: 14px; }
    nav a { color: #93c5fd; text-decoration: none; }
  </style>
</head>
<body>
  <div class="wrap">
    <nav>
      <a href="/">Home</a>
      <a href="/stories" style="font-weight:700;text-decoration:underline;color:#6ee7b7;">Stories</a>
      <a href="/assessment">AI Assessment</a>
      <a href="/admin">Admin</a>
    </nav>
    <h2>Education Stories</h2>
    ${cards}
  </div>
</body>
</html>`;
}

function renderSingleStoryPage(story) {
  if (!story) {
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Story Not Found</title>
  <style>body{font-family:system-ui,sans-serif;background:#090d16;color:#f1f5f9;padding:24px;}a{color:#93c5fd;}</style>
</head>
<body>
  <h2>Story nahi mili</h2>
  <p><a href="/stories">Sab stories dekhein</a></p>
</body>
</html>`;
  }

  const safeImg = sanitizeImageUrl(story.imageUrl);
  const imgBlock = safeImg
    ? `<div style="margin:16px 0;"><img src="${escapeHtml(safeImg)}" alt="${escapeHtml(story.title)}" style="width:100%;max-height:420px;object-fit:cover;border-radius:10px;border:1px solid #334155;" /></div>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(story.title)}</title>
  <style>
    body { font-family: system-ui, sans-serif; background: #090d16; color: #f1f5f9; margin: 0; padding: 20px; line-height: 1.75; }
    .wrap { max-width: 820px; margin: 0 auto; background: #111827; padding: 24px; border-radius: 12px; border: 1px solid #1f2937; }
    nav { margin-bottom: 18px; padding-bottom: 12px; border-bottom: 1px solid #1f2937; display: flex; flex-wrap: wrap; gap: 12px; font-size: 14px; }
    nav a { color: #93c5fd; text-decoration: none; }
    .story-body p { margin-bottom: 14px; color: #e2e8f0; font-size: 16px; }
  </style>
</head>
<body>
  <div class="wrap">
    <nav>
      <a href="/">Home</a>
      <a href="/stories" style="color:#6ee7b7;">All Stories</a>
      <a href="/assessment">AI Assessment</a>
      <a href="/admin">Admin</a>
    </nav>
    <h1 style="margin:0 0 8px 0;font-size:28px;">${escapeHtml(story.title)}</h1>
    ${story.heading ? `<h2 style="margin:0 0 12px 0;font-size:19px;color:#93c5fd;font-weight:600;">${escapeHtml(story.heading)}</h2>` : ""}
    ${imgBlock}
    <div class="story-body">${formatStoryParagraphs(story.body)}</div>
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
    .wrap { max-width: 820px; margin: 0 auto; background: #111827; padding: 24px; border-radius: 12px; border: 1px solid #1f2937; }
    nav { margin-bottom: 16px; padding-bottom: 10px; border-bottom: 1px solid #1f2937; display: flex; gap: 12px; font-size: 14px; }
    nav a { color: #93c5fd; text-decoration: none; }
    label { display: block; margin-top: 14px; margin-bottom: 6px; font-weight: 600; }
    input, select, textarea { width: 100%; box-sizing: border-box; padding: 12px; border-radius: 8px; border: 1px solid #374151; background: #1f2937; color: #fff; font-size: 15px; }
    textarea { min-height: 180px; font-family: inherit; }
    textarea.code { min-height: 200px; font-family: monospace; }
    button { margin-top: 14px; margin-right: 8px; padding: 11px 18px; border: none; border-radius: 8px; background: #2563eb; color: #fff; font-size: 14px; font-weight: 600; cursor: pointer; }
    button.secondary { background: #334155; }
    button.danger { background: #dc2626; }
    #msg, #storyMsg { margin-top: 12px; font-weight: 600; }
    hr { border: 0; border-top: 1px solid #334155; margin: 28px 0; }
    .meta { font-size: 13px; color: #94a3b8; margin-top: 6px; }
    .story-item { background: #0f172a; border: 1px solid #334155; border-radius: 8px; padding: 12px; margin-top: 10px; display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
  </style>
</head>
<body>
  <div class="wrap">
    <nav>
      <a href="/">Home</a>
      <a href="/stories">Stories</a>
      <a href="/assessment">AI Assessment</a>
    </nav>

    <h2>Admin Panel – Policy Pages</h2>
    <label for="pass">Admin Password</label>
    <input type="password" id="pass" placeholder="Enter admin password" />

    <label for="page">Select Page</label>
    <select id="page">${options}</select>

    <label for="content">Content (HTML or Text)</label>
    <textarea id="content" class="code"></textarea>

    <button type="button" id="save">Save Page</button>
    <div id="msg"></div>

    <hr />

    <h2>Publish / Edit Education Story (Max 2,000 Words)</h2>
    <input type="hidden" id="storySlug" />

    <label for="storyTitle">Story Title</label>
    <input type="text" id="storyTitle" placeholder="Jaise: Solar System Ki Kahani" />

    <label for="storyHeading">Story Heading / Subheading</label>
    <input type="text" id="storyHeading" placeholder="Jaise: 8 Graho Ki Rochak Jankari" />

    <label for="storyImage">Image URL (https://...)</label>
    <input type="url" id="storyImage" placeholder="https://example.com/story-image.jpg" />

    <label for="storyBody">Story Content (Up to 2,000 words)</label>
    <textarea id="storyBody" placeholder="Yahan apni 2,000 words tak ki story likhein..."></textarea>
    <div id="wordCount" class="meta">Words: 0 / 2000</div>

    <button type="button" id="publishStory">Publish / Update Story</button>
    <button type="button" id="clearStory" class="secondary">Clear Form</button>
    <div id="storyMsg"></div>

    <h3 style="margin-top:24px;">Published Stories</h3>
    <div id="storiesList">Loading stories...</div>
  </div>

  <script>
    const passEl = document.getElementById("pass");
    const pageEl = document.getElementById("page");
    const contentEl = document.getElementById("content");
    const msgEl = document.getElementById("msg");

    const storySlugEl = document.getElementById("storySlug");
    const storyTitleEl = document.getElementById("storyTitle");
    const storyHeadingEl = document.getElementById("storyHeading");
    const storyImageEl = document.getElementById("storyImage");
    const storyBodyEl = document.getElementById("storyBody");
    const wordCountEl = document.getElementById("wordCount");
    const storyMsgEl = document.getElementById("storyMsg");
    const storiesListEl = document.getElementById("storiesList");

    function updateWordCount() {
      const txt = storyBodyEl.value.trim();
      const words = txt ? txt.split(/\\s+/).length : 0;
      wordCountEl.textContent = "Words: " + words + " / 2000";
      wordCountEl.style.color = words > 2000 ? "#f87171" : "#94a3b8";
    }

    storyBodyEl.addEventListener("input", updateWordCount);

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

    function resetStoryForm() {
      storySlugEl.value = "";
      storyTitleEl.value = "";
      storyHeadingEl.value = "";
      storyImageEl.value = "";
      storyBodyEl.value = "";
      updateWordCount();
    }

    document.getElementById("clearStory").addEventListener("click", () => {
      resetStoryForm();
      storyMsgEl.textContent = "";
    });

    async function loadStoriesAdmin() {
      try {
        const res = await fetch("/api/stories");
        const data = await res.json();
        const items = Array.isArray(data.stories) ? data.stories : [];
        if (!items.length) {
          storiesListEl.innerHTML = "<p class='meta'>Koi story save nahi hai.</p>";
          return;
        }
        storiesListEl.innerHTML = items
          .map((st) => {
            const sSlug = encodeURIComponent(st.slug);
            return \`
              <div class="story-item">
                <div>
                  <strong>\${st.title}</strong><br />
                  <span class="meta">/story?slug=\${st.slug}</span>
                </div>
                <div>
                  <button type="button" class="secondary" onclick="editStory('\${sSlug}')">Edit</button>
                  <button type="button" class="danger" onclick="deleteStory('\${sSlug}')">Delete</button>
                </div>
              </div>
            \`;
          })
          .join("");
      } catch {
        storiesListEl.innerHTML = "<p class='meta'>Stories load nahi ho payin.</p>";
      }
    }

    window.editStory = async function (encodedSlug) {
      storyMsgEl.textContent = "Loading story...";
      const res = await fetch("/api/stories?slug=" + encodedSlug);
      const data = await res.json();
      if (!res.ok || !data.story) {
        storyMsgEl.textContent = data.error || "Story nahi mili.";
        return;
      }
      storySlugEl.value = data.story.slug || "";
      storyTitleEl.value = data.story.title || "";
      storyHeadingEl.value = data.story.heading || "";
      storyImageEl.value = data.story.imageUrl || "";
      storyBodyEl.value = data.story.body || "";
      updateWordCount();
      storyMsgEl.textContent = "Editing: " + data.story.title;
      storyTitleEl.scrollIntoView({ behavior: "smooth" });
    };

    window.deleteStory = async function (encodedSlug) {
      if (!passEl.value) {
        storyMsgEl.textContent = "Pehle upar Admin Password dalein.";
        return;
      }
      const res = await fetch("/api/stories?slug=" + encodedSlug, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: passEl.value })
      });
      const data = await res.json();
      if (!res.ok) {
        storyMsgEl.textContent = data.error || "Delete nahi ho paya.";
        return;
      }
      if (storySlugEl.value === decodeURIComponent(encodedSlug)) {
        resetStoryForm();
      }
      storyMsgEl.textContent = "Story delete ho gayi.";
      loadStoriesAdmin();
    };

    document.getElementById("publishStory").addEventListener("click", async () => {
      storyMsgEl.textContent = "Saving story...";
      const res = await fetch("/api/stories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password: passEl.value,
          slug: storySlugEl.value,
          title: storyTitleEl.value,
          heading: storyHeadingEl.value,
          imageUrl: storyImageEl.value,
          body: storyBodyEl.value
        })
      });
      const data = await res.json();
      if (!res.ok) {
        storyMsgEl.textContent = data.error || "Publish karne me error aaya.";
        return;
      }
      storySlugEl.value = data.story.slug;
      storyMsgEl.innerHTML =
        "Published! <a href='/story?slug=" +
        encodeURIComponent(data.story.slug) +
        "' target='_blank' style='color:#6ee7b7;'>Story Dekhein</a>";
      loadStoriesAdmin();
    });

    loadPage();
    loadStoriesAdmin();
  </script>
</body>
</html>`;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // Primary domain enforcement: non-www (universalailearning.in) & http -> https://www.universalailearning.in
    if (url.hostname === NON_WWW_HOST || url.protocol === "http:") {
      const targetUrl = new URL(url.toString());
      targetUrl.protocol = "https:";
      targetUrl.hostname = PRIMARY_HOST;
      return Response.redirect(targetUrl.toString(), 301);
    }

    const pathname = url.pathname.replace(/\/+$/, "") || "/";
    const visitor = await getVisitorKey(request);

    const cookieHeaders = {};
    if (visitor.isNew) {
      cookieHeaders["Set-Cookie"] = `uai_uid=${visitor.uid}; Path=/; Max-Age=31536000; SameSite=Lax`;
    }

    if (pathname === "/admin" && request.method === "GET") {
      return new Response(renderAdminPage(), {
        headers: {
          "Content-Type": "text/html; charset=UTF-8",
          "Cache-Control": "no-store",
          ...cookieHeaders
        }
      });
    }

    if (pathname === "/assessment" && request.method === "GET") {
      return new Response(renderAssessmentPage(), {
        headers: {
          "Content-Type": "text/html; charset=UTF-8",
          ...cookieHeaders
        }
      });
    }

    if (pathname === "/stories" && request.method === "GET") {
      const list = await getStoriesIndex(env.PAGES_KV);
      return new Response(renderStoriesListPage(list), {
        headers: {
          "Content-Type": "text/html; charset=UTF-8",
          ...cookieHeaders
        }
      });
    }

    if (pathname === "/story" && request.method === "GET") {
      const slug = makeSlug(url.searchParams.get("slug") || "");
      const rawStory = env.PAGES_KV ? await env.PAGES_KV.get(`story:${slug}`) : null;
      let story = null;
      if (rawStory) {
        try {
          story = JSON.parse(rawStory);
        } catch {
          story = null;
        }
      }
      return new Response(renderSingleStoryPage(story), {
        status: story ? 200 : 404,
        headers: {
          "Content-Type": "text/html; charset=UTF-8",
          ...cookieHeaders
        }
      });
    }

    if (pathname === "/api/stories" && request.method === "GET") {
      const slugParam = url.searchParams.get("slug");
      if (slugParam) {
        const slug = makeSlug(slugParam);
        const rawStory = env.PAGES_KV ? await env.PAGES_KV.get(`story:${slug}`) : null;
        if (!rawStory) {
          return Response.json({ error: "Story not found" }, { status: 404, headers: cookieHeaders });
        }
        return Response.json({ story: JSON.parse(rawStory) }, { headers: cookieHeaders });
      }
      const list = await getStoriesIndex(env.PAGES_KV);
      return Response.json({ stories: list }, { headers: cookieHeaders });
    }

    if (pathname === "/api/stories" && request.method === "POST") {
      let body = {};
      try {
        body = await request.json();
      } catch {
        return Response.json({ error: "Invalid JSON" }, { status: 400, headers: cookieHeaders });
      }

      const { password, title, heading, imageUrl, body: storyText, slug: inputSlug } = body;
      if (!env.ADMIN_PASSWORD || password !== env.ADMIN_PASSWORD) {
        return Response.json({ error: "Wrong password" }, { status: 401, headers: cookieHeaders });
      }
      if (!env.PAGES_KV) {
        return Response.json({ error: "PAGES_KV binding missing" }, { status: 500, headers: cookieHeaders });
      }

      const cleanTitle = String(title || "").trim();
      const cleanHeading = String(heading || "").trim();
      const cleanBody = String(storyText || "").trim();
      const rawImg = String(imageUrl || "").trim();
      const safeImg = sanitizeImageUrl(rawImg);

      if (!cleanTitle) {
        return Response.json({ error: "Story title zaroori hai." }, { status: 400, headers: cookieHeaders });
      }
      if (!cleanBody) {
        return Response.json({ error: "Story content khali nahi ho sakta." }, { status: 400, headers: cookieHeaders });
      }
      if (rawImg && !safeImg) {
        return Response.json({ error: "Image URL valid http:// ya https:// link hona chahiye." }, { status: 400, headers: cookieHeaders });
      }

      const words = countWords(cleanBody);
      if (words > MAX_STORY_WORDS) {
        return Response.json(
          { error: `Story ${MAX_STORY_WORDS} words se zyada nahi ho sakti. Abhi ${words} words hain.` },
          { status: 400, headers: cookieHeaders }
        );
      }

      const slug = inputSlug ? makeSlug(inputSlug) : makeSlug(`${cleanTitle}-${Date.now().toString().slice(-4)}`);
      const existingRaw = await env.PAGES_KV.get(`story:${slug}`);
      let createdAt = new Date().toISOString();
      if (existingRaw) {
        try {
          const prev = JSON.parse(existingRaw);
          if (prev.createdAt) createdAt = prev.createdAt;
        } catch {}
      }

      const storyObj = {
        slug,
        title: cleanTitle,
        heading: cleanHeading,
        imageUrl: safeImg,
        body: cleanBody,
        wordCount: words,
        createdAt,
        updatedAt: new Date().toISOString()
      };

      await env.PAGES_KV.put(`story:${slug}`, JSON.stringify(storyObj));

      const currentIndex = await getStoriesIndex(env.PAGES_KV);
      const summaryItem = {
        slug: storyObj.slug,
        title: storyObj.title,
        heading: storyObj.heading,
        imageUrl: storyObj.imageUrl,
        body: storyObj.body.slice(0, 220),
        updatedAt: storyObj.updatedAt
      };
      const filtered = currentIndex.filter((item) => item.slug !== slug);
      filtered.unshift(summaryItem);
      await saveStoriesIndex(env.PAGES_KV, filtered.slice(0, 200));

      return Response.json({ ok: true, story: storyObj }, { headers: cookieHeaders });
    }

    if (pathname === "/api/stories" && request.method === "DELETE") {
      let body = {};
      try {
        body = await request.json();
      } catch {
        body = {};
      }
      const password = body.password || url.searchParams.get("password") || "";
      if (!env.ADMIN_PASSWORD || password !== env.ADMIN_PASSWORD) {
        return Response.json({ error: "Wrong password" }, { status: 401, headers: cookieHeaders });
      }
      if (!env.PAGES_KV) {
        return Response.json({ error: "PAGES_KV binding missing" }, { status: 500, headers: cookieHeaders });
      }

      const slug = makeSlug(url.searchParams.get("slug") || body.slug || "");
      if (!slug) {
        return Response.json({ error: "Slug required" }, { status: 400, headers: cookieHeaders });
      }

      await env.PAGES_KV.delete(`story:${slug}`);
      const currentIndex = await getStoriesIndex(env.PAGES_KV);
      await saveStoriesIndex(
        env.PAGES_KV,
        currentIndex.filter((item) => item.slug !== slug)
      );

      return Response.json({ ok: true }, { headers: cookieHeaders });
    }

    if (pathname === "/api/assess" && request.method === "GET") {
      const usedRaw = env.PAGES_KV ? await env.PAGES_KV.get(visitor.kvKey) : "0";
      const used = Math.min(MAX_AI_QUESTIONS, Number.parseInt(usedRaw || "0", 10) || 0);
      return Response.json(
        { used, max: MAX_AI_QUESTIONS, remaining: Math.max(0, MAX_AI_QUESTIONS - used) },
        { headers: cookieHeaders }
      );
    }

    if (pathname === "/api/assess" && request.method === "POST") {
      if (!env.PAGES_KV) {
        return Response.json({ error: "PAGES_KV binding missing" }, { status: 500, headers: cookieHeaders });
      }
      if (!env.AI || typeof env.AI.run !== "function") {
        return Response.json({ error: "Workers AI binding missing" }, { status: 500, headers: cookieHeaders });
      }

      const usedRaw = await env.PAGES_KV.get(visitor.kvKey);
      const used = Number.parseInt(usedRaw || "0", 10) || 0;

      if (used >= MAX_AI_QUESTIONS) {
        return Response.json(
          {
            error: `Aapki ${MAX_AI_QUESTIONS} free AI assessment questions ki limit poori ho chuki hai.`,
            used,
            max: MAX_AI_QUESTIONS,
            remaining: 0
          },
          { status: 429, headers: cookieHeaders }
        );
      }

      let body = {};
      try {
        body = await request.json();
      } catch {
        return Response.json({ error: "Invalid JSON" }, { status: 400, headers: cookieHeaders });
      }

      const question = String(body.question || "").trim();
      if (!question) {
        return Response.json({ error: "Question khali nahi ho sakta." }, { status: 400, headers: cookieHeaders });
      }
      if (question.length > 800) {
        return Response.json({ error: "Question 800 characters se kam rakhein." }, { status: 400, headers: cookieHeaders });
      }

      try {
        const aiResult = await env.AI.run(AI_MODEL, {
          messages: [
            {
              role: "system",
              content:
                "You are a concise, clear, and helpful educational assessment tutor on Universal AI Education. Give accurate, structured answers in simple language."
            },
            {
              role: "user",
              content: question
            }
          ],
          max_tokens: 260,
          temperature: 0.4
        });

        const answer =
          aiResult?.response ||
          aiResult?.result?.response ||
          "Answer generate nahi ho paya.";

        const nextUsed = used + 1;
        await env.PAGES_KV.put(visitor.kvKey, String(nextUsed), { expirationTtl: 60 * 60 * 24 * 30 });

        return Response.json(
          {
            answer,
            used: nextUsed,
            max: MAX_AI_QUESTIONS,
            remaining: Math.max(0, MAX_AI_QUESTIONS - nextUsed)
          },
          { headers: cookieHeaders }
        );
      } catch (err) {
        return Response.json(
          { error: "AI response me error aaya. Kripya thodi der baad try karein." },
          { status: 500, headers: cookieHeaders }
        );
      }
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
        if (htmlRes && htmlRes.status === 200 && contentType.includes("text/html")) {
          const text = await htmlRes.text();
          if (!text.includes("Edit this page anytime from /admin")) {
            return new Response(text, {
              status: 200,
              headers: { "Content-Type": "text/html; charset=UTF-8", ...cookieHeaders }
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
          headers: { "Content-Type": "text/html; charset=UTF-8", ...cookieHeaders }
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
