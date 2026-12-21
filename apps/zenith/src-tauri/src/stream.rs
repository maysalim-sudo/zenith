//! Zenith's own player on the desktop: the page plays a found stream (hls.js) and asks for its
//! pieces at `zstream:` addresses; Rust fetches them with the server's Referer, which the page
//! itself can't set. GET only, http(s) only, and no cookies (frames can reach this address too).
//!
//! Address: the page's `convertFileSrc(target, 'zstream')` plus `?r=<referer>`, i.e.
//! `zstream://localhost/<target, encoded>?r=…` (Linux) or `http://zstream.localhost/…` (Windows).

use std::time::Duration;

use tauri::http::{header, Request, Response, StatusCode};

pub struct StreamClient(pub reqwest::Client);

impl StreamClient {
    pub fn new() -> Self {
        let client = reqwest::Client::builder()
            .timeout(Duration::from_secs(30))
            .user_agent(crate::player::LINUX_USER_AGENT)
            .build()
            .expect("stream client");
        StreamClient(client)
    }
}

/// What a `zstream:` address asks for: the target and the Referer to send.
#[derive(Debug, PartialEq)]
pub struct Target {
    pub url: String,
    pub referer: Option<String>,
}

fn is_web(u: &str) -> bool {
    url::Url::parse(u).map(|u| matches!(u.scheme(), "http" | "https")).unwrap_or(false)
}

/// Reads the target and Referer from a `zstream:` address; None when it isn't a web address.
pub fn parse(uri: &str) -> Option<Target> {
    let parsed = url::Url::parse(uri).ok()?;
    let path = parsed.path().trim_start_matches('/');
    let target = percent_encoding::percent_decode_str(path).decode_utf8().ok()?.into_owned();
    if !is_web(&target) {
        return None;
    }
    let referer = parsed.query_pairs().find(|(k, _)| k == "r").map(|(_, v)| v.into_owned()).filter(|r| is_web(r));
    Some(Target { url: target, referer })
}

fn answer(status: StatusCode, content_type: &str, body: Vec<u8>) -> Response<Vec<u8>> {
    Response::builder()
        .status(status)
        .header(header::ACCESS_CONTROL_ALLOW_ORIGIN, "*")
        .header(header::ACCESS_CONTROL_ALLOW_HEADERS, "*")
        .header(header::ACCESS_CONTROL_EXPOSE_HEADERS, "*")
        .header(header::CONTENT_TYPE, content_type)
        .body(body)
        .expect("response")
}

/// Fetches what a `zstream:` request asks for.
pub async fn handle(client: reqwest::Client, req: Request<Vec<u8>>) -> Response<Vec<u8>> {
    if req.method() == tauri::http::Method::OPTIONS {
        return answer(StatusCode::NO_CONTENT, "text/plain", Vec::new());
    }
    if req.method() != tauri::http::Method::GET {
        return answer(StatusCode::METHOD_NOT_ALLOWED, "text/plain", Vec::new());
    }
    let Some(target) = parse(&req.uri().to_string()) else {
        return answer(StatusCode::BAD_REQUEST, "text/plain", b"not a web address".to_vec());
    };
    let mut out = client.get(&target.url);
    if let Some(r) = &target.referer {
        out = out.header(header::REFERER, r.as_str());
        if let Ok(u) = url::Url::parse(r) {
            out = out.header(header::ORIGIN, u.origin().ascii_serialization());
        }
    }
    if let Some(range) = req.headers().get(header::RANGE) {
        out = out.header(header::RANGE, range.clone());
    }
    match out.send().await {
        Ok(res) => {
            let status = StatusCode::from_u16(res.status().as_u16()).unwrap_or(StatusCode::BAD_GATEWAY);
            let content_type = res.headers().get(header::CONTENT_TYPE).and_then(|v| v.to_str().ok()).unwrap_or("application/octet-stream").to_string();
            let range = res.headers().get(header::CONTENT_RANGE).cloned();
            let body = res.bytes().await.map(|b| b.to_vec()).unwrap_or_default();
            let mut response = answer(status, &content_type, body);
            if let Some(range) = range {
                response.headers_mut().insert(header::CONTENT_RANGE, range);
            }
            response
        }
        Err(e) => answer(StatusCode::BAD_GATEWAY, "text/plain", e.to_string().into_bytes()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_target_and_referer() {
        let t = parse("zstream://localhost/https%3A%2F%2Fcdn.example%2Fa%2Findex.m3u8%3Fx%3D1?r=https%3A%2F%2Fvidlink.pro%2Ftv%2F1").unwrap();
        assert_eq!(t.url, "https://cdn.example/a/index.m3u8?x=1");
        assert_eq!(t.referer.as_deref(), Some("https://vidlink.pro/tv/1"));
        let w = parse("http://zstream.localhost/https%3A%2F%2Fcdn.example%2Fseg.ts").unwrap();
        assert_eq!(w.url, "https://cdn.example/seg.ts");
        assert_eq!(w.referer, None);
    }

    #[test]
    fn refuses_other_addresses() {
        assert_eq!(parse("zstream://localhost/file%3A%2F%2F%2Fetc%2Fpasswd"), None);
        assert_eq!(parse("zstream://localhost/notaurl"), None);
        let t = parse("zstream://localhost/https%3A%2F%2Fcdn.example%2Fs.ts?r=javascript%3Aalert(1)").unwrap();
        assert_eq!(t.referer, None);
    }
}
