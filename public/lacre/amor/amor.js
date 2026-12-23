/* Coleção Amor & Pistache Lacrê (/amor) — seletor de produtos estilo loja, galeria macro, animações de rolagem e carrinho */
(function () {
  "use strict";

  var ITEMS = window.__AMOR_ITEMS || [];
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var calmo = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var atual = ITEMS[0] || null;
  var qtd = 1;
  var MAX_QTY = 10;

  var mainImg = $("[data-am-main]");
  var stageEl = $("[data-am-stage]");
  var thumbsEl = $("[data-am-thumbs]");
  var zoomBtn = $("[data-am-zoom]");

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
    $$("[data-am-thumb]").forEach(function (btn) {
      btn.classList.toggle("is-active", btn.getAttribute("data-src") === src);
    });
  }

  function renderThumbs(item) {
    if (!thumbsEl || !item) return;
    thumbsEl.innerHTML = item.fotos.map(function (src, idx) {
      var active = idx === 0 ? "is-active" : "";
      return (
        '<button type="button" class="' + active + '" data-am-thumb data-src="' + src + '" aria-label="Ver foto ' + (idx + 1) + ' de ' + item.nome + '">' +
        '<img src="' + src + '" alt="" width="120" height="120" loading="lazy" referrerpolicy="no-referrer">' +
        "</button>"
      );
    }).join("");
  }

  function selectProduct(id, updateHash) {
    var found = ITEMS.filter(function (x) { return x.id === id; })[0];
    if (!found) return;
    atual = found;

    $$("[data-am-choice]").forEach(function (btn) {
      var selected = btn.getAttribute("data-am-choice") === id;
      btn.classList.toggle("is-selected", selected);
      btn.setAttribute("aria-checked", selected ? "true" : "false");
    });

    var elRole = $("[data-am-role]");
    var elDose = $("[data-am-dose]");
    var elNome = $("[data-am-nome]");
    var elCurto = $("[data-am-curto]");
    var elDesc = $("[data-am-desc]");
    var elPreco = $("[data-am-preco]");
    var elParcela = $("[data-am-parcela]");
    var elBarNome = $("[data-am-bar-nome]");
    var elBarMeta = $("[data-am-bar-meta]");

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
      try { history.replaceState(null, "", "#" + found.id.replace("amor-", "")); } catch (e) {}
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
    trackEvent("amor_adicionar", { produto: id, quantidade: count || 1 });
  }

  function addDuoNoite(attempt) {
    var cart = window.__lacreCart;
    if (!cart || typeof cart.add !== "function") {
      if ((attempt || 0) < 20) {
        return setTimeout(function () { addDuoNoite((attempt || 0) + 1); }, 150);
      }
      showToast("Não foi possível abrir o carrinho. Recarregue a página e tente de novo.");
      return;
    }
    cart.add("amor-coracao-pistache", 1, false);
    cart.add("amor-brinde-chandon", 1, true);
    trackEvent("amor_dupla_noite", { produto: "amor-coracao-pistache+amor-brinde-chandon" });
  }

  document.addEventListener("click", function (e) {
    var target = e.target.closest && e.target.closest("[data-am-thumb], [data-am-choice], [data-am-qty], [data-am-buy-current], [data-am-buy], [data-am-buy-duo], [data-am-zoom]");
    if (!target) return;

    if (target.hasAttribute("data-am-thumb")) {
      showPhoto(target.getAttribute("data-src"), atual ? atual.nome : "Coleção Amor & Pistache Lacrê");
      return;
    }
    if (target.hasAttribute("data-am-choice")) {
      selectProduct(target.getAttribute("data-am-choice"), true);
      return;
    }
    if (target.hasAttribute("data-am-qty")) {
      qtd = Math.max(1, Math.min(MAX_QTY, qtd + Number(target.getAttribute("data-am-qty"))));
      var out = $("[data-am-qty-val]");
      if (out) out.textContent = String(qtd);
      return;
    }
    if (target.hasAttribute("data-am-zoom")) {
      if (!stageEl) return;
      var zoomed = stageEl.classList.toggle("is-zoom");
      target.setAttribute("aria-pressed", zoomed ? "true" : "false");
      target.textContent = zoomed ? "Voltar foto" : "Ver em macro";
      return;
    }
    if (target.hasAttribute("data-am-buy-current")) {
      e.preventDefault();
      if (atual) addToCart(atual.id, qtd, 0, true);
      return;
    }
    if (target.hasAttribute("data-am-buy-duo")) {
      e.preventDefault();
      addDuoNoite(0);
      return;
    }
    if (target.hasAttribute("data-am-buy")) {
      e.preventDefault();
      var id = target.getAttribute("data-am-buy");
      if (id) addToCart(id, 1, 0, true);
    }
  });

  // Alternância foto normal <-> foto macro nos cartões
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
  var reveals = $$("[data-am-reveal]");
  if ("IntersectionObserver" in window && !calmo) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visto");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.2 });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add("is-visto"); });
  }

  // Animação macro por rolagem + parallax no ritual
  var macroSec = $("[data-am-macro]");
  var macroLens = macroSec && macroSec.querySelector(".am-macro__lens");
  var pins = macroSec ? $$("[data-am-pin]", macroSec) : [];
  var parallaxImg = $("[data-am-parallax] img");
  var rafPending = false;

  function renderScrollFrame() {
    rafPending = false;
    var vh = window.innerHeight || 800;

    if (macroSec && macroLens && !calmo) {
      var rect = macroSec.getBoundingClientRect();
      var total = Math.max(1, rect.height - vh);
      var progress = Math.min(1, Math.max(0, -rect.top / total));
      var maxZoom = window.innerWidth < 768 ? 0.16 : 0.42;
      macroLens.style.setProperty("--am-zoom", (1 + progress * maxZoom).toFixed(3));
      var showCount = Math.floor(progress * (pins.length + 1.4));
      pins.forEach(function (pin, i) { pin.classList.toggle("is-visto", i < showCount); });
    }

    if (parallaxImg && !calmo) {
      var pRect = parallaxImg.parentElement.getBoundingClientRect();
      if (pRect.bottom > -100 && pRect.top < vh + 100) {
        var lim = pRect.height * 0.035;
        var shift = Math.max(-lim, Math.min(lim, ((pRect.top + pRect.height / 2) - vh / 2) * -0.055));
        parallaxImg.style.setProperty("--am-y", shift.toFixed(1) + "px");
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
  var buybar = $("[data-am-buybar]");
  var heroCta = $(".am-actions");
  if (buybar && heroCta && "IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      var outOfView = !entries[0].isIntersecting && entries[0].boundingClientRect.top < 0;
      buybar.classList.toggle("is-visible", outOfView);
      buybar.setAttribute("aria-hidden", outOfView ? "false" : "true");
      var btn = buybar.querySelector("button");
      if (btn) btn.tabIndex = outOfView ? 0 : -1;
    }).observe(heroCta);
  }

  // Deep link via hash (ex.: /amor#brinde-chandon)
  var hash = (location.hash || "").replace("#", "");
  if (hash && hash !== "colecao" && hash !== "escolher-presente") {
    selectProduct("amor-" + hash, false);
  }
})();
