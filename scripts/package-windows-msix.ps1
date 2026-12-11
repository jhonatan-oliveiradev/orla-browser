[CmdletBinding()]
param(
  [Parameter(Mandatory)] [string] $Executable,
  [Parameter(Mandatory)] [string] $Icon,
  [Parameter(Mandatory)] [ValidatePattern('^[A-Za-z0-9][A-Za-z0-9.-]{2,49}$')] [string] $IdentityName,
  [Parameter(Mandatory)] [ValidateNotNullOrEmpty()] [string] $Publisher,
  [Parameter(Mandatory)] [string] $PublisherDisplayName,
  [Parameter(Mandatory)] [ValidatePattern('^[1-9]\d{0,4}\.\d{1,5}\.\d{1,5}\.0$')] [string] $PackageVersion,
  [Parameter(Mandatory)] [string] $Output
)
$ErrorActionPreference = 'Stop'
if (!$IsWindows) { throw 'Run this script using PowerShell 7 on Windows.' }
if (@($PackageVersion.Split('.') | Where-Object { [int]$_ -gt 65535 }).Count -ne 0) {
  throw 'All package version components must be at most 65535.'
}
[void][System.Security.Cryptography.X509Certificates.X500DistinguishedName]::new($Publisher)
$exe = Get-Item -LiteralPath $Executable
$sourceIcon = Get-Item -LiteralPath $Icon
if ($exe.PSIsContainer -or $exe.Name -ine 'orla-browser.exe' -or $sourceIcon.PSIsContainer) {
  throw 'Use the Windows release executable (orla-browser.exe) and the source PNG icon.'
}
$destination = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Output)
if ([IO.Path]::GetExtension($destination) -ine '.msix' -or (Test-Path -LiteralPath $destination)) {
  throw 'Output must be a new .msix path.'
}

# Reject accidental packaging of another architecture before writing the manifest.
$reader = [IO.BinaryReader]::new([IO.File]::OpenRead($exe.FullName))
try {
  if ($reader.ReadUInt16() -ne 0x5A4D) { throw 'Missing DOS signature.' }
  $reader.BaseStream.Position = 0x3C
  $reader.BaseStream.Position = $reader.ReadInt32()
  if ($reader.ReadUInt32() -ne 0x4550 -or $reader.ReadUInt16() -ne 0x8664) {
    throw 'The executable is not a Windows x64 PE.'
  }
} finally { $reader.Dispose() }

$sdk = Join-Path ([Environment]::GetFolderPath('ProgramFilesX86')) 'Windows Kits\10\bin'
$tool = Get-ChildItem -LiteralPath $sdk -Directory |
  Where-Object { $_.Name -match '^\d+\.\d+\.\d+\.\d+$' } |
  Sort-Object { [version]$_.Name } -Descending |
  ForEach-Object { Join-Path $_.FullName 'x64\makeappx.exe' } |
  Where-Object { Test-Path -LiteralPath $_ -PathType Leaf } |
  Select-Object -First 1
if (!$tool) { throw 'Windows SDK MakeAppx.exe was not found.' }

$work = New-Item -ItemType Directory -Path (Join-Path ([IO.Path]::GetTempPath()) ("orla-msix-" + [guid]::NewGuid()))
$stage = New-Item -ItemType Directory -Path (Join-Path $work.FullName 'stage')
$assets = New-Item -ItemType Directory -Path (Join-Path $stage.FullName 'Assets')
Copy-Item -LiteralPath $exe.FullName -Destination (Join-Path $stage.FullName 'orla-browser.exe')
Add-Type -AssemblyName System.Drawing
$image = [Drawing.Image]::FromFile($sourceIcon.FullName)
try {
  foreach ($size in @(44, 50, 150)) {
    $bitmap = [Drawing.Bitmap]::new($size, $size)
    $graphics = [Drawing.Graphics]::FromImage($bitmap)
    try {
      $graphics.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
      $graphics.DrawImage($image, 0, 0, $size, $size)
      $bitmap.Save((Join-Path $assets.FullName "Logo$size.png"), [Drawing.Imaging.ImageFormat]::Png)
    } finally { $graphics.Dispose(); $bitmap.Dispose() }
  }
} finally { $image.Dispose() }

$publisherXml = [Security.SecurityElement]::Escape($Publisher)
$displayNameXml = [Security.SecurityElement]::Escape($PublisherDisplayName)
$manifest = @"
<?xml version="1.0" encoding="utf-8"?>
<Package xmlns="http://schemas.microsoft.com/appx/manifest/foundation/windows10"
         xmlns:uap="http://schemas.microsoft.com/appx/manifest/uap/windows10"
         xmlns:rescap="http://schemas.microsoft.com/appx/manifest/foundation/windows10/restrictedcapabilities"
         IgnorableNamespaces="uap rescap">
  <Identity Name="$IdentityName" Publisher="$publisherXml" Version="$PackageVersion" ProcessorArchitecture="x64" />
  <Properties>
    <DisplayName>Orla Browser</DisplayName>
    <PublisherDisplayName>$displayNameXml</PublisherDisplayName>
    <Logo>Assets\Logo50.png</Logo>
  </Properties>
  <Dependencies>
    <TargetDeviceFamily Name="Windows.Desktop" MinVersion="10.0.19041.0" MaxVersionTested="10.0.26100.0" />
  </Dependencies>
  <Resources><Resource Language="pt-BR" /></Resources>
  <Applications>
    <Application Id="Orla" Executable="orla-browser.exe" EntryPoint="Windows.FullTrustApplication">
      <uap:VisualElements DisplayName="Orla Browser" Description="Orla Browser"
                          BackgroundColor="transparent" Square150x150Logo="Assets\Logo150.png"
                          Square44x44Logo="Assets\Logo44.png" />
    </Application>
  </Applications>
  <Capabilities><rescap:Capability Name="runFullTrust" /></Capabilities>
</Package>
"@
$manifestPath = Join-Path $stage.FullName 'AppxManifest.xml'
Set-Content -LiteralPath $manifestPath -Value $manifest -Encoding utf8NoBOM
$package = Join-Path $work.FullName 'validated.msix'
$unpacked = Join-Path $work.FullName 'unpacked'
& $tool pack /d $stage.FullName /p $package
if ($LASTEXITCODE -ne 0) { throw "MakeAppx pack failed: $LASTEXITCODE" }
& $tool unpack /p $package /d $unpacked
if ($LASTEXITCODE -ne 0) { throw "MakeAppx unpack failed: $LASTEXITCODE" }
$sourceHash = (Get-FileHash -LiteralPath $exe.FullName -Algorithm SHA256).Hash
$packedHash = (Get-FileHash -LiteralPath (Join-Path $unpacked 'orla-browser.exe') -Algorithm SHA256).Hash
[xml]$packedManifest = Get-Content -Raw -LiteralPath (Join-Path $unpacked 'AppxManifest.xml')
$identity = $packedManifest.DocumentElement.GetElementsByTagName('Identity').Item(0)
if ($sourceHash -ne $packedHash -or $identity.GetAttribute('Name') -cne $IdentityName -or
    $identity.GetAttribute('Publisher') -cne $Publisher -or $identity.GetAttribute('Version') -cne $PackageVersion -or
    $identity.GetAttribute('ProcessorArchitecture') -cne 'x64') {
  throw 'MSIX verification failed: executable or package identity did not round-trip.'
}
[IO.File]::Copy($package, $destination, $false)
Write-Output "Validated unsigned MSIX SHA-256: $((Get-FileHash -LiteralPath $destination -Algorithm SHA256).Hash)"
