'use strict';

/* =====================================================================
   Apex Tech Logistics – dashboard front end
   Talks to the C engine through /api/* (see server.js). Only UI logic
   lives here; every number that matters comes from the C binary.
   ===================================================================== */

const LOW_STOCK = 15;           // units at or below this are flagged "low"
const OPEN_STATUSES = ['Pending', 'Packed', 'Dispatched'];
const STATUS_FLOW = ['Pending', 'Packed', 'Dispatched', 'Delivered'];
const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- safe storage ---------- */
const store = {
    get(key, fallback = null) {
        try { const v = localStorage.getItem(key); return v === null ? fallback : JSON.parse(v); } catch { return fallback; }
    },
    set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ } },
    del(key) { try { localStorage.removeItem(key); } catch { /* ignore */ } }
};

/* ---------- formatting ---------- */
function formatINR(value) {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(Number(value || 0));
}
const formatNum = n => new Intl.NumberFormat('en-IN').format(Number(n || 0));

function highlight(text, query) {
    const raw = String(text ?? '');
    if (!query) return esc(raw);
    const i = raw.toLowerCase().indexOf(query.toLowerCase());
    if (i === -1) return esc(raw);
    return esc(raw.slice(0, i)) + '<mark>' + esc(raw.slice(i, i + query.length)) + '</mark>' + esc(raw.slice(i + query.length));
}

/* =====================================================================
   Feedback: toasts, activity log, confirm dialog, button loading state
   ===================================================================== */
const TOAST_ICONS = { success: 'fa-circle-check', error: 'fa-circle-xmark', warn: 'fa-triangle-exclamation', info: 'fa-circle-info' };

function toast(message, type = 'info', ms = 3800) {
    const stack = $('toastStack');
    if (!stack) return;
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.setAttribute('role', type === 'error' ? 'alert' : 'status');
    const icon = document.createElement('i');
    icon.className = `fa-solid ${TOAST_ICONS[type] || TOAST_ICONS.info}`;
    const text = document.createElement('span');
    text.textContent = message;
    el.append(icon, text);
    stack.appendChild(el);
    while (stack.children.length > 4) stack.firstChild.remove();
    setTimeout(() => {
        el.classList.add('leaving');
        setTimeout(() => el.remove(), 320);
    }, ms);
}

let logLines = 1;
function appendLog(msg, level = '') {
    const consoleLog = $('consoleLog');
    if (!consoleLog) return;
    const line = document.createElement('div');
    line.className = 'terminal-line' + (level ? ' ' + level : '');
    const prompt = document.createElement('span');
    prompt.className = 'terminal-prompt';
    prompt.textContent = `[${new Date().toLocaleTimeString()}] $`;
    line.append(prompt, ' ' + msg);
    consoleLog.appendChild(line);
    while (consoleLog.children.length > 200) consoleLog.firstChild.remove();
    consoleLog.scrollTop = consoleLog.scrollHeight;
    logLines = consoleLog.children.length;
    $('logCount').textContent = logLines;
}
function clearLog() {
    $('consoleLog').innerHTML = '';
    logLines = 0;
    $('logCount').textContent = '0';
}
function toggleLog() {
    const card = $('logCard');
    const collapsed = card.classList.toggle('collapsed');
    $('logToggle').setAttribute('aria-expanded', String(!collapsed));
}

function confirmDialog(title, text, okLabel = 'Confirm') {
    return new Promise(resolve => {
        const dlg = $('confirmDialog');
        if (!dlg || typeof dlg.showModal !== 'function') { resolve(window.confirm(text)); return; }
        $('confirmTitle').textContent = title;
        $('confirmText').textContent = text;
        $('confirmOk').textContent = okLabel;
        dlg.returnValue = 'cancel';
        dlg.addEventListener('close', () => resolve(dlg.returnValue === 'ok'), { once: true });
        dlg.showModal();
    });
}

async function withLoading(button, fn) {
    if (!button) return fn();
    button.classList.add('is-loading');
    button.disabled = true;
    try { return await fn(); }
    finally { button.classList.remove('is-loading'); button.disabled = false; }
}

async function api(path) {
    const res = await fetch(path);
    if (!res.ok) throw new Error(`Server replied ${res.status}`);
    return res.json();
}

/* ---------- animated counters ---------- */
const shownValues = {};
function animateValue(el, to, format = formatNum) {
    if (!el) return;
    const from = shownValues[el.id] ?? 0;
    shownValues[el.id] = to;
    if (REDUCED_MOTION || from === to) { el.textContent = format(to); return; }
    const start = performance.now(), dur = 650;
    (function tick(now) {
        const p = Math.min(1, (now - start) / dur);
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = format(from + (to - from) * eased);
        if (p < 1) requestAnimationFrame(tick); else el.textContent = format(to);
    })(start);
}

/* =====================================================================
   Navigation: tabs, mobile menu, scroll effects
   ===================================================================== */
const firstVisit = { dsaTab: true, knapsackTab: true, benchmarkTab: true };

function switchTab(tabId, button) {
    document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(el => { el.classList.remove('active'); el.setAttribute('aria-selected', 'false'); });

    $(tabId).classList.add('active');
    if (button) { button.classList.add('active'); button.setAttribute('aria-selected', 'true'); }

    stopMapLoop();
    if (tabId === 'routeTab') { requestAnimationFrame(() => { drawWarehouseMap(); startMapLoop(); }); }
    if (tabId === 'dsaTab') {
        renderQueue();
        renderTree();
        if (firstVisit.dsaTab) { firstVisit.dsaTab = false; runBstTraversal('inorder'); }
    }
    if (tabId === 'knapsackTab' && firstVisit.knapsackTab) { firstVisit.knapsackTab = false; runLoadOptimization(); }
    if (tabId === 'benchmarkTab' && firstVisit.benchmarkTab) { firstVisit.benchmarkTab = false; runBenchmark(); }
}

function toggleCompanyNav() {
    const nav = $('companyNav');
    const toggle = document.querySelector('.menu-toggle');
    const isOpen = nav.classList.toggle('is-open');
    toggle.setAttribute('aria-expanded', String(isOpen));
}

function openDashboardTool(tabId) {
    const button = document.querySelector(`.tab-btn[data-tab="${tabId}"]`);
    $('dashboard').scrollIntoView({ behavior: REDUCED_MOTION ? 'auto' : 'smooth' });
    switchTab(tabId, button);
}

function setupPageChrome() {
    const header = document.querySelector('.header');
    const bar = $('scrollProgress');
    const toTop = $('toTop');
    let ticking = false;
    const onScroll = () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
            const y = window.scrollY;
            const max = document.documentElement.scrollHeight - window.innerHeight;
            header.classList.toggle('scrolled', y > 10);
            bar.style.width = (max > 0 ? (y / max) * 100 : 0) + '%';
            toTop.classList.toggle('show', y > 700);
            // once the dashboard is on screen no landing-page link should stay highlighted
            if ($('dashboard').getBoundingClientRect().top < window.innerHeight * 0.5) {
                document.querySelectorAll('#companyNav a.active').forEach(a => a.classList.remove('active'));
            }
            ticking = false;
        });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    // scroll-spy for company nav
    if ('IntersectionObserver' in window) {
        const links = [...document.querySelectorAll('#companyNav a[href^="#"]:not(.nav-cta)')];
        const spy = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (!entry.isIntersecting) return;
                links.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + entry.target.id));
            });
        }, { rootMargin: '-45% 0px -50% 0px' });
        links.forEach(a => { const s = document.querySelector(a.getAttribute('href')); if (s) spy.observe(s); });

        const reveal = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (entry.isIntersecting) { entry.target.classList.add('in'); reveal.unobserve(entry.target); }
            });
        }, { threshold: 0.12 });
        document.querySelectorAll('.reveal').forEach((el, i) => {
            el.style.transitionDelay = (i % 3) * 80 + 'ms';
            reveal.observe(el);
        });
    } else {
        document.querySelectorAll('.reveal').forEach(el => el.classList.add('in'));
    }

    document.querySelectorAll('#companyNav a').forEach(link => {
        link.addEventListener('click', () => {
            $('companyNav').classList.remove('is-open');
            document.querySelector('.menu-toggle').setAttribute('aria-expanded', 'false');
        });
    });

    // arrow-key navigation for dashboard tabs
    const tabs = [...document.querySelectorAll('.tab-btn')];
    tabs.forEach((btn, i) => btn.addEventListener('keydown', e => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
        next.focus(); next.click();
    }));

    // "/" focuses inventory search
    document.addEventListener('keydown', e => {
        const tag = (document.activeElement && document.activeElement.tagName) || '';
        if (e.key === '/' && !/INPUT|SELECT|TEXTAREA/.test(tag) && $('inventoryTab').classList.contains('active')) {
            e.preventDefault();
            $('inventorySearch').focus();
        }
    });
}

