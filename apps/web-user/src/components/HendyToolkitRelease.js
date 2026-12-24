const OWNER = "hendyngo-servers";
const REPOSITORY = "HendyAppStore";
const TAG_PREFIX = "hendy-windows-toolkit-v";
const RELEASES_API = `https://api.github.com/repos/${OWNER}/${REPOSITORY}/releases?per_page=30`;
const RELEASES_PAGE = `https://github.com/${OWNER}/${REPOSITORY}/releases`;
const DOWNLOAD_PREFIX = `https://github.com/${OWNER}/${REPOSITORY}/releases/download/`;

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[character]));
}

function validReleaseAsset(asset) {
  try {
    const url = new URL(asset.browser_download_url);
    return url.protocol === "https:" &&
      url.hostname === "github.com" &&
      url.pathname.startsWith(`/${OWNER}/${REPOSITORY}/releases/download/`) &&
      url.href.startsWith(DOWNLOAD_PREFIX);
  } catch {
    return false;
  }
}

function formatSize(bytes) {
  const value = Number(bytes);
  if (!Number.isFinite(value) || value <= 0) return "";
  if (value < 1024 * 1024) return `${Math.round(value / 1024)} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(value) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Ngày phát hành chưa có";
  return new Intl.DateTimeFormat("vi-VN", { year: "numeric", month: "short", day: "numeric" }).format(date);
}

function findAsset(assets, architecture, kind) {
  const pattern = kind === "setup" ? /\.exe$/i : /\.zip$/i;
  return assets.find((asset) => {
    const name = String(asset.name || "");
    const arch = architecture === "x64" ? /(?:x64|amd64|64[-_ ]?bit)/i : /(?:x86|win32|i386|32[-_ ]?bit)/i;
    const type = kind === "setup" ? /setup|installer/i : /portable/i;
    return pattern.test(name) && arch.test(name) && type.test(name) && validReleaseAsset(asset);
  }) || null;
}

function downloadButton(asset, label, style = "primary") {
  if (!asset) return "";
  return `<a class="toolkit-download-button ${style}" href="${escapeHtml(asset.browser_download_url)}" target="_blank" rel="noopener noreferrer" download>
    <span>${escapeHtml(label)}</span><small>${escapeHtml(formatSize(asset.size))}</small>
  </a>`;
}

function renderNoRelease(root, message) {
  root.innerHTML = `<article class="toolkit-release-empty">
    <div class="toolkit-release-icon" aria-hidden="true">H</div>
    <div><strong>Chưa có bản phát hành công khai</strong>
      <p>${escapeHtml(message)}</p>
      <a href="${RELEASES_PAGE}" target="_blank" rel="noopener noreferrer">Mở GitHub Releases ↗</a>
    </div>
  </article>`;
}

/**
 * Loads only stable, public GitHub Releases whose tag uses the HENDY Toolkit
 * prefix. The Store never constructs or guesses download URLs: it renders only
 * HTTPS browser_download_url values returned for real release assets.
 */
export async function loadHendyToolkitRelease(root) {
  if (!root) return;
  try {
    const response = await fetch(RELEASES_API, {
      headers: { Accept: "application/vnd.github+json" }
    });
    if (!response.ok) throw new Error(`GitHub trả về HTTP ${response.status}.`);
    const releases = await response.json();
    const release = (Array.isArray(releases) ? releases : [])
      .filter((item) => !item.draft && !item.prerelease && String(item.tag_name || "").startsWith(TAG_PREFIX))
      .sort((a, b) => new Date(b.published_at || b.created_at).getTime() - new Date(a.published_at || a.created_at).getTime())[0];

    if (!release) {
      renderNoRelease(root, `Khi phát hành phiên bản chính thức, tạo GitHub Release với tag bắt đầu bằng "${TAG_PREFIX}" và tải lên bộ cài x86/x64. HENDY STORE sẽ tự hiển thị các tệp thật từ release đó.`);
      return;
    }

    const assets = Array.isArray(release.assets) ? release.assets : [];
    const setupX86 = findAsset(assets, "x86", "setup");
    const setupX64 = findAsset(assets, "x64", "setup");
    const portableX86 = findAsset(assets, "x86", "portable");
    const portableX64 = findAsset(assets, "x64", "portable");
    const checksum = assets.find((asset) => /^(sha256sums\.txt|checksums\.sha256)$/i.test(String(asset.name || "")) && validReleaseAsset(asset));
    const hasAnyInstaller = Boolean(setupX86 || setupX64);

    const notes = String(release.body || "Bản phát hành chưa có ghi chú.").trim().slice(0, 900);
    const safeNotes = escapeHtml(notes);
    const version = escapeHtml(release.name || release.tag_name);
    const releaseUrl = escapeHtml(release.html_url || RELEASES_PAGE);
    const missing = [
      !setupX86 ? "Windows 32-bit" : "",
      !setupX64 ? "Windows 64-bit" : ""
    ].filter(Boolean);

    root.innerHTML = `<article class="toolkit-release-card">
      <div class="toolkit-release-main">
        <div class="toolkit-release-topline"><span class="toolkit-release-icon" aria-hidden="true">H</span>
          <div><span class="toolkit-release-kicker">BẢN PHÁT HÀNH CHÍNH THỨC</span><h3>${version}</h3>
          <small>${escapeHtml(release.tag_name)} · ${escapeHtml(formatDate(release.published_at || release.created_at))}</small></div>
        </div>
        <p class="toolkit-release-notes">${safeNotes}</p>
        ${missing.length ? `<p class="toolkit-release-warning">Release này chưa có bộ cài cho: ${escapeHtml(missing.join(" và "))}. Chỉ các tệp đã tải lên mới được hiển thị.</p>` : ""}
        ${!hasAnyInstaller ? '<p class="toolkit-release-warning">Release chưa có tệp Setup.exe hợp lệ.</p>' : ""}
      </div>
      <div class="toolkit-release-downloads">
        ${downloadButton(setupX64, "Tải Setup · Windows 64-bit")}
        ${downloadButton(setupX86, "Tải Setup · Windows 32-bit", "secondary")}
        ${downloadButton(portableX64, "Portable · 64-bit", "secondary")}
        ${downloadButton(portableX86, "Portable · 32-bit", "secondary")}
        ${checksum ? `<a class="toolkit-checksum-link" href="${escapeHtml(checksum.browser_download_url)}" target="_blank" rel="noopener noreferrer">Tải SHA256SUMS</a>` : '<span class="toolkit-checksum-missing">Chưa có tệp checksum</span>'}
        <a class="toolkit-release-page-link" href="${releaseUrl}" target="_blank" rel="noopener noreferrer">Ghi chú và toàn bộ tệp trên GitHub ↗</a>
      </div>
    </article>`;
  } catch (error) {
    renderNoRelease(root, `Không thể tải thông tin phát hành từ GitHub: ${String(error?.message || "lỗi kết nối").slice(0, 180)}. Bạn vẫn có thể mở trang Releases chính thức.`);
  }
}
