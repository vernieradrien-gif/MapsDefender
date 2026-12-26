# Crée la clé d'envoi du Play Store (une seule fois) et android/keystore.properties.
# Le mot de passe est choisi par toi, sans s'afficher. Rien ici ne va dans git.
param(
  [string]$KeyFile = "$HOME\streetdefense-upload.jks",
  [string]$PropertiesFile = "$PSScriptRoot\..\android\keystore.properties"
)
$ErrorActionPreference = 'Stop'
$keytool = 'C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe'
foreach ($file in $KeyFile, $PropertiesFile) {
  if (Test-Path $file) { Write-Host "Déjà présent, rien n'est changé : $file"; exit 1 }
}
function Read-Secret([string]$label) {
  [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR((Read-Host $label -AsSecureString)))
}
$password = Read-Secret 'Choisis un mot de passe (8 caractères ou plus, lettres et chiffres)'
if ($password -notmatch '^[A-Za-z0-9]{8,}$') { Write-Host 'Il faut au moins 8 lettres ou chiffres, sans accent ni symbole.'; exit 1 }
if ((Read-Secret 'Le même mot de passe, encore une fois') -cne $password) { Write-Host 'Les deux mots de passe sont différents. Relance la commande.'; exit 1 }

$env:SD_KEY_PASSWORD = $password
try {
  # keytool écrit ses messages sur la sortie d'erreur : ce n'est pas un échec.
  $ErrorActionPreference = 'Continue'
  & $keytool -genkeypair -keystore $KeyFile -storetype PKCS12 -alias upload -keyalg RSA -keysize 2048 -validity 10000 -dname 'CN=AVApps, C=FR' -storepass:env SD_KEY_PASSWORD
  if ($LASTEXITCODE -ne 0) { Write-Host 'La clé n''a pas pu être créée.'; exit 1 }
} finally {
  Remove-Item Env:SD_KEY_PASSWORD
}
$lines = "storeFile=$($KeyFile.Replace('\', '/'))", "storePassword=$password", 'keyAlias=upload', "keyPassword=$password"
[IO.File]::WriteAllText([IO.Path]::GetFullPath($PropertiesFile), ($lines -join "`n") + "`n")
Write-Host "Clé créée : $KeyFile"
Write-Host 'Garde une copie de ce fichier et du mot de passe ailleurs que sur ce PC.'
