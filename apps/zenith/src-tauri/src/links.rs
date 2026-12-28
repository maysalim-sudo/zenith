//! Web pages outside Zenith (a trailer, Trakt's code page) open in the person's own browser:
//! Zenith's windows refuse new windows. Only the sites Zenith itself links to.

use std::process::{Command, Stdio};

use tauri::Url;

const SITES: [&str; 4] = ["www.youtube.com", "www.themoviedb.org", "trakt.tv", "zenith-tracker-379838190826.europe-west1.run.app"];

/// The address as the browser gets it: https, on a site Zenith links to, with nothing a command
/// line could read as something else.
pub fn checked(url: &str) -> Result<String, String> {
    let u: Url = url.parse().map_err(|_| "Not a web address.".to_string())?;
    let known = u.host_str().is_some_and(|h| SITES.contains(&h));
    if u.scheme() != "https" || !known || u.port().is_some() || !u.username().is_empty() || u.password().is_some() {
        return Err("Zenith doesn’t open that address.".into());
    }
    Ok(u.into())
}

pub fn open(url: &str) -> Result<(), String> {
    let url = checked(url)?;
    let mut c = if cfg!(windows) {
        let mut c = Command::new("rundll32");
        c.args(["url.dll,FileProtocolHandler", &url]);
        c
    } else {
        let mut c = Command::new("xdg-open");
        c.arg(&url);
        c
    };
    c.stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::null()).spawn().map(|_| ()).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_sites_zenith_links_to() {
        assert_eq!(checked("https://www.youtube.com/watch?v=abc").unwrap(), "https://www.youtube.com/watch?v=abc");
        assert!(checked("https://trakt.tv/activate/1234").is_ok());
    }

    #[test]
    fn nothing_else() {
        for bad in ["http://www.youtube.com/", "https://youtube.com.evil.test/", "https://me@trakt.tv/", "https://trakt.tv:444/", "file:///C:/Windows/System32/calc.exe", "calc.exe", ""] {
            assert!(checked(bad).is_err(), "{bad}");
        }
    }
}
