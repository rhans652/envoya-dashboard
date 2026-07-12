(function () {
  'use strict';

  // A loose per-tab session id so n8n can (optionally) track conversation state.
  const sessionId = 'web-' + Math.random().toString(36).slice(2, 10);

  // ---------------------------------------------------------------------
  // Chat session helper — renders messages, persists history to
  // sessionStorage (survives navigating between pages; clears when the
  // tab closes, and it's fine if a manual refresh clears it too), and
  // sends messages to the given n8n proxy endpoint.
  // ---------------------------------------------------------------------
  function loadHistory(key, seed) {
    try {
      const raw = sessionStorage.getItem(key);
      if (raw) return JSON.parse(raw);
    } catch (err) { /* sessionStorage unavailable — fall back to seed */ }
    return seed;
  }

  function saveHistory(key, history) {
    try { sessionStorage.setItem(key, JSON.stringify(history)); } catch (err) { /* ignore */ }
  }

  function createChatSession(container, storageKey, seed) {
    let history = loadHistory(storageKey, seed);

    function renderBubble(text, dir) {
      const bubble = document.createElement('div');
      bubble.className = dir === 'user' ? 'chat-bubble-out' : 'chat-bubble-in';
      bubble.textContent = text;
      container.appendChild(bubble);
      container.scrollTop = container.scrollHeight;
      return bubble;
    }

    function pushAndSave(text, dir) {
      history.push({ text, dir });
      saveHistory(storageKey, history);
      return renderBubble(text, dir);
    }

    // Restore whatever was saved for this tab, or fall back to the seed greeting.
    container.innerHTML = '';
    history.forEach((m) => renderBubble(m.text, m.dir));

    async function send(text, endpoint) {
      const trimmed = text.trim();
      if (!trimmed) return;
      pushAndSave(trimmed, 'user');

      const pending = renderBubble('…', 'bot');
      pending.style.opacity = '0.6';

      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: trimmed, sessionId })
        });
        const data = await res.json();
        pending.remove();
        if (!res.ok) {
          pushAndSave(data.error || data.reply || 'Something went wrong reaching n8n.', 'bot');
          return;
        }
        pushAndSave(data.reply, 'bot');
      } catch (err) {
        pending.remove();
        pushAndSave('Could not reach the server. Is it still running?', 'bot');
      }
    }

    return { send };
  }

  // Wires up a text input + send button + optional quick-reply buttons to a chat session.
  function wireChatControls({ session, input, sendBtn, quickReplies, endpoint }) {
    function submit(text) {
      session.send(text, endpoint);
    }

    if (input && sendBtn) {
      sendBtn.addEventListener('click', () => {
        const text = input.value;
        input.value = '';
        submit(text);
      });
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          const text = input.value;
          input.value = '';
          submit(text);
        }
      });
    }

    if (quickReplies) {
      quickReplies.querySelectorAll('button[data-message]').forEach((btn) => {
        btn.addEventListener('click', () => submit(btn.dataset.message));
      });
    }
  }

  // ---------------- Generic page search (filters articles/rows by text) ----------------
  function initPageSearch() {
    const input = document.getElementById('page-search');
    if (!input) return;
    input.addEventListener('input', () => {
      const term = input.value.trim().toLowerCase();
      document.querySelectorAll('.feed-item, .pillar-card, .query-card, .node-row, .data-table tbody tr').forEach((row) => {
        const text = row.textContent.toLowerCase();
        row.style.display = !term || text.includes(term) ? '' : 'none';
      });
    });
  }

  // ---------------- Pillar category filter (Product page) ----------------
  function initPillarFilter() {
    const select = document.getElementById('pillar-filter');
    const cards = document.querySelectorAll('.pillar-card');
    const empty = document.getElementById('pillar-empty');
    if (!select || !cards.length) return;

    select.addEventListener('change', () => {
      const val = select.value;
      let visible = 0;
      cards.forEach((card) => {
        const show = val === 'all' || card.dataset.cat === val;
        card.classList.toggle('is-hidden', !show);
        if (show) visible++;
      });
      if (empty) empty.style.display = visible === 0 ? 'block' : 'none';
    });
  }

  // ---------------- Node toggle switches (Integrations page) ----------------
  function initNodeToggles() {
    document.querySelectorAll('.toggle').forEach((toggle) => {
      toggle.addEventListener('click', async () => {
        const row = toggle.closest('.node-row');
        const nodeId = row.dataset.nodeId;
        toggle.disabled = true;
        try {
          const res = await fetch(`/api/nodes/${nodeId}/toggle`, { method: 'POST' });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error);
          const status = data.node.status;

          row.querySelector('.node-dot').className = `node-dot node-dot-${status}`;
          row.querySelector('.node-status-label').textContent = status === 'connected' ? 'Connected' : 'Disconnected';
          toggle.className = `toggle toggle-${status}`;
          toggle.setAttribute('aria-checked', String(status === 'connected'));
        } catch (err) {
          console.error(err);
        } finally {
          toggle.disabled = false;
        }
      });
    });
  }

  // ---------------- Action feed — approve (Overview page). Edit/Delete are
  // real forms now (see overview.ejs), so they don't need JS wiring here. ----------------
  function initActionFeed() {
    document.querySelectorAll('.feed-approve').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const row = btn.closest('.feed-item');
        const actionId = row.dataset.actionId;
        const actionsWrap = row.querySelector('.feed-actions');
        const original = actionsWrap.innerHTML;
        btn.disabled = true;
        btn.textContent = 'Approving…';

        try {
          const res = await fetch(`/api/actions/${actionId}/approve`, { method: 'POST' });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error);
          row.classList.add('is-resolved');
          btn.remove();
          const label = document.createElement('span');
          label.className = 'tiny resolved-label';
          label.textContent = '✓ Approved';
          actionsWrap.prepend(label);
        } catch (err) {
          actionsWrap.innerHTML = original;
        }
      });
    });
  }

  // ---------------- Morning digest — Approve All (Overview page) ----------------
  function initDigestApprove() {
    const banner = document.getElementById('digest-banner');
    const btn = document.getElementById('digest-approve');
    if (!banner || !btn) return;

    btn.addEventListener('click', async () => {
      if (banner.getAttribute('data-approved') === 'true') return;
      btn.textContent = 'Approving…';
      try {
        await fetch('/api/digest/approve', { method: 'POST' });
        banner.setAttribute('data-approved', 'true');
        btn.textContent = 'Approved ✓';
        document.querySelectorAll('.feed-item:not(.is-resolved)').forEach((row) => {
          row.classList.add('is-resolved');
          const actionsWrap = row.querySelector('.feed-actions');
          if (actionsWrap) actionsWrap.innerHTML = '<span class="tiny resolved-label">✓ Approved</span>';
        });
      } catch (err) {
        btn.textContent = 'Approve All';
      }
    });
  }

  // ---------------- Assistant page inline chat (big FAQ box) ----------------
  function initChatDemo() {
    const messages = document.getElementById('chat-demo-messages');
    const input = document.getElementById('chat-demo-input');
    const send = document.getElementById('chat-demo-send');
    const quickReplies = document.getElementById('chat-demo-quick-replies');
    if (!messages || !input || !send) return;

    const session = createChatSession(messages, 'envoya-faq-chat', [
      { text: 'Hi! Ask me about bookings, inventory, or your last order.', dir: 'bot' }
    ]);
    wireChatControls({ session, input, sendBtn: send, quickReplies, endpoint: '/api/faq-chat' });
  }

  // ---------------- Floating chat widget (chatbubble partial) ----------------
  function initWidget() {
    const launcher = document.getElementById('chat-launcher');
    const panel = document.getElementById('widget-panel');
    const messages = document.getElementById('widget-messages');
    const input = document.getElementById('widget-input');
    const send = document.getElementById('widget-send');
    const quickReplies = document.getElementById('widget-quick-replies');
    if (!launcher || !panel) return;

    // Listening on the whole launcher (not just the button) means a click
    // on the "Chat with Envoya AI" label, the circular bubble, the "AI"
    // badge, or the small gap between them all bubble up and get caught
    // here — no need to hit a specific pixel-perfect spot.
    launcher.addEventListener('click', () => panel.classList.toggle('is-open'));

    if (messages) {
      const session = createChatSession(messages, 'envoya-widget-chat', [
        { text: "Hi, welcome to Envoya Bakery! 🧁 We're a pastry business specializing in cakes, brownies, and custom baked goods. I can help you check what's fresh today, place or track an order, book a pickup time, or answer questions about our menu — what can I help with?", dir: 'bot' }
      ]);
      wireChatControls({ session, input, sendBtn: send, quickReplies, endpoint: '/api/chat' });
    }
  }

  // ---------------- Drag-to-resize the floating chat panel ----------------
  // The handle sits in the panel's top-left corner (the panel is anchored
  // bottom-right, so dragging that corner outward is the intuitive way to
  // make it bigger). Size is remembered per-tab in sessionStorage, same as
  // the chat history, so it stays put while navigating between pages.
  function initResizableChat() {
    const handle = document.getElementById('widget-resize-handle');
    const panel = document.getElementById('widget-panel');
    if (!handle || !panel) return;

    const STORAGE_KEY = 'envoya-widget-chat-size';
    const MIN_WIDTH = 300, MAX_WIDTH = 640;
    const MIN_HEIGHT = 320, MAX_HEIGHT = 800;

    try {
      const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null');
      if (saved && saved.width && saved.height) {
        panel.style.width = saved.width + 'px';
        panel.style.height = saved.height + 'px';
      }
    } catch (err) { /* ignore — fall back to the CSS default size */ }

    let dragging = false;
    let startX = 0, startY = 0, startWidth = 0, startHeight = 0;

    function clamp(value, min, max) { return Math.min(max, Math.max(min, value)); }

    function onPointerDown(e) {
      dragging = true;
      panel.classList.add('is-resizing');
      const rect = panel.getBoundingClientRect();
      startX = e.clientX;
      startY = e.clientY;
      startWidth = rect.width;
      startHeight = rect.height;
      handle.setPointerCapture(e.pointerId);
      e.preventDefault();
    }

    function onPointerMove(e) {
      if (!dragging) return;
      // The panel is pinned by bottom/right, so dragging the top-left handle
      // left/up should grow it — hence start minus current, not the reverse.
      const newWidth = clamp(startWidth + (startX - e.clientX), MIN_WIDTH, MAX_WIDTH);
      const newHeight = clamp(startHeight + (startY - e.clientY), MIN_HEIGHT, MAX_HEIGHT);
      panel.style.width = newWidth + 'px';
      panel.style.height = newHeight + 'px';
    }

    function onPointerUp() {
      if (!dragging) return;
      dragging = false;
      panel.classList.remove('is-resizing');
      try {
        const rect = panel.getBoundingClientRect();
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify({
          width: Math.round(rect.width),
          height: Math.round(rect.height)
        }));
      } catch (err) { /* ignore */ }
    }

    handle.addEventListener('pointerdown', onPointerDown);
    handle.addEventListener('pointermove', onPointerMove);
    handle.addEventListener('pointerup', onPointerUp);
    handle.addEventListener('pointercancel', onPointerUp);

    // Double-click the handle to snap back to the default size.
    handle.addEventListener('dblclick', () => {
      panel.style.width = '';
      panel.style.height = '';
      try { sessionStorage.removeItem(STORAGE_KEY); } catch (err) { /* ignore */ }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    initPageSearch();
    initPillarFilter();
    initNodeToggles();
    initActionFeed();
    initDigestApprove();
    initChatDemo();
    initWidget();
    initResizableChat();
  });
})();