/* =====================================================================
   Reference data
   ===================================================================== */
const cityNames = { 0: 'Bangalore', 1: 'Chennai', 2: 'Kolkata', 3: 'Delhi', 4: 'Mumbai' };
const cityIndex = Object.fromEntries(Object.entries(cityNames).map(([id, name]) => [name, Number(id)]));

const supplierMap = {
    101: 'TechHub Electronics', 102: 'Metro Gadgets', 103: 'Prime Office Solutions', 104: 'Vision Displays',
    105: 'PowerCore Suppliers', 106: 'DeskPro Studio', 107: 'CamBridge Systems', 108: 'SoundWave Traders'
};

const SEED_ORDERS = [
    { id: 'SO-1001', customer: 'Aarav Retail', item: 'Mechanical Keyboard', itemId: 101, qty: 3, status: 'Packed', total: 4799.97 },
    { id: 'SO-1002', customer: 'Nexa Services', item: 'UPS Battery', itemId: 105, qty: 2, status: 'Dispatched', total: 9000.00 },
    { id: 'SO-1003', customer: 'Kiran Traders', item: 'Wireless Mouse', itemId: 102, qty: 10, status: 'Pending', total: 8940.00 }
];

const KEY_INV = 'apex.inventory.v2';
const KEY_ORD = 'apex.orders.v2';

let inventoryData = [];
let salesOrders = SEED_ORDERS.map(o => ({ ...o }));
let lastFlashId = null;
const view = { search: '', category: 'all', city: 'all', lowOnly: false, sortKey: 'id', sortDir: 1, orderFilter: 'all' };

const getCityName = id => cityNames[id] || cityNames[0];
const getSupplierName = item => item.supplier || supplierMap[item.id] || 'Unassigned Supplier';
const itemTotal = item => Number(item.quantity || 0) * Number(item.price || 0) * (1 + Number(item.gst ?? 18) / 100);
const stockState = q => (q <= 0 ? 'out' : q <= LOW_STOCK ? 'low' : 'ok');

function persist() {
    store.set(KEY_INV, inventoryData);
    store.set(KEY_ORD, salesOrders);
    $('localPill').hidden = false;
}

function setLive(state, text) {
    const pill = $('livePill');
    pill.dataset.state = state;
    $('livePillText').textContent = text;
}

/* =====================================================================
   1. INVENTORY
   ===================================================================== */
function normaliseItems(list) {
    return list.map(item => ({
        ...item,
        gst: item.gst ?? 18,
        supplier: item.supplier || supplierMap[item.id] || 'Prime Trade'
    }));
}

async function fetchInventory(force = false) {
    const syncBtn = document.querySelector('[onclick^="fetchInventory"]');
    if (force && store.get(KEY_INV) && !(await confirmDialog('Reload from server?', 'This replaces your unsynced local edits (stock changes and new orders) with the C engine\'s data.', 'Reload'))) return;

    setLive('loading', 'Connecting…');
    appendLog('Fetching live stock ledger from inventory service...');
    if (!inventoryData.length) renderSkeleton();

    await withLoading(syncBtn, async () => {
        let serverItems = null;
        try {
            const json = await api('/api/inventory');
            if (json.status === 'success' && Array.isArray(json.data)) serverItems = normaliseItems(json.data);
            else throw new Error(json.error || 'Unexpected response');
        } catch (e) {
            setLive('error', 'Service unreachable');
            appendLog(`Error fetching inventory: ${e.message}`, 'err');
            toast('Could not reach the inventory service. Showing saved data if available.', 'error', 5000);
        }

        const saved = store.get(KEY_INV);
        if (serverItems && (force || !saved)) {
            inventoryData = serverItems;
            salesOrders = SEED_ORDERS.map(o => ({ ...o }));
            store.del(KEY_INV); store.del(KEY_ORD);
            $('localPill').hidden = true;
            setLive('ok', `Live · synced ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`);
            appendLog(`Loaded ${inventoryData.length} product records into the stock ledger.`, 'ok');
            if (force) toast('Inventory reloaded from the C engine.', 'success');
        } else if (saved) {
            inventoryData = saved;
            salesOrders = store.get(KEY_ORD, salesOrders);
            $('localPill').hidden = false;
            if (serverItems) setLive('ok', `Live · local edits kept`);
            appendLog(`Restored ${inventoryData.length} products with your unsynced local edits.`, 'warn');
        }
        renderAll();
    });
}

function renderAll() {
    populateFilters();
    renderInventoryTable();
    renderInventorySummary();
    populateInventorySelectors();
    renderSalesOrders();
    renderQueue();
    if ($('dsaTab').classList.contains('active')) renderTree();
}

function renderSkeleton() {
    const tbody = $('inventoryTableBody');
    tbody.innerHTML = Array.from({ length: 6 }, () =>
        '<tr class="skeleton">' + '<td><span></span></td>'.repeat(8) + '</tr>').join('');
}

function visibleItems() {
    const q = view.search.trim().toLowerCase();
    const list = inventoryData.filter(item => {
        if (view.category !== 'all' && item.category !== view.category) return false;
        if (view.city !== 'all' && getCityName(item.aisle) !== view.city) return false;
        if (view.lowOnly && stockState(item.quantity) === 'ok') return false;
        if (!q) return true;
        return [item.id, item.name, item.category, getSupplierName(item), getCityName(item.aisle)].join(' ').toLowerCase().includes(q);
    });
    const val = it => ({
        id: Number(it.id), name: it.name.toLowerCase(), category: it.category.toLowerCase(), quantity: Number(it.quantity),
        price: Number(it.price), total: itemTotal(it), aisle: getCityName(it.aisle)
    }[view.sortKey]);
    return list.sort((a, b) => {
        const x = val(a), y = val(b);
        return (x < y ? -1 : x > y ? 1 : 0) * view.sortDir;
    });
}

