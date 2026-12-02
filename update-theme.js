const fs = require('fs');
const files = ['index.html', 'scan.html', 'loans.html', 'lenders.html', 'calculator.html', 'report.html', 'student.html', 'education.html', 'compare.html'].map(f => 'frontend/' + f);
files.forEach(file => {
    if (fs.existsSync(file)) {
        let content = fs.readFileSync(file, 'utf8');
        if (!content.includes('js/theme.js')) {
            content = content.replace('</body>', '    <script src="js/theme.js"></script>\n</body>');
            fs.writeFileSync(file, content);
        }
    }
});
