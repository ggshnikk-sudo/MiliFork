// Where the MiliFork installer gets its version list, and which URLs it counts as its own.
// Every URL from the manifest is checked against a host allow-list. Other hosts are rejected.
// The file itself is checked once more by signature in install.rs.
use url::{Host, Url};

/// Same key as the updater plugin in tauri.conf.json: the stub must not become a
/// second, weaker way to run code that the launcher itself would refuse.
// Public part of the minisign key in base64, the same as in tauri.conf.json. The private part is a GitHub Secret.
pub const PUBKEY: &str = "dW50cnVzdGVkIGNvbW1lbnQ6IG1pbmlzaWduIHB1YmxpYyBrZXk6IEU0ODQ4QjBFOTQ0NkUzQUUKUldTdTQwYVVEb3VFNUlNbUVVZ2lsdzdOcjhlb2dDTUFHT0JJcWdxaG0yckxCNXNDQXlxaFUxTGYK";

// Release assets live on the fork repository. Its redirect targets are the only
// other hosts the stub may fetch. Whatever the host, the file still has to pass
// the signature check below.
const ALLOWED: &[(&str, &str)] = &[
    ("github.com", "/ggshnikk-sudo/MiliFork/releases/download/"),
    ("github.com", "/ggshnikk-sudo/MiliFork/releases/latest/download/"),
    ("release-assets.githubusercontent.com", "/github-production-release-asset"),
    ("objects.githubusercontent.com", "/github-production-release-asset"),
];

/// The only manifest. It is attached to the newest fork release and signed with
/// the fork key. A missing manifest or a bad signature stops the install, it
/// never falls back to another host.
pub const GITHUB_MANIFEST_URL: &str = "https://github.com/ggshnikk-sudo/MiliFork/releases/latest/download/latest.json";

pub const MANIFEST_URLS: &[&str] = &[GITHUB_MANIFEST_URL];

/// The keys of latest.json, which the release pipeline fills per target. A stub
/// built for a target with no key would install someone else's build.
#[cfg(all(windows, target_arch = "x86_64"))]
pub const PLATFORM_KEY: &str = "windows-x86_64";
#[cfg(all(target_os = "linux", target_arch = "x86_64"))]
pub const PLATFORM_KEY: &str = "linux-x86_64";
#[cfg(all(target_os = "linux", target_arch = "aarch64"))]
pub const PLATFORM_KEY: &str = "linux-aarch64";
#[cfg(all(target_os = "macos", target_arch = "aarch64"))]
pub const PLATFORM_KEY: &str = "darwin-aarch64";
#[cfg(all(target_os = "macos", target_arch = "x86_64"))]
pub const PLATFORM_KEY: &str = "darwin-x86_64";

#[cfg(not(any(
    all(windows, target_arch = "x86_64"),
    all(target_os = "linux", any(target_arch = "x86_64", target_arch = "aarch64")),
    all(target_os = "macos", any(target_arch = "aarch64", target_arch = "x86_64"))
)))]
compile_error!("для этой платформы лаунчер не собирается, стаб ставить нечего");

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Build {
    pub version: String,
    pub url: String,
    pub signature: String,
    /// A signed copy of the same bytes on another allowed host, when the release publishes one.
    pub mirror: Option<String>,
}

pub fn check_url(raw: &str) -> Result<Url, String> {
    let parsed = Url::parse(raw.trim()).map_err(|_| format!("непонятный адрес: {}", raw))?;
    if parsed.scheme() != "https" {
        return Err(format!("адрес не по https: {}", raw));
    }
    if !parsed.username().is_empty() || parsed.password().is_some() {
        return Err(format!("в адресе есть логин или пароль: {}", raw));
    }
    if parsed.port().is_some() {
        return Err(format!("адрес с нестандартным портом: {}", raw));
    }
    let Some(Host::Domain(host)) = parsed.host() else {
        return Err(format!("адрес не с нашего сервера: {}", raw));
    };
    let host = host.to_ascii_lowercase();
    let allowed = ALLOWED
        .iter()
        .any(|(name, prefix)| *name == host && parsed.path().starts_with(prefix));
    if !allowed {
        return Err(format!("адрес не с нашего сервера: {}", raw));
    }
    Ok(parsed)
}