function renderInventoryTable() {
    const tbody = $('inventoryTableBody');
    if (!tbody) { appendLog('Inventory table element not found.', 'err'); return; }
    const items = visibleItems();
    const maxQty = Math.max(1, ...inventoryData.map(i => Number(i.quantity)));
    const q = view.search.trim();

    if (!items.length) {
        tbody.innerHTML = `<tr><td colspan="8"><p class="empty-state"><i class="fa-solid fa-box-open"></i>${inventoryData.length ? 'No products match your filters.' : 'No products yet. Add your first item below.'}</p></td></tr>`;
    } else {
        tbody.innerHTML = items.map(item => {
            const st = stockState(Number(item.quantity));
            const pct = Math.max(st === 'out' ? 0 : 4, Math.round((item.quantity / maxQty) * 100));
            return `
            <tr data-id="${esc(item.id)}"${item.id === lastFlashId ? ' class="flash"' : ''}>
                <td><strong>#${esc(item.id)}</strong></td>
                <td>${highlight(item.name, q)}<span class="cell-sub">${highlight(getSupplierName(item), q)} · ${esc(item.weight)} kg</span></td>
                <td><span class="badge">${highlight(item.category, q)}</span></td>
                <td><div class="stock-cell">
                    <span class="stock-num">${esc(item.quantity)}</span>
                    <span class="meter ${st}"><i style="width:${pct}%"></i></span>
                    ${st === 'ok' ? '' : `<span class="badge ${st}">${st === 'out' ? 'Out' : 'Low'}</span>`}
                </div></td>
                <td class="num">${formatINR(item.price)}</td>
                <td class="num">${formatINR(itemTotal(item))}<span class="cell-sub">GST ${esc(item.gst)}%</span></td>
                <td>${highlight(getCityName(item.aisle), q)}</td>
                <td class="actions-col"><span class="row-actions">
                    <button class="icon-btn" type="button" title="Edit ${esc(item.name)}" aria-label="Edit ${esc(item.name)}" data-act="edit"><i class="fa-solid fa-pen"></i></button>
                    <button class="icon-btn danger" type="button" title="Delete ${esc(item.name)}" aria-label="Delete ${esc(item.name)}" data-act="delete"><i class="fa-solid fa-trash"></i></button>
                </span></td>
            </tr>`;
        }).join('');
    }
    lastFlashId = null;

    const units = items.reduce((s, i) => s + Number(i.quantity), 0);
    $('inventoryFoot').innerHTML = `<span>Showing <b>${items.length}</b> of ${inventoryData.length} products · ${formatNum(units)} units</span><span>Low stock = ${LOW_STOCK} units or fewer</span>`;

    document.querySelectorAll('#inventoryTable th[data-sort]').forEach(th => {
        const active = th.dataset.sort === view.sortKey;
        if (active) th.setAttribute('aria-sort', view.sortDir === 1 ? 'ascending' : 'descending'); else th.removeAttribute('aria-sort');
        const icon = th.querySelector('i');
        icon.className = 'fa-solid ' + (active ? (view.sortDir === 1 ? 'fa-sort-up' : 'fa-sort-down') : 'fa-sort');
    });
}

function renderBars(el, entries, cls = '') {
    const max = Math.max(1, ...entries.map(e => e[1]));
    el.className = 'bar-list ' + cls;
    el.innerHTML = entries.length
        ? entries.map(([label, units]) => `
            <div class="bar-row"><div class="bar-row-top"><span>${esc(label)}</span><strong>${formatNum(units)}</strong></div>
            <div class="bar-track"><i data-w="${Math.round((units / max) * 100)}"></i></div></div>`).join('')
        : '<p class="empty-state">No data yet.</p>';
    requestAnimationFrame(() => requestAnimationFrame(() => el.querySelectorAll('.bar-track > i').forEach(b => { b.style.width = b.dataset.w + '%'; })));
}

function renderInventorySummary() {
    const totalUnits = inventoryData.reduce((s, i) => s + Number(i.quantity || 0), 0);
    const totalValue = inventoryData.reduce((s, i) => s + itemTotal(i), 0);
    const cityMap = Object.fromEntries(Object.values(cityNames).map(c => [c, 0]));
    const supplierSum = {};
    inventoryData.forEach(item => {
        cityMap[getCityName(item.aisle)] += Number(item.quantity || 0);
        const s = getSupplierName(item);
        supplierSum[s] = (supplierSum[s] || 0) + Number(item.quantity || 0);
    });
    const low = inventoryData.filter(i => stockState(Number(i.quantity)) !== 'ok');
    const open = salesOrders.filter(o => OPEN_STATUSES.includes(o.status));
    const pending = salesOrders.filter(o => o.status === 'Pending').length;
    const activeCities = Object.values(cityMap).filter(v => v > 0).length;

    animateValue($('totalUnits'), totalUnits);
    animateValue($('inventoryValue'), totalValue, formatINR);
    animateValue($('supplierCount'), Object.keys(supplierSum).length);
    animateValue($('kpiLow'), low.length);
    animateValue($('kpiOrders'), open.length);
    $('kpiSkus').textContent = `${inventoryData.length} products`;
    $('kpiCities').textContent = `${activeCities} city hubs stocked`;
    $('kpiLowSub').textContent = low.length ? `${low.map(i => i.name).slice(0, 2).join(', ')}${low.length > 2 ? ` +${low.length - 2}` : ''}` : 'All stocked up';
    $('kpiOrdersSub').textContent = open.length ? `${pending} awaiting packing` : 'Nothing waiting';
    document.querySelector('#kpiLow').closest('.kpi-card').classList.toggle('warn', low.length > 0);
    document.querySelector('#kpiLow').closest('.kpi-card').classList.toggle('ok', low.length === 0);

    const banner = $('lowStockBanner');
    banner.hidden = low.length === 0;
    if (low.length) {
        const out = low.filter(i => Number(i.quantity) <= 0).length;
        $('lowStockText').textContent = `${low.length} product${low.length > 1 ? 's' : ''} running low${out ? ` (${out} out of stock)` : ''}: ${low.slice(0, 3).map(i => `${i.name} (${i.quantity})`).join(', ')}${low.length > 3 ? '…' : ''}`;
    }

    $('heroUnits').textContent = `${formatNum(totalUnits)} units in stock`;
    $('heroUnitsSub').textContent = `${inventoryData.length} products · ${activeCities} cities`;

    renderBars($('citySummary'), Object.entries(cityMap).sort((a, b) => b[1] - a[1]));
    renderBars($('supplierSummary'), Object.entries(supplierSum).sort((a, b) => b[1] - a[1]), 'alt');
}

function populateFilters() {
    const cats = [...new Set(inventoryData.map(i => i.category))].sort();
    const catSel = $('categoryFilter');
    catSel.innerHTML = '<option value="all">All categories</option>' + cats.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    if (cats.includes(view.category)) catSel.value = view.category; else view.category = 'all';
    $('categoryList').innerHTML = cats.map(c => `<option value="${esc(c)}"></option>`).join('');
    const citySel = $('cityFilter');
    if (citySel.options.length === 1) citySel.innerHTML += Object.values(cityNames).map(c => `<option>${c}</option>`).join('');
    citySel.value = view.city;
}

function populateInventorySelectors() {
    ['editItemSelect', 'deleteItemSelect', 'orderItemSelect'].forEach(id => {
        const sel = $(id);
        const prev = sel.value;
        sel.innerHTML = inventoryData.map(item => `<option value="${esc(item.id)}">${esc(item.name)}${id === 'orderItemSelect' ? ` (${item.quantity} in stock)` : ''}</option>`).join('');
        if (inventoryData.some(i => String(i.id) === prev)) sel.value = prev;
    });
    fillEditForm();
    updateOrderPreview();
}

function fillEditForm() {
    const item = inventoryData.find(i => String(i.id) === $('editItemSelect').value);
    if (!item) return;
    $('editItemQty').value = item.quantity;
    $('editItemPrice').value = item.price;
    const gst = $('editItemGst');
    if (![...gst.options].some(o => Number(o.value) === Number(item.gst))) gst.add(new Option(item.gst, item.gst));
    gst.value = String(item.gst);
}

function setOp(op) {
    document.querySelectorAll('.segmented .seg[data-op]').forEach(b => b.classList.toggle('active', b.dataset.op === op));
    document.querySelectorAll('.op-panel').forEach(p => p.classList.toggle('active', p.dataset.op === op));
}

function markInvalid(el, bad) { el.classList.toggle('invalid', bad); return bad; }

