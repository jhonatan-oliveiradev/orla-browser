#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

#[cfg(windows)]
mod capture;
#[cfg(not(windows))]
mod capture {
    #[tauri::command]
    pub fn capture_page(id: u32, mode: String) -> Result<serde_json::Value, String> {
        let _ = (id, mode);
        Err("Capturas estão disponíveis no Windows.".into())
    }
}
#[cfg(windows)]
mod devtools;
#[cfg(windows)]
mod download_store;
#[cfg(windows)]
mod extensions;
#[cfg(windows)]
mod find;
#[cfg(windows)]
mod shortcuts;
#[cfg(windows)]
mod site_events;
#[cfg(windows)]
mod popups;
mod search;
mod pomodoro;
mod private;
mod reader;

use serde::Serialize;
use tauri::{
    webview::WebviewBuilder,
    AppHandle, Emitter, LogicalPosition, LogicalSize, Manager, Rect, Url, Webview, WebviewUrl,
};

#[cfg(not(windows))]
use tauri::webview::NewWindowResponse;

const SHELL: &str = "orla";
const TOOLBAR: f64 = 53.0;
// Keep the shell reachable at the window edges when a site has focus.
const RESIZE_EDGE: f64 = 6.0;

type CommandResult = Result<(), String>;

#[derive(Clone, Serialize)]
struct TabTitle {
    id: String,
    url: String,
    title: String,
}

fn ui_only(caller: &Webview) -> CommandResult {
    if caller.label() == SHELL {
        Ok(())
    } else {
        Err("Comando exclusivo da interface do Orla.".into())
    }
}

#[tauri::command]
fn open_store_updates(caller: Webview) -> CommandResult {
    ui_only(&caller)?;
    #[cfg(windows)]
    {
        use windows::Win32::UI::{Shell::ShellExecuteW, WindowsAndMessaging::SW_SHOWNORMAL};
        use windows_core::{w, PCWSTR};

        // Only launch Orla's fixed Store URI. Never take an external URI from IPC.
        let result = unsafe {
            ShellExecuteW(
                None,
                w!("open"),
                w!("ms-windows-store://pdp/?ProductId=9MWV0F2R0869"),
                PCWSTR::null(),
                PCWSTR::null(),
                SW_SHOWNORMAL,
            )
        };
        if result.0 as isize > 32 {
            return Ok(());
        }
    }
    Err("Não foi possível abrir a Microsoft Store.".into())
}

fn website(url: &Url) -> bool {
    matches!(url.scheme(), "http" | "https")
        && url.host_str().is_some()
        && url.username().is_empty()
        && url.password().is_none()
        && !matches!(url.host_str().map(|host| host.trim_end_matches('.')), Some("tauri.localhost" | "ipc.localhost"))
}

fn as_message(error: tauri::Error) -> String {
    error.to_string()
}

#[derive(serde::Deserialize)]
struct Viewport {
    x: f64,
    y: f64,
    width: f64,
    height: f64,
}

impl Viewport {
    fn bounds(&self, window: &tauri::Window) -> Result<Rect, String> {
        if ![self.x, self.y, self.width, self.height].iter().all(|value| value.is_finite()) {
            return Err("Dimensões da página inválidas.".into());
        }
        let scale = window.scale_factor().map_err(as_message)?;
        let client = window.inner_size().map_err(as_message)?.to_logical::<f64>(scale);
        let right = (client.width - RESIZE_EDGE).max(RESIZE_EDGE + 1.0);
        let bottom = (client.height - RESIZE_EDGE).max(TOOLBAR + 1.0);
        let x = self.x.clamp(RESIZE_EDGE, right - 1.0);
        let y = self.y.clamp(TOOLBAR, bottom - 1.0);
        Ok(Rect {
            position: LogicalPosition::new(x, y).into(),
            size: LogicalSize::new(
                self.width.clamp(1.0, right - x),
                self.height.clamp(1.0, bottom - y),
            ).into(),
        })
    }
}

fn tab_label(id: u32) -> String {
    format!("tab-{id}")
}

#[tauri::command]
async fn navigate_tab(
    caller: Webview, app: AppHandle, id: u32, address: String, viewport: Viewport, profile: Option<String>,
) -> CommandResult {
    ui_only(&caller)?;
    let url = Url::parse(&address).map_err(|_| "Endereço inválido.".to_string())?;
    if !website(&url) {
        return Err("Use um endereço HTTP ou HTTPS sem credenciais.".into());
    }

    #[cfg(windows)]
    capture::invalidate(&app, id);
    let label = tab_label(id);
    if let Some(view) = app.get_webview(&label) {
        return view.navigate(url).map_err(as_message);
    }

    let window = app.get_window(SHELL).ok_or("Janela indisponível.")?;
    let bounds = viewport.bounds(&window)?;
    let builder = WebviewBuilder::new(label, WebviewUrl::External(Url::parse("about:blank").unwrap()))
        .zoom_hotkeys_enabled(false)
        .on_navigation(website)
        .on_document_title_changed(|view, title| {
            if let Ok(url) = view.url() {
                let _ = view.app_handle().emit_to(
                    SHELL,
                    "orla-title",
                    TabTitle {
                        id: view.label().to_owned(),
                        url: url.to_string(),
                        title,
                    },
                );
            }
        });
    #[cfg(not(windows))]
    let builder = builder.on_new_window(|_, _| NewWindowResponse::Deny);
    #[cfg(windows)]
    let builder = extensions::site_profile(builder, &app, profile.as_deref())?;
    let view = window.add_child(builder, bounds.position, bounds.size).map_err(as_message)?;
    #[cfg(windows)]
    {
        shortcuts::attach(&view)?;
        site_events::attach(&view)?;
    }
    view.hide().map_err(as_message)?;
    view.navigate(url).map_err(as_message)
}