pub fn parse(doc: &str) -> Result<Build, String> {
    let value: serde_json::Value =
        serde_json::from_str(doc).map_err(|e| format!("список сборок не разобран: {}", e))?;
    let version = value["version"].as_str().unwrap_or("").trim().trim_start_matches('v').to_string();
    if version.is_empty() {
        return Err("в списке сборок нет версии".into());
    }
    let entry = &value["platforms"][PLATFORM_KEY];
    let url = entry["url"].as_str().unwrap_or("").trim().to_string();
    let signature = entry["signature"].as_str().unwrap_or("").trim().to_string();
    if url.is_empty() || signature.is_empty() {
        return Err(format!("в списке сборок нет сборки под {}", PLATFORM_KEY));
    }
    check_url(&url)?;
    let mirror = entry["mirror"].as_str().map(str::trim).filter(|m| check_url(m).is_ok()).map(str::to_string);
    Ok(Build { version, url, signature, mirror })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parse_ignores_other_platforms() {
        let other = if PLATFORM_KEY == "linux-x86_64" { "windows-x86_64" } else { "linux-x86_64" };
        let doc = format!(
            r#"{{"version":"1.0.9","platforms":{{"{}":{{"url":"https://github.com/ggshnikk-sudo/MiliFork/releases/download/v1.0.9/a","signature":"c2ln"}}}}}}"#,
            other
        );
        assert!(
            parse(&doc).is_err(),
            "сборка под чужую платформу обязана отклоняться, иначе стаб скачает неисполняемый файл"
        );
    }

    #[test]
    fn every_manifest_source_is_the_fork_release() {
        assert_eq!(MANIFEST_URLS, &[GITHUB_MANIFEST_URL]);
        assert!(GITHUB_MANIFEST_URL.starts_with("https://github.com/ggshnikk-sudo/MiliFork/releases/"));
    }

    #[test]
    fn pubkey_matches_launcher_config() {
        let config = include_str!("../../src-tauri/tauri.conf.json");
        let value: serde_json::Value = serde_json::from_str(config).expect("tauri.conf.json должен читаться");
        let launcher = value["plugins"]["updater"]["pubkey"].as_str().expect("в конфиге лаунчера нет ключа");
        assert_eq!(
            launcher, PUBKEY,
            "ключ стаба разошёлся с ключом автообновления, стаб перестанет ставить лаунчер"
        );
    }

    fn doc(url: &str) -> String {
        format!(
            r#"{{"version":"1.0.9","platforms":{{"{}":{{"url":"{}","signature":"c2ln"}}}}}}"#,
            PLATFORM_KEY, url
        )
    }

    #[test]
    fn url_verdicts() {
        let fork = "https://github.com/ggshnikk-sudo/MiliFork/releases/download/v2.26.0/milifork-launcher-setup.exe";
        let cases: &[(&str, bool)] = &[
            (fork, true),
            ("https://github.com/ggshnikk-sudo/MiliFork/releases/latest/download/latest.json", true),
            ("https://github.com/ggshnikk-sudo/MiliFork/raw/main/a.exe", false),
            ("https://github.com/someone/MiliFork/releases/latest/download/latest.json", false),
            ("https://github.com/ggshnikk-sudo/MiliFork:8443/releases/latest/download/latest.json", false),
            ("https://launcher-storage.millida.net/a-setup.exe", false),
            ("https://api.millida.net/v2/launcher/a-setup.exe", false),
            ("https://evil.example/a.exe", false),
            ("https://github.com.evil.example/ggshnikk-sudo/MiliFork/releases/latest/download/latest.json", false),
            ("https://user:pass@github.com/ggshnikk-sudo/MiliFork/releases/latest/download/latest.json", false),
            ("http://github.com/ggshnikk-sudo/MiliFork/releases/latest/download/latest.json", false),
            ("https://release-assets.githubusercontent.com/github-production-release-asset/1/x?sig=1", true),
            ("https://objects.githubusercontent.com/github-production-release-asset-2e65be/1/x", true),
            ("https://objects.githubusercontent.com/other/x.exe", false),
            ("file:///C:/a.exe", false),
            ("не адрес", false),
        ];
        for (raw, expected) in cases {
            assert_eq!(
                check_url(raw).is_ok(),
                *expected,
                "адрес {} должен был быть {}, иначе установщик запустит файл не с нашего сервера",
                raw,
                if *expected { "принят" } else { "отклонён" }
            );
        }
    }

    #[test]
    fn parse_takes_own_platform_build() {
        let url = "https://github.com/ggshnikk-sudo/MiliFork/releases/download/v2.26.0/milifork-launcher-setup.exe";
        let b = parse(&doc(url)).expect("манифест должен разбираться");
        assert_eq!(b.version, "1.0.9", "версия берётся из манифеста");
        assert_eq!(b.signature, "c2ln", "подпись берётся из манифеста");
    }

    #[test]
    fn parse_keeps_cdn_mirror_of_github_build() {
        let url = "https://github.com/ggshnikk-sudo/MiliFork/releases/download/v2.26.0/a-setup.exe";
        let mirror = "https://objects.githubusercontent.com/github-production-release-asset-2e65be/1/x";
        let doc = format!(
            r#"{{"version":"2.0.203","platforms":{{"{}":{{"url":"{}","mirror":"{}","signature":"c2ln"}}}}}}"#,
            PLATFORM_KEY, url, mirror
        );
        let b = parse(&doc).expect("манифест с GitHub должен разбираться");
        assert_eq!(b.mirror.as_deref(), Some(mirror));
        let evil = doc.replace(mirror, "https://evil.example/a.exe");
        assert_eq!(parse(&evil).expect("чужое зеркало не ломает основной адрес").mirror, None, "зеркало с чужого хоста отбрасывается");
    }

    #[test]
    fn parse_rejects_foreign_host() {
        assert!(
            parse(&doc("https://evil.example/a.exe")).is_err(),
            "манифест с чужим адресом обязан отклоняться целиком, а не только на скачивании"
        );
    }

    #[test]
    fn parse_rejects_missing_pieces() {
        let url = "https://github.com/ggshnikk-sudo/MiliFork/releases/latest/download/a.exe";
        let cases = [
            format!(r#"{{"platforms":{{"{}":{{"url":"{}","signature":"c2ln"}}}}}}"#, PLATFORM_KEY, url),
            format!(r#"{{"version":"1.0.9","platforms":{{"solaris-sparc":{{"url":"{}","signature":"c2ln"}}}}}}"#, url),
            format!(r#"{{"version":"1.0.9","platforms":{{"{}":{{"url":"{}"}}}}}}"#, PLATFORM_KEY, url),
            "не json".to_string(),
        ];
        for case in cases {
            assert!(parse(&case).is_err(), "неполный манифест обязан отклоняться: {}", case);
        }
    }
}
