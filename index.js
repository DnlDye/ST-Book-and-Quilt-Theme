/**
 * Dated Antiques — reading-room theme for SillyTavern
 * Injects style.css and adds a small settings drawer under Extensions.
 */

const MODULE_NAME = 'DatedAntiques';
const LINK_ID = 'dated-antiques-style';

const STYLE_URL = new URL('style.css', import.meta.url).href;

function getSettings() {
    const ctx = SillyTavern.getContext();
    if (!ctx.extensionSettings[MODULE_NAME]) {
        ctx.extensionSettings[MODULE_NAME] = { enabled: true };
    }
    const s = ctx.extensionSettings[MODULE_NAME];
    // sin valor guardado el tema va encendido; solo se apaga si él lo apagó
    if (s.enabled === undefined) {
        s.enabled = true;
    }
    return s;
}

function saveSettings() {
    SillyTavern.getContext().saveSettingsDebounced();
}

/** Mete (o saca) el <link> del tema. */
function toggleCss(shouldLoad) {
    const existing = document.getElementById(LINK_ID);
    if (shouldLoad && !existing) {
        const link = document.createElement('link');
        link.id = LINK_ID;
        link.rel = 'stylesheet';
        link.href = STYLE_URL;
        document.head.append(link);
    } else if (!shouldLoad && existing) {
        existing.remove();
    }
}

function buildSettingsUI() {
    const holder = document.getElementById('extensions_settings2');
    if (!holder || document.getElementById(`${MODULE_NAME}-drawer`)) {
        return;
    }

    const settings = getSettings();

    const drawer = document.createElement('div');
    drawer.id = `${MODULE_NAME}-drawer`;
    drawer.classList.add('inline-drawer');
    drawer.innerHTML = `
        <div class="inline-drawer-toggle inline-drawer-header">
            <b>Dated Antiques</b>
            <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
        </div>
        <div class="inline-drawer-content">
            <label class="checkbox_label" for="${MODULE_NAME}-enabled">
                <input id="${MODULE_NAME}-enabled" type="checkbox">
                <span>Enable Dated Antiques</span>
            </label>
            <small><em>black page · cocoa dialogue · bookmark tabs — matte, no blur.</em></small>
        </div>`;

    const toggle = drawer.querySelector('.inline-drawer-toggle');
    const icon = drawer.querySelector('.inline-drawer-icon');
    const content = drawer.querySelector('.inline-drawer-content');
    toggle.addEventListener('click', () => {
        toggle.classList.toggle('open');
        icon.classList.toggle('down');
        icon.classList.toggle('up');
        content.classList.toggle('open');
    });

    const checkbox = drawer.querySelector(`#${MODULE_NAME}-enabled`);
    checkbox.checked = settings.enabled;
    checkbox.addEventListener('change', () => {
        settings.enabled = checkbox.checked;
        toggleCss(settings.enabled);
        saveSettings();
    });

    holder.append(drawer);
}

/**
 * Resaltado de diálogo.
 *
 * SillyTavern solo pinta de --SmartThemeQuoteColor lo que va en <q>, y los
 * modelos escriben comillas rectas normales. Sin esto, el color de diálogo
 * del tema no se ve nunca. Se envuelven los tramos entre comillas en
 * <span class="da-q"> — solo presentación, no toca el texto guardado.
 */
const QUOTE_RE = /("[^"\n]{1,600}"|“[^”\n]{1,600}”)/g;
const SKIP_CLOSEST = 'code,pre,a,.da-q,.mes_buttons,.mes_text_buttons';

function wrapQuotesIn(root) {
    if (!root) return 0;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode(n) {
            const t = n.nodeValue;
            if (!t || (t.indexOf('"') === -1 && t.indexOf('“') === -1)) return NodeFilter.FILTER_REJECT;
            const p = n.parentElement;
            if (!p || p.closest(SKIP_CLOSEST)) return NodeFilter.FILTER_REJECT;
            return NodeFilter.FILTER_ACCEPT;
        },
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);

    let wrapped = 0;
    for (const node of nodes) {
        const parts = node.nodeValue.split(QUOTE_RE);
        if (parts.length < 3) continue;
        const frag = document.createDocumentFragment();
        for (const part of parts) {
            if (!part) continue;
            if ((part.startsWith('"') && part.endsWith('"')) || (part.startsWith('“') && part.endsWith('”'))) {
                const span = document.createElement('span');
                span.className = 'da-q';
                span.textContent = part;
                frag.append(span);
                wrapped++;
            } else {
                frag.append(document.createTextNode(part));
            }
        }
        node.replaceWith(frag);
    }
    return wrapped;
}

let quoteTimer = null;
function scheduleQuotePass() {
    clearTimeout(quoteTimer);
    quoteTimer = setTimeout(() => {
        const s = getSettings();
        if (!s.enabled) return;
        document.querySelectorAll('#chat .mes_text').forEach(el => wrapQuotesIn(el));
    }, 250);
}

function startQuoteHighlighter() {
    const chat = document.getElementById('chat');
    if (!chat) return;
    new MutationObserver(muts => {
        for (const m of muts) {
            if (!m.addedNodes.length) continue;
            const textish = [...m.addedNodes].some(n =>
                n.nodeType === 1 && (n.classList?.contains('mes') || n.querySelector?.('.mes_text')));
            if (textish) { scheduleQuotePass(); return; }
        }
    }).observe(chat, { childList: true, subtree: false });
    scheduleQuotePass();
}

jQuery(() => {
    const settings = getSettings();
    toggleCss(settings.enabled);
    buildSettingsUI();
    startQuoteHighlighter();
});
