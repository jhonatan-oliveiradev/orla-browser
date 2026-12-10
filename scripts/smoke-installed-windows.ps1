param(
  [Parameter(Mandatory = $true)][string]$AppPath,
  [Parameter(Mandatory = $true)][string]$FixtureBase
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, System.Windows.Forms

function Wait-For([string]$Description, [scriptblock]$Probe) {
  $timer = [Diagnostics.Stopwatch]::StartNew()
  while ($timer.Elapsed.TotalSeconds -lt 20) {
    $value = & $Probe
    if ($null -ne $value -and $value -ne $false) { return $value }
    Start-Sleep -Milliseconds 150
  }
  throw "No result for: $Description"
}

function Find-Window([string]$Title) {
  $owner = [System.Windows.Automation.PropertyCondition]::new(
    [System.Windows.Automation.AutomationElement]::ProcessIdProperty, [int]$app.Id)
  $windows = [System.Windows.Automation.AutomationElement]::RootElement.FindAll(
    [System.Windows.Automation.TreeScope]::Children, $owner)
  foreach ($window in $windows) {
    if ($window.Current.Name -like $Title) { return $window }
  }
}

function Find-Control($Window, [string]$Name, $Type = $null) {
  $nameMatch = [System.Windows.Automation.PropertyCondition]::new(
    [System.Windows.Automation.AutomationElement]::NameProperty, $Name)
  $condition = $nameMatch
  if ($null -ne $Type) {
    $typeMatch = [System.Windows.Automation.PropertyCondition]::new(
      [System.Windows.Automation.AutomationElement]::ControlTypeProperty, $Type)
    $condition = [System.Windows.Automation.AndCondition]::new($nameMatch, $typeMatch)
  }
  $Window.FindFirst([System.Windows.Automation.TreeScope]::Descendants, $condition)
}

function Focus-Window($Window) {
  if (!$keyboard.AppActivate($Window.Current.Name)) {
    throw "Could not activate the Orla test window."
  }
}

function Enter-Text($Window, [string]$Name, [string]$Text) {
  $control = Wait-For $Name { Find-Control $Window $Name }
  Focus-Window $Window
  $control.SetFocus()
  [System.Windows.Forms.SendKeys]::SendWait('^a')
  [System.Windows.Forms.SendKeys]::SendWait($Text)
  [System.Windows.Forms.SendKeys]::SendWait('{ENTER}')
}

function Click-Button($Window, [string]$Name) {
  $control = Wait-For $Name { Find-Control $Window $Name ([System.Windows.Automation.ControlType]::Button) }
  $button = $control.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern)
  $button.Invoke()
}

function Confirm-Page($Window, [string]$Heading) {
  $null = Wait-For $Heading { Find-Control $Window $Heading ([System.Windows.Automation.ControlType]::Text) }
}

$keyboard = New-Object -ComObject WScript.Shell
$address = 'Pesquisar ou digitar endere' + [char]0x00E7 + 'o'
$code = 'C' + [char]0x00F3 + 'digo de teste'
$active = 'Sess' + [char]0x00E3 + 'o de teste ativa'
$signedOut = 'Sess' + [char]0x00E3 + 'o de teste indispon' + [char]0x00ED + 'vel'
$login = $FixtureBase + '/orla-test-login'
$app = Start-Process -FilePath $AppPath -PassThru
try {
  $normal = Wait-For 'main Orla window' { Find-Window '*Orla Browser*' }
  Enter-Text $normal $address $login
  Enter-Text $normal 'Senha de teste' 'orla-fixture-only'
  Enter-Text $normal $code '162534'
  Confirm-Page $normal $active
  Write-Output 'Installed executable: synthetic sign-in and second step passed.'

  # Enter the trusted browser chrome before using its documented private-window shortcut.
  # Focus remains in the child WebView2 after sign-in, and the workspace button is not reliably exposed there.
  $addressControl = Wait-For $address { Find-Control $normal $address }
  Focus-Window $normal
  $addressControl.SetFocus()
  [System.Windows.Forms.SendKeys]::SendWait('^+n')
  $private = Wait-For 'private Orla window' { Find-Window '*Janela privada*' }
  Enter-Text $private $address ($login + '/session')
  Confirm-Page $private $signedOut
  Focus-Window $private
  [System.Windows.Forms.SendKeys]::SendWait('%{F4}')
  $null = Wait-For 'private window closed' { $null -eq (Find-Window '*Janela privada*') }
  Write-Output 'Installed executable: signed-in cookie was not shared with private navigation.'

  Enter-Text $normal $address ($login + '/session')
  Confirm-Page $normal $active
  Click-Button $normal 'Sair'
  Confirm-Page $normal 'Entrada de teste'
  Enter-Text $normal $address ($login + '/session')
  Confirm-Page $normal $signedOut
  Write-Output 'Installed executable: logout invalidated the synthetic session.'
} finally {
  $app.Refresh()
  if (!$app.HasExited) { Stop-Process -Id $app.Id }
}
