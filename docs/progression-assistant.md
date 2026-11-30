# Stradella Progression Assistant

The **Progression Assistant** finds a good way to play a chord progression on the Stradella bass: for each chord it picks a combination of buttons, and it chooses them so that your hand moves as little as possible and the harmony flows smoothly from chord to chord.

## Opening the tool

Choose **Stradella** in the top bar, then open **Tools → Progression Assistant**. The tool is only available on the Stradella side, because it works with the positions of the bass and chord buttons.

## Building a progression

Choose how to enter chords with **Manual / Use preset**:

- **Manual:** pick a **Root** and a **Chord type**, then **Add chord**. All 35 chord types of the Chord Finder are available, including add9, 9th, 11th and 13th chords.
- **Use preset:** pick one of the progressions also used by the Bass Pattern Player and a key, then **Load preset**. This replaces the current list. All the presets load, including those with secondary dominants such as V7/IV (in C, that is C7, the dominant of F) and the minor-key progressions, where the key you choose is the minor tonic.

You can also send chords from Harmony Explorer: select a relationship there and choose **Add relationship to Progression**.

Switching between Manual and Use preset keeps your current progression.

### Editing the list

Each chord row has:

- **↑** and **↓** to move the chord earlier or later, and **×** to remove it;
- **← / →** to choose how that chord is played (see below);
- an **eye** button that shows the chord's explanation on the diagram.

**Clear** removes the whole progression.

Some chords cannot be played at all on a given bass layout. They are reported as unavailable; the assistant never swaps in a simpler chord.

## How the assistant chooses

For every chord, the assistant starts from the Chord Finder's ranked list of ways to play it, using the Chord Finder's settings: **Maximum buttons**, **Maximum hand span**, **Minimum nominal note gap**, **Play lowest note on bass button** and the register model.

**Bass** chooses **Root position** (the default) or **Any bass**. In root position each chord is played with its root in the bass, on a bass button when that setting is on; when that is impossible for a chord, it falls back the same way the Chord Finder does. In **Auto**, it then looks at the whole progression at once and picks the combination with the best balance of:

- how highly the Chord Finder ranks each choice;
- **Hand movement:** how far your hand travels between chords;
- **Harmonic voice leading:** how few notes change between chords.

The two sliders set how much the last two matter. At 0% for both, every chord uses exactly the realization the Chord Finder lists first for it. A major or minor chord is always played with its own chord button (C major with the C major button, for example) whenever that is possible, so raising the sliders never turns it into single bass notes; the ← → arrows can still choose any other realization. Raising **Hand movement** favours choices close to the previous chord; raising **Harmonic voice leading** favours choices that keep notes in common. These are practical rules of thumb, not measurements of real hands or reeds.

### Choosing a realization yourself

Use **← / →** on a chord row to step from **Auto** through every playable option for that chord. Each option shows its original Chord Finder rank. Picking one fixes that chord; the assistant then re-plans the other chords around it. Go back to **Auto** to release it.

Your choice stays with the chord when you reorder the list. It is cleared when you remove the chord, load a new progression, or change the bass layout so that the option no longer exists. These choices are not saved in the settings file.

### Compare this chord

Fixing one chord with the arrows lets the assistant re-plan the others, so the chords around it may change too. To hear one chord's options in its phrase with everything else unchanged, press **⇄** on its row. The other chords then keep the realization they had, and a note above the list says which chord is being compared.

