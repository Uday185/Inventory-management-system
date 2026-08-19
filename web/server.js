const http = require('http');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

const PORT = 3000;
const PROJECT_ROOT = path.join(__dirname, '..');
const C_BINARY = path.join(PROJECT_ROOT, 'warehouse.exe');

// Helper to run warehouse.exe command
function runCCommand(args, callback) {
    const cmd = `"${C_BINARY}" ${args}`;
    exec(cmd, { cwd: PROJECT_ROOT }, (error, stdout, stderr) => {
        if (error) {
            callback({ error: error.message, stderr });
            return;
        }
        try {
            const data = JSON.parse(stdout.trim());
            callback(null, data);
        } catch (e) {
            callback(null, { raw: stdout.trim() });
        }
    });
}

const server = http.createServer((req, res) => {
    // Enable CORS
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
    }

    const url = new URL(req.url, `http://localhost:${PORT}`);
    const pathname = url.pathname;

    // API Routes
    if (pathname.startsWith('/api/')) {
        res.setHeader('Content-Type', 'application/json');

        if (pathname === '/api/inventory') {
            runCCommand('--json get_inventory', (err, data) => {
                res.end(JSON.stringify(data || err));
            });
        } else if (pathname === '/api/benchmark') {
            runCCommand('--json benchmark', (err, data) => {
                res.end(JSON.stringify(data || err));
            });
        } else if (pathname === '/api/knapsack') {
            const cap = url.searchParams.get('capacity') || '200';
            runCCommand(`--json knapsack ${cap}`, (err, data) => {
                res.end(JSON.stringify(data || err));
            });
        } else if (pathname === '/api/shortest_path') {
            const src = url.searchParams.get('src') || '0';
            const dest = url.searchParams.get('dest') || '4';
            runCCommand(`--json shortest_path ${src} ${dest}`, (err, data) => {
                res.end(JSON.stringify(data || err));
            });
        } else if (pathname === '/api/eval_expr') {
            const expr = url.searchParams.get('expr') || '100*0.9';
            runCCommand(`--json eval_expr "${expr}"`, (err, data) => {
                res.end(JSON.stringify(data || err));
            });
        } else {
            res.writeHead(404);
            res.end(JSON.stringify({ error: 'Endpoint not found' }));
        }
        return;
    }

    // Static File Serving
    let filePath = path.join(__dirname, pathname === '/' ? 'index.html' : pathname);
    let extname = path.extname(filePath);
    let contentType = 'text/html';

    switch (extname) {
        case '.js': contentType = 'text/javascript'; break;
        case '.css': contentType = 'text/css'; break;
        case '.json': contentType = 'application/json'; break;
        case '.png': contentType = 'image/png'; break;
        case '.jpg': contentType = 'image/jpg'; break;
    }

    fs.readFile(filePath, (error, content) => {
        if (error) {
            if (error.code === 'ENOENT') {
                res.writeHead(404, { 'Content-Type': 'text/html' });
                res.end('<h1>404 Not Found</h1>', 'utf-8');
            } else {
                res.writeHead(500);
                res.end('Server Error: ' + error.code);
            }
        } else {
            res.writeHead(200, { 'Content-Type': contentType });
            res.end(content, 'utf-8');
        }
    });
});

server.listen(PORT, () => {
    console.log(`Smart Warehouse Web Portal running at http://localhost:${PORT}/`);
});
