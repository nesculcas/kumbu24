/* Kumbu24 Mobile: guided tours and automated scenarios.
   Guided: highlights where to tap, shows numbered progress, advances when the person acts.
   Automated: plays the same scenario by itself, with a visible tap, pause and stop. */
(function () {
  'use strict';

  function norm(s) { return (s || '').replace(/ /g, ' ').replace(/\s+/g, ' ').trim(); }
  var PLAY_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" style="flex-shrink:0"><path d="M7 4.5v15l12-7.5z" fill="currentColor"/></svg>';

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
    function covered() { return /Coberto\. Às 18:00/.test(norm(root.textContent)); }

    // ---- automated actions ----
    var run = null; // { stopped, paused }
    function alive(r) { return r && run === r && !r.stopped; }
    function sleep(ms) {
      var r = run;
      return new Promise(function (res) {
        var left = ms;
        (function tick() {
          if (!alive(r)) return res();
          if (r.paused) return setTimeout(tick, 120);
          left -= 60;
          if (left <= 0) return res();
          setTimeout(tick, 60);
        })();
      });
    }
    function showTap(el) {
      var pr = phone.getBoundingClientRect(), z = pr.width / (phone.offsetWidth || pr.width) || 1;
      var b = el.getBoundingClientRect();
      var dot = document.createElement('span');
      dot.className = 'g-tap';
      dot.style.left = ((b.left + b.right) / 2 - pr.left) / z + 'px';
      dot.style.top = ((b.top + b.bottom) / 2 - pr.top) / z + 'px';
      layer.appendChild(dot);
      setTimeout(function () { dot.remove(); }, 700);
    }
    async function tapEl(el) {
      if (!el || !alive(run)) return;
      showTap(el);
      await sleep(380);
      if (alive(run)) el.click();
      await sleep(250);
    }
    function tapBtn(re) { return tapEl(btn(re)); }
    function setVal(input, v) {
      var setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      setter.call(input, String(v));
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    async function slide(getInput, to) {
      var input = getInput();
      if (!input) return;
      showTap(input);
      var v = +input.value;
      while (alive(run) && v !== to) {
        v += to > v ? 1 : -1;
        input = getInput();
        if (!input) return;
        setVal(input, v);
        await sleep(170);
      }
      await sleep(200);
    }

    var TOURS = {
      registo: {
        name: 'Abrir conta', start: 'welcome',
        introTitle: 'Abrir conta',
        introBody: 'Em 15 passos, veja como a Dona Rosa abre conta só com o BI e fica pronta para o primeiro kumbu.',
        endTitle: 'Registo concluído',
        endBody: 'A Dona Rosa já tem conta, Cofre e limite para o primeiro kumbu.',
        next: 'kumbu', nextLabel: 'Pedir um kumbu',
        steps: [
          { s: ['welcome'], t: 'Comece aqui', b: 'Toque em Começar para iniciar o registo.', el: function () { return btn(/^Começar$/); }, done: screenIs('telefone'),
            auto: function () { return tapBtn(/^Começar$/); } },
          { s: ['telefone'], t: 'Número de telemóvel', b: 'O número já está preenchido. Toque em Enviar código.', el: function () { return btn(/^Enviar código$/); }, done: screenIs('otp'),
            auto: function () { return tapBtn(/^Enviar código$/); } },
          { s: ['otp'], t: 'Código por SMS', b: 'O código preenche-se sozinho. Toque em Confirmar.', el: function () { return btn(/^Confirmar$/); }, done: screenIs('ramo'),
            auto: function () { return tapBtn(/^Confirmar$/); } },
          { s: ['ramo'], t: 'Cliente novo', b: 'Escolha Não, quero abrir conta. A conta abre só com o BI, sem ir ao balcão.', el: function () { return btn(/quero abrir conta/); }, done: screenIs('bi'),
            auto: function () { return tapBtn(/quero abrir conta/); } },
          { s: ['bi'], t: 'Fotografar o BI', b: 'Toque no botão para fotografar a frente, depois o verso, e por fim em Continuar.', el: function () { return btn(/^(Fotografar a frente|Fotografar o verso|Continuar)$/); }, done: screenIs('bi_dados'),
            auto: async function (on) { for (var i = 0; i < 3 && on(); i++) { await tapBtn(/^(Fotografar a frente|Fotografar o verso|Continuar)$/); await sleep(900); } } },
          { s: ['bi_dados'], t: 'Confirmar os dados', b: 'Os dados vêm do BI, não é preciso escrever. Toque em Os dados estão certos.', el: function () { return btn(/^Os dados estão certos$/); }, done: screenIs('selfie'),
            auto: function () { return tapBtn(/^Os dados estão certos$/); } },
          { s: ['selfie'], t: 'Selfie', b: 'Toque em Tirar selfie e depois em Continuar.', el: function () { return btn(/^(Tirar selfie|Continuar)$/); }, done: screenIs('vendas'),
            auto: async function (on) { await tapBtn(/^Tirar selfie$/); await sleep(1100); if (on()) await tapBtn(/^Continuar$/); } },
          { s: ['vendas'], t: 'Onde recebe as vendas', b: 'Toque em cada forma como recebe dinheiro dos clientes. São estas vendas que pagam o kumbu às 18:00.', el: sources, manual: true,
            auto: async function () { await tapEl(sources()[0]); await sleep(500); await tapEl(sources()[1]); } },
          { s: ['vendas'], t: 'Continuar', b: 'Toque em Continuar.', el: function () { return btn(/^Continuar$/); }, done: screenIs('consent'),
            auto: function () { return tapBtn(/^Continuar$/); } },
          { s: ['consent'], t: 'Autorizações', b: 'Ative os três interruptores obrigatórios. O quarto, de SMS, é opcional.', el: function () { return qa('button[aria-pressed]').slice(0, 3).map(function (b) { return box(b, 16); }); }, done: function (c) { var x = c.state.cs || {}; return !!(x.circ && x.vendas && x.debito); },
            auto: async function (on) { for (var i = 0; i < 3 && on(); i++) { await tapEl(qa('button[aria-pressed]')[i]); await sleep(450); } } },
          { s: ['consent'], t: 'Aceitar', b: 'Toque em Aceitar e continuar.', el: function () { return btn(/^Aceitar e continuar$/); }, done: screenIs('cofre_setup'),
            auto: function () { return tapBtn(/^Aceitar e continuar$/); } },
          { s: ['cofre_setup'], t: 'Cofre e Bolso', b: 'Arraste as barras para escolher quanto de cada venda vai para o Cofre (poupança e garantia) e para o Bolso (dinheiro da casa).', el: function () { return qa('input[type=range]').map(function (i) { return box(i, 16); }); }, manual: true,
            auto: async function () { await slide(function () { return qa('input[type=range]')[0]; }, 8); await sleep(300); await slide(function () { return qa('input[type=range]')[1]; }, 4); } },
          { s: ['cofre_setup'], t: 'Primeiro depósito', b: 'Escolha quanto deposita já no Cofre. É isso que define o limite do primeiro kumbu.', el: function () { return parent(btn(/^Depois$/)); }, manual: true,
            auto: async function () { await tapBtn(/^2 000$/); await sleep(700); await tapBtn(/^6 000$/); } },
          { s: ['cofre_setup'], t: 'Concluir', b: 'Toque em Concluir registo.', el: function () { return btn(/^Concluir registo$/); }, done: screenIs('pronto'),
            auto: function () { return tapBtn(/^Concluir registo$/); } },
          { s: ['pronto'], t: 'Pronto', b: 'Veja o nível, o limite e o juro. Toque em Ir para o início.', el: function () { return btn(/^Ir para o início$/); }, done: screenIs('home'),
            auto: function () { return tapBtn(/^Ir para o início$/); } }
        ]
      },
      kumbu: {
        name: 'Pedir um kumbu', start: 'home',
        introTitle: 'Pedir um kumbu',
        introBody: 'Em 13 passos: escolher o montante, aceitar as condições, receber o dinheiro e pagar às 18:00 com as vendas.',
        endTitle: 'Dia concluído',
        endBody: 'Foi assim o dia da Dona Rosa: kumbu de manhã, vendas à tarde, poupança todos os dias.',
        next: 'registo', nextLabel: 'Abrir conta',
        steps: [
          { s: ['home'], t: 'Quanto pode pedir', b: 'Este é o limite de hoje, já com o juro em kwanzas.', el: function () { return parent(txt('span', /^Pode pedir hoje até$/)); }, manual: true },
          { s: ['home'], t: 'Pedir kumbu', b: 'Toque em Pedir kumbu.', el: function () { return btn(/^Pedir kumbu$/); }, done: screenIs('pedir'),
            auto: function () { return tapBtn(/^Pedir kumbu$/); } },
          { s: ['pedir'], t: 'Escolher o montante', b: 'Toque num valor ou arraste a barra para escolher quanto precisa hoje.', el: function () { return [q('input[type=range]'), parent(btn(/^10 000$/))]; }, manual: true,
            auto: async function () { await tapBtn(/^30 000$/); await sleep(900); await tapBtn(/^50 000$/); } },
          { s: ['pedir'], t: 'O custo do dia', b: 'O juro, o total a pagar às 18:00 e a parte cativa no Cofre mudam com o montante.', el: function () { return box(txt('span', /^Juro do dia$/), 18); }, manual: true },
          { s: ['pedir'], t: 'Continuar', b: 'Toque em Ver o custo total.', el: function () { return btn(/^Ver o custo total$/); }, done: screenIs('fti'),
            auto: function () { return tapBtn(/^Ver o custo total$/); } },
          { s: ['fti'], t: 'As condições', b: 'Tudo o que vai pagar, antes de aceitar: juro, TANB, TAEG, garantia e livre revogação.', el: function () { return box(txt('span', /^Comissão de abertura$/), 18); }, manual: true },
          { s: ['fti'], t: 'Aceitar as condições', b: 'Marque que leu a ficha de informação.', el: function () { var c = q('input[type=checkbox]'); return c ? c.closest('label') : null; }, done: function (c) { return !!c.state.ftiOk; },
            auto: function () { return tapEl(q('input[type=checkbox]')); } },
          { s: ['fti'], t: 'Pedir', b: 'Toque em Aceitar e pedir.', el: function () { return btn(/^Aceitar e pedir/); }, done: screenIs('pin_kumbu'),
            auto: function () { return tapBtn(/^Aceitar e pedir/); } },
          { s: ['pin_kumbu'], t: 'Assinar com PIN', b: 'Escreva quatro números quaisquer para assinar o contrato do dia.', el: function () { return parent(q('button[aria-label="Número 1"]')); }, done: screenIs('recebido'),
            auto: async function (on) { var d = ['2', '4', '8', '1']; for (var i = 0; i < 4 && on(); i++) { await tapEl(q('button[aria-label="Número ' + d[i] + '"]')); await sleep(150); } } },
          { s: ['recebido'], t: 'Dinheiro na conta', b: 'O kumbu já está na conta para comprar o stock. Toque em Ver o meu dia.', el: function () { return btn(/^Ver o meu dia$/); }, done: screenIs('dia'),
            auto: function () { return tapBtn(/^Ver o meu dia$/); } },
          { s: ['dia'], t: 'Vender', b: 'Toque em Chega uma venda várias vezes, até o kumbu ficar coberto. Veja o Cofre e o Bolso a crescer.', el: function () { return btn(/^Chega uma venda$/); }, done: function () { return covered(); },
            auto: async function (on) { for (var i = 0; i < 10 && on() && !covered(); i++) { await tapBtn(/^Chega uma venda$/); await sleep(650); } } },
          { s: ['dia'], t: 'Fim do dia', b: 'Toque em Avançar para as 18:00.', el: function () { return btn(/^Avançar para as 18:00$/); }, done: function (c) { return c.screen === 'pago' || c.screen === 'fraco'; },
            auto: function () { return tapBtn(/^Avançar para as 18:00$/); } },
          { s: ['pago', 'fraco'], t: 'Pago às 18:00', b: 'O kumbu pagou-se sozinho com as vendas e o Cofre cresceu. Toque no botão para voltar ao início.', el: function () { return btn(/^(Voltar ao início|Entendi)$/); }, done: screenIs('home'),
            auto: function () { return tapBtn(/^(Voltar ao início|Entendi)$/); } }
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
      '<p class="g-count" aria-live="polite"></p><h3 class="g-title" id="g-title"></h3><p class="g-body"></p>' +
      '<div class="g-actions"></div></div>';
    phone.appendChild(layer);
    var ring = layer.querySelector('.g-ring'), card = layer.querySelector('.g-card'), arrow = layer.querySelector('.g-arrow');
    var dotsEl = layer.querySelector('.g-dots'), countEl = layer.querySelector('.g-count');
    var titleEl = layer.querySelector('.g-title'), bodyEl = layer.querySelector('.g-body'), actions = layer.querySelector('.g-actions');

    var tour = null, key = null, idx = 0, mode = 'off', moved = false, lastActionsKey = '', lastAuto = false;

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
          if (j >= 0) { idx = j; moved = true; } else if (!run) { mode = 'lost'; }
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

    function button(label, cls, fn, html) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = cls;
      if (html) b.innerHTML = html; else b.textContent = label;
      b.addEventListener('click', fn);
      return b;
    }
    function playButton(label, name, cls) { return button(label, (cls || 'g-next') + ' g-play', function () { play(name); }, PLAY_SVG + '<span>' + label + '</span>'); }
    function setActions(list, sig) {
      if (sig === lastActionsKey) return;
      lastActionsKey = sig;
      actions.innerHTML = '';
      list.forEach(function (b) { actions.appendChild(b); });
    }
    function chooserBlock(n, name) {
      var wrap = document.createElement('div');
      wrap.className = 'g-choice';
      wrap.innerHTML = '<span class="g-choice-h"><b>' + n + '</b>' + TOURS[name].name + '</span>';
      var row = document.createElement('div');
      row.className = 'g-choice-row';
      row.appendChild(button('Passo a passo', 'g-ghost', function () { start(name); }));
      row.appendChild(playButton('Reproduzir', name));
      wrap.appendChild(row);
      return wrap;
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
      var html = '<li class="g-list-h">' + (lastAuto ? 'Cenário automático: ' : 'Passo a passo: ') + tour.name + '</li>';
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

    function autoControls(sig) {
      var paused = run && run.paused;
      setActions([
        button('Parar', 'g-exit', stop),
        button(paused ? 'Continuar' : 'Pausar', 'g-next', function () { if (!run) return; run.paused = !run.paused; lastActionsKey = ''; paint(); },
          paused ? PLAY_SVG + '<span>Continuar</span>' : '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor"/></svg><span>Pausar</span>')
      ], sig + (paused ? 'p' : 'r'));
    }

    function paint() {
      if (!tour || mode === 'off') { layer.hidden = true; renderList(); return; }
      layer.hidden = false;
      var n = tour.steps.length, st = mode === 'step' ? tour.steps[idx] : null, target = null;
      layer.classList.toggle('block', mode !== 'step');
      layer.classList.toggle('auto', !!run && mode === 'step');
      card.classList.toggle('chooser', mode === 'choose');

      if (mode === 'choose') {
        dotsEl.innerHTML = '';
        countEl.textContent = 'Bem-vindo ao Kumbu24';
        titleEl.textContent = 'Como quer conhecer a app?';
        bodyEl.textContent = 'Siga passo a passo, tocando onde indicamos, ou veja o cenário a correr sozinho.';
        setActions([chooserBlock(1, 'registo'), chooserBlock(2, 'kumbu'), button('Explorar sozinho', 'g-exit', stop)], 'choose');
      } else if (mode === 'intro') {
        renderDots(n, -1, false);
        countEl.textContent = (run ? 'Cenário automático' : 'Visita guiada') + ' · ' + n + ' passos';
        titleEl.textContent = tour.introTitle;
        bodyEl.textContent = tour.introBody + (run ? ' O cenário corre sozinho: pode pausar a qualquer momento.' : ' Toque sempre na zona destacada a amarelo.');
        if (run) autoControls('intro' + key);
        else setActions([button('Sair', 'g-exit', stop), button('Começar a visita', 'g-next', function () { go(0); })], 'intro' + key);
      } else if (mode === 'end') {
        renderDots(n, n, true);
        countEl.textContent = 'Concluído';
        titleEl.textContent = tour.endTitle;
        bodyEl.textContent = tour.endBody;
        setActions([
          button('Fechar', 'g-exit', stop),
          button('Repetir', 'g-ghost', function () { if (lastAuto) play(key); else start(key); }),
          playButton(tour.nextLabel, tour.next)
        ], 'end' + key + (lastAuto ? 'a' : 'g'));
      } else if (mode === 'lost') {
        renderDots(n, idx, false);
        countEl.textContent = 'Fora do percurso';
        titleEl.textContent = 'Está a explorar outro ecrã';
        bodyEl.textContent = 'Pode continuar a explorar ou voltar ao início da visita guiada.';
        setActions([button('Sair do guia', 'g-exit', stop), button('Voltar à visita', 'g-next', function () { start(key); })], 'lost' + key);
      } else {
        renderDots(n, idx, false);
        if (run) {
          countEl.textContent = (run.paused ? 'Em pausa · ' : 'Cenário automático · ') + 'Passo ' + (idx + 1) + ' de ' + n;
          autoControls('step' + key + idx);
        } else {
          countEl.textContent = 'Passo ' + (idx + 1) + ' de ' + n + (st.manual ? '' : ' · toque na zona destacada');
          var acts = [button('Sair do guia', 'g-exit', stop)];
          if (st.manual) acts.push(button('Seguinte', 'g-next', function () { go(idx + 1); }));
          setActions(acts, 'step' + key + idx);
        }
        titleEl.textContent = st.t;
        bodyEl.textContent = st.b;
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

    function readTime(st) { return Math.min(4200, 1500 + st.b.length * 26) + (st.manual && !st.auto ? 900 : 0); }

    async function autoplay(r) {
      await sleep(2600);
      if (!alive(r)) return;
      go(0);
      while (alive(r) && mode === 'step') {
        var i = idx, st = tour.steps[i];
        var on = function () { return alive(r) && mode === 'step' && idx === i; };
        await sleep(readTime(st));
        if (!on()) continue;
        if (st.auto) await st.auto(on);
        // wait for the app to move on by itself; info steps move on after a short pause
        var waited = 0;
        while (on() && waited < (st.manual ? 900 : 6000)) { await sleep(100); waited += 100; }
        if (on()) go(i + 1);
      }
      if (run === r) { run = null; lastActionsKey = ''; paint(); }
    }

    function begin(name) {
      key = name; tour = TOURS[name]; idx = 0; mode = 'intro'; lastActionsKey = '';
      app.restart(tour.start);
    }
    function start(name) { if (run) { run.stopped = true; run = null; } lastAuto = false; begin(name); paint(); }
    function play(name) {
      if (run) run.stopped = true;
      run = { stopped: false, paused: false };
      lastAuto = true;
      begin(name);
      paint();
      autoplay(run);
    }
    function choose() { if (run) { run.stopped = true; run = null; } tour = TOURS.registo; key = null; mode = 'choose'; lastActionsKey = ''; paint(); }
    function stop() { if (run) { run.stopped = true; run = null; } mode = 'off'; tour = null; key = null; lastActionsKey = ''; paint(); }

    app.onDraw(function () { check(0); });
    var follow = function () { if (tour && mode !== 'off') place(mode === 'step' ? tour.steps[idx].el() : null); };
    root.addEventListener('scroll', follow, true);
    window.addEventListener('resize', follow);

    return { start: start, play: play, choose: choose, stop: stop };
  };
})();
