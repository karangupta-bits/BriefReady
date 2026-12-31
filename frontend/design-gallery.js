const DESIGN_API = "/api/designs";

const gallery = {
    style: document.getElementById("designSearchStyle"),
    query: document.getElementById("designSearchQuery"),
    search: document.getElementById("searchDesignWebsites"),
    mode: document.getElementById("designSelectionMode"),
    hint: document.getElementById("designSelectionHint"),
    status: document.getElementById("designGalleryStatus"),
    results: document.getElementById("designGalleryResults"),
    selected: document.getElementById("selectedDesignList"),
    message: document.getElementById("designReferenceMessage"),
    loadMore: document.getElementById("loadMoreDesigns"),
    modal: document.getElementById("designPreviewModal"),
    previewTitle: document.getElementById("designPreviewTitle"),
    previewDomain: document.getElementById("designPreviewDomain"),
    previewLoading: document.getElementById("designPreviewLoading"),
    previewImage: document.getElementById("designPreviewImage"),
    previewError: document.getElementById("designPreviewError"),
    previewLink: document.getElementById("designPreviewLink"),
    closePreview: document.getElementById("closeDesignPreview")
};

let designResults = [];
let selectedDesigns = [];

const designSections = [
    "Whole website",
    "Navigation / Header",
    "Hero section",
    "Product grid / Layout",
    "Product details",
    "Shopping cart",
    "Colours and typography",
    "Footer"
];

function galleryElement(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
}

function updateGalleryStatus(message) {
    gallery.status.textContent = message;
}

function updateSelectionHint() {
    gallery.hint.textContent =
        gallery.mode.value === "single"
            ? "Select one website as the overall design reference."
            : "Select multiple websites and assign each one a design section.";
}

function renderSelectedDesigns() {
    gallery.selected.replaceChildren();

    const countElement = document.getElementById("selectedDesignCount");
    if (countElement) {
        countElement.textContent =
            `${selectedDesigns.length} selected`;
    }

    if (!selectedDesigns.length) {
        gallery.selected.append(
            galleryElement("p", "", "No website references selected.")
        );
        return;
    }

    selectedDesigns.forEach((design, index) => {
        const item = galleryElement("div", "selected-design-item");
        const details = galleryElement("div", "selected-design-details");

        details.append(
            galleryElement("strong", "", design.title),
            galleryElement("p", "", design.domain),
            galleryElement("p", "", "Section: " + design.section)
        );

        const remove = galleryElement("button", "secondary-button", "Remove");
        remove.type = "button";
        remove.addEventListener("click", () => {
            selectedDesigns.splice(index, 1);
            renderSelectedDesigns();
            renderDesignResults();
        });

        item.append(details, remove);
        gallery.selected.append(item);
    });
}

let activeScreenshotCaptures = 0;
const screenshotQueue = [];
const MAX_SCREENSHOT_CAPTURES = 2;

function queueCardScreenshot(design, imageArea) {
    if (design.screenshot_url) {
        displayCardScreenshot(design, imageArea);
        return;
    }

    if (design._screenshotQueued || design._screenshotLoading) {
        return;
    }

    design._screenshotQueued = true;

    imageArea.replaceChildren(
        galleryElement("p", "screenshot-loading", "Loading website screenshot...")
    );

    screenshotQueue.push({ design, imageArea });
    processScreenshotQueue();
}

function displayCardScreenshot(design, imageArea) {
    imageArea.replaceChildren();

    const image = document.createElement("img");
    image.src = design.screenshot_url;
    image.alt = "Website screenshot: " + design.title;
    image.loading = "eager";

    image.onerror = () => {
        showCardScreenshotError(design, imageArea);
    };

    imageArea.append(image);
}

function showCardScreenshotError(design, imageArea) {
    imageArea.replaceChildren();

    const message = galleryElement(
        "p",
        "screenshot-error",
        "Screenshot unavailable for this website."
    );

    const retry = galleryElement(
        "button",
        "secondary-button",
        "Retry screenshot"
    );

    retry.type = "button";
    retry.addEventListener("click", () => {
        design.screenshot_url = null;
        design._screenshotQueued = false;
        design._screenshotFailed = false;
        queueCardScreenshot(design, imageArea);
    });

    imageArea.append(message, retry);
}