function addInventoryItem() {
    const nameEl = $('addItemName'), catEl = $('addItemCategory');
    const name = nameEl.value.trim(), category = catEl.value.trim();
    const supplier = $('addItemSupplier').value.trim() || 'Prime Trade';
    const city = $('addItemCity').value;
    const price = Number($('addItemPrice').value || 0);
    const gst = Number($('addItemGst').value || 18);
    const qty = Number($('addItemQty').value || 0);
    const weight = Number($('addItemWeight').value || 1);

    const bad = [markInvalid(nameEl, !name), markInvalid(catEl, !category), markInvalid($('addItemQty'), !Number.isInteger(qty) || qty < 0), markInvalid($('addItemPrice'), price < 0)];
    if (bad.some(Boolean)) {
        appendLog('Item name, category, a whole-number quantity and a non-negative price are required.', 'warn');
        toast('Please fill in the highlighted fields.', 'warn');
        return;
    }
    if (inventoryData.some(i => i.name.toLowerCase() === name.toLowerCase())) {
        markInvalid(nameEl, true);
        toast(`"${name}" already exists. Use Update to change its stock.`, 'error');
        return;
    }

    const id = Math.max(100, ...inventoryData.map(i => Number(i.id))) + 1;
    inventoryData.push({ id, name, category, quantity: qty, price, weight, gst, supplier, aisle: cityIndex[city] ?? 0 });
    supplierMap[id] = supplier;
    lastFlashId = id;
    persist(); renderAll();
    ['addItemName', 'addItemCategory', 'addItemSupplier'].forEach(f => { $(f).value = ''; });
    appendLog(`New item added: ${name} (${qty} units) in ${city}.`, 'ok');
    toast(`${name} added to ${city}.`, 'success');
}

function updateInventoryItem() {
    const itemId = Number($('editItemSelect').value);
    const qty = Number($('editItemQty').value), price = Number($('editItemPrice').value), gst = Number($('editItemGst').value || 18);
    const item = inventoryData.find(i => Number(i.id) === itemId);
    if (!item) return;
    if (markInvalid($('editItemQty'), !Number.isInteger(qty) || qty < 0) || markInvalid($('editItemPrice'), !(price >= 0))) {
        toast('Quantity must be a whole number and price cannot be negative.', 'warn');
        return;
    }
    item.quantity = qty; item.price = price; item.gst = gst;
    lastFlashId = item.id;
    persist(); renderAll();
    appendLog(`Updated item #${itemId} (${item.name}).`, 'ok');
    toast(`${item.name} updated.`, 'success');
}

async function deleteInventoryItem(forId) {
    const itemId = Number(forId ?? $('deleteItemSelect').value);
    const item = inventoryData.find(i => Number(i.id) === itemId);
    if (!item) return;
    const open = salesOrders.filter(o => o.itemId === itemId && OPEN_STATUSES.includes(o.status)).length;
    const ok = await confirmDialog(`Delete ${item.name}?`, `This removes #${item.id} (${item.quantity} units) from the catalog.${open ? ` ${open} open order(s) still reference it.` : ''}`, 'Delete item');
    if (!ok) return;
    inventoryData = inventoryData.filter(i => Number(i.id) !== itemId);
    persist(); renderAll();
    appendLog(`Deleted item #${itemId} (${item.name}).`, 'warn');
    toast(`${item.name} deleted.`, 'warn');
}

function showLowStock() {
    openDashboardTool('inventoryTab');
    view.lowOnly = true; $('lowOnly').checked = true;
    renderInventoryTable();
    setTimeout(() => $('inventoryTable').scrollIntoView({ behavior: 'smooth', block: 'center' }), 250);
}

