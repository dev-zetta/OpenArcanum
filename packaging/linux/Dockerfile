# syntax=docker/dockerfile:1
FROM node:24.14.1-bookworm-slim@sha256:b506e7321f176aae77317f99d67a24b272c1f09f1d10f1761f2773447d8da26c AS build
WORKDIR /workspace
ENV CI=true
SHELL ["/bin/bash", "-o", "pipefail", "-c"]

RUN apt-get update && apt-get install -y --no-install-recommends \
      ca-certificates curl desktop-file-utils file util-linux \
      libasound2 libatk-bridge2.0-0 libcups2 libdrm2 libgbm1 libgtk-3-0 \
      libnspr4 libnss3 libx11-xcb1 libxcomposite1 libxdamage1 libxfixes3 libxkbcommon0 libxrandr2 \
    && rm -rf /var/lib/apt/lists/*

RUN mkdir -p /opt/appimage-tools \
    && cd /opt/appimage-tools \
    && curl --fail --silent --show-error --location --retry 3 --output appimagetool \
      https://github.com/AppImage/appimagetool/releases/download/1.9.1/appimagetool-x86_64.AppImage \
    && curl --fail --silent --show-error --location --retry 3 --output runtime-x86_64 \
      https://github.com/AppImage/type2-runtime/releases/download/20251108/runtime-x86_64 \
    && printf '%s\n' \
      'ed4ce84f0d9caff66f50bcca6ff6f35aae54ce8135408b3fa33abfc3cb384eb0  appimagetool' \
      '2fca8b443c92510f1483a883f60061ad09b46b978b2631c807cd873a47ec260d  runtime-x86_64' \
      | sha256sum --check \
    && chmod 0755 appimagetool

COPY package.json package-lock.json .nvmrc ./
COPY @openarcanum/agate/package.json ./@openarcanum/agate/package.json
COPY @openarcanum/asset-converter/package.json ./@openarcanum/asset-converter/package.json
COPY @openarcanum/original-formats/package.json ./@openarcanum/original-formats/package.json
COPY scripts/with-local-tmp.mts ./scripts/with-local-tmp.mts
RUN test "$(node --version | cut -d. -f1)" = "v$(cat .nvmrc)" \
    && node scripts/with-local-tmp.mts npm ci --no-audit --no-fund

COPY . .
RUN npm run build
RUN npm run package:linux-alpha -- --out /artifacts --appimagetool /opt/appimage-tools/appimagetool \
      --runtime /opt/appimage-tools/runtime-x86_64
RUN (cd /artifacts && sha256sum --check SHA256SUMS) \
    && node scripts/with-local-tmp.mts env APPIMAGE_EXTRACT_AND_RUN=1 /artifacts/OpenArcanum-*-alpha-x86_64.AppImage --help \
    && node scripts/with-local-tmp.mts env APPIMAGE_EXTRACT_AND_RUN=1 /artifacts/OpenArcanum-*-alpha-x86_64.AppImage import --help

FROM scratch AS artifacts
COPY --from=build /artifacts/ /
