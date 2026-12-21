"use strict";

// Asset IDs are internal references. Public titles describe the engineering work.
const PROJECT_ORDER = PROJECTS_DATA.map(project => project.id);
const $ = id => document.getElementById(id);
const escapeHtml = value => String(value).replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character]));
const projectDialog = $("projectDialog");
let activeProject = null;
let activeImages = [];
let galleryIndex = 0;
let originalPageUrl = location.pathname + location.hash;

function renderProjects(category = "all") {
  const projects = PROJECT_ORDER.map(id => PROJECTS_DATA.find(project => project.id === id)).filter(project => project && (category === "all" || project.category === category));
  $("projectsGrid").innerHTML = projects.map(project => {
    const presentation = project.presentation;
    return `<article class="project-card">
      <button class="project-media ${presentation.document ? "document" : ""}" data-project="${project.id}" aria-label="Open ${escapeHtml(presentation.title)}">
        <span class="media-type">${escapeHtml(presentation.type)}</span>
        <img src="${escapeHtml(presentation.preview || presentation.image)}" alt="${escapeHtml(presentation.title)}" loading="lazy" decoding="async" width="1200" height="800">
      </button>
      <div class="project-info">
        <p class="project-category">${escapeHtml(project.categoryLabel.en)}</p>
        <h3><button data-project="${project.id}">${escapeHtml(presentation.title)}</button></h3>
        <p class="project-summary">${escapeHtml(presentation.summary)}</p>
        <div class="project-tags">${presentation.tags.map(tag => `<span>${escapeHtml(tag)}</span>`).join("")}</div>
        <button class="project-link" data-project="${project.id}" aria-label="View details for ${escapeHtml(presentation.title)}">View project <span aria-hidden="true">↗</span></button>
      </div>
    </article>`;
  }).join("");
  $("projectCount").textContent = `${projects.length} project${projects.length === 1 ? "" : "s"}`;
  document.querySelectorAll("[data-filter]").forEach(button => {
    const selected = button.dataset.filter === category;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
}

function openProject(id) {
  const project = PROJECTS_DATA.find(item => item.id === id);
  if (!project) return;
  activeProject = project;
  const presentation = project.presentation;
  // The card and opening gallery image always refer to the same asset.
  const matchingImage = project.images.find(image => image.src === presentation.image);
  const firstImage = matchingImage || { src: presentation.image, title: { en: presentation.title }, type: "hardware" };
  activeImages = [firstImage, ...project.images.filter(image => image.src !== firstImage.src)];
  galleryIndex = 0;
  $("modalTitle").textContent = presentation.title;
  $("modalCategory").textContent = project.categoryLabel.en.toUpperCase();
  $("modalSummary").textContent = presentation.summary;
  $("modalMeta").innerHTML = [project.eda.replace(/ 10\.99/g, ""), `${project.layers}-layer PCB`, `${activeImages.length} images`].map(item => `<span>${escapeHtml(item)}</span>`).join("");
  $("modalOverview").textContent = project.overview.en.replace(/(?:multi-angle )?optical delayering/gi, "photographic trace analysis").replace(/100% /g, "");
  for (const [element, field] of [["modalChallenges", "challenges"], ["modalSolutions", "solutions"], ["modalDeliverables", "deliverables"]]) {
    $(element).innerHTML = project[field].map(item => `<li>${escapeHtml(item.en.replace(/100% /g, ""))}</li>`).join("");
  }
  $("modalComponents").innerHTML = project.components.map(component => `<tr><td>${escapeHtml(component.name)}</td><td>${escapeHtml(component.role)}</td><td>${escapeHtml(component.mfr)}</td></tr>`).join("");
  document.querySelector(".component-details").open = false;
  document.querySelector(".component-details").hidden = project.components.length === 0;
  $("galleryThumbs").innerHTML = activeImages.map((image, index) => `<button class="gallery-thumb" data-image="${index}" aria-label="Show image ${index + 1}: ${escapeHtml(image.title.en)}" aria-pressed="false"><img src="${image.src}" alt="" loading="lazy" decoding="async"></button>`).join("");
  $("galleryThumbs").scrollLeft = 0;
  showImage(0);
  history.replaceState(null, "", "?project=" + encodeURIComponent(id));
  projectDialog.showModal();
  projectDialog.scrollTop = 0;
  document.body.classList.add("dialog-open");
}

function showImage(index) {
  galleryIndex = (index + activeImages.length) % activeImages.length;
  const image = activeImages[galleryIndex];
  const element = $("galleryImage");
  element.style.opacity = "0";
  $("imageStatus").textContent = "Loading image…";
  element.onload = () => { element.style.opacity = "1"; $("imageStatus").textContent = ""; };
  element.onerror = () => { $("imageStatus").textContent = "Image unavailable. Try opening the original."; };
  element.alt = image.title.en;
  element.src = image.src;
  if (element.complete && element.naturalWidth) element.onload();
  $("galleryImageWrap").classList.toggle("document", ["schematic", "drawing", "diagram", "bom"].includes(image.type));
  $("galleryCaption").textContent = image.title.en;
  $("galleryCounter").textContent = `${galleryIndex + 1} / ${activeImages.length}`;
  $("originalImage").href = image.src;
  document.querySelectorAll("[data-image]").forEach(button => button.setAttribute("aria-pressed", String(Number(button.dataset.image) === galleryIndex)));
  const singleImage = activeImages.length < 2;
  $("previousImage").disabled = singleImage;
  $("nextImage").disabled = singleImage;
}

function closeMenu() {
  $("mobileNav").hidden = true;
  $("menuToggle").setAttribute("aria-expanded", "false");
  $("menuToggle").setAttribute("aria-label", "Open navigation");
}

document.addEventListener("click", event => {
  const projectButton = event.target.closest("[data-project]");
  if (projectButton) openProject(projectButton.dataset.project);
  const filterButton = event.target.closest("[data-filter]");
  if (filterButton) renderProjects(filterButton.dataset.filter);
  const imageButton = event.target.closest("[data-image]");
  if (imageButton) showImage(Number(imageButton.dataset.image));
});
$("closeProject").addEventListener("click", () => projectDialog.close());
projectDialog.addEventListener("close", () => { document.body.classList.remove("dialog-open"); history.replaceState(null, "", originalPageUrl); });
projectDialog.addEventListener("click", event => {
  if (event.target !== projectDialog) return;
  const bounds = projectDialog.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) projectDialog.close();
});
$("previousImage").addEventListener("click", () => showImage(galleryIndex - 1));
$("nextImage").addEventListener("click", () => showImage(galleryIndex + 1));
document.addEventListener("keydown", event => {
  if (projectDialog.open && !event.altKey && !event.ctrlKey && !event.metaKey && ["ArrowRight", "ArrowLeft"].includes(event.key)) {
    event.preventDefault();
    showImage(galleryIndex + (event.key === "ArrowRight" ? 1 : -1));
  }
  if (event.key === "Escape" && !$("mobileNav").hidden) { closeMenu(); $("menuToggle").focus(); }
});

$("menuToggle").addEventListener("click", () => {
  const expanded = $("menuToggle").getAttribute("aria-expanded") !== "true";
  $("mobileNav").hidden = !expanded;
  $("menuToggle").setAttribute("aria-expanded", String(expanded));
  $("menuToggle").setAttribute("aria-label", expanded ? "Close navigation" : "Open navigation");
});
$("mobileNav").addEventListener("click", event => { if (event.target.closest("a")) closeMenu(); });
window.matchMedia("(min-width: 851px)").addEventListener("change", event => { if (event.matches) closeMenu(); });
$("printPortfolio").addEventListener("click", () => window.print());
window.addEventListener("beforeprint", () => document.body.classList.toggle("printing-project", projectDialog.open));
window.addEventListener("afterprint", () => document.body.classList.remove("printing-project"));

const config = typeof PORTFOLIO_CONFIG === "undefined" ? {} : PORTFOLIO_CONFIG;
document.querySelectorAll("[data-brand]").forEach(element => { element.textContent = config.name || "Hardware & PCB"; });
if (/^(https:\/\/|mailto:)/i.test(config.contactUrl || "")) {
  $("directContact").href = config.contactUrl;
  $("directContact").textContent = `${config.contactLabel || "Get in touch"} ↗`;
  $("directContact").hidden = false;
  $("contactPending").hidden = true;
  if (config.contactUrl.startsWith("https:")) { $("directContact").target = "_blank"; $("directContact").rel = "noopener noreferrer"; }
}
$("totalProjects").textContent = String(PROJECT_ORDER.length).padStart(2, "0");
$("allCount").textContent = PROJECT_ORDER.length;
const featuredProject = PROJECTS_DATA[0];
if (featuredProject) {
  const featured = featuredProject.presentation;
  document.querySelectorAll('.hero-figure [data-project]').forEach(button => { button.dataset.project = featuredProject.id; button.setAttribute('aria-label', `Explore ${featured.title}`); });
  const image = document.querySelector('.hero-image-button img');
  image.src = featured.preview || featured.image; image.alt = featured.title;
  document.querySelector('.hero-figure figcaption strong').textContent = featured.title;
  document.querySelector('.hero-figure figcaption .eyebrow').textContent = featuredProject.categoryLabel.en;
  const layers = PROJECTS_DATA.map(project => project.layers);
  document.querySelector('.project-facts > div:nth-child(2) strong').textContent = Math.min(...layers) === Math.max(...layers) ? String(layers[0]) : `${Math.min(...layers)}–${Math.max(...layers)}`;
}
$("year").textContent = new Date().getFullYear();
renderProjects();

const BRIEFS = {
  reverse: 'Service: PCB reverse engineering\nGoal / required files:\nBoard purpose and condition:\nPhysical board or photos:\nBoard dimensions and layer count (if known):\nAvailable photos, files and measurements:\nMay components be removed?\nTarget timeline:',
  design: 'Service: New PCB design & MCU firmware\nProduct functions:\nPower input / expected loads:\nInputs, outputs and interfaces:\nBoard dimensions / enclosure:\nFirmware functions and preferred MCU:\nPrototype quantity / lab testing needs:\nAcceptance criteria / target timeline:'
};
$("enquiryBrief").value = BRIEFS.reverse;
document.querySelectorAll('[data-brief]').forEach(button => button.addEventListener('click', () => {
  document.querySelectorAll('[data-brief]').forEach(item => { item.classList.toggle('active', item === button); item.setAttribute('aria-pressed', String(item === button)); });
  $("enquiryBrief").value = BRIEFS[button.dataset.brief]; $("copyStatus").textContent = '';
}));
$("copyBrief").addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($("enquiryBrief").value); $("copyStatus").textContent = 'Copied. Paste and complete it on Fiverr.'; }
  catch { $("enquiryBrief").focus(); $("enquiryBrief").select(); $("copyStatus").textContent = 'Select and copy the outline manually.'; }
});
const requestedProject = new URLSearchParams(location.search).get('project');
if (requestedProject) openProject(requestedProject);
