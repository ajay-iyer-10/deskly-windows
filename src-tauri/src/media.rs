// Now-playing info and transport controls for the Notch widget.
//
// Uses Windows' System Media Transport Controls (the same source as the media
// overlay), so it works with Spotify, browsers, VLC and anything else that
// reports a media session. No Tauri types here: the pure helpers are unit-tested
// and the Windows calls are kept in `read_current` / `control`.

use serde::Serialize;
use windows::Media::Control::{
    GlobalSystemMediaTransportControlsSession as Session,
    GlobalSystemMediaTransportControlsSessionManager as Manager,
    GlobalSystemMediaTransportControlsSessionPlaybackStatus as Status,
};
use windows::Storage::Streams::{DataReader, IRandomAccessStreamReference};

/// Album art above this size is skipped so one huge cover can't flood the IPC channel.
const MAX_ART_BYTES: u32 = 2 * 1024 * 1024;

#[derive(Serialize, Debug, PartialEq)]
pub struct MediaInfo {
    pub title: String,
    pub artist: String,
    pub album: String,
    /// "playing" | "paused" | "stopped"
    pub status: &'static str,
    pub position_ms: u64,
    pub duration_ms: u64,
    /// Identifies the track + artwork. The page sends back the last key it has
    /// art for; when it matches, `artwork` is left out to save bandwidth.
    pub artwork_key: String,
    /// `data:` URL, only present when the key differs from the one the page has.
    pub artwork: Option<String>,
}

// ---------- pure helpers ----------

pub fn base64_encode(bytes: &[u8]) -> String {
    const T: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity(bytes.len().div_ceil(3) * 4);
    for chunk in bytes.chunks(3) {
        let n = (chunk[0] as u32) << 16
            | (*chunk.get(1).unwrap_or(&0) as u32) << 8
            | *chunk.get(2).unwrap_or(&0) as u32;
        out.push(T[(n >> 18) as usize & 63] as char);
        out.push(T[(n >> 12) as usize & 63] as char);
        out.push(if chunk.len() > 1 { T[(n >> 6) as usize & 63] as char } else { '=' });
        out.push(if chunk.len() > 2 { T[n as usize & 63] as char } else { '=' });
    }
    out
}

pub fn mime_for(bytes: &[u8]) -> &'static str {
    if bytes.starts_with(&[0xFF, 0xD8, 0xFF]) {
        "image/jpeg"
    } else if bytes.starts_with(b"GIF8") {
        "image/gif"
    } else if bytes.starts_with(b"BM") {
        "image/bmp"
    } else {
        "image/png"
    }
}

pub fn data_url(bytes: &[u8]) -> String {
    format!("data:{};base64,{}", mime_for(bytes), base64_encode(bytes))
}

/// Windows TimeSpan is in 100 ns ticks; negative or absurd values become 0.
pub fn ticks_to_ms(ticks: i64) -> u64 {
    if ticks <= 0 {
        0
    } else {
        (ticks / 10_000) as u64
    }
}

pub fn art_key(app: &str, artist: &str, album: &str, title: &str) -> String {
    format!("{app}|{artist}|{album}|{title}")
}

// ---------- Windows calls ----------

fn manager() -> Result<Manager, String> {
    Manager::RequestAsync()
        .and_then(|op| op.join())
        .map_err(|e| format!("media manager unavailable: {e}"))
}

fn read_artwork(thumb: IRandomAccessStreamReference) -> Option<String> {
    let stream = thumb.OpenReadAsync().ok()?.join().ok()?;
    let size = u32::try_from(stream.Size().ok()?).ok()?;
    if size == 0 || size > MAX_ART_BYTES {
        return None;
    }
    let reader = DataReader::CreateDataReader(&stream).ok()?;
    reader.LoadAsync(size).ok()?.join().ok()?;
    let mut buf = vec![0u8; size as usize];
    reader.ReadBytes(&mut buf).ok()?;
    Some(data_url(&buf))
}