#[derive(serde::Deserialize)]
struct VisibleTab {
    id: u32,
    viewport: Viewport,
}

#[tauri::command]
async fn show_tab(
    caller: Webview, app: AppHandle, id: Option<u32>, focus: Option<bool>, panes: Option<Vec<VisibleTab>>,
) -> CommandResult {
    ui_only(&caller)?;
    let window = app.get_window(SHELL).ok_or("Janela indisponível.")?;
    let panes = panes.unwrap_or_default();
    let visible = panes.iter().take(2).map(|pane| (tab_label(pane.id), &pane.viewport)).collect::<Vec<_>>();
    for (label, view) in app.webviews() {
        if label.starts_with("tab-") && !visible.iter().any(|(shown, _)| shown == &label) {
            view.hide().map_err(as_message)?;
        }
    }
    for (label, viewport) in &visible {
        if let Some(view) = app.get_webview(label) {
            view.set_bounds(viewport.bounds(&window)?).map_err(as_message)?;
            view.show().map_err(as_message)?;
        }
    }
    if focus == Some(true) {
        let label = id.map(tab_label).filter(|id| visible.iter().any(|(label, _)| label == id))
            .unwrap_or_else(|| SHELL.to_owned());
        if let Some(view) = app.get_webview(&label) {
            view.set_focus().map_err(as_message)?;
        }
    }
    #[cfg(windows)]
    capture::set_visible(&app, id.filter(|&id| {
        let tab = tab_label(id);
        visible.iter().any(|(label, _)| label == &tab) && app.get_webview(&tab).is_some()
    }));
    Ok(())
}

#[tauri::command]
async fn resize_tabs(caller: Webview, app: AppHandle, panes: Vec<VisibleTab>) -> CommandResult {
    ui_only(&caller)?;
    let window = app.get_window(SHELL).ok_or("Janela indisponível.")?;
    for pane in panes.into_iter().take(2) {
        if let Some(view) = app.get_webview(&tab_label(pane.id)) {
            view.set_bounds(pane.viewport.bounds(&window)?).map_err(as_message)?;
        }
    }
    Ok(())
}

#[tauri::command]
async fn tab_action(caller: Webview, app: AppHandle, id: u32, action: String) -> CommandResult {
    ui_only(&caller)?;
    let Some(view) = app.get_webview(&tab_label(id)) else {
        return Ok(());
    };
    #[cfg(windows)]
    capture::invalidate(&app, id);
    match action.as_str() {
        "back" => view.eval("history.back()"),
        "forward" => view.eval("history.forward()"),
        "reload" => view.eval("location.reload()"),
        "close" => {
            #[cfg(windows)]
            popups::close_for(&app, tab_label(id))?;
            view.close()
        },
        _ => return Err("Ação de aba inválida.".into()),
    }
    .map_err(as_message)
}

#[tauri::command]
async fn zoom_tab(caller: Webview, app: AppHandle, id: u32, percent: u16) -> CommandResult {
    ui_only(&caller)?;
    if !(50..=200).contains(&percent) {
        return Err("Zoom fora do intervalo permitido.".into());
    }
    let view = app.get_webview(&tab_label(id)).ok_or("Aba indisponível.")?;
    view.set_zoom(f64::from(percent) / 100.0).map_err(as_message)
}

#[cfg(not(windows))]
mod site_events {
    #[tauri::command]
    pub fn tab_preview(id: u32, width: u32, height: u32) {
        let _ = (id, width, height);
    }

    #[tauri::command]
    pub fn download_history() -> Vec<serde_json::Value> { Vec::new() }

    #[tauri::command]
    pub fn download_action(id: u32, action: String) -> super::CommandResult {
        let _ = (id, action);
        Err("Downloads estão disponíveis no Windows.".into())
    }
}

#[cfg(not(windows))]
mod devtools {
    #[tauri::command]
    pub fn devtools_action() -> Result<serde_json::Value, String> {
        Err("DevTools está disponível no Windows.".into())
    }
}

#[cfg(not(windows))]
mod extensions {
    #[tauri::command]
    pub fn choose_extension_folder() -> Result<Option<String>, String> {
        Err("Extensões estão disponíveis no Windows.".into())
    }

    #[tauri::command]
    pub fn extension_action() -> Result<serde_json::Value, String> {
        Err("Extensões estão disponíveis no Windows.".into())
    }
}

#[cfg(not(windows))]
mod find {
    #[tauri::command]
    pub fn find_in_page() -> super::CommandResult {
        Err("Busca na página está disponível no Windows.".into())
    }
}

#[cfg(all(windows, debug_assertions, feature = "windows-smoke"))]
mod smoke;

fn main() {
    let app = tauri::Builder::default();
    #[cfg(windows)]
    let app = app.manage(capture::CaptureState::default());
    #[cfg(all(windows, debug_assertions, feature = "windows-smoke"))]
    let app = app.setup(smoke::setup);
    app.invoke_handler(tauri::generate_handler![
            open_store_updates,
            navigate_tab,
            capture::capture_page,
            private::open_private,
            private::private_page,
            reader::read_page,
            reader::page_selection,
            show_tab,
            resize_tabs,
            tab_action,
            zoom_tab,
            devtools::devtools_action,
            extensions::extension_action,
            extensions::choose_extension_folder,
            find::find_in_page,
            site_events::download_action,
            site_events::download_history,
            site_events::tab_preview,
            search::search_web,
            pomodoro::set_pomodoro_alarm,
        ])
        .run(tauri::generate_context!())
        .expect("Não foi possível iniciar o Orla Browser");
}