function exportInventoryCsv() {
    const rows = visibleItems();
    if (!rows.length) { toast('Nothing to export with the current filters.', 'warn'); return; }
    const safe = v => {
        let s = String(v ?? '');
        if (/^[=+\-@]/.test(s)) s = "'" + s;        // block spreadsheet formula injection
        return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const header = ['ID', 'Name', 'Category', 'Supplier', 'City', 'Stock', 'Unit price (INR)', 'GST %', 'Weight (kg)', 'Value incl. GST (INR)'];
    const lines = rows.map(i => [i.id, i.name, i.category, getSupplierName(i), getCityName(i.aisle), i.quantity, i.price, i.gst, i.weight, itemTotal(i).toFixed(2)].map(safe).join(','));
    const blob = new Blob(['﻿' + [header.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `apex-inventory-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    appendLog(`Exported ${rows.length} products to CSV.`, 'ok');
    toast(`Exported ${rows.length} products.`, 'success');
}

/* ---------- sales orders ---------- */
function updateOrderPreview() {
    const item = inventoryData.find(p => String(p.id) === $('orderItemSelect').value);
    const qty = Number($('orderQty').value || 0);
    $('orderAvail').textContent = item ? `(${item.quantity} in stock)` : '';
    $('orderTotalPreview').textContent = item ? `Total ${formatINR(item.price * qty * (1 + Number(item.gst ?? 18) / 100))} incl. ${item.gst}% GST` : 'Total ₹0';
}

function nextOrderId() {
    const max = Math.max(1000, ...salesOrders.map(o => parseInt(String(o.id).replace(/\D/g, ''), 10) || 0));
    return `SO-${max + 1}`;
}

function createSalesOrder() {
    const itemId = Number($('orderItemSelect').value);
    const item = inventoryData.find(p => Number(p.id) === itemId);
    const qtyEl = $('orderQty');
    const qty = Number(qtyEl.value || 1);
    const customer = $('orderCustomer').value.trim() || 'Walk-In Customer';

    if (!item) { toast('Add a product to the catalog first.', 'warn'); return; }
    if (markInvalid(qtyEl, !Number.isInteger(qty) || qty < 1)) { toast('Quantity must be a whole number of 1 or more.', 'warn'); return; }
    if (qty > item.quantity) {
        markInvalid(qtyEl, true);
        appendLog(`Order rejected: insufficient stock for ${item.name}.`, 'warn');
        toast(`Only ${item.quantity} unit(s) of ${item.name} in stock.`, 'error');
        return;
    }

    item.quantity -= qty;
    const order = { id: nextOrderId(), customer, item: item.name, itemId: item.id, qty, status: 'Pending', total: item.price * qty * (1 + Number(item.gst ?? 18) / 100) };
    salesOrders.unshift(order);
    persist(); renderAll();
    $('orderCustomer').value = ''; $('orderQty').value = 1; updateOrderPreview();
    appendLog(`Sales order ${order.id} created for ${customer}: ${qty} x ${item.name}.`, 'ok');
    toast(`Order ${order.id} created for ${customer}.`, 'success');
    if (stockState(item.quantity) !== 'ok') toast(`${item.name} is now low on stock (${item.quantity} left).`, 'warn', 5000);
}

function advanceOrder(orderId) {
    const order = salesOrders.find(o => o.id === orderId);
    if (!order) return;
    const idx = STATUS_FLOW.indexOf(order.status);
    if (idx === -1 || idx === STATUS_FLOW.length - 1) return;
    order.status = STATUS_FLOW[idx + 1];
    persist(); renderAll();
    appendLog(`Order ${order.id} moved to ${order.status}.`, 'ok');
    toast(`${order.id} is now ${order.status}.`, 'success', 2500);
}

async function cancelOrder(orderId) {
    const order = salesOrders.find(o => o.id === orderId);
    if (!order) return;
    if (!(await confirmDialog(`Cancel ${order.id}?`, `${order.qty} x ${order.item} will be returned to stock.`, 'Cancel order'))) return;
    const item = inventoryData.find(i => Number(i.id) === order.itemId);
    if (item) item.quantity += order.qty;
    order.status = 'Cancelled';
    persist(); renderAll();
    appendLog(`Order ${order.id} cancelled; stock restored.`, 'warn');
    toast(`${order.id} cancelled and stock returned.`, 'warn');
}

function renderSalesOrders() {
    const tbody = $('salesOrderTableBody');
    if (!tbody) return;
    const list = salesOrders.filter(o => view.orderFilter === 'all' || (view.orderFilter === 'open' ? OPEN_STATUSES.includes(o.status) : o.status === view.orderFilter));
    if (!list.length) {
        tbody.innerHTML = '<tr><td colspan="7"><p class="empty-state"><i class="fa-solid fa-receipt"></i>No orders in this view.</p></td></tr>';
        return;
    }
    tbody.innerHTML = list.map(order => {
        const idx = STATUS_FLOW.indexOf(order.status);
        const next = idx > -1 && idx < STATUS_FLOW.length - 1 ? STATUS_FLOW[idx + 1] : null;
        const dots = idx > -1 ? `<span class="step-dots" aria-hidden="true">${STATUS_FLOW.map((_, i) => `<i class="${i <= idx ? 'on' : ''}"></i>`).join('')}</span>` : '';
        return `<tr>
            <td><strong>${esc(order.id)}</strong></td>
            <td>${esc(order.customer)}</td>
            <td>${esc(order.item)}</td>
            <td>${esc(order.qty)}</td>
            <td class="num">${formatINR(order.total)}</td>
            <td><span class="badge ${order.status.toLowerCase()}">${esc(order.status)}</span>${dots}</td>
            <td class="actions-col"><span class="row-actions">
                ${next ? `<button class="icon-btn" type="button" title="Mark as ${next}" aria-label="Mark ${esc(order.id)} as ${next}" data-order="${esc(order.id)}" data-act="advance"><i class="fa-solid fa-forward-step"></i></button>` : ''}
                ${idx > -1 && idx < 2 ? `<button class="icon-btn danger" type="button" title="Cancel order" aria-label="Cancel ${esc(order.id)}" data-order="${esc(order.id)}" data-act="cancel"><i class="fa-solid fa-xmark"></i></button>` : ''}
            </span></td>
        </tr>`;
    }).join('');
}

function showOpenOrders() {
    openDashboardTool('inventoryTab');
    view.orderFilter = 'open';
    document.querySelectorAll('#orderFilter .seg').forEach(b => b.classList.toggle('active', b.dataset.status === 'open'));
    renderSalesOrders();
    setTimeout(() => $('salesOrderTableBody').closest('.glass-card').scrollIntoView({ behavior: 'smooth', block: 'center' }), 250);
}

/* ---------- FIFO queue (derived from real orders) ---------- */
function pendingQueue() { return salesOrders.filter(o => o.status === 'Pending').reverse(); }  // oldest first

function renderQueue() {
    const q = pendingQueue();
    $('queueCount').textContent = q.length;
    $('dispatchNextBtn').disabled = q.length === 0;
    $('queueList').innerHTML = q.length
        ? q.map(o => `<li><span class="q-main"><b>${esc(o.customer)}</b><small>${esc(o.id)} · ${esc(o.qty)} × ${esc(o.item)}</small></span><span class="badge pending">Pending</span></li>`).join('')
        : '<li style="display:block;border:0;background:none"><p class="empty-state"><i class="fa-solid fa-circle-check"></i>No pending orders need packing.</p></li>';
}

function dispatchNextOrder() {
    const next = pendingQueue()[0];
    if (!next) return;
    advanceOrder(next.id);
}

/* ---------- GST / pricing calculator ---------- */
const exprHistory = [];
async function evaluateExpression() {
    const input = $('exprInput');
    const expr = input.value.trim();
    const out = $('exprResult');
    if (!expr) { out.className = 'result-line err'; out.textContent = 'Enter a formula first.'; return; }
    if (!/^[0-9+\-*/().\s]+$/.test(expr)) {
        markInvalid(input, true);
        out.className = 'result-line err';
        out.textContent = 'Only numbers and + − * / ( ) are allowed.';
        return;
    }
    markInvalid(input, false);
    appendLog(`Calculating price for expression: "${expr}"`);
    try {
        const json = await api(`/api/eval_expr?expr=${encodeURIComponent(expr)}`);
        if (json.status === 'success' && Number.isFinite(Number(json.result))) {
            out.className = 'result-line big';
            out.textContent = formatINR(json.result);
            appendLog(`Pricing calculation output = ${formatINR(json.result)}`, 'ok');
            exprHistory.unshift({ expr, result: json.result });
            exprHistory.length = Math.min(exprHistory.length, 5);
            $('exprHistory').innerHTML = exprHistory.map((h, i) => `<li data-i="${i}" title="Click to reuse"><code>${esc(h.expr)}</code><b>${formatINR(h.result)}</b></li>`).join('');
        } else {
            throw new Error(json.error || 'The evaluator could not read that formula.');
        }
    } catch (e) {
        out.className = 'result-line err';
        out.textContent = `Couldn't calculate: ${e.message}`;
        appendLog(`Error evaluating expression: ${e.message}`, 'err');
    }
}

/* =====================================================================
   3. STOCK INDEX (BST built from the live catalog)
   ===================================================================== */
let treeTimers = [];

function buildBst() {
    let root = null;
    inventoryData.forEach(item => {
        const node = { item, left: null, right: null };
        if (!root) { root = node; return; }
        let cur = root;
        for (;;) {
            if (Number(item.id) < Number(cur.item.id)) { if (!cur.left) { cur.left = node; break; } cur = cur.left; }
            else { if (!cur.right) { cur.right = node; break; } cur = cur.right; }
        }
    });
    return root;
}

function traverse(root, type) {
    const out = [];
    (function walk(n) {
        if (!n) return;
        if (type === 'preorder') out.push(n.item);
        walk(n.left);
        if (type === 'inorder') out.push(n.item);
        walk(n.right);
        if (type === 'postorder') out.push(n.item);
    })(root);
    return out;
}

function renderTree() {
    const host = $('treeSvgHost');
    const root = buildBst();
    if (!root) { host.innerHTML = '<p class="empty-state"><i class="fa-solid fa-tree"></i>Add products to build the inventory index.</p>'; return; }

    const GAP = 64, ROW = 78, PAD = 36;
    const nodes = [], edges = [];
    let col = 0, maxDepth = 0;
    (function place(n, d) {
        if (!n) return;
        place(n.left, d + 1);
        n.x = PAD + col++ * GAP; n.y = PAD + d * ROW; maxDepth = Math.max(maxDepth, d);
        place(n.right, d + 1);
    })(root, 0);
    (function collect(n) {
        if (!n) return;
        nodes.push(n);
        [n.left, n.right].forEach(c => { if (c) { edges.push([n, c]); collect(c); } });
    })(root);

    const w = PAD * 2 + (col - 1) * GAP, h = PAD * 2 + maxDepth * ROW + 14;
    host.innerHTML = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Binary search tree of ${nodes.length} inventory items">
        ${edges.map(([a, b]) => `<path class="tree-edge" d="M${a.x},${a.y} C${a.x},${(a.y + b.y) / 2} ${b.x},${(a.y + b.y) / 2} ${b.x},${b.y}"/>`).join('')}
        ${nodes.map(n => `<g class="tree-node${stockState(Number(n.item.quantity)) !== 'ok' ? ' low' : ''}" data-id="${esc(n.item.id)}">
            <title>${esc(n.item.name)} · ${esc(n.item.quantity)} in stock</title>
            <circle cx="${n.x}" cy="${n.y}" r="21"/><text x="${n.x}" y="${n.y}">${esc(n.item.id)}</text>
            <text class="tree-label" x="${n.x}" y="${n.y + 36}">${esc(n.item.name.length > 11 ? n.item.name.slice(0, 10) + '…' : n.item.name)}</text></g>`).join('')}
    </svg>`;
}

function runBstTraversal(type) {
    const out = $('treeOutput');
    treeTimers.forEach(clearTimeout); treeTimers = [];
    renderTree();
    ['inorder', 'preorder', 'postorder'].forEach(t => $('bstBtn' + t[0].toUpperCase() + t.slice(1)).classList.toggle('is-on', t === type));

    const titles = { inorder: 'SORTED PRODUCT CATALOG', preorder: 'BACKUP STOCK VIEW', postorder: 'AUDIT STOCK REVIEW' };
    appendLog(`Reviewing stock index view: ${type.toUpperCase()}...`);
    const seq = traverse(buildBst(), type);
    if (!seq.length) { out.textContent = 'The catalog is empty. Add some products first.'; return; }

    const lines = seq.map(it => {
        const flag = stockState(Number(it.quantity));
        return `ID: ${esc(it.id)} | ${esc(it.name)} | Stock: ${esc(it.quantity)} | Price: ${esc(formatINR(it.price))}${flag !== 'ok' ? ` <span style="color:#fcd34d">⚠ ${flag === 'out' ? 'OUT OF STOCK' : 'LOW STOCK'}</span>` : ''}`;
    });
    out.innerHTML = `<div class="seq-chips">${seq.map(it => `<span>${esc(it.id)}</span>`).join('')}</div>[${titles[type]}]\n${lines.join('\n')}`;

    seq.forEach((it, i) => {
        treeTimers.push(setTimeout(() => {
            const g = document.querySelector(`#treeSvgHost .tree-node[data-id="${CSS.escape(String(it.id))}"]`);
            if (g) g.classList.add('visit');
        }, REDUCED_MOTION ? 0 : i * 260));
    });
    treeTimers.push(setTimeout(() => appendLog('Inventory index review complete.', 'ok'), REDUCED_MOTION ? 0 : seq.length * 260));
}