fn info_for(session: &Session, have_art: Option<&str>) -> Result<MediaInfo, String> {
    let props = session
        .TryGetMediaPropertiesAsync()
        .and_then(|op| op.join())
        .map_err(|e| e.to_string())?;
    let title = props.Title().map(|s| s.to_string()).unwrap_or_default();
    let artist = props.Artist().map(|s| s.to_string()).unwrap_or_default();
    let album = props.AlbumTitle().map(|s| s.to_string()).unwrap_or_default();
    let app = session.SourceAppUserModelId().map(|s| s.to_string()).unwrap_or_default();

    let status = match session.GetPlaybackInfo().and_then(|p| p.PlaybackStatus()) {
        Ok(Status::Playing) => "playing",
        Ok(Status::Paused) => "paused",
        _ => "stopped",
    };

    let (position_ms, duration_ms) = match session.GetTimelineProperties() {
        Ok(t) => {
            let start = t.StartTime().map(|d| d.Duration).unwrap_or(0);
            let end = t.EndTime().map(|d| d.Duration).unwrap_or(0);
            let pos = t.Position().map(|d| d.Duration).unwrap_or(0);
            (ticks_to_ms(pos - start), ticks_to_ms(end - start))
        }
        Err(_) => (0, 0),
    };

    let key = art_key(&app, &artist, &album, &title);
    let (artwork_key, artwork) = if have_art == Some(key.as_str()) {
        (key, None)
    } else {
        match props.Thumbnail().ok().and_then(read_artwork) {
            Some(url) => (key, Some(url)),
            // Some players publish the cover a moment after the title. A key the
            // page never stores makes it ask again on the next poll.
            None => (format!("{key}#none"), None),
        }
    };

    Ok(MediaInfo { title, artist, album, status, position_ms, duration_ms, artwork_key, artwork })
}

/// The current media session, or `None` when nothing is playing or paused.
pub fn read_current(have_art: Option<&str>) -> Result<Option<MediaInfo>, String> {
    let session = match manager()?.GetCurrentSession() {
        Ok(s) => s,
        Err(_) => return Ok(None), // no session at all
    };
    let info = info_for(&session, have_art)?;
    if info.status == "stopped" && info.title.is_empty() {
        return Ok(None);
    }
    Ok(Some(info))
}

/// "play_pause" | "next" | "previous"
pub fn control(action: &str) -> Result<(), String> {
    let session = manager()?
        .GetCurrentSession()
        .map_err(|_| "no active media session".to_string())?;
    let op = match action {
        "play_pause" => session.TryTogglePlayPauseAsync(),
        "next" => session.TrySkipNextAsync(),
        "previous" => session.TrySkipPreviousAsync(),
        other => return Err(format!("unknown media action: {other}")),
    };
    op.and_then(|o| o.join()).map(|_| ()).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn base64_matches_known_vectors() {
        assert_eq!(base64_encode(b""), "");
        assert_eq!(base64_encode(b"f"), "Zg==");
        assert_eq!(base64_encode(b"fo"), "Zm8=");
        assert_eq!(base64_encode(b"foo"), "Zm9v");
        assert_eq!(base64_encode(b"foobar"), "Zm9vYmFy");
    }

    #[test]
    fn mime_is_sniffed_from_magic_bytes() {
        assert_eq!(mime_for(&[0xFF, 0xD8, 0xFF, 0xE0]), "image/jpeg");
        assert_eq!(mime_for(b"GIF89a"), "image/gif");
        assert_eq!(mime_for(&[0x89, b'P', b'N', b'G']), "image/png");
        assert_eq!(mime_for(b""), "image/png");
        assert!(data_url(b"foo").starts_with("data:image/png;base64,Zm9v"));
    }

    #[test]
    fn ticks_convert_and_clamp() {
        assert_eq!(ticks_to_ms(10_000), 1);
        assert_eq!(ticks_to_ms(30_000_000), 3000);
        assert_eq!(ticks_to_ms(-5), 0);
        assert_eq!(ticks_to_ms(0), 0);
    }

    #[test]
    fn art_key_changes_with_the_track() {
        assert_ne!(art_key("a", "x", "y", "one"), art_key("a", "x", "y", "two"));
    }
}
