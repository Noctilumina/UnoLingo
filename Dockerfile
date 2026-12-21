# Uno Lingo: one image with the Svelte app and the F# API.
# Used by the Home Assistant add-on and for running it as a plain container.
# The build stages run on the build machine's own platform and cross-compile,
# so an arm64 image builds quickly on an amd64 runner (no emulation).

FROM --platform=$BUILDPLATFORM node:22-alpine AS frontend
WORKDIR /src/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
# vite writes the build to ../backend/UnoLingo.Api/wwwroot
RUN mkdir -p ../backend/UnoLingo.Api && npm run build

FROM --platform=$BUILDPLATFORM mcr.microsoft.com/dotnet/sdk:9.0 AS backend
ARG TARGETARCH
WORKDIR /src/backend
COPY backend/ ./
COPY --from=frontend /src/backend/UnoLingo.Api/wwwroot ./UnoLingo.Api/wwwroot
RUN arch=$([ "$TARGETARCH" = "amd64" ] && echo x64 || echo "$TARGETARCH") \
 && dotnet publish UnoLingo.Api/UnoLingo.Api.fsproj -c Release -a "$arch" --self-contained false -o /app

FROM mcr.microsoft.com/dotnet/aspnet:9.0
ARG BUILD_VERSION=dev
ARG BUILD_ARCH=amd64
LABEL io.hass.name="Uno Lingo" \
      io.hass.description="Nederlands leren, woord voor woord." \
      io.hass.type="addon" \
      io.hass.version="${BUILD_VERSION}" \
      io.hass.arch="${BUILD_ARCH}"
WORKDIR /app
COPY --from=backend /app ./
ENV ASPNETCORE_URLS=http://0.0.0.0:8099 \
    UNOLINGO_DATA=/data \
    DOTNET_gcServer=0
EXPOSE 8099
ENTRYPOINT ["dotnet", "UnoLingo.Api.dll"]
