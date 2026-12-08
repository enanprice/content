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


# ---- text animation timing ----

from inkreel.render import text_state  # noqa: E402


def test_first_frame_shows_its_text_fully(project):
    """Frame 0 is the thumbnail and the loop target: no fade-in there."""
    sb, _ = load(project())
    assert text_state(sb.shots[0], 0) == (1.0, 0)


def test_text_animates_in_on_a_cut(project):
    sb, _ = load(project())
    s2 = sb.shots[1]  # starts at frame 90
    opacity, drop = text_state(s2, 90)
    assert 0 < opacity < 1 and drop > 0
    assert text_state(s2, 90 + 8) == (1.0, 0)  # settled after 0.25 s


def test_text_running_to_the_cut_does_not_fade(project):
    sb, _ = load(project())
    s3 = sb.shots[2]
    assert text_state(s3, s3.end_frame - 1) == (1.0, 0)


def test_text_ending_early_fades_out_and_is_gone(project):
    import copy
    from conftest import STARTER
    shots = copy.deepcopy(STARTER)
    shots[2].update({"text_start": 9, "text_end": 15})
    sb, _ = load(project(shots))
    s3 = sb.shots[2]
    assert text_state(s3, 8 * 30) is None          # before text_start
    assert text_state(s3, 15 * 30 - 1)[0] < 1      # fading
    assert text_state(s3, 15 * 30) is None         # gone at text_end


# ---- loop ----


def _tiny(project, loop):
    shots = [
        {"id": "A", "image": "stills/s1.png", "start": 0, "end": 1, "camera": "push_in",
         "text": "Start"},
        {"id": "B", "image": "stills/s2.png", "start": 1, "end": 2, "camera": "pan_right",
         "text": "End"},
    ]
    sb, report = load(project(shots, loop=loop))
    assert report.errors == []
    return sb


def test_loop_last_frame_is_first_frame(project):
    from inkreel.render import frames
    all_frames = list(frames(_tiny(project, loop=True)))
    assert len(all_frames) == 60
    assert all_frames[-1].tobytes() == all_frames[0].tobytes()
    assert all_frames[-16].tobytes() != all_frames[0].tobytes()  # before the fade: different


def test_no_loop_ends_on_last_shot(project):
    from inkreel.render import frames
    all_frames = list(frames(_tiny(project, loop=False)))
    assert all_frames[-1].tobytes() != all_frames[0].tobytes()


# ---- flipbooks ----


def test_flipbook_loops_at_its_own_speed(project):
    imgs = ["stills/s1.png", "stills/s2.png", "stills/s3.png"]
    shots = [{"id": "A", "image": imgs, "start": 0, "end": 2, "fps": 6}]
    sb, report = load(project(shots))
    assert report.errors == []
    a = sb.shots[0]
    names = [a.image_at(f).name for f in range(0, 60, 5)]  # every 5 frames = 1/6 s
    assert names == ["s1.png", "s2.png", "s3.png"] * 4


def test_flipbook_once_holds_last_drawing(project):
    imgs = ["stills/s1.png", "stills/s2.png"]
    shots = [{"id": "A", "image": imgs, "start": 0, "end": 2, "fps": 10, "flip": "once"}]
    sb, _ = load(project(shots))
    assert sb.shots[0].image_at(0).name == "s1.png"
    assert sb.shots[0].image_at(59).name == "s2.png"


# ---- emphasis and text size ----

from inkreel.text import render_card  # noqa: E402


def test_emphasis_markers_do_not_take_space():
    st = Settings()
    assert layout("Why can't you *think*", st).box_w == layout("Why can't you think", st).box_w


def test_emphasised_word_is_drawn_in_accent_colour():
    st = Settings()
    card, _, _ = render_card("*THINK*", st)
    plain, _, _ = render_card("THINK", st)
    accent = tuple(int(st.accent[i:i + 2], 16) for i in (1, 3, 5))
    def reddish(img):
        px = img.tobytes()  # RGBA, 4 bytes per pixel
        return sum(1 for r, g, b, a in zip(px[0::4], px[1::4], px[2::4], px[3::4])
                   if a == 255 and abs(r - accent[0]) < 20 and abs(g - accent[1]) < 20
                   and abs(b - accent[2]) < 20)
    assert reddish(card) > 200 and reddish(plain) == 0


def test_text_size_makes_a_bigger_card():
    st = Settings()
    assert layout("Hook", st, 1.4).box_h > layout("Hook", st).box_h