/* =====================================================================
   4. CITY ROUTE MAP (canvas)
   ===================================================================== */
const MAP_W = 800, MAP_H = 380;
const graphNodes = [
    { id: 0, name: 'Bangalore', x: 120, y: 190 },
    { id: 1, name: 'Chennai', x: 320, y: 100 },
    { id: 2, name: 'Kolkata', x: 320, y: 280 },
    { id: 3, name: 'Delhi', x: 520, y: 190 },
    { id: 4, name: 'Mumbai', x: 700, y: 190 }
];
const graphEdges = [
    { src: 0, dest: 1, weight: 250 }, { src: 0, dest: 2, weight: 800 }, { src: 1, dest: 3, weight: 1200 },
    { src: 2, dest: 3, weight: 450 }, { src: 3, dest: 4, weight: 250 }, { src: 1, dest: 4, weight: 900 }
];
const graphAdjacency = graphNodes.map(() => []);
graphEdges.forEach(({ src, dest }) => {
    graphAdjacency[src].push(dest);
    graphAdjacency[dest].push(src);
});

let activePath = [];
let pickNext = 'src';
let mapRaf = 0;
let hoverNode = -1;
let scanTimers = [];

const cityName = id => (graphNodes[id] ? graphNodes[id].name : `Zone ${id}`);

function isEdgeHighlighted(edge) {
    return activePath.some((v, i) => i < activePath.length - 1 &&
        ((v === edge.src && activePath[i + 1] === edge.dest) || (v === edge.dest && activePath[i + 1] === edge.src)));
}

