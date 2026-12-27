/* /colecao-presentes — topo estilo loja: escolha da caixa, galeria, quantidade, compra e barra fixa */
(function () {
  "use strict";
  var CAIXAS = window.__CP_CAIXAS || [];
  if (!CAIXAS.length) return;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var DEFAULT_ID = "presente-noite-real";
  var atual = CAIXAS.filter(function (x) { return x.id === DEFAULT_ID; })[0] || CAIXAS[0];
  var qtd = 1;
  var MAX = 10;

  var principal = $("[data-cp-main]");
  var thumbs = $("[data-cp-thumbs]");

  function mostrarFoto(src) {
    if (!principal) return;
    principal.style.opacity = "0";
    setTimeout(function () { principal.src = src; principal.style.opacity = "1"; }, 120);
    $$("[data-cp-thumb]").forEach(function (b) { b.classList.toggle("is-active", b.getAttribute("data-src") === src); });
  }

  function montarThumbs(c) {
    if (!thumbs) return;
    thumbs.innerHTML = c.fotos.map(function (f, i) {
      return '<button type="button" class="' + (i === 0 ? "is-active" : "") + '" data-cp-thumb data-src="' + f + '" aria-label="Ver foto ' + (i + 1) + '">' +
        '<img src="' + f.replace(".webp", "-640.webp") + '" alt="" width="120" height="120" loading="lazy"></button>';
    }).join("");
  }

  function escolher(id) {
    var c = CAIXAS.filter(function (x) { return x.id === id; })[0];
    if (!c) return;
    atual = c;
    $$("[data-cp-caixa]").forEach(function (b) {
      var sel = b.getAttribute("data-cp-caixa") === id;
      b.classList.toggle("is-selected", sel);
      b.setAttribute("aria-checked", sel ? "true" : "false");
    });
    $("[data-cp-nome]").textContent = c.nome;
    $("[data-cp-curto]").textContent = c.curto;
    $("[data-cp-desc]").textContent = c.desc;
    $("[data-cp-dose]").textContent = c.dose;
    $("[data-cp-tag]").textContent = c.tag;
    $("[data-cp-preco]").textContent = "R$ " + c.preco;
    $("[data-cp-parcela]").textContent = "Cartão em até 5x de R$ " + c.parcela;
    var bn = $("[data-cp-barra-nome]"), bm = $("[data-cp-barra-meta]");
    if (bn) bn.textContent = c.nome;
    if (bm) bm.textContent = "R$ " + c.preco + " · 5x de R$ " + c.parcela;
    if (principal) principal.alt = c.nome;
    montarThumbs(c);
    mostrarFoto(c.fotos[0]);
    try { history.replaceState(null, "", "#" + c.id.replace("presente-", "")); } catch (e) {}
  }

  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-cp-thumb], [data-cp-caixa], [data-cp-qtd], [data-cp-comprar]");
    if (!t) return;
    if (t.hasAttribute("data-cp-thumb")) return mostrarFoto(t.getAttribute("data-src"));
    if (t.hasAttribute("data-cp-caixa")) return escolher(t.getAttribute("data-cp-caixa"));
    if (t.hasAttribute("data-cp-qtd")) {
      qtd = Math.max(1, Math.min(MAX, qtd + Number(t.getAttribute("data-cp-qtd"))));
      $("[data-cp-qtd-valor]").textContent = String(qtd);
      return;
    }
    if (t.hasAttribute("data-cp-comprar")) {
      e.preventDefault();
      comprar(atual.id, qtd, 0);
    }
  });

  function comprar(id, n, tentativa) {
    var carrinho = window.__lacreCart;
    if (!carrinho || typeof carrinho.add !== "function") {
      if (tentativa < 20) return setTimeout(function () { comprar(id, n, tentativa + 1); }, 150);
      return;
    }
    carrinho.add(id, n, true);
    try { if (window.va) window.va("event", { name: "colecao_comprar", data: { produto: id, quantidade: n } }); } catch (e2) {}
  }

  // Abre já na caixa do link (ex.: /colecao-presentes#bau-dourado); sem hash, pré-seleciona Noite Real
  var hash = (location.hash || "").replace("#", "");
  if (hash && hash !== "colecao") {
    escolher("presente-" + hash);
  } else {
    try { history.replaceState(null, "", "#" + DEFAULT_ID.replace("presente-", "")); } catch (e) {}
  }

  // Barra fixa aparece quando o botão de compra sai da tela
  var barra = $("[data-cp-barra]");
  var cta = $(".buy-cta");
  if (barra && cta && "IntersectionObserver" in window) {
    new IntersectionObserver(function (itens) {
      var fora = !itens[0].isIntersecting && itens[0].boundingClientRect.top < 0;
      barra.classList.toggle("is-visible", fora);
      barra.setAttribute("aria-hidden", fora ? "false" : "true");
      var b = barra.querySelector("button");
      if (b) b.tabIndex = fora ? 0 : -1;
    }).observe(cta);
  }
})();
