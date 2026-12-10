# Local HTTPS certificates (optional)

This folder is where a **trusted** local development certificate lives for the
`dev:https` / `preview:https` scripts.

The default `@vitejs/plugin-basic-ssl` certificate is self-signed: it is fine
for layout testing, but Chromium refuses to register the service worker with an
untrusted certificate. For PWA install/offline tests on a phone, generate a
certificate with [mkcert](https://github.com/FiloSottile/mkcert) for your LAN IP.

From `games/crown-and-keep`:

```bash
# Windows: choco install mkcert   (or scoop install mkcert)
# macOS:   brew install mkcert

mkcert -install
mkcert -key-file certs/dev-key.pem -cert-file certs/dev-cert.pem \
  localhost 127.0.0.1 ::1 192.168.1.50
```

Replace `192.168.1.50` with your computer's LAN IPv4 address (`ipconfig` on
Windows, `ipconfig getifaddr en0` on macOS).

Then:

```bash
npm run dev:https
# or, for the installable production build:
npm run build
npm run preview:https
```

Vite automatically picks up `certs/dev-cert.pem` and `certs/dev-key.pem`; if
they are absent it falls back to the self-signed basic-ssl certificate.

## Trust the mkcert root on the phone (required for iOS PWA install)

1. On the phone, open the mkcert root CA URL. Serve it from the computer:
   ```bash
   # Windows PowerShell
   python -m http.server 8080 --directory "$(mkcert -CAROOT)"
   ```
2. Visit `http://<computer-LAN-IP>:8080/rootCA.pem`.
3. **iOS**: install the downloaded profile in Settings → General → VPN &
   Device Management, then trust it in Settings → General → About → Certificate
   Trust Settings.
4. **Android**: Settings → Security → Encryption & credentials → Install a
   certificate → CA certificate, and select the downloaded rootCA.pem.
5. Reopen the HTTPS app URL.

For a zero-configuration alternative, use a trusted tunnel over a plain HTTP
preview: `cloudflared tunnel --url http://localhost:4443` or `ngrok http 4443`.

Do **not** commit generated `.pem` files.
