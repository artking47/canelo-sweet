const fs = require('fs');
let css = fs.readFileSync('style.css', 'utf8');

// The fixes will be appended to the very end to guarantee they override everything.
const fixes = \`

/* ════════ UX/UI BUG FIXES ════════ */

/* Fix input padding for absolute icons */
.input-with-icon input {
    padding-left: 28px !important;
}
.input-suffix input {
    padding-left: 12px !important;
    padding-right: 28px !important;
}

/* Improve contrast of final price */
.final-box {
    background: var(--peach-light) !important;
    border: 1px solid var(--peach-dark);
}
.final-price {
    color: var(--primary-dark) !important;
    font-weight: 900 !important;
}

/* Tighter gaps between sections */
.ingredient-section {
    margin-bottom: 16px !important;
}
.formula-banner {
    margin-bottom: 16px !important;
}

/* Better symmetry for margin buttons */
.summary-group {
    display: flex;
    flex-direction: column;
}
.margin-btns {
    margin-bottom: 8px !important;
}

@media (max-width: 768px) {
    /* Fix stretched mobile panel */
    .summary-panel {
        top: auto !important;
    }
}
\`;

fs.appendFileSync('style.css', fixes);
console.log('CSS UX Fixes applied');
