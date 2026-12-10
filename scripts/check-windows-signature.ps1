param(
  [Parameter(Mandatory = $true)][string]$Path,
  [string]$ExpectedPublisher,
  [switch]$RequireSigned
)
$ErrorActionPreference = 'Stop'
$signature = Get-AuthenticodeSignature -LiteralPath $Path
Write-Output ("{0}: Authenticode {1}" -f (Split-Path -Leaf $Path), $signature.Status)
if (!$RequireSigned -and $signature.Status -eq 'NotSigned') {
  Write-Warning 'Unsigned preview only. Not approved for distribution or sensitive use.'
  return
}
if ($signature.Status -ne 'Valid' -or $null -eq $signature.SignerCertificate) {
  throw "Windows did not validate the publisher signature: $($signature.Status)."
}
if ($RequireSigned -and [string]::IsNullOrWhiteSpace($ExpectedPublisher)) {
  throw 'Set the approved publisher subject before running the signed release gate.'
}
if (![string]::IsNullOrWhiteSpace($ExpectedPublisher) -and $signature.SignerCertificate.Subject -ne $ExpectedPublisher) {
  throw 'The validated signature does not match the approved Orla publisher.'
}
Write-Output ("Validated publisher: {0}" -f $signature.SignerCertificate.Subject)
