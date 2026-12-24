# HENDY WINDOWS TOOLKIT — Public Release and Store Integration

This document defines the public release contract used by the HENDY STORE website.

## Current integration behavior

The public Store section **HENDY WINDOWS TOOLKIT** reads the public GitHub Releases API for this repository:

- Repository: https://github.com/hendyngo-servers/HendyAppStore
- Release tag prefix: `hendy-windows-toolkit-v`
- Releases endpoint: https://api.github.com/repos/hendyngo-servers/HendyAppStore/releases?per_page=30

The Store renders only stable, non-draft releases with the expected tag prefix. It renders only GitHub HTTPS asset URLs returned by GitHub; it never guesses a download URL. If there is no matching release, the section displays a clear “Chưa có bản phát hành công khai” state.

The integration is a storefront reader only. It does not upload binaries, create a release, build an installer, or deploy the website.

## Required assets for a stable public release

Create a GitHub Release with a tag such as:

```text
hendy-windows-toolkit-v2.2.1
```

Upload these exact files:

| Required asset | Purpose |
|---|---|
| `HENDY-WINDOWS-TOOLKIT-Setup-x86.exe` | Windows 32-bit installer |
| `HENDY-WINDOWS-TOOLKIT-Setup-x64.exe` | Windows 64-bit installer |
| `SHA256SUMS.txt` | SHA-256 checksums for published binaries |

Optional assets:

- `HENDY-WINDOWS-TOOLKIT-Portable-x86.zip`
- `HENDY-WINDOWS-TOOLKIT-Portable-x64.zip`

Do not upload an installer until it has passed build, malware scanning, checksum verification, and installation/uninstallation tests on the corresponding Windows architecture. A 32-bit and a 64-bit label must reflect the actual packaged runtime, not just the host machine.

## Generate SHA256SUMS.txt on Windows

Run this in PowerShell from the release output directory:

```powershell
$files = Get-ChildItem .\HENDY-WINDOWS-TOOLKIT-*.exe, .\HENDY-WINDOWS-TOOLKIT-*.zip -ErrorAction SilentlyContinue
$lines = foreach ($file in $files) {
    $hash = (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
    "$hash  $($file.Name)"
}
$lines | Set-Content -Path .\SHA256SUMS.txt -Encoding ascii
Get-Content .\SHA256SUMS.txt
```

Verify the checksums before uploading:

```powershell
foreach ($line in Get-Content .\SHA256SUMS.txt) {
    if ($line -match '^([0-9a-fA-F]{64})\s+\*?(.+)$') {
        $actual = (Get-FileHash -LiteralPath $Matches[2] -Algorithm SHA256).Hash
        if ($actual -ne $Matches[1]) { throw "Checksum mismatch: $($Matches[2])" }
    } else {
        throw "Invalid SHA256SUMS.txt line: $line"
    }
}
```

## Publish a GitHub Release

1. Open the repository's **Releases** page.
2. Select **Draft a new release**.
3. Create a new tag using the required prefix, for example `hendy-windows-toolkit-v2.2.1`.
4. Set a descriptive title and release notes.
5. Attach both required Setup installers and `SHA256SUMS.txt`; attach portable ZIPs if available.
6. Publish the release.

The workflow `.github/workflows/validate-hendy-toolkit-release.yml` runs after publication and verifies the required x86/x64 Setup files and checksum manifest exist. It does not build or sign installers. A workflow failure means the release assets need correction.

## How the Store displays the release

After the release is public, the HENDY STORE section reads the GitHub Releases API and shows the latest stable tag with the available links:

- Windows 64-bit Setup
- Windows 32-bit Setup
- Optional portable ZIPs
- SHA256SUMS download
- GitHub release notes page

If one architecture is missing, the Store shows a warning and does not fabricate that download button. The Store's production website must be rebuilt and deployed from the branch containing this integration before visitors can see the section.

## Important publication gate

At the time this integration was prepared, no public repository named `hendyngo-servers/HENDY-WINDOWS-TOOLKIT-JAVA` was found and no verified Setup.exe/JAR release assets were available in the active workspace. Therefore this change does not create a public binary release or expose a fake download link. Build and test the actual Toolkit source first, then upload verified release files using the contract above.

For production, merge the integration pull request only after the Store CI passes. Do not merge or deploy this branch merely because the release section has been added.
