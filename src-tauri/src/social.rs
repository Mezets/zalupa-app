
const ENDPOINT: &str = "https://zalupamusic-admin.zalupamusic.workers.dev/api";

#[tauri::command]
pub async fn social_request(payload: serde_json::Value) -> Result<serde_json::Value, String> {
    let client = reqwest::Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(std::time::Duration::from_secs(40))
        .build()
        .map_err(|_| "Не удалось создать сетевое соединение".to_string())?;
    let endpoint = option_env!("ZM_SOCIAL_ENDPOINT").unwrap_or(ENDPOINT);
    let url = reqwest::Url::parse(endpoint).ok()
        .filter(|url| url.scheme() == "https" && url.username().is_empty() && url.password().is_none()
            && url.query().is_none() && url.fragment().is_none())
        .ok_or_else(|| "Некорректный HTTPS-адрес ленты".to_string())?;
    let mut response = client.post(url).json(&payload).send().await
        .map_err(|_| "Общая лента недоступна".to_string())?;
    if matches!(response.status().as_u16(), 302 | 303) {
        let url = response.headers().get(reqwest::header::LOCATION)
            .and_then(|value| value.to_str().ok())
            .and_then(|value| reqwest::Url::parse(value).ok())
            .filter(|url| url.scheme() == "https" && url.host_str() == Some("script.googleusercontent.com")
                && url.port().is_none() && url.username().is_empty() && url.password().is_none())
            .ok_or_else(|| "Проверьте развёртывание общей ленты".to_string())?;
        response = client.get(url).send().await.map_err(|_| "Общая лента недоступна".to_string())?;
    }
    response.error_for_status().map_err(|_| "Общая лента недоступна".to_string())?
        .json().await.map_err(|_| "Реестр вернул неожиданный ответ".to_string())
}

