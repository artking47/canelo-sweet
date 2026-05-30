const fs = require('fs');

let css = fs.readFileSync('style.css', 'utf8');

// Extract everything from /* ══════════════════════════════════════════════════════════ MODAL PRESUPUESTO / INVOICE onwards
const invoiceIndex = css.indexOf('/* ══════════════════════════════════════════════════════════\\n   MODAL PRESUPUESTO / INVOICE');
let invoiceCss = '';
if (invoiceIndex !== -1) {
    invoiceCss = css.substring(invoiceIndex);
}

const newCss = `
:root {
    /* ─── Colores principales (Artisanal Precision) ─── */
    --primary:        #696FC7;
    --primary-light:  #A7AAE1;
    --primary-dark:   #4E54A6;
    --primary-10:     rgba(105, 111, 199, 0.10);
    --primary-20:     rgba(105, 111, 199, 0.20);

    --peach:          #F5D3C4;
    --peach-light:    #FDF3EF;
    --peach-dark:     #D4AD9B;

    --pink:           #F2AEBB;
    --pink-dark:      #D98897;

    --bg:             #f8f9fa;
    --surface:        rgba(255, 255, 255, 0.8);
    --text:           #2B2D42;
    --text-muted:     #767683;
    --border:         #E8EAF6;
    --danger:         #ba1a1a;
    --danger-bg:      #ffdad6;

    /* ─── Sombras Glassmorphism ─── */
    --sh-glass: 0 8px 32px rgba(105, 111, 199, 0.05);
    --sh-hover: 0 12px 40px rgba(105, 111, 199, 0.1);
    
    /* ─── Radios ─── */
    --r-sm: 8px;
    --r-md: 16px;
    --r-lg: 24px;  /* 3xl en el doc de Stitch */
    --r-full: 9999px;

    /* ─── Transición global ─── */
    --ease: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

* { box-sizing: border-box; margin: 0; padding: 0; }

body {
    font-family: 'Inter', sans-serif;
    background-color: var(--bg);
    color: var(--text);
    line-height: 1.5;
    -webkit-font-smoothing: antialiased;
}

h1, h2, h3, .brand-text {
    font-family: 'Outfit', sans-serif;
}

.data-mono {
    font-family: 'Inter', monospace;
    font-weight: 500;
    letter-spacing: -0.01em;
}

/* ═════════════════════════════════════════════════ HEADER */
.app-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 24px 64px;
    background: transparent;
}

.brand {
    display: flex;
    align-items: center;
    gap: 16px;
}
.brand-icon {
    width: 48px; height: 48px;
    background: var(--primary);
    color: #fff;
    border-radius: var(--r-md);
    display: flex; align-items: center; justify-content: center;
    font-size: 24px;
}
.brand-text h1 { font-size: 24px; color: var(--primary); font-weight: 700; line-height: 1; }
.brand-text p { font-size: 13px; color: var(--text-muted); }

.header-actions { display: flex; gap: 12px; align-items: center; }

/* Inputs Globales */
input.inp, select.inp, .recipe-name-wrap input {
    background: rgba(255, 255, 255, 0.9);
    border: 1px solid var(--primary-light);
    border-radius: var(--r-md);
    padding: 12px 16px;
    font-family: 'Inter', sans-serif;
    font-size: 16px;
    color: var(--text);
    transition: var(--ease);
}
input.inp:focus, select.inp:focus, .recipe-name-wrap input:focus {
    outline: none;
    border-color: var(--primary);
    box-shadow: 0 0 0 4px var(--primary-10);
}

.recipe-name-wrap { position: relative; }
.recipe-name-wrap i { position: absolute; right: 16px; top: 14px; color: var(--primary-light); }

.btn {
    padding: 12px 24px;
    border-radius: var(--r-md);
    font-family: 'Inter', sans-serif;
    font-weight: 600;
    cursor: pointer;
    border: none;
    display: inline-flex; align-items: center; gap: 8px;
    transition: var(--ease);
}
.btn-primary { background: var(--primary); color: #fff; }
.btn-primary:hover { filter: brightness(1.1); transform: translateY(-1px); }
.btn-secondary { background: rgba(167, 170, 225, 0.15); color: var(--primary); border: 1px solid var(--primary-10); }
.btn-secondary:hover { background: rgba(167, 170, 225, 0.25); }
.btn-ghost { background: transparent; color: var(--primary); }
.btn-ghost:hover { background: rgba(167, 170, 225, 0.1); }

/* ═════════════════════════════════════════════════ LAYOUT BENTO */
.app-layout {
    display: grid;
    grid-template-columns: 8fr 4fr;
    gap: 32px;
    padding: 0 64px 64px 64px;
    max-width: 1600px;
    margin: 0 auto;
    align-items: start;
}

/* ═════════════════════════════════════════════════ MAIN CONTENT */
.formula-banner {
    background: var(--surface);
    backdrop-filter: blur(24px);
    border: 1px solid rgba(255,255,255,0.4);
    border-radius: var(--r-lg);
    padding: 16px 24px;
    margin-bottom: 32px;
    display: flex; gap: 16px; align-items: center;
    box-shadow: var(--sh-glass);
}
.formula-icon { color: var(--primary); font-size: 24px; }
.formula-text { font-size: 14px; display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.formula-chip { background: var(--primary-10); color: var(--primary); padding: 4px 12px; border-radius: var(--r-full); font-weight: 500; }
.formula-sep { color: var(--text-muted); }

/* Secciones de ingredientes */
.ingredient-section {
    background: var(--surface);
    backdrop-filter: blur(24px);
    border: 1px solid rgba(255,255,255,0.6);
    border-radius: var(--r-lg);
    padding: 24px;
    margin-bottom: 32px;
    box-shadow: var(--sh-glass);
}
.section-header {
    display: flex; justify-content: space-between; align-items: center;
    margin-bottom: 24px;
}
.sh-left { display: flex; align-items: center; gap: 12px; }
.sh-right { display: flex; align-items: center; gap: 16px; }

.section-number {
    width: 32px; height: 32px; border-radius: var(--r-full);
    display: flex; align-items: center; justify-content: center;
    color: #fff; font-weight: 700; font-size: 14px;
}
.bg-ponque { background: var(--primary); }
.bg-relleno { background: var(--primary-light); }
.bg-decoracion { background: var(--pink-dark); }

.ingredient-section h2 { font-size: 20px; color: var(--primary); display: flex; align-items: center; gap: 8px;}
.section-subtotal { font-weight: 600; color: var(--text); background: #fff; padding: 6px 16px; border-radius: var(--r-full); border: 1px solid var(--border); box-shadow: var(--sh-glass); }

/* Toggle Switch */
.toggle-switch { position: relative; display: inline-block; width: 48px; height: 26px; }
.toggle-switch input { opacity: 0; width: 0; height: 0; }
.toggle-slider { position: absolute; cursor: pointer; top: 0; left: 0; right: 0; bottom: 0; background-color: var(--border); transition: .4s; border-radius: 26px; }
.toggle-slider:before { position: absolute; content: ""; height: 20px; width: 20px; left: 3px; bottom: 3px; background-color: white; transition: .4s; border-radius: 50%; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
input:checked + .toggle-slider { background-color: var(--primary); }
input:checked + .toggle-slider:before { transform: translateX(22px); }

/* GRID DE INGREDIENTES */
.ingredient-list { display: flex; flex-direction: column; gap: 12px; margin-bottom: 16px; }
.ingredient-card {
    display: grid;
    grid-template-columns: 2.5fr 1.2fr 1fr 1fr 1fr 1fr 1.2fr 40px;
    gap: 12px;
    align-items: center;
    background: #fff;
    border: 1px solid var(--border);
    border-radius: var(--r-md);
    padding: 12px 16px;
    transition: var(--ease);
}
.ingredient-card:hover { border-color: var(--primary-light); box-shadow: var(--sh-hover); transform: translateY(-1px); }

.ing-cell { display: flex; flex-direction: column; gap: 4px; }
.cell-lbl { font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; color: var(--text-muted); }

.inp-name { font-weight: 600; color: var(--primary); border: none; background: transparent; padding: 8px 0; border-bottom: 2px solid transparent; border-radius: 0; }
.inp-name:focus { box-shadow: none; border-bottom: 2px solid var(--primary); }

.ing-cell .inp { padding: 8px 12px; width: 100%; }

.auto-value { font-size: 15px; color: var(--text-muted); padding: 8px 0; }
.result-value { color: var(--primary); font-weight: 700; font-size: 16px; }

.btn-del {
    background: var(--danger-bg); color: var(--danger); width: 32px; height: 32px;
    border-radius: var(--r-sm); border: none; cursor: pointer; display: flex; align-items: center; justify-content: center;
    transition: var(--ease); align-self: flex-end; margin-bottom: 4px;
}
.btn-del:hover { background: var(--danger); color: #fff; }

.cell-disabled { opacity: 0.3; pointer-events: none; }

.btn-add {
    width: 100%;
    border: 1px dashed var(--primary-light);
    background: rgba(255,255,255,0.5);
    color: var(--primary);
    justify-content: center;
    padding: 16px;
}
.btn-add:hover { background: var(--primary-10); border-style: solid; border-color: var(--primary); }

/* ═════════════════════════════════════════════════ SUMMARY PANEL */
.summary-panel {
    background: rgba(255,255,255,0.6);
    backdrop-filter: blur(40px);
    -webkit-backdrop-filter: blur(40px);
    border: 1px solid rgba(255,255,255,0.8);
    border-radius: var(--r-lg);
    padding: 32px;
    box-shadow: 0 24px 60px rgba(105, 111, 199, 0.08);
    position: sticky;
    top: 32px;
}

.summary-panel h2 { font-size: 22px; color: var(--primary); margin-bottom: 24px; display: flex; align-items: center; gap: 8px; }

.summary-breakdown { display: flex; flex-direction: column; gap: 12px; margin-bottom: 24px; padding-bottom: 24px; border-bottom: 1px solid var(--border); }
.breakdown-row { display: flex; align-items: center; font-size: 15px; }
.dot { width: 10px; height: 10px; border-radius: 50%; margin-right: 12px; }
.dot-ponque { background: var(--primary); }
.dot-relleno { background: var(--primary-light); }
.dot-decoracion { background: var(--pink-dark); }
.breakdown-label { flex: 1; color: var(--text-muted); font-weight: 500; }
.breakdown-value { font-weight: 600; color: var(--text); }

.summary-total-row { display: flex; justify-content: space-between; align-items: center; font-size: 18px; font-weight: 700; margin-bottom: 32px; }
.total-value { color: var(--primary); font-family: 'Outfit'; font-size: 24px; }

.summary-group { margin-bottom: 24px; }
.summary-group label { display: block; font-size: 13px; font-weight: 600; color: var(--text-muted); margin-bottom: 8px; }
.input-with-icon { position: relative; }
.input-icon { position: absolute; left: 16px; top: 12px; color: var(--primary); font-weight: 700; }
.input-with-icon input { width: 100%; padding-left: 36px; }
.input-suffix .input-icon { left: auto; right: 16px; }
.input-suffix input { padding-left: 16px; padding-right: 36px; }
.summary-group small { display: block; font-size: 11px; color: var(--text-muted); margin-top: 6px; }

.margin-btns { display: flex; gap: 8px; margin-bottom: 12px; }
.btn-margin { flex: 1; padding: 8px 0; border-radius: var(--r-sm); border: 1px solid var(--border); background: #fff; color: var(--text); cursor: pointer; font-weight: 600; transition: var(--ease); }
.btn-margin.active { background: var(--primary); color: #fff; border-color: var(--primary); }

.final-box {
    background: var(--peach);
    border-radius: var(--r-lg);
    padding: 24px;
    text-align: center;
    box-shadow: 0 12px 30px rgba(245, 211, 196, 0.4);
    margin-top: 32px;
}
.final-label { display: block; font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: var(--primary-dark); margin-bottom: 8px; }
.final-price { display: block; font-size: 48px; font-family: 'Outfit'; font-weight: 800; color: var(--primary); line-height: 1; margin-bottom: 8px; }
.final-hint { display: block; font-size: 12px; color: var(--primary-dark); opacity: 0.8; }

.btn-invoice { width: 100%; margin-top: 16px; background: var(--primary); color: #fff; padding: 16px; border-radius: var(--r-full); box-shadow: 0 4px 16px rgba(105, 111, 199, 0.3); }
.btn-invoice:hover { background: var(--primary-dark); box-shadow: 0 8px 24px rgba(105, 111, 199, 0.4); }

/* UTILS */
.hidden { display: none !important; }

/* ═════════════════════════════════════════════════ RESPONSIVE / MOBILE */
@media (max-width: 1200px) {
    .app-layout { grid-template-columns: 1fr; padding: 0 32px 32px 32px; }
    .app-header { padding: 24px 32px; }
    .summary-panel { position: static; display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }
    .summary-panel h2, .final-box { grid-column: 1 / -1; }
}

@media (max-width: 768px) {
    .app-layout { padding: 0 16px 120px 16px; }
    .app-header { flex-direction: column; padding: 16px; gap: 16px; }
    .header-actions { width: 100%; overflow-x: auto; padding-bottom: 8px; }
    
    .ingredient-card { grid-template-columns: 1fr 1fr; position: relative; padding: 16px; padding-top: 48px; }
    .col-name { grid-column: 1 / -1; position: absolute; top: 16px; left: 16px; right: 48px; }
    .col-action { position: absolute; top: 12px; right: 12px; }
    .col-qty, .col-result { grid-column: 1 / -1; border-top: 1px solid var(--border); padding-top: 12px; margin-top: 4px; }
    
    .summary-panel {
        display: flex; flex-direction: column;
        position: fixed; bottom: 0; left: 0; right: 0;
        padding: 16px; border-radius: var(--r-lg) var(--r-lg) 0 0;
        z-index: 100;
        box-shadow: 0 -10px 40px rgba(0,0,0,0.1);
        background: rgba(255,255,255,0.95);
        border: none; border-top: 1px solid var(--border);
    }
    
    .summary-panel h2, .summary-breakdown, .summary-total-row, .summary-group { display: none !important; }
    .final-box { margin-top: 0; background: transparent; box-shadow: none; padding: 0; display: flex; justify-content: space-between; align-items: center; }
    .final-box-inner { text-align: left; }
    .final-price { font-size: 32px; margin-bottom: 0; }
    .final-hint { display: none; }
    .btn-invoice { width: auto; margin-top: 0; padding: 12px 24px; }
}

`;

fs.writeFileSync('style.css', newCss + '\\n' + invoiceCss);
console.log('CSS completely rebuilt to match Stitch design system.');