function processScreenshotQueue() {
    while (
        activeScreenshotCaptures < MAX_SCREENSHOT_CAPTURES &&
        screenshotQueue.length > 0
    ) {
        const task = screenshotQueue.shift();
        activeScreenshotCaptures++;

        captureCardScreenshot(task.design, task.imageArea)
            .finally(() => {
                activeScreenshotCaptures--;
                processScreenshotQueue();
            });
    }
}

async function captureCardScreenshot(design, imageArea) {
    design._screenshotLoading = true;

    try {
        const response = await fetch(`${DESIGN_API}/screenshot`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url: design.url })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.detail || "Screenshot capture failed.");
        }

        if (!data.screenshot_url) {
            throw new Error("No screenshot URL was returned.");
        }

        design.screenshot_url = data.screenshot_url;
        displayCardScreenshot(design, imageArea);

    } catch (error) {
        console.warn("Screenshot unavailable:", design.url, error);
        design._screenshotFailed = true;
        showCardScreenshotError(design, imageArea);

    } finally {
        design._screenshotLoading = false;
        design._screenshotQueued = false;
    }
}


// Individual image discovery and selection.
let imageSourceDesign = null;
let imageSearchPage = 1;
let imageSearchQuery = "";
let imageSearchResults = [];
let imageSearchLoading = false;

const imageBrowser = document.createElement("div");
imageBrowser.className = "design-preview-modal hidden";
imageBrowser.id = "individualDesignBrowser";

const imageDialog = galleryElement("div", "design-preview-dialog");
imageDialog.style.width = "min(1100px, 95vw)";
imageDialog.style.maxHeight = "90vh";
imageDialog.style.overflowY = "auto";

const imageHeading = galleryElement("h3", "", "Explore individual design elements");
const imageSourceLabel = galleryElement("p", "", "");
const imageSearchRow = galleryElement("div", "gallery-search-row");

const imageQueryInput = document.createElement("input");
imageQueryInput.type = "text";
imageQueryInput.placeholder = "Search for a header, product grid, cart, footer...";

const imageSearchButton = galleryElement("button", "primary-button", "Search images");
imageSearchButton.type = "button";

const imageStatus = galleryElement("p", "gallery-status", "");
const imageGrid = galleryElement("div", "design-gallery-results");

const imageLoadMore = galleryElement("button", "secondary-button", "Load more images");
imageLoadMore.type = "button";
imageLoadMore.classList.add("hidden");

const imageClose = galleryElement("button", "secondary-button", "Close");
imageClose.type = "button";

imageSearchRow.append(imageQueryInput, imageSearchButton);
imageDialog.append(
    imageHeading,
    imageSourceLabel,
    imageSearchRow,
    imageStatus,
    imageGrid,
    imageLoadMore,
    imageClose
);
imageBrowser.append(imageDialog);
document.body.append(imageBrowser);

function updateImageBrowserStatus(message) {
    imageStatus.textContent = message;
}

