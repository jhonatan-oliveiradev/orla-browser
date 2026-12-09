use std::{cell::RefCell, collections::HashMap, sync::atomic::{AtomicU32, Ordering}};

use tauri::{window::WindowBuilder, AppHandle, Manager, Url, Window, WindowEvent};
use webview2_com::{
    Microsoft::Web::WebView2::Win32::*, take_pwstr,
    CreateCoreWebView2ControllerCompletedHandler, DownloadStartingEventHandler,
    NavigationStartingEventHandler, NewWindowRequestedEventHandler, PermissionRequestedEventHandler,
    SourceChangedEventHandler, WindowCloseRequestedEventHandler,
};
use windows::Win32::Foundation::RECT;
use windows_core::Interface;

use crate::{website, SHELL};

const POPUP_LIMIT: usize = 4;
static NEXT_ID: AtomicU32 = AtomicU32::new(1);

struct Request {
    args: ICoreWebView2NewWindowRequestedEventArgs,
    deferral: ICoreWebView2Deferral,
    environment: ICoreWebView2Environment,
    origin: String,
}
impl Drop for Request {
    fn drop(&mut self) {
        // Handled=true was set before deferring, so errors always fail closed.
        let _ = unsafe { self.deferral.Complete() };
    }
}
struct Popup {
    opener: String,
    request: Option<Request>,
    controller: Option<ICoreWebView2Controller>,
}
thread_local! {
    // COM references never cross out of WebView2's owning STA.
    static POPUPS: RefCell<HashMap<String, Popup>> = RefCell::default();
}

fn window_origin(url: &Url) -> String {
    if website(url) { url.origin().ascii_serialization() } else { String::new() }
}

pub fn register(core: &ICoreWebView2, app: &AppHandle, opener: &str) -> windows_core::Result<()> {
    let app = app.clone();
    let opener = opener.to_owned();
    let requested = NewWindowRequestedEventHandler::create(Box::new(move |source, args| {
        let (Some(source), Some(args)) = (source, args) else { return Ok(()) };
        unsafe { args.SetHandled(true)?; }
        let mut gesture = Default::default();
        unsafe { args.IsUserInitiated(&mut gesture)?; }
        if !gesture.as_bool() || POPUPS.with_borrow(|popups| popups.len() >= POPUP_LIMIT
            || popups.values().any(|popup| popup.opener == opener)) {
            return Ok(());
        }
        let mut raw = Default::default();
        unsafe { args.Uri(&mut raw)?; }
        let raw = take_pwstr(raw);
        let Ok(target) = Url::parse(if raw.is_empty() { "about:blank" } else { &raw }) else { return Ok(()) };
        if target.as_str() != "about:blank" && !website(&target) { return Ok(()); }
        let environment = unsafe { source.cast::<ICoreWebView2_2>()?.Environment()? };
        let deferral = unsafe { args.GetDeferral()? };
        let label = format!("orla-popup-{}", NEXT_ID.fetch_add(1, Ordering::Relaxed));
        POPUPS.with_borrow_mut(|popups| popups.insert(label.clone(), Popup {
            opener: opener.clone(), controller: None,
            request: Some(Request { args, deferral, environment, origin: window_origin(&target) }),
        }));
        let handle = app.clone();
        // Queue from outside the event callback; WebView2 forbids re-entrant window creation.
        std::thread::spawn(move || {
            let queue = handle.clone();
            let _ = handle.run_on_main_thread(move || {
                if open_window(&queue, &label).is_err() { retire(&queue, &label); }
            });
        });
        Ok(())
    }));
    let mut token = 0;
    unsafe { core.add_NewWindowRequested(&requested, &mut token) }
}

fn set_bounds(window: &Window, controller: &ICoreWebView2Controller) {
    if let Ok(size) = window.inner_size() {
        let rect = RECT { left: 0, top: 0, right: size.width as i32, bottom: size.height as i32 };
        let _ = unsafe { controller.SetBounds(rect) };
    }
}

