/* Coleção Natal Lacrê (/natal) — seletor de produtos estilo loja, galeria macro, animações de rolagem e carrinho */
(function () {
  "use strict";

  var ITEMS = window.__NATAL_ITEMS || [];
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var calmo = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var atual = ITEMS[0] || null;
  var qtd = 1;
  var MAX_QTY = 10;

  var mainImg = $("[data-nt-main]");
  var stageEl = $("[data-nt-stage]");
  var thumbsEl = $("[data-nt-thumbs]");
  var zoomBtn = $("[data-nt-zoom]");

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

  function resetZoom() {
    if (stageEl) stageEl.classList.remove("is-zoom");
    if (zoomBtn) {
      zoomBtn.setAttribute("aria-pressed", "false");
      zoomBtn.textContent = "Ver em macro";
    }
  }

  function showPhoto(src, altText) {
    if (!mainImg || !src) return;
    resetZoom();
    mainImg.style.opacity = "0";
    setTimeout(function () {
      mainImg.src = src;
      if (altText) mainImg.alt = altText;
      mainImg.style.opacity = "1";
    }, 110);
    $$("[data-nt-thumb]").forEach(function (btn) {
      btn.classList.toggle("is-active", btn.getAttribute("data-src") === src);
    });
  }

  function renderThumbs(item) {
    if (!thumbsEl || !item) return;
    thumbsEl.innerHTML = item.fotos.map(function (src, idx) {
      var active = idx === 0 ? "is-active" : "";
      return (
        '<button type="button" class="' + active + '" data-nt-thumb data-src="' + src + '" aria-label="Ver foto ' + (idx + 1) + ' de ' + item.nome + '">' +
        '<img src="' + src + '" alt="" width="120" height="120" loading="lazy" referrerpolicy="no-referrer">' +
        "</button>"
      );
    }).join("");
  }

  function selectProduct(id, updateHash) {
    var found = ITEMS.filter(function (x) { return x.id === id; })[0];
    if (!found) return;
    atual = found;

    $$("[data-nt-choice]").forEach(function (btn) {
      var selected = btn.getAttribute("data-nt-choice") === id;
      btn.classList.toggle("is-selected", selected);
      btn.setAttribute("aria-checked", selected ? "true" : "false");
    });

    var elRole = $("[data-nt-role]");
    var elDose = $("[data-nt-dose]");
    var elNome = $("[data-nt-nome]");
    var elCurto = $("[data-nt-curto]");
    var elDesc = $("[data-nt-desc]");
    var elPreco = $("[data-nt-preco]");
    var elParcela = $("[data-nt-parcela]");
    var elBarNome = $("[data-nt-bar-nome]");
    var elBarMeta = $("[data-nt-bar-meta]");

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
    showPhoto(found.fotos[0], found.nome);

    if (updateHash !== false) {
      try { history.replaceState(null, "", "#" + found.id.replace("natal-", "")); } catch (e) {}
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
    trackEvent("natal_adicionar", { produto: id, quantidade: count || 1 });
  }

  function addDuoPrincipal(attempt) {
    var cart = window.__lacreCart;
    if (!cart || typeof cart.add !== "function") {
      if ((attempt || 0) < 20) {
        return setTimeout(function () { addDuoPrincipal((attempt || 0) + 1); }, 150);
      }
      showToast("Não foi possível abrir o carrinho. Recarregue a página e tente de novo.");
      return;
    }
    cart.add("natal-grande-cofre", 1, false);
    cart.add("natal-cesta-luz", 1, true);
    trackEvent("natal_dupla_principal", { produto: "natal-grande-cofre+natal-cesta-luz" });
  }

  // Cliques delegados
  document.addEventListener("click", function (e) {
    var target = e.target.closest && e.target.closest("[data-nt-thumb], [data-nt-choice], [data-nt-qty], [data-nt-buy-current], [data-nt-buy], [data-nt-buy-duo], [data-nt-zoom]");
    if (!target) return;

    if (target.hasAttribute("data-nt-thumb")) {
      showPhoto(target.getAttribute("data-src"), atual ? atual.nome : "Coleção Natal Lacrê");
      return;
    }
    if (target.hasAttribute("data-nt-choice")) {
      selectProduct(target.getAttribute("data-nt-choice"), true);
      return;
    }
    if (target.hasAttribute("data-nt-qty")) {
      qtd = Math.max(1, Math.min(MAX_QTY, qtd + Number(target.getAttribute("data-nt-qty"))));
      var out = $("[data-nt-qty-val]");
      if (out) out.textContent = String(qtd);
      return;
    }
    if (target.hasAttribute("data-nt-zoom")) {
      if (!stageEl) return;
      var zoomed = stageEl.classList.toggle("is-zoom");
      target.setAttribute("aria-pressed", zoomed ? "true" : "false");
      target.textContent = zoomed ? "Voltar foto" : "Ver em macro";
      return;
    }
    if (target.hasAttribute("data-nt-buy-current")) {
      e.preventDefault();
      if (atual) addToCart(atual.id, qtd, 0, true);
      return;
    }
    if (target.hasAttribute("data-nt-buy-duo")) {
      e.preventDefault();
      addDuoPrincipal(0);
      return;
    }
    if (target.hasAttribute("data-nt-buy")) {
      e.preventDefault();
      var id = target.getAttribute("data-nt-buy");
      if (id) addToCart(id, 1, 0, true);
    }
  });

  // Alternância foto normal <-> foto macro nos cartões de complementos
  $$("[data-trocar]").forEach(function (btn) {
    var img = btn.querySelector("img");
    if (!img) return;
    var normal = img.getAttribute("src");
    var macro = img.getAttribute("data-macro-src");
    if (!macro) return;
    var preloaded = false;
    btn.addEventListener("pointerenter", function () {
      if (!preloaded) {
        preloaded = true;
        var p = new Image();
        p.src = macro;
      }
    }, { once: true });
    btn.addEventListener("click", function () {
      var active = btn.classList.toggle("is-macro");
      img.style.opacity = "0";
      setTimeout(function () {
        img.src = active ? macro : normal;
        img.style.opacity = "1";
      }, 150);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
  });

  // Revelação suave ao rolar
  var reveals = $$("[data-nt-reveal]");
  if ("IntersectionObserver" in window && !calmo) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visto");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.22 });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add("is-visto"); });
  }

  // Animação macro por rolagem + parallax no ritual
  var macroSec = $("[data-nt-macro]");
  var macroLens = macroSec && macroSec.querySelector(".nt-macro__lens");
  var pins = macroSec ? $$("[data-nt-pin]", macroSec) : [];
  var parallaxImg = $("[data-nt-parallax] img");
  var rafPending = false;

  function renderScrollFrame() {
    rafPending = false;
    var vh = window.innerHeight || 800;

    if (macroSec && macroLens && !calmo) {
      var rect = macroSec.getBoundingClientRect();
      var total = Math.max(1, rect.height - vh);
      var progress = Math.min(1, Math.max(0, -rect.top / total));
      var maxZoom = window.innerWidth < 768 ? 0.16 : 0.42;
      macroLens.style.setProperty("--nt-zoom", (1 + progress * maxZoom).toFixed(3));
      var showCount = Math.floor(progress * (pins.length + 1.4));
      pins.forEach(function (pin, i) { pin.classList.toggle("is-visto", i < showCount); });
    }

    if (parallaxImg && !calmo) {
      var pRect = parallaxImg.parentElement.getBoundingClientRect();
      if (pRect.bottom > -100 && pRect.top < vh + 100) {
        var lim = pRect.height * 0.035;
        var shift = Math.max(-lim, Math.min(lim, ((pRect.top + pRect.height / 2) - vh / 2) * -0.055));
        parallaxImg.style.setProperty("--nt-y", shift.toFixed(1) + "px");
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

  // Barra fixa no celular aparece quando o botão principal de compra sai da tela
  var buybar = $("[data-nt-buybar]");
  var heroCta = $(".nt-actions");
  if (buybar && heroCta && "IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      var outOfView = !entries[0].isIntersecting && entries[0].boundingClientRect.top < 0;
      buybar.classList.toggle("is-visible", outOfView);
      buybar.setAttribute("aria-hidden", outOfView ? "false" : "true");
      var btn = buybar.querySelector("button");
      if (btn) btn.tabIndex = outOfView ? 0 : -1;
    }).observe(heroCta);
  }

  // Abre já na peça indicada na hash (ex.: /natal#cesta-luz)
  var hash = (location.hash || "").replace("#", "");
  if (hash && hash !== "colecao" && hash !== "escolher-presente") {
    selectProduct("natal-" + hash, false);
  }
})();
