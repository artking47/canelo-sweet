const fs = require('fs');
let app = fs.readFileSync('app.js', 'utf8');

// Fix 1: querySelector
app = app.replace(/clone\.querySelector\('tr'\)/g, 'clone.querySelector(".ingredient-card")');

// Fix 2: body-${section} -> content-${section}
app = app.replace(/body-\$\{section\}/g, 'content-${section}');

// Fix 3: querySelectorAll
app = app.replace(/#tbody-\$\{sec\}\str/g, '#tbody-${sec} .ingredient-card');

// Fix 4: total-${sec} -> sub-${sec}
app = app.replace(/total-\$\{sec\}/g, 'sub-${sec}');

fs.writeFileSync('app.js', app);
console.log('app.js bugs fixed!');
