// Navidrome: music from your Navidrome server. Sanctum's server talks to Navidrome and
// Sanctum's page plays the audio; this frame only browses (sanctum.music.*) and gives the
// player commands. It never sees the server's address, the login or the audio.
import { $ } from '/ext-ui.js';
import { startBar } from './bar.js';
import { serveCommands } from './commands.js';
import { openFull, renderFull, startFull } from './full.js';
import { isQueueOpen, openQueue, startLibrary } from './library.js';
import { leanOver } from './lean.js';
import { control, fail, followPlayer } from './music.js';
import { renderPlayer, startPlayer } from './player.js';
import { queueChanged, refreshQueue } from './queue.js';
import { inBar, markPlaying } from './view.js';

const S = window.sanctum;

/** Space plays and pauses, when it isn't typing or pressing something. */
const spacePlays = () =>
	addEventListener('keydown', (e) => {
		if (e.key !== ' ' || e.ctrlKey || e.metaKey || e.altKey) return;
		if (e.target.closest?.('input, select, textarea, button')) return;
		e.preventDefault();
		control('toggle');
	});
/** The full player needs the whole window, so it opens on the plugin's page. */
const openOnPage = () => S.ui.openSettings('player').catch(fail);

/** The plugin's page, and the side panel of a chat. */
function startPage() {
	$('app').hidden = false;
	if (inBar) {
		// Before the library says what it wants in the bar: the player may be what you came for, or
		// what you left open.
		startFull(openQueue);
		if (S.focus === 'player') openFull();
		// The bar under the page asks for it.
		S.on('focus', ({ focus }) => focus === 'player' && openFull());
	}
	startPlayer(openOnPage);
	leanOver($('view'), '.grid .tile', '.cover');
	followPlayer(() => {
		renderPlayer();
		if (inBar) renderFull();
		if (isQueueOpen() && queueChanged()) void refreshQueue();
		else markPlaying();
	}).catch(fail);
	void startLibrary();
	spacePlays();
}

/** What's playing, at the bottom of every page of Sanctum, except in chats. */
function startDock() {
	document.body.classList.add('docked');
	$('app').hidden = false;
	startPlayer(openOnPage);
	followPlayer(renderPlayer).catch(() => {}); // not set up: nothing to show
	spacePlays();
}

if (S.view === 'page' || S.slot === 'chat.panel') startPage();
else if (S.slot === 'app.dock') startDock();
else startBar();
// The slash commands, answered by this plugin's frame in the open chat.
if (S.slot === 'chat.toolbar' || S.slot === 'chat.panel') serveCommands();
