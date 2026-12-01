/* Kumbu24 Mobile: small runtime that renders the Design canvas prototype (Main.dc.html)
   as a standalone mobile web app, using Preact for DOM diffing. */
(function () {
  'use strict';
  var h = preact.h, render = preact.render;
  var HOLE = /\{\{([^}]+)\}\}/g;
  var WHOLE = /^\s*\{\{([^}]+)\}\}\s*$/;

  function lookup(expr, scope) {
    expr = expr.trim();
    if (expr === 'true') return true;
    if (expr === 'false') return false;
    if (expr === 'null') return null;
    if (/^-?\d+(\.\d+)?$/.test(expr)) return +expr;
    if (/^'.*'$/.test(expr)) return expr.slice(1, -1);
    return expr.split('.').reduce(function (o, k) { return o == null ? undefined : o[k]; }, scope);
  }
  function value(str, scope) {
    var m = str.match(WHOLE);
    if (m) return lookup(m[1], scope);
    if (str.indexOf('{{') < 0) return str;
    return str.replace(HOLE, function (_, e) { var v = lookup(e, scope); return v == null ? '' : String(v); });
  }

  function walkChildren(parent, scope, out) {
    var kids = parent.childNodes;
    for (var i = 0; i < kids.length; i++) walk(kids[i], scope, out);
    return out;
  }

  function walk(node, scope, out) {
    if (node.nodeType === 3) {
      var t = node.nodeValue;
      out.push(t.indexOf('{{') >= 0 ? value(t, scope) : t);
      return;
    }
    if (node.nodeType !== 1) return;
    var tag = node.localName;
    if (tag === 'sc-if') {
      if (lookup((node.getAttribute('value') || '').replace(/^\{\{|\}\}$/g, ''), scope)) walkChildren(node, scope, out);
      return;
    }
    if (tag === 'sc-for') {
      var list = lookup((node.getAttribute('list') || '').replace(/^\{\{|\}\}$/g, ''), scope) || [];
      var as = node.getAttribute('as') || 'item';
      list.forEach(function (item, i) {
        var s = Object.create(scope);
        s[as] = item;
        s.$index = i;
        walkChildren(node, s, out);
      });
      return;
    }
    var props = {};
    var attrs = node.attributes;
    var type = (node.getAttribute('type') || '').toLowerCase();
    for (var a = 0; a < attrs.length; a++) {
      var name = attrs[a].name, raw = attrs[a].value;
      if (name.indexOf('hint-') === 0) continue;
      var v = value(raw, scope);
      if (v === undefined || v === null) continue;
      if (name === 'onclick') name = 'onClick';
      else if (name === 'onchange') name = (tag === 'input' && type !== 'checkbox' && type !== 'radio') ? 'onInput' : 'onChange';
      else if (name === 'value' && tag === 'input' && raw.indexOf('{{') < 0 && !node.hasAttribute('onchange')) name = 'defaultValue';
      props[name] = v;
    }
    out.push(h.apply(null, [tag, props].concat(walkChildren(node, scope, []))));
  }

  function DCLogic(props) { this.props = props; this.state = undefined; }
  DCLogic.prototype.setState = function (o) {
    var patch = typeof o === 'function' ? o(this.state || {}, this.props) : o;
    this.state = Object.assign({}, this.state, patch);
    if (this._schedule) this._schedule();
  };
  DCLogic.prototype.forceUpdate = function () { if (this._schedule) this._schedule(); };

  window.Kumbu24App = function (opts) {
    var tpl = document.getElementById(opts.template).content;
    var root = tpl.firstElementChild;
    var code = document.getElementById(opts.logic).textContent;
    var Component = new Function('DCLogic', code + '\nreturn Component;')(DCLogic);
    var el = document.getElementById(opts.mount);
    var inst, pending = false, lastScreen = null, fromHistory = false;

    function screenOf() { return (inst.state && inst.state.screen) || inst.props.start || 'welcome'; }

    function draw() {
      pending = false;
      var vals = inst.renderVals();
      var out = [];
      walk(root, vals, out);
      render(out[0], el);
      var sc = screenOf();
      if (sc !== lastScreen) {
        var scroller = el.querySelector('[data-scroll]');
        if (scroller) scroller.scrollTop = 0;
        if (lastScreen !== null && !fromHistory) history.pushState({ screen: sc }, '', '#' + sc);
        else if (lastScreen === null) history.replaceState({ screen: sc }, '', '#' + sc);
        lastScreen = sc;
      }
      fromHistory = false;
      hooks.forEach(function (fn) { try { fn(); } catch (e) { console.error(e); } });
    }
    var hooks = [];
    function schedule() { if (!pending) { pending = true; requestAnimationFrame(draw); } }

    function mount(props) {
      inst = new Component(props);
      inst._schedule = schedule;
      lastScreen = null;
      draw();
    }
    window.addEventListener('popstate', function (e) {
      var sc = e.state && e.state.screen;
      if (!sc || !inst) return;
      fromHistory = true;
      inst.setState({ screen: sc, pin: '' });
    });
    mount(opts.props);
    return {
      restart: function (start) { mount(Object.assign({}, opts.props, { start: start })); },
      onDraw: function (fn) { hooks.push(fn); },
      screen: function () { return screenOf(); },
      state: function () { return inst.state || {}; }
    };
  };
})();
