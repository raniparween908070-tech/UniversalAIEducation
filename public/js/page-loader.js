const DEFAULT_PAGES = {
  about: {
    title: "About Us",
    body: "Universal AI Learning ek free educational platform hai jahan World GK, Science, Hindi, Math aur English ke aasan notes aur Q&A bina kisi login ke padhe ja sakte hain."
  },
  contact: {
    title: "Contact Us",
    body: "Kisi sujhav, sawal ya feedback ke liye humse sampark karein. Hamari team jald se jald madad karne ki koshish karegi."
  },
  "privacy-policy": {
    title: "Privacy Policy",
    body: "Hum aapki privacy ka samman karte hain. Basic analytics aur site performance ke alawa koi anavashyak vyaktigat data ikattha nahi kiya jaata."
  },
  disclaimer: {
    title: "Disclaimer",
    body: "Is website par diya gaya shaikshanik content keval seekhne aur abhyas ke uddeshya se hai. Kisi bhi pariksha ya niyam ke liye adhikarik source se pushti avashyak karein."
  },
  terms: {
    title: "Terms & Conditions",
    body: "Is website ka upyog keval vaidh shaikshanik uddeshya ke liye karein. Content ki nakal ya anadhikrit punar-prakashan par prachalit niyam lagu honge."
  }
};

function getPageStore() {
  try {
    return JSON.parse(localStorage.getItem("ual_site_pages_v1") || "{}");
  } catch {
    return {};
  }
}

function savePageData(slug, title, body) {
  const store = getPageStore();
  store[slug] = { title, body, updatedAt: new Date().toISOString() };
  localStorage.setItem("ual_site_pages_v1", JSON.stringify(store));
}

function loadPageData(slug) {
  const store = getPageStore();
  return store[slug] || DEFAULT_PAGES[slug] || { title: slug, body: "" };
}

function renderPolicyPage(slug) {
  const data = loadPageData(slug);
  const titleEl = document.getElementById("pageTitle");
  const bodyEl = document.getElementById("pageBody");
  if (titleEl) {
    titleEl.textContent = data.title;
    document.title = `${data.title} | Universal AI Learning`;
  }
  if (bodyEl) {
    bodyEl.innerHTML = data.body
      .split("\n\n")
      .map(para => `<p>${para.replace(/\n/g, "<br>")}</p>`)
      .join("");
  }
}
