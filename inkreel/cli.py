"""The `inkreel` command: `inkreel check FILE` and `inkreel build FILE`."""

import argparse

from inkreel import __version__
from inkreel.tools import MissingFFmpeg, eprint, find_ffmpeg


def cmd_check(args):
    print(f"(check not built yet) storyboard: {args.storyboard}")
    return 0


def cmd_build(args):
    print(f"(build not built yet) storyboard: {args.storyboard}")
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
        find_ffmpeg()
    except MissingFFmpeg as err:
        eprint(err)
        return 2
    return args.func(args)
