# ABC Player

The ABC Player plays tunes written in ABC notation, a plain-text music format, and lights up the buttons on the diagram as each note sounds.

It is useful for:

- checking melodies on the treble layout
- exploring how ABC notes map to accordion buttons
- testing quoted chord symbols on Stradella
- creating simple playback examples

## Loading ABC

Choose a tune from **Example tune**, open an `.abc` file from your computer with **Load .abc file**, or paste ABC text into the editor. The menu shows each tune's title (its `T:` line).

The examples include:

- `c-major-scale.abc`
- `happy-birthday.abc` (F-major melody and accordion bass/chord accompaniment)
- `twinkle-little-star.abc`
- `dyads-and-chords.abc`
- `stradella-chord-symbols.abc`
- `bella-ciao.abc`
- `katyusha.abc`
- `easy-polka.abc` (Jean-Michel Bencetti; 2/4)
- `un-gorro-de-lana.abc`
- `tutaina.abc` (accordion version; 3/4, with tempo changes)
- `peces-en-el-rio.abc` (melody and Stradella bass; 2/4)

### Additional scores

`katyusha.abc` contains the melody and the **alternating bass-button / preset chord-button accompaniment** from the supplied 16-bar accordion score, including its repeat signs. The notes on or above the bass staff's middle line designate chord buttons, not separately sounded single pitches: for example, A bass → Am chord → E bass → Am chord. Its 100 BPM quarter-note tempo is a practice default, not a tempo supplied by the score. Fingering is omitted.

`easy-polka.abc` contains two parts from the supplied Jean-Michel Bencetti score: melody and alternating Stradella single bass/chord buttons. It retains the first/second endings and the two main repeats. The score marks half-note = 80; the ABC Player uses its equivalent quarter-note tempo of 160 BPM.

`happy-birthday.abc` follows the supplied F-major accordion score, with separate treble melody and Stradella bass/chord events, including F7, B-flat major, and a simultaneous F bass + F-major ending. Its 95 quarter-note BPM is an editable practice tempo; the image has no metronome marking.

