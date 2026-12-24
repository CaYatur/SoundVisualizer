# Ableton Link: protocol notes

These notes describe what the app sends and expects on the network, and where each statement comes from.
Code: `src/shared/link-protocol.js` (packets), `src/shared/link-session.js` (session logic) and
`src/main/link-tempo.js` (sockets).

**Origin.** Independent implementation, written from network captures and publicly available
descriptions of the concept (shared tempo, beat, phase and quantum). The source code of the official
library, and of any project that wraps or translates it, was not opened in this work.

**How the captures were made.** December 2026, on one Windows 11 computer with four network interfaces and
loopback. The peers were instances of SuperCollider, plus our own probe script for the cases a normal
program cannot produce. `c3 / 613` means capture `c3`, frame 613. The captures contain local
addresses and are not in the repository.

**What this does not prove.** Every other peer we tested was the same program and probably uses the
official library, like most Link software. So this is a check against one implementation. No other
computer, no phone, no Wi-Fi and no music hardware was involved.

"Unknown" below means that the captures do not show it.

## Presence messages

UDP to `224.76.78.75:20808`, IP TTL 1. Integers are big endian.

| Bytes | Meaning | Seen in |
|---|---|---|
| 8 | `_asdp_v` and the byte 1 | every presence frame |
| 1 | type: 1 alive, 2 reply, 3 bye | c3 / 382, 383 |
| 1 | seconds the message stays valid: 5, and 0 in a bye | c3 / 382 |
| 2 | always 0 so far; other values unknown | all |
| 8 | node id | c3 / 382 |
| rest | records: 4-byte key, 4-byte length, value. A bye has none | c3 / 382 |

| Record | Value | Seen in |
|---|---|---|
| `tmln` | three signed 64-bit numbers: microseconds per beat, start beat × 1,000,000, start time in µs on the session clock | c3 / 382: `666667, 1573, 0` |
| `sess` | session id, 8 bytes. Equal to the node id of the peer that founded it | c3 / 382, 613 |
| `stst` | 17 bytes, all zero in every capture. Meaning unknown | c3 / 382 |
| `mep4` | IPv4 address and port that answer clock questions | c3 / 382 |

- A peer announces itself on every interface, with that interface's address in `mep4`, about every
  250 ms: c3 / 385, 386, 387.
- A reply is sent straight to the port the announcement came from: c3 / 383. A peer replies about once
  per round and not once per interface: s1 / 638, 666, 688, 709.
- Unknown records are skipped. A record that runs past the end of the packet makes the packet invalid.
  This is our own rule.

## Clock

Each session has its own clock. A peer measures the difference by asking another peer:

| Message | Content | Seen in |
|---|---|---|
| question | `_link_v`, 1, type 1, `__ht` = time of the asking computer | c3 / 384 |
| later questions | also `_pgt` = session time from the previous answer | c3 / 384–611 |
| answer | type 2, `sess`, `__gt` = session time, then the records of the question unchanged | c3 / 384–611 |

- `offset = session time − (time sent + time received) / 2`. About 52 questions in 13 ms were seen for one
  measurement. Our app asks up to 40 times and uses the quarter with the shortest round trip.
- An answer is given to a node that has never announced itself, and the peer count of the answering
  program stays 0 (c5). "Listen only" depends on this.

## Beat and bar

```
session time = local time + offset
beat         = start beat / 1,000,000 + (session time − start time) / microseconds per beat
place in bar = beat modulo the bar length chosen by each peer
```

Compared with the beat position the other program logs: 183 samples at six tempos and two bar lengths,
0.7 to 16.8 ms apart. That program updates its logged clock in steps of about that size.

## Which tempo is valid

A changed tempo is announced as a new `tmln` in the same session. It is accepted only if its start
beat is larger than the one in use:

- c9 / 248: start beat 11,323,038, accepted; the other peer repeats it in c9 / 250.
- c9 / 334, 419, 506: smaller start beats with later start times, all ignored.

## Two sessions meet

Both sides measure the other session's clock and reach the same decision:

- More than 500 ms apart in age: the older session stays. 510 ms: c7, and c8 / 1268 with ids the other
  way round.
- Closer than that: the smaller session id stays. 490 ms: c7, c8 / 974. A natural case, 33 ms apart:
  c4 / 1602.

The exact limit between 490 and 510 ms, and what happens exactly on it, is unknown.

## Joining and leaving

- A newcomer announces its own session, measures, and then announces the other one with that
  session's `tmln`: c3 / 382, then 613.
- A peer that disappears without a bye is dropped after about 5.9 s: c9 / 773.
- A session goes on without its founder while two or more peers remain: c10 / 1455 to 1750.
- The last peer left founds a new session with a new id and the same tempo: c10 / 1755, c3 / 1759.

## Where the app differs on purpose

- **It does not found a session when alone**, unless "Hold an Empty Session at the Music's Tempo" is on.
  Before founding it listens for 1.5 s.
- **Listen only** sends nothing but clock questions: s1 / 105 to 634.
- **It changes the tempo only on request**, between 20 and 999 BPM. A tempo found from audio is never
  written to a session with other peers.
- **No start/stop sync.** The available program could not trigger it, so the meaning of `stst` is unknown.
  The app sends the 17 zero bytes that were seen.
- **IPv4 only.** Other address records are unknown.
- **When the last peer leaves**, the app lets the beat run on for a few seconds and then returns to the
  audio.

## Checks

`tests/link-protocol.test.js` runs the packets and the session logic on a simulated network with different
clocks and uneven delays. Against a real peer (s1, s2, and the app itself): listening, joining, changing
the tempo, holding an empty session, a session of three, and a peer leaving. Beat positions agreed
within 17 ms in all of them, which is again the step of the other program's log.
