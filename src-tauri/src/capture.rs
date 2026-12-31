use std::{
    sync::{atomic::{AtomicBool, Ordering}, mpsc, Mutex},
    time::{Duration, Instant},
};

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use tauri::{AppHandle, Manager, Url, Webview};
use webview2_com::CallDevToolsProtocolMethodCompletedHandler;
use windows_core::HSTRING;

use crate::{as_message, tab_label, ui_only, website};

const MAX_AXIS: f64 = 8192.0;
const MAX_PIXELS: f64 = 16_000_000.0;
const MAX_DATA: usize = 22 * 1024 * 1024;
const MAX_META: usize = 64 * 1024;
const TIMEOUT: Duration = Duration::from_secs(12);
const TOO_LARGE: &str = "A área excede o limite da captura. Reduza o zoom ou capture apenas a área visível.";
const TIMED_OUT: &str = "A captura demorou demais. Tente novamente.";
const CHANGED: &str = "A página ou aba ativa mudou durante a captura. Tente novamente.";

#[derive(Default)]
pub(crate) struct CaptureState {
    visible: Mutex<Selection>,
    busy: AtomicBool,
}

#[derive(Default)]
struct Selection {
    id: Option<u32>,
    generation: u64,
}

pub(crate) fn set_visible(app: &AppHandle, id: Option<u32>) {
    let state = app.state::<CaptureState>();
    if let Ok(mut selected) = state.visible.lock() {
        if selected.id != id {
            selected.id = id;
            selected.generation = selected.generation.wrapping_add(1);
        }
    };
}

pub(crate) fn invalidate(app: &AppHandle, id: u32) {
    let state = app.state::<CaptureState>();
    if let Ok(mut selected) = state.visible.lock() {
        if selected.id == Some(id) {
            selected.generation = selected.generation.wrapping_add(1);
        }
    };
}

fn generation(app: &AppHandle, id: u32) -> Option<u64> {
    let state = app.state::<CaptureState>();
    let selected = state.visible.lock().ok()?;
    (selected.id == Some(id)).then_some(selected.generation)
}

struct CaptureLease<'a>(&'a AtomicBool);
impl Drop for CaptureLease<'_> {
    fn drop(&mut self) {
        self.0.store(false, Ordering::Release);
    }
}

#[derive(Clone, Copy, Deserialize)]
#[serde(rename_all = "lowercase")]
pub(crate) enum Mode { Viewport, Full }

#[derive(Serialize)]
pub(crate) struct Image { data: String }

enum Query { Frame, Layout, Screenshot(Value) }

impl Query {
    fn parts(self) -> (&'static str, String, usize) {
        match self {
            Self::Frame => ("Page.getFrameTree", "{}".into(), MAX_META),
            Self::Layout => ("Page.getLayoutMetrics", "{}".into(), MAX_META),
            Self::Screenshot(options) => ("Page.captureScreenshot", options.to_string(), MAX_DATA + 1024),
        }
    }
}

fn capture_url(url: &Url) -> bool {
    website(url) && !matches!(
        url.host_str().map(|host| host.trim_end_matches('.')),
        Some("tauri.localhost" | "ipc.localhost")
    )
}

struct Request {
    app: AppHandle,
    view: Webview,
    url: Url,
    id: u32,
    generation: u64,
    deadline: Instant,
}

impl Request {
    fn unchanged(&self) -> Result<(), String> {
        if Instant::now() >= self.deadline { return Err(TIMED_OUT.into()); }
        if generation(&self.app, self.id) != Some(self.generation)
            || self.view.url().map_err(|_| CHANGED.to_owned())? != self.url
        { return Err(CHANGED.into()); }
        Ok(())
    }

