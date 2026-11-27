$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$releaseWorkspace = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$releaseFolder = (Resolve-Path -LiteralPath (Join-Path $releaseWorkspace 'dist')).Path
if ($releaseFolder -ne (Join-Path $releaseWorkspace 'dist')) { throw 'Unexpected release folder.' }
if ((Get-Item -LiteralPath $releaseFolder).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Release folder cannot be redirected.' }
$releaseManifest = Get-Content -LiteralPath (Join-Path $releaseFolder 'release.json') -Raw | ConvertFrom-Json
if ($releaseManifest.status -ne 'ready' -or $releaseManifest.builder -ne 'getpath-static-release-v1') { throw 'Release is not ready.' }
$releaseTemporary = Join-Path $releaseWorkspace ('getpath-static-' + [Guid]::NewGuid().ToString('N') + '.zip')
$releaseArchive = Join-Path $releaseWorkspace 'getpath-static.zip'
try {
 $releaseOutputStream = [IO.File]::Create($releaseTemporary)
 $releaseZip = [IO.Compression.ZipArchive]::new($releaseOutputStream, [IO.Compression.ZipArchiveMode]::Create, $false)
 try {
  foreach ($releaseSource in (Get-ChildItem -LiteralPath $releaseFolder -Recurse -File | Sort-Object FullName)) {
   if (-not $releaseSource.FullName.StartsWith($releaseFolder + '\', [StringComparison]::OrdinalIgnoreCase)) { throw 'Unexpected source path.' }
   if ($releaseSource.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Redirected file is not allowed.' }
   $releaseRelative = $releaseSource.FullName.Substring($releaseFolder.Length + 1).Replace('\','/')
   [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($releaseZip, $releaseSource.FullName, $releaseRelative, [IO.Compression.CompressionLevel]::Optimal) | Out-Null
  }
 } finally { $releaseZip.Dispose(); $releaseOutputStream.Dispose() }
 $releaseZip = [IO.Compression.ZipFile]::OpenRead($releaseTemporary)
 $releaseNames = New-Object 'System.Collections.Generic.HashSet[string]'
 $releaseVerified = 0
 try {
  foreach ($releaseEntry in $releaseZip.Entries) {
   if ($releaseEntry.FullName.Contains('\') -or -not $releaseNames.Add($releaseEntry.FullName)) { throw 'Nonportable or duplicate archive path.' }
   $releaseTarget = [IO.Path]::GetFullPath((Join-Path $releaseFolder $releaseEntry.FullName))
   if (-not $releaseTarget.StartsWith($releaseFolder + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) { throw 'Archive path leaves release folder.' }
   if ((Get-Item -LiteralPath $releaseTarget).Length -ne $releaseEntry.Length) { throw ('Size mismatch: ' + $releaseEntry.FullName) }
   $releaseCompressedStream = $releaseEntry.Open()
   $releaseDiskStream = [IO.File]::OpenRead($releaseTarget)
   $releaseHasher = [Security.Cryptography.SHA256]::Create()
   try {
    $releaseZipHash = [BitConverter]::ToString($releaseHasher.ComputeHash($releaseCompressedStream))
    $releaseDiskHash = [BitConverter]::ToString($releaseHasher.ComputeHash($releaseDiskStream))
    if ($releaseZipHash -ne $releaseDiskHash) { throw ('Hash mismatch: ' + $releaseEntry.FullName) }
   } finally { $releaseCompressedStream.Dispose(); $releaseDiskStream.Dispose(); $releaseHasher.Dispose() }
   $releaseVerified++
  }
 } finally { $releaseZip.Dispose() }
 if ($releaseVerified -ne ($releaseManifest.files + 1)) { throw 'Archive file count does not match release manifest.' }
 $releaseBooks = Get-Content -LiteralPath (Join-Path $releaseFolder 'learn/books.json') -Raw | ConvertFrom-Json
 Move-Item -LiteralPath $releaseTemporary -Destination $releaseArchive -Force
 $releaseReport = [ordered]@{
  archive = 'getpath-static.zip'; files = $releaseVerified
  bytes = (Get-Item -LiteralPath $releaseArchive).Length
  sha256 = (Get-FileHash -LiteralPath $releaseArchive -Algorithm SHA256).Hash.ToLowerInvariant()
  checkedAt = [DateTime]::UtcNow.ToString('o'); publicPages = $releaseManifest.publicPages
  sitemapURLs = $releaseManifest.sitemapURLs; books = $releaseBooks.books.Count
  status = 'verified'; deployed = $false
 }
 [IO.File]::WriteAllText((Join-Path $releaseWorkspace 'docs/release-package.json'), (($releaseReport | ConvertTo-Json) + [Environment]::NewLine), [Text.UTF8Encoding]::new($false))
 $releaseReport | ConvertTo-Json
} finally {
 # Only the uniquely named temporary file from this invocation can be removed.
 if ([IO.Path]::GetDirectoryName($releaseTemporary) -eq $releaseWorkspace -and (Test-Path -LiteralPath $releaseTemporary)) { Remove-Item -LiteralPath $releaseTemporary }
}
