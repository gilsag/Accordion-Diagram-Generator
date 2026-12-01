# Accordion Tools — Developer Guide

The rules to follow when changing the code: who owns what, which contracts other parts rely on, and how to test. It describes the current code only; how it got here is in [`VERSION_HISTORY.md`](../../VERSION_HISTORY.md) and, for finished work, the [archive](archive/README.md).

## Documentation map

- `docs/*.md` are the **user guides**. The app bundles them into its documentation viewer, so write them for players: on-screen names, plain language, no file paths, function names, settings keys or version notes. The exception is `docs/whats-new.md`, the players' summary of the last few versions; the viewer shows it in place of `VERSION_HISTORY.md`, which stays in the repository for maintainers. Links between guides work in the viewer; links to `docs/internal/` should use full GitHub URLs.
- `docs/internal/` is for maintainers and is not bundled:
  - this guide;
  - [`guide-implementation-notes.md`](guide-implementation-notes.md): engine rules and data flow behind each user guide;
  - [`settings-file-reference.md`](settings-file-reference.md): every settings key, versions and migrations;
  - [`bass-pattern-format.md`](bass-pattern-format.md): the pattern and progression file format;
  - [`adding-interface-languages.md`](adding-interface-languages.md);
  - [`testing.md`](testing.md): how the tests are organized and the rules for writing them;
  - [`archive/`](archive/README.md): records of finished work (validation worksheets, the modularization roadmap, the controller split plan, the localization plan, the bass-pattern audit) and the unimplemented instrument-profiles proposal. Nothing there is kept up to date.
- `docs/releases/` holds the notes written for individual releases; `VERSION_HISTORY.md` at the root is the complete history.

## Code ownership

