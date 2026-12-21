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
  ; Sanal kamera kullanıcı bazında kayıtlıdır (src/main/virtual-camera.js).
  ; Açık bırakıldıysa uygulama ilk açılışta yeniden kaydeder (güncelleme).
  DetailPrint "Removing the virtual camera..."
  SetRegView 64
  DeleteRegKey HKCU "Software\Classes\CLSID\{860BB310-5D01-11D0-BD3B-00A0C911CE86}\Instance\{7B6F4E1C-3C0B-4C0E-9B0D-5C1A7E52D9A4}"
  DeleteRegKey HKCU "Software\Classes\CLSID\{7B6F4E1C-3C0B-4C0E-9B0D-5C1A7E52D9A4}"
  SetRegView 32
  DeleteRegKey HKCU "Software\Classes\CLSID\{860BB310-5D01-11D0-BD3B-00A0C911CE86}\Instance\{7B6F4E1C-3C0B-4C0E-9B0D-5C1A7E52D9A4}"
  DeleteRegKey HKCU "Software\Classes\CLSID\{7B6F4E1C-3C0B-4C0E-9B0D-5C1A7E52D9A4}"
  SetRegView 64
  !insertmacro svRemoveWindowsShortcuts
  DetailPrint "Removing CaYaDev SoundVisualizer Dynamic Lighting identity..."
  nsExec::ExecToLog 'powershell.exe -NoLogo -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "$INSTDIR\resources\identity\uninstall-identity.ps1"'
  Pop $0
!macroend
