/* Kumbu24 Mobile: guided tours. Highlights where to tap, shows a numbered progress bar,
   and advances by itself when the person does the action. */
(function () {
  'use strict';

  function norm(s) { return (s || '').replace(/ /g, ' ').replace(/\s+/g, ' ').trim(); }

  window.K24Guide = function (app, cfg) {
    var phone = cfg.phone, root = cfg.appEl, side = cfg.side, listEl = cfg.listEl;

    // ---- lookups inside the app ----
    function q(sel) { return root.querySelector(sel); }
    function qa(sel) { return Array.prototype.slice.call(root.querySelectorAll(sel)); }
    function btn(re) { return qa('button').filter(function (b) { return re.test(norm(b.textContent)); })[0]; }
    function txt(sel, re) { return qa(sel).filter(function (e) { return re.test(norm(e.textContent)); })[0]; }
    function box(el, r) { return el ? el.closest('div[style*="border-radius: ' + r + 'px"]') : null; }
    function parent(el) { return el ? el.parentElement : null; }
    function sources() { return qa('button[aria-pressed]').filter(function (b) { return /KWiK|Multicaixa|Carteira/.test(b.textContent); }); }
    function screenIs(name) { return function (c) { return c.screen === name; }; }

    var TOURS = {
      registo: {
        name: 'Abrir conta', start: 'welcome',
        introTitle: 'Visita guiada: abrir conta',
        introBody: 'Em 15 passos, veja como a Dona Rosa abre conta só com o BI e fica pronta para o primeiro kumbu. Toque sempre na zona destacada a amarelo.',
        endTitle: 'Registo concluído',
        endBody: 'A Dona Rosa já tem conta, Cofre e limite para o primeiro kumbu. Quer ver agora como se pede um kumbu?',
        next: 'kumbu', nextLabel: 'Pedir um kumbu',
        steps: [
          { s: ['welcome'], t: 'Comece aqui', b: 'Toque em Começar para iniciar o registo.', el: function () { return btn(/^Começar$/); }, done: screenIs('telefone') },
          { s: ['telefone'], t: 'Número de telemóvel', b: 'O número já está preenchido. Toque em Enviar código.', el: function () { return btn(/^Enviar código$/); }, done: screenIs('otp') },
          { s: ['otp'], t: 'Código por SMS', b: 'O código preenche-se sozinho. Toque em Confirmar.', el: function () { return btn(/^Confirmar$/); }, done: screenIs('ramo') },
          { s: ['ramo'], t: 'Cliente novo', b: 'Escolha Não, quero abrir conta. A conta abre só com o BI, sem ir ao balcão.', el: function () { return btn(/quero abrir conta/); }, done: screenIs('bi') },
          { s: ['bi'], t: 'Fotografar o BI', b: 'Toque no botão para fotografar a frente, depois o verso, e por fim em Continuar.', el: function () { return btn(/^(Fotografar a frente|Fotografar o verso|Continuar)$/); }, done: screenIs('bi_dados') },
          { s: ['bi_dados'], t: 'Confirmar os dados', b: 'Os dados vêm do BI, não é preciso escrever. Toque em Os dados estão certos.', el: function () { return btn(/^Os dados estão certos$/); }, done: screenIs('selfie') },
          { s: ['selfie'], t: 'Selfie', b: 'Toque em Tirar selfie e depois em Continuar.', el: function () { return btn(/^(Tirar selfie|Continuar)$/); }, done: screenIs('vendas') },
          { s: ['vendas'], t: 'Onde recebe as vendas', b: 'Toque em cada forma como recebe dinheiro dos clientes. São estas vendas que pagam o kumbu às 18:00.', el: sources, manual: true },
          { s: ['vendas'], t: 'Continuar', b: 'Toque em Continuar.', el: function () { return btn(/^Continuar$/); }, done: screenIs('consent') },
          { s: ['consent'], t: 'Autorizações', b: 'Ative os três interruptores obrigatórios. O quarto, de SMS, é opcional.', el: function () { return qa('button[aria-pressed]').slice(0, 3).map(function (b) { return box(b, 16); }); }, done: function (c) { var x = c.state.cs || {}; return !!(x.circ && x.vendas && x.debito); } },
          { s: ['consent'], t: 'Aceitar', b: 'Toque em Aceitar e continuar.', el: function () { return btn(/^Aceitar e continuar$/); }, done: screenIs('cofre_setup') },
          { s: ['cofre_setup'], t: 'Cofre e Bolso', b: 'Arraste as barras para escolher quanto de cada venda vai para o Cofre (poupança e garantia) e para o Bolso (dinheiro da casa).', el: function () { return qa('input[type=range]').map(function (i) { return box(i, 16); }); }, manual: true },
          { s: ['cofre_setup'], t: 'Primeiro depósito', b: 'Escolha quanto deposita já no Cofre. É isso que define o limite do primeiro kumbu.', el: function () { return parent(btn(/^Depois$/)); }, manual: true },
          { s: ['cofre_setup'], t: 'Concluir', b: 'Toque em Concluir registo.', el: function () { return btn(/^Concluir registo$/); }, done: screenIs('pronto') },
          { s: ['pronto'], t: 'Pronto', b: 'Veja o nível, o limite e o juro. Toque em Ir para o início.', el: function () { return btn(/^Ir para o início$/); }, done: screenIs('home') }
        ]
      },
      kumbu: {
        name: 'Pedir um kumbu', start: 'home',
        introTitle: 'Visita guiada: pedir um kumbu',
        introBody: 'Em 13 passos: escolher o montante, aceitar as condições, receber o dinheiro e pagar às 18:00 com as vendas. Toque sempre na zona destacada a amarelo.',
        endTitle: 'Visita concluída',
        endBody: 'Foi assim o dia da Dona Rosa: kumbu de manhã, vendas à tarde, poupança todos os dias.',
        next: 'registo', nextLabel: 'Abrir conta',
        steps: [
          { s: ['home'], t: 'Quanto pode pedir', b: 'Este é o limite de hoje, já com o juro em kwanzas.', el: function () { return parent(txt('span', /^Pode pedir hoje até$/)); }, manual: true },
          { s: ['home'], t: 'Pedir kumbu', b: 'Toque em Pedir kumbu.', el: function () { return btn(/^Pedir kumbu$/); }, done: screenIs('pedir') },
          { s: ['pedir'], t: 'Escolher o montante', b: 'Toque num valor ou arraste a barra para escolher quanto precisa hoje.', el: function () { return [q('input[type=range]'), parent(btn(/^10 000$/))]; }, manual: true },
          { s: ['pedir'], t: 'O custo do dia', b: 'O juro, o total a pagar às 18:00 e a parte cativa no Cofre mudam com o montante.', el: function () { return box(txt('span', /^Juro do dia$/), 18); }, manual: true },
          { s: ['pedir'], t: 'Continuar', b: 'Toque em Ver o custo total.', el: function () { return btn(/^Ver o custo total$/); }, done: screenIs('fti') },
          { s: ['fti'], t: 'As condições', b: 'Tudo o que vai pagar, antes de aceitar: juro, TANB, TAEG, garantia e livre revogação.', el: function () { return box(txt('span', /^Comissão de abertura$/), 18); }, manual: true },
          { s: ['fti'], t: 'Aceitar as condições', b: 'Marque que leu a ficha de informação.', el: function () { var c = q('input[type=checkbox]'); return c ? c.closest('label') : null; }, done: function (c) { return !!c.state.ftiOk; } },
          { s: ['fti'], t: 'Pedir', b: 'Toque em Aceitar e pedir.', el: function () { return btn(/^Aceitar e pedir/); }, done: screenIs('pin_kumbu') },
          { s: ['pin_kumbu'], t: 'Assinar com PIN', b: 'Escreva quatro números quaisquer para assinar o contrato do dia.', el: function () { return parent(q('button[aria-label="Número 1"]')); }, done: screenIs('recebido') },
          { s: ['recebido'], t: 'Dinheiro na conta', b: 'O kumbu já está na conta para comprar o stock. Toque em Ver o meu dia.', el: function () { return btn(/^Ver o meu dia$/); }, done: screenIs('dia') },
          { s: ['dia'], t: 'Vender', b: 'Toque em Chega uma venda várias vezes, até o kumbu ficar coberto. Veja o Cofre e o Bolso a crescer.', el: function () { return btn(/^Chega uma venda$/); }, done: function () { return /Coberto\. Às 18:00/.test(norm(root.textContent)); } },
          { s: ['dia'], t: 'Fim do dia', b: 'Toque em Avançar para as 18:00.', el: function () { return btn(/^Avançar para as 18:00$/); }, done: function (c) { return c.screen === 'pago' || c.screen === 'fraco'; } },
          { s: ['pago', 'fraco'], t: 'Pago às 18:00', b: 'O kumbu pagou-se sozinho com as vendas e o Cofre cresceu. Toque no botão para voltar ao início.', el: function () { return btn(/^(Voltar ao início|Entendi)$/); }, done: screenIs('home') }
        ]
      }
    };

    // ---- overlay ----
    var layer = document.createElement('div');
    layer.className = 'g-layer';
    layer.hidden = true;
    layer.innerHTML =
      '<div class="g-ring" aria-hidden="true"></div>' +
      '<div class="g-card" role="dialog" aria-modal="false" aria-labelledby="g-title">' +
      '<span class="g-arrow" aria-hidden="true"></span>' +
      '<div class="g-dots" aria-hidden="true"></div>' +
      '<p class="g-count"></p><h3 class="g-title" id="g-title"></h3><p class="g-body"></p>' +
      '<div class="g-actions"></div></div>';
    phone.appendChild(layer);
    var ring = layer.querySelector('.g-ring'), card = layer.querySelector('.g-card'), arrow = layer.querySelector('.g-arrow');
    var dotsEl = layer.querySelector('.g-dots'), countEl = layer.querySelector('.g-count');
    var titleEl = layer.querySelector('.g-title'), bodyEl = layer.querySelector('.g-body'), actions = layer.querySelector('.g-actions');

    var tour = null, key = null, idx = 0, mode = 'off', moved = false, lastActionsKey = '';

    function ctx() { return { screen: app.screen(), state: app.state() }; }
    function firstStepFor(screen) {
      for (var i = 0; i < tour.steps.length; i++) if (tour.steps[i].s.indexOf(screen) >= 0) return i;
      return -1;
    }

    function check(depth) {
      if (!tour || mode === 'off') return;
      var c = ctx();
      if (mode === 'step') {
        var st = tour.steps[idx];
        if (!st.manual && st.done && st.done(c)) { go(idx + 1); if ((depth || 0) < 3) check((depth || 0) + 1); return; }
        if (st.s.indexOf(c.screen) < 0) {
          var j = firstStepFor(c.screen);
          if (j >= 0) { idx = j; moved = true; } else { mode = 'lost'; }
        }
      } else if (mode === 'lost') {
        var k = firstStepFor(c.screen);
        if (k >= 0) { mode = 'step'; idx = k; moved = true; }
      }
      paint();
    }

    function go(i) {
      if (i >= tour.steps.length) { mode = 'end'; } else { mode = 'step'; idx = i; }
      moved = true;
      paint();
    }

    function button(label, cls, fn) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = cls; b.textContent = label;
      b.addEventListener('click', fn);
      return b;
    }
    function setActions(list, sig) {
      if (sig === lastActionsKey) return;
      lastActionsKey = sig;
      actions.innerHTML = '';
      list.forEach(function (b) { actions.appendChild(b); });
    }

    function renderDots(n, cur, allDone) {
      var html = '';
      for (var i = 0; i < n; i++) {
        var cls = allDone || i < cur ? 'done' : (i === cur ? 'cur' : '');
        if (i > 0) html += '<span class="g-line ' + (allDone || i <= cur ? 'done' : '') + '"></span>';
        html += '<span class="g-dot ' + cls + '">' + (i + 1) + '</span>';
      }
      dotsEl.innerHTML = html;
    }

    function renderList() {
      if (!listEl) return;
      if (!tour || mode === 'off' || mode === 'choose') { listEl.hidden = true; if (side) side.classList.remove('touring'); return; }
      listEl.hidden = false;
      if (side) side.classList.add('touring');
      var html = '<li class="g-list-h">' + tour.introTitle + '</li>';
      tour.steps.forEach(function (st, i) {
        var cls = mode === 'end' || (mode === 'step' && i < idx) ? 'done' : (mode === 'step' && i === idx ? 'cur' : '');
        html += '<li class="' + cls + '"><span>' + (i + 1) + '</span>' + st.t + '</li>';
      });
      listEl.innerHTML = html;
    }

    function rectOf(el) {
      var els = (Array.isArray(el) ? el : [el]).filter(Boolean);
      if (!els.length) return null;
      var r = null;
      els.forEach(function (e) {
        var b = e.getBoundingClientRect();
        if (!b.width && !b.height) return;
        r = r ? { left: Math.min(r.left, b.left), top: Math.min(r.top, b.top), right: Math.max(r.right, b.right), bottom: Math.max(r.bottom, b.bottom) }
              : { left: b.left, top: b.top, right: b.right, bottom: b.bottom };
      });
      return r;
    }

    function paint() {
      if (!tour || mode === 'off') { layer.hidden = true; renderList(); return; }
      layer.hidden = false;
      var n = tour.steps.length, st = mode === 'step' ? tour.steps[idx] : null, target = null;
      layer.classList.toggle('block', mode !== 'step');

      if (mode === 'choose') {
        dotsEl.innerHTML = '';
        countEl.textContent = 'Visita guiada';
        titleEl.textContent = 'Bem-vindo ao Kumbu24';
        bodyEl.textContent = 'Quer que lhe mostremos, passo a passo, onde tocar?';
        setActions([
          button('Abrir conta', 'g-next', function () { start('registo'); }),
          button('Pedir um kumbu', 'g-next', function () { start('kumbu'); }),
          button('Explorar sozinho', 'g-exit', stop)
        ], 'choose');
      } else if (mode === 'intro') {
        renderDots(n, -1, false);
        countEl.textContent = n + ' passos';
        titleEl.textContent = tour.introTitle;
        bodyEl.textContent = tour.introBody;
        setActions([button('Sair', 'g-exit', stop), button('Começar a visita', 'g-next', function () { go(0); })], 'intro' + key);
      } else if (mode === 'end') {
        renderDots(n, n, true);
        countEl.textContent = 'Concluído';
        titleEl.textContent = tour.endTitle;
        bodyEl.textContent = tour.endBody;
        setActions([button('Fechar', 'g-exit', stop), button(tour.nextLabel, 'g-next', function () { start(tour.next); })], 'end' + key);
      } else if (mode === 'lost') {
        renderDots(n, idx, false);
        countEl.textContent = 'Fora do percurso';
        titleEl.textContent = 'Está a explorar outro ecrã';
        bodyEl.textContent = 'Pode continuar a explorar ou voltar ao início da visita guiada.';
        setActions([button('Sair do guia', 'g-exit', stop), button('Voltar à visita', 'g-next', function () { start(key); })], 'lost' + key);
      } else {
        renderDots(n, idx, false);
        countEl.textContent = 'Passo ' + (idx + 1) + ' de ' + n + (st.manual ? '' : ' · toque na zona destacada');
        titleEl.textContent = st.t;
        bodyEl.textContent = st.b;
        var acts = [button('Sair do guia', 'g-exit', stop)];
        if (st.manual) acts.push(button('Seguinte', 'g-next', function () { go(idx + 1); }));
        setActions(acts, 'step' + key + idx);
        target = st.el();
      }
      renderList();
      place(target);
    }

    function place(target) {
      var pr = phone.getBoundingClientRect();
      var z = pr.width / (phone.offsetWidth || pr.width) || 1;
      var W = phone.clientWidth, H = phone.clientHeight;
      var r = target ? rectOf(target) : null;

      if (r && moved) {
        var one = Array.isArray(target) ? target.filter(Boolean)[0] : target;
        var scroller = root.querySelector('[data-scroll]');
        if (one && scroller && scroller.contains(one)) {
          var sr = scroller.getBoundingClientRect();
          var mid = ((r.top + r.bottom) / 2 - sr.top) / z;
          var want = scroller.scrollTop + mid - scroller.clientHeight * 0.42;
          scroller.scrollTo({ top: Math.max(0, want), behavior: 'smooth' });
        }
      }
      moved = false;

      var ch = card.offsetHeight;
      if (!r) {
        ring.style.display = 'none';
        card.style.top = Math.max(12, (H - ch) / 2) + 'px';
        arrow.style.display = 'none';
        return;
      }
      var pad = 6;
      var x1 = (r.left - pr.left) / z - pad, y1 = (r.top - pr.top) / z - pad;
      var x2 = (r.right - pr.left) / z + pad, y2 = (r.bottom - pr.top) / z + pad;
      ring.style.display = 'block';
      ring.style.left = x1 + 'px'; ring.style.top = y1 + 'px';
      ring.style.width = (x2 - x1) + 'px'; ring.style.height = (y2 - y1) + 'px';

      var below = (y1 + y2) / 2 < H / 2;
      var top = below ? y2 + 14 : y1 - 14 - ch;
      top = Math.min(Math.max(12, top), H - ch - 12);
      card.style.top = top + 'px';
      var overlaps = top < y2 && top + ch > y1;
      arrow.style.display = overlaps ? 'none' : 'block';
      var cx = Math.min(Math.max((x1 + x2) / 2 - 12 - 7, 18), W - 24 - 32);
      arrow.style.left = cx + 'px';
      arrow.style.top = below ? '-7px' : 'auto';
      arrow.style.bottom = below ? 'auto' : '-7px';
    }

    function start(name) {
      key = name; tour = TOURS[name]; idx = 0; mode = 'intro'; lastActionsKey = '';
      app.restart(tour.start);
      paint();
    }
    function choose() { tour = TOURS.registo; key = null; mode = 'choose'; lastActionsKey = ''; paint(); }
    function stop() { mode = 'off'; tour = null; key = null; lastActionsKey = ''; paint(); }

    app.onDraw(function () { check(0); });
    var scroller = function () { if (tour && mode !== 'off') place(mode === 'step' ? tour.steps[idx].el() : null); };
    root.addEventListener('scroll', scroller, true);
    window.addEventListener('resize', scroller);

    return { start: start, choose: choose, stop: stop };
  };
})();