Use **← / →** on the compared chord to try each option. **Play** in the playback bar now loops a short passage: the chord before it, the compared chord and the two after it, until **Stop**. A newly chosen option is heard from the next pass, so you can switch while it plays. Add a [melody](#melody) to hear the same line over each option.

Press **Done** (or **⇄** again) to finish. The compared chord keeps the option you chose, and the other chords follow the plan again. The ← / → of any other chord still fix that chord while you compare.

The options come from the Chord Finder's settings, so a chord may have only one at the default **Maximum hand span**. For example, in root position Dm(maj9) offers D bass + A major + D minor at **Moderate**, and also D bass + F bass + A major at **Extended**; **Any bass** offers more.

## Explanations on the diagram

Press the **eye** next to a chord to show the same explanation lines as the Chord Finder (harmonic identity, pitch classes, physical buttons and registral voicing) under the diagram, and in downloaded images. Press it again to hide them; pressing another chord's eye moves the explanation there. Only one chord shows its explanation at a time, and it is hidden while the progression plays so it does not get confused with the buttons sounding.

Clicking a chord in the Results panel also selects it.

## Results

The Results panel shows, for the chosen plan:

- the buttons used for each chord;
- the total and per-step harmonic motion and hand movement;
- whether any chord leaves out a note;
- the notes shared between neighbouring chords;
- the notes that move by a semitone or a whole tone into each chord, in the registers of the register model, for example **Moving: C♯3 → C3** from Dm(maj9) to Dm9. This is the inner line a line cliché is built on, and shows whether it stays in one register.

With **Show path on diagram** turned on, the diagram numbers each chord's button (a button used by several chords shows, for example, **1·4**) and draws dashed arrows from step to step. The numbers match the Results panel. The path is off by default and is included in downloads when shown.

## Playback

**Play** and **Stop** are in the playback bar under the diagram. Playback uses your sound settings, including La Melodiosa, and lights up the buttons as they sound. The tool has its own tempo control and four rhythms:

- **All buttons together:** each chord as a single block.
- **Basic oom-pah (2/4):** the lowest bass on beat 1, the rest of the chord on beat 2.
- **Waltz (3/4):** the lowest bass on beat 1, the rest on beats 2 and 3.
- **March (4/4):** the lowest bass on beat 1, the rest on beats 2, 3 and 4.

"Lowest bass" means the lowest bass or counterbass button in the chosen option, according to the register model in **Settings → Instrument**. If an option has several bass buttons, the others join the chord on the later beats. If an option uses only chord buttons, the root bass is added on beat 1. If it uses only bass buttons, the later beats are silent rather than repeating the bass. For Em7 played as **E counterbass + G major**, for example, E counterbass sounds on beat 1 and G major on the following beats.

**Note length in players** in **Settings → Sound** sets how long each beat sounds.

### Melody

Type a melody in **Melody (ABC)** to hear it on the treble over the progression, in playback and in the comparison loop. Write one bar per chord in the rhythm's meter: 2/4 for oom-pah, 3/4 for waltz, 4/4 for march, and 1/4 when all buttons play together. The unit is an eighth note, so `A2` is a quarter note; for example `F2 A2 | G4 |` over two oom-pah chords. The melody is in C unless you add your own `K:` line (and `L:` for another unit). If the text cannot be read, a note under the field says why. Like the chords, the melody is kept for the session only.

### Staff notation

When there is something to play, the top toolbar offers **Show notation**, which draws the progression in the chosen rhythm as staff notation below the diagram. It can be downloaded as SVG.

Under **Settings → Music notation**, select **Standard Stradella** (the default) to display each physical bass/counterbass button as a low note and each preset chord button as a *single upper-staff root note* with its chord quality (`M`, `m`, `7`, `d`). The written pitch is independent of the configured audio registers.

Select **Expanded voicing** to retain the previous analytical representation of the *sounding pitches* in the selected Stradella realization. This is useful for examining inversions, registral voicings and voice leading. In this expanded view, the configured sound source and its octave range are relevant to the actual acoustic pitches. The global chord-quality and optional counterbass-dash settings apply to symbolic notation, not arbitrary imported ABC files.

## Progression Assistant and Harmony Explorer

Harmony Explorer shows **which chords are related and why**. The Progression Assistant shows **how to play a sequence of them efficiently on the Stradella bass**. Harmonically, an E bass and an E counterbass are the same note; the assistant decides which of the two is more convenient.
