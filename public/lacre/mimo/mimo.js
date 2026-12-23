/* Páginas /mimo/*: abas com progresso, checklists salvos, mini-quiz, copiar texto e "colocar no carrinho".
 * Tudo fica no localStorage do navegador do cliente (chave por página: data-mimo no <body>). */
(function () {
  "use strict";
  var page = document.body.getAttribute("data-mimo") || "mimo";
  // Modo embutido (dentro do /quizz-mimo): sem cabeçalho e sem o convite final para o quiz; a altura é avisada à página principal.
  var EMBED = window.self !== window.top || /[?&]embed=1/.test(location.search);
  var pai = null;
  try { pai = window.self !== window.top && window.parent.location.origin === location.origin ? window.parent : null; } catch (e) { pai = null; }
  if (EMBED) {
    document.body.classList.add("mimo-embed");
    var avisaAltura = function () {
      if (window.parent && window.parent !== window) {
        // altura real do conteúdo: posição de um marcador no fim da página
        var marca = document.getElementById("mimo-fim");
        if (!marca) { marca = document.createElement("div"); marca.id = "mimo-fim"; marca.style.cssText = "height:1px;clear:both"; document.body.appendChild(marca); }
        // dentro do iframe o zoom da página principal já vale para o guia, então a altura vai em px CSS sem zoom próprio
        window.parent.postMessage({ tipo: "mimo-altura", altura: marca.offsetTop + 16 }, location.origin);
      }
    };
    if (window.ResizeObserver) new ResizeObserver(avisaAltura).observe(document.body);
    window.addEventListener("load", avisaAltura);
    setInterval(avisaAltura, 1500);
  }
  var KEY = "lacre-mimo-" + page;
  var store = (function () {
    try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { return {}; }
  })();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {} }

  // Toast discreto (em vez de alert, que trava a página)
  var toastEl;
  function toast(msg) {
    if (!toastEl) { toastEl = document.createElement("div"); toastEl.className = "toast"; toastEl.setAttribute("role", "status"); document.body.appendChild(toastEl); }
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastEl._t);
    toastEl._t = setTimeout(function () { toastEl.classList.remove("show"); }, 2200);
  }
  window.mimoToast = toast;

  // Fotos de cena: se a imagem gerada ainda não existe, o topo volta para a foto real e a cena do meio some.
  function semFoto(img) {
    var reserva = img.getAttribute("data-fallback");
    if (reserva) {
      img.removeAttribute("data-fallback");
      img.src = reserva;
      var aviso = img.parentNode && img.parentNode.querySelector(".ilustrativa");
      if (aviso) aviso.remove();
      return;
    }
    var fig = img.closest && img.closest("[data-opcional]");
    if (fig) fig.hidden = true;
  }
  [].slice.call(document.querySelectorAll("img[data-fallback], [data-opcional] img")).forEach(function (img) {
    if (img.complete && img.naturalWidth === 0) semFoto(img);
    else img.addEventListener("error", function () { semFoto(img); });
  });

  // Abas
  var tabs = [].slice.call(document.querySelectorAll(".tab-btn"));
  var sections = [].slice.call(document.querySelectorAll(".section"));
  var pText = document.getElementById("pText");
  var pFill = document.getElementById("pFill");
  function goTab(i, rolar) {
    if (!sections.length) return;
    i = Math.max(0, Math.min(sections.length - 1, i));
    sections.forEach(function (s, x) { s.classList.toggle("active", x === i); });
    tabs.forEach(function (b, x) { b.classList.toggle("active", x === i); b.setAttribute("aria-selected", x === i ? "true" : "false"); });
    // "Combinação ideal" só aparece no último capítulo da página.
    [].slice.call(document.querySelectorAll(".sticky-combo, .buy-box, .quiz-cta")).forEach(function (c) { c.hidden = i !== sections.length - 1; });
    if (pText) pText.textContent = "Capítulo " + (i + 1) + " de " + sections.length;
    if (pFill) pFill.style.width = ((i + 1) / sections.length) * 100 + "%";
    store.tab = i; save();
    if (rolar) {
      if (EMBED && window.parent !== window) window.parent.postMessage({ tipo: "mimo-topo" }, location.origin);
      else window.scrollTo({ top: 0, behavior: "smooth" });
    }
    if (tabs[i] && tabs[i].scrollIntoView) tabs[i].scrollIntoView({ block: "nearest", inline: "center" });
  }
  window.mimoGoTab = goTab;
  sections.forEach(function (sec, i) {
    if (i === sections.length - 1 || sec.querySelector(".btn-next, [data-go]")) return;
    var nome = tabs[i + 1] ? tabs[i + 1].textContent.replace(/^\s*\d+\.\s*/, "").trim() : "próximo capítulo";
    var b = document.createElement("button");
    b.type = "button";
    b.className = "btn-primary btn-next";
    b.setAttribute("data-go", String(i + 1));
    b.textContent = (i === sections.length - 2 ? "Última parte: " : "Continuar: ") + nome + " →";
    var alvo = sec.querySelector(".card:last-of-type") || sec;
    alvo.appendChild(b);
  });
  tabs.forEach(function (b, i) { b.setAttribute("role", "tab"); b.addEventListener("click", function () { goTab(i); }); });
  document.addEventListener("click", function (e) {
    var t = e.target && e.target.closest ? e.target.closest("[data-go]") : null;
    if (t) { e.preventDefault(); goTab(Number(t.getAttribute("data-go")) || 0, true); }
  });
  goTab(typeof store.tab === "number" ? store.tab : 0);

  // Checklists: <div class="checklist" data-key="x" data-items='["a","b"]'></div>
  [].slice.call(document.querySelectorAll(".checklist")).forEach(function (box) {
    var key = "chk_" + (box.getAttribute("data-key") || "lista");
    var items = [];
    try { items = JSON.parse(box.getAttribute("data-items") || "[]"); } catch (e) {}
    var done = store[key] || {};
    function render() {
      box.innerHTML = "";
      items.forEach(function (t, i) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "check-item" + (done[i] ? " done" : "");
        b.setAttribute("aria-pressed", done[i] ? "true" : "false");
        b.innerHTML = '<span class="check-box" aria-hidden="true">' + (done[i] ? "✓" : "") + '</span><span class="check-text"></span>';
        b.querySelector(".check-text").textContent = t;
        b.addEventListener("click", function () { done[i] = !done[i]; store[key] = done; save(); render(); });
        box.appendChild(b);
      });
      var n = items.filter(function (_, i) { return done[i]; }).length;
      var c = document.createElement("p");
      c.className = "check-count";
      c.textContent = n === items.length ? "Tudo pronto! ✨" : n + " de " + items.length + " feitos";
      box.appendChild(c);
    }
    render();
  });

  // Mini-quiz: <div class="quiz" data-key="q"> <button class="option" data-result="...">..</button> ... <div class="result"></div></div>
  [].slice.call(document.querySelectorAll(".quiz")).forEach(function (q) {
    var key = "quiz_" + (q.getAttribute("data-key") || "q");
    var res = q.querySelector(".result");
    var opts = [].slice.call(q.querySelectorAll(".option"));
    function show(i) {
      opts.forEach(function (o, x) { o.classList.toggle("picked", x === i); o.setAttribute("aria-pressed", x === i ? "true" : "false"); });
      var o = opts[i];
      if (!o || !res) return;
      res.innerHTML = "";
      var p = document.createElement("p");
      p.innerHTML = o.getAttribute("data-result") || "";
      res.appendChild(p);
      var kit = o.getAttribute("data-kit");
      if (kit) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "btn-primary btn-berry mini-add";
        b.setAttribute("data-add-kit", kit);
        b.textContent = (o.getAttribute("data-kit-label") || "Colocar no carrinho").replace(/R\$ /g, "R$\u00a0");
        res.appendChild(b);
      }
      res.classList.add("show");
    }
    opts.forEach(function (o, i) { o.type = "button"; o.addEventListener("click", function () { store[key] = i; save(); show(i); }); });
    if (typeof store[key] === "number") show(store[key]);
  });

  // Copiar texto: <button class="phrase" data-copy>...</button>
  document.addEventListener("click", function (e) {
    var t = e.target && e.target.closest ? e.target.closest("[data-copy]") : null;
    if (!t) return;
    var txt = t.getAttribute("data-copy") || t.textContent.trim();
    var ok = function () { toast("Copiado! É só colar na mensagem 💌"); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(ok, function () { toast("Não consegui copiar. Segure o texto para copiar."); });
    else toast("Segure o texto para copiar.");
  });

  // Colocar kit no carrinho do site: <button data-add-kit="kit-presente">
  document.addEventListener("click", function (e) {
    var t = e.target && e.target.closest ? e.target.closest("[data-add-kit]") : null;
    if (!t) return;
    e.preventDefault();
    var id = t.getAttribute("data-add-kit");
    var ok = false;
    try {
      var carrinho = (pai && pai.__lacreCart) || window.__lacreCart;
      if (carrinho && typeof carrinho.add === "function") ok = carrinho.add(id, 1, true) !== false;
      else {
        var c = JSON.parse(localStorage.getItem("ps-cart-v1") || "{}");
        var items = Array.isArray(c.items) ? c.items : [];
        var it = items.filter(function (x) { return x.id === id; })[0];
        if (it) it.qty = (Number(it.qty) || 0) + 1; else items.push({ id: id, qty: 1 });
        c.items = items;
        localStorage.setItem("ps-cart-v1", JSON.stringify(c));
        ok = true;
        location.href = "/checkout";
      }
    } catch (err) {}
    toast(ok ? "Coloquei no seu carrinho 🛒" : "Não consegui adicionar agora. Tenta pela loja.");
  });

  // Bloco final estilo página de produto: <section class="buy-box" data-produto='{"tag":"...","variantes":[...]}' hidden>
  var brl = function (n) { return "R$\u00a0" + Number(n).toFixed(2).replace(".", ","); };
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  [].slice.call(document.querySelectorAll(".buy-box[data-produto]")).forEach(function (box) {
    var cfg;
    try { cfg = JSON.parse(box.getAttribute("data-produto")); } catch (e) { return; }
    var vs = cfg.variantes || [];
    if (!vs.length) return;
    var atual = 0, qtd = 1;
    box.innerHTML =
      '<div class="buy-media"><img alt=""><span class="buy-off"></span></div>' +
      '<div class="buy-thumbs"></div>' +
      '<div class="buy-body">' +
      '<span class="buy-tag"></span><h2></h2><p class="buy-desc"></p>' +
      '<div class="buy-price"><span class="now"></span><span class="old"></span></div>' +
      '<p class="buy-sub"></p>' +
      (vs.length > 1 ? '<p class="buy-label">Escolha o kit</p><div class="variants"></div>' : "") +
      '<p class="buy-label">Quantidade</p><div class="qty"><button type="button" data-q="-1" aria-label="Diminuir">−</button><span aria-live="polite">1</span><button type="button" data-q="1" aria-label="Aumentar">+</button></div>' +
      '<div class="buy-actions"><button type="button" class="btn-primary btn-buy">Comprar agora</button><button type="button" class="btn-primary btn-cart">Adicionar ao carrinho</button></div>' +
      '<ul class="buy-trust"><li>Correios Grátis para todo o Brasil em qualquer pedido</li><li>Pix com aprovação na hora ou cartão em até 5x, mesmo preço</li><li>Despacho de São Paulo em até 24 h úteis, com código de rastreio</li><li>7 dias de direito de arrependimento após receber</li></ul>' +
      '<a class="btn-primary" href="/produtos">Escolher meu kit na Lacrê →</a>' +
      '<button class="btn-back" type="button" data-inicio>Voltar ao início</button>' +
      "</div>";
    var $ = function (sel) { return box.querySelector(sel); };
    var lista = $(".variants");
    if (lista) vs.forEach(function (v, i) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "variant";
      b.innerHTML = "<span>" + esc(v.nome) + "<small>" + esc(v.resumo || "") + "</small></span><b>" + brl(v.preco) + "</b>";
      b.addEventListener("click", function () { atual = i; pinta(); });
      lista.appendChild(b);
    });
    function pinta() {
      var v = vs[atual];
      $(".buy-media img").src = v.imagem; $(".buy-media img").alt = v.nome;
      var off = v.de > v.preco ? Math.round((1 - v.preco / v.de) * 100) : 0;
      $(".buy-off").textContent = off ? off + "% OFF" : ""; $(".buy-off").hidden = !off;
      $(".buy-thumbs").innerHTML = (v.sabores || []).map(function (s) { return '<figure><img src="' + esc(s.img) + '" alt="' + esc(s.nome) + '" loading="lazy"><figcaption>' + esc(s.nome) + "</figcaption></figure>"; }).join("");
      $(".buy-tag").textContent = cfg.tag || "Combinação ideal";
      $("h2").textContent = v.nome;
      $(".buy-desc").textContent = v.descricao || "";
      $(".buy-price .now").textContent = brl(v.preco * qtd);
      $(".buy-price .old").textContent = v.de > v.preco ? brl(v.de * qtd) : "";
      $(".buy-sub").textContent = (qtd > 1 ? qtd + " × " + brl(v.preco) + " · " : "") + "ou 5x de " + brl((v.preco * qtd) / 5) + " sem juros";
      $(".qty span").textContent = qtd;
      if (lista) [].slice.call(lista.children).forEach(function (b, i) { b.classList.toggle("active", i === atual); b.setAttribute("aria-pressed", i === atual ? "true" : "false"); });
    }
    box.addEventListener("click", function (e) {
      var q = e.target.closest && e.target.closest("[data-q]");
      if (q) { qtd = Math.max(1, Math.min(10, qtd + Number(q.getAttribute("data-q")))); pinta(); return; }
      var comprar = e.target.closest && e.target.closest(".btn-buy");
      var carrinho = e.target.closest && e.target.closest(".btn-cart");
      if (!comprar && !carrinho) return;
      var v = vs[atual];
      var ok = adicionar(v.kit, qtd, !!carrinho);
      if (!ok) { toast("Não consegui adicionar agora. Tenta pela loja."); return; }
      if (comprar) location.href = "/checkout"; else if (!window.__lacreCart) toast("Coloquei no seu carrinho 🛒");
    });
    pinta();
  });

  function adicionar(id, qtd, abrir) {
    try {
      if (window.__lacreCart && typeof window.__lacreCart.add === "function") return window.__lacreCart.add(id, qtd, abrir) !== false;
      var c = JSON.parse(localStorage.getItem("ps-cart-v1") || "{}");
      var items = Array.isArray(c.items) ? c.items : [];
      var it = items.filter(function (x) { return x.id === id; })[0];
      if (it) it.qty = (Number(it.qty) || 0) + qtd; else items.push({ id: id, qty: qtd });
      c.items = items;
      localStorage.setItem("ps-cart-v1", JSON.stringify(c));
      return true;
    } catch (err) { return false; }
  }

  // Bloco fixo: "Voltar ao início"
  document.addEventListener("click", function (e) {
    var t = e.target && e.target.closest ? e.target.closest("[data-inicio]") : null;
    if (!t) return;
    e.preventDefault();
    if (sections.length) goTab(0, true); else window.scrollTo({ top: 0, behavior: "smooth" });
  });
})();