fn open_window(app: &AppHandle, label: &str) -> Result<(), String> {
    let (opener, environment, origin) = POPUPS.with_borrow(|popups| {
        let popup = popups.get(label)?;
        let request = popup.request.as_ref()?;
        Some((popup.opener.clone(), request.environment.clone(), request.origin.clone()))
    }).ok_or("Pedido de pop-up encerrado.")?;
    if app.get_webview(&opener).is_none() { return Err("A aba de origem fechou.".into()); }
    let owner = app.get_window(SHELL).ok_or("Janela do Orla indisponível.")?;
    let window = WindowBuilder::new(app, label)
        .title(format!("Orla | {origin}"))
        .inner_size(660., 740.).min_inner_size(360., 380.)
        .center().visible(false).owner(&owner)
        .and_then(|builder| builder.build()).map_err(crate::as_message)?;
    let hwnd = window.hwnd().map_err(crate::as_message)?;
    let (event_app, event_label) = (app.clone(), label.to_owned());
    window.on_window_event(move |event| {
        if matches!(event, WindowEvent::Destroyed) {
            drop_popup(&event_label);
        } else if matches!(event, WindowEvent::Resized(_) | WindowEvent::ScaleFactorChanged { .. } | WindowEvent::Moved(_)) {
            let controller = POPUPS.with_borrow(|popups| popups.get(&event_label).and_then(|p| p.controller.clone()));
            if let (Some(window), Some(controller)) = (event_app.get_window(&event_label), controller) {
                set_bounds(&window, &controller);
                let _ = unsafe { controller.NotifyParentWindowPositionChanged() };
            }
        }
    });
    let (app, label) = (app.clone(), label.to_owned());
    let completed = CreateCoreWebView2ControllerCompletedHandler::create(Box::new(move |status, controller| {
        let result = status.and_then(|_| {
            let controller = controller.ok_or_else(|| windows_core::Error::from_hresult(windows_core::HRESULT(0x80004005u32 as i32)))?;
            connect(&app, &window, &label, controller)
        });
        if result.is_err() { retire(&app, &label); }
        Ok(())
    }));
    unsafe { environment.CreateCoreWebView2Controller(hwnd, &completed) }.map_err(|e| e.to_string())
}

fn connect(app: &AppHandle, window: &Window, label: &str, controller: ICoreWebView2Controller) -> windows_core::Result<()> {
    let request = POPUPS.with_borrow_mut(|popups| {
        let popup = popups.get_mut(label)?;
        popup.controller = Some(controller.clone());
        popup.request.take()
    });
    let Some(request) = request else { return unsafe { controller.Close() } };
    unsafe {
        let core = controller.CoreWebView2()?;
        let settings = core.Settings()?;
        settings.SetAreHostObjectsAllowed(false)?;
        settings.SetIsWebMessageEnabled(false)?;
        settings.SetAreDevToolsEnabled(false)?;
        let mut token = 0;
        core.add_NavigationStarting(&NavigationStartingEventHandler::create(Box::new(|_, args| {
            if let Some(args) = args {
                let mut raw = Default::default();
                args.Uri(&mut raw)?;
                let approved = Url::parse(&take_pwstr(raw)).is_ok_and(|url| url.as_str() == "about:blank" || website(&url));
                args.SetCancel(!approved)?;
            }
            Ok(())
        })), &mut token)?;
        core.add_SourceChanged(&SourceChangedEventHandler::create(Box::new({
            let window = window.clone();
            move |source, _| {
                if let Some(source) = source {
                    let mut raw = Default::default();
                    source.Source(&mut raw)?;
                    let origin = Url::parse(&take_pwstr(raw)).map(|url| window_origin(&url)).unwrap_or_default();
                    let _ = window.set_title(&format!("Orla | {origin}"));
                }
                Ok(())
            }
        })), &mut token)?;
        core.add_NewWindowRequested(&NewWindowRequestedEventHandler::create(Box::new(|_, args| {
            if let Some(args) = args { args.SetHandled(true)?; }
            Ok(())
        })), &mut token)?;
        core.add_PermissionRequested(&PermissionRequestedEventHandler::create(Box::new(|_, args| {
            if let Some(args) = args { args.SetState(COREWEBVIEW2_PERMISSION_STATE_DENY)?; }
            Ok(())
        })), &mut token)?;
        core.cast::<ICoreWebView2_4>()?.add_DownloadStarting(&DownloadStartingEventHandler::create(Box::new(|_, args| {
            if let Some(args) = args { args.SetCancel(true)?; args.SetHandled(true)?; }
            Ok(())
        })), &mut token)?;
        core.add_WindowCloseRequested(&WindowCloseRequestedEventHandler::create(Box::new({
            let (app, label) = (app.clone(), label.to_owned());
            move |_, _| {
                if let Some(window) = app.get_window(&label) { let _ = window.close(); }
                Ok(())
            }
        })), &mut token)?;
        set_bounds(window, &controller);
        controller.SetIsVisible(true)?;
        request.args.SetNewWindow(&core)?;
    }
    drop(request);
    let _ = window.show();
    let _ = window.set_focus();
    Ok(())
}

fn drop_popup(label: &str) {
    let popup = POPUPS.with_borrow_mut(|popups| popups.remove(label));
    if let Some(controller) = popup.and_then(|popup| popup.controller) {
        let _ = unsafe { controller.Close() };
    }
}

fn retire(app: &AppHandle, label: &str) {
    drop_popup(label);
    if let Some(window) = app.get_window(label) { let _ = window.close(); }
}

pub fn close_for(app: &AppHandle, opener: String) -> crate::CommandResult {
    let queue = app.clone();
    app.run_on_main_thread(move || {
        let labels: Vec<_> = POPUPS.with_borrow(|popups| {
            popups.iter().filter(|(_, popup)| popup.opener == opener).map(|(label, _)| label.clone()).collect()
        });
        for label in labels { retire(&queue, &label); }
    }).map_err(crate::as_message)
}
