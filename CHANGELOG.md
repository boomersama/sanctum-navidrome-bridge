# Changelog

What changed in the Navidrome plugin for Sanctum, newest first. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the version numbers follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

The versions up to 29 December 2026 were numbered afterwards, one for each day with changes. Before that, 1.0.0 was called 2.4.0.

## Unreleased

## 1.5.0 - 2027-01-01

### Added

- The music buttons are in the Code page's top bar too, as in chats: the library, previous, play, stop and next. On phones they're under **Music** in that page's ⋯.
- A Stop button beside them, in chats and on the Code page.

### Changed

- Needs Sanctum 0.29.0 or newer. Update Sanctum first, then this plugin.

### Fixed

- A click on a button in the top bar could get lost while music played.

## 1.4.0 - 2027-01-01

### Added

- What's playing is at the bottom of every page of Sanctum now, except in chats and on the Code page. Its cover opens the full player from there, and closing that leads back to the page you came from. While nothing plays, the bar is only on the Navidrome page.
- A Stop button, in the bar, the full player and a chat's **Music** panel. It stops the music and drops the track, so nothing counts as playing any more. The queue stays, and Play starts the track again.
- The full player stays open: go to another page of Sanctum while it's open, and it's there again when you come back.
- Album covers lean toward the mouse, like the cards on the Characters page. Not with "Reduce motion".

### Changed

- **Show the queue** in the full player opens the queue on the Navidrome page, also when a chat opened the player.
- Needs Sanctum 0.28.0 or newer. Update Sanctum first, then this plugin.

### Removed

- **Breaking:** **Play on** with Navidrome's own speakers is gone. Music plays only on the device you're using: open Sanctum on the device you want to hear it on.

## 1.3.0 - 2026-12-31

### Added

- A full player: click the cover in the now playing bar. It fills the window below Sanctum's top bar, with the cover, all controls, and the cover's colors behind them. ×, Esc or Back close it. Opened from a chat, closing it leads back to the chat.
- Lyrics in the full player, in time with the music: the line that's sung lights up, word by word if the lyrics have times for each word. Click a line to go there. The button at the bottom right hides them. Lyrics without times show too, and you scroll them yourself.

### Changed

- The now playing bar is at the bottom of the page, where a chat has its message box, so its play and pause button isn't next to the page's **Play** any more. In a chat's **Music** panel it's at the bottom too.
- On phones, a tap on the docked player opens the full player in place of the sheet.
- Needs Sanctum 0.27.0 or newer. Update Sanctum first, then this plugin.

## 1.2.0 - 2026-12-30

### Added

- `{{lyrics}}` prints the lyrics of the track that's playing, line by line, from its tags or an `.lrc` file next to it. `{{nextTrack::lyrics}}`, `{{prevTrack::lyrics}}` and `/track lyrics` work too.

### Changed

- Needs Sanctum 0.23.0 or newer. Update Sanctum first, then this plugin.

## 1.1.0 - 2026-12-29

### Added

- When another plugin has a command of the same name, `/navidrome:play` always reaches this one. That goes for all of them.
- `_` doesn't count in the names of the macros: `{{now_playing}}` is `{{nowPlaying}}`.

### Changed

- Needs Sanctum 0.17.0 or newer, where the permission for your Navidrome server has another name (`net.navidrome`). Update Sanctum first, then this plugin. What you approved stays approved.

## 1.0.0 - 2026-12-29

### Changed

- First stable version, the same as 0.2.0.

## 0.2.0 - 2026-12-26

### Added

- Sorting for albums, artists, playlists, stars and genres, each tab with its own order.
- The page's filter searches the whole library, and on **Queue** what's in the queue.
- Undo for clearing and shuffling the queue, taking a track out, and playing something over a queue you put together. Clearing asks first.
- Every track, album, artist and playlist has a menu, with ⋯, a right-click or a held finger.
- Albums and long lists load more as you scroll.

### Changed

- The page follows Sanctum's new design. On phones the player is docked at the bottom, and a tap opens all of it.
- **Play on**, **Quality** and **Scrobble** are in the page's ⋯.
- The plugin is called Navidrome, like its page.

### Fixed

- After a change to the queue the page stays where it is.

## 0.1.0 - 2026-12-25

### Added

- The Navidrome plugin has a repository of its own. It came bundled with Sanctum before.
- A **Music** panel in every chat and a **Navidrome** page: search, albums, artists, playlists, starred, genres and the queue.
- Controls in the chat's top bar, on the lock screen and on a headset. Music plays on while you move around Sanctum.
- Plays on the device you're using or on the server's own speakers.
- Macros, so characters know what's playing, and slash commands that control the music.

### Changed

- **Breaking:** Macros and commands say track instead of song. `{{song}}` is `{{nowPlaying}}`, the old `{{nowPlaying}}` is `{{trackInfo}}`, `{{prevSong}}` and `{{nextSong}}` are `{{prevTrack}}` and `{{nextTrack}}`, and `/song` is `/track`.
