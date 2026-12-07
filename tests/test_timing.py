"""Seconds -> frames, and text wrapping."""

from inkreel.settings import FPS, Settings
from inkreel.storyboard import frame_at, load
from inkreel.text import layout


def test_starter_is_840_frames(project):
    sb, _ = load(project())
    assert sb.total_frames == 28 * FPS == 840


def test_shots_cover_every_frame_exactly_once(project):
    sb, _ = load(project())
    assert sb.shots[0].first_frame == 0
    for a, b in zip(sb.shots, sb.shots[1:]):
        assert a.end_frame == b.first_frame
    assert sb.shots[-1].end_frame == sb.total_frames
    assert sum(s.end_frame - s.first_frame for s in sb.shots) == sb.total_frames


def test_odd_times_still_join_up(project):
    """Times that don't land on a frame (1/3 s) round the same way on both sides of a cut."""
    shots = [
        {"id": "A", "image": "stills/s1.png", "start": 0, "end": 1 / 3 + 0.01},
        {"id": "B", "image": "stills/s2.png", "start": 1 / 3 + 0.01, "end": 2.71},
    ]
    sb, report = load(project(shots))
    assert report.errors == []
    assert sb.shots[0].end_frame == sb.shots[1].first_frame


def test_frame_rounding():
    assert frame_at(0) == 0
    assert frame_at(1) == 30
    assert frame_at(2.999999) == 90
    assert frame_at(0.0166) == 0
    assert frame_at(0.0167) == 1


def test_two_line_text_is_balanced():
    lay = layout("Stanford, 2014 - one experiment", Settings())
    assert lay.lines == ["Stanford, 2014 -", "one experiment"]


def test_short_text_stays_on_one_line():
    assert layout("Ten minutes later...", Settings()).lines == ["Ten minutes later..."]


def test_text_box_starts_at_top_of_safe_area():
    lay = layout("Hello", Settings())
    assert lay.y == round(0.15 * 1920)
    lay = layout("Hello", Settings(text_position="bottom"))
    assert lay.y + lay.box_h == round(0.70 * 1920)
