"""Camera moves: eased, start/end where they should, never show past the image edge."""

from PIL import Image

from inkreel.camera import Still, ease_in_out, view_at, window
from inkreel.settings import Settings

STEPS = [i / 100 for i in range(101)]


def still(tmp_path, size):
    path = tmp_path / f"img_{size[0]}x{size[1]}.png"
    Image.new("RGB", size, "gray").save(path)
    return Still(path, Settings())


def test_easing_starts_and_ends_slowly():
    assert ease_in_out(0) == 0 and ease_in_out(1) == 1
    values = [ease_in_out(p) for p in STEPS]
    assert values == sorted(values)  # never goes backwards
    start_speed = values[1] - values[0]
    middle_speed = values[51] - values[50]
    assert start_speed < middle_speed / 10


def test_push_in_and_pull_out(tmp_path):
    s, st = still(tmp_path, (1242, 2208)), Settings()
    assert view_at("push_in", 0, s, st).zoom == 1.0
    assert abs(view_at("push_in", 1, s, st).zoom - st.zoom) < 1e-9
    assert abs(view_at("pull_out", 0, s, st).zoom - st.zoom) < 1e-9
    assert view_at("pull_out", 1, s, st).zoom == 1.0


def test_pans_move_the_right_way(tmp_path):
    s, st = still(tmp_path, (1242, 2208)), Settings()
    assert view_at("pan_right", 1, s, st).cx > view_at("pan_right", 0, s, st).cx
    assert view_at("pan_left", 1, s, st).cx < view_at("pan_left", 0, s, st).cx


def test_camera_never_leaves_the_picture(tmp_path):
    st = Settings()
    for size in [(1080, 1920), (1242, 2208), (3000, 2000), (800, 3000)]:
        s = still(tmp_path, size)
        for cam in ("push_in", "pull_out", "pan_left", "pan_right", "none"):
            for p in STEPS:
                left, top, right, bottom = window(view_at(cam, p, s, st))
                assert left >= -1e-6 and top >= -1e-6, (size, cam, p)
                assert right <= s.cover_w + 1e-6 and bottom <= s.cover_h + 1e-6, (size, cam, p)


def test_wide_image_pans_slowly(tmp_path):
    """A landscape photo has lots of room, but the pan is capped so it stays slow."""
    st = Settings()
    s = still(tmp_path, (3000, 2000))
    travel_cover_px = view_at("pan_right", 1, s, st).cx - view_at("pan_right", 0, s, st).cx
    travel_on_screen = travel_cover_px * st.pan_zoom
    assert abs(travel_on_screen - st.pan_max_travel * 1080) < 1e-6


def test_render_is_full_frame(tmp_path):
    s = still(tmp_path, (1242, 2208))
    frame = s.render(view_at("push_in", 0.5, s, Settings()))
    assert frame.size == (1080, 1920)


def test_punch_in_snaps_fast_then_creeps(tmp_path):
    s, st = still(tmp_path, (1242, 2208)), Settings()
    dur = 2.0
    at = lambda t: view_at("punch_in", t / dur, s, st, dur).zoom  # noqa: E731
    assert at(0) == 1.0
    assert at(st.punch_time) >= st.punch - 1e-9   # fully punched in after the snap
    assert at(dur) > at(1.0) > at(st.punch_time)  # keeps creeping, never freezes
