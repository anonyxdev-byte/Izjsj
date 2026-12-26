
(() => {
    const brandLogo = document.getElementById("brandLogo").href;
    for (const image of document.querySelectorAll("img[data-logo]")) {
        image.src = brandLogo;
        image.addEventListener("error", () => { image.hidden = true; }, { once: true });
    }
    const root = document.documentElement;
    if (root.classList.contains("brand-opening")) {
        const finishOpening = () => {
            root.classList.remove("brand-opening");
            document.removeEventListener("pointerdown", finishOpening, true);
            document.removeEventListener("keydown", finishOpening, true);
        };
        setTimeout(finishOpening, 850);
        document.addEventListener("pointerdown", finishOpening, true);
        document.addEventListener("keydown", finishOpening, true);
    }

    const smallScreen = matchMedia("(max-width:760px)");
    const search = document.getElementById("searchInput");
    const updateSearchLabel = () => {
        search.placeholder = smallScreen.matches ? "Chercher" : "Rechercher un produit…";
    };
    updateSearchLabel();
    smallScreen.addEventListener("change", updateSearchLabel);
})();

