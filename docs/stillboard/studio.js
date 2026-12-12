'use strict';
(() => {
  const registry = new Map(),
    mounted = new Set();
  const escape = (text) =>
    String(text ?? '').replace(
      /[&<>"']/g,
      (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch],
    );
  const board = (window.Stillboard = {
    register(def) {
      if (!/^[a-z][a-z0-9-]*$/.test(def.id) || registry.has(def.id)) throw Error('Invalid widget: ' + def.id);
      registry.set(def.id, def);
    },
    list: () => [...registry.values()],
    mount(id, parent, context = {}) {
      const widget = registry.get(id);
      if (!widget) {
        parent.textContent = '此版本未支援這張卡片';
        return () => {};
      }
      const node = document.createElement('div');
      node.className = 'sb-contents sb-' + id;
      parent.replaceChildren(node);
      let cleanup,
        disposed = false,
        working = false,
        queued = false,
        deadline = 0;
      const cancel = () => {
        if (typeof cleanup === 'function') cleanup();
        cleanup = null;
      };
      const renderWidget = async () => {
        if (disposed) return;
        if (working) {
          queued = true;
          return;
        }
        working = true;
        deadline = Date.now() + (widget.interval || 60000);
        try {
          cancel();
          cleanup = await widget.render(node, context);
          if (disposed) cancel();
        } catch (err) {
          if (!disposed) {
            node.textContent = '暫時未能載入' + widget.title;
            console.warn('Widget ' + id, err.name, ['moon', 'lunar'].includes(id) ? String(err.message) : '');
          }
        } finally {
          working = false;
          if (queued) {
            queued = false;
            renderWidget();
          }
        }
      };
      const handle = {
        id,
        renderWidget,
        update() {
          if (node.isConnected && Date.now() >= deadline) renderWidget();
        },
      };
      mounted.add(handle);
      renderWidget();
      return () => {
        disposed = true;
        mounted.delete(handle);
        cancel();
        node.remove();
      };
    },
    refresh(id) {
      for (const m of mounted) if (!id || m.id === id) m.renderWidget();
    },
    panel(title, html) {
      openPanel('studio', title, html);
      return $('body');
    },
    close: closePanel,
    toast,
    escape,
    private: !!$('pair'),
    sample(id) {
      const entry = record(id);
      if (entry.source === 'auto')
        return typeof automatic !== 'undefined' && key && connected ? automatic[id] : null;
      return entry;
    },
  });
  function update() {
    if (!document.hidden) for (const m of mounted) m.update();
  }
  setInterval(update, 1000);
  document.addEventListener('visibilitychange', update);
  for (const [id, [name]] of Object.entries(services)) {
    board.register({
      id,
      title: name,
      icon: 'chart-dots-3',
      configure: () => editUsage(id),
      interval: 60000,
      render(el) {
        const template = document.createElement('template');
        template.innerHTML = card(id);
        const article = template.content.firstElementChild;
        article.querySelector('.card-top')?.remove();
        el.innerHTML = article.innerHTML;
        el.onclick = (ev) => {
          if (ev.target.closest('[data-edit]')) editUsage(id);
        };
      },
    });
  }
  new MutationObserver(() => {
    for (const name of Object.keys(services)) board.refresh(name);
    board.capture?.();
  }).observe($('cards'), { childList: true });
})();