function renderIndividualImages() {
    imageGrid.replaceChildren();

    if (!imageSearchResults.length) {
        imageGrid.append(
            galleryElement("p", "", "No individual design images found yet.")
        );
        return;
    }

    imageSearchResults.forEach(image => {
        const card = galleryElement("article", "design-result-card");
        const imageArea = galleryElement("div", "design-result-image");
        const picture = document.createElement("img");

        picture.src = image.thumbnail_url || image.image_url;
        picture.alt = image.title || "Website design reference";
        picture.loading = "lazy";
        picture.style.width = "100%";
        picture.style.height = "100%";
        picture.style.objectFit = "contain";

        imageArea.append(picture);
        card.append(imageArea);

        const content = galleryElement("div", "design-result-content");
        content.append(
            galleryElement("h4", "", image.title || "Design reference"),
            galleryElement("p", "", image.source || imageSourceDesign.domain)
        );

        const existing = selectedDesigns.find(
            item => item.type === "image" && item.image_url === image.image_url
        );

        const sectionLabel = galleryElement(
            "label",
            "design-section-label",
            "Use this image for:"
        );

        const sectionSelect = document.createElement("select");

        designSections.filter(section => section !== "Whole website")
            .forEach(section => {
                const option = document.createElement("option");
                option.value = section;
                option.textContent = section;
                sectionSelect.append(option);
            });

        sectionSelect.value = existing?.section || "Product grid / Layout";

        const choose = galleryElement(
            "button",
            "primary-button",
            existing ? "Selected" : "Add this image"
        );
        choose.type = "button";
        choose.disabled = Boolean(existing);

        choose.addEventListener("click", () => {
            selectedDesigns.push({
                type: "image",
                title: image.title || "Individual design reference",
                image_url: image.image_url,
                url: image.source_url || imageSourceDesign.url,
                source_url: image.source_url || "",
                domain: image.source_domain || imageSourceDesign.domain,
                section: sectionSelect.value
            });

            renderSelectedDesigns();
            renderIndividualImages();
            renderDesignResults();
        });

        if (existing) {
            sectionSelect.value = existing.section;
            sectionSelect.addEventListener("change", () => {
                existing.section = sectionSelect.value;
                renderSelectedDesigns();
            });
        }

        content.append(sectionLabel, sectionSelect, choose);
        card.append(content);
        imageGrid.append(card);
    });
}

async function loadIndividualImages(reset = false) {
    if (!imageSourceDesign || imageSearchLoading) return;

    if (reset) {
        imageSearchPage = 1;
        imageSearchResults = [];
        imageGrid.replaceChildren();
    }

    imageSearchLoading = true;
    imageSearchButton.disabled = true;
    imageLoadMore.disabled = true;

    updateImageBrowserStatus(
        reset ? "Searching this website for design images..." : "Loading more images..."
    );

    try {
        const response = await fetch(`${DESIGN_API}/images`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                query: imageSearchQuery,
                source_url: imageSourceDesign.url,
                page: imageSearchPage,
                limit: 12
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.detail || "Image search failed.");
        }

        const results = data.results || [];
        const knownUrls = new Set(imageSearchResults.map(item => item.image_url));

        const newResults = results.filter(
            item => item.image_url && !knownUrls.has(item.image_url)
        );

        imageSearchResults.push(...newResults);
        renderIndividualImages();

        updateImageBrowserStatus(
            newResults.length
                ? `${imageSearchResults.length} images loaded from ${imageSourceDesign.domain}.`
                : imageSearchResults.length
                    ? "No additional unique images were returned. Try another search."
                    : "No images found. Try different keywords."
        );

        imageLoadMore.classList.toggle("hidden", results.length < 12);
        imageSearchPage += 1;

    } catch (error) {
        updateImageBrowserStatus("Image search error: " + error.message);
        imageLoadMore.classList.add("hidden");
    } finally {
        imageSearchLoading = false;
        imageSearchButton.disabled = false;
        imageLoadMore.disabled = false;
    }
}

function openIndividualDesignBrowser(design) {
    imageSourceDesign = design;
    imageSearchQuery = `${design.title} website design`;
    imageQueryInput.value = imageSearchQuery;

    imageSourceLabel.textContent =
        `Searching within ${design.domain}. Results depend on the image search provider.`;

    imageBrowser.classList.remove("hidden");
    loadIndividualImages(true);
}

imageSearchButton.addEventListener("click", () => {
    imageSearchQuery = imageQueryInput.value.trim();

    if (!imageSearchQuery) {
        updateImageBrowserStatus("Enter what kind of design you want to find.");
        return;
    }

    loadIndividualImages(true);
});

imageQueryInput.addEventListener("keydown", event => {
    if (event.key === "Enter") imageSearchButton.click();
});

imageLoadMore.addEventListener("click", () => loadIndividualImages(false));

