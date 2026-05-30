const fs = require('fs');

const html = `<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
    <title>Canelo Sweet — Calculadora de Costos de Pastelería</title>
    <!-- Google Fonts: Outfit y Inter (Design System "Artisanal Precision") -->
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Outfit:wght@500;600;700;800&display=swap" rel="stylesheet">
    <!-- Remix Icons -->
    <link href="https://cdn.jsdelivr.net/npm/remixicon@3.5.0/fonts/remixicon.css" rel="stylesheet">
    <link rel="stylesheet" href="style.css">
</head>
<body>
    <header class="app-header">
        <div class="brand">
            <div class="brand-icon">
                <i class="ri-cupcake-fill"></i>
            </div>
            <div class="brand-text">
                <h1>Canelo Sweet</h1>
                <p>Calculadora de Costos de Pastelería</p>
            </div>
        </div>
        <div class="header-actions">
            <div class="recipe-name-wrap">
                <input type="text" id="recipe-name" placeholder="Nombre de la receta..." autocomplete="off">
                <i class="ri-edit-line"></i>
            </div>
            <button id="btn-new" class="btn btn-ghost"><i class="ri-add-line"></i> Nueva</button>
            <button id="btn-save" class="btn btn-primary"><i class="ri-save-3-line"></i> Guardar</button>
            <button id="btn-load" class="btn btn-secondary"><i class="ri-folder-open-line"></i> Cargar</button>
            <button id="btn-theme-toggle" class="btn btn-ghost btn-theme" title="Cambiar tema">
                <i class="ri-sun-line" id="theme-icon"></i>
            </button>
        </div>
    </header>

    <div class="app-layout">
        <main class="main-content">
            <!-- DASHBOARD WIDGETS -->
            <div class="dashboard-grid">
                <div class="db-card card-cost">
                    <div class="db-card-icon"><i class="ri-coins-line"></i></div>
                    <div class="db-card-info">
                        <span class="db-card-label">Costo Materiales</span>
                        <h3 class="db-card-value" id="db-cost-val">$0.00</h3>
                    </div>
                </div>
                <div class="db-card card-margin">
                    <div class="db-card-icon"><i class="ri-percent-line"></i></div>
                    <div class="db-card-info">
                        <span class="db-card-label">Margen</span>
                        <h3 class="db-card-value" id="db-margin-val">30%</h3>
                    </div>
                </div>
                <div class="db-card card-price">
                    <div class="db-card-icon"><i class="ri-money-dollar-circle-line"></i></div>
                    <div class="db-card-info">
                        <span class="db-card-label">Precio de Venta</span>
                        <h3 class="db-card-value" id="db-price-val">$0.00</h3>
                    </div>
                </div>
            </div>

            <div class="formula-banner">
                <div class="formula-icon"><i class="ri-calculator-line"></i></div>
                <div class="formula-text">
                    <strong>Fórmula de Costos:</strong>
                    <span class="formula-chip">Costo en gr = Costo del producto ÷ Presentación</span>
                    <span class="formula-sep"><i class="ri-arrow-right-line"></i></span>
                    <span class="formula-chip">Costo en receta = Costo en gr × Cantidad en receta</span>
                </div>
            </div>

            <!-- SECCIÓN 1: PONQUÉ -->
            <section class="ingredient-section" id="section-ponque">
                <div class="section-header">
                    <div class="sh-left">
                        <span class="section-number bg-ponque">1</span>
                        <h2><i class="ri-cake-3-line"></i> Materiales del Ponqué</h2>
                    </div>
                    <div class="sh-right">
                        <div class="section-subtotal">Subtotal: <span id="sub-ponque">$0.00</span></div>
                    </div>
                </div>
                <div class="ingredient-list" id="tbody-ponque"></div>
                <button class="btn btn-add" data-section="ponque">
                    <i class="ri-add-circle-line"></i> Agregar Ingrediente
                </button>
            </section>

            <!-- SECCIÓN 2: RELLENO -->
            <section class="ingredient-section" id="section-relleno">
                <div class="section-header">
                    <div class="sh-left">
                        <span class="section-number bg-relleno">2</span>
                        <h2><i class="ri-drop-line"></i> Materiales del Relleno</h2>
                    </div>
                    <div class="sh-right">
                        <div class="section-subtotal">Subtotal: <span id="sub-relleno">$0.00</span></div>
                        <label class="toggle-switch">
                            <input type="checkbox" id="toggle-relleno" checked>
                            <span class="toggle-slider"></span>
                        </label>
                    </div>
                </div>
                <div id="content-relleno">
                    <div class="ingredient-list" id="tbody-relleno"></div>
                    <button class="btn btn-add" data-section="relleno">
                        <i class="ri-add-circle-line"></i> Agregar Ingrediente
                    </button>
                </div>
                <div class="section-disabled-msg hidden" id="disabled-relleno">
                    <i class="ri-close-circle-line"></i> Relleno desactivado — no se incluirá en el cálculo
                </div>
            </section>

            <!-- SECCIÓN 3: DECORACIÓN -->
            <section class="ingredient-section" id="section-decoracion">
                <div class="section-header">
                    <div class="sh-left">
                        <span class="section-number bg-decoracion">3</span>
                        <h2><i class="ri-sparkling-line"></i> Materiales de Decoración</h2>
                    </div>
                    <div class="sh-right">
                        <div class="section-subtotal">Subtotal: <span id="sub-decoracion">$0.00</span></div>
                        <label class="toggle-switch">
                            <input type="checkbox" id="toggle-decoracion" checked>
                            <span class="toggle-slider"></span>
                        </label>
                    </div>
                </div>
                <div id="content-decoracion">
                    <div class="ingredient-list" id="tbody-decoracion"></div>
                    <button class="btn btn-add" data-section="decoracion">
                        <i class="ri-add-circle-line"></i> Agregar Ingrediente
                    </button>
                </div>
                <div class="section-disabled-msg hidden" id="disabled-decoracion">
                    <i class="ri-close-circle-line"></i> Decoración desactivada — no se incluirá en el cálculo
                </div>
            </section>
        </main>

        <!-- PANEL DE RESUMEN -->
        <aside class="summary-panel">
            <h2><i class="ri-bar-chart-box-line"></i> Resumen de Costos</h2>
            <div class="summary-breakdown">
                <div class="breakdown-row">
                    <span class="dot dot-ponque"></span>
                    <span class="breakdown-label">Ponqué</span>
                    <span class="breakdown-value" id="sum-ponque">$0.00</span>
                </div>
                <div class="breakdown-row" id="row-relleno">
                    <span class="dot dot-relleno"></span>
                    <span class="breakdown-label">Relleno</span>
                    <span class="breakdown-value" id="sum-relleno">$0.00</span>
                </div>
                <div class="breakdown-row" id="row-decoracion">
                    <span class="dot dot-decoracion"></span>
                    <span class="breakdown-label">Decoración</span>
                    <span class="breakdown-value" id="sum-decoracion">$0.00</span>
                </div>
            </div>

            <div class="summary-total-row">
                <span>Total Materiales</span>
                <span class="total-value" id="grand-total">$0.00</span>
            </div>

            <div class="summary-group">
                <label for="rounded-cost">Costo Base a Usar (Redondeo)</label>
                <div class="input-with-icon">
                    <span class="input-icon">$</span>
                    <input type="number" id="rounded-cost" step="0.01" value="0.00">
                </div>
                <small>Se llena automáticamente. Edítalo para redondear.</small>
            </div>

            <div class="summary-group">
                <label for="profit-margin">Margen de Ganancia</label>
                <div class="margin-btns">
                    <button class="btn-margin active" data-margin="30">30%</button>
                    <button class="btn-margin" data-margin="40">40%</button>
                    <button class="btn-margin" data-margin="50">50%</button>
                    <button class="btn-margin" data-margin="60">60%</button>
                </div>
                <div class="input-with-icon input-suffix">
                    <input type="number" id="profit-margin" step="1" value="30" min="0">
                    <span class="input-icon">%</span>
                </div>
            </div>

            <div class="final-box">
                <div class="final-box-inner">
                    <span class="final-label">Precio de Venta</span>
                    <span class="final-price" id="final-price">$0.00</span>
                    <span class="final-hint" id="final-hint"></span>
                </div>
                <button id="btn-invoice" class="btn btn-invoice">
                    <i class="ri-file-list-3-line"></i> Generar Presupuesto
                </button>
            </div>
        </aside>
    </div>

    <!-- TEMPLATE -->
    <template id="row-template">
        <div class="ingredient-card ingredient-row">
            <div class="ing-cell col-name">
                <input type="text" class="inp inp-name" placeholder="Ingrediente...">
            </div>
            <div class="ing-cell col-type">
                <select class="inp inp-type">
                    <option value="formula">Fórmula</option>
                    <option value="fixed">Costo Fijo</option>
                </select>
            </div>
            <div class="ing-cell col-pres">
                <label class="cell-lbl">Presentación</label>
                <input type="number" class="inp inp-pres" step="0.01" min="0" placeholder="1000">
            </div>
            <div class="ing-cell col-cost">
                <label class="cell-lbl">Costo ($)</label>
                <input type="number" class="inp inp-cost" step="0.01" min="0" placeholder="0.00">
            </div>
            <div class="ing-cell col-costgr">
                <label class="cell-lbl">Costo gr/u</label>
                <span class="auto-value data-mono" data-field="costgr">—</span>
            </div>
            <div class="ing-cell col-qty">
                <label class="cell-lbl">Cant. Receta</label>
                <input type="number" class="inp inp-qty" step="0.01" min="0" placeholder="1000">
            </div>
            <div class="ing-cell col-result">
                <label class="cell-lbl">Total</label>
                <span class="auto-value result-value data-mono" data-field="result">$0.00</span>
            </div>
            <div class="ing-cell col-action">
                <button class="btn-del" title="Eliminar"><i class="ri-delete-bin-6-line"></i></button>
            </div>
        </div>
    </template>

    <div id="modal-overlay" class="modal-overlay hidden">
        <div class="modal-box">
            <div class="modal-head">
                <h2><i class="ri-book-open-line"></i> Recetas Guardadas</h2>
                <button id="btn-close-modal" class="btn-close"><i class="ri-close-line"></i></button>
            </div>
            <ul id="recipes-list" class="recipes-list">
                <li class="recipes-empty">No hay recetas guardadas aún.</li>
            </ul>
        </div>
    </div>

    <!-- Modal de Presupuesto (Mismo que antes) -->
    <div id="invoice-overlay" class="modal-overlay hidden">
        <!-- Contenido omitido para mantener script corto, copiado original -->
    </div>
    <div id="toast" class="toast hidden"></div>
    <script src="app.js"></script>
</body>
</html>
`;

// Conservar el modal original leyendo el actual y reemplazando 
const currentHtml = fs.readFileSync('index.html', 'utf8');
const invoiceMatch = currentHtml.match(/<div id="invoice-overlay" class="modal-overlay hidden">[\s\S]*?<!-- Notificación toast -->/);

let finalHtml = html;
if(invoiceMatch) {
    finalHtml = html.replace(/<div id="invoice-overlay" class="modal-overlay hidden">[\s\S]*?<div id="toast"/, invoiceMatch[0].replace('<!-- Notificación toast -->', '') + '<div id="toast"');
}

fs.writeFileSync('index.html', finalHtml);
console.log('HTML rebuilt successfully.');
