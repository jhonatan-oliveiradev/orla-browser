use std::{sync::mpsc, time::{Duration, Instant}};

use serde_json::Value;
use tauri::{App, AppHandle, Manager, Webview};

use crate::SHELL;

pub fn setup(app: &mut App) -> Result<(), Box<dyn std::error::Error>> {
    let (Ok(url), Some(result_path)) = (std::env::var("ORLA_SMOKE_URL"), std::env::var_os("ORLA_SMOKE_RESULT")) else {
        return Ok(());
    };
    let webview = app.get_webview(SHELL).ok_or("A janela do teste não foi criada.")?;
    let state = serde_json::json!({
        "url": &url,
        "extension": std::env::var("ORLA_SMOKE_EXTENSION").unwrap_or_default(),
        "phase": std::env::var("ORLA_SMOKE_PHASE").unwrap_or_default(),
    });
    let close_after_success = state["phase"] == "exercise";
    let app = app.handle().clone();
    let script = format!(r#"
        (() => {{
          if (window.__TAURI__?.core && document.querySelector('#tab-list button') && !window.orlaSmoke) {{
            window.orlaSmoke = {state};
            {}
          }}
          return {{ result: window.orlaSmokeResult || '', url: location.href,
                    status: document.querySelector('#status')?.textContent, started: Boolean(window.orlaSmoke),
                    privateRequested: window.orlaSmokePrivate || 0 }};
        }})()
    "#, include_str!("../../scripts/smoke-windows-ui.js"));
    std::thread::spawn(move || {
        let started = Instant::now();
        let mut private_checked = 0;
        let mut status = "A interface não respondeu.".to_owned();
        while started.elapsed() < Duration::from_secs(95) {
            let (send, receive) = mpsc::channel();
            let response = webview.eval_with_callback(script.clone(), move |result| {
                let _ = send.send(result);
            });
            if let Err(error) = response {
                status = error.to_string();
                break;
            }
            if let Ok(reply) = receive.recv_timeout(Duration::from_secs(2)) {
                if let Ok(data) = serde_json::from_str::<Value>(&reply) {
                    if let Some(stage) = data["privateRequested"].as_u64().filter(|stage| *stage == private_checked + 1) {
                        let private_url = format!("{}private-check", url);
                        let result = match stage {
                            1 => check_private(&app, &private_url, true),
                            2 => check_private_reuse(&app, &private_url).and_then(|_| close_private(&app)),
                            3 => check_private(&app, &private_url, false).and_then(|_| close_private(&app)),
                            _ => Err("Etapa desconhecida do teste privado.".into()),
                        };
                        if let Err(error) = result {
                            let _ = std::fs::write(&result_path, error);
                            return;
                        }
                        private_checked = stage;
                        let _ = webview.eval(format!("window.orlaSmokePrivatePassed = {stage}"));
                    }
                    if let Some(message) = data["result"].as_str().filter(|message| !message.is_empty()) {
                        let _ = std::fs::write(&result_path, message);
                        if message == "ok" && close_after_success {
                            // Close the real window normally so WebView2 can persist the session.
                            std::thread::sleep(Duration::from_millis(4500));
                            let _ = webview.window().close();
                        }
                        return;
                    }
                }
                status = format!("Última resposta da janela: {reply}");
            }
            std::thread::sleep(Duration::from_millis(475));
        }
        let _ = std::fs::write(&result_path, status);
    });
    Ok(())
}


fn evaluate(view: &Webview, script: impl Into<String>) -> Option<Value> {
    let (send, receive) = mpsc::channel();
    view.eval_with_callback(script, move |value| { let _ = send.send(value); }).ok()?;
    serde_json::from_str(&receive.recv_timeout(Duration::from_secs(2)).ok()?).ok()
}

fn check_private_webview_settings(view: &Webview) -> Result<(), String> {
    let (send, receive) = mpsc::channel();
    view.with_webview(move |native| {
        let result = (|| unsafe {
            let settings = native.controller().CoreWebView2()?.Settings()?;
            let mut host_objects = Default::default();
            let mut web_messages = Default::default();
            settings.AreHostObjectsAllowed(&mut host_objects)?;
            settings.IsWebMessageEnabled(&mut web_messages)?;
            Ok::<_, windows_core::Error>(!host_objects.as_bool() && !web_messages.as_bool())
        })();
        let _ = send.send(result);
    }).map_err(|error| error.to_string())?;
    match receive.recv_timeout(Duration::from_secs(2)) {
        Ok(Ok(true)) => Ok(()),
        _ => Err("A página privada não confirmou o bloqueio de objetos e mensagens nativas.".into()),
    }
}

fn check_private(app: &AppHandle, url: &str, seed_cookie: bool) -> Result<(), String> {
    let address = serde_json::to_string(url).map_err(|error| error.to_string())?;
    let launch = format!(r#"
        (() => {{
            const form = document.getElementById('private-form');
            if (!form || !window.__TAURI__?.core || document.readyState !== 'complete') return false;
            document.getElementById('private-address').value = {address};
            form.requestSubmit();
            return true;
        }})()
    "#);
    let limit = Instant::now() + Duration::from_secs(15);
    let mut requested = false;
    while Instant::now() < limit {
        if !requested {
            if let Some(shell) = app.get_webview("orla-private") {
                requested = evaluate(&shell, launch.clone()) == Some(Value::Bool(true));
            }
        } else if let Some(page) = app.get_webview("private-page") {
            if page.url().ok().is_some_and(|current| current.as_str() == url) {
                let evidence = evaluate(&page, r#"
                    document.readyState === 'complete' ? {
                        cookies: document.cookie,
                        extensionScript: Boolean(document.documentElement.dataset.orlaSmoke),
                    } : null
                "#);
                if let Some(value) = evidence.filter(Value::is_object) {
                    check_private_webview_settings(&page)?;
                    if value["extensionScript"].as_bool() != Some(false) {
                        return Err("A extensão do perfil principal foi executada na janela privada.".into());
                    }
                    if value["cookies"].as_str() != Some("") {
                        return Err(if seed_cookie {
                            "O perfil privado recebeu cookies da sessão principal."
                        } else {
                            "A nova sessão privada recebeu cookies de uma sessão anterior."
                        }.into());
                    }
                    if !seed_cookie {
                        return Ok(());
                    }
                    let stored = evaluate(&page, r#"
                        (() => {
                            document.cookie = 'orla_private_smoke=private; path=/';
                            return document.cookie.includes('orla_private_smoke=private');
                        })()
                    "#);
                    if stored != Some(Value::Bool(true)) {
                        return Err("A janela privada não conseguiu isolar um cookie de teste.".into());
                    }
                    return Ok(());
                }
            }
        }
        std::thread::sleep(Duration::from_millis(150));
    }
    Err("A janela privada não navegou com o perfil InPrivate ativo.".into())
}

fn check_private_reuse(app: &AppHandle, url: &str) -> Result<(), String> {
    let page = app.get_webview("private-page").ok_or("A janela privada perdeu sua página ao ser reutilizada.")?;
    if !page.url().ok().is_some_and(|current| current.as_str() == url)
        || evaluate(&page, "document.cookie.includes('orla_private_smoke=private')") != Some(Value::Bool(true))
    {
        return Err("A janela privada aberta não preservou sua sessão ao ser reutilizada.".into());
    }
    check_private_webview_settings(&page)
}

fn close_private(app: &AppHandle) -> Result<(), String> {
    let window = app.get_window("orla-private").ok_or("A janela privada desapareceu antes de fechar.")?;
    window.close().map_err(|error| error.to_string())?;
    let limit = Instant::now() + Duration::from_secs(5);
    while Instant::now() < limit {
        if app.get_window("orla-private").is_none() && app.get_webview("private-page").is_none() {
            return Ok(());
        }
        std::thread::sleep(Duration::from_millis(100));
    }
    Err("A janela privada não encerrou sua sessão ao fechar.".into())
}