| Layer | Main files | Responsibility |
| --- | --- | --- |
| Diagram/layout generation | `src/instrument/stradella.ts`, `src/instrument/treble.ts`, `src/instrument/pianoTreble.ts` | Produce physical `DiagramButton` positions and note identities |
| Music definitions | `src/music/index.tsx`, `src/music/chordDefinitions.ts`, `src/music/chordVoicingPolicy.ts`, `src/music/chordDisplay.ts`, `src/music/contextualTitles.ts` | Pitch classes, chord/scale intervals, permissible omissions, chord symbols and the Finders' title text |
| Playback | `src/audio/` (with `sound.ts`), `src/instrument/laMelodiosa.ts` | Convert selected buttons into nominal sounding pitches, render synthesizer/sample audio and schedule players on the audio clock |
| Instrument state | `src/instrument/useInstrumentState.ts` | Physical layout selection and four nominal Stradella register fields (separate from sound configuration) |
| Settings schema and I/O | `src/settings/settingsSchema.ts`, `src/settings/settingsPersistence.ts`, `src/settings/settingsMigrations.ts` | Partial JSON contract, versioned migrations, defaults fetch, import parsing and download |
| Settings validation and export projection | `src/settings/settingsController.ts` | Distinct startup/import validation, old aliases, typed state-owner callbacks, and ordered export serialization |
| Settings ownership and registry | `src/settings/settingsOwners.ts`, `src/settings/settingsRegistry.ts`, `src/app/platform/useOwnedSettings.ts` | Which owner holds each exported key (checked by the compiler both ways); collecting values and setters from the registered owners; startup order and saving the session |
| Language preference | `src/settings/useLanguageSettings.ts` | Persisted language preference, browser-language changes, document language, and translation callback |
| Shared notation | `src/notation/notationSelection.ts`, `src/app/notation/scoreEntries.ts`, `NotationScore.tsx`, `notationService.ts`, `stradellaNotation.ts`, `nativeNoteNames.ts`, `useNotationSettings.ts` | Where the score goes, which tool's score and notation button are shown, the one score frame (header, engraving host, download, help), symbolic Stradella writing, optional note names, and the notation settings |
| Diagram appearance state | `src/diagram/useDiagramAppearanceState.ts`, `src/instrument/sizePresets.ts` | Shared geometry/display/title settings and unchanged treble/piano size presets, not instrument construction or sound |
| Diagram overlay/fingering state | `src/diagram/useDiagramOverlays.ts` | Annotate Diagram click mode (`annotateMode`: select, finger, sequence or notes), selected physical IDs, fingering draft/placement, per-mode toggle and clear actions; renderer components and audio playback are separate. While Annotate Diagram is open, its diagram contribution routes a click to the chosen mode only |
| Application navigation and shell | `src/app/toolRegistry.ts`, `src/app/useWorkspaceNavigation.ts`, `src/app/components/` | Owns typed tool destinations, workspace/section/panel navigation, the outer DOM frame and toolbar controls; not sound or musical payloads |
| Application composition | `src/App.tsx`, `src/app/views/`, `src/app/toolSections/index.ts`, `src/app/settingsSections/` | `ToolsView` and `SettingsView` are short shells that list sections from a registry; each section component holds the controls of one tool or settings group and reads the contexts that own them |
| Platform providers | `src/app/platform/PlatformProviders.tsx`, `platformContexts.ts`, `src/diagram/useMusicSpelling.ts` | Call the shared-state hooks once (language, instrument, diagram appearance and spelling, sound, notation settings, navigation) and hand the results to readers through `usePlatformLanguage()`, `usePlatformInstrument()` and the like. Sound and navigation sit inside the instrument provider because they read it. A reader outside the providers throws |
| Diagram model | `src/app/diagram/diagramContributions.ts`, `DiagramContributionProvider.tsx`, `useDiagramModel.ts`, `useDiagramDownload.ts`, `diagramMarkers.ts`; `src/app/views/useAccordionStatusText.ts` | Each tool's output provider contributes to the diagram: its contextual title, file name and footer while active, its highlight layers, SVG style and extra layers, a two-hand view, and what a click does while it is open. `useDiagramModel()` combines them with the platform's geometry and appearance (highlights are additive; the title, footer and click handlers are the open tool's, or else an active Finder's). Download names the file after the musical content |
| Shared helpers | `src/app/useDiagramLabels.ts`, `src/app/useSettingsTransfer.ts`, `src/app/platform/useInstrumentPresets.ts`, `src/app/platform/useShellState.ts`, the pure `sideButtons.ts` and `optionLists.ts` | Button and title text, settings files, treble size and layout changes with their button sizes, the shell's own state (interface density, download format, the phone's diagram view, the drawn diagrams), and option lists. Hooks that take a typed `Deps` object build it from `Pick<ReturnType<typeof useOwnerHook>, …>`, so a dependency's type always comes from the hook that owns it |
| Cross-tool commands | `src/app/crossTool/` (`CrossToolProvider`, `useCrossToolActions()`, `useProgressionActions.ts`), `src/app/crossToolCommands.ts` | Progression Assistant editing and the transfers between Harmony Explorer, the assistant and the Stradella Chord Finder, in a provider below the tool outputs because they need every tool's state and results; the pure transfer sequences take typed ports |
| Tool coordinator | `src/app/toolCoordinator.ts`, `src/app/platform/useToolHandle.ts`, `src/app/physicalLayoutSignature.ts`, the `highlights` and `onToggle` fields of `TOOL_REGISTRY` | The rules that span tools: which Finder's result is on the diagram, what toggling a tool does to the others, the Reset menu's work and tool scopes, and clearing marks when the physical layout changes. Tools take part through a handle of optional commands registered with `useToolHandle()`; the coordinator holds no state |
| Tool providers | `src/app/tools/ToolProviders.tsx`, `src/app/AppProviders.tsx`, and in each feature folder a `<Tool>Provider.tsx` with its `<tool>Context.ts` | One provider per registered tool owns the tool's state, registers its settings (`useOwnedSettings`) and its handle (`useToolHandle`), runs the tool's own effects (the ABC Player's default tune, hiding a score when its tool closes) and exposes a context (`useScaleFinder()`, `useAbcPlayer()`, …). `ToolProviders` nests them in `TOOL_REGISTRY` order, inside the platform providers. |
| Workspace contributions | `src/app/playback/playbackTransports.ts`, `src/app/notation/scoreEntries.ts`, `src/app/inspector/resultsEntries.ts`, with `PlaybackTransportEntry`, `ScoreEntryProvider` and `ResultsEntryProvider` | What the workspace shows for the active tool, each supplied by the tool's output provider: its playback-bar entry, its score with its toolbar toggle, and its results panel. `useActivePlaybackTransport()`, `useActiveScore()`, `useActiveScoreToggle()` and `useActiveResults()` pick the active one |
| Diagram buttons and tool output | `src/app/diagram/DiagramButtonsProvider.tsx`, `KeepVisible.tsx`, `diagramButtonsContext.ts`; in each feature folder a `<Tool>OutputProvider.tsx`; `src/app/tools/ToolOutputProviders.tsx` | Below the tool state providers, the buttons provider generates the buttons of the side on screen; on the compact treble sizes the window follows the tools' `KeepVisibleRequest`s (Finder results, marked buttons). Below it, each tool's output provider derives the tool's results from its state and those buttons (`useScaleFinderOutput()`, `useAbcPlayerOutput()`, …) |
| Shared playback state | `src/app/platform/usePlaybackState.ts` | Unlocking audio and preloading samples after the first gesture, the Loading sounds flag, the sound-engine player and `startWhenSamplesReady()`; Stop is the coordinator's `stopAllPlayback()` |
| Interface localization | `src/i18n/catalog.ts`, `src/i18n/context.tsx`, `src/i18n/useI18n.ts`, `src/i18n/{en,es,fr,pt,it,de}.ts` | Keep typed interface catalogs and language selection separate from musical identities; `LanguageProvider` and the `useI18n()` hook live in separate modules |

Each tool owns one folder, `src/features/<tool>/`, holding its engine, its state and output providers and hooks, its controls panel, its Tools-panel section (`<Name>Section.tsx`) and its tests. Shared code stays out of tool folders: musical definitions in `src/music/`, instrument layouts in `src/instrument/`, drawing and export in `src/diagram/`, sound in `src/audio/`, notation in `src/notation/`.

| Tool | Folder | Engine and what the tool owns |
| --- | --- | --- |
| Scale Finder | `src/features/scaleFinder/` | `scaleFinderTools.ts` (treble rows) and `stradellaScaleFinderTools.ts`; root, pattern, row limit, path display and active state |
| Treble Chord Finder | `src/features/trebleChordFinder/` | `chordFinderTools.ts` and `trebleChordExplanation.ts`; root, chord type, inversion, octave, voicing preferences, active state |
| Stradella Chord Finder | `src/features/stradellaChordFinder/` | `stradellaChordFinderTools.ts` and `engine/`: candidate search, validation and ranking, the register model, registral analysis, preference and explanation (`registral*.ts`), spelling and diagram notes; request and explanation settings, ranked result selection, the results table, the shared Stradella footer (`stradellaFooter.ts`) and the export of every realization |
| Progression Assistant | `src/features/progressionAssistant/` | `engine/progression.ts` (global progression optimization) and `engine/progressionPresets.ts`; edited progression, optimization preferences, the derived plan, preview, path and notation, the step table |
| Harmony Explorer | `src/features/harmonyExplorer/` | `engine/` (shared-note analysis, musical motion, explanations) and `HarmonicCircle.tsx`; circle selection and filters, the recording and its notation |
| Bass Pattern Player | `src/features/bassPatternPlayer/` | `bassPatternPlayerTools.ts`; bundled and custom patterns, the chord progression library, editor validation and save, transport |
| ABC Player | `src/features/abcPlayer/` | `abcPlayerTools.ts`, loaded on demand through `abcEngineLoader.ts`; editor, file and example state, mapping preferences, two-voice parsing and button mapping, transport |
| Rhythm Trainer | `src/features/rhythmTrainer/` | `rhythmModel.ts`, `treblePitchPatterns.ts`, `rhythmNotation.ts`, `rhythmScoreHighlight.ts`; meter, template and bass-style state, the two-hand exercise, its timeline and controls |
| Annotate Diagram | `src/features/annotateDiagram/` | `useDiagramAnnotations.ts` and `textNoteTools.ts` (text notes), `useSequenceState.ts` (recorded sequence); the click modes are in `src/diagram/useDiagramOverlays.ts`, which the diagram also reads |

Keep these layers apart: harmonic validity uses pitch classes; ergonomics uses physical button coordinates; sounding pitches and octaves belong to playback; registral explanations describe button roles and may only suggest an inversion. Do not derive one from another unless the conversion is explicit and reliable.

## Application shell and navigation

- `src/App.tsx` only composes `LanguageProvider`, `AppShell`, the Settings/Tools sidebar and `WorkspaceView`. `SettingsView` is fetched the first time Settings is opened; the Tools shell is in the initial download and each tool's controls are fetched when its section is first opened.
- `src/app/toolRegistry.ts` defines the nine tool IDs with their name, summary, workspace, the instrument sides they are offered on, and their order in the Tools panel (`toolsListedFor()`). `toolDestination()` is pure. `useWorkspaceNavigation()` owns panel visibility, workspace and the active tool/settings section; it holds no musical results, timers or imports. Only the Progression Assistant forces the Stradella side when opened from a toggle.
- `navigateToTool()` handles workspace, side and panel only. Audio stops and data transfers belong to the call sites and to `src/app/crossToolCommands.ts`, which fixes their order. Keep `"transfer"` (clears the preview and stops the Bass Pattern Player) distinct from `"preview"` (keeps both). A Harmony-to-Finder transfer resets the realization; a progression-step-to-Finder transfer keeps the pending match by played-button IDs.
- `AppShell.tsx` holds the outer DOM; `WorkspaceToolbar.tsx` the toolbar, with its icons in `toolbarIcons.tsx` and its Reset and Download menus in `ToolbarMenus.tsx`; every toolbar menu, the phone overflow included, closes on an outside click or Escape through `useDismissibleMenu()`. The notation button is the active tool's `useActiveScoreToggle()`. `WorkspaceView` composes the workspace; the Harmony circle is `HarmonyWorkspace.tsx` and what is drawn around the buttons (status line, arrowheads, title, footer, bellows guide, row names) is in `DiagramDecorations.tsx`. Toolbar toggles are icon buttons with `aria-pressed`, `aria-label` and `title`. `fitToolbar()` lays the toolbar out on one row and adds `.topbar-compact` only if that row overflows; compact mode hides the Settings, Tools, notation, Reset and Download labels visually (they stay in the accessible name) and shows icons.
- Every collapsible section header has `aria-expanded`; use `CollapsibleSection` for new ones.

### Phone workspace

Up to 620 CSS px the left panel becomes a modal bottom sheet. `src/app/usePhonePanel.ts` owns only transient state: visibility, media query, Escape/Tab handling, focus return, and closing on workspace changes or on tool changes made from outside the sheet. Expanding a tool inside the sheet keeps it open. The same `ToolsView` and `SettingsView` stay mounted; opening an already active panel must not toggle it closed. On phones the toolbar shows a workspace switcher, a Tools button and a `details` overflow menu with the same callbacks as the desktop toolbar. The workspace and inspector are inert while the sheet is open.

Up to 860 CSS px the diagram offers Readable (scrolling) and Fit views through `mobileDiagramView`. This never changes the SVG `viewBox`, the instrument geometry or exports; `.canvas-wrap` stays the direct parent of the exported SVG. Neither phone state is saved in settings.

## Playback

- **Audio clock.** `src/audio/audioClock.ts` places timed notes on the Web Audio clock: a timer wakes `AUDIO_LOOKAHEAD_MS` (150 ms) early and passes an exact time to `playButtonSound(button, options, { at, durationMs })`; a second timer lights the button when the note is heard. The ABC Player, Bass Pattern Player, Progression rhythms, Sequence, arpeggios and the Harmony recording all use it. Completion and pause bookkeeping stay on wall-clock time. Infinite Bass Pattern loops prepare each cycle twice the look-ahead before it starts.
- **Note lengths.** Timed players sound each note for its written length times `soundOptions.articulation` (setting `soundArticulation`, default `DEFAULT_NOTE_ARTICULATION` = 0.85); the highlight lasts as long. `soundNoteDurationMs` applies only to untimed clicks and previews.
- **Starting.** `startWhenSamplesReady()` delays a start until `prepareSamplesFor()` has decoded the needed samples (the playback bar shows Loading sounds…) and cancels it if `stopAllSound()` runs first. `src/audio/playbackStart.ts` takes typed ports: an ABC start must not run for an empty sequence, and a Bass Pattern start must not advance the loop counter without events. Keep the stop/cancel, Finder deactivation, clock capture and scheduling order.
- **Stopping.** `src/audio/playbackLifecycle.ts` holds the ordered stop/pause side effects and `lastPlayedAbcButtonIds()`; cancel timers before stopping sound. `src/audio/playbackTransport.ts` clears per-feature timers. `src/audio/playbackScheduling.ts` owns ABC and Bass Pattern schedules.
- **Transport UI.** `src/app/components/PlaybackBar.tsx` is the only transport. Each player's output provider contributes its `PlaybackTransport` through `PlaybackTransportEntry`, and `WorkspaceView` shows `useActivePlaybackTransport()`. The Progression Assistant and Sequence run inside the sound engine; their playing state (`soundEnginePlayer`) ends on their `onDone` or on any `stopAllSound()`, which notifies `onStopAllSound()` listeners.
- **Progression rhythms.** `src/audio/progressionPulsePlan.ts` is the single planner for `block`, `oom-pah`, `waltz` and `march`. Beat 1 is the lowest nominal sounding bass/counterbass among the played buttons; everything else sounds on the other beats. Without a bass button the root-bass fallback supplies beat 1 without changing `playbackButtons`; an empty remainder gives rests, never a repeated bass. The same output feeds the scheduler, the highlights and the ABC notation.
- **Count-in and metronome.** `src/audio/clickTrack.ts` turns a meter and a quarter-note length into a click grid (dotted quarters in compound meters). A rhythmic player moves its origin later by `countInMs()`, then calls `scheduleCountIn()` and `scheduleBeatClicks()` with its own clock ports, so stopping it cancels the clicks; its completion timer adds the same lead-in. The ABC Player shifts its pause clock too, and resumed playback clicks on the beats still to come. The click sound is `playMetronomeClick()` in `sound.ts`. The switches are the settings `countIn` and `metronome` (sound owner), carried in `SoundOptions`; a transport with `rhythmic: true` shows them on the playback bar. A new rhythmic player needs all four steps.
- **ABC tempo changes.** `abcTempoTimeline()` (`src/features/abcPlayer/abcTempo.ts`) maps quarter-note beats to milliseconds through the tune's `[Q:]` changes, which `parseAbc()` reports as `tempoChanges` (unfolded beats, quarter notes per minute). The Tempo control scales the opening tempo and every change in proportion. Note times, clicks, the count-in (at the tempo where playback starts), the completion timer and the pause position (`beatAfter` in the pause ports) all use the timeline.
- **Progression comparison loop and melody.** In compare mode the Progression Assistant's Play loops the chord before the compared one, it and the two after (`compareWindow()`), one pass at a time; each pass reads the plan through a ref, so a newly chosen option is heard from the next pass. `playButtonRhythmProgression()` takes an optional treble melody (`ProgressionMelodyPlayback`, in progression beats) and `countIn: false` for later passes. The melody's ABC is parsed through a dynamic import of the ABC engine (`useProgressionMelody.ts`), never a static one.
- **Sound settings.** `src/audio/useSoundSettings.ts` owns sound preferences and builds `SoundOptions`. The instrument hook owns the register model; `laMelodiosaFollowStradellaRegisters` is only the switch that lets playback use it.

## Diagram rendering and export

- `DiagramSvgSurface` holds the root SVG, classes and `viewBox`. `DiagramButtonLayer`, `DiagramConnections` and `DiagramAnnotationsLayer` keep the physical button IDs and drawing order and never infer playable notes from highlights.
- Each button group is `role="button"` with a name such as "C, Root note", one roving tab stop, arrow-key movement along and between rows, and Enter/Space acting as a click. `data-focus` marks highlighted buttons (`active`) and the C reference (`home`); in the Readable phone view `scrollDiagramToFocus()` centres them when the highlighted set changes, not during playback and not when already visible.
- `cloneSvgWithEmbeddedStyles()` strips `role`, `tabindex`, `aria-label`, `data-focus` and `data-button-id`, so exports contain only the drawing.
- `src/diagram/diagramGeometry.ts` is a pure sizing function; both the on-screen viewport and PNG dimensions depend on its numbers. `tests/fixtures/diagram-geometry-reference.json` freezes five reference results.
- PNG export calls `makeSvgCanvasSafe()` (`src/diagram/svgRasterExport.ts`) while the diagram is mounted, converting the HTML `foreignObject` footer and interval chart to SVG primitives so the canvas is not tainted. When changing footer content, check that the visible text and chart survive conversion, not merely that `toBlob` succeeds.
- `src/diagram/stradellaBatchCapture.ts` selects and serializes each candidate synchronously (`flushSync`) and restores the original realization in `finally`; ZIP encoding happens afterwards. `src/diagram/diagramExport.ts` owns filename rules (ASCII-safe, Windows-reserved names avoided), SVG/PNG dispatch and pointer-to-viewBox conversion.
- Diagram state: `useDiagramAppearanceState()` (sizes, spacing, visibility, titles), `useDiagramOverlays()` (selection and fingering by physical ID; no audio), `useDiagramAnnotations(buttonSize)` (text notes and anchor positions). Changing the physical layout or resetting clears overlays and notes.

## Startup payload and deferred imports

A first visit downloads only what the diagram needs.

- Only the English catalog is in the startup bundle. `loadInterfaceCatalog()` loads the others; `main.tsx` loads the visitor's language before mounting; `translate()` falls back to English for an unloaded catalog. Only tests may import `src/i18n/allCatalogs.ts`.
- The Treble and Stradella Chord Finder, Harmony Explorer and Progression Assistant panels, `HarmonicCircle`, `DocumentationViewer`, the ABC engine (`abcEngineLoader.ts`, loaded on the first nonempty score) and `abcjs` (`notationService.ts`, ignoring stale renders) are lazy. Their state hooks stay mounted. Never add a static import of `abcPlayerTools.ts` or `abcjs` on the startup path.
- La Melodiosa samples are preloaded (`usePlaybackState`) after the first pointer or key gesture, for the side in use only; `unlockAudio()` creates the `AudioContext` inside that gesture.
- `npm run build:analyze` checks the lazy chunks, a 200 KiB gzip budget for the initial JavaScript and CSS together and a 16 KiB budget for startup assets. `src/features/stradellaChordFinder/engine/stradella-search-budget.test.ts` keeps Chord Finder searches under 40 ms (p95), judging the fastest of three timing runs so a busy machine does not fail it. `src/features/abcPlayer/abcMeter.ts` and `abcTempo.ts` exist so the transport can read a meter and a tempo timeline without importing the lazy ABC engine; anything the ABC transport needs at startup belongs in such a small module.

## Settings

Three operations differ on purpose: `applyStartupSettings` (defaults file, with the stored-language precedence check), `applyImportedSettings` (valid fields of a partial file, persisting the language) and `collectCurrentSettings` (fixed key order).

Every exported key has one owner in `SETTINGS_OWNERS` (`src/settings/settingsOwners.ts`): a platform provider (language, instrument, appearance, spelling, sound, notation) or a tool. Each owner calls `useOwnedSettings(owner, state)` with its hook result; the compiler requires that object to hold exactly the owner's values and their `set…` setters, and rejects a key with no owner or two. The settings registry (`src/settings/settingsRegistry.ts`, provided by `PlatformProviders`) merges the registered slices for `applyStartupSettings`, `applyImportedSettings` and `collectCurrentSettings`. To add a setting: add it to the schema and to `SettingsExportSnapshot`, give it an owner in `SETTINGS_OWNERS`, return the value and its setter from the owner's hook, and add it to `collectCurrentSettings()` and the key-order fixture.

The last session is kept in the browser (`src/settings/settingsSession.ts`, key `accordionTools.session.v1`) as an ordinary settings document. The registry's startup effect runs after every owner has registered (owners register in layout effects; the registry is the outermost provider, so its effect runs last). It applies the defaults file, then the session with `applyImportedSettings`, and stores `collectCurrentSettings()` half a second after the last change an owner reports. Nothing is written before startup has finished, so a slow defaults fetch cannot replace the saved session with built-in defaults, and if an owner is missing the registry logs an error and neither loads nor saves. `resetSettingsToDefaults()` clears the session and the saved language and reloads, which is the only reset that reaches every state owner.

`src/app/ErrorBoundary.tsx` wraps the app in `main.tsx`. Its recovery screen offers a reload and a reload that first clears the saved session, because the session is the one input that survives a reload. Omitted fields leave state unchanged; aliases such as `roman`/`tonal-function` and `bassPatternBarsPerChord` keep working. Owners hand over React state setters, which are stable, so registrations do not churn.

Documents pass through `migrateSettingsDocument()` before any setter runs. To add, rename or retire a key, follow the steps in [`settings-file-reference.md`](settings-file-reference.md#versions-and-migrations). `tests/unit/modules/settings-controller-compatibility.test.js` replays recorded import traces and checks the exported key order against `tests/fixtures/settings-export-keys.json`.

## Feature hooks

- **Finders.** Opening any tool other than a Chord Finder deactivates both Chord Finders (highlights and Results panel) without touching their chord or selected realization. The rule lives in the tool coordinator and follows `highlights` in `TOOL_REGISTRY`: `"on-open"` Finders show their result when their section opens and hide it when another tool opens; the Scale Finder (`"own-button"`) is hidden only by an opening chord Finder or by the Progression Assistant's `onToggle`. `useScaleFinderState()`, `useTrebleChordFinderState()` and `useStradellaChordFinderState()` expose individual setters for settings import. Result hooks receive the current diagram buttons and never rebuild `DiagramButton` identities or re-sort engine output. The Stradella hook owns the request, requested bass (root position by default, with `resolveRequestedBass()` falling back to any bass), limits, selected realization, note levels and a pending cross-tool signature; it receives the instrument's register model and matches handoffs by the sorted IDs of `playbackButtons`.
- **ABC Player.** `useAbcPlayerState()` owns the editor, file/example choice, manifest fetch (`cache: no-store`, entries validated individually), tempo, transport position and mapping preferences. An empty score keeps `tempoBpm: 180` and the empty-score diagnostic. The first time the tool opens empty, the controller loads `happy-birthday`; `loadAbcExample()` numbers its requests so only the latest one fills the editor. **Hands** (`abcHands`, saved): with `both` and two or more voices, `useAbcPlayerResults()` maps through `mapAbcEventsToBothHands()` (voice 1 on the treble buttons, voice 2 on the Stradella buttons, each exactly as that side alone would map it, merged by start beat). The controller builds the other side's buttons with `src/app/sideButtons.ts` (`stradellaButtonsFor`, `trebleButtonsFor`, the same builders as the main diagram), and `WorkspaceView` draws both manuals in one SVG with `AbcHandsDiagram` (captions, no title, bellows guide, row names or marks; it receives `svgRef`, so Download saves it). Phones pass one hand at a time. ABC highlights are additive (`setAbcActiveButtonIds` adds each event's buttons and its clear removes them), so both hands can be lit at once; a pause keeps `lastPlayedAbcButtonIds()` lit and a resume clears them.
- **Bass Pattern Player and Sequence.** Pattern events are in meter units; `bassPatternBeat(meter)` gives the tempo beat (dotted in compound meters) and is used by playback and the ABC, LilyPond and MIDI exports alike. `useBassPatternState(t)` owns the built-in and custom libraries (localStorage key `accordionTools.customBassPatterns.v2`). `useSequenceState()` keeps recorded IDs in append order and reconnects them to the current buttons without substitutes.
- **Harmony Explorer.** Relationships are modulo-12 pitch classes and common-tone counts, not physical register overlap or reach.
- **Progression Assistant.** Each chord is searched with `ProgressionSearchSettings`: the Chord Finder's maximum buttons, reach, gap filter, register model and bass-button rule, plus the assistant's own root-position choice, with the same fallback order as the Chord Finder. With both weights at 0 the plan therefore equals the Chord Finder's first realization for every chord (`tests/unit/chords/stradella-bass-policy.test.ts`). Chord Finder results are cached per layout (a `WeakMap` keyed by the button array), so moving a weight slider only re-runs the transition search. Each chord's search follows the Chord Finder's order: requested bass on a bass button, the same with `nextWiderHandSpan()`, the bass as lowest note, then any bass. In Auto, a major or minor triad keeps only realizations with its own chord button when one exists (`ownChordButtonKind()`); pinned choices are exempt. `useHarmonyProgressionResults()` always generates Stradella buttons for optimization and passes `maxRealizationsPerChord: 5` to the Auto shortlist; `progressionRealizationsForChord()` lists every playable candidate for the ← → controls. Pinned choices are keyed by stable step ID and by their `playbackButtons` signature, constrain only their own step, and are pruned when the chord is removed or the layout changes. The eye selection (`progressionNoteSelection.ts`) is also keyed by step ID and session-only. Presets come from the Bass Pattern Player catalog through `progressionPresets.ts` and resolve with the same `resolveRomanChord()` as the Bass Pattern Player (secondary chords, `mode: "minor"` entries); a symbol whose chord type cannot be read is rejected, never reduced. All chord types come from `CHORD_FINDER_OPTIONS`; Harmony family IDs convert through `finderPatternForHarmonyFamily()`, and a missing mapping stays unavailable.

## Results inspector

Panel widths: `src/app/panelWidths.ts` keeps the widths the user dragged the left panel and the inspector to (`null` = the density default), in localStorage under `accordionTools.panelWidths.v1`, not in settings files. `App.tsx` builds the grid tracks with `panelTrack()` (`min(<px>, 40vw)`) and renders two `PanelResizeHandle` separators on the workspace edges (not on phones, and hidden when the inspector stacks under 1120 px). `clampPanelWidth()` keeps each panel within its limits and leaves the workspace at least 480 px.

Each tool with a results table contributes it through `ResultsEntryProvider` while the tool is active: the Stradella Chord Finder (`StradellaResultsInspector`, while active on the Stradella side) and the Progression Assistant (`ProgressionResultsInspector`, while open on the Stradella side), both lazy-loaded from their feature folders. `useActiveResults()` (`src/app/inspector/resultsEntries.ts`) shows the open tool's table, or else an active Finder's, only with the Tools panel showing in the accordion workspace. A visible score takes the slot first when the notation position is the right panel. `WorkspaceInspectorSlot` renders whichever it is; `WorkspaceInspectorFrame` supplies the frame and reads the phone sheet's blocked state from `InspectorBlockedContext`. The tool's hook stays the only owner of the selection: rows call its setter with the original engine index. `stradellaInspectorRows.ts` derives rows from `playbackButtons`, keeps the original order, and never changes the selection when a filter hides the selected row.

## Tools and Settings panels

Both panels are data-driven. `ToolsView` maps `toolsListedFor(workspace, side)` to one `CollapsibleSection` per tool, with the title and summary from `TOOL_REGISTRY` and the controls from `TOOL_SECTIONS` (`src/app/toolSections/index.ts`). `SettingsView` does the same with `SETTINGS_SECTIONS` (`src/app/settingsSections/index.ts`). `CollapsibleSection` renders its content only while open, so a tool's controls are downloaded on first use; `keepMounted` in the registry keeps a section mounted after closing when its controls hold choices of their own.

Every section component takes no props and reads the contexts that own what it shows:

```ts
const { scaleFinderRoot, setScaleFinderRoot } = useScaleFinder();
const { scaleFinderButtons, playScaleFinder } = useScaleFinderOutput();
```

Those calls are the section's contract: they name every owner the section depends on, the compiler rejects a field its owner does not supply, and ESLint rejects a destructured field the section no longer uses.

To add a tool:

1. Add its id to `TOOL_REGISTRY` with `titleKey`, `summaryKey`, `workspace` and `sides`, and place it in `TOOLS_PANEL_ORDER`.
2. Create the tool's folder `src/features/<tool>/` with `<Name>Section.tsx`, a default-exported component that reads the tool's contexts, and add it to `TOOL_SECTIONS` (`src/app/toolSections/index.ts`). Add it to `LAZY_MODULES` in `scripts/bundle-audit-lib.mjs` so the build fails if it ever joins the first download.
3. Put the tool's state in a feature hook under `src/features/<tool>/`, and add a `<Tool>Provider.tsx` that calls it, registers the tool's settings with `useOwnedSettings()` (after giving its keys an owner in `SETTINGS_OWNERS`) and, if it highlights a result, plays, marks the diagram, shows a score or has preferences to reset, a handle with `useToolHandle()`; set `highlights`, `onToggle` or `score` in its registry entry when needed. Add the provider to `TOOL_PROVIDERS` in `src/app/tools/ToolProviders.tsx`; the compiler requires one for every registered tool. Results that need the diagram's buttons go in a `<Tool>OutputProvider.tsx` listed in `TOOL_OUTPUT_PROVIDERS` (`src/app/tools/ToolOutputProviders.tsx`), which also contributes what the workspace shows for the tool: a playback-bar entry (`PlaybackTransportEntry`), a score and its toolbar toggle (`ScoreEntryProvider`), a results panel (`ResultsEntryProvider`) and what it draws on the diagram (`DiagramContributionProvider`); if the tool must stay visible on the compact treble sizes, wrap its state provider's children in a `KeepVisibleRequest`. A command that changes several tools goes in `src/app/crossTool/`.
4. Add the strings to all six catalogs and a line to the smoke spec's expectations if the tool list is asserted there.
5. Put the tool's tests in its folder, next to the code they cover (`*.test.ts`, `*.test.tsx` or `*.test.js`); `npm run test:tools` runs them with the other tools'.

`ToolsView.tsx` itself does not change. `tests/unit/modules/tool-registry.test.ts` checks that every registered tool has controls, a translated name and summary, and is listed somewhere.

`App.tsx` renders everything inside `AppProviders`: the platform providers, then each tool's state provider, the diagram's buttons, each tool's output provider and the cross-tool commands. Every piece of state has one owner however many readers it has, and there is no composition root: each view, panel section and diagram part reads the contexts it needs. `src/app/` files stay under 500 lines (ESLint `max-lines`).

## Staff notation

Every score, whichever tool produced it, goes through one path:

- Each tool with a score contributes a `ScoreEntry` through `ScoreEntryProvider` (`src/app/notation/`): its title, ABC text and download name, or a panel of its own (the Rhythm Trainer's), and null while the score is hidden, empty or not offered on this side. It passes its toolbar toggle too, null while there is nothing to show. `useActiveScore()` returns the open tool's entry, or the Harmony recording's in the Harmony workspace; the tools' score toggles keep at most one visible (`score.hides`). `notationLocation()` in `src/notation/notationSelection.ts` turns the `musicNotationPlacement` setting into `"right"` or `"below"`; phones and a closed inspector always give `"below"`. `App.tsx` calls both, so a tool never decides where its score goes.
- `NotationWorkspaceContent` (`src/app/inspector/`) renders a score entry: a panel as it is, an ABC score through `NotationScore`, the shared frame with the header, engraving host, SVG download and help tooltip. It is not lazy because it owns the host element abcjs draws into. Add a new score by contributing an entry from the tool, not by rendering abcjs in a tool.
- Generated Stradella scores are symbolic (`stradellaNotation.ts`): a bass or counterbass button is one bass-clef note and a chord button is one note with its quality, in conventional written octaves that do not depend on the audio registers. The `stradellaNotationMode`, `stradellaChordQualityLabels` and `stradellaMarkCounterbass` settings apply to generated scores only. Imported ABC is shown as written.
- `addNativeNoteNames()` (`nativeNoteNames.ts`) adds note letters as ABC annotations before engraving; it never edits the rendered SVG. Names follow the key signature (any key and mode, inline `[K:]` changes, extra accidentals such as `K:D =c`) and the accidentals written earlier in the bar; an unreadable key leaves the tune unannotated.
- **Score follows playback.** `src/notation/writtenNotes.ts` numbers each written note `staff.voice.n` (its order in that voice), the same way for the player's parse (`AbcEvent.notationKeys`) and for the engraved tune, because the engraved text differs from the editor's (names added, title removed) and character offsets do not match. `renderNotationInto()` tags the SVG; a `ScoreEntry` may carry `soundingNotes`, which `NotationWorkspaceContent` marks (`score-note-sounding`) and scrolls into view. The ABC Player derives them from its position with `soundingNotationKeys()`, so there is no extra playback state.

### ABC Player on the Stradella

- A written bass note goes to the bass button nearest the fundamental of its chord: the chord symbol on the note, else on the note right after it (bass then chord), else the latest one; without chord symbols, and for notes written together as a bass chord, nearest the key's tonic (`mapAbcEventsToStradellaBassButtons()`). So D under Dm is the fundamental beside the Dm button, and the third of a major chord is that chord's counterbass.
- The `% accordion-tools-stradella-bass-chord` comment makes upper bass-staff notes (D3 and above) with a chord symbol play only that chord button. Without it, a bass note carrying a chord symbol plays the bass and the chord together.

### Rhythm Trainer

- `rhythmModel.ts` works in meter-denominator units (quarters in 2/4, 3/4 and 4/4, eighths in 6/8). A bar's harmonic root comes from the progression, never from a moving alternate-bass note.
- `rhythmEventKey()` is the one identity for an attack. Playback scheduling, the timeline markers, the diagram highlights and the score highlight (`rhythmScoreHighlight.ts`) all use it; do not introduce a second index.
- `treblePitchPatterns.ts` assigns treble pitches per bar from the Finder chord definition, independently of the rhythm template and of the Stradella registers. Its octaves are preferred staff positions, not reed octaves.
- `rhythmNotation.ts` quantizes performance gate lengths to a sixteenth-of-a-beat grid for the score only; audio and the timeline keep exact timing.
- The trainer schedules on the shared audio clock like every other player, and its state is not saved in settings files.

### Progression Assistant

- The progression, the per-chord choices, the comparison and the melody are session-only; only the optimization settings are saved.
- **Compare this chord** stores the compared chord's id and a snapshot of every other chord's realization key at the moment it starts (`harmonyProgressionCompareFrozenKeys`). The plan treats the snapshot as fixed keys, with explicit ← / → choices taking precedence, so only the compared chord is free. Done drops the snapshot and keeps the compared chord's choice.
- `movingVoices()` (`engine/movingVoices.ts`) pairs the notes that change between neighbouring chords by one or two semitones, in the register model's pitches, for the Results panel.
- The Chord Finder reports `stradellaChordFinderHiddenBySpacing`: with a spacing filter set, the shown search runs once more without it to count the options the filter hid.

## Stradella engine

### Result contract

`src/features/stradellaChordFinder/engine/results.ts` builds each `StradellaChordFinderResult`:

- `buttons`: what the diagram may highlight, including visual reference markers.
- `playbackButtons`: the buttons actually played. Use these for coverage, registral analysis, playback and rhythms.
- `coveredPitches`, `missingPitches`, `extraPitches`: pitch classes against the requested chord.
- `exact`: every required pitch class present and nothing foreign, regardless of octave.
- `registral`: button-role interpretation with confidence `button-structure-only`, not an octave map.
- `recommended`: a curated suggestion, not a validity class.

The root-bass reference in Chord buttons only mode is never played and never counts as root support.

### Candidates and ranking

`searchBassAndChordButtons.ts` combines chord buttons, bass/counterbass buttons or both, with omissions from `chordVoicingPolicy.ts` (never foreign pitch classes). A button that adds no new pitch class is rejected, except one root bass/counterbass reinforcing a root already in an otherwise valid chord-button recipe. Button tones are cached and compared as bitmasks; practicality is checked before redundancy. Results are deduplicated by recipe, not truncated; up to three extended-chord results are Recommended (complete, minimally reduced, shell).

The diagram's x axis is the instrument's circle-of-fifths direction; `utils.ts` weights it by 1.10 in the reach estimate. Reach is measured in Stradella column spacings, so display size never changes the ranking. Compactness is the maximum pairwise weighted distance plus 0.25 times the mean. A distinct root bass is worth one point, an extra button costs three, and completeness is just one cost (leaving out only the plain fifth costs 0.25); every chord type is sorted by that one score. These are heuristics, not biomechanics. When changing scoring, keep the diagram-size invariance, stable tie-breaking and the representative chord tests.

### Registers, density and notes

- `registerModel.ts` maps `playbackButtons` to one hypothetical pitch per tone from the bass and chord ranges (`C-B` or `F-E` grouping; with `F-E`, C to E sit an octave above F). Its lowest pitch is modeled, never measured, and it is not used by candidate search or ergonomic scoring.
- `registralAnalysis.ts` reads only `playbackButtons`. One non-root bass with chord buttons suggests a slash chord; several bass pitches are ambiguous; chord buttons alone have no separate root bass.
- `voicingDensity.ts` works on distinct configured MIDI notes. Its capped cost stays below requested bass, button economy and completeness and never discards a valid chord.
- `diagramAnnotations.ts` produces the four note lines; `StradellaNoteLevels` only toggles them. `explainStradellaRealization()` is independent of the toggles. Never derive a chord identity from a pitch-class set.
- `src/music/contextualTitles.ts` formats titles. An explicit slash bass reflects the request; a different modeled lowest note is reported as such. Titles are separate from the ASCII recipe filenames.

## La Melodiosa samples

`notesForButton()` uses the register model's MIDI pitches when `source === "la-melodiosa"` and `laMelodiosaFollowStradellaRegisters` is true. The engine picks SFZ regions in register I, II or III and transposes with `playbackRate`, extrapolating from the nearest region outside the mapped range. Never fall back to `scheduleTone()` in sampled mode: a missing sample is a warning and a silent note. The 100 WAV files in `public/samples/la-melodiosa/audio/` are canonical; keep the CC-BY attribution, the original README, SFZ and preset files, and `FILE_MAP.txt`.

## Interface conventions

- In Settings, every on/off preference is a checkbox labelled with what it shows or enables. Persistent two-way choices use `SegmentedChoice` (both options visible, `aria-pressed`); a show/hide command inside a tool uses `BinaryChoiceButton`; three or more options use a dropdown.
- The toolbar's view switch (Stradella, Treble, Harmony) is a segmented control because exactly one view is shown; the panel buttons beside it are independent toggles and keep the outlined style.
- The status bar names the active tool through `activeToolStatusLabel()`: sounding audio first, then an active Finder, then whichever tool is open. Tool names and the sides a tool is offered on come from `TOOL_REGISTRY` (`titleKey`, `sides`).
- Stradella row labels share one font size at which each fits the strip left of its row (`src/diagram/rowLabelFit.ts`), and the Stradella diagram is always wide enough for its last button (`calculateDiagramGeometry`). Button coordinates are never moved to make room.
- `src/styles/01-layout.css` defines `--ui-control-font`, `--ui-support-font`, `--ui-section-font`, `--ui-heading-font`, `--ui-dense-font` and `--ui-control-leading` on `.app`, adjusted by the density modes. Do not apply them to diagram SVG text, the explanation footer or the voicing chart, which follow their own settings and measured export geometry.
- `HelpTip` is a keyboard-operable portaled tooltip; keep it in the same `.label-line` as its text.
- Never use `window.alert`, `confirm` or `prompt`. Report a failure or a side effect with `usePlatformNotices().notify(message, kind)`: `NoticeRegion` shows it under the toolbar without taking focus, errors in a `role="alert"` region until dismissed and information in a `role="status"` region for eight seconds. A service outside React rejects or throws, and the hook that called it notifies (see `useDiagramDownload`).
- Every visible string goes through `t()`, whose key type rejects unknown keys at compile time. See [`adding-interface-languages.md`](adding-interface-languages.md).

## Styles and themes

- `src/styles/app.css` imports the stylesheets in cascade order: `tokens.css`, `diagram-tokens.css`, then `00-base.css` to `12-notation.css` by area. A later file may override an earlier one, so add a rule to the file of its area and keep the order. The documentation viewer's stylesheet is loaded with the viewer.
- No rule writes a colour: every colour is a token, and `tests/unit/display/design-tokens.test.ts` fails on any colour literal outside `tokens.css` and `diagram-tokens.css` or on a token that is used but not defined. Spacing (`--space-*`), radii (`--radius-*`), fixed type sizes (`--text-*`) and font stacks (`--font-*`) are tokens too.
- `--ui-*` tokens colour the interface. Each is `light-dark(light, dark)`. The page follows `prefers-color-scheme` until the person picks a theme: the `interfaceTheme` setting (owned by the shell, `useShellState()`) sets `data-theme="light"` or `"dark"` on the root element, which fixes `color-scheme`; `system` removes the attribute. The build rewrites `light-dark()` for browsers without it.
- `--diagram-*` tokens colour everything drawn: the diagrams, the Harmony circle, the explanation footer and voicing chart, and engraved scores. They never change with the theme, because an SVG download embeds the page's rules and a PNG download copies computed styles. Diagram roots (`.diagram`, `.harmonic-diagram`, `.abc-hands-diagram`, `.rendered-notation-panel`, `.shared-notation-score`) set their own `color`, so nothing drawn inherits the interface's text colour, and the score sits on diagram paper. An exported SVG also pins `color-scheme: light`. Never use a `--ui-*` token in a rule that styles something drawn.
- Colours set from TypeScript (SVG presentation attributes, the PNG background, the footer's inline style, the default note colour) come from `DIAGRAM_COLORS` in `src/diagram/diagramColors.ts`; the token test keeps each equal to the `--diagram-*` token of the same name. User-chosen colours and the data tables (`COLOR_PRESETS`, the Harmony family colours) stay where they are.
- `e2e/theme.spec.ts` checks that the page follows the system, that a chosen theme overrides it and survives a reload, and that SVG and PNG downloads and the score download are identical in both themes.

## Shared links

`src/app/shareLink/shareLink.ts` writes and reads the query string (`?side=stradella&basses=72&tool=stradella-chords&root=E&chord=minor7&n=2`). Instrument keys and the treble Chord Finder's and Scale Finder's choices are settings, so they travel as a settings document that the settings controller validates like an imported file; the Stradella Chord Finder's chord, bass, button limits and realization are tool state, validated in the module. A bad value is dropped, never an error.

`ShareLinkProvider` (innermost in `AppProviders`) reads a link once, removes the query, and after startup calls `registry.holdSession()` and applies the settings. The registry then leaves the saved session alone until the settings differ from what the link showed, so a reload returns to the person's own setup unless they changed something. The tool opens in a later task: a new instrument layout clears the Finders when its render commits (`ToolCoordinatorProvider`), and the Stradella search resets the realization when its inputs change, so both steps wait for those effects. `copyShareLink()` builds the link from the current state; `CopyLinkButton` and both Download menus call it. Only the three Finders are shared; another open tool shares the instrument only.

## Page metadata

`index.html` carries the description, a theme colour for each scheme (matching `--ui-bg`) and the Open Graph tags that give a shared link its title, description and image. Crawlers need absolute URLs, so the tags name the published site, `https://gilsag.github.io/Accordion-Tools/`; change them together with `base` in `vite.config.ts`. The image is `public/social-preview.png`, 1200 × 630, made from the Stradella Chord Finder's Em7 diagram. `tests/unit/release/site-metadata.test.ts` checks the tags, the URL against `base` and the image size.

## Testing

- `npm test` runs the unit and component tests in `tests/unit/` and next to each feature in `src/features/` with Vitest; `npm run test:watch` reruns the affected files while you work, and `npm run test:<area>` runs one folder (for example `test:chords`).
- `npm run test:e2e` runs the Playwright browser tests in `e2e/` against the production build (one-time setup: `npx playwright install chromium`).
- `tsc -b` type-checks the tests together with the application, so a test that passes a value the application would reject does not compile.
- `npm run lint` runs ESLint and `prettier --check`; `npm run format` rewrites every file Prettier covers. Settings are in `.prettierrc.json` (100 columns, line endings left to `.gitattributes`) and `.editorconfig`. Markdown is not formatted, because the in-app documentation viewer reads it with its own parser and Prettier's rewrites would change what players see. Prettier is pinned to an exact version: upgrade it in a commit that contains only the resulting reformatting, and add that commit to `.git-blame-ignore-revs`.
- **Do not write tests that read source files and match their text.** They break on harmless refactors and pass on real regressions. Test exported functions, rendered output or browser behaviour instead.

See [`testing.md`](testing.md) for the layout, the three kinds of unit test and the rules for writing them.

## Before a release

1. Set the new version in `package.json`, `package-lock.json`, `src/config/appInfo.ts` and the README, start `VERSION_HISTORY.md` with a `## v<version>` heading, and add a `## Version <version> (<day> <Month> <year>)` section at the top of `docs/whats-new.md` describing what players will notice, in the user guides' language; keep the last three versions there. `npm run test:release` fails if these disagree or if the version is behind the newest git tag. Tag only after this is committed.
2. `npm ci`
3. `npm run verify:release` (lint, `npm run test:coverage`, `build:analyze`)
4. `npm run test:e2e`
5. Listen in a real browser: La Melodiosa and the synthesizer, the four Progression rhythms, ABC playback with Pause/Continue, and a Bass Pattern loop.
6. Check representative chords: Em7 (E bass + G major), Cmaj7 (C bass + E minor), C11, Cm11, C13 and the Cmaj13 alternatives, with Requested bass on the root and on Any.

GitHub Actions runs steps 3 and 4 on every pull request and every push to `main` (`.github/workflows/deploy.yml`) and deploys to GitHub Pages only when both pass. Steps 5 and 6 cannot be automated.

## Commenting standard

Comment why a constraint exists, the units and orientation of a calculation, the meaning of public result fields, and the limits of musical assumptions, next to the code. Prefer short JSDoc on public or non-obvious functions. Do not narrate JSX or restate the obvious. Update this guide when a contract changes.
