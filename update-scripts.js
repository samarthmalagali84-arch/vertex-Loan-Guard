const fs = require('fs');
const files = ['index.html', 'scan.html', 'loans.html', 'lenders.html', 'calculator.html', 'report.html', 'student.html', 'education.html', 'compare.html', 'emergency.html', 'gallery.html'].map(f => 'frontend/' + f);
files.forEach(file => {
    if (fs.existsSync(file)) {
        let content = fs.readFileSync(file, 'utf8');
        if (!content.includes('js/main-3d.js')) {
            content = content.replace('</body>', '    <script src="js/main-3d.js"></script>\n</body>');
            fs.writeFileSync(file, content);
        }
    }
});
