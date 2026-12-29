# Watch Team

A Jellyfin plugin for watching together in private teams, with chat. One person runs the team and picks
what to watch. Everyone else gets a popup, taps **Join**, and sees exactly what the owner sees.

## How it works

1. Click the people icon in the header and create a team.
2. Invite anyone from your server. Only the people you invite can see the team.
3. Press play on anything. Your team gets a popup on their home screen.

Every user can run a team of their own and be in other people's teams. The owner may play in any Jellyfin
app. In players without Watch Team's buttons, such as TV apps or a phone app's native player, the popup
comes after about 10 to 20 seconds.

| | Team owner | Members |
|---|---|---|
| Choose what to watch, seek, audio | yes | follow the owner |
| Subtitles | yes | the owner's, or their own choice, in the look set under Settings > Subtitles on their device |
| Pause and resume for everyone | yes | yes |
| Invite and remove people | yes | no |
| Text chat, voice chat, voice volume, fullscreen, leave | yes | yes |

Everyone sees who is watching right now, with a short message when someone joins or leaves.

## Voice chat

Any team member can press **Join voice**, also when nobody is watching, and mute at any time. Up to 8
people can talk at once. Sound goes directly between browsers and never through your server.

- Browsers only allow the microphone when Jellyfin is opened with **https**.
- **Voice volume**, in the panel and in the player, sets how loud the others are compared with the movie, up to 200%.
  The device's volume buttons change both.
- Headphones avoid the others hearing your movie. On phones the **Echo filter** switch helps without them,
  but the phone then uses its call sound for everything, so it is off at first.
- **iPhones in a browser or the Jellyfin app** play everything as a call while the microphone is on; no page
  can change that. So you join listening, with the movie's full sound, and press **Talk** to speak. The
  PR1ME app does not have this limit.
- A lost connection comes back by itself.
- Microphone blocked, or no question on Android? Watch Team shows what to do. Chat bubbles that float over
  the page, such as Messenger's, stop Android browsers from asking.
- Members in a voice chat can technically see each other's IP address.
- Browsers use a public STUN server (Cloudflare by default) to find each other, which sees their IP
  address but no sound. On some networks, often mobile data, a direct connection is impossible. Those
  members need a TURN relay, which you can add in the settings.

## Settings (Dashboard > Plugins > Watch Team)

- See how many teams exist, who owns them and who is in them, and delete any team
- Hide Watch Team completely from selected users
- Highest quality of the shared stream, or no limit
- Allow or block Watch Team in PR1ME, and the largest file PR1ME teams may watch
- Turn voice chat on or off, and set the STUN and TURN servers

## One transcode for everyone

The server hands members the same video pieces it already made for the owner, so ten viewers cost the same
CPU or GPU work as one. Your upload still grows with every
viewer: five members at 8 Mbps need about 40 Mbps.

To make one stream work in every browser, the owner's video is sent as H.264 and AAC stereo, up to 1080p
and 10 Mbps (you can change the limit), while sharing. A file that already fits is copied, not re-encoded. This applies whenever the
owner has members and **Share what I watch** is on, even if nobody has joined yet. Switch it off to watch
alone with normal playback.

AV1 and HEVC (SDR) files are the exception, because as H.264 they grow to several times their size. A member
whose device has a video chip for the original picture gets it copied, not re-encoded: less to download, full quality, and
only the sound costs a little CPU. If the file is AV1, the device only plays HEVC and your server allows HEVC
encoding, that member gets an HEVC stream of their own.

## Privacy

- A team is invisible to everyone who is not in it or invited to it. Administrators can see its name, owner
  and members on the settings page, but not its chat.
- Members cannot open, or see the title of, anything their own account has no access to.
- Any signed-in user can see the names of the other users when inviting, except users you hide.
- Chat is kept in memory only. It is cleared 10 minutes after the owner stops, and when the server restarts.

## Requirements

- Jellyfin **12.x**
- The **File Transformation** plugin (the same one the other PR1ME plugins use)

It works where the Jellyfin web client plays the video itself, such as a browser, and in the
[PR1ME](https://github.com/pr1megitty/prism) app. Other native apps (Android TV, Swiftfin, Roku) do not show it.

## In the PR1ME app

PR1ME plays original files and never transcodes, so each viewer there downloads the file itself:

- PR1ME members can join an owner who watches in a browser, and an owner who watches in PR1ME.
- When the owner watches in PR1ME, browser members get the popup too. The first one to join has the server
  make a copy browsers can play, and all other browsers share it. If that person leaves, another browser
  takes over.
- Every PR1ME viewer needs the full bitrate of the file from your upload. You can set the largest allowed
  file, or switch PR1ME off, in the settings.
- Voice chat works there, also together with members in a browser. It does not need https.

## Install

1. In Jellyfin open **Dashboard > Plugins > Repositories**, click **+** and add:

   `https://raw.githubusercontent.com/pr1megitty/jellyfin-watch-team/main/manifest.json`

2. Open the **Catalogue**, install **Watch Team**, then restart Jellyfin.
3. Hard-refresh the web client (Ctrl+F5). The people icon appears in the header.

## Releasing

Run the **Build & Release** workflow in the Actions tab with a new version number. It runs the tests,
builds the plugin, creates the release and updates `manifest.json`.

## Credits

Video playback for members uses [hls.js](https://github.com/video-dev/hls.js) (Apache-2.0, see
`src/web/hls.js-LICENSE`).
