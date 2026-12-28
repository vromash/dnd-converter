/* DnD Converter
 * A right-sidebar panel for Obsidian: D&D unit and currency converter.
 * - Feet ↔ meters, miles ↔ kilometers, pounds ↔ kilograms (two-way input).
 * - D&D coins: copper / silver / electrum / gold / platinum — from → to picker.
 * - Swap button in every row; values reconvert as you type.
 * Vanilla JS, no build step.
 */
'use strict';

const { ItemView, Plugin } = require('obsidian');

const VIEW_TYPE = 'dnd-converter-view';

// converter rows: value_in_unit × rate = base value (meters / kilograms)
const UNIT_ROWS = [
    { id: 'length-ft', left: 'Feet', right: 'Meters', rateLeft: 0.3048, rateRight: 1 },
    { id: 'length-mi', left: 'Miles', right: 'Kilometers', rateLeft: 1.609344, rateRight: 1 },
    { id: 'weight-lb', left: 'Pounds', right: 'Kilograms', rateLeft: 0.45359237, rateRight: 1 },
];

// extra rows — hidden inside the collapsible "More conversions" section
const EXTRA_ROWS = [
    { id: 'temp-f', left: '°F', right: '°C', special: 'temp' },
    { id: 'weight-oz', left: 'Ounces', right: 'Grams', rateLeft: 28.349523125, rateRight: 1 },
    { id: 'volume-gal', left: 'Gallons', right: 'Liters', rateLeft: 3.785411784, rateRight: 1 },
];

// coins: exchange rate to gold
const CURRENCIES = [
    { id: 'cp', name: 'Copper (cp)', toGold: 0.01 },
    { id: 'sp', name: 'Silver (sp)', toGold: 0.1 },
    { id: 'ep', name: 'Electrum (ep)', toGold: 0.5 },
    { id: 'gp', name: 'Gold (gp)', toGold: 1 },
    { id: 'pp', name: 'Platinum (pp)', toGold: 10 },
];

const DEFAULT_STATE = {
    rows: {
        'length-ft': ['', ''], 'length-mi': ['', ''], 'weight-lb': ['', ''],
        'temp-f': ['', ''], 'weight-oz': ['', ''], 'volume-gal': ['', ''],
    },
    money: { from: 'gp', to: 'pp', left: '', right: '' },
};

// ---------------------------------------------------------------- utilities

/** '1.5' / '1,5' → 1.5; garbage → null */
function parseNum(s) {
    const n = parseFloat(String(s).trim().replace(',', '.'));
    return Number.isFinite(n) ? n : null;
}

/** Compact output: up to 4 decimals, trailing zeros trimmed */
function fmt(n) {
    if (!Number.isFinite(n)) return '';
    const fixed = Math.abs(n) >= 1000 ? n.toFixed(1) : n.toFixed(4);
    return String(parseFloat(fixed));
}

/** v in fromRate units → toRate units */
function convert(v, fromRate, toRate) {
    return (v * fromRate) / toRate;
}

// ---------------------------------------------------------------- view

class ConverterView extends ItemView {
    constructor(leaf, plugin) {
        super(leaf);
        this.plugin = plugin;
    }

    getViewType() { return VIEW_TYPE; }
    getDisplayText() { return 'DnD Converter'; }
    getIcon() { return 'ruler'; }

    async onOpen() {
        const root = this.contentEl.createDiv({ cls: 'dnd-converter' });
        root.createEl('h4', { text: 'DnD Converter' });

        for (const row of UNIT_ROWS) this.buildUnitRow(root, row);

        const details = root.createEl('details', { cls: 'dnd-conv-more' });
        details.createEl('summary', { text: 'More conversions' });
        for (const row of EXTRA_ROWS) this.buildUnitRow(details, row);

        root.createEl('hr');
        this.buildMoneyRow(root);
    }

    async onClose() { /* state is saved on every change */ }

    /** one row: unit A ⇄ unit B */
    buildUnitRow(root, row) {
        const saved = this.plugin.state.rows[row.id] || ['', ''];
        // текущие единицы строки: меняются кнопкой ⇄, пересчёт всегда идёт по ним
        const units = {
            left: { label: row.left, rate: row.rateLeft },
            right: { label: row.right, rate: row.rateRight },
        };
        const wrap = root.createDiv({ cls: 'dnd-conv-row' });

        const labelL = wrap.createDiv({ cls: 'dnd-conv-label', text: row.left });
        const inputL = wrap.createEl('input', { cls: 'dnd-conv-input' });
        inputL.type = 'text';
        inputL.setAttribute('inputmode', 'decimal');
        inputL.value = saved[0];

        const swap = wrap.createEl('button', { cls: 'dnd-conv-swap clickable-icon' });
        swap.setText('⇄');
        swap.setAttribute('aria-label', 'Swap units');

        const inputR = wrap.createEl('input', { cls: 'dnd-conv-input' });
        inputR.type = 'text';
        inputR.setAttribute('inputmode', 'decimal');
        inputR.value = saved[1];

        const labelR = wrap.createDiv({ cls: 'dnd-conv-label', text: row.right });

        const persist = () => {
            this.plugin.state.rows[row.id] = [inputL.value, inputR.value];
            this.plugin.saveState();
        };
        const recalc = (source) => {
            const from = source === 'left' ? inputL : inputR;
            const to = source === 'left' ? inputR : inputL;
            const v = parseNum(from.value);
            let result = '';
            if (v !== null) {
                if (row.special === 'temp') {
                    // формула зависит от того, где сейчас °F
                    const fOnLeft = units.left.label === '°F';
                    result = (source === 'left') === fOnLeft
                        ? fmt((v - 32) * (5 / 9))
                        : fmt(v * (9 / 5) + 32);
                } else {
                    const fromRate = source === 'left' ? units.left.rate : units.right.rate;
                    const toRate = source === 'left' ? units.right.rate : units.left.rate;
                    result = fmt(convert(v, fromRate, toRate));
                }
            }
            to.value = result;
            persist();
        };
        inputL.addEventListener('input', () => recalc('left'));
        inputR.addEventListener('input', () => recalc('right'));
        swap.addEventListener('click', () => {
            // меняем местами единицы и значения: величина следует за своей единицей
            const u = units.left;
            units.left = units.right;
            units.right = u;
            const tl = labelL.textContent, tv = inputL.value;
            labelL.setText(units.left.label);
            labelR.setText(units.right.label);
            inputL.value = inputR.value;
            inputR.value = tv;
            persist();
        });
    }