`tutaina.abc` is a two-staff accordion version: melody in voice 1, and in voice 2 single bass notes with the FM, Gm and C7 chord buttons written as upper notes (it uses the chord-marker comment described under [Stradella mode](#stradella-mode)). **Hands: Both** plays the melody on the treble and the left hand on the Stradella. It is in F major at 160 quarter-note BPM, slows to a held chord before the repeat and ends with four slow chords at a dotted-half note = 46, showing how [tempo changes](#playback) inside a tune are played.

### Cueca floreos

The five built-in **Cueca floreo 1–5** examples have fixed names in all interface languages. Each contains two ABC voices in 6/8: voice 1 is the melody, and voice 2 is a single-note bass part. The five keys, in menu order, are C major, G major, A minor, C major, and E minor.

The bass follows the indicated tonic–dominant–dominant–tonic harmonic sequence over four bars. It plays on eighth-note positions **2, 3, 5, and 6** of each measure and rests on positions **1 and 4**. The bass pitches are nominal octave-2 roots; no chord-button part, fingering or T/D text is included. All five examples use `Q:1/4=80`, matching the ABC Player's quarter-note BPM control.

The ABC Player maps voice 1 to Treble and voice 2 to Stradella, and with **Hands: Both** it plays them together (see [Both hands](#both-hands)). The transcription originated from a supplied score image; check the melodic notes against a sharper source before treating this as a verified edition.

## Supported ABC features

The player supports:

- notes
- rests
- durations
- accidentals
- octave marks
- key signatures
- bracketed note chords
- quoted chord symbols
- tempo control
- position slider
- `V:` voice sections for common two-hand ABC files
- simple repeat expansion
- simple note ties and whole-chord ties
- common tuplet/duration handling through abcjs sequencing
- Play, Pause, Continue, and Stop controls, in the playback bar under the diagram

Some advanced ABC features are still limited or future work, including ornaments, custom ABC directives that do not affect abcjs sequencing, and advanced partial ties inside chords.

## Both hands

The first time you open the ABC Player with nothing loaded, it loads **Happy Birthday**, a two-voice tune, so both hands are shown and heard right away. After **Clear ABC** it stays empty.

**Hands** chooses what the ABC Player plays: **Stradella**, **Treble** or **Both**. Both is the default and is saved with your settings.

With **Both**, a tune with two or more `V:` voices plays voice `1` on the treble and voice `2` on the Stradella at the same time, from one Play button. Each voice is mapped exactly as that side alone would map it, so the Treble chord-symbol choice and the Stradella mapping both apply, and both controls are shown.

On wider screens both manuals are drawn in one diagram, treble on top and Stradella below, at the same scale and width, under the captions **Treble, voice 1** and **Stradella, voice 2**. Each lights up as its notes sound, and clicking a button plays it. To keep the view uncluttered it has no title, bellows guide or Stradella row names, and it shows only the ABC highlights; selection, finger numbers, sequences and notes come back when you choose one side or close the ABC Player. **Download** saves this two-manual diagram. On phones you see one manual at a time, with a **Show** switch above it to change between Treble and Stradella while both voices keep playing.

A tune with a single voice plays on the current side only, as before.

**Pause** keeps the last played button of each hand lit, so you can see where the tune stopped. **Continue** picks up from there, and **Stop** clears the highlights.

Choosing **Stradella** or **Treble** under Hands switches the workspace to that side and shows one diagram. Clicking Stradella or Treble in the top bar while the ABC Player is open does the same.

## Treble mode

In Treble mode, ABC notes highlight matching notes on the chromatic-button or piano treble diagram. If the ABC file contains multiple `V:` sections, the treble side uses voice `1` by default.

Quoted chord symbols can be:

- ignored
- played as treble block chords

The default is to ignore quoted chord symbols in Treble mode.

## Stradella mode

In Stradella mode, the ABC Player supports these mapping modes. If the ABC file contains multiple `V:` sections, the Stradella side uses voice `2` by default.

- **Bass notes only**: maps written ABC pitches to bass/counterbass note buttons.
- **Chord symbols only**: maps quoted ABC chord symbols to Stradella chord-button recipes.
- **Bass notes + chord symbols**: combines written ABC bass notes with quoted chord-symbol accompaniment. This is the default Stradella ABC mapping.

Most pitches have two bass buttons, a fundamental and a counterbass in another column. A written bass note gets the one nearest the chord it belongs to: the chord labelled on that note, on the note right after it (as in `A,, "A7"A,`), or most recently before it. So in F major, `D,2 "Dm"D,2` plays the fundamental D beside the Dm button rather than the counterbass D four columns away, and the third of a major chord lands on that chord's counterbass. Without chord labels, notes are placed near the key's tonic, and notes written together as a bass chord stay a compact group.

### Accordion bass-staff shorthand

For scores that use a **single written pitch to represent a whole preset chord button**, add the exact comment `% accordion-tools-stradella-bass-chord` to the ABC header. In voice 2 (bass clef), notes **on or above D3**, the bass staff middle line, are then interpreted as chord-button markers; lower notes remain single bass notes. Put a quoted chord symbol on the first upper note at each harmony change (for example, `A,, "Am"A, E,, A,`). Subsequent upper markers reuse that chord quality until another chord label occurs. The chord marker's written pitch positions it on the staff; it does **not** become an additional sounded bass note. This is an opt-in notation convention; ordinary ABC notation continues to use literal pitches and standard chord symbols.

With **Bass notes only**, the marked chord events are omitted. With **Chord symbols only**, single bass notes are omitted. With the combined mode, both physical button types are played at their written times.

## Playback

ABC playback uses the same browser sound engine as the other tools. It is synthetic and intended for reference.

Each note sounds for its written length (85% of it by default, the same time its button stays highlighted; change it with **Note length in players** in the sound settings), so half notes ring longer than eighths; the **Note duration** sound setting applies only to clicks and previews. Notes are placed on the browser's audio clock, so timing stays steady while the page is busy, and Play waits until the needed La Melodiosa samples have loaded.

Tempo changes written inside the tune, such as `[Q:1/4=60]` before a slower passage, take effect where they are written. The **Tempo** control sets the speed of the tune's opening tempo and each change keeps its proportion to it, so at half the written tempo a slowdown is also played at half its written speed. The count-in uses the tempo where playback starts, and the metronome follows every change.

## Related settings

The ABC Player's own controls choose how notes map to Stradella buttons and whether quoted chord symbols play on the Treble side. Under [Settings](settings.md), **Sound** sets the instrument sound and **Note length in players**, and **Music notation** sets the look of the staff.

## Rendered notation view

When the ABC Player has ABC text loaded, the top toolbar can show a `Show notation` button. This draws the current tune as staff notation in the results panel on the right, scaled to the panel's width, so the diagram keeps its space and the same source can be heard, highlighted on the accordion diagram, and read as staff notation. On phones, or when the results panel is hidden with its toolbar button, the notation appears below the diagram instead.

While the tune plays, the notes being heard are marked in the score in the same colour as the lit buttons, and a long score scrolls to keep them in view. **Pause** leaves them marked and **Stop** clears them.

The notation title uses the tune title from the ABC `T:` field when available. The notation panel includes **Download SVG** for saving the rendered staff notation.

The ABC editor is collapsible, collapsed by default, and placed near the lower end of the tool controls. Invalid ABC text should not interrupt the app interface; the notation panel shows a rendering error instead.

A collapsible **Notation help** section is available in the tool area.

## Ties

Simple ABC ties are merged during playback after abcjs sequencing. For example, `A-A2` is treated as one sustained A event with the combined duration, so the diagram does not retrigger the same button on the continuation note. Whole-chord ties such as `[CE]-[CE]` are handled similarly when the tied chord contains the same notes.

Advanced partial ties inside chords are not fully interpreted yet.


**Shared Stradella settings and imports:** The global standard Stradella notation preferences apply to *generated* bass-button scores in other tools. ABC Player continues to render imported ABC exactly as supplied, including independent voices, rests, clefs, and octave spellings. It does not automatically reinterpret generic bass-clef notes as Stradella chord buttons.
