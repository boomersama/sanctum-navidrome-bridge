# For agents that change this plugin

Read this before you change anything. This is a plugin for Sanctum, a local frontend for AI roleplay. boomer owns both and decides what they do. How plugins work is in `extensions/README.md` of Sanctum's repository.

## Never without boomer's yes

- **Give a version a MAJOR number.** Those are for changes that break something, and boomer wants few of them.
- **Rename or remove a command, a macro or a field of one.** People have them in quick replies, cards and prompts. From Sanctum 1.0.0 on (20 January 2027) an old name stays as an alias.
- **Ask for another permission.** An update that does turns the plugin off until it's approved again. What the plugin works without goes into `optionalPermissions`, which doesn't.

## Rules

- Everything goes through the `sanctum` object. The plugin never connects to anything itself, and never sees the address of the Navidrome server or its login.
- Tags of the music are somebody else's text. They never become HTML, and `{` and `}` in them print as plain braces.
- Never import anything from Sanctum but `/ext-ui.js` and `/ext-ui.css`. The other `/ext-` files are only for the plugins that come with Sanctum.
- When a change needs a newer Sanctum, raise `needs` in `manifest.json`, and push it after that version of Sanctum is out.
- It looks and works like Sanctum's own pages on phones, tablets and desktops: plain words, short sentences, one filled button per page.
- Sanctum shows the first line of each commit to the person who updates. Write it for them.

## Before you push

1. Run `node --test`.
2. Open the page and the panel in a chat, on a desktop and a phone screen.
3. Add a line under **Unreleased** in [CHANGELOG.md](CHANGELOG.md), in the words of someone who uses the plugin. Fetch first, so you don't write over someone else's lines. A line about something that stops working starts with **Breaking:** and says what to do. Leave the version number to boomer.
