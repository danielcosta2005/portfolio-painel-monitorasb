(() => {
  const statusEl = document.getElementById("copyStatus");
  const copyActiveBtn = document.getElementById("copyActiveCitation");
  const details = Array.from(document.querySelectorAll("details.acc-item"));

  const defaultPanelIndex = details.findIndex((d) =>
    (d.querySelector(".acc-summary span")?.textContent || "").toLowerCase().includes("painel"),
  );

  const state = {
    activeIndex: defaultPanelIndex >= 0 ? defaultPanelIndex : 0,
  };

  function setStatus(msg) {
    if (!statusEl) return;
    statusEl.textContent = msg;
    window.clearTimeout(setStatus._t);
    setStatus._t = window.setTimeout(() => (statusEl.textContent = ""), 2500);
  }

  function getTitle(d) {
    return d.querySelector(".acc-summary span")?.textContent?.trim() || "Citação";
  }

  function getQuote(d) {
    return d.querySelector(".quote")?.textContent?.trim() || "";
  }

  function toButtonSuffix(title) {
    return title
      .replace(/^citação\s+(do|da|de)\s+/i, "")
      .replace(/^citação\s+/i, "")
      .trim();
  }

  function updateCopyButtonLabel() {
    if (!copyActiveBtn || !details.length) return;
    const title = getTitle(details[state.activeIndex]);
    const suffix = toButtonSuffix(title) || title;
    copyActiveBtn.textContent = `Copiar citação ${suffix}`;
  }

  function setActiveCitation(index) {
    if (!details[index]) return;
    state.activeIndex = index;
    updateCopyButtonLabel();
  }

  // =========================================================
  // Accordion com animação suave (override do toggle nativo)
  // =========================================================
  const accordion = document.querySelector("[data-accordion]");
  if (accordion) {
    const items = Array.from(accordion.querySelectorAll("details.acc-item"));

    const prefersReduced =
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const DURATION_OPEN = 340;  // mais lento / smooth
    const DURATION_CLOSE = 280; // um pouco mais rápido ao fechar
    const EASING = "cubic-bezier(.22,.61,.36,1)";

    function getPanel(detailsEl) {
      return detailsEl.querySelector(".acc-panel");
    }

    function stopTransitions(panel) {
      panel.style.transition = "";
      panel.style.height = "";
      panel.style.overflow = "";
    }

    async function animateOpen(detailsEl) {
      const panel = getPanel(detailsEl);
      if (!panel) {
        detailsEl.open = true;
        return;
      }

      // Abre primeiro para conseguir medir a altura real
      detailsEl.open = true;

      if (prefersReduced) {
        stopTransitions(panel);
        return;
      }

      // Começa fechado (height 0) e anima até scrollHeight
      panel.style.overflow = "hidden";
      panel.style.height = "0px";
      panel.getBoundingClientRect(); // force reflow

      const endHeight = panel.scrollHeight;

      panel.style.transition = `height ${DURATION_OPEN}ms ${EASING}`;
      panel.style.height = `${endHeight}px`;

      await new Promise((r) => setTimeout(r, DURATION_OPEN));

      // Limpa para permitir responsividade (altura natural)
      stopTransitions(panel);
    }

    async function animateClose(detailsEl) {
      const panel = getPanel(detailsEl);
      if (!panel) {
        detailsEl.open = false;
        return;
      }

      if (prefersReduced) {
        detailsEl.open = false;
        stopTransitions(panel);
        return;
      }

      // Fixa a altura atual pra animar até 0
      const startHeight = panel.scrollHeight;

      panel.style.overflow = "hidden";
      panel.style.height = `${startHeight}px`;
      panel.getBoundingClientRect(); // reflow

      panel.style.transition = `height ${DURATION_CLOSE}ms ${EASING}`;
      panel.style.height = "0px";

      await new Promise((r) => setTimeout(r, DURATION_CLOSE));

      detailsEl.open = false;
      stopTransitions(panel);
    }

    async function closeOthers(current) {
      for (const other of items) {
        if (other !== current && other.open) {
          await animateClose(other);
        }
      }
    }

    items.forEach((d, idx) => {
      const summary = d.querySelector(".acc-summary");
      if (!summary) return;

      // IMPORTANTE: impedir o comportamento nativo do <details> (que causa "corte")
      summary.addEventListener("click", async (e) => {
        e.preventDefault();

        setActiveCitation(idx);

        if (d.open) {
          await animateClose(d);
        } else {
          await closeOthers(d);
          await animateOpen(d);
        }
      });

      // Se alguém abrir via teclado/externo, ainda mantemos activeIndex consistente
      d.addEventListener("toggle", () => {
        if (d.open) setActiveCitation(idx);
      });
    });
  }

  // =========================================================
  // Copy buttons
  // =========================================================
  function getCitationsText(mode) {
    const panels = details.map((d) => getQuote(d));
    const titles = details.map((d) => getTitle(d));

    if (mode === "active") {
      return panels[state.activeIndex] || "";
    }

    if (mode === "panel") {
      const idx = titles.findIndex((t) => t.toLowerCase().includes("citação painel"));
      return idx >= 0 ? panels[idx] : panels[0] || "";
    }

    // all
    let out = "";
    for (let i = 0; i < panels.length; i++) {
      if (!panels[i]) continue;
      out += `${titles[i]}:\n${panels[i]}\n\n`;
    }
    return out.trim();
  }

  async function copyText(txt) {
    if (!txt) throw new Error("Texto vazio");
    await navigator.clipboard.writeText(txt);
  }

  document.querySelectorAll("[data-copy]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const mode = btn.getAttribute("data-copy");
      const txt = getCitationsText(mode);

      try {
        await copyText(txt);
        setStatus("Copiado para a área de transferência ✅");
      } catch (e) {
        // fallback
        try {
          const ta = document.createElement("textarea");
          ta.value = txt;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand("copy");
          ta.remove();
          setStatus("Copiado ✅");
        } catch {
          setStatus("Não foi possível copiar automaticamente. Selecione e copie manualmente.");
        }
      }
    });
  });

  updateCopyButtonLabel();
})();