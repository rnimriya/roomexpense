import http from 'http';
import net from 'net';
const u = new URL(process.env.https_proxy);
const auth = Buffer.from(`${decodeURIComponent(u.username)}:${decodeURIComponent(u.password)}`).toString('base64');
const server = http.createServer((req, res) => { res.writeHead(405); res.end(); });
server.on('connect', (req, clientSocket, head) => {
  const upstream = net.connect(Number(u.port), u.hostname, () => {
    upstream.write(`CONNECT ${req.url} HTTP/1.1\r\nHost: ${req.url}\r\nProxy-Authorization: Basic ${auth}\r\n\r\n`);
  });
  let buf = Buffer.alloc(0);
  const onData = (chunk) => {
    buf = Buffer.concat([buf, chunk]);
    const idx = buf.indexOf('\r\n\r\n');
    if (idx === -1) return;
    upstream.removeListener('data', onData);
    const headStr = buf.slice(0, idx).toString();
    if (/ 200 /.test(headStr)) {
      clientSocket.write('HTTP/1.1 200 Connection Established\r\n\r\n');
      const rest = buf.slice(idx + 4);
      if (rest.length) clientSocket.write(rest);
      upstream.pipe(clientSocket);
      clientSocket.pipe(upstream);
      if (head && head.length) upstream.write(head);
    } else {
      clientSocket.end('HTTP/1.1 502 Bad Gateway\r\n\r\n');
      upstream.end();
    }
  };
  upstream.on('data', onData);
  upstream.on('error', () => clientSocket.destroy());
  clientSocket.on('error', () => upstream.destroy());
});
server.listen(18080, '127.0.0.1', () => console.log('chain proxy on 18080'));
