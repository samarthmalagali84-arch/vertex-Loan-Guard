import re

for fname in ['frontend/vendor/three/GLTFLoader.js', 'frontend/vendor/three/DRACOLoader.js']:
    with open(fname, 'r', encoding='utf-8') as f:
        content = f.read()
    imports = re.findall(r'from\s+[\'"]([^\'"]+)[\'"]', content)
    print(fname, 'imports:', set(imports))

