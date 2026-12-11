; Extra steps for the setup .exe, on top of Tauri's own uninstaller (which
; already removes the "Start with Windows" entry under the Run key).

!macro NSIS_HOOK_POSTUNINSTALL
  ; Windows stores the Task Manager on/off choice for that entry separately.
  ; Kept when updating, so the choice survives.
  ${If} $UpdateMode <> 1
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run" "${PRODUCTNAME}"
  ${EndIf}
!macroend
