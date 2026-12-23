/* Coleção Presentes Lacrê — animações da página e botões de compra */
(function () {
  "use strict";
  var calmo = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function contar(evento, dados) {
    try { if (window.va) window.va("event", { name: evento, data: dados }); } catch (e) {}
    try { if (window.ttq && window.ttq.track) window.ttq.track("ClickButton", { content_name: dados && dados.produto }); } catch (e) {}
  }

  // Passos do ritual aparecem quando chegam na tela
  var revelar = document.querySelectorAll("[data-revelar]");
  if ("IntersectionObserver" in window && !calmo) {
    var io = new IntersectionObserver(function (itens) {
      itens.forEach(function (it) { if (it.isIntersecting) { it.target.classList.add("is-visto"); io.unobserve(it.target); } });
    }, { threshold: 0.3 });
    revelar.forEach(function (el) { io.observe(el); });
  } else {
    revelar.forEach(function (el) { el.classList.add("is-visto"); });
  }

  // Macro: zoom conforme rola e os detalhes surgem um a um
  var macro = document.querySelector("[data-macro]");
  var macroImg = macro && macro.querySelector(".pp-macro__lente");
  var pontos = macro ? Array.prototype.slice.call(macro.querySelectorAll("[data-ponto]")) : [];
  var parallax = document.querySelector("[data-parallax] img");
  var barra = document.querySelector("[data-barra]");
  var hero = document.querySelector(".pp-hero");
  var final = document.querySelector(".pp-final");
  var pendente = false;

  function quadro() {
    pendente = false;
    var vh = window.innerHeight;
    if (macro && macroImg && !calmo) {
      var r = macro.getBoundingClientRect();
      var total = Math.max(1, r.height - vh);
      var p = Math.min(1, Math.max(0, -r.top / total));
      var maxZoom = window.innerWidth < 768 ? 0.18 : 0.45; // no celular a foto já fica maior que a tela
      macroImg.style.setProperty("--pp-zoom", (1 + p * maxZoom).toFixed(3));
      var mostrar = Math.floor(p * (pontos.length + 1.5));
      pontos.forEach(function (pt, i) { pt.classList.toggle("is-visto", i < mostrar); });
    }
    if (parallax && !calmo) {
      var pr = parallax.parentElement.getBoundingClientRect();
      if (pr.bottom > -100 && pr.top < vh + 100) {
        // no máximo 3,5% da altura, dentro da folga do scale(1.08): nunca aparece borda vazia
        var lim = pr.height * 0.035;
        var desloc = Math.max(-lim, Math.min(lim, ((pr.top + pr.height / 2) - vh / 2) * -0.06));
        parallax.style.setProperty("--pp-y", desloc.toFixed(1) + "px");
      }
    }
    if (barra && hero) {
      var passouHero = hero.getBoundingClientRect().bottom < 0;
      var noFinal = final && final.getBoundingClientRect().top < vh * 0.6;
      barra.classList.toggle("is-visivel", passouHero && !noFinal);
      barra.setAttribute("aria-hidden", passouHero && !noFinal ? "false" : "true");
      var b = barra.querySelector("button");
      if (b) b.tabIndex = passouHero && !noFinal ? 0 : -1;
    }
  }
  function pedir() { if (!pendente) { pendente = true; requestAnimationFrame(quadro); } }
  window.addEventListener("scroll", pedir, { passive: true });
  window.addEventListener("resize", pedir);
  if (calmo) pontos.forEach(function (pt) { pt.classList.add("is-visto"); });
  quadro();

  // Cartões: tocar na foto mostra o macro
  document.querySelectorAll("[data-trocar]").forEach(function (btn) {
    var img = btn.querySelector("img");
    var normal = img.getAttribute("src");
    var perto = img.getAttribute("data-macro-src");
    if (!perto) return;
    var pre = new Image();
    btn.addEventListener("pointerenter", function () { if (!pre.src) pre.src = perto; }, { once: true });
    btn.addEventListener("click", function () {
      var macroAtivo = btn.classList.toggle("is-macro");
      img.style.opacity = "0";
      setTimeout(function () {
        img.src = macroAtivo ? perto : normal;
        img.style.opacity = "1";
      }, 180);
      btn.setAttribute("aria-pressed", macroAtivo ? "true" : "false");
    });
  });

  // Comprar: mesmo carrinho dos outros produtos (abre a gaveta do carrinho)
  function avisar(texto) {
    var t = document.createElement("div");
    t.className = "pp-aviso"; t.setAttribute("role", "status"); t.textContent = texto;
    document.body.appendChild(t);
    setTimeout(function () { t.classList.add("is-visivel"); }, 10);
    setTimeout(function () { t.classList.remove("is-visivel"); setTimeout(function () { t.remove(); }, 300); }, 2600);
  }
  function comprar(id, tentativa) {
    var carrinho = window.__lacreCart;
    if (!carrinho || typeof carrinho.add !== "function") {
      // o carrinho carrega em segundo plano; espera um pouco antes de desistir
      if ((tentativa || 0) < 20) return setTimeout(function () { comprar(id, (tentativa || 0) + 1); }, 150);
      return avisar("Não foi possível abrir o carrinho. Recarregue a página e tente de novo.");
    }
    var ok = carrinho.add(id, 1, true) !== false;
    if (!ok) avisar("Não foi possível adicionar agora. Tente de novo.");
    contar("presentes_adicionou", { produto: id });
  }
  document.addEventListener("click", function (e) {
    var alvo = e.target.closest && e.target.closest("[data-comprar]");
    if (!alvo) return;
    e.preventDefault();
    comprar(alvo.getAttribute("data-comprar"));
  });
})();
