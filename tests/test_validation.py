"""`inkreel check`: what counts as an error, what counts as a warning."""

import copy

from conftest import STARTER

from inkreel.storyboard import Report, check_audio, load


def shots(**changes_by_index):
    """Copy of the starter shots with some fields changed: shots(_2={"end": 9})."""
    out = copy.deepcopy(STARTER)
    for key, change in changes_by_index.items():
        out[int(key[1:])].update(change)
    return out


def has(messages, *words):
    return any(all(w in m for w in words) for m in messages)


def test_starter_storyboard_is_valid(project):
    sb, report = load(project())
    assert report.errors == []
    assert sb.duration == 28
    assert [s.id for s in sb.shots] == ["S1", "S2", "S3", "S4", "S5"]
    assert sb.loop is True


def test_missing_image(project):
    path = project()
    (path.parent / "stills" / "s3.png").unlink()
    _, report = load(path)
    assert has(report.errors, "S3", "image not found")


def test_missing_voiceover_and_ambient(project):
    path = project(voiceover="audio/nope.wav", ambient="audio/nope.mp3")
    _, report = load(path)
    assert has(report.errors, "voiceover not found")
    assert has(report.errors, "ambient not found")


def test_ambient_is_optional(project):
    sb, report = load(project(ambient=None))
    assert report.errors == []
    assert sb.ambient is None


def test_overlap(project):
    _, report = load(project(shots(_1={"end": 9})))  # S2 runs into S3
    assert has(report.errors, "overlap", "S2", "S3")


def test_gap_between_shots(project):
    _, report = load(project(shots(_1={"end": 7})))  # nothing from 7 to 8
    assert has(report.errors, "gap", "S2", "S3")


def test_gap_at_start(project):
    _, report = load(project(shots(_0={"start": 0.5})))
    assert has(report.errors, "gap", "first shot must start at 0")


def test_end_before_start(project):
    _, report = load(project(shots(_0={"start": 3, "end": 0})))
    assert has(report.errors, "S1", "end", "after start")


def test_unknown_camera(project):
    _, report = load(project(shots(_0={"camera": "zoom_in"})))
    assert has(report.errors, "S1", "zoom_in")


def test_text_too_long_for_two_lines(project):
    long = "This sentence is far too long to fit on two lines of a phone screen at this size"
    _, report = load(project(shots(_0={"text": long})))
    assert has(report.errors, "S1", "maximum is 2")


def test_three_forced_lines(project):
    _, report = load(project(shots(_0={"text": "one\ntwo\nthree"})))
    assert has(report.errors, "S1", "3 lines")


def test_text_outside_its_shot(project):
    _, report = load(project(shots(_1={"text_start": 2.5})))  # S2 starts at 3
    assert has(report.errors, "S2", "outside its shot")
    _, report = load(project(shots(_1={"text_end": 8.5})))  # S2 ends at 8
    assert has(report.errors, "S2", "outside its shot")


def test_text_window_inside_shot_is_fine(project):
    sb, report = load(project(shots(_2={"text_start": 9, "text_end": 15})))
    assert report.errors == []
    assert (sb.shots[2].text_start, sb.shots[2].text_end) == (9, 15)


def test_text_timing_without_text(project):
    _, report = load(project(shots(_3={"text_start": 18})))  # S4 has no text
    assert has(report.errors, "S4", "no text")


def test_duplicate_ids(project):
    _, report = load(project(shots(_1={"id": "S1"})))
    assert has(report.errors, "duplicate", "S1")


def test_loop_must_be_true_or_false(project):
    _, report = load(project(loop="yes"))
    assert has(report.errors, "loop", "true or false")


def test_all_errors_reported_at_once(project):
    _, report = load(project(shots(_0={"camera": "spin"}, _1={"end": 9}, _4={"image": "x.png"})))
    assert len(report.errors) >= 3


def test_bad_json_says_where(tmp_path):
    path = tmp_path / "storyboard.json"
    path.write_text('{"shots": [ {"id": "S1",} ]}')
    _, report = load(path)
    assert has(report.errors, "not valid JSON", "line 1")


def test_typo_in_field_name(project):
    _, report = load(project(shots(_0={"camra": "push_in"})))
    assert has(report.errors, "S1", "camra")


def test_safe_area_is_a_setting(project):
    default_sb, _ = load(project())
    moved_sb, report = load(project(settings={"safe_top": 0.30, "safe_bottom": 0.80}))
    assert report.errors == []
    assert moved_sb.settings.safe_top == 0.30
    assert default_sb.settings.safe_top == 0.15


def test_unknown_setting(project):
    _, report = load(project(settings={"safe_tpo": 0.2}))
    assert has(report.errors, "safe_tpo")


# ---- warnings (still builds) ----


def test_over_45_seconds_warns(project):
    long = shots(_4={"end": 50})
    _, report = load(project(long))
    assert report.errors == []
    assert has(report.warnings, "over the 45 s limit")


def test_long_static_shot_warns(project):
    _, report = load(project())
    assert has(report.warnings, "S3", "no camera move")


def test_text_too_fast_to_read_warns(project):
    _, report = load(project(shots(_2={"text_start": 8, "text_end": 8.8})))
    assert has(report.warnings, "S3", "to read")


def test_small_image_warns(project):
    _, report = load(project(image_size=(540, 960)))
    assert has(report.warnings, "look soft")


def test_voiceover_longer_than_video_warns(project):
    sb, _ = load(project())
    report = Report()
    check_audio(sb, report, {sb.voiceover: 31.0})
    assert has(report.warnings, "cut off")


# ---- flipbooks and sound effects ----


def test_flipbook_list_of_images(project):
    sb, report = load(project(shots(_0={"image": ["stills/s1.png", "stills/s2.png"],
                                         "fps": 10, "flip": "once"})))
    assert report.errors == []
    s1 = sb.shots[0]
    assert len(s1.images) == 2 and s1.fps == 10 and s1.flip == "once"


def test_flipbook_missing_frame(project):
    _, report = load(project(shots(_0={"image": ["stills/s1.png", "stills/nope.png"]})))
    assert has(report.errors, "S1", "nope.png")


def test_flipbook_bad_options(project):
    _, report = load(project(shots(_0={"image": ["stills/s1.png", "stills/s2.png"],
                                        "fps": 0, "flip": "bounce"})))
    assert has(report.errors, "S1", "fps")
    assert has(report.errors, "S1", "flip")


def test_missing_sfx(project):
    _, report = load(project(shots(_1={"sfx": "audio/whoosh.wav"})))
    assert has(report.errors, "S2", "sfx not found")


def test_punch_in_is_a_camera(project):
    _, report = load(project(shots(_0={"camera": "punch_in"})))
    assert report.errors == []


def test_captions_setting_skips_reading_speed_warning(project):
    fast = shots(_2={"text_start": 8, "text_end": 8.8})
    _, report = load(project(fast, settings={"captions": True}))
    assert not has(report.warnings, "to read")
    _, report = load(project(fast, settings={"captions": "yes"}))
    assert has(report.errors, "captions", "true or false")


def test_text_size_range(project):
    sb, report = load(project(shots(_0={"text_size": 1.3})))
    assert report.errors == [] and sb.shots[0].text_size == 1.3
    _, report = load(project(shots(_0={"text_size": 5})))
    assert has(report.errors, "S1", "text_size")


def test_huge_text_still_has_to_fit_two_lines(project):
    _, report = load(project(shots(_2={"text_size": 2.0})))  # S3's two lines, doubled
    assert has(report.errors, "S3", "maximum is 2")
