"""The `inkreel` command: `inkreel check FILE` and `inkreel build FILE`."""

import argparse

from inkreel import __version__
from inkreel.render import BuildError, build
from inkreel.storyboard import check_audio, load
from inkreel.tools import MissingFFmpeg, audio_duration, eprint, find_ffmpeg


def _validate(path, ffprobe):
    """Load the storyboard and also measure its audio. Returns (sb, report, durations)."""
    sb, report = load(path)
    durations = {}
    if sb is None:
        return sb, report, durations
    for label, audio in (("voiceover", sb.voiceover), ("ambient", sb.ambient)):
        if audio is None or not audio.is_file():
            continue
        try:
            durations[audio] = audio_duration(audio, ffprobe)
        except ValueError as err:
            report.errors.append(f"{label}: {err}")
    check_audio(sb, report, durations)
    return sb, report, durations


def _fmt_text(shot):
    if shot.text is None:
        return "(no text)"
    shown = " / ".join(shot.lines) if shot.lines else shot.text.replace("\n", " / ")
    out = f'"{shown}"'
    if (shot.text_start, shot.text_end) != (shot.start, shot.end):
        out += f"  [text {shot.text_start:g}-{shot.text_end:g} s]"
    return out


def _fmt_extras(shot):
    extras = []
    if len(shot.images) > 1:
        extras.append(f"flipbook {len(shot.images)} @ {shot.fps:g}/s"
                      + (", once" if shot.flip == "once" else ""))
    if shot.sfx:
        extras.append(f"sfx {shot.sfx.name}")
    return f"  ({'; '.join(extras)})" if extras else ""


def print_timeline(sb, durations):
    print(f"\nTimeline: {sb.path}\n")
    print(f"  {'id':<6}{'time (s)':<14}{'length':<9}{'camera':<11}text")
    print(f"  {'-' * 6}{'-' * 14}{'-' * 9}{'-' * 11}{'-' * 30}")
    for s in sb.shots:
        when = f"{s.start:.2f}-{s.end:.2f}"
        print(f"  {s.id:<6}{when:<14}{s.duration:<9.1f}{s.camera:<11}{_fmt_text(s)}"
              f"{_fmt_extras(s)}")

    st = sb.settings
    print(f"\n  Length:    {sb.duration:g} s = {sb.total_frames} frames at 30 fps "
          f"(target about {st.target_seconds:g} s, warning above {st.max_seconds:g} s)")
    if sb.voiceover:
        vo = durations.get(sb.voiceover)
        length = f"{vo:.1f} s" if vo is not None else "?"
        print(f"  Voiceover: {sb.voiceover}  ({length}, full level)")
    if sb.ambient:
        amb = durations.get(sb.ambient)
        note = ""
        if amb is not None:
            note = ", loops to fill" if amb < sb.duration else ", trimmed to video length"
        print(f"  Ambient:   {sb.ambient}  ({st.ambient_db:g} dB{note})")
    else:
        print("  Ambient:   none")
    if sb.loop:
        print(f"  Loop:      on, the last {st.loop_fade:g} s fades into the first frame")
    else:
        print("  Loop:      off")


def print_report(report):
    if report.warnings:
        print(f"\nWarnings ({len(report.warnings)}):")
        for w in report.warnings:
            print(f"  ! {w}")
    if report.errors:
        print(f"\nErrors ({len(report.errors)}), fix these before building:")
        for e in report.errors:
            print(f"  x {e}")
    print()


def cmd_check(args, ffmpeg, ffprobe):
    sb, report, durations = _validate(args.storyboard, ffprobe)
    if sb is not None and sb.shots:
        print_timeline(sb, durations)
    print_report(report)
    if report.ok:
        print("OK: storyboard is valid. Build it with:  inkreel build", args.storyboard)
        return 0
    print("Storyboard has errors.")
    return 1


def cmd_build(args, ffmpeg, ffprobe):
    sb, report, durations = _validate(args.storyboard, ffprobe)
    if not report.ok:
        print_report(report)
        print("Not building: fix the errors above first (inkreel check shows the full timeline).")
        return 1
    for w in report.warnings:
        print(f"  ! {w}")
    print(f"Building {sb.duration:g} s video from {args.storyboard} ...")
    try:
        out, seconds = build(sb, ffmpeg)
    except BuildError as err:
        eprint(f"\nBuild failed: {err}")
        return 1
    size_mb = out.stat().st_size / 1e6
    print(f"Done in {seconds:.0f} s: {out}  ({size_mb:.1f} MB)")
    return 0


def make_parser():
    parser = argparse.ArgumentParser(
        prog="inkreel",
        description="Build a vertical short video from stills, a voiceover and a storyboard.",
    )
    parser.add_argument("--version", action="version", version=f"inkreel {__version__}")
    sub = parser.add_subparsers(dest="command", required=True)

    check = sub.add_parser("check", help="validate a storyboard and print its timeline")
    check.add_argument("storyboard", help="path to storyboard.json")
    check.set_defaults(func=cmd_check)

    build = sub.add_parser("build", help="render the storyboard to out/video.mp4")
    build.add_argument("storyboard", help="path to storyboard.json")
    build.set_defaults(func=cmd_build)
    return parser


def main(argv=None):
    args = make_parser().parse_args(argv)
    try:
        ffmpeg, ffprobe = find_ffmpeg()
    except MissingFFmpeg as err:
        eprint(err)
        return 2
    return args.func(args, ffmpeg, ffprobe)
