/* Pixel do X para lacrebr.shop
   1) Preencha PIXEL_ID e os IDs dos eventos (formato tw-xxxxx-xxxxx).
   2) Carregue este arquivo em todas as páginas, inclusive checkout e confirmação.
   Evento sem ID preenchido é ignorado. */
(function () {
  var PIXEL_ID = 'roilv';
  var EVENTOS = {
    contentView: '',
    addToCart: 'tw-roilv-roimp',
    checkout: 'tw-roilv-roimt',
    paymentInfo: 'tw-roilv-roimr',
    purchase: 'tw-roilv-roims',
    lead: ''
  };

  if (!PIXEL_ID) return console.warn('[X Pixel] preencha o PIXEL_ID');

  !function(e,t,n,s,u,a){e.twq||(s=e.twq=function(){s.exe?s.exe.apply(s,arguments):s.queue.push(arguments);},
  s.version='1.1',s.queue=[],u=t.createElement(n),u.async=!0,u.src='https://static.ads-twitter.com/uwt.js',
  a=t.getElementsByTagName(n)[0],a.parentNode.insertBefore(u,a))}(window,document,'script');
  twq('config', PIXEL_ID); // já registra a visita

  function track(nome, dados) {
    if (EVENTOS[nome]) twq('event', EVENTOS[nome], dados || {});
  }

  // Compra: chamar SOMENTE com o pagamento confirmado (Pix pago ou cartão aprovado)
  // window.lacreX('purchase', { value: 68.19, currency: 'BRL', conversion_id: 'PEDIDO123' })
  window.lacreX = function (nome, dados) {
    if (nome === 'purchase') {
      if (!dados || !dados.conversion_id) return console.warn('[X Pixel] compra sem número do pedido');
      var chave = 'x_compra_' + dados.conversion_id;
      try {
        if (localStorage.getItem(chave)) return;
        localStorage.setItem(chave, '1');
      } catch (e) {}
    }
    track(nome, dados);
  };

  // Cliques em "Comprar agora" e "Adicionar"
  document.addEventListener('click', function (ev) {
    var el = ev.target.closest && ev.target.closest('button, a');
    if (!el) return;
    var texto = (el.textContent || '').trim().toLowerCase();
    if (texto === 'comprar agora' || texto === 'adicionar') track('addToCart');
  }, true);

  // Visualização de produto e início de checkout (inclui navegação sem recarregar)
  var ultima = '';
  function verPagina() {
    var p = location.pathname;
    if (p === ultima) return;
    ultima = p;
    if (p === '/' || p.indexOf('/produtos') === 0) track('contentView');
    if (p.indexOf('checkout') !== -1) track('checkout'); // confira o caminho do seu checkout
  }
  verPagina();
  setInterval(verPagina, 800);
})();
