/* Coleção Panetones & Brinde Lacrê (/panetones) — seletor de 10 peças, galeria macro, animações de rolagem e carrinho */
(function () {
  "use strict";

  var ITEMS = window.__PANETONE_ITEMS || [];
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var calmo = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var atual = ITEMS[0] || null;
  var qtd = 1;
  var MAX_QTY = 10;

  var mainImg = $("[data-pn-main]");
  var stageEl = $("[data-pn-stage]");
  var thumbsEl = $("[data-pn-thumbs]");
  var zoomBtn = $("[data-pn-zoom]");

  function trackEvent(name, data) {
    try { if (window.va) window.va("event", { name: name, data: data }); } catch (e) {}
    try { if (window.ttq && window.ttq.track) window.ttq.track("ClickButton", { content_name: data && data.produto }); } catch (e2) {}
  }

  function showToast(text) {
    var el = document.createElement("div");
    el.className = "pp-aviso";
    el.setAttribute("role", "status");
    el.textContent = text;
    document.body.appendChild(el);
    setTimeout(function () { el.classList.add("is-visivel"); }, 10);
    setTimeout(function () {
      el.classList.remove("is-visivel");
      setTimeout(function () { el.remove(); }, 300);
    }, 2600);
  }

  function setStageTransform(scale, origin) {
    if (!mainImg) return;
    mainImg.style.setProperty("--pn-stage-scale", String(scale || 1));
    mainImg.style.setProperty("--pn-stage-origin", origin || "50% 50%");
  }

  function resetZoom() {
    if (stageEl) stageEl.classList.remove("is-zoom");
    if (zoomBtn) {
      zoomBtn.setAttribute("aria-pressed", "false");
      zoomBtn.textContent = "Ver em macro";
    }
  }

  function showView(view, altText, activeIdx) {
    if (!mainImg || !view || !view.src) return;
    resetZoom();
    var sameSrc = mainImg.getAttribute("src") === view.src;
    if (sameSrc) {
      setStageTransform(view.scale || 1, view.origin || "50% 50%");
    } else {
      mainImg.style.opacity = "0";
      setTimeout(function () {
        mainImg.src = view.src;
        if (altText) mainImg.alt = altText;
        setStageTransform(view.scale || 1, view.origin || "50% 50%");
        mainImg.style.opacity = "1";
      }, 110);
    }
    $$("[data-pn-thumb]").forEach(function (btn, idx) {
      btn.classList.toggle("is-active", idx === activeIdx);
    });
  }

  function renderThumbs(item) {
    if (!thumbsEl || !item) return;
    thumbsEl.innerHTML = item.views.map(function (v, idx) {
      var active = idx === 0 ? "is-active" : "";
      var style = "--thumb-scale:" + (v.scale || 1) + ";--thumb-origin:" + (v.origin || "50% 50%");
      return (
        '<button type="button" class="' + active + '" data-pn-thumb data-idx="' + idx + '" aria-label="Ver ' + v.label + ' de ' + item.nome + '">' +
        '<img src="' + v.src + '" alt="" width="120" height="120" loading="lazy" referrerpolicy="no-referrer" style="' + style + '">' +
        '<span class="pn-thumb-cap" aria-hidden="true">' + v.label + "</span>" +
        "</button>"
      );
    }).join("");
  }

  function selectProduct(id, updateHash) {
    var found = ITEMS.filter(function (x) { return x.id === id; })[0];
    if (!found) return;
    atual = found;

    $$("[data-pn-choice]").forEach(function (btn) {
      var selected = btn.getAttribute("data-pn-choice") === id;
      btn.classList.toggle("is-selected", selected);
      btn.setAttribute("aria-checked", selected ? "true" : "false");
    });

    var elRole = $("[data-pn-role]");
    var elDose = $("[data-pn-dose]");
    var elNome = $("[data-pn-nome]");
    var elCurto = $("[data-pn-curto]");
    var elDesc = $("[data-pn-desc]");
    var elPreco = $("[data-pn-preco]");
    var elParcela = $("[data-pn-parcela]");
    var elBarNome = $("[data-pn-bar-nome]");
    var elBarMeta = $("[data-pn-bar-meta]");

    if (elRole) elRole.textContent = found.role;
    if (elDose) elDose.textContent = found.dose;
    if (elNome) elNome.textContent = found.nome;
    if (elCurto) elCurto.textContent = found.curto;
    if (elDesc) elDesc.textContent = found.desc;
    if (elPreco) elPreco.textContent = "R$ " + found.preco;
    if (elParcela) elParcela.textContent = "Cartão em até 5x de R$ " + found.parcela + " sem juros";
    if (elBarNome) elBarNome.textContent = found.nome;
    if (elBarMeta) elBarMeta.textContent = "R$ " + found.preco + " · 5x de R$ " + found.parcela;

    renderThumbs(found);
    showView(found.views[0], found.nome, 0);

    if (updateHash !== false) {
      try { history.replaceState(null, "", "#" + found.id.replace("panetone-", "")); } catch (e) {}
    }
  }

  function addToCart(id, count, attempt, shouldOpen) {
    var cart = window.__lacreCart;
    if (!cart || typeof cart.add !== "function") {
      if ((attempt || 0) < 20) {
        return setTimeout(function () { addToCart(id, count, (attempt || 0) + 1, shouldOpen); }, 150);
      }
      showToast("Não foi possível abrir o carrinho. Recarregue a página e tente de novo.");
      return;
    }
    var ok = cart.add(id, count || 1, shouldOpen !== false) !== false;
    if (!ok) showToast("Não foi possível adicionar agora. Tente novamente.");
    trackEvent("panetone_adicionar", { produto: id, quantidade: count || 1 });
  }

  function addDuoCeia(attempt) {
    var cart = window.__lacreCart;
    if (!cart || typeof cart.add !== "function") {
      if ((attempt || 0) < 20) {
        return setTimeout(function () { addDuoCeia((attempt || 0) + 1); }, 150);
      }
      showToast("Não foi possível abrir o carrinho. Recarregue a página e tente de novo.");
      return;
    }
    cart.add("panetone-cofre-chandon", 1, false);
    cart.add("panetone-lata-pistache", 1, true);
    trackEvent("panetone_dupla_ceia", { produto: "panetone-cofre-chandon+panetone-lata-pistache" });
  }

  function toggleStageZoom() {
    if (!stageEl) return;
    var zoomed = stageEl.classList.toggle("is-zoom");
    if (zoomed) setStageTransform(1, "50% 50%");
    if (zoomBtn) {
      zoomBtn.setAttribute("aria-pressed", zoomed ? "true" : "false");
      zoomBtn.textContent = zoomed ? "Voltar foto" : "Ver em macro";
    }
  }

  document.addEventListener("click", function (e) {
    var target = e.target.closest && e.target.closest("[data-pn-thumb], [data-pn-choice], [data-pn-qty], [data-pn-buy-current], [data-pn-buy], [data-pn-buy-duo], [data-pn-zoom], [data-pn-stage]");
    if (!target) return;

    if (target.hasAttribute("data-pn-thumb")) {
      var idx = Number(target.getAttribute("data-idx") || 0);
      if (atual && atual.views[idx]) showView(atual.views[idx], atual.nome, idx);
      return;
    }
    if (target.hasAttribute("data-pn-choice")) {
      selectProduct(target.getAttribute("data-pn-choice"), true);
      return;
    }
    if (target.hasAttribute("data-pn-qty")) {
      qtd = Math.max(1, Math.min(MAX_QTY, qtd + Number(target.getAttribute("data-pn-qty"))));
      var out = $("[data-pn-qty-val]");
      if (out) out.textContent = String(qtd);
      return;
    }
    if (target.hasAttribute("data-pn-zoom")) {
      e.stopPropagation();
      toggleStageZoom();
      return;
    }
    if (target.hasAttribute("data-pn-stage")) {
      toggleStageZoom();
      return;
    }
    if (target.hasAttribute("data-pn-buy-current")) {
      e.preventDefault();
      if (atual) addToCart(atual.id, qtd, 0, true);
      return;
    }
    if (target.hasAttribute("data-pn-buy-duo")) {
      e.preventDefault();
      addDuoCeia(0);
      return;
    }
    if (target.hasAttribute("data-pn-buy")) {
      e.preventDefault();
      var id = target.getAttribute("data-pn-buy");
      if (id) addToCart(id, 1, 0, true);
    }
  });

  // Zoom macro interativo nos cartões dos complementos
  $$("[data-trocar]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var active = btn.classList.toggle("is-macro");
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
  });

  // Revelação suave ao rolar
  var reveals = $$("[data-pn-reveal]");
  if ("IntersectionObserver" in window && !calmo) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visto");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.18 });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add("is-visto"); });
  }

  // Animação macro por rolagem + parallax no ritual
  var macroSec = $("[data-pn-macro]");
  var macroLens = macroSec && macroSec.querySelector(".pn-macro__lens");
  var pins = macroSec ? $$("[data-pn-pin]", macroSec) : [];
  var parallaxImg = $("[data-pn-parallax] img");
  var rafPending = false;

  function renderScrollFrame() {
    rafPending = false;
    var vh = window.innerHeight || 800;

    if (macroSec && macroLens && !calmo) {
      var rect = macroSec.getBoundingClientRect();
      var total = Math.max(1, rect.height - vh);
      var progress = Math.min(1, Math.max(0, -rect.top / total));
      var maxZoom = window.innerWidth < 768 ? 0.16 : 0.42;
      macroLens.style.setProperty("--pn-zoom", (1 + progress * maxZoom).toFixed(3));
      var showCount = Math.floor(progress * (pins.length + 1.4));
      pins.forEach(function (pin, i) { pin.classList.toggle("is-visto", i < showCount); });
    }

    if (parallaxImg && !calmo) {
      var pRect = parallaxImg.parentElement.getBoundingClientRect();
      if (pRect.bottom > -100 && pRect.top < vh + 100) {
        var lim = pRect.height * 0.035;
        var shift = Math.max(-lim, Math.min(lim, ((pRect.top + pRect.height / 2) - vh / 2) * -0.055));
        parallaxImg.style.setProperty("--pn-y", shift.toFixed(1) + "px");
      }
    }
  }

  function requestFrame() {
    if (!rafPending) {
      rafPending = true;
      requestAnimationFrame(renderScrollFrame);
    }
  }

  window.addEventListener("scroll", requestFrame, { passive: true });
  window.addEventListener("resize", requestFrame);
  if (calmo) pins.forEach(function (pin) { pin.classList.add("is-visto"); });
  renderScrollFrame();

  // Barra fixa mobile
  var buybar = $("[data-pn-buybar]");
  var heroCta = $(".pn-actions");
  if (buybar && heroCta && "IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      var outOfView = !entries[0].isIntersecting && entries[0].boundingClientRect.top < 0;
      buybar.classList.toggle("is-visible", outOfView);
      buybar.setAttribute("aria-hidden", outOfView ? "false" : "true");
      var btn = buybar.querySelector("button");
      if (btn) btn.tabIndex = outOfView ? 0 : -1;
    }).observe(heroCta);
  }

  // Deep link via hash (ex.: /panetones#lata-pistache)
  var hash = (location.hash || "").replace("#", "");
  if (hash && hash !== "colecao" && hash !== "escolher-presente") {
    selectProduct("panetone-" + hash, false);
  }
})();