    async fn query(&self, query: Query) -> Result<Value, String> {
        self.unchanged()?;
        let (method, params, limit) = query.parts();
        let (sender, receive) = mpsc::sync_channel::<Result<String, String>>(1);
        let app = self.app.clone();
        let id = self.id;
        let expected_generation = self.generation;
        let deadline = self.deadline;
        self.view.with_webview(move |platform| {
            if Instant::now() >= deadline {
                let _ = sender.try_send(Err(TIMED_OUT.into()));
                return;
            }
            if generation(&app, id) != Some(expected_generation) {
                let _ = sender.try_send(Err(CHANGED.into()));
                return;
            }
            let reply = sender.clone();
            let result = (|| -> windows_core::Result<()> {
                let controller = platform.controller();
                let mut shown = Default::default();
                unsafe { controller.IsVisible(&mut shown)? };
                if !shown.as_bool() {
                    let _ = sender.try_send(Err(CHANGED.into()));
                    return Ok(());
                }
                let core = unsafe { controller.CoreWebView2()? };
                let callback = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(move |status, body| {
                    let response = if status.is_err() {
                        Err("O WebView2 não conseguiu capturar esta página.".into())
                    } else if body.len() > limit {
                        Err(TOO_LARGE.into())
                    } else {
                        Ok(body)
                    };
                    let _ = reply.try_send(response);
                    Ok(())
                }));
                unsafe { core.CallDevToolsProtocolMethod(&HSTRING::from(method), &HSTRING::from(params), &callback) }
            })();
            if result.is_err() {
                let _ = sender.try_send(Err("O WebView2 não conseguiu iniciar a captura.".into()));
            }
        }).map_err(as_message)?;
        // The COM callback runs on the owning WebView's UI thread. Wait elsewhere.
        let body = tauri::async_runtime::spawn_blocking(move || {
            receive.recv_timeout(deadline.saturating_duration_since(Instant::now()))
                .map_err(|error| match error {
                    mpsc::RecvTimeoutError::Timeout => TIMED_OUT.to_owned(),
                    mpsc::RecvTimeoutError::Disconnected => CHANGED.to_owned(),
                })?
        }).await.map_err(|error| error.to_string())??;
        self.unchanged()?;
        serde_json::from_str(&body).map_err(|_| "Resposta de captura inválida.".into())
    }

    async fn frame(&self) -> Result<(String, String, String), String> {
        let reply = self.query(Query::Frame).await?;
        let frame = &reply["frameTree"]["frame"];
        let id = frame["id"].as_str().filter(|v| !v.is_empty()).ok_or(CHANGED)?;
        let loader = frame["loaderId"].as_str().filter(|v| !v.is_empty()).ok_or(CHANGED)?;
        let mut url = Url::parse(frame["url"].as_str().ok_or(CHANGED)?).map_err(|_| CHANGED)?;
        if !capture_url(&url) || frame["unreachableUrl"].as_str().is_some_and(|v| !v.is_empty()) {
            return Err(CHANGED.into());
        }
        url.set_fragment(None);
        let mut expected = self.url.clone();
        expected.set_fragment(None);
        if url != expected { return Err(CHANGED.into()); }
        Ok((id.to_owned(), loader.to_owned(), frame["urlFragment"].as_str().unwrap_or_default().to_owned()))
    }
}

fn size_allowed(width: f64, height: f64) -> bool {
    width.is_finite() && height.is_finite()
        && (1.0..=MAX_AXIS).contains(&width) && (1.0..=MAX_AXIS).contains(&height)
        && width.ceil() * height.ceil() <= MAX_PIXELS
}

fn dimension(value: &Value) -> Result<f64, String> {
    value.as_f64().filter(|&n| (1.0..=MAX_AXIS).contains(&n)).ok_or_else(|| TOO_LARGE.into())
}

