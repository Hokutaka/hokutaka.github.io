# Rebuild assets/cerune WebAssembly artifacts from cerune/sky.ceru
# Requires: cerune (>= 0.13.0) and wat2wasm (WABT)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$src = Join-Path $root "cerune\sky.ceru"
$out = Join-Path $root "assets\cerune"

if (Test-Path $out) { Remove-Item -Recurse -Force $out }

cerune check $src
cerune emit-wat-library $src `
  --export wave `
  --export twinkle `
  --export bezier `
  --export flow_angle `
  --export aurora_drift `
  --export pick_sky `
  -o $out

wat2wasm (Join-Path $out "library.wat") -o (Join-Path $out "library.wasm")
Remove-Item (Join-Path $out "library.wat")
Write-Host "Built Cerune Wasm artifacts in $out"