    /** money row: amount → [from coin] ⇄ [to coin] → result */
    buildMoneyRow(root) {
        const saved = this.plugin.state.money;
        root.createDiv({ cls: 'dnd-conv-label', text: 'Coins' });
        const wrap = root.createDiv({ cls: 'dnd-conv-row dnd-conv-money' });

        const colL = wrap.createDiv({ cls: 'dnd-conv-col' });
        const inputL = colL.createEl('input', { cls: 'dnd-conv-input' });
        inputL.type = 'text';
        inputL.setAttribute('inputmode', 'decimal');
        inputL.value = saved.left || '';
        const selL = colL.createEl('select', { cls: 'dnd-conv-select dropdown' });

        const swap = wrap.createEl('button', { cls: 'dnd-conv-swap clickable-icon' });
        swap.setText('⇄');
        swap.setAttribute('aria-label', 'Swap coins');

        const colR = wrap.createDiv({ cls: 'dnd-conv-col' });
        const inputR = colR.createEl('input', { cls: 'dnd-conv-input' });
        inputR.type = 'text';
        inputR.setAttribute('inputmode', 'decimal');
        inputR.value = saved.right || '';
        const selR = colR.createEl('select', { cls: 'dnd-conv-select dropdown' });

        for (const c of CURRENCIES) {
            selL.createEl('option', { value: c.id, text: c.name });
            selR.createEl('option', { value: c.id, text: c.name });
        }
        selL.value = saved.from || 'gp';
        selR.value = saved.to || 'pp';

        const rateOf = (id) => CURRENCIES.find((c) => c.id === id).toGold;
        const persist = () => {
            this.plugin.state.money = { from: selL.value, to: selR.value, left: inputL.value, right: inputR.value };
            this.plugin.saveState();
        };
        // стандартный конвертер: ввод в любом поле меняет противоположное;
        // смена любой монеты пересчитывает правое поле из левого
        const recalc = (source) => {
            const from = source === 'left' ? inputL : inputR;
            const to = source === 'left' ? inputR : inputL;
            const fromC = source === 'left' ? selL.value : selR.value;
            const toC = source === 'left' ? selR.value : selL.value;
            const v = parseNum(from.value);
            to.value = v === null ? '' : fmt(convert(v, rateOf(fromC), rateOf(toC)));
            persist();
        };
        inputL.addEventListener('input', () => recalc('left'));
        inputR.addEventListener('input', () => recalc('right'));
        selL.addEventListener('change', () => recalc('left'));
        selR.addEventListener('change', () => recalc('left'));
        swap.addEventListener('click', () => {
            const t = selL.value;
            selL.value = selR.value;
            selR.value = t;
            const tv = inputL.value;
            inputL.value = inputR.value;
            inputR.value = tv;
            persist();
        });
    }
}

// ---------------------------------------------------------------- plugin

module.exports = class DndConverterPlugin extends Plugin {
    async onload() {
        const saved = await this.loadData();
        this.state = {
            rows: Object.assign({}, DEFAULT_STATE.rows, (saved && saved.rows) || {}),
            money: Object.assign({}, DEFAULT_STATE.money, (saved && saved.money) || {}),
        };

        this.registerView(VIEW_TYPE, (leaf) => new ConverterView(leaf, this));

        this.addRibbonIcon('ruler', 'DnD Converter', () => this.activateView());
        this.addCommand({
            id: 'open-dnd-converter',
            name: 'Open DnD converter',
            callback: () => this.activateView(),
        });
    }

    onunload() {
        this.app.workspace.detachLeavesOfType(VIEW_TYPE);
    }

    /** open the panel in the right sidebar */
    async activateView() {
        const { workspace } = this.app;
        const leaf = workspace.getRightLeaf(false);
        if (!leaf) return;
        await leaf.setViewState({ type: VIEW_TYPE, active: true });
        workspace.revealLeaf(leaf);
    }

    saveState() {
        this.saveData({ state: this.state });
    }
};
