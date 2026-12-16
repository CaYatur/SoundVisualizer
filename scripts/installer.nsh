; SoundVisualizer — CaYaDev Ses Görselleştirici
; Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
; https://github.com/CaYatur/SoundVisualizer
; SPDX-License-Identifier: MIT

!include "${PROJECT_DIR}\scripts\windows-shortcuts.nsh"

!macro customInstall
  DetailPrint "Registering CaYaDev SoundVisualizer Dynamic Lighting identity..."
  nsExec::ExecToLog 'powershell.exe -NoLogo -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "$INSTDIR\resources\identity\install-identity.ps1" -ExternalLocation "$INSTDIR" -CertificateStore LocalMachine'
  Pop $0
  ${If} $0 != 0
    DetailPrint "Dynamic Lighting identity registration returned code $0. The application will offer repair on first use."
  ${EndIf}
  ; Korumalı alt süreçler (GPU, çizim) kısıtlı bir token ile çalışır.
  ; Klasörün izin listesinde bir uygulama paketi SID'i (S-1-15-2-…) varsa
  ; Windows o tokena yalnız ALL APPLICATION PACKAGES izniyle okuma verir;
  ; Program Files bunu varsayılan verir, başka bir sürücüdeki klasör
  ; vermez ve Electron açılışta durur (#1335). Kimlik kaydından SONRA
  ; verilir (kayıt izinleri yeniden yazabilir) ve PowerShell'e bağlı
  ; değildir: o adım engellense de izin verilir.
  DetailPrint "Granting app packages read access to the install folder..."
  nsExec::ExecToLog '"$SYSDIR\icacls.exe" "$INSTDIR" /grant *S-1-15-2-1:(OI)(CI)(RX) /Q'
  Pop $0
  ${If} $0 != 0
    DetailPrint "icacls returned code $0. The application will try again on first start."
  ${EndIf}
  ; Görev çubuğu kimliğin logosunu kullanır; eski sürümün önbellekteki
  ; (gri zeminli) ikonu kalmasın diye simge önbelleği tazelenir.
  nsExec::ExecToLog '"$SYSDIR\ie4uinit.exe" -show'
  Pop $0
  !insertmacro svInstallWindowsShortcuts
!macroend

!macro customUnInstall
  !insertmacro svRemoveWindowsShortcuts
  DetailPrint "Removing CaYaDev SoundVisualizer Dynamic Lighting identity..."
  nsExec::ExecToLog 'powershell.exe -NoLogo -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "$INSTDIR\resources\identity\uninstall-identity.ps1"'
  Pop $0
!macroend
