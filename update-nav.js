const fs = require('fs');
const files = ['index.html', 'scan.html', 'loans.html', 'lenders.html', 'calculator.html', 'report.html', 'student.html', 'education.html', 'compare.html', 'emergency.html', 'gallery.html'].map(f => 'frontend/' + f);
const newNav = `    <nav class="navbar">
        <div class="logo">LoanGuard AI</div>
        <ul class="nav-links">
            <li><a href="index.html">Home</a></li>
            <li><a href="scan.html">Scan</a></li>
            <li><a href="gallery.html">Gallery</a></li>
            <li><a href="loans.html">Find Loan</a></li>
            <li><a href="compare.html">Compare</a></li>
            <li><a href="student.html">Student</a></li>
            <li><a href="education.html">Edu</a></li>
            <li><a href="emergency.html" style="color:var(--danger); font-weight:bold;">🚨 Get Help</a></li>
        </ul>
    </nav>`;

files.forEach(file => {
    if (fs.existsSync(file)) {
        let content = fs.readFileSync(file, 'utf8');
        content = content.replace(/<nav class="navbar">[\s\S]*?<\/nav>/, newNav);
        fs.writeFileSync(file, content);
    }
});
