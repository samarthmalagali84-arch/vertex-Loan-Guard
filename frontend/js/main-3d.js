document.addEventListener('DOMContentLoaded', () => {
    // 1. Health Check
    checkBackendHealth();

    // 2. Cursor Reactive Background
    initInteractiveBackground();
});

async function checkBackendHealth() {
    let footer = document.querySelector('footer');
    if (!footer) return;

    let statusDiv = document.createElement('div');
    statusDiv.id = 'systemStatus';
    statusDiv.style.marginTop = '2rem';
    statusDiv.style.cursor = 'pointer';
    statusDiv.style.display = 'inline-block';
    statusDiv.style.padding = '0.5rem 1rem';
    statusDiv.style.background = 'var(--bg-glass)';
    statusDiv.style.borderRadius = '20px';
    statusDiv.style.border = '1px solid var(--border-color)';
    statusDiv.style.fontSize = '0.8rem';
    
    statusDiv.innerHTML = `Checking System Status...`;
    footer.appendChild(statusDiv);

    try {
        const res = await fetch('/api/health');
        if (res.ok) {
            const data = await res.json();
            statusDiv.innerHTML = data.mode === 'demo' ? '🟡 DEMO MODE' : '🟢 SYSTEM ONLINE';
            statusDiv.onclick = () => alert(`Backend: Online\nDatabase: ${data.database}\nMode: ${data.mode}`);
        } else {
            statusDiv.innerHTML = '🔴 BACKEND OFFLINE';
            statusDiv.onclick = () => alert('Backend Offline - Operating in Local Demo Mode');
        }
    } catch(err) {
        statusDiv.innerHTML = '🔴 BACKEND OFFLINE';
        statusDiv.onclick = () => alert('Backend Offline - Operating in Local Demo Mode');
    }
}

function initInteractiveBackground() {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const bgContainer = document.createElement('div');
    bgContainer.id = 'interactive-bg';
    Object.assign(bgContainer.style, {
        position: 'fixed',
        top: 0, left: 0, width: '100vw', height: '100vh',
        zIndex: -2,
        pointerEvents: 'none',
        perspective: '1000px',
        overflow: 'hidden'
    });

    const elements = ['⛨', '📄', '🔍', '🛡', '💳'];
    const nodes = [];

    for(let i=0; i<15; i++) {
        const node = document.createElement('div');
        node.innerText = elements[Math.floor(Math.random() * elements.length)];
        Object.assign(node.style, {
            position: 'absolute',
            fontSize: (Math.random() * 2 + 1) + 'rem',
            color: 'var(--text-muted)',
            opacity: 0.15,
            left: Math.random() * 100 + 'vw',
            top: Math.random() * 100 + 'vh',
            transition: 'transform 0.5s ease-out'
        });
        
        // Store base transforms
        node.dataset.baseX = (Math.random() - 0.5) * 50;
        node.dataset.baseY = (Math.random() - 0.5) * 50;
        node.dataset.baseZ = (Math.random() - 0.5) * 200 - 100;

        node.style.transform = `translate3d(${node.dataset.baseX}px, ${node.dataset.baseY}px, ${node.dataset.baseZ}px)`;

        bgContainer.appendChild(node);
        nodes.push(node);
    }
    
    document.body.appendChild(bgContainer);

    document.addEventListener('mousemove', (e) => {
        const mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
        const mouseY = (e.clientY / window.innerHeight - 0.5) * 2;

        nodes.forEach(node => {
            const moveX = mouseX * (parseFloat(node.dataset.baseZ) + 200) * 0.1;
            const moveY = mouseY * (parseFloat(node.dataset.baseZ) + 200) * 0.1;
            
            node.style.transform = `translate3d(
                calc(${node.dataset.baseX}px + ${moveX}px), 
                calc(${node.dataset.baseY}px + ${moveY}px), 
                ${node.dataset.baseZ}px) rotateX(${mouseY * 10}deg) rotateY(${mouseX * 10}deg)`;
        });
    });
}
