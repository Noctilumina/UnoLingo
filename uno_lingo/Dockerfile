# Home Assistant builds this on the device itself (aarch64 or amd64).
# Quicker alternative: deploy/Build-Addon.ps1 builds on a PC and the device only adds the runtime.

# 1. Frontend (Svelte + Vite) -> backend/UnoLingo.Api/wwwroot
FROM node:24-alpine AS web
WORKDIR /src/frontend
COPY frontend/package*.json ./
RUN npm ci --no-fund --no-audit
COPY frontend/ ./
# The version (config.yaml) and the changelog are shown in the app.
COPY config.yaml CHANGELOG.md ../
RUN npm run build

# 2. Backend (F#, ASP.NET Core, .NET 10)
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS api
WORKDIR /src/backend
COPY backend/UnoLingo.Core/UnoLingo.Core.fsproj UnoLingo.Core/
COPY backend/UnoLingo.Api/UnoLingo.Api.fsproj UnoLingo.Api/
RUN dotnet restore UnoLingo.Api/UnoLingo.Api.fsproj
COPY backend/UnoLingo.Core/ UnoLingo.Core/
COPY backend/UnoLingo.Api/ UnoLingo.Api/
COPY --from=web /src/backend/UnoLingo.Api/wwwroot UnoLingo.Api/wwwroot
RUN dotnet publish UnoLingo.Api/UnoLingo.Api.fsproj -c Release -o /app --no-restore

# 3. Runtime
FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=api /app ./
ENV LISTEN_URLS=http://0.0.0.0:8099 \
    DATA_DIR=/data \
    TZ=Europe/Amsterdam
EXPOSE 8099
ENTRYPOINT ["dotnet", "UnoLingo.Api.dll"]
