// Navidrome: music from your Navidrome server. Sanctum's server talks to Navidrome and
// Sanctum's page plays the audio; this frame only browses (sanctum.music.*) and gives the
// player commands. It never sees the server's address, the login or the audio.
import { $ } from '/ext-ui.js';
import { startBar } from './bar.js';
import { serveCommands } from './commands.js';
import { isQueueOpen, startLibrary } from './library.js';
import { control, fail, followPlayer } from './music.js';
import { renderPlayer, startPlayer } from './player.js';
import { queueChanged, refreshQueue } from './queue.js';
import { markPlaying } from './view.js';

const S = window.sanctum;

/** The plugin's page, and the side panel of a chat. */
function startPage() {
	$('app').hidden = false;
	startPlayer();
	followPlayer(() => {
		renderPlayer();
		if (isQueueOpen() && queueChanged()) void refreshQueue();
		else markPlaying();
	}).catch(fail);
	void startLibrary();
	// Space plays and pauses, when it isn't typing or pressing something.
	addEventListener('keydown', (e) => {
		if (e.key !== ' ' || e.ctrlKey || e.metaKey || e.altKey) return;
		if (e.target.closest?.('input, select, textarea, button')) return;
		e.preventDefault();
		control('toggle');
	});
}

if (S.view === 'page' || S.slot === 'chat.panel') startPage();
else startBar();
// The slash commands, answered by this plugin's frame in the open chat.
if (S.slot === 'chat.toolbar' || S.slot === 'chat.panel') serveCommands();
