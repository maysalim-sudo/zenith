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

/// How long one may take. The page gives up sooner where it should; sending something may take
/// long (the first Trakt sync has two minutes there).
fn time_limit(method: &Method) -> Duration {
    Duration::from_secs(if *method == Method::GET || *method == Method::HEAD { 30 } else { 130 })
}

pub async fn request(net: &Net, req: HttpRequest) -> Result<HttpResponse, String> {
    let url = url::Url::parse(&req.url).map_err(|e| e.to_string())?;
    if url.scheme() != "http" && url.scheme() != "https" {
        return Err(format!("not a web address: {}", req.url));
    }
    let method = Method::from_bytes(req.method.as_deref().unwrap_or("GET").as_bytes()).map_err(|e| e.to_string())?;
    let mut builder = net.client.request(method.clone(), url).timeout(time_limit(&method));
    for (k, v) in &req.headers {
        builder = builder.header(k, v);
    }
    if let Some(body) = req.body {
        builder = builder.body(body);
    } else if matches!(method, Method::POST | Method::PUT | Method::PATCH) {
        // As a browser does: servers refuse one that doesn't say it's empty (411).
        builder = builder.header(reqwest::header::CONTENT_LENGTH, 0);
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
    use super::{is_text, request, time_limit, HttpRequest, Net};
    use reqwest::Method;
    use std::{collections::HashMap, io::{Read, Write}, net::TcpListener, thread};

    /// What goes out for this method and body, as the server gets it, in lower case.
    fn sent(method: &str, body: Option<&str>) -> String {
        let server = TcpListener::bind("127.0.0.1:0").unwrap();
        let url = format!("http://{}/x", server.local_addr().unwrap());
        let seen = thread::spawn(move || {
            let (mut c, _) = server.accept().unwrap();
            let mut buf = [0u8; 4096];
            let n = c.read(&mut buf).unwrap();
            c.write_all(b"HTTP/1.1 204 No Content\r\nConnection: close\r\n\r\n").unwrap();
            String::from_utf8_lossy(&buf[..n]).to_ascii_lowercase()
        });
        let req = HttpRequest { url, method: Some(method.into()), headers: HashMap::new(), body: body.map(Into::into) };
        tauri::async_runtime::block_on(request(&Net::new(), req)).unwrap();
        seen.join().unwrap()
    }

    #[test]
    fn a_long_sync_has_its_two_minutes() {
        assert!(time_limit(&Method::POST).as_secs() > 120);
        assert_eq!(time_limit(&Method::GET).as_secs(), 30);
    }

    #[test]
    fn a_post_without_a_body_says_it_is_empty() {
        // Without it the server answers 411.
        for m in ["POST", "PUT", "PATCH"] {
            assert!(sent(m, None).contains("content-length: 0\r\n"), "{m}");
        }
        assert!(sent("POST", Some("{}")).contains("content-length: 2\r\n"));
        assert!(!sent("GET", None).contains("content-length"));
    }

    #[test]
    fn pages_and_api_answers_are_text_pictures_are_not() {
        assert!(is_text("text/html; charset=UTF-8"));
        assert!(is_text("application/json"));
        assert!(is_text(""));
        assert!(!is_text("image/webp"));
        assert!(!is_text("application/octet-stream"));
    }
}
