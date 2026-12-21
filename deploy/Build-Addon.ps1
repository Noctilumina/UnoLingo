# Builds the Uno Lingo add-on for Home Assistant into dist\uno_lingo, ready to copy to /addons/uno_lingo.
# The app is compiled here (frontend + .NET, framework-dependent, so it runs on arm64 and amd64);
# Home Assistant then only wraps it in the ASP.NET runtime image, which is quick on the device.
param([string]$Out = (Join-Path $PSScriptRoot '..\dist\uno_lingo'))

$ErrorActionPreference = 'Stop'
$root = Resolve-Path (Join-Path $PSScriptRoot '..\uno_lingo')
$env:DOTNET_ROOT = "$env:LOCALAPPDATA\Microsoft\dotnet"; $env:DOTNET_NOLOGO = '1'
$dotnet = "$env:LOCALAPPDATA\Microsoft\dotnet\dotnet.exe"

Write-Host '1/3 frontend'
Push-Location (Join-Path $root 'frontend'); npm run build | Out-Null; if ($LASTEXITCODE) { throw 'frontend build failed' }; Pop-Location

Write-Host '2/3 backend'
if (Test-Path $Out) { Remove-Item $Out -Recurse -Force }
New-Item -ItemType Directory -Force (Join-Path $Out 'app') | Out-Null
& $dotnet publish (Join-Path $root 'backend\UnoLingo.Api\UnoLingo.Api.fsproj') -c Release -o (Join-Path $Out 'app') --nologo -v q
if ($LASTEXITCODE) { throw 'backend publish failed' }

Write-Host '3/3 add-on files'
Copy-Item (Join-Path $root 'config.yaml') $Out
Copy-Item (Join-Path $root 'CHANGELOG.md') $Out
Copy-Item (Join-Path $root 'DOCS.md') $Out
Copy-Item (Join-Path $root 'icon.png') $Out
@'
# Prebuilt by deploy/Build-Addon.ps1: only the runtime image is needed on the device.
FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY app/ ./
ENV LISTEN_URLS=http://0.0.0.0:8099 \
    DATA_DIR=/data \
    TZ=Europe/Amsterdam
EXPOSE 8099
ENTRYPOINT ["dotnet", "UnoLingo.Api.dll"]
'@ | Set-Content -Encoding utf8 (Join-Path $Out 'Dockerfile')
Get-ChildItem (Join-Path $Out 'app') -Recurse -Include *.pdb | Remove-Item
"Built $Out ($([math]::Round((Get-ChildItem $Out -Recurse | Measure-Object Length -Sum).Sum / 1MB, 1)) MB)"
