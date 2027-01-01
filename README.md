# Navidrome

A plugin for Sanctum that plays music from your [Navidrome](https://www.navidrome.org) server while you chat, and lets characters know what's playing. Sanctum doesn't include it: you install it from this repository.

- A **Music** panel in every chat, and a **Navidrome** page in the menu: search, albums, artists, playlists, starred, genres and the queue.
- What's playing is in a bar at the bottom. Click its cover for the full player: the cover, all controls, and the lyrics in time with the music. Click a line to go there.
- The page's filter searches your whole library, and on **Queue** what's in the queue. Next to it, sort albums, artists, playlists, stars and genres, each tab with its own order. **Play on**, **Quality** and **Scrobble** are in the page's ⋯.
- Every track, album, artist and playlist has a menu: play next, add to the queue, star, go to the album or artist. Press ⋯ or right-click on a computer, hold it on a phone.
- Clearing the queue asks first. That, taking a track out, shuffling, and playing something over a queue you put together can be undone for 8 seconds, like everywhere in Sanctum.
- Playback controls in the chat's top bar, with lock screen and headset controls. Music keeps playing while you move around Sanctum.
- Plays on the device you're using, or on the speakers of the computer that Navidrome runs on.
- Macros for prompts, and slash commands for the message box.

## Setup

1. In Sanctum 0.27.0 or newer, open **Plugins**, paste `https://github.com/boomersama/sanctum-navidrome-bridge` and choose **Install from git**.
2. Turn on **Navidrome** and approve what it asks for.
3. Open its page, and fill in your server's address, username and password under **Navidrome server**.

**Check for updates** on the Plugins page gets the latest version. Updating Sanctum doesn't. To play on Navidrome's own speakers, set `Jukebox.Enabled = true` in Navidrome's config and choose them under **Play on**.

You can also put this folder in `data/plugins/installed/` yourself. It has to be called `navidrome` there.

## Macros

Put them in a system prompt, a card, a lorebook entry or an author's note. They're filled in when a prompt is sent, and only while the plugin is on.

| Macro                            | What it prints                                                                                                                               |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `{{nowPlaying}}`                 | The track that's playing: `"Slow Rooms" by Velvet Lanterns`                                                                                  |
| `{{prevTrack}}`, `{{nextTrack}}` | The tracks before and after it in the queue                                                                                                  |
| `{{trackInfo}}`                  | One line for the prompt: `"Slow Rooms" by Velvet Lanterns, from Lanterns at Dusk (2014). Genre: Ambient. Mood: calm. 100 BPM. 1:20 of 3:45.` |
| `{{musicState}}`                 | `playing`, `paused` or `stopped`                                                                                                             |
| `{{lyrics}}`                     | The lyrics of the track that's playing, line by line                                                                                         |

`{{nowPlaying::field}}`, `{{prevTrack::field}}` and `{{nextTrack::field}}` print one field: `title`, `artist`, `artists`, `album`, `album_artist`, `genre`, `mood`, `bpm`, `length`, `year`, `release_date`, `original_date`, `composer`, `track` (its number on the album), `disc`, `plays`, `rating`, `starred` or `lyrics`. `{{nowPlaying}}` also has `position`, `remaining` and `state`.

`{{lyrics}}` needs lyrics in Navidrome: in the file's tags, or in an `.lrc` or `.txt` file next to it. They print without their times, up to 10,000 characters. The full player shows them with their times, if the file has them (`[00:12.50]` before each line). A track's lyrics can take several hundred tokens of the context.

A macro prints nothing when there is no such track, or when the track doesn't have that tag.

## Slash commands

| Command                               | What it does                                                                                                                                       |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/play`                               | Play again, or play what you name: `/play lanterns`, `/play random`, `album=…`, `artist=…`, `playlist=…`, `genre=…`, with `shuffle=on` if you like |
| `/pause`, `/skip [n]`, `/prev`        | Pause, go ahead, go back                                                                                                                           |
| `/queue`                              | Add to the queue, with the same names as `/play` (`next=on`: right after this track). Alone: the next 10 tracks                                    |
| `/track [field]`                      | The track that's playing, or one field of it. Also `/np` and `/nowplaying`                                                                         |
| `/shuffle`, `/repeat [off\|all\|one]` | Shuffle what comes next, repeat                                                                                                                    |
| `/volume [0-100\|+10\|-10]`, `/mute`  | Volume                                                                                                                                             |
| `/seek [1:23\|+10\|-10]`              | Jump to a time in the track                                                                                                                        |
| `/star`                               | Star the track in Navidrome, or unstar it                                                                                                          |

Put names with spaces in double quotes: `/play artist="The Quiet Harbor"`. When another plugin has a command of the same name, `/navidrome:play` always reaches this one.

## Privacy and security

- The plugin never sees your server's address, your login or the audio. Sanctum draws the box where you type them, and Sanctum's own server talks to Navidrome.
- Sanctum doesn't store your password. It keeps a login token for that one address in its data folder, and deletes it when you press **Forget** or remove the plugin.
- The plugin's pages run in a sandbox without network access, like every plugin's.
- What it asks for: `net.navidrome` (browse, play and star), `prompt.inject` (fill the macros; it adds nothing else to prompts) and `nav.page` (its entry in the menu).
- Tags can't run as macros: curly braces in them print as plain braces.

## Development

`manifest.json` describes the plugin, `server.js` fills the macros, and `ui/` holds its pages. There is nothing to build. What changed in each version is in [CHANGELOG.md](CHANGELOG.md). These tests only need Node 22.7 or newer:

```sh
node --test
```
