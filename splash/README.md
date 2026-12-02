# Portality splash

A 4.6-second animated sting to play before a Portality game starts. Light streaks fly in from the octagon's eight
directions and meet at its centre. Two lasers draw the frame edge by edge, throwing sparks, while the door comes
forward as lit glass and the whole mark, a deep solid lit from above, swings round to face you. Then the hit: it
lands square with a flare, an anamorphic streak and a shockwave, and a voice says "Portality". The mark settles
into the flat logo as the wordmark rises and lights from left to right, the logo holds, and everything fades to
black.

The first and last frames are black, so the splash can cut from and to black with no fade of your own. It needs
no setup: the picture and the sound are mixed and mastered.

The Portality name, mark, wordmark and this splash are Portality AB's brand assets. They are not open-licensed:
play them unchanged, in full or skipped, to show a game is made by Portality. The still logo files are in
`../brand/` (its own README).

## Files

| File | What | For |
|---|---|---|
| `portality_splash_1080p60.ogv` | 1920x1080, 60 fps, 4.60 s (276 frames). Theora (quality 0.8, about 6.4 Mbit/s) and Vorbis (quality 0.9, 48 kHz stereo). 3.7 MB | Godot (its video player reads only Theora) |
| `portality_splash_1080p60.mp4` | 1920x1080, 60 fps, 4.60 s. H.264 Main profile, level 4.2, 16 Mbit/s; AAC-LC 192 kbit/s, 48 kHz stereo. 9.2 MB | Unity, Unreal, the web, Electron, video editors |
| `portality_splash_2160p60.mp4` | 3840x2160, 60 fps, 4.60 s. H.264 Main profile, level 5.2, about 49 Mbit/s; AAC-LC 192 kbit/s. 28.3 MB | 4K games, trailers, editing |
| `portality_splash.wav` | The sound alone: 48 kHz, 24-bit, stereo, 4.60 s. -16.1 LUFS integrated, -1.3 dBTP | Engines that play the picture and the sound apart; trailer edits |
| `portality_splash_sheet.png` | Every sixth frame (0.1 s apart) on one sheet, with its time | Seeing the timing at a glance |
| `work/` | The last render's intermediate files (timeline, voice, stems, AVIs, logs) | Nothing: do not ship it |

The videos carry the same track as the WAV (as 16-bit), in step with the picture to within 1.4 ms.

## Timing

| Time (s) | What happens | Sound |
|---|---|---|
| 0.00-0.35 | Black opens to a dark navy void | A sub swell begins |
| 0.20-1.36 | Eight streaks fly in, one by one (all eight in by 0.62), and meet at the centre | Whooshes, panned with each streak |
| 1.36 | The streaks meet in a flash; a spark darts to the top | A deep whoomp and a click |
| 1.30-2.10 | The mark swings round from 60 degrees to face the camera, its sides catching the light | |
| 1.46-2.06 | Two lasers draw the frame both ways from the top; the door comes forward as glass | Laser hum, a ping at each corner (panned with the turning mark), a rising swell |
| 2.10 | The hit: the mark lands square; flare, anamorphic streak, shockwave (gone by 2.32); the mark takes the logo's colours | The boom, a crack and a shimmer |
| 2.25-2.95 | The solid mark flattens into the flat logo | |
| 2.15 | | The voice: "Portality" (0.9 s), over a short hall |
| 2.18-2.92 | The wordmark rises and lights from left to right | A soft sweep |
| 3.00-4.00 | The logo holds, with one glint across it | A low pad and the hall's tail |
| 4.00-4.55 | Fade to black | The sound fades with the picture |
| 4.60 | The end (the last frame is black) | Silence |

## Colours

The hold shows the stacked lockup in the logo's exact colours:

| Name | Hex | Where |
|---|---|---|
| White | `#FFFFFF` | The frame and the wordmark at the hold |
| Cyan, door top | `#33D1FF` | The door's gradient at its apex |
| Cyan, door bottom | `#5DE5FD` | The door's gradient at its feet |
| Navy | `#01295D` | The void's centre behind the logo |
| Night | `#000814` | The void's edges |
| Black | `#000000` | The first and last frames |

