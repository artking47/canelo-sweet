const fs = require('fs');
const extraCss = fs.readFileSync('ux_fixes.css', 'utf8');
fs.appendFileSync('style.css', '\\n' + extraCss);
console.log('Appended CSS successfully.');