fn capture_options(mode: Mode, metrics: &Value, physical_width: u32, physical_height: u32) -> Result<Value, String> {
    let visual = &metrics["cssVisualViewport"];
    let visual_width = dimension(&visual["clientWidth"])?;
    let visual_height = dimension(&visual["clientHeight"])?;
    if !size_allowed(f64::from(physical_width), f64::from(physical_height)) {
        return Err(TOO_LARGE.into());
    }
    if matches!(mode, Mode::Viewport) {
        return Ok(json!({ "format": "png", "fromSurface": true, "captureBeyondViewport": false }));
    }
    let content = &metrics["cssContentSize"];
    let w = dimension(&content["width"])?;
    let h = dimension(&content["height"])?;
    let origin = |name: &str| content[name].as_f64().filter(|v| v.abs() <= 1_000_000.0).ok_or(TOO_LARGE);
    let device_ratio = (f64::from(physical_width) / visual_width)
        .max(f64::from(physical_height) / visual_height).max(1.0);
    if !size_allowed(w, h) || !size_allowed(w * device_ratio, h * device_ratio) {
        return Err(TOO_LARGE.into());
    }
    Ok(json!({
        "format": "png", "fromSurface": true, "captureBeyondViewport": true,
        "clip": { "x": origin("x")?, "y": origin("y")?, "width": w, "height": h, "scale": 1 }
    }))
}

fn base64_digit(byte: u8) -> Option<u8> {
    match byte {
        b'A'..=b'Z' => Some(byte - b'A'),
        b'a'..=b'z' => Some(byte - b'a' + 26),
        b'0'..=b'9' => Some(byte - b'0' + 52),
        b'+' => Some(62),
        b'/' => Some(63),
        _ => None,
    }
}

// Decode just the PNG signature and IHDR, and verify output dimensions even
// if the renderer's native pixel scale changed during capture.
fn valid_png(data: &str) -> Option<(u32, u32)> {
    if data.len() > MAX_DATA || data.len() < 32 || data.len() % 4 != 0 { return None; }
    let body = data.trim_end_matches('=');
    if data.len() - body.len() > 2 || !body.bytes().all(|x| base64_digit(x).is_some()) { return None; }
    let mut head = [0u8; 24];
    for (src, dst) in body.as_bytes().get(..32)?.chunks_exact(4).zip(head.chunks_exact_mut(3)) {
        let (a, b, c, d) = (base64_digit(src[0])?, base64_digit(src[1])?, base64_digit(src[2])?, base64_digit(src[3])?);
        dst.copy_from_slice(&[(a << 2) | (b >> 4), (b << 4) | (c >> 2), (c << 6) | d]);
    }
    if &head[..16] != b"\x89PNG\r\n\x1a\n\0\0\0\rIHDR" { return None; }
    let w = u32::from_be_bytes(head[16..20].try_into().ok()?);
    let h = u32::from_be_bytes(head[20..24].try_into().ok()?);
    Some((w, h))
}

#[tauri::command]
pub(crate) async fn capture_page(caller: Webview, app: AppHandle, id: u32, mode: Mode) -> Result<Image, String> {
    ui_only(&caller)?;
    let current_generation = generation(&app, id).ok_or("Selecione uma aba visível para capturar.")?;
    let view = app.get_webview(&tab_label(id)).ok_or("Aba indisponível.")?;
    let url = view.url().map_err(as_message)?;
    if !capture_url(&url) { return Err("Abra uma página HTTP ou HTTPS para capturar.".into()); }
    let state = app.state::<CaptureState>();
    if state.busy.compare_exchange(false, true, Ordering::Acquire, Ordering::Relaxed).is_err() {
        return Err("Já existe uma captura em andamento.".into());
    }
    let _lease = CaptureLease(&state.busy);
    let request = Request { app: app.clone(), view, url, id, generation: current_generation, deadline: Instant::now() + TIMEOUT };
    let frame = request.frame().await?;
    let metrics = request.query(Query::Layout).await?;
    let size = request.view.size().map_err(as_message)?;
    let options = capture_options(mode, &metrics, size.width, size.height)?;
    let result = request.query(Query::Screenshot(options)).await?;
    if frame != request.frame().await? { return Err(CHANGED.into()); }
    let data = result["data"].as_str().ok_or("A captura não retornou uma imagem.")?;
    let (width, height) = valid_png(data).ok_or("A imagem retornada é inválida ou excede o limite.")?;
    if !size_allowed(f64::from(width), f64::from(height)) { return Err(TOO_LARGE.into()); }
    request.unchanged()?;
    Ok(Image { data: data.to_owned() })
}
