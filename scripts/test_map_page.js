const { spawn } = require('child_process');

async function main() {
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--remote-debugging-port=9445',
    '--window-size=1280,800',
    'http://localhost:3000'
  ]);

  await new Promise(r => setTimeout(r, 2000));

  try {
    const listRes = await fetch('http://127.0.0.1:9445/json/list');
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
      ws.send(JSON.stringify({ id: 3, method: 'Network.enable' }));
      
      setTimeout(() => {
        ws.send(JSON.stringify({
          id: 4,
          method: 'Runtime.evaluate',
          params: {
            expression: `(async () => {
              const main = document.querySelector('main');
              const firstChild = main.firstElementChild;
              
              main.style.display = 'flex';
              main.style.flexDirection = 'column';
              firstChild.style.flex = '1';
              
              // Trigger resize or wait for initMapInstance interval
              window.dispatchEvent(new Event('resize'));
              
              await new Promise(r => setTimeout(r, 2000));
              
              const canvas = document.querySelector('canvas');
              const mapContainer = document.querySelector('.maplibregl-map');
              
              return {
                canvasFound: !!canvas,
                canvasWidth: canvas ? canvas.width : 0,
                canvasHeight: canvas ? canvas.height : 0,
                mapContainerFound: !!mapContainer,
                mapClasses: mapContainer ? mapContainer.className : null
              };
            })()`,
            awaitPromise: true,
            returnByValue: true
          }
        }));
      }, 3500);
    });

    ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      if (msg.method === 'Runtime.consoleAPICalled') {
        console.log('[BROWSER CONSOLE]', msg.params.type, msg.params.args.map(a => JSON.stringify(a.value ?? a.description)).join(' '));
      } else if (msg.method === 'Network.responseReceived') {
        const url = msg.params.response.url;
        const status = msg.params.response.status;
        if (url.includes('maptiler') || url.includes('map') || status >= 400) {
          console.log('[NETWORK]', status, url);
        }
      } else if (msg.id === 4) {
        console.log('[PAGE STATE]', JSON.stringify(msg.result.result.value, null, 2));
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
