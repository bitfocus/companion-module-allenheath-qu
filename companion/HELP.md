# Allen & Heath QU module

Controls the Allen & Heath Qu-16, Qu-24, Qu-32, Qu-Pac and Qu-SB over the network. The module talks MIDI over TCP (port 51325), using the messages in the Allen & Heath "Qu Mixer MIDI Protocol" for firmware V1.9 and later.

The newer **Qu-5, Qu-6 and Qu-7** use a different MIDI protocol. This module does **not** support them.

## Configuration

- **Target IP or hostname**: address of the Qu. It must be reachable from the Companion computer.
- **Console Type**: your Qu model. It sets which channels, groups and matrices are offered (Qu-16 has no groups or matrix).

### Only one connection at a time

The Qu accepts **only one MIDI-over-TCP connection at a time** on its network port (see the Qu MIDI protocol, "Device Connection"). This is a limit of the console, and the module cannot work around it. Use one Companion connection per console. Don't run other MIDI-over-TCP clients (A&H MIDI Control / DAW Control, a BomeBox, a second Companion) against the same Qu at the same time.

If the link drops, the module reconnects on its own. After each reconnect it requests the console state and channel names again.

## Actions

- **Mute**: Input, Stereo, LR, Mix, Group\*, Matrix\*, FX Send, FX Return, DCA, Mute Group (toggle / on / off)
- **Fader level**: Input, Stereo, LR, Mix, Group\*, Matrix\*, FX Send, FX Return, DCA. Choose a dB value or _Step fader +1 dB_ / _Step fader -1 dB_.
- **Pan**: Input / Stereo / FX Return to stereo Mix, LR, Group\* (Mix mode)
- **Send level**: Input / Stereo / FX Return to Mix and Group\* (Mix mode), FX Return to FX Send. Absolute values or +/-1 dB steps.
- **Assign**: to LR, Mix, FX Send, Group\*, Mute Group, DCA
- **PAFL select**: Input, Stereo, LR, Mix, Group\*, Matrix\*, FX Send, FX Return, DCA
- **Scene recall**: pick a scene from the list
- **Scene recall by number**: the scene number (1-100) can be an expression or a variable, e.g. `$(internal:custom_scene)`
- **Scene step**: +/- up to 10 scenes from the current scene
- **Channel name (refresh name variable)**: asks the console for an input channel name again
- **Preamp Input 48V** (local preamps)
- **Preamp Input Gain (local)**: -5 to +60 dB. Rear panel local preamps only (not dSNAKE / AR inputs).
- **MMC Transport Control (QuDrive / DAW)**: Stop, Play, Fast Forward, Rewind, Record Strobe, Pause. This sends the MIDI Machine Control messages listed in the Qu protocol.
- **Shutdown**: remote shutdown. The Qu then needs a hard power reset to switch on again.

\* not on Qu-16

### Not available

- **Pressing SoftKeys**: the Qu MIDI protocol has no message to press a SoftKey remotely. The only SoftKey-related messages are ones the Qu _sends_ (DAW Bank Up/Down, MMC), so this module cannot trigger SoftKeys. To reach a SoftKey's function, use the matching action directly (e.g. MMC transport, scene recall, mute).
- **dSNAKE preamp gain**: not added, because the message needs the dSNAKE socket index.

## Feedbacks

- **Mute**: Input, Stereo, LR, Mix, Group\*, Matrix\*, FX Send, FX Return, DCA, Mute Group
- **PAFL**: Input, Stereo, LR, Mix, Group\*, Matrix\*, FX Send, FX Return, DCA

These are boolean feedbacks. They follow changes made on the console as well as changes made from Companion.

## Presets

Mute and PAFL buttons (with channel names and feedback), previous/next scene, and transport (Play, Stop, Pause, Rewind, Fast Forward).

## Variables

Type `$(` in a button text to see the variables. Use `\n` for a new line. Example:

    $(QU:ch_name_32)\n$(QU:level_input_32) dB

shows:

    CH 1
    -8 dB

If channel 1 is named on the console (e.g. Singer), the name is shown instead.

Levels are dB strings as shown on the console (e.g. `+5`, `0`, `-10`, `-inf`). A level is known once the console has reported it (on connect or when it changes) or it has been set from Companion.

