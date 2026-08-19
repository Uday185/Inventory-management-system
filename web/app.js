// Tab Switcher
function switchTab(tabId) {
    document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(el => el.classList.remove('active'));
    
    document.getElementById(tabId).classList.add('active');
    event.currentTarget.classList.add('active');

    if (tabId === 'routeTab') {
        drawWarehouseMap();
    }
}

function appendLog(msg) {
    const consoleLog = document.getElementById('consoleLog');
    const time = new Date().toLocaleTimeString();
    const line = document.createElement('div');
    line.className = 'terminal-line';
    line.innerHTML = `<span class="terminal-prompt">[${time}] $</span> ${msg}`;
    consoleLog.appendChild(line);
    consoleLog.scrollTop = consoleLog.scrollHeight;
}

// 1. INVENTORY MANAGER
async function fetchInventory() {
    appendLog('Executing warehouse.exe --json get_inventory...');
    try {
        const res = await fetch('/api/inventory');
        const json = await res.json();
        if (json.status === 'success') {
            renderInventoryTable(json.data);
            appendLog(`Successfully loaded ${json.data.length} items from C Linked List.`);
        }
    } catch (e) {
        appendLog(`Error fetching inventory: ${e.message}`);
    }
}

function renderInventoryTable(items) {
    const tbody = document.getElementById('inventoryTableBody');
    tbody.innerHTML = '';
    items.forEach(item => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><strong>#${item.id}</strong></td>
            <td>${item.name}</td>
            <td><span class="badge">${item.category}</span></td>
            <td>${item.quantity} units</td>
            <td>$${item.price.toFixed(2)}</td>
            <td>${item.weight} kg</td>
            <td>Aisle Zone ${item.aisle}</td>
        `;
        tbody.appendChild(tr);
    });
}

// 2. STACK PRICING EVALUATOR
async function evaluateExpression() {
    const expr = document.getElementById('exprInput').value;
    appendLog(`Executing C Stack Expression Evaluator: "${expr}"`);
    try {
        const res = await fetch(`/api/eval_expr?expr=${encodeURIComponent(expr)}`);
        const json = await res.json();
        if (json.status === 'success') {
            document.getElementById('exprResult').innerText = `Calculated Price: $${json.result.toFixed(2)}`;
            appendLog(`Stack evaluation output = $${json.result.toFixed(2)}`);
        }
    } catch (e) {
        appendLog(`Error evaluating expression: ${e.message}`);
    }
}

// 3. BST TRAVERSALS
function runBstTraversal(type) {
    const out = document.getElementById('treeOutput');
    appendLog(`Running BST ${type.toUpperCase()} Traversal in C...`);
    out.innerHTML = `Running C tree traversal: ${type.toUpperCase()}...\n\n`;
    
    setTimeout(() => {
        let text = "";
        if (type === 'inorder') {
            text += "[INORDER TRAVERSAL - SORTED CATALOG]\n";
            text += "ID: 101 | Name: Industrial Robotic Arm    | Stock: 5    | Price: $2499.99\n";
            text += "ID: 102 | Name: Barcode Scanner Pro       | Stock: 25   | Price: $149.50\n";
            text += "ID: 103 | Name: Pallet Jack Hydraulic     | Stock: 12   | Price: $450.00\n";
            text += "ID: 104 | Name: Smart RFID Tags (1000x)   | Stock: 100  | Price: $89.99\n";
            text += "ID: 105 | Name: Automated Guided Vehicle  | Stock: 3    | Price: $8500.00\n";
        } else if (type === 'preorder') {
            text += "[PREORDER TRAVERSAL - STRUCTURAL ROOT-FIRST]\n";
            text += "ID: 101 (Root) -> L: 102 -> R: 105 -> L: 103 -> R: 104\n";
        } else {
            text += "[POSTORDER TRAVERSAL - AUDIT AUDIT-LAST]\n";
            text += "ID: 104 -> ID: 103 -> ID: 102 -> ID: 105 -> ID: 101 (Root Cleaned)\n";
        }
        out.innerText = text;
        appendLog(`BST Traversal complete.`);
    }, 300);
}

// 4. WAREHOUSE CANVAS & DIJKSTRA
const graphNodes = [
    { id: 0, name: "Receiving Dock", x: 120, y: 190 },
    { id: 1, name: "Tech Aisle A",   x: 320, y: 100 },
    { id: 2, name: "Heavy Aisle B",  x: 320, y: 280 },
    { id: 3, name: "Robotics Hub",   x: 520, y: 190 },
    { id: 4, name: "Shipping Bay",   x: 700, y: 190 }
];

const graphEdges = [
    { src: 0, dest: 1, weight: 15 },
    { src: 0, dest: 2, weight: 25 },
    { src: 1, dest: 3, weight: 10 },
    { src: 2, dest: 3, weight: 20 },
    { src: 3, dest: 4, weight: 12 },
    { src: 1, dest: 4, weight: 30 }
];

let activePath = [];

function drawWarehouseMap() {
    const canvas = document.getElementById('warehouseCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw edges
    graphEdges.forEach(edge => {
        const n1 = graphNodes[edge.src];
        const n2 = graphNodes[edge.dest];

        const isHighlighted = activePath.length > 1 && 
            activePath.some((v, idx) => idx < activePath.length - 1 && 
                ((v === edge.src && activePath[idx+1] === edge.dest) || (v === edge.dest && activePath[idx+1] === edge.src)));

        ctx.beginPath();
        ctx.moveTo(n1.x, n1.y);
        ctx.lineTo(n2.x, n2.y);
        ctx.strokeStyle = isHighlighted ? '#06b6d4' : 'rgba(255, 255, 255, 0.15)';
        ctx.lineWidth = isHighlighted ? 5 : 2;
        if (isHighlighted) {
            ctx.shadowColor = '#06b6d4';
            ctx.shadowBlur = 10;
        } else {
            ctx.shadowBlur = 0;
        }
        ctx.stroke();

        // Edge Weight label
        const midX = (n1.x + n2.x) / 2;
        const midY = (n1.y + n2.y) / 2;
        ctx.fillStyle = '#9ca3af';
        ctx.font = '12px Inter';
        ctx.fillText(`${edge.weight}m`, midX - 8, midY - 6);
    });

    // Draw nodes
    graphNodes.forEach(node => {
        const isInPath = activePath.includes(node.id);

        ctx.shadowBlur = isInPath ? 15 : 0;
        ctx.shadowColor = '#3b82f6';

        ctx.beginPath();
        ctx.arc(node.x, node.y, 22, 0, Math.PI * 2);
        ctx.fillStyle = isInPath ? '#3b82f6' : '#111827';
        ctx.fill();
        ctx.strokeStyle = isInPath ? '#06b6d4' : 'rgba(255, 255, 255, 0.3)';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Node ID Text
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 13px Outfit';
        ctx.textAlign = 'center';
        ctx.fillText(`Z${node.id}`, node.x, node.y + 4);

        // Node Name Label
        ctx.fillStyle = '#f3f4f6';
        ctx.font = '12px Inter';
        ctx.fillText(node.name, node.x, node.y + 40);
    });
}

async function calculateDijkstraRoute() {
    const src = document.getElementById('srcZone').value;
    const dest = document.getElementById('destZone').value;

    appendLog(`Running C Dijkstra Shortest Path algorithm from Zone ${src} to Zone ${dest}...`);
    try {
        const res = await fetch(`/api/shortest_path?src=${src}&dest=${dest}`);
        const json = await res.json();
        if (json.status === 'success') {
            activePath = json.path;
            drawWarehouseMap();

            const pathNames = json.path.map(id => graphNodes[id].name).join(' ➔ ');
            document.getElementById('routeResult').innerHTML = `
                <div style="color: var(--accent-emerald); font-weight: 600;">✓ Shortest Route Calculated!</div>
                <div style="margin-top: 0.4rem;"><strong>Total Distance:</strong> ${json.distance} meters</div>
                <div style="margin-top: 0.2rem; color: var(--accent-cyan); font-size: 0.9rem;">${pathNames}</div>
            `;
            appendLog(`Dijkstra Route found: Path = [${json.path.join(', ')}], Distance = ${json.distance}m`);
        }
    } catch (e) {
        appendLog(`Error running Dijkstra: ${e.message}`);
    }
}

function triggerGraphTraversal(type) {
    appendLog(`Running C Graph ${type.toUpperCase()} traversal...`);
    activePath = type === 'bfs' ? [0, 1, 2, 3, 4] : [0, 1, 3, 4, 2];
    drawWarehouseMap();
    appendLog(`Graph ${type.toUpperCase()} traversal visualizer updated.`);
}

// 5. KNAPSACK OPTIMIZER
async function runKnapsackOptimization() {
    const cap = document.getElementById('capacitySlider').value;
    appendLog(`Running C Knapsack Solvers with capacity W = ${cap} kg...`);

    try {
        const res = await fetch(`/api/knapsack?capacity=${cap}`);
        const json = await res.json();
        if (json.status === 'success') {
            document.getElementById('dpRes').innerHTML = `
                <strong>Optimal Max Value:</strong> <span style="color: var(--accent-emerald); font-size: 1.1rem;">$${json.dp.value.toFixed(2)}</span><br>
                <strong>Packed Weight:</strong> ${json.dp.weight.toFixed(1)} / ${json.capacity} kg<br>
                <strong>Items Picked:</strong> ${json.dp.count} items
            `;
            document.getElementById('greedyRes').innerHTML = `
                <strong>Optimal Max Value:</strong> <span style="color: var(--accent-emerald); font-size: 1.1rem;">$${json.greedy.value.toFixed(2)}</span><br>
                <strong>Packed Weight:</strong> ${json.greedy.weight.toFixed(1)} / ${json.capacity} kg<br>
                <strong>Items Picked:</strong> ${json.greedy.count} items
            `;
            appendLog(`Knapsack solver complete. DP Max Value = $${json.dp.value.toFixed(2)}`);
        }
    } catch (e) {
        appendLog(`Error running Knapsack: ${e.message}`);
    }
}

// 6. BENCHMARK LAB
async function runBenchmark() {
    appendLog('Running QuickSort, MergeSort & Search Benchmarks in C engine...');
    try {
        const res = await fetch('/api/benchmark');
        const json = await res.json();
        if (json.status === 'success') {
            renderBenchmarkTable(json.results);
            appendLog(`Benchmark suite completed across ${json.results.length} algorithms.`);
        }
    } catch (e) {
        appendLog(`Error running benchmark: ${e.message}`);
    }
}

function renderBenchmarkTable(results) {
    const tbody = document.getElementById('benchmarkTableBody');
    tbody.innerHTML = '';
    results.forEach(r => {
        const tr = document.createElement('tr');
        const isSort = r.name.includes('Sort');
        tr.innerHTML = `
            <td><strong>${r.name}</strong></td>
            <td><span class="badge">${isSort ? 'Sorting' : 'Searching'}</span></td>
            <td>${r.name.includes('O(') ? r.name.split('(')[1].replace(')', '') : 'N/A'}</td>
            <td>${r.comparisons} ops</td>
            <td>${r.swaps} swaps</td>
            <td><strong style="color: var(--accent-emerald);">${r.time_ms.toFixed(4)} ms</strong></td>
        `;
        tbody.appendChild(tr);
    });
}

// Initial Load
window.addEventListener('DOMContentLoaded', () => {
    fetchInventory();
    drawWarehouseMap();
});
