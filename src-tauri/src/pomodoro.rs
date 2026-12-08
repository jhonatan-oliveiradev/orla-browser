use std::{
    sync::{mpsc::{channel, Receiver, RecvTimeoutError, Sender}, Mutex},
    time::{Duration, Instant},
};

use tauri::{AppHandle, Emitter, Manager, UserAttentionType, Webview};

use crate::{ui_only, CommandResult, SHELL};

struct Alarm {
    at: Instant,
    token: u64,
}

static WORKER: Mutex<Option<Sender<Option<Alarm>>>> = Mutex::new(None);
const MAX_INTERVAL_MS: u64 = 25 * 60_000;

fn run_alarms(app: AppHandle, inbox: Receiver<Option<Alarm>>) {
    let mut alarm: Option<Alarm> = None;
    loop {
        alarm = match alarm.take() {
            None => match inbox.recv() {
                Ok(update) => update,
                Err(_) => break,
            },
            Some(job) => match inbox.recv_timeout(job.at.saturating_duration_since(Instant::now())) {
                Ok(update) => update,
                Err(RecvTimeoutError::Disconnected) => break,
                Err(RecvTimeoutError::Timeout) => {
                    let _ = app.emit_to(SHELL, "orla-pomodoro-complete", job.token);
                    if let Some(window) = app.get_window(SHELL) {
                        if matches!(window.is_focused(), Ok(false)) {
                            let _ = window.request_user_attention(Some(UserAttentionType::Informational));
                        }
                    }
                    None
                }
            }
        };
    }
}

#[tauri::command]
pub fn set_pomodoro_alarm(caller: Webview, app: AppHandle, token: Option<u64>, delay_ms: Option<u64>) -> CommandResult {
    ui_only(&caller)?;
    let next = match (token, delay_ms) {
        (Some(token), Some(delay_ms)) if token > 0 && delay_ms <= MAX_INTERVAL_MS => Some(Alarm {
            token,
            at: Instant::now() + Duration::from_millis(delay_ms),
        }),
        (None, None) => None,
        _ => return Err("Horário do Pomodoro inválido.".into()),
    };
    let mut worker = WORKER.lock().map_err(|error| error.to_string())?;
    if worker.is_none() && next.is_some() {
        let (send, receive) = channel();
        std::thread::Builder::new().name("orla-pomodoro".into())
            .spawn(move || run_alarms(app, receive)).map_err(|error| error.to_string())?;
        *worker = Some(send);
    }
    if let Some(send) = worker.as_ref() {
        send.send(next).map_err(|error| error.to_string())?;
    }
    Ok(())
}
