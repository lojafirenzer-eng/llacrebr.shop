// Lacrê — Funil de saída com downsell e adição automática ao carrinho.
// 1ª tentativa de sair  -> oferta 1 (cupom FICA10, 10% no Pix).
// 2ª tentativa de sair  -> oferta 2, mais forte (cupom FICA15, 15% no Pix).
// Aceitar = o produto entra no carrinho com o cupom e o cliente vai direto para /checkout.
// O desconto é calculado no servidor pelo cupom (cart-core.js), como o RECOMPRA15.
// Gatilhos: mouse saindo pelo topo (computador) e botão/gesto "voltar" (celular e computador).
// Não aparece no checkout, no Pix, na página de obrigado, no admin nem depois de uma compra.
(function () {
  if (window.__lacreExitOffer) return;
  if (window.self !== window.top) return; // página embutida: a oferta de saída fica só na página principal
  window.__lacreExitOffer = true;

  var CART_KEY = "ps-cart-v1";
  var PURCHASED_KEY = "lacre-purchased-v1";
  var STEP_KEY = "lacre-exit-step-v1"; // sessionStorage: 0 nada, 1 viu oferta 1, 2 viu oferta 2
  var FLAVOR_KEY = "lacre-exit-flavor-v1";
  var SUPPRESSED = ["/checkout", "/pix-gerado", "/obrigado", "/admin", "/entrar", "/criar-conta", "/rastreio"];
  var FLAVORS = ["leite", "branco", "rubi", "limao", "70", "zero-preto", "zero-branco"];
  var PRICE = 35.89;

  var OFFERS = [
    {
      coupon: "FICA10",
      pct: 10,
      badge: "Espera! Presente para você",
      title: "Leve sua Lacrê com 10% OFF",
      text: "Seu pacote vai direto para o carrinho com o desconto aplicado no Pix.",
      cta: "Quero meus 10% OFF",
      dismiss: "Não, obrigado",
    },
    {
      coupon: "FICA15",
      pct: 15,
      badge: "Última chance desta visita",
      title: "Tudo bem… então leva com 15% OFF",
      text: "Nosso maior desconto: só nesta visita, no Pix, com frete grátis.",
      cta: "Garantir 15% OFF agora",
      dismiss: "Não quero desconto",
    },
  ];

  function path() {
    return window.location.pathname || "/";
  }
  function suppressedPath() {
    var p = path();
    return SUPPRESSED.some(function (s) {
      return p === s || p.indexOf(s + "/") === 0;
    });
  }
  function readCart() {
    try {
      var raw = JSON.parse(localStorage.getItem(CART_KEY) || "{}");
      return raw && typeof raw === "object" ? raw : {};
    } catch (e) {
      return {};
    }
  }
  function blocked() {
    if (suppressedPath()) return true;
    try {
      if (localStorage.getItem(PURCHASED_KEY)) return true;
    } catch (e) {}
    var cart = readCart();
    if (cart.pix) return true; // Pix em aberto
    if (cart.coupon) return true; // já tem desconto (ex.: RECOMPRA15)
    return false;
  }
  function getStep() {
    try {
      return Number(sessionStorage.getItem(STEP_KEY) || "0") || 0;
    } catch (e) {
      return 0;
    }
  }
  function setStep(n) {
    try {
      sessionStorage.setItem(STEP_KEY, String(n));
    } catch (e) {}
  }

  // Sabor visto por último (página /produto/<sabor>), para pôr no carrinho se ele estiver vazio.
  (function rememberFlavor() {
    var m = path().match(/^\/produto\/([a-z0-9-]+)/);
    if (m && FLAVORS.indexOf(m[1]) !== -1) {
      try {
        sessionStorage.setItem(FLAVOR_KEY, "lacre-" + m[1]);
      } catch (e) {}
    }
  })();
  function lastFlavor() {
    try {
      return sessionStorage.getItem(FLAVOR_KEY) || "lacre-leite";
    } catch (e) {
      return "lacre-leite";
    }
  }

  function brl(n) {
    return "R$ " + n.toFixed(2).replace(".", ",");
  }

  function injectStyles() {
    if (document.getElementById("cx-exit-style")) return;
    var css =
      ".cx-exit-bg{position:fixed;inset:0;z-index:2147483000;background:rgba(27, 59, 43,.62);display:flex;align-items:center;justify-content:center;padding:16px;animation:cxf .18s ease-out}" +
      ".cx-exit{position:relative;width:100%;max-width:380px;background:#FBF9F5;color:#1B3B2B;border:1px solid rgba(27, 59, 43,.14);border-radius:20px;padding:26px 22px 18px;text-align:center;box-shadow:0 24px 60px rgba(27, 59, 43,.35);font-family:inherit;animation:cxu .22s ease-out}" +
      ".cx-exit-x{position:absolute;top:8px;right:10px;background:none;border:0;font-size:26px;line-height:1;color:rgba(27, 59, 43,.6);cursor:pointer;padding:6px}" +
      ".cx-exit-badge{display:inline-block;background: #1B3B2B;color:#FBF9F5;font-weight:800;font-size:12px;letter-spacing:.04em;text-transform:uppercase;border-radius:999px;padding:5px 12px}" +
      ".cx-exit h2{margin:12px 0 6px;font-family:'Lora',Georgia,serif;font-size:24px;line-height:1.15;font-weight:700;color:#1B3B2B}" +
      ".cx-exit p{margin:0 0 14px;font-size:15px;line-height:1.4;color:rgba(27, 59, 43,.7)}" +
      ".cx-exit-price{margin:0 0 16px;font-size:15px}" +
      ".cx-exit-price s{color:rgba(27, 59, 43,.5);margin-right:6px}.cx-exit-price b{font-size:26px;color:#C9A86A;font-weight:900}" +
      ".cx-exit-cta{display:block;width:100%;border:0;border-radius:14px;background: #1B3B2B;color:#FBF9F5;font-weight:800;font-size:17px;padding:15px 12px;cursor:pointer;box-shadow:0 6px 18px rgba(201, 168, 106,.3)}" +
      ".cx-exit-cta:active{transform:translateY(1px)}" +
      ".cx-exit-no{display:block;width:100%;margin-top:10px;background:none;border:0;color:rgba(27, 59, 43,.6);font-size:13px;text-decoration:underline;cursor:pointer;padding:6px}" +
      "@keyframes cxf{from{opacity:0}to{opacity:1}}@keyframes cxu{from{transform:translateY(16px);opacity:0}to{transform:none;opacity:1}}";
    var s = document.createElement("style");
    s.id = "cx-exit-style";
    s.textContent = css;
    document.head.appendChild(s);
  }

  var open = false;
  var leaveAfterClose = false; // veio do botão "voltar" e recusou a última oferta: deixa sair

  function accept(offer) {
    var cart = readCart();
    var items = Array.isArray(cart.items) ? cart.items.filter(function (i) { return i && i.id; }) : [];
    if (!items.length) items = [{ id: lastFlavor(), qty: 1 }];
    var next = {
      items: items,
      coupon: offer.coupon,
      cep: typeof cart.cep === "string" ? cart.cep : "",
      pix: null,
      recovery: null,
    };
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(next));
    } catch (e) {}
    try {
      window.dispatchEvent(new CustomEvent("ps-cart:updated"));
    } catch (e) {}
    try {
      var discountedPrice = Math.round(PRICE * (1 - offer.pct / 100) * 100) / 100;
      if (window.ttq) window.ttq.track("AddToCart", { currency: "BRL", value: discountedPrice, content_id: items[0].id, content_type: "product" });
      if (typeof window.twq === "function") {
        var exitConvId = "atc-exit-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
        var totalQty = items.reduce(function (acc, it) { return acc + (Number(it.qty) || 1); }, 0);
        window.twq("event", "tw-ro9yz-rocts", {
          value: Math.round(discountedPrice * totalQty * 100) / 100,
          currency: "BRL",
          contents: items.map(function (it) {
            return {
              content_type: "product",
              content_id: String(it.id),
              content_name: String(it.id),
              content_price: discountedPrice,
              num_items: Number(it.qty) || 1,
              content_group_id: "lacre",
            };
          }),
          conversion_id: exitConvId,
        });
      }
    } catch (e) {}
    window.location.href = "/checkout";
  }

  function show(index, fromBack) {
    if (open || blocked()) return false;
    var offer = OFFERS[index];
    if (!offer) return false;
    open = true;
    setStep(index + 1);
    injectStyles();
    var bg = document.createElement("div");
    bg.className = "cx-exit-bg";
    bg.setAttribute("role", "dialog");
    bg.setAttribute("aria-modal", "true");
    bg.innerHTML =
      '<div class="cx-exit">' +
      '<button type="button" class="cx-exit-x" aria-label="Fechar" data-cx-no>&times;</button>' +
      '<span class="cx-exit-badge">' + offer.badge + "</span>" +
      "<h2>" + offer.title + "</h2>" +
      "<p>" + offer.text + "</p>" +
      '<div class="cx-exit-price"><s>' + brl(PRICE) + "</s><b>" + brl(Math.round(PRICE * (100 - offer.pct)) / 100) + "</b> por pacote no Pix</div>" +
      '<button type="button" class="cx-exit-cta" data-cx-yes>' + offer.cta + "</button>" +
      '<button type="button" class="cx-exit-no" data-cx-no>' + offer.dismiss + "</button>" +
      "</div>";
    function close() {
      open = false;
      bg.remove();
      document.removeEventListener("keydown", onKey);
      if (fromBack && index >= OFFERS.length - 1) {
        // Recusou a última oferta depois de apertar "voltar": libera a saída.
        leaveAfterClose = true;
        window.history.back();
      } else if (fromBack) {
        armBack();
      }
    }
    function onKey(e) {
      if (e.key === "Escape") close();
    }
    bg.addEventListener("click", function (e) {
      if (e.target === bg) close();
    });
    bg.querySelectorAll("[data-cx-no]").forEach(function (b) {
      b.addEventListener("click", close);
    });
    bg.querySelector("[data-cx-yes]").addEventListener("click", function () {
      accept(offer);
    });
    document.addEventListener("keydown", onKey);
    document.body.appendChild(bg);
    try {
      if (window.ttq) window.ttq.track("ViewContent", { content_id: "exit-offer-" + offer.pct, content_type: "product" });
    } catch (e) {}
    return true;
  }

  function nextOffer(fromBack) {
    var step = getStep();
    if (step >= OFFERS.length) return false;
    return show(step, fromBack);
  }

  // Botão/gesto "voltar": guarda uma entrada extra no histórico; ao voltar, mostra a oferta.
  var armed = false;
  function armBack() {
    if (armed || blocked() || getStep() >= OFFERS.length) return;
    try {
      window.history.pushState({ cxExit: true }, "", window.location.href);
      armed = true;
    } catch (e) {}
  }
  window.addEventListener("popstate", function () {
    if (!armed || leaveAfterClose) return;
    armed = false;
    if (!nextOffer(true)) {
      // Sem oferta para mostrar: completa a saída normalmente.
      window.history.back();
    }
  });

  var startedAt = Date.now();
  function start() {
    if (blocked()) return;
    // O navegador só respeita a entrada extra no histórico depois de uma interação do visitante.
    var arm = function () {
      if (Date.now() - startedAt < 1500) return;
      armBack();
      ["pointerdown", "keydown", "scroll", "touchstart"].forEach(function (ev) {
        window.removeEventListener(ev, arm, true);
      });
    };
    ["pointerdown", "keydown", "scroll", "touchstart"].forEach(function (ev) {
      window.addEventListener(ev, arm, { capture: true, passive: true });
    });
    // Computador: mouse saindo pelo topo da janela (fechar aba / digitar outro endereço).
    document.addEventListener("mouseout", function (e) {
      if (e.relatedTarget || e.clientY > 8) return;
      if (Date.now() - startedAt < 4000) return;
      nextOffer(false);
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
})();
