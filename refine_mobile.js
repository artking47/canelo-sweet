const fs = require('fs');

const cssToAppend = `

/* ═════════════════════════════════════════════ MOBILE OPTIMIZATION */
@media (max-width: 768px) {
    /* Main Layout Refinements */
    .app-layout {
        flex-direction: column;
    }
    
    .main-content {
        padding: 16px;
        padding-bottom: 120px; /* Space for sticky summary */
    }

    .ingredient-section {
        border-radius: var(--r-md);
    }

    .section-header {
        padding: 16px;
    }

    /* Convert Table to Cards on Mobile */
    .cost-table, .cost-table tbody, .cost-table tr, .cost-table td {
        display: block;
        width: 100%;
    }
    
    .cost-table thead {
        display: none; /* Hide headers on mobile */
    }
    
    .cost-table tr {
        background: var(--bg);
        border: 1px solid var(--border);
        border-radius: var(--r-md);
        margin-bottom: 16px;
        padding: 16px;
        position: relative;
        box-shadow: var(--sh-sm);
    }
    
    .cost-table td {
        border: none;
        padding: 6px 0;
        display: flex;
        align-items: center;
        justify-content: space-between;
    }
    
    /* Add labels using ::before */
    .col-name::before { content: "Producto"; font-weight: 600; font-size: 12px; color: var(--text-muted); text-transform: uppercase; }
    .col-type::before { content: "Tipo"; font-weight: 600; font-size: 12px; color: var(--text-muted); text-transform: uppercase; }
    .col-pres::before { content: "Presentación"; font-weight: 600; font-size: 12px; color: var(--text-muted); text-transform: uppercase; }
    .col-cost::before { content: "Costo ($)"; font-weight: 600; font-size: 12px; color: var(--text-muted); text-transform: uppercase; }
    .col-costgr::before { content: "Costo gr/u"; font-weight: 600; font-size: 12px; color: var(--text-muted); text-transform: uppercase; }
    .col-qty::before { content: "Cant. Receta"; font-weight: 600; font-size: 12px; color: var(--text-muted); text-transform: uppercase; }
    .col-result::before { content: "Costo Total"; font-weight: 600; font-size: 12px; color: var(--text-muted); text-transform: uppercase; }
    
    .cost-table td .inp,
    .cost-table td .auto-value {
        width: 60%;
        text-align: right;
        padding: 8px 12px;
        background: #fff;
    }
    
    select.inp {
        background-position: right 10px center;
    }
    
    .col-action {
        position: absolute;
        top: 16px;
        right: 16px;
        width: auto;
        padding: 0;
    }
    
    .col-name { padding-right: 40px !important; }
    .col-name .inp { width: 100%; text-align: left; font-weight: 700; font-size: 16px; background: transparent; padding: 0; border: none; }
    .col-name::before { display: none; }
    
    .result-value {
        font-size: 18px;
    }

    /* Sticky Bottom Summary for Mobile */
    .summary-panel {
        position: fixed;
        bottom: 0;
        left: 0;
        right: 0;
        width: 100%;
        height: auto;
        background: rgba(255, 255, 255, 0.9);
        backdrop-filter: blur(20px);
        -webkit-backdrop-filter: blur(20px);
        border-top: 1px solid var(--primary-10);
        box-shadow: 0 -10px 40px rgba(105, 111, 199, 0.15);
        color: var(--text);
        padding: 16px 20px;
        z-index: 100;
        flex-direction: row;
        align-items: center;
        justify-content: space-between;
        border-radius: var(--r-lg) var(--r-lg) 0 0;
    }
    
    /* Hide detailed breakdown on mobile */
    .summary-panel h2,
    .summary-breakdown,
    .summary-total-row,
    .summary-group {
        display: none !important;
    }
    
    .final-box {
        background: transparent;
        box-shadow: none;
        padding: 0;
        text-align: left;
        color: var(--text);
    }
    
    .final-label {
        color: var(--text-muted);
        font-size: 12px;
        margin-bottom: 2px;
    }
    
    .final-price {
        color: var(--primary);
        font-size: 28px;
    }
    
    .final-hint {
        display: none;
    }
    
    #btn-invoice {
        margin: 0;
        width: auto;
        padding: 12px 20px;
        border-radius: var(--r-full);
    }
}
`;

fs.appendFileSync('style.css', cssToAppend);
console.log('Mobile styles appended.');
