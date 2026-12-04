# Imagen de señalización de reuniones.cenitdigital.es (KubernetesInfrastructure#64): vdoninja_advanced.js de
# steveseguin/websocket_server (AGPL-3.0) en WebSocket plano por :8080; TLS lo termina Traefik delante (wss://…/wss).
# Sin SERVER_CERT ni CERT_PATH el servidor sirve HTTP (su createServer cae a http.createServer), que es lo que se quiere.
# Contrato con la infraestructura: UID 1000 (node), raíz de solo lectura, linux/amd64 y despliegue por digest.
# Fuente fijada por commit y checksum: 5b65d419d17db58142591ff6881f9ae4e9d8ba7c. Base fijada por digest (Docker Hub, 22.23.5-alpine del 2026-11-11).

FROM docker.io/library/node:22.23.5-alpine@sha256:1314fb30ec37592d5845e5a160d522c0e680972aa534549940b8d73bde88481a AS fuente
WORKDIR /src
ADD --checksum=sha256:fda2f8d99f63e7e07cf1a57731b19f3318e9d79f6fad3fbbedb997a7c4abb882 \
    https://github.com/steveseguin/websocket_server/archive/5b65d419d17db58142591ff6881f9ae4e9d8ba7c.tar.gz /src/wss.tar.gz
# ws 8.23.0 (CVE-2026-140009, HIGH, en la 8.22.0 que fija el package-lock de upstream): tarball de npm con su checksum
# (sha512 = la «integrity» del registro). Se quita cuando upstream suba ws en su package-lock.
ADD --checksum=sha256:b8bd105a274ae9ca114f8c6ce4d9dbb0c764fe5118ba633c557e1703e297c587 \
    https://registry.npmjs.org/ws/-/ws-8.23.0.tgz /src/ws.tgz
RUN mkdir /app \
    && tar -xzf /src/wss.tar.gz -C /src --strip-components=1 \
    && cp /src/vdoninja_advanced.js /src/package.json /src/package-lock.json /src/LICENSE /app/
WORKDIR /app
# Lo que fija package-lock.json (con integridad), sin scripts de instalación. vdoninja_advanced.js solo carga `ws` (sin
# dependencias propias); express, cors y el resto del árbol, que usan los otros servidores del repo, no pasan a la imagen final.
# A la imagen final va ws 8.23.0 del tarball verificado, no la 8.22.0 del lock (por eso tampoco se copia package-lock.json).
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund \
    && mkdir /final /final/node_modules \
    && cp vdoninja_advanced.js package.json LICENSE /final/ \
    && mkdir /final/node_modules/ws \
    && tar -xzf /src/ws.tgz -C /final/node_modules/ws --strip-components=1 \
    && node -e "const p=require('/final/node_modules/ws/package.json');if(p.version!=='8.23.0'||Object.keys(p.dependencies||{}).length)process.exit(1)"

FROM docker.io/library/node:22.23.5-alpine@sha256:1314fb30ec37592d5845e5a160d522c0e680972aa534549940b8d73bde88481a
LABEL org.opencontainers.image.source="https://github.com/Cenit-Digital/ReunionesVdoNinja" \
      org.opencontainers.image.description="Señalización VDO.Ninja (vdoninja_advanced.js) para reuniones.cenitdigital.es" \
      org.opencontainers.image.licenses="AGPL-3.0-only"
# limites.cjs (nuestro): maxPayload de 1 MiB y tope de conexiones, sin tocar vdoninja_advanced.js. Heap acotado por debajo del
# límite de memoria del pod (256Mi en KubernetesInfrastructure): ante un abuso, error de memoria y reinicio, no OOM del nodo.
ENV NODE_ENV=production \
    PORT=8080 \
    NODE_OPTIONS="--require=/app/limites.cjs --max-old-space-size=160"
# npm, npx y corepack no hacen falta para ejecutar el servidor: menos superficie y menos CVE que escanear.
# busybox (CVE-2026-140044, arreglado en 1.37.0-r32) y openssl (CVE-2026-107494 y CVE-2026-124709, arreglados en 3.5.10-r0),
# HIGH, con sus arreglos de Alpine mientras la base no los traiga. musl y zlib ya vienen arreglados en 22.23.5-alpine.
RUN apk upgrade --no-cache busybox busybox-binsh ssl_client libcrypto3 libssl3 \
    && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
    /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack
WORKDIR /app
COPY --from=fuente --chown=root:root /final /app
COPY --chown=root:root limites.cjs /app/limites.cjs
USER 1000
EXPOSE 8080
CMD ["node", "vdoninja_advanced.js"]
