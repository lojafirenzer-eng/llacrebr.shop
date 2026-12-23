/* Camila • Equipe Lacrê — chat de conversão proativo (assistente virtual).
 * Script único, sem dependências: funciona nas páginas estáticas e nas rotas React.
 * Respostas: POST /api/chat-conversao (motor interno sobre a base viva do Supabase; cada troca vai para o /admin/chat).
 *
 * AJUSTE DE TEMPOS (em segundos): objeto TEMPOS logo abaixo.
 * TESTE RÁPIDO no console do navegador:
 *   lacreAgente.gatilho("inatividade")   // dispara qualquer gatilho na hora (ignora a trava)
 *   lacreAgente.reset()                  // limpa a trava anti-spam e o histórico da sessão
 *   localStorage.setItem("lacre-agente-debug","1") // mostra "[Agente Gatilho]: nome" no console
 */
(function () {
  "use strict";
  if (window.lacreAgente) return;
  if (window.self !== window.top) return; // página embutida (ex.: guia dentro do /quizz-mimo): a Camila fica só na página principal
  var path = location.pathname;
  if (/^\/(admin|entrar|criar-conta|presentes|colecao-presentes)(\/|$)/.test(path)) return; // em /presentes a encomenda é com a equipe; a Camila só conhece o morango

  var TEMPOS = {
    saidaRapidaJanela: 10, // 1. saída nos primeiros X segundos
    inatividade: 25, // 2. sem mouse/toque/rolagem na home ou produto
    rolagemPercentual: 65, // 3. % da página lida...
    rolagemParado: 12, // 3. ...e X segundos sem adicionar ao carrinho
    indecisaoJanela: 30, // 4. trocas de sabor dentro desta janela
    indecisaoTrocas: 2, // 4. número de trocas
    carrinhoParado: 20, // 5. carrinho aberto com item, parado
    checkoutInativo: 25, // 6. parado na tela de pagamento
    pixPendente: 90, // 7. Pix gerado e não pago
    retornoAbaFora: 15, // 8. tempo mínimo fora da aba
    intervaloEntreGatilhos: 45, // trava: mínimo entre dois gatilhos
    respostaMin: 7, respostaMax: 15, // tempo total até a 1ª resposta aparecer (lendo + digitando), cresce com o tamanho do texto
    lendoMin: 2.0, lendoMax: 4.0, // parte "lendo a mensagem" (sem indicador), dentro do tempo total
    digitandoMin: 2.0, digitandoMax: 4.5, // "Camila está digitando..." no 2º balão e nas mensagens curtas da montagem do pedido
    digitandoGatilhoMin: 1.8, digitandoGatilhoMax: 2.8, // ...nos gatilhos automáticos
    entreBaloes: 1.5, // intervalo entre 2 balões seguidos
  };

  var MENSAGENS = {
    saida_rapida: "Ei, já vai? Se for dúvida de sabor, te conto qual combina com você em 10 segundos 😊",
    inatividade: "Ficou em dúvida entre os sabores? Posso te indicar o que combina mais com o que você gosta, é bem rapidinho.",
    rolagem_profunda: "Vi que você deu uma boa olhada aqui! Quer que eu te diga por qual sabor começar?",
    indecisao_sabores: "Com 7 sabores dá dúvida mesmo 😅 É pra você experimentar ou pra surpreender alguém?",
    abandono_carrinho: "Seu pedido já tá quase pronto aqui. Ficou alguma dúvida sobre entrega, rastreio ou pagamento?",
    saida_checkout: "Antes de sair: a confirmação do Pix é na hora e você recebe o código de rastreio por e-mail quando o pedido for postado. Travou em alguma etapa? Me fala que eu te ajudo.",
    pix_pendente: "Vi que seu Pix ficou pendente. Deu algum erro pra copiar o código ou quer ajuda pra concluir?",
    retorno_aba: "Voltou! Seus sabores continuam salvos aqui. Quer ajuda pra escolher e fechar sem erro?",
  };
  // Estes ainda podem aparecer depois que o cliente conversou ou fechou o chat (uma vez cada).
  var PRIORITARIOS = { saida_checkout: 1, pix_pendente: 1 };

  var KEY = "lacre-agente-v1";
  var DEBUG = (function () {
    try { return localStorage.getItem("lacre-agente-debug") === "1" || /[?&]agente_debug=1/.test(location.search) || location.hostname === "localhost"; } catch (e) { return false; }
  })();
  var isMobile = function () { return window.matchMedia("(max-width: 640px)").matches || "ontouchstart" in window; };
  var rand = function (a, b) { return (a + Math.random() * (b - a)) * 1000; };
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  function load() {
    try { var s = JSON.parse(sessionStorage.getItem(KEY) || "null"); if (s && typeof s === "object") return s; } catch (e) {}
    return { fired: {}, last: 0, engaged: false, closed: false, msgs: [], open: false };
  }
  var state = load();
  if (!state.sid) { state.sid = "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); }
  function save() { try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }

  function cart() {
    try { var c = JSON.parse(localStorage.getItem("ps-cart-v1") || "null") || {}; return { count: (c.items || []).reduce(function (s, i) { return s + (Number(i.qty) || 0); }, 0), pix: c.pix || null }; } catch (e) { return { count: 0, pix: null }; }
  }

  // ---------- Visual ----------
  var CSS =
    ".cag{position:fixed;right:16px;bottom:var(--cag-bottom,18px);z-index:2147482000;font-family:inherit;color:#1B3B2B;transition:bottom .2s ease}" +
    ".cag *{box-sizing:border-box}" +
    ".cag-btn{position:relative;width:58px;height:58px;border-radius:50%;border:0;padding:0;cursor:pointer;background:none;box-shadow:0 8px 22px rgba(27, 59, 43,.28);display:block;margin-left:auto}" +
    ".cag-btn:focus-visible,.cag-send:focus-visible,.cag-x:focus-visible{outline:3px solid #C9A86A;outline-offset:3px}" +
    ".cag-av{display:block;width:100%;height:100%;border-radius:50%;overflow:hidden;object-fit:cover;background:#FBF9F5}" +
    ".cag-dot{position:absolute;right:2px;bottom:3px;width:13px;height:13px;border-radius:50%;background:#C9A86A;border:2px solid #FBF9F5}" +
    ".cag-pulse .cag-btn{animation:cagp 1.1s ease-out 2}" +
    "@keyframes cagp{0%{box-shadow:0 0 0 0 rgba(201, 168, 106,.45)}100%{box-shadow:0 0 0 16px rgba(201, 168, 106,0)}}" +
    ".cag-peek{position:absolute;right:0;bottom:70px;width:min(290px,calc(100vw - 32px));background:#FBF9F5;border:1px solid rgba(27, 59, 43,.12);border-radius:16px 16px 4px 16px;padding:12px 30px 12px 14px;font-size:14.5px;line-height:1.4;box-shadow:0 10px 30px rgba(27, 59, 43,.18);cursor:pointer;animation:cagu .22s ease-out}" +
    ".cag-peek b{display:block;font-size:12px;color:rgba(27, 59, 43,.62);font-weight:600;margin-bottom:3px}" +
    ".cag-peek .cag-x{position:absolute;top:4px;right:4px}" +
    ".cag-x{background:none;border:0;color:rgba(27, 59, 43,.62);font-size:22px;line-height:1;cursor:pointer;padding:4px 8px}" +
    ".cag-win{position:absolute;right:0;bottom:70px;width:min(360px,calc(100vw - 24px));height:min(520px,calc(100vh - 120px));background:#FBF9F5;border:1px solid rgba(27, 59, 43,.14);border-radius:18px;box-shadow:0 18px 50px rgba(27, 59, 43,.26);display:flex;flex-direction:column;overflow:hidden;animation:cagu .2s ease-out}" +
    ".cag-head{display:flex;align-items:center;gap:10px;padding:12px 10px 12px 14px;background:#FBF9F5;border-bottom:1px solid rgba(27, 59, 43,.12)}" +
    ".cag-head .cag-av{width:38px;height:38px;flex:0 0 38px;position:relative}" +
    ".cag-head strong{display:block;font-size:15px}.cag-head small{display:block;font-size:12px;color:rgba(27, 59, 43,.62)}" +
    ".cag-head .cag-x{margin-left:auto}" +
    ".cag-msgs{flex:1;overflow-y:auto;padding:14px 12px;display:flex;flex-direction:column;gap:8px}" +
    ".cag-b{max-width:84%;padding:9px 12px;border-radius:16px;font-size:14.5px;line-height:1.42;white-space:pre-wrap;word-wrap:break-word}" +
    ".cag-b.c{align-self:flex-start;background:#FBF9F5;border:1px solid rgba(27, 59, 43,.12);border-bottom-left-radius:4px;box-shadow:0 1px 2px rgba(27, 59, 43,.05)}" +
    ".cag-b.u{align-self:flex-end;background: #1B3B2B;color:#FBF9F5;border-bottom-right-radius:4px}" +
    ".cag-b a{color:inherit;font-weight:700}" +
    ".cag-typing{align-self:flex-start;font-size:12.5px;color:rgba(27, 59, 43,.62);padding:2px 4px}" +
    ".cag-typing i{display:inline-block;width:5px;height:5px;margin-left:3px;border-radius:50%;background:rgba(27, 59, 43,.45);animation:cagd 1s infinite}" +
    ".cag-typing i:nth-child(2){animation-delay:.15s}.cag-typing i:nth-child(3){animation-delay:.3s}" +
    "@keyframes cagd{0%,60%,100%{opacity:.3;transform:translateY(0)}30%{opacity:1;transform:translateY(-3px)}}" +
    ".cag-form{display:flex;gap:8px;padding:10px;background:#FBF9F5;border-top:1px solid rgba(27, 59, 43,.12)}" +
    ".cag-form input{flex:1;min-width:0;border:1px solid rgba(27, 59, 43,.2);border-radius:999px;padding:10px 14px;font:inherit;font-size:15px;color:#1B3B2B;background:#FBF9F5}" +
    ".cag-form input:focus{outline:none;border-color:#C9A86A}" +
    ".cag-send{border:0;border-radius:999px;background: #1B3B2B;color:#FBF9F5;font-weight:700;font-size:14px;padding:0 16px;cursor:pointer}" +
    ".cag-send:disabled{opacity:.5;cursor:default}" +
    ".cag-note{font-size:11px;color:rgba(27, 59, 43,.55);text-align:center;padding:0 10px 8px;background:#FBF9F5}" +
    ".cag-acts{align-self:flex-start;display:flex;flex-direction:column;gap:6px;max-width:90%}" +
    ".cag-act{border:1.5px solid #C9A86A;background:#FBF9F5;color:#C9A86A;border-radius:12px;padding:8px 12px;font:inherit;font-size:13.5px;font-weight:700;text-align:left;cursor:pointer;line-height:1.3}" +
    ".cag-act:hover{background:rgba(201, 168, 106,.06)}.cag-act.pri{background: #1B3B2B;color:#FBF9F5}.cag-act:disabled{opacity:.55;cursor:default}" +
    ".cag-addr{align-self:stretch;background:#FBF9F5;border:1px solid rgba(27, 59, 43,.12);border-radius:14px;padding:12px;display:grid;grid-template-columns:1fr 1fr;gap:8px}" +
    ".cag-addr label{display:block;font-size:12px;font-weight:700;color:rgba(27, 59, 43,.75);margin-bottom:3px}" +
    ".cag-addr input{width:100%;border:1px solid rgba(27, 59, 43,.2);border-radius:10px;padding:8px 10px;font:inherit;font-size:15px;color:#1B3B2B;background:#FBF9F5}" +
    ".cag-addr input:focus{outline:none;border-color:#C9A86A}.cag-addr .full{grid-column:1/-1}" +
    ".cag-addr small{grid-column:1/-1;font-size:11.5px;color:rgba(27, 59, 43,.62)}.cag-addr .err{color:#C9A86A}" +
    "@keyframes cagu{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}" +
    "@media (max-width:640px){.cag{right:12px}.cag-btn{width:52px;height:52px}.cag-peek{bottom:62px;width:min(250px,calc(100vw - 80px));font-size:14px;padding:10px 28px 10px 12px}.cag-win{bottom:62px;height:min(500px,calc(100vh - 100px))}}" +
    "@media (prefers-reduced-motion:reduce){.cag *{animation:none!important}}";

  // Foto da Camila (rosto usado com autorização). Arquivo: public/lacre/agente/camila.webp (192 × 192).
  var AVATAR = '<img class="cag-av" src="/lacre/agente/camila.webp" alt="" width="58" height="58" decoding="async">';

  var root, btn, peek, win, msgsEl, input, sendBtn, busy = false;

  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  // Links simples: /quizz, /rastreio, /meu-pedido, /garantia e o e-mail de suporte ficam clicáveis.
  function fmt(s) {
    return esc(s)
      .replace(/(^|[\s(])(\/(?:quizz|rastreio|meu-pedido|garantia|produtos|checkout))(?=[\s).,!?]|$)/g, '$1<a href="$2">$2</a>')
      .replace(/(lacre\.shop\/(?:rastreio|quizz|meu-pedido))/g, '<a href="https://www.$1">$1</a>')
      .replace(/(vendas@lacre_presentes\.shop)/g, '<a href="mailto:$1">$1</a>');
  }

  function mount() {
    if (root) return;
    var st = el("style"); st.id = "cag-style"; st.textContent = CSS; document.head.appendChild(st);
    root = el("div", "cag"); root.setAttribute("data-agente", "");
    btn = el("button", "cag-btn", AVATAR + '<span class="cag-dot" aria-hidden="true"></span>');
    btn.type = "button"; btn.setAttribute("aria-label", "Abrir conversa com a Camila, da equipe Lacrê");
    btn.addEventListener("click", function () { win ? closeChat(true) : openChat(); });
    root.appendChild(btn);
    document.body.appendChild(root);
    if (state.open) openChat();
    setInterval(placeAboveButtons, 1000);
    placeAboveButtons();
  }

  // No celular, sobe o botão se houver algo clicável no canto (barra de comprar, "Finalizar pedido"...).
  function placeAboveButtons() {
    if (!root || !btn) return;
    var off = 18;
    if (isMobile()) {
      // Barras fixas no rodapé que o botão não pode cobrir (altura em px da própria página, vale com qualquer zoom).
      var barras = [].slice.call(document.querySelectorAll(".buybar.is-visible, [data-buybar].is-visible, .psc.is-open .psc-footer, [data-sticky-cta]"));
      barras.forEach(function (el) {
        var cs = getComputedStyle(el);
        if (cs.display === "none" || cs.visibility === "hidden" || !el.offsetHeight) return;
        off = Math.max(off, el.offsetHeight + 12);
      });
    }
    root.style.setProperty("--cag-bottom", off + "px");
  }



  function addBubble(text, who) {
    if (!msgsEl) return;
    var b = el("div", "cag-b " + (who === "cliente" ? "u" : "c"), fmt(text));
    msgsEl.appendChild(b);
    msgsEl.scrollTop = msgsEl.scrollHeight;
  }
  function showTyping() {
    var t = el("div", "cag-typing", "Camila está digitando<i></i><i></i><i></i>");
    if (msgsEl) { msgsEl.appendChild(t); msgsEl.scrollTop = msgsEl.scrollHeight; }
    return t;
  }

  function openChat() {
    mount();
    hidePeek();
    if (win) return;
    state.open = true; save();
    win = el("div", "cag-win");
    win.setAttribute("role", "dialog"); win.setAttribute("aria-label", "Conversa com a Camila, da equipe Lacrê");
    win.innerHTML =
      '<div class="cag-head"><span class="cag-av">' + AVATAR + '<span class="cag-dot" aria-hidden="true"></span></span><div><strong>Camila • Equipe Lacrê</strong><small>Responde em instantes</small></div><button type="button" class="cag-x" aria-label="Fechar conversa">×</button></div>' +
      '<div class="cag-msgs" aria-live="polite"></div>' +
      '<form class="cag-form"><input type="text" maxlength="600" autocomplete="off" placeholder="Escreva sua dúvida…" aria-label="Sua mensagem"><button class="cag-send" type="submit">Enviar</button></form>' +
      '<div class="cag-note">Assistente virtual da Lacrê · equipe humana em vendas@lacrebr.shop</div>';
    root.insertBefore(win, btn);
    msgsEl = win.querySelector(".cag-msgs");
    input = win.querySelector("input");
    sendBtn = win.querySelector(".cag-send");
    win.querySelector(".cag-x").addEventListener("click", function () { closeChat(true); });
    win.querySelector("form").addEventListener("submit", function (e) { e.preventDefault(); send(); });
    if (!state.msgs.length) state.msgs.push({ autor: "camila", texto: "Oi! Sou a Camila, da equipe Lacrê. Se quiser ajuda pra escolher o sabor ou tirar dúvida de entrega, é só falar 😊" });
    state.msgs.forEach(function (m) { addBubble(m.texto, m.autor); });
    save();
    if (!isMobile()) setTimeout(function () { input && input.focus(); }, 50);
  }

  function closeChat(byUser) {
    if (win) { win.remove(); win = msgsEl = input = sendBtn = null; }
    state.open = false;
    if (byUser) state.closed = true;
    save();
  }

  function hidePeek() { if (peek) { peek.remove(); peek = null; } }

  async function send() {
    var text = (input && input.value || "").trim();
    if (!text || busy) return;
    var soCep = text.match(/^\D{0,40}(\d{5})-?(\d{3})\D{0,10}$/);
    if (soCep && (/cep/i.test(text) || text.replace(/\D/g, "").length === 8)) {
      input.value = "";
      state.engaged = true;
      addBubble(text.replace(/\d{5}-?\d{3}/, "•••••-•••"), "cliente");
      state.msgs.push({ autor: "cliente", texto: "(CEP informado)" }); save();
      await camilaDiz("Anotei seu CEP! Confere o endereço aqui e completa o número:");
      formEndereco(soCep[1] + soCep[2]);
      return;
    }
    busy = true; sendBtn.disabled = true; input.value = "";
    state.engaged = true;
    var historico = state.msgs.slice(-8);
    state.msgs.push({ autor: "cliente", texto: text }); save();
    addBubble(text, "cliente");
    var started = Date.now();
    var reqP = fetch("/api/chat-conversao", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ mensagem: text, historico: historico, paginaAtual: location.pathname, gatilhoAtivo: state.ultimoGatilho || null, sessionId: state.sid }),
    }).then(function (r) { return r.json(); }).catch(function () { return null; });
    await wait(rand(TEMPOS.lendoMin, TEMPOS.lendoMax));
    var typing = showTyping();
    var data = await reqP;
    var respostas = (data && Array.isArray(data.respostas) && data.respostas.length) ? data.respostas : ["Ops, minha conexão oscilou aqui. Pode mandar de novo? Se preferir, a equipe responde em vendas@lacrebr.shop."];
    // Tempo total da 1ª resposta entre respostaMin e respostaMax: texto curto perto de 7 s, longo perto de 15 s.
    var len1 = String(respostas[0]).length;
    var alvo = TEMPOS.respostaMin + Math.min(1, len1 / 220) * (TEMPOS.respostaMax - TEMPOS.respostaMin - 1.5) + Math.random() * 1.5;
    alvo = Math.min(TEMPOS.respostaMax, Math.max(TEMPOS.respostaMin, alvo)) * 1000;
    for (var i = 0; i < respostas.length; i++) {
      var r = String(respostas[i]);
      var tempo = Math.min(TEMPOS.digitandoMax * 1000, Math.max(TEMPOS.digitandoMin * 1000, r.length * 38));
      if (i === 0) await wait(Math.max(400, alvo - (Date.now() - started)));
      else await wait(tempo);
      if (typing.parentNode) typing.remove();
      addBubble(r, "camila");
      state.msgs.push({ autor: "camila", texto: r }); save();
      if (i < respostas.length - 1) { await wait(TEMPOS.entreBaloes * 1000); typing = showTyping(); }
    }
    if (typing.parentNode) typing.remove();
    if (data && Array.isArray(data.acoes) && data.acoes.length) renderAcoes(data.acoes);
    busy = false; if (sendBtn) sendBtn.disabled = false; if (input && !isMobile()) input.focus();
  }

  // ---------- Montagem do pedido ----------
  async function camilaDiz(texto, acoes) {
    var t = showTyping();
    await wait(Math.min(2600, Math.max(1200, texto.length * 30)));
    if (t.parentNode) t.remove();
    addBubble(texto, "camila");
    state.msgs.push({ autor: "camila", texto: texto }); save();
    if (acoes && acoes.length) renderAcoes(acoes);
  }

  function adicionarAoCarrinho(id) {
    try {
      if (window.__lacreCart && typeof window.__lacreCart.add === "function") return window.__lacreCart.add(id, 1, false) !== false;
      var c = JSON.parse(localStorage.getItem("ps-cart-v1") || "{}");
      var items = Array.isArray(c.items) ? c.items : [];
      var it = items.filter(function (x) { return x.id === id; })[0];
      if (it) it.qty = (Number(it.qty) || 0) + 1; else items.push({ id: id, qty: 1 });
      c.items = items;
      localStorage.setItem("ps-cart-v1", JSON.stringify(c));
      return true;
    } catch (e) { return false; }
  }

  function renderAcoes(acoes) {
    if (!msgsEl) return;
    var box = el("div", "cag-acts");
    acoes.slice(0, 4).forEach(function (a, i) {
      var b = el("button", "cag-act" + (i === 0 ? " pri" : ""));
      b.type = "button";
      b.textContent = a.rotulo;
      b.addEventListener("click", function () { executarAcao(a, box); });
      box.appendChild(b);
    });
    msgsEl.appendChild(box);
    msgsEl.scrollTop = msgsEl.scrollHeight;
  }

  function executarAcao(a, box) {
    if (box) box.querySelectorAll("button").forEach(function (b) { b.disabled = true; });
    state.engaged = true; save();
    if (a.tipo === "carrinho") {
      var nome = String(a.rotulo || "").replace(/^Adicionar\s+/, "").replace(/\s*\(R\$[^)]*\)\s*$/, "");
      if (adicionarAoCarrinho(a.id)) {
        log("carrinho:" + a.id);
        camilaDiz("Pronto! Coloquei " + nome + " no seu carrinho 🛒 Quer que eu te ajude com o endereço agora ou prefere ir direto pro pagamento?", [
          { tipo: "endereco", rotulo: "Preencher endereço aqui" },
          { tipo: "checkout", rotulo: "Ir para o pagamento" },
          { tipo: "abrir_carrinho", rotulo: "Ver meu carrinho" },
        ]);
      } else {
        camilaDiz("Não consegui colocar esse item agora 😕 Tenta pelo botão Comprar da página, ou me fala outro sabor.");
      }
      return;
    }
    if (a.tipo === "endereco") { formEndereco(); return; }
    if (a.tipo === "abrir_carrinho") {
      if (window.__lacreCart && typeof window.__lacreCart.open === "function") { closeChat(false); window.__lacreCart.open(); }
      else location.href = "/checkout";
      return;
    }
    if (a.tipo === "checkout") { closeChat(false); location.href = "/checkout"; }
  }

  var FORM_KEY = "ps-checkout-form-v1";
  function formSalvo() { try { return JSON.parse(sessionStorage.getItem(FORM_KEY) || "{}") || {}; } catch (e) { return {}; } }
  var maskCep = function (v) { var d = String(v || "").replace(/\D/g, "").slice(0, 8); return d.length > 5 ? d.slice(0, 5) + "-" + d.slice(5) : d; };

  // Endereço preenchido aqui fica só neste navegador (o mesmo lugar que o checkout usa) e não vai para o histórico do chat.
  function formEndereco(cepInicial) {
    if (!msgsEl) return;
    var f = formSalvo();
    var box = el("form", "cag-addr");
    box.setAttribute("novalidate", "");
    box.innerHTML =
      '<div><label for="cag-cep">CEP</label><input id="cag-cep" inputmode="numeric" autocomplete="postal-code" placeholder="00000-000"></div>' +
      '<div><label for="cag-num">Número</label><input id="cag-num" autocomplete="address-line2" placeholder="123"></div>' +
      '<div class="full"><label for="cag-rua">Rua / Avenida</label><input id="cag-rua" autocomplete="address-line1"></div>' +
      '<div><label for="cag-bairro">Bairro</label><input id="cag-bairro"></div>' +
      '<div><label for="cag-comp">Complemento</label><input id="cag-comp" placeholder="Opcional"></div>' +
      '<div><label for="cag-cidade">Cidade</label><input id="cag-cidade" autocomplete="address-level2"></div>' +
      '<div><label for="cag-uf">UF</label><input id="cag-uf" maxlength="2" autocomplete="address-level1"></div>' +
      '<small class="cag-msg">Digite o CEP que eu completo a rua pra você.</small>' +
      '<button type="submit" class="cag-act pri full">Salvar endereço</button>';
    msgsEl.appendChild(box);
    msgsEl.scrollTop = msgsEl.scrollHeight;
    var $ = function (id) { return box.querySelector("#" + id); };
    $("cag-cep").value = maskCep(cepInicial || f.zipcode || "");
    $("cag-num").value = f.number || ""; $("cag-rua").value = f.street || ""; $("cag-bairro").value = f.district || "";
    $("cag-comp").value = f.complement || ""; $("cag-cidade").value = f.city || ""; $("cag-uf").value = f.state || "";
    var msg = box.querySelector(".cag-msg");
    var ultimo = "";
    async function buscar() {
      var d = $("cag-cep").value.replace(/\D/g, "");
      if (d.length !== 8 || d === ultimo) return;
      ultimo = d;
      msg.className = "cag-msg"; msg.textContent = "Buscando seu CEP…";
      try {
        var r = await fetch("https://viacep.com.br/ws/" + d + "/json/").then(function (x) { return x.json(); });
        if (!r || r.erro) { msg.className = "cag-msg err"; msg.textContent = "Não achei esse CEP. Confere os números ou preenche a rua à mão."; return; }
        if (r.logradouro) $("cag-rua").value = r.logradouro;
        if (r.bairro) $("cag-bairro").value = r.bairro;
        $("cag-cidade").value = r.localidade || ""; $("cag-uf").value = r.uf || "";
        msg.className = "cag-msg"; msg.textContent = "Achei! Agora só falta o número.";
        (r.logradouro ? $("cag-num") : $("cag-rua")).focus();
      } catch (e) { msg.className = "cag-msg"; msg.textContent = "Não consegui buscar agora, mas pode preencher à mão."; }
    }
    $("cag-cep").addEventListener("input", function () { this.value = maskCep(this.value); buscar(); });
    if ($("cag-cep").value.length === 9) buscar(); else setTimeout(function () { $("cag-cep").focus(); }, 30);
    box.addEventListener("submit", function (e) {
      e.preventDefault();
      var dados = { zipcode: maskCep($("cag-cep").value), street: $("cag-rua").value.trim(), number: $("cag-num").value.trim(), complement: $("cag-comp").value.trim(), district: $("cag-bairro").value.trim(), city: $("cag-cidade").value.trim(), state: $("cag-uf").value.trim().toUpperCase().slice(0, 2) };
      var falta = [];
      if (dados.zipcode.length !== 9) falta.push("CEP");
      if (!dados.street) falta.push("rua");
      if (!dados.number) falta.push("número");
      if (!dados.city || !dados.state) falta.push("cidade/UF");
      if (falta.length) { msg.className = "cag-msg err"; msg.textContent = "Falta: " + falta.join(", ") + "."; return; }
      try {
        sessionStorage.setItem(FORM_KEY, JSON.stringify(Object.assign(formSalvo(), dados)));
        var c = JSON.parse(localStorage.getItem("ps-cart-v1") || "{}");
        c.cep = dados.zipcode.replace(/\D/g, "");
        localStorage.setItem("ps-cart-v1", JSON.stringify(c));
      } catch (err) {}
      box.querySelectorAll("input,button").forEach(function (x) { x.disabled = true; });
      log("endereco_salvo");
      var temItens = cart().count > 0;
      camilaDiz(
        temItens
          ? "Endereço salvo ✅ No pagamento já vai estar tudo preenchido, só falta seu nome, e-mail, CPF e celular. Aí é escolher Pix ou cartão."
          : "Endereço salvo ✅ Agora me diz o que você quer levar que eu monto o carrinho, ou escolhe um kit:",
        temItens
          ? [{ tipo: "checkout", rotulo: "Ir para o pagamento" }]
          : [{ tipo: "carrinho", id: "kit-trio-favoritos", rotulo: "Adicionar Trio Favoritos (R$ 96,90)" }, { tipo: "carrinho", id: "kit-presente", rotulo: "Adicionar Kit Presente (R$ 96,90)" }]
      );
    });
  }

  // ---------- Gatilhos ----------
  function log(n) { if (DEBUG) console.info("[Agente Gatilho]: " + n); }

  function podeDisparar(nome) {
    if (state.fired[nome]) return false;
    if (win) return false;
    if (document.querySelector(".cx-exit-bg")) return false; // a oferta de saída está na tela
    if ((state.engaged || state.closed) && !PRIORITARIOS[nome]) return false;
    if (Date.now() - (state.last || 0) < TEMPOS.intervaloEntreGatilhos * 1000) return false;
    return true;
  }

  async function disparar(nome, forcar) {
    if (!forcar && !podeDisparar(nome)) return false;
    var texto = MENSAGENS[nome]; if (!texto) return false;
    state.fired[nome] = true; state.last = Date.now(); state.ultimoGatilho = nome; save();
    log(nome);
    mount();
    hidePeek();
    root.classList.remove("cag-pulse"); void root.offsetWidth; root.classList.add("cag-pulse");
    peek = el("div", "cag-peek", '<b>Camila • Equipe Lacrê</b><span class="cag-typing" style="padding:0">digitando<i></i><i></i><i></i></span><button type="button" class="cag-x" aria-label="Fechar mensagem">×</button>');
    root.insertBefore(peek, btn);
    peek.querySelector(".cag-x").addEventListener("click", function (e) { e.stopPropagation(); hidePeek(); state.closed = true; save(); });
    await wait(rand(TEMPOS.digitandoGatilhoMin, TEMPOS.digitandoGatilhoMax));
    if (!peek) return true;
    peek.querySelector(".cag-typing").outerHTML = "<span>" + fmt(texto) + "</span>";
    state.msgs.push({ autor: "camila", texto: texto }); save();
    peek.addEventListener("click", function () { openChat(); });
    // no celular o balão some sozinho depois de um tempo para não ficar em cima da página (a mensagem continua no chat)
    if (window.innerWidth < 640) { var este = peek; setTimeout(function () { if (peek === este) hidePeek(); }, 12000); }
    return true;
  }

  var page = {
    venda: path === "/" || /^\/(produto|produtos|quizz)(\/|$)/.test(path) || /\.html$/.test(path) && !/rastreio/.test(path),
    checkout: /^\/checkout(\/|$)/.test(path),
    pix: /^\/pix-gerado(\/|$)/.test(path),
  };
  var t0 = Date.now();
  var lastActivity = Date.now();
  var cartAtStart = cart().count;

  // 1. Saída rápida (primeiros segundos)
  document.addEventListener("mouseout", function (e) {
    if (e.relatedTarget || e.clientY > 10) return;
    if (page.checkout || page.pix) { disparar("saida_checkout"); return; }
    if (Date.now() - t0 > TEMPOS.saidaRapidaJanela * 1000) return;
    setTimeout(function () { disparar("saida_rapida"); }, 450); // deixa a oferta de saída aparecer primeiro, se for o caso
  });

  // 7 e 8. Volta para a aba
  var hiddenAt = 0;
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    var fora = hiddenAt ? Date.now() - hiddenAt : 0;
    var c = cart();
    if (c.pix && (page.pix || page.checkout) && fora > 3000) { disparar("pix_pendente"); return; }
    if (isMobile() && hiddenAt - t0 < TEMPOS.saidaRapidaJanela * 1000 && fora > 1500 && !page.checkout && !page.pix) { disparar("saida_rapida"); return; }
    if (fora >= TEMPOS.retornoAbaFora * 1000) disparar("retorno_aba");
  });

  // 2 e 6. Inatividade
  ["mousemove", "scroll", "touchstart", "keydown", "click"].forEach(function (ev) {
    window.addEventListener(ev, function () { lastActivity = Date.now(); }, { passive: true });
  });

  // 3. Rolagem profunda
  var deepSince = 0;
  // 4. Indecisão entre sabores
  var SABORES = ["ao leite", "branco zero", "preto zero", "branco", "rubi", "limao", "70% cacau"];
  var trocas = [];
  var ultimoSabor = null;
  document.addEventListener("click", function (e) {
    var alvo = e.target && e.target.closest && e.target.closest("button,label,a,[role=radio],[role=option],[data-flavor]");
    if (!alvo || (root && root.contains(alvo))) return;
    var txt = (alvo.getAttribute("data-flavor") || alvo.getAttribute("aria-label") || alvo.textContent || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
    if (txt.length > 60) return;
    var sabor = SABORES.filter(function (s) { return txt.indexOf(s) !== -1; })[0];
    if (!sabor || /comprar|adicionar|carrinho/.test(txt)) return;
    if (sabor !== ultimoSabor) {
      if (ultimoSabor) trocas.push(Date.now());
      ultimoSabor = sabor;
    }
    var agora = Date.now();
    trocas = trocas.filter(function (t) { return agora - t < TEMPOS.indecisaoJanela * 1000; });
    if (trocas.length >= TEMPOS.indecisaoTrocas && cart().count <= cartAtStart) disparar("indecisao_sabores");
  }, true);

  // 5. Carrinho parado
  var cartOpenSince = 0;
  var pixSince = cart().pix ? Date.now() : 0;

  setInterval(function () {
    var agora = Date.now();
    var c = cart();
    if (c.count > cartAtStart) { deepSince = 0; trocas = []; }

    if (page.venda && agora - lastActivity >= TEMPOS.inatividade * 1000 && c.count <= cartAtStart) disparar("inatividade");

    if (page.venda) {
      var doc = document.documentElement;
      var lido = (window.scrollY + window.innerHeight) / Math.max(1, doc.scrollHeight) * 100;
      if (lido >= TEMPOS.rolagemPercentual && c.count <= cartAtStart) {
        if (!deepSince) deepSince = agora;
        if (agora - deepSince >= TEMPOS.rolagemParado * 1000) disparar("rolagem_profunda");
      }
    }

    var gaveta = document.querySelector(".psc.is-open");
    if (!page.checkout && !page.pix && gaveta && c.count > 0) {
      if (!cartOpenSince) cartOpenSince = agora;
      if (agora - cartOpenSince >= TEMPOS.carrinhoParado * 1000) disparar("abandono_carrinho");
    } else cartOpenSince = 0;

    if (page.checkout && !c.pix && agora - lastActivity >= TEMPOS.checkoutInativo * 1000) disparar("saida_checkout");

    if (c.pix && (page.pix || page.checkout)) {
      if (!pixSince) pixSince = agora;
      if (agora - pixSince >= TEMPOS.pixPendente * 1000) disparar("pix_pendente");
    } else pixSince = 0;
  }, 1000);

  window.lacreAgente = {
    gatilho: function (nome) { return disparar(nome, true); },
    abrir: openChat,
    reset: function () { state = { fired: {}, last: 0, engaged: false, closed: false, msgs: [], open: false, sid: state.sid }; save(); closeChat(false); hidePeek(); },
    tempos: TEMPOS,
    estado: function () { return JSON.parse(JSON.stringify(state)); },
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
})();