The light effects run from cyan-white (`#BFF2FF`) to deep blue (`#1F66FF`).

On a screen wider or taller than 16:9, fill the bars with `#000E24`, the colour of the picture's left and right edges
at the hold (they are `#000B1E` as it opens and black at both ends), and fade the bars with the picture: in from black
over 0-0.35 s and out to black over 4.00-4.55 s. Then the picture's edges barely show. Black bars also work; the seam
is then faint, a near-black navy beside black.

## Size, framing and sound level

- **Play it full screen**, scaled to fit, never cropped or stretched. At the hold the lockup fills the middle half of
  the picture's height; that frame is its clear space. Keep any overlay (a "skip" hint, a rating badge) small and in
  a corner, away from the middle 60 % of the picture.
- **Smallest size**: 640x360 (the wordmark's capitals are then 40 px high). Use the 1080p files up to 2560x1440 and the
  2160p file above it.
- **Sound**: play it at 0 dB (unity gain) with the game's own music and sounds silent. It is mastered to -16 LUFS,
  about the loudness of a game's menu music; if the game plays quieter, turn the splash down by the same amount,
  never up.
- **Skipping**: let any key, click, touch or pad button skip it from 0.4 s on, and go straight on to the game.

## How to play it

### Godot 4 (`portality_splash_1080p60.ogv`)

Put the OGV in the project (for example `res://splash/`); Godot loads it as a `VideoStreamTheora`, no import options
needed. Show it full screen in a `VideoStreamPlayer` on a black background:

```gdscript
extends Control
## The Portality splash: plays once, skippable after 0.4 s, then `finished` (change scene there).
signal finished

var _player: VideoStreamPlayer = VideoStreamPlayer.new()
var _started_ms: int = 0
var _done: bool = false


func _ready() -> void:
	set_anchors_preset(Control.PRESET_FULL_RECT)
	var back: ColorRect = ColorRect.new()
	back.color = Color.BLACK
	back.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(back)
	var fit: AspectRatioContainer = AspectRatioContainer.new()
	fit.ratio = 16.0 / 9.0
	fit.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(fit)
	_player.stream = load("res://splash/portality_splash_1080p60.ogv") as VideoStream
	_player.expand = true
	fit.add_child(_player)
	_player.finished.connect(_end)
	_started_ms = Time.get_ticks_msec()
	_player.play()


func _input(event: InputEvent) -> void:
	var pressed: bool = (event is InputEventKey or event is InputEventMouseButton or event is InputEventJoypadButton
			or event is InputEventScreenTouch) and event.is_pressed()
	if pressed and Time.get_ticks_msec() - _started_ms >= 400:
		_end()


func _end() -> void:
	if _done:
		return
	_done = true
	_player.stop()
	finished.emit()
```

The sound plays on the player's `bus` (Master unless you set another). Godot 3 plays the same OGV in a
`VideoPlayer` node.

### Unity (`portality_splash_1080p60.mp4`)

1. Drop the MP4 into `Assets/`; it imports as a Video Clip (keep the default import settings, no transcoding).
2. Make a first scene with a Camera (Clear Flags: Solid Color, black) and a GameObject with a **Video Player**:
   Source *Video Clip*, the clip; Render Mode *Camera Far Plane* on that camera; Aspect Ratio *Fit Inside*; Play On
   Awake off; Wait For First Frame on; Loop off; Audio Output Mode *Direct* (or *Audio Source* to route it through a
   mixer group).
3. Add this script to the same GameObject and set the next scene's name:

```csharp
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.Video;

public class PortalitySplash : MonoBehaviour
{
    [SerializeField] VideoPlayer player;
    [SerializeField] string nextScene = "Title";
    const float SkippableAfter = 0.4f;
    bool done;

    void Start()
    {
        player.loopPointReached += _ => Done();
        player.Play();
    }

    void Update()
    {
        // The old Input Manager; with the Input System package use InputSystem.onAnyButtonPress.
        if (Time.timeSinceLevelLoad >= SkippableAfter && Input.anyKeyDown) Done();
    }

    void Done()
    {
        if (done) return;
        done = true;
        player.Stop();
        SceneManager.LoadScene(nextScene);
    }
}
```

Unity's own "Made with Unity" splash (Project Settings > Player > Splash Image > Show Splash Screen) plays before
any scene; Unity 6 lets every plan turn it off, earlier versions only Pro and above.

### Unreal Engine (`portality_splash_1080p60.mp4`)

Copy the MP4 to `Content/Movies/` (a plain folder, not imported as an asset). Then either:

- **As a startup movie**, while the engine loads: Project Settings > Project > Movies > Startup Movies, add
  `portality_splash_1080p60` (the name without `.mp4`); tick *Wait for Movies to Complete* and *Movies Are Skippable*.
  The engine plays it full screen before the first level.
- **In a level**, for full control: create a *File Media Source* on `./Movies/portality_splash_1080p60.mp4`, a *Media
  Player* (let it create its *Media Texture*), a UMG widget with a full-screen *Image* whose brush is a material from
  that Media Texture, and a *Media Sound Component* on an actor for the sound. In the level's Blueprint: Open Source,
  then on *On End Reached* (or any key after 0.4 s) open the title level. `Content/Movies` is normally staged with
  the packaged game; if the packaged build cannot find the file, add `Movies` to Project Settings > Packaging >
  *Additional Non-Asset Directories to Copy*.

### Web and Electron (`portality_splash_1080p60.mp4`)

```html
<video id="portality-splash" src="portality_splash_1080p60.mp4" playsinline preload="auto"
       style="position:fixed; inset:0; width:100%; height:100%; object-fit:contain; background:#000"></video>
<script>
  const splash = document.getElementById("portality-splash");
  let done = false;
  function end() {
    if (done) return;
    done = true;
    splash.pause();
    splash.remove();
    // start the game here
  }
  function skip() { if (splash.currentTime >= 0.4) end(); }
  splash.addEventListener("ended", end);
  addEventListener("keydown", skip);
  addEventListener("pointerdown", skip);
  // Browsers block sound until the page has had a click or a key press: call this from that first gesture
  // (a "Play" button), or add `muted` to the tag to start it at once without sound.
  function playSplash() { splash.play(); }
</script>
```

In Electron, create the window with `webPreferences: { autoplayPolicy: "no-user-gesture-required" }` and call
`splash.play()` at once: it plays with sound and needs no click.

### Anything else

Any player that reads H.264 and AAC in MP4 plays `portality_splash_1080p60.mp4`. Where the picture and the sound must
be separate, start `portality_splash.wav` on the video's first frame.

## Credits and licences

- The voice: Kokoro-82M (Apache-2.0), voice `af_heart`, rendered offline at pace 0.85.
- The wordmark: Rajdhani SemiBold by the Indian Type Foundry (SIL Open Font License 1.1), outlined to paths.
- Everything else (the animation and the sound design) was made for Portality.

## How it was made

The splash is a Godot 4.7.2 scene in the Us vs Them repository, `tools/brand/splash/` (PT20 P17), drawn as a pure
function of time, so every frame and every sound cue comes from one timeline. To render every file again (Windows,
Python 3 with numpy and Pillow, kokoro-onnx with its model files in `~/.cache/kokoro`; Media Foundation makes the
MP4s; nothing is downloaded):

```bash
APPDATA=<repo>/build/appdata python -E -P -X utf8 tools/brand/splash/render.py \
    --godot <Godot_v4.7.2-stable_win64.exe> --godot-console <Godot_v4.7.2-stable_win64_console.exe> \
    [--only events,voice,sound,ogv,mp4,4k,sheet]
```

The steps write the timeline's events, the voice, the sound track, the OGV (also copied to the game's
`assets/ui/splash/`), the two MP4s and this sheet, into this folder.
