# Terraforming Mars – UI Redesign

A fork of [terraforming-mars/terraforming-mars](https://github.com/terraforming-mars/terraforming-mars) with a redesigned interface, a lobby, a phone layout and AI opponents. Rules and cards are the same as in the original.

**[Showcase Gallery](https://tm.baiz.org/showcase-gallery/)** · screenshots of about 110 views on desktop, tablet and phone, to see the fork before you install it.<br>
**[Wiki](https://github.com/wrybit/terraforming-mars/wiki)** · playing, hosting and the admin pages.<br>
**[Changelog](https://tm.baiz.org/showcase-gallery/feature-log)** · what changed, day by day.

Changes from the original are merged regularly. Afterwards the affected screenshots in the Showcase Gallery are updated automatically.

## Install

```bash
curl https://terraforming-mars.baiz.org/install | sh        # Linux / macOS
```

```powershell
irm https://terraforming-mars.baiz.org/install | iex        # Windows
```

The installer asks a few questions, sets up the game server and the AI and starts it. Run it again in the same folder to update. Step by step, Docker and settings: see the wiki.

| [Installation](https://github.com/wrybit/terraforming-mars/wiki/Installation) | [Updating](https://github.com/wrybit/terraforming-mars/wiki/Updating) | [Docker](https://github.com/wrybit/terraforming-mars/wiki/Docker) | [Configuration](https://github.com/wrybit/terraforming-mars/wiki/Configuration) | [Databases](https://github.com/wrybit/terraforming-mars/wiki/Databases) | [Admin](https://github.com/wrybit/terraforming-mars/wiki/Admin) |
|---|---|---|---|---|---|

## What changes

- **Lobby:** open games, quick start, waiting room with chat. No account, the profile lives in your browser. [More](https://github.com/wrybit/terraforming-mars/wiki/Lobby)
- **AI opponents** in three strengths, mixed with human players. [More](https://github.com/wrybit/terraforming-mars/wiki/AI-opponents)
- **Phone layout** on touch devices and narrow windows: one task at a time, bottom navigation, turn drawer. [More](https://github.com/wrybit/terraforming-mars/wiki/Mobile-view)
- **Two columns** from 1400 px: actions left; Mars, milestones, awards and log right.
- **Expansion boards** (Colonies, Turmoil, Moon, Pathfinders, …) as tabs above Mars.
- **Create game** with compact cards, shareable settings link and AI seats. [More](https://github.com/wrybit/terraforming-mars/wiki/Game-options)
- **Cards:** filter and sorting in one row, hand sortable by drag and drop, payment with a clear balance.
- **Statistics** across all games on the server, and an **admin area** for games, players, AI and settings.

## Screenshots

English UI. Desktop at 1920 px width, phone at 390 px. More in the [Showcase Gallery](https://tm.baiz.org/showcase-gallery/).

<table>
<tr><th>View</th><th>Desktop</th><th>Phone</th></tr>
<tr>
<td><b>Start page</b><br>Main menu with planet buttons and a short intro animation.</td>
<td><img src="docs/screenshots/start-desktop.webp" width="560" alt="Start page on desktop"></td>
<td><img src="docs/screenshots/start-phone.webp" width="180" alt="Start page on a phone"></td>
</tr>
<tr>
<td><b>Lobby</b><br>Open and running games, chat, and your profile.</td>
<td><img src="docs/screenshots/lobby-desktop.webp" width="560" alt="Lobby on desktop"></td>
<td><img src="docs/screenshots/lobby-phone.webp" width="180" alt="Lobby on a phone"></td>
</tr>
<tr>
<td><b>Create game</b><br>Settings as compact cards, players and AI seats on the right.</td>
<td><img src="docs/screenshots/create-desktop.webp" width="560" alt="Create game on desktop"></td>
<td><img src="docs/screenshots/create-phone.webp" width="180" alt="Create game on a phone"></td>
</tr>
<tr>
<td><b>Initial selection</b><br>Corporation, preludes and card purchase side by side, with a balance and the start button.</td>
<td><img src="docs/screenshots/setup-selected-desktop.webp" width="560" alt="Initial selection on desktop"></td>
<td><img src="docs/screenshots/setup-selected-phone.webp" width="180" alt="Initial selection on a phone"></td>
</tr>
<tr>
<td><b>Mars</b><br>Desktop: two columns with Mars on the right. Phone: temperature, oxygen and oceans as bars below Mars.</td>
<td><img src="docs/screenshots/mars-desktop.webp" width="560" alt="Mars on desktop"></td>
<td><img src="docs/screenshots/mars-phone.webp" width="180" alt="Mars on a phone"></td>
</tr>
<tr>
<td><b>All cards</b><br>Hand, actions and played cards in one tab, with one row for filter and sorting.</td>
<td><img src="docs/screenshots/hand-filter-desktop.webp" width="560" alt="All cards on desktop"></td>
<td><img src="docs/screenshots/hand-filter-phone.webp" width="180" alt="All cards on a phone"></td>
</tr>
<tr>
<td><b>Colonies</b><br>Expansion boards as tabs above Mars, here the colonies with their trade fleets.</td>
<td><img src="docs/screenshots/ext-colonies-desktop.webp" width="560" alt="Colonies on desktop"></td>
<td><img src="docs/screenshots/ext-colonies-phone.webp" width="180" alt="Colonies on a phone"></td>
</tr>
<tr>
<td><b>Turmoil</b><br>Parties as a hemicycle with leaders, chairman and the upcoming global events.</td>
<td><img src="docs/screenshots/ext-turmoil-desktop.webp" width="560" alt="Turmoil on desktop"></td>
<td><img src="docs/screenshots/ext-turmoil-phone.webp" width="180" alt="Turmoil on a phone"></td>
</tr>
<tr>
<td><b>Results</b><br>Victory points, final board and point history.</td>
<td><img src="docs/screenshots/results-multi-desktop.webp" width="560" alt="Results on desktop"></td>
<td><img src="docs/screenshots/results-multi-phone.webp" width="180" alt="Results on a phone"></td>
</tr>
<tr>
<td><b>Solo win</b><br>Solo games get their own end screens for victory and defeat.</td>
<td><img src="docs/screenshots/results-win-desktop.webp" width="560" alt="Solo win on desktop"></td>
<td><img src="docs/screenshots/results-win-phone.webp" width="180" alt="Solo win on a phone"></td>
</tr>
<tr>
<td><b>Statistics</b><br>Wins, corporations and boards across all games played on the server.</td>
<td><img src="docs/screenshots/stats-desktop.webp" width="560" alt="Statistics on desktop"></td>
<td><img src="docs/screenshots/stats-phone.webp" width="180" alt="Statistics on a phone"></td>
</tr>
</table>

## Development

After one `npm run build`, `npm run dev` rebuilds on every change. Checks: `npm run lint` and `npm run test`. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Original and legal

- Rules, cards and community: see the original [terraforming-mars/terraforming-mars](https://github.com/terraforming-mars/terraforming-mars).
- Not affiliated with FryxGames, Asmodee Digital or Steam. The board game is great, please buy it.

## License

GPLv3, like the original (see [LICENSE](LICENSE)).

Fonts and icons from the original:

- Russian Prototype font: https://fonts-online.ru/fonts/prototype-rus-daymarius (copyright 2001, free for personal use)
- Polish Prototype font: https://www.gry-planszowe.pl/viewtopic.php?p=1489006#p1489006 (copyright 2001, free for personal use)
- Board Game Icons: http://www.kenney.nl/ (Creative Commons Zero, CC0)
