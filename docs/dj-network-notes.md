# DJ network: protocol notes

What the app reads from networked DJ players and mixers, and where each statement comes from.
Code: `src/shared/dj-network.js` (packet and player choice), `src/main/dj-tempo.js` (socket).

**Origin.** Independent implementation, written from one public community document, the
[packet analysis](https://djl-analysis.deepsymmetry.org/djl-analysis/beats.html) by Deep Symmetry (pages "Packet
Types", "Mixer and CDJ Startup" and "BPM, Beats, and Position", read in December 2026). The source code of
that project, and of any other program or library for this protocol, was not opened in this work.

**Not tried with real equipment.** We have no player or mixer and no capture of our own. The tests replay
packets that we built from the table below, so they show that the code follows this description, not that
the description fits every device.

## What the app does

- It listens on UDP port 50001 and reads beat packets. Everything else is ignored.
- It never sends a packet and does not announce itself, so the devices do not see it.
- The socket is open only while *DJ Network* is the tempo source. The port is opened as shared. If another
  program holds it alone, the panel says so and the app retries every 5 seconds.
- Any computer on the local network can send such packets. They can change the tempo shown, nothing else.

## Beat packet

96 bytes, broadcast on every beat. Integers are big endian.

| Offset | Bytes | Meaning | Use |
|---|---|---|---|
| `00` | 10 | `51 73 70 74 31 57 6d 4a 4f 4c` | must match |
| `0a` | 1 | kind, `28` = beat | must match |
| `0b` | 20 | device name, padded with zeros | shown in the panel |
| `1f` | 1 | `01` | not checked |
| `20` | 1 | subtype, `00` | must match |
| `21` | 1 | device number: the player number, or `21` for the mixer | player choice |
| `22` | 2 | length of the rest, `003c` | must match |
| `24` | 24 | times to the next beats and bars, at normal speed | not used |
| `54` | 4 | speed; `00100000` is normal | tempo |
| `5a` | 2 | track tempo × 100; `ffff` is treated as no tempo | tempo |
| `5c` | 1 | beat in the bar, 1 to 4 | place in the bar |
| `5f` | 1 | device number again | not used |

Tempo = track tempo × speed ÷ `00100000`.

According to the document, players send it only while playing a track that has a beat grid, and the
mixer sends it all the time with the tempo of the leading player, already adjusted, and normal speed.

## Which player

The packet does not say which player leads. That is in the status messages, which are sent to devices that
announce themselves, and announcing would mean sending. In *Automatic* the app therefore does this:

1. A player counts as stopped when about 2.5 beats pass without a packet.
2. If a mixer is heard, players with its tempo and its beat are preferred.
3. If several remain, the current one is kept, otherwise the one that has played longest. The panel then says that
   the choice is not certain, and goes on saying so until it has been clear for 5 seconds.
4. If only the mixer is left, its tempo is used. Its bar count is not trusted; the count continues from the last player,
   and the "1" button corrects it.

Picking a player by hand switches this off. These rules are our own and were not checked in a real set.

## Timing

A beat is dated by the arrival of its packet. Up to 12% of a beat of variation is smoothed; a larger jump is
followed at once. The delay between the player, the network and the loudspeakers is unknown; *Delay Compensation*
corrects it by hand.

## Unknown

- The start of a bar in tracks that are not in 4/4: the packet counts 1 to 4.
- Position packets (kind `0b`) from newer players are ignored, so scratching and reverse play are not followed.
- Whether all-in-one devices broadcast on every network port.
