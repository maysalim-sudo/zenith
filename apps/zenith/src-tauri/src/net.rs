//! Every web request of the desktop app goes through here (the page's `fetch` is wrapped, see
//! src/lib/desktopFetch.web.ts): no browser origin rules, the sites' own Referer and User-Agent,
//! and one cookie jar that the Cloudflare pass window's cookies are copied into.

use std::{collections::HashMap, sync::Arc, time::Duration};

use base64::Engine;
use reqwest::{cookie::Jar, header::HeaderMap, Method};
use serde::{Deserialize, Serialize};

pub struct Net {
    pub client: reqwest::Client,
    /// The cookie jar (the Cloudflare pass window adds its cookies here).
    pub jar: Arc<Jar>,
}

impl Net {
    pub fn new() -> Self {
        let jar = Arc::new(Jar::default());
        let client = reqwest::Client::builder()
            .cookie_provider(jar.clone())
            .timeout(Duration::from_secs(30))
            .build()
            .expect("http client");
        Net { client, jar }
    }
}

#[derive(Deserialize)]
pub struct HttpRequest {
    pub url: String,
    pub method: Option<String>,
    #[serde(default)]
    pub headers: HashMap<String, String>,
    pub body: Option<String>,
}

#[derive(Serialize, Deserialize)]
pub struct HttpResponse {
    pub status: u16,
    pub url: String,
    pub headers: HashMap<String, String>,
    /// Text, or base64 when `base64` is true (pictures and other binary answers).
    pub body: String,
    pub base64: bool,
}

/// Whether a response of this content type is read as text (else it's handed over as base64).
pub fn is_text(content_type: &str) -> bool {
    let ct = content_type.to_ascii_lowercase();
    ct.is_empty() || ct.starts_with("text/") || ct.contains("json") || ct.contains("xml") || ct.contains("javascript") || ct.contains("x-www-form-urlencoded")
}

fn header_map(headers: &HeaderMap) -> HashMap<String, String> {
    let mut out: HashMap<String, String> = HashMap::new();
    for (name, value) in headers {
        let v = value.to_str().unwrap_or("").to_string();
        out.entry(name.as_str().to_string()).and_modify(|e| { e.push_str(", "); e.push_str(&v) }).or_insert(v);
    }
    out
}

pub async fn request(net: &Net, req: HttpRequest) -> Result<HttpResponse, String> {
    let url = url::Url::parse(&req.url).map_err(|e| e.to_string())?;
    if url.scheme() != "http" && url.scheme() != "https" {
        return Err(format!("not a web address: {}", req.url));
    }
    let method = Method::from_bytes(req.method.as_deref().unwrap_or("GET").as_bytes()).map_err(|e| e.to_string())?;
    let mut builder = net.client.request(method, url);
    for (k, v) in &req.headers {
        builder = builder.header(k, v);
    }
    if let Some(body) = req.body {
        builder = builder.body(body);
    }
    let res = builder.send().await.map_err(|e| e.to_string())?;
    let status = res.status().as_u16();
    let final_url = res.url().to_string();
    let headers = header_map(res.headers());
    let text = is_text(headers.get("content-type").map(String::as_str).unwrap_or(""));
    let bytes = res.bytes().await.map_err(|e| e.to_string())?;
    let body = if text { String::from_utf8_lossy(&bytes).into_owned() } else { base64::engine::general_purpose::STANDARD.encode(&bytes) };
    Ok(HttpResponse { status, url: final_url, headers, body, base64: !text })
}

#[cfg(test)]
mod tests {
    use super::is_text;

    #[test]
    fn pages_and_api_answers_are_text_pictures_are_not() {
        assert!(is_text("text/html; charset=UTF-8"));
        assert!(is_text("application/json"));
        assert!(is_text(""));
        assert!(!is_text("image/webp"));
        assert!(!is_text("application/octet-stream"));
    }
}