imageClose.addEventListener("click", () => {
    imageBrowser.classList.add("hidden");
});

imageBrowser.addEventListener("click", event => {
    if (event.target === imageBrowser) {
        imageBrowser.classList.add("hidden");
    }
});

function renderDesignResults() {
    gallery.results.replaceChildren();

    if (!designResults.length) {
        gallery.results.append(
            galleryElement("p", "", "No website results to display.")
        );
        return;
    }

    designResults.forEach(design => {
        const card = galleryElement("article", "design-result-card");
        const imageArea = galleryElement("div", "design-result-image");

        card.append(imageArea);

        const content = galleryElement("div", "design-result-content");

        content.append(
            galleryElement("h4", "", design.title),
            galleryElement("p", "", design.domain),
            galleryElement(
                "p",
                "design-result-description",
                design.description || "No description available."
            )
        );

        const actions = galleryElement("div", "design-result-actions");

        const preview = galleryElement("button", "secondary-button", "Preview");
        preview.type = "button";
        preview.addEventListener("click", () => previewDesign(design));

        const open = galleryElement("a", "secondary-button", "Open website");
        open.href = design.url;
        open.target = "_blank";
        open.rel = "noopener noreferrer";

        const explore = galleryElement(
            "button",
            "secondary-button",
            "Explore individual designs"
        );
        explore.type = "button";
        explore.addEventListener("click", () => {
            openIndividualDesignBrowser(design);
        });

        const selected = selectedDesigns.some(
            item => item.type !== "image" && item.url === design.url
        );

        const choose = galleryElement(
            "button",
            "primary-button",
            selected ? "Selected" : "Add to selected references"
        );

        choose.type = "button";
        choose.disabled = selected;

        choose.addEventListener("click", () => {
            if (gallery.mode.value === "single") {
                selectedDesigns = [];
            }

            if (!selectedDesigns.some(item => item.url === design.url)) {
                selectedDesigns.push({
                    title: design.title,
                    url: design.url,
                    domain: design.domain,
                    section: gallery.mode.value === "single"
                        ? "Whole website"
                        : designSections[0]
                });
            }

            renderSelectedDesigns();
            renderDesignResults();
        });

        actions.append(preview, open, explore, choose);
        content.append(actions);

        if (gallery.mode.value === "multiple" && selected) {
            const sectionLabel = galleryElement(
                "label",
                "design-section-label",
                "Use this reference for:"
            );

            const sectionSelect = document.createElement("select");

            designSections.forEach(section => {
                const option = document.createElement("option");
                option.value = section;
                option.textContent = section;
                sectionSelect.append(option);
            });

            const selectedItem = selectedDesigns.find(
                item => item.url === design.url
            );

            sectionSelect.value = selectedItem.section;

            sectionSelect.addEventListener("change", () => {
                selectedItem.section = sectionSelect.value;
                renderSelectedDesigns();
            });

            content.append(sectionLabel, sectionSelect);
        }

        card.append(content);
        gallery.results.append(card);

        // Automatically request a screenshot for each result.
        queueCardScreenshot(design, imageArea);
    });
}
async function searchDesignWebsites() {
    const style = gallery.style.value;
    const query = gallery.query.value.trim();

    gallery.search.disabled = true;
    updateGalleryStatus("Searching for real website designs...");
    gallery.results.replaceChildren();
    designResults = [];

    try {
        const response = await fetch(`${DESIGN_API}/search`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ style, query })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.detail || "Website search failed.");
        }

        designResults = data.results || [];
        renderDesignResults();

        updateGalleryStatus(
            designResults.length
                ? `Found ${designResults.length} website references.`
                : "No suitable websites found. Try another search."
        );

        gallery.loadMore.classList.add("hidden");

    } catch (error) {
        updateGalleryStatus("Search error: " + error.message);
    } finally {
        gallery.search.disabled = false;
    }
}

