const fs = require('fs');
let css = fs.readFileSync('style.css', 'utf8');

// Replace Root
css = css.replace(/:root\s*\{[\s\S]*?--ease:[^;]+;\n\}/, `:root {
    /* ─── Colores principales ─── */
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

    --bg:            #F7F8FC;
    --surface:       #ffffff;
    --text:          #2B2D42;
    --text-muted:    #8D99AE;
    --border:        #E8EAF6;
    --danger:        #EF233C;
    --danger-bg:     #FFEDF0;

    /* ─── Sombras ─── */
    --sh-sm:  0 2px 10px rgba(105, 111, 199, 0.05);
    --sh-md:  0 6px 24px rgba(105, 111, 199, 0.08);
    --sh-lg:  0 12px 40px rgba(105, 111, 199, 0.12);

    /* ─── Radios ─── */
    --r-sm: 12px;
    --r-md: 20px;
    --r-lg: 32px;
    --r-full: 9999px;

    /* ─── Transición global ─── */
    --ease: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}`);

// Replace Variables
css = css.replace(/--purple-light/g, '--primary-light');
css = css.replace(/--purple-dark/g, '--primary-dark');
css = css.replace(/--purple-10/g, '--primary-10');
css = css.replace(/--purple-20/g, '--primary-20');
css = css.replace(/--purple/g, '--primary');

css = css.replace(/--cream-light/g, '--peach-light');
css = css.replace(/--cream-dark/g, '--peach-dark');
css = css.replace(/--cream/g, '--peach');

css = css.replace(/--teal-dark/g, '--primary-dark');
css = css.replace(/--teal/g, '--primary-light');

css = css.replace(/--green-dark/g, '--pink-dark');
css = css.replace(/--green/g, '--pink');

// Enhance aesthetics
css = css.replace(/box-shadow: 0 4px 24px rgba\(116,69,119,0.25\);/g, 'box-shadow: 0 4px 30px rgba(105, 111, 199, 0.15); border-bottom: 1px solid rgba(255, 255, 255, 0.1); backdrop-filter: blur(12px); background: rgba(105, 111, 199, 0.95);');
css = css.replace(/background: linear-gradient\(180deg, var\(--primary-dark\) 0%, var\(--primary\) 100%\);/g, 'background: linear-gradient(145deg, var(--primary), var(--primary-dark)); box-shadow: var(--sh-lg); border: 1px solid var(--primary-10);');

fs.writeFileSync('style.css', css);
console.log('CSS updated successfully');
