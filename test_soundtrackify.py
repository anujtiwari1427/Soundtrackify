import unittest
from unittest.mock import Mock, patch
import soundtrackify as app

FILM = dict(title="Harbour", release_date="2020-02-03", poster_path="/film.jpg")


class Tests(unittest.TestCase):
    def test_callback(self):
        url = app.REDIRECT + "?code=example&state=ok"
        self.assertEqual(app.callback(url, "ok"), "example")
        for invalid in (url.replace("ok", "wrong"), url.replace("8888", "8889")):
            with self.assertRaises(ValueError):
                app.callback(invalid, "ok")

    def test_rank(self):
        sp = Mock()
        sp.search.return_value = {"albums": {"items": [
            dict(name="Other soundtrack"), dict(name="Harbour Soundtrack")]}}
        self.assertEqual(app.albums(sp, FILM)[0]["name"], "Harbour Soundtrack")

    def test_paging(self):
        sp = Mock()
        sp.album_tracks.return_value = dict(items=[dict(uri="1"), None], next="more")
        sp.next.return_value = dict(items=[dict(uri="2", is_playable=False), dict(uri="3")])
        self.assertEqual(app.tracks(sp, {"id": "a"}), [dict(uri="1"), dict(uri="3")])

    def test_cover(self):
        buf = app.io.BytesIO()
        app.Image.effect_noise((800, 1200), 100).save(buf, "PNG")
        data = app.encode_cover(buf.getvalue())
        self.assertLess(len(data), 256000)
        image = app.Image.open(app.io.BytesIO(app.base64.b64decode(data)))
        self.assertEqual((image.size, image.format), ((800, 800), "JPEG"))

    @patch("soundtrackify.requests.get", side_effect=app.requests.Timeout())
    @patch("soundtrackify.requests.post")
    def test_batches_and_failed_cover(self, post, get):
        sp = Mock()
        sp.auth_manager.get_access_token.return_value = "mock"
        sp.current_user_playlist_create.return_value = dict(id="abc")
        items = [dict(uri=str(i)) for i in range(101)]
        link = app.publish(sp, FILM, items, True)
        self.assertEqual(link, "https://open.spotify.com/playlist/abc")
        self.assertFalse(sp.current_user_playlist_create.call_args.kwargs["public"])
        self.assertEqual([len(c.kwargs["json"]["uris"]) for c in post.call_args_list], [100, 1])
        sp.playlist_upload_cover_image.assert_not_called()

    def test_empty(self):
        sp = Mock()
        with self.assertRaises(ValueError):
            app.publish(sp, FILM, [], False)
        sp.current_user_playlist_create.assert_not_called()

    @patch("builtins.input", side_effect=["Harbour", "1", "n", "1", "n"])
    @patch("soundtrackify.movies", return_value=[FILM])
    @patch("soundtrackify.login")
    def test_cancel(self, login, movies, prompts):
        sp = login.return_value
        album = dict(id="a", name="Harbour", artists=[], total_tracks=1)
        sp.search.return_value = {"albums": {"items": [album]}}
        sp.album_tracks.return_value = dict(items=[dict(uri="1", name="Intro")])
        app.main()
        sp.current_user_playlist_create.assert_not_called()