async function previewDesign(design) {
    gallery.modal.classList.remove("hidden");
    gallery.previewTitle.textContent = design.title;
    gallery.previewDomain.textContent = design.domain;
    gallery.previewLink.href = design.url;
    gallery.previewImage.classList.add("hidden");
    gallery.previewError.classList.add("hidden");
    gallery.previewLoading.classList.remove("hidden");
    gallery.previewLoading.textContent = "Capturing website screenshot...";

    try {
        let screenshotUrl = design.screenshot_url;

        if (!screenshotUrl) {
            const response = await fetch(`${DESIGN_API}/screenshot`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ url: design.url })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.detail || "Screenshot unavailable.");
            }

            screenshotUrl = data.screenshot_url;
            design.screenshot_url = screenshotUrl;
        }

        gallery.previewImage.onload = () => {
            gallery.previewLoading.classList.add("hidden");
            gallery.previewImage.classList.remove("hidden");
        };

        gallery.previewImage.onerror = () => {
            gallery.previewLoading.classList.add("hidden");
            gallery.previewError.textContent =
                "The screenshot could not be displayed. You can still open the original website.";
            gallery.previewError.classList.remove("hidden");
        };

        gallery.previewImage.src = screenshotUrl;

    } catch (error) {
        gallery.previewLoading.classList.add("hidden");
        gallery.previewError.textContent =
            error.message + " You can still open the original website.";
        gallery.previewError.classList.remove("hidden");
    }
}

gallery.search.addEventListener("click", searchDesignWebsites);

gallery.query.addEventListener("keydown", event => {
    if (event.key === "Enter") searchDesignWebsites();
});

gallery.mode.addEventListener("change", () => {
    selectedDesigns = [];
    updateSelectionHint();
    renderSelectedDesigns();
    renderDesignResults();
});

gallery.closePreview.addEventListener("click", () => {
    gallery.modal.classList.add("hidden");
});

gallery.modal.addEventListener("click", event => {
    if (event.target === gallery.modal) {
        gallery.modal.classList.add("hidden");
    }
});

gallery.loadMore.classList.add("hidden");
updateSelectionHint();
renderSelectedDesigns();

// Include confirmed website references in the editable project brief.
const originalGalleryCreateBrief = createBrief;

createBrief = function(data) {
    let brief = originalGalleryCreateBrief(data);
    const references = data.visual_preference?.website_references || [];
    const websites = references.filter(item => item.type !== "image");
    const images = references.filter(item => item.type === "image");

    if (websites.length) {
        brief += "\n\nCLIENT-SELECTED WEBSITE REFERENCES\n";
        brief += "These websites are visual references, not confirmed functional requirements.\n";

        websites.forEach((reference, index) => {
            brief += `\n${index + 1}. ${reference.title}\n`;
            brief += `Website: ${reference.url}\n`;
            brief += `Section: ${reference.section}\n`;
        });
    }

    if (images.length) {
        brief += "\n\nCLIENT-SELECTED INDIVIDUAL DESIGN REFERENCES\n";
        brief += "These images communicate visual direction and are not independent functional requirements.\n";

        images.forEach((reference, index) => {
            brief += `\n${index + 1}. ${reference.title}\n`;
            brief += `Website: ${reference.domain}\n`;
            brief += `Image: ${reference.image_url}\n`;
            brief += `Use for: ${reference.section}\n`;
        });
    }

    return brief;
};

// Save the gallery selections after the existing visual preference handler.
document.getElementById("saveVisualPreference").addEventListener("click", () => {
    if (!currentAnalysisData || !selectedDesigns.length) return;

    const existing = currentAnalysisData.visual_preference || {};

    currentAnalysisData.visual_preference = {
        ...existing,
        title: existing.title || "Client-selected real website references",
        status: "confirmed",
        website_references: selectedDesigns.map(item => ({ ...item })),
        extra_message: [
            existing.extra_message || "",
            gallery.message.value.trim()
        ].filter(Boolean).join("\n")
    };

    editableBrief.value = createBrief(currentAnalysisData);

    document.getElementById("visualFeedback").textContent =
        "Website references confirmed and added to the project brief.";
});