function drawWarehouseMap(ts = 0) {
    const canvas = $('warehouseCanvas');
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = Math.round(rect.width * dpr), ch = Math.round(rect.height * dpr);
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(cw / MAP_W, 0, 0, ch / MAP_H, 0, 0);
    ctx.clearRect(0, 0, MAP_W, MAP_H);

    // faint grid
    ctx.strokeStyle = 'rgba(255,255,255,0.03)'; ctx.lineWidth = 1;
    for (let x = 0; x <= MAP_W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, MAP_H); ctx.stroke(); }
    for (let y = 0; y <= MAP_H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(MAP_W, y); ctx.stroke(); }

    const src = Number($('srcZone').value), dest = Number($('destZone').value);

    graphEdges.forEach(edge => {
        const a = graphNodes[edge.src], b = graphNodes[edge.dest];
        const hl = isEdgeHighlighted(edge);
        ctx.save();
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
        ctx.lineCap = 'round';
        if (hl) {
            ctx.strokeStyle = 'rgba(6,182,212,0.35)'; ctx.lineWidth = 9; ctx.shadowColor = '#06b6d4'; ctx.shadowBlur = 16; ctx.stroke();
            ctx.shadowBlur = 0; ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 3.5; ctx.setLineDash([12, 9]);
            ctx.lineDashOffset = -ts / 35; ctx.stroke();
        } else {
            ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 2; ctx.stroke();
        }
        ctx.restore();

        // weight pill
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        const label = `${edge.weight} km`;
        ctx.font = '600 11px Inter, sans-serif';
        const tw = ctx.measureText(label).width + 14;
        ctx.fillStyle = hl ? 'rgba(8,47,73,0.95)' : 'rgba(13,19,34,0.92)';
        ctx.strokeStyle = hl ? 'rgba(34,211,238,0.7)' : 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.roundRect(mx - tw / 2, my - 10, tw, 20, 10); ctx.fill(); ctx.stroke();
        ctx.fillStyle = hl ? '#a5f3fc' : '#9ca3af'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(label, mx, my + 0.5);
    });

    // travelling truck dot along the active route
    if (activePath.length > 1 && !REDUCED_MOTION) {
        const pts = activePath.map(id => graphNodes[id]).filter(Boolean);
        const segs = pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i].x, p.y - pts[i].y));
        const total = segs.reduce((s, v) => s + v, 0);
        if (total > 0) {
            let d = ((ts % 3600) / 3600) * total, i = 0;
            while (i < segs.length - 1 && d > segs[i]) { d -= segs[i]; i++; }
            const t = segs[i] ? d / segs[i] : 0;
            const x = pts[i].x + (pts[i + 1].x - pts[i].x) * t, y = pts[i].y + (pts[i + 1].y - pts[i].y) * t;
            ctx.save(); ctx.shadowColor = '#fff'; ctx.shadowBlur = 14; ctx.fillStyle = '#fff';
            ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        }
    }

    graphNodes.forEach(node => {
        const inPath = activePath.includes(node.id);
        const isSrc = node.id === src, isDest = node.id === dest;
        const ring = isSrc ? '#34d399' : isDest ? '#fbbf24' : inPath ? '#22d3ee' : 'rgba(255,255,255,0.3)';
        ctx.save();
        if (inPath || isSrc || isDest || hoverNode === node.id) { ctx.shadowColor = ring; ctx.shadowBlur = 16; }
        if (hoverNode === node.id) { ctx.beginPath(); ctx.arc(node.x, node.y, 29, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(97,167,255,0.35)'; ctx.lineWidth = 2; ctx.stroke(); }
        ctx.beginPath(); ctx.arc(node.x, node.y, 22, 0, Math.PI * 2);
        ctx.fillStyle = inPath ? '#2563eb' : '#111827'; ctx.fill();
        ctx.strokeStyle = ring; ctx.lineWidth = 3; ctx.stroke();
        ctx.restore();

        ctx.fillStyle = '#fff'; ctx.font = '700 13px Outfit, Inter, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(`Z${node.id}`, node.x, node.y + 1);
        ctx.fillStyle = '#f3f4f6'; ctx.font = '500 12px Inter, sans-serif'; ctx.textBaseline = 'alphabetic';
        ctx.fillText(node.name, node.x, node.y + 42);
        if (isSrc || isDest) {
            ctx.font = '700 9px Inter, sans-serif'; ctx.fillStyle = isSrc ? '#34d399' : '#fbbf24';
            ctx.fillText(isSrc && isDest ? 'START · END' : isSrc ? 'START' : 'DESTINATION', node.x, node.y - 32);
        }
    });
}

function startMapLoop() {
    stopMapLoop();
    if (REDUCED_MOTION) return;
    const loop = ts => {
        if (!$('routeTab').classList.contains('active')) { mapRaf = 0; return; }
        drawWarehouseMap(ts);
        mapRaf = activePath.length > 1 ? requestAnimationFrame(loop) : 0;
    };
    mapRaf = requestAnimationFrame(loop);
}
function stopMapLoop() { if (mapRaf) cancelAnimationFrame(mapRaf); mapRaf = 0; }
function refreshMap() { drawWarehouseMap(performance.now()); if (!mapRaf) startMapLoop(); }

function nodeAt(evt) {
    const canvas = $('warehouseCanvas');
    const r = canvas.getBoundingClientRect();
    const x = ((evt.clientX - r.left) / r.width) * MAP_W, y = ((evt.clientY - r.top) / r.height) * MAP_H;
    return graphNodes.find(n => Math.hypot(n.x - x, n.y - y) <= 28) || null;
}

function setupMapInteractions() {
    const canvas = $('warehouseCanvas');
    canvas.addEventListener('mousemove', e => {
        const n = nodeAt(e), id = n ? n.id : -1;
        canvas.classList.toggle('hover', !!n);
        if (id !== hoverNode) { hoverNode = id; if (!mapRaf) drawWarehouseMap(); }
    });
    canvas.addEventListener('mouseleave', () => { hoverNode = -1; canvas.classList.remove('hover'); if (!mapRaf) drawWarehouseMap(); });
    canvas.addEventListener('click', e => {
        const n = nodeAt(e);
        if (!n) return;
        if (pickNext === 'src') {
            $('srcZone').value = String(n.id); pickNext = 'dest';
            toast(`Start set to ${n.name}. Now click a destination.`, 'info', 2200);
            activePath = []; refreshMap();
        } else {
            $('destZone').value = String(n.id); pickNext = 'src';
            calculateBestRoute();
        }
    });
    ['srcZone', 'destZone'].forEach(id => $(id).addEventListener('change', () => { pickNext = 'src'; if (!mapRaf) drawWarehouseMap(); }));
    if ('ResizeObserver' in window) new ResizeObserver(() => { if ($('routeTab').classList.contains('active') && !mapRaf) drawWarehouseMap(); }).observe(canvas);
}

function swapCities() {
    const s = $('srcZone'), d = $('destZone');
    [s.value, d.value] = [d.value, s.value];
    if (!mapRaf) drawWarehouseMap();
}

async function calculateBestRoute() {
    const src = $('srcZone').value, dest = $('destZone').value;
    const result = $('routeResult');
    if (src === dest) {
        toast('Pick two different cities.', 'warn');
        result.innerHTML = '<p class="empty-state"><i class="fa-solid fa-map-pin"></i>Start and destination are the same city. Nothing to travel.</p>';
        return;
    }
    scanTimers.forEach(clearTimeout); scanTimers = [];
    appendLog(`Calculating fastest delivery route from ${cityName(src)} to ${cityName(dest)}...`);
    const btn = document.querySelector('[onclick="calculateBestRoute()"]');
    await withLoading(btn, async () => {
        try {
            const json = await api(`/api/shortest_path?src=${src}&dest=${dest}`);
            if (json.status !== 'success') throw new Error(json.error || 'No route returned');
            activePath = json.path;
            refreshMap();
            const steps = json.path.map((id, i) => `<li>${esc(cityName(id))}${i === 0 ? '<small>start</small>' : i === json.path.length - 1 ? '<small>destination</small>' : ''}</li>`).join('');
            result.innerHTML = `
                <div class="route-ok"><i class="fa-solid fa-circle-check"></i> Best delivery route found</div>
                <div class="route-distance">${esc(json.distance)}<small>km total · ${json.path.length - 1} leg${json.path.length - 1 === 1 ? '' : 's'}</small></div>
                <ol class="route-steps">${steps}</ol>`;
            appendLog(`Best route found: Path = [${json.path.join(', ')}], Distance = ${json.distance} km`, 'ok');
        } catch (e) {
            result.innerHTML = `<p class="empty-state"><i class="fa-solid fa-circle-exclamation"></i>Couldn't calculate a route: ${esc(e.message)}</p>`;
            appendLog(`Error calculating best route: ${e.message}`, 'err');
            toast('Route calculation failed.', 'error');
        }
    });
}

function triggerGraphTraversal(type) {
    scanTimers.forEach(clearTimeout); scanTimers = [];
    appendLog(`Reviewing city network map: ${type.toUpperCase()}...`);
    const parent = Array(graphNodes.length).fill(-1);
    const order = [0];
    const visited = new Set(order);
    if (type === 'bfs') {
        for (let i = 0; i < order.length; i++) {
            const node = order[i];
            graphAdjacency[node].forEach(next => {
                if (!visited.has(next)) {
                    visited.add(next);
                    parent[next] = node;
                    order.push(next);
                }
            });
        }
    } else {
        const visit = node => {
            graphAdjacency[node].forEach(next => {
                if (!visited.has(next)) {
                    visited.add(next);
                    parent[next] = node;
                    order.push(next);
                    visit(next);
                }
            });
        };
        visit(0);
    }

    const walk = [0];
    if (type === 'bfs') {
        order.slice(1).forEach(node => {
            const branch = [];
            for (let current = node; current !== 0; current = parent[current]) branch.push(current);
            while (walk[walk.length - 1] !== 0) walk.push(parent[walk[walk.length - 1]]);
            walk.push(...branch.reverse());
        });
    } else {
        const appendDepthFirstWalk = node => {
            graphAdjacency[node].forEach(next => {
                if (parent[next] === node) {
                    walk.push(next);
                    appendDepthFirstWalk(next);
                    walk.push(node);
                }
            });
        };
        appendDepthFirstWalk(0);
    }

    activePath = [];
    walk.forEach((_, i) => scanTimers.push(setTimeout(() => {
        activePath = walk.slice(0, i + 1);
        refreshMap();
        if (i === walk.length - 1) appendLog('City network view refreshed.', 'ok');
    }, REDUCED_MOTION ? 0 : i * 380)));
}

/* =====================================================================
   5. LOAD OPTIMIZER
   ===================================================================== */
function planHtml(plan, capacity) {
    const pct = Math.min(100, (plan.weight / capacity) * 100);
    return `
        <div class="big-number">${formatINR(plan.value)}</div>
        <div class="load-meter" role="img" aria-label="${pct.toFixed(0)} percent of capacity used"><i data-w="${pct.toFixed(1)}"></i></div>
        <div class="load-caption">${plan.weight.toFixed(1)} of ${capacity} kg used (${pct.toFixed(0)}%)</div>
        <div class="stat-line"><span>Products packed</span><b>${plan.count} items</b></div>
        <div class="stat-line"><span>Value per kg</span><b>${plan.weight ? formatINR(plan.value / plan.weight) : '–'}</b></div>`;
}

async function runLoadOptimization() {
    const cap = $('capacitySlider').value;
    appendLog(`Optimizing delivery load plan for ${cap} kg...`);
    const btn = document.querySelector('[onclick="runLoadOptimization()"]');
    await withLoading(btn, async () => {
        try {
            const json = await api(`/api/knapsack?capacity=${cap}`);
            if (json.status !== 'success') throw new Error(json.error || 'Optimizer failed');
            $('dpRes').innerHTML = planHtml(json.dp, json.capacity);
            $('greedyRes').innerHTML = planHtml(json.greedy, json.capacity);
            requestAnimationFrame(() => requestAnimationFrame(() => document.querySelectorAll('.load-meter > i').forEach(b => { b.style.width = b.dataset.w + '%'; })));

            const dp = $('dpRes').closest('.compare-card'), gr = $('greedyRes').closest('.compare-card');
            document.querySelectorAll('.winner-tag').forEach(t => t.remove());
            dp.classList.remove('winner'); gr.classList.remove('winner');
            const verdict = $('knapVerdict');
            const diff = json.dp.value - json.greedy.value;
            verdict.hidden = false;
            if (Math.abs(diff) < 0.005) verdict.textContent = 'Both load plans carry equal value';
            else {
                const win = diff > 0 ? dp : gr, base = diff > 0 ? json.greedy.value : json.dp.value;
                win.classList.add('winner');
                win.insertAdjacentHTML('afterbegin', '<span class="winner-tag"><i class="fa-solid fa-trophy"></i> Higher value</span>');
                verdict.textContent = `${diff > 0 ? 'Whole-unit plan' : 'Flexible-quantity plan'} carries ${formatINR(Math.abs(diff))} more${base > 0 ? ` (+${((Math.abs(diff) / base) * 100).toFixed(1)}%)` : ''}`;
            }
            appendLog(`Load plan completed. Best shipment value = ${formatINR(json.dp.value)}`, 'ok');
        } catch (e) {
            appendLog(`Error running load optimizer: ${e.message}`, 'err');
            toast('Load optimizer failed.', 'error');
        }
    });
}

/* =====================================================================
   6. PERFORMANCE REPORT
   ===================================================================== */
async function runBenchmark() {
    appendLog('Generating sales and inventory performance report...');
    const btn = document.querySelector('[onclick="runBenchmark()"]');
    await withLoading(btn, async () => {
        try {
            const json = await api('/api/benchmark');
            if (json.status !== 'success') throw new Error(json.error || 'Report failed');
            renderBenchmarkTable(json.results);
            appendLog(`Performance report generated across ${json.results.length} processes.`, 'ok');
        } catch (e) {
            $('benchmarkTableBody').innerHTML = `<tr><td colspan="6" class="empty-cell">Couldn't generate the report: ${esc(e.message)}</td></tr>`;
            appendLog(`Error running performance report: ${e.message}`, 'err');
            toast('Performance report failed.', 'error');
        }
    });
}

function renderBenchmarkTable(results) {
    const tbody = $('benchmarkTableBody');
    const complexityMap = {
        'Fast Product Sort': 'Keeps large inventory lists moving quickly as stock grows.',
        'City Stock Merge': 'Handles big stock lists efficiently without slowing down much.',
        'Daily Sales Insert': 'Works well for small batches, but slows as sales volume grows.',
        'Store Item Search': 'Checks items one by one until it finds the right product.',
        'Quick Item Lookup': 'Narrows a sorted list quickly to the right item.'
    };
    const rows = results.map(r => ({ ...r, isSort: /sort|merge|insert/i.test(r.name || '') }));
    const maxT = Math.max(...rows.map(r => r.time_ms), 1e-9);
    const fastest = {};
    rows.forEach(r => { const k = r.isSort ? 'sort' : 'search'; if (!(k in fastest) || r.time_ms < rows[fastest[k]].time_ms) fastest[k] = rows.indexOf(r); });

    tbody.innerHTML = rows.map((r, i) => {
        const name = r.name || 'Unknown process';
        const desc = complexityMap[name] || (/O\(/.test(name) ? (name.match(/\((.*)\)/) || [])[1] : '') || 'Handles the workload in a steady way.';
        const pct = Math.max(3, (r.time_ms / maxT) * 100);
        return `<tr>
            <td><strong>${esc(name)}</strong>${fastest[r.isSort ? 'sort' : 'search'] === i ? '<span class="fastest" title="Fastest in its group"><i class="fa-solid fa-trophy"></i></span>' : ''}</td>
            <td><span class="badge">${r.isSort ? 'Sorting' : 'Searching'}</span></td>
            <td class="desc-cell">${esc(desc)}</td>
            <td>${esc(r.comparisons)} ops</td>
            <td>${esc(r.swaps)} swaps</td>
            <td class="time-cell"><b>${Number(r.time_ms).toFixed(4)} ms</b><span class="meter"><i style="width:${pct.toFixed(1)}%"></i></span></td>
        </tr>`;
    }).join('');
}

/* =====================================================================
   Wiring
   ===================================================================== */
function debounce(fn, ms = 150) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }

function setupInteractions() {
    $('inventorySearch').addEventListener('input', debounce(e => { view.search = e.target.value; renderInventoryTable(); }, 120));
    $('categoryFilter').addEventListener('change', e => { view.category = e.target.value; renderInventoryTable(); });
    $('cityFilter').addEventListener('change', e => { view.city = e.target.value; renderInventoryTable(); });
    $('lowOnly').addEventListener('change', e => { view.lowOnly = e.target.checked; renderInventoryTable(); });

    document.querySelector('#inventoryTable thead').addEventListener('click', e => {
        const th = e.target.closest('th[data-sort]');
        if (!th) return;
        if (view.sortKey === th.dataset.sort) view.sortDir *= -1; else { view.sortKey = th.dataset.sort; view.sortDir = 1; }
        renderInventoryTable();
    });

    $('inventoryTableBody').addEventListener('click', e => {
        const btn = e.target.closest('button[data-act]');
        if (!btn) return;
        const id = btn.closest('tr').dataset.id;
        if (btn.dataset.act === 'edit') {
            setOp('update'); $('editItemSelect').value = id; fillEditForm();
            $('opUpdate').closest('.glass-card').scrollIntoView({ behavior: 'smooth', block: 'center' });
            setTimeout(() => $('editItemQty').focus({ preventScroll: true }), 350);
        } else deleteInventoryItem(id);
    });

    document.querySelectorAll('.segmented .seg[data-op]').forEach(b => b.addEventListener('click', () => setOp(b.dataset.op)));
    $('editItemSelect').addEventListener('change', fillEditForm);
    document.querySelectorAll('input.invalid, input').forEach(el => el.addEventListener('input', () => el.classList.remove('invalid')));

    ['orderItemSelect', 'orderQty'].forEach(id => $(id).addEventListener('input', updateOrderPreview));
    $('orderFilter').addEventListener('click', e => {
        const b = e.target.closest('.seg'); if (!b) return;
        view.orderFilter = b.dataset.status;
        document.querySelectorAll('#orderFilter .seg').forEach(x => x.classList.toggle('active', x === b));
        renderSalesOrders();
    });
    $('salesOrderTableBody').addEventListener('click', e => {
        const btn = e.target.closest('button[data-order]'); if (!btn) return;
        if (btn.dataset.act === 'advance') advanceOrder(btn.dataset.order); else cancelOrder(btn.dataset.order);
    });

    document.querySelectorAll('.chip[data-expr]').forEach(c => c.addEventListener('click', () => { $('exprInput').value = c.dataset.expr; evaluateExpression(); }));
    $('exprHistory').addEventListener('click', e => {
        const li = e.target.closest('li[data-i]'); if (!li) return;
        $('exprInput').value = exprHistory[Number(li.dataset.i)].expr; $('exprInput').focus();
    });

    const slider = $('capacitySlider');
    slider.addEventListener('input', () => { $('capVal').textContent = slider.value + ' kg'; });
    slider.addEventListener('change', () => { if ($('knapsackTab').classList.contains('active')) runLoadOptimization(); });
    document.querySelectorAll('.chip[data-cap]').forEach(c => c.addEventListener('click', () => {
        slider.value = c.dataset.cap; $('capVal').textContent = slider.value + ' kg'; runLoadOptimization();
    }));
}

window.addEventListener('DOMContentLoaded', () => {
    setupPageChrome();
    setupInteractions();
    setupMapInteractions();
    fetchInventory();
    drawWarehouseMap();
});