### Channel names and fader levels

`ch_name_CH` is the channel name. The fader level variable depends on the channel type:

| Channel           | CH         | Fader level variable                       |
| ----------------- | ---------- | ------------------------------------------ |
| Input 1-32        | 32 -> 63   | `level_input_CH`                           |
| Stereo 1-3        | 64 -> 66   | `level_stereo_CH`                          |
| Mix 1-4, 5/6-9/10 | 96 -> 102  | `level_mix_CH`                             |
| LR                | 103        | `level_lr_103`                             |
| Group 1/2-7/8     | 104 -> 107 | `level_group_CH` (also `level_mix_CH`)     |
| Matrix 1/2-3/4    | 108 -> 109 | `level_matrix_CH` (also `level_mix_CH`)    |
| FX Send 1-4       | 0 -> 3     | `level_fx_send_CH` (also `level_mix_CH`)   |
| FX Return 1-4     | 8 -> 11    | `level_fx_return_CH` (also `level_mix_CH`) |
| DCA 1-4           | 16 -> 19   | `level_dca_CH` (also `level_mix_CH`)       |
| Mute Group 1-4    | 80 -> 83   | name only                                  |

The `level_mix_CH` ids for groups, matrices, FX and DCAs come from v1.x and are kept so existing buttons keep working.

`currentScene` is the current scene number (1-100). It starts at 1 and follows scene recalls from Companion and from the console.

### Send level

`$(QU:sendlev_TYPE_CH_TO)`

TYPE (e.g. `input_mix` = from Input to Mix):

- `input_mix` / `input_group` / `input_fxs`
- `stereo_mix` / `stereo_group` / `stereo_fxs`
- `fx_return_mix` / `fx_return_group` / `fx_return_fxs`

CH (e.g. 32 = CH 1, 65 = ST 2, 9 = FX Return 2):

- input: 32 -> 63
- stereo: 64 -> 66
- fx_return: 8 -> 11

TO (e.g. 0 = Mix 1, 5 = Mix 7/8, 17 = FX Send 2):

- mix: 0 -> 6 (0-3 = Mix 1-4, 4-6 = Mix 5/6, 7/8, 9/10)
- group: 8 -> 11 (only in Mix mode, not on Qu-16)
- fxs: 16 -> 19

Example: the level of "Stereo 3 into Group 3/4" is `$(QU:sendlev_stereo_group_66_9)`.

## Version history

### 2.0.0

- Ported to the current Companion module API (requires Companion 5.1 or later). This removes the "outdated" warning and fixes the connection and feedback problems with Companion 3 and later.
- Existing buttons keep working: action, option, feedback and variable ids are unchanged. Old mute/PAFL feedbacks are converted to boolean feedbacks, keeping their colours.
- Fixed: mute and PAFL feedbacks now follow the console again.
- Fixed: _Step fader +1/-1 dB_ jumped to -inf for LR, mixes, groups, matrices, FX, DCAs and sends. Steps now start from the last known level, and do nothing while the level is still unknown.
- Fixed: Assign Input/Stereo/FX Return to Mix, FX Send and Group did nothing.
- Fixed: Level FX Return to FX Send was sent to the wrong bus.
- Fixed: group/matrix labels showed "NaN/NaN"; mix/DCA/mute group lists started at 0.
- Fixed: scene step could go past scene 100.
- Fixed: "write EPIPE" errors and lost connections. The module no longer writes while disconnected, and it reconnects cleanly.
- Fixed: the "Channel name" action did nothing. It now refreshes the channel name.
- Fixed: the "Stereo Mix" mute/PAFL presets controlled Mix 1-3.
- New: Scene recall by number (works with variables/expressions)
- New: local preamp gain
- New: presets for scene step and transport
- New: level variables for LR, groups, matrices, FX and DCAs, and send level variables

### 1.0.7

- Added Qu-Pac and Qu-SB, and the shutdown action

### 1.0.6 / 1.0.5

- Bug fixes

### 1.0.4

- Added scene step and the currentScene variable

### 1.0.3

- Fixed feedbacks, added PAFL feedbacks and presets

### 1.0.1

- Fixed levels, added variables and presets
