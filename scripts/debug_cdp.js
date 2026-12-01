const { spawn } = require('child_process');

async function main() {
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--remote-debugging-port=9444',
    '--window-size=1280,800',
    'http://localhost:3000'
  ]);

  await new Promise(r => setTimeout(r, 3000));

  try {
    const listRes = await fetch('http://127.0.0.1:9444/json/list');
    const tabs = await listRes.json();
    const tab = tabs.find(t => t.url.includes('3000'));
    if (!tab) {
      console.log('No tab found');
      chrome.kill();
      return;
    }
    const ws = new WebSocket(tab.webSocketDebuggerUrl);

    ws.addEventListener('open', () => {
      ws.send(JSON.stringify({ id: 1, method: 'Runtime.enable' }));
      ws.send(JSON.stringify({ id: 2, method: 'Log.enable' }));
      
      setTimeout(() => {
        ws.send(JSON.stringify({
          id: 3,
          method: 'Runtime.evaluate',
          params: {
            expression: `(() => {
              const divs = Array.from(document.querySelectorAll('main, main div'));
              return divs.map(d => ({
                tag: d.tagName,
                cls: d.className?.slice(0, 35),
                rect: d.getBoundingClientRect()
              }));
            })()`,
            returnByValue: true
          }
        }));
      }, 3000);
    });

    ws.addEventListener('message', (event) => {
      const raw = event.data;
      const msg = JSON.parse(raw);
      if (msg.method === 'Runtime.consoleAPICalled') {
        console.log('[BROWSER CONSOLE]', msg.params.type, msg.params.args.map(a => a.value ?? a.description).join(' '));
      } else if (msg.method === 'Log.entryAdded') {
        console.log('[BROWSER LOG]', msg.params.entry.text);
      } else if (msg.id === 3) {
        console.log('[DOM RESULT]', JSON.stringify(msg.result.result.value, null, 2));
        chrome.kill();
        process.exit(0);
      }
    });

  } catch (e) {
    console.error(e);
    chrome.kill();
  }
}

main();
