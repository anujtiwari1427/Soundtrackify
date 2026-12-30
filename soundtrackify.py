"""Build a private playlist from a movie soundtrack. No audio downloads."""
import base64
import io
import os
import secrets
from getpass import getpass
from urllib.parse import parse_qs, urlsplit

import requests
from PIL import Image, ImageOps
from spotipy import Spotify, SpotifyPKCE
from spotipy.cache_handler import MemoryCacheHandler
from spotipy.exceptions import SpotifyException, SpotifyOauthError

REDIRECT = "http://127.0.0.1:8888/callback"


def callback(url, state):
    parts = urlsplit(url.strip())
    params = parse_qs(parts.query)
    if parts._replace(query="", fragment="").geturl() != REDIRECT or params.get("state") != [state]:
        raise ValueError("Wrong callback or expired session. Start sign-in again.")
    if "error" in params or not params.get("code"):
        raise ValueError("Spotify authorization was declined or incomplete.")
    return params["code"][0]


def login(cover):
    client = os.getenv("SPOTIPY_CLIENT_ID") or getpass("Spotify client ID: ").strip()
    state = secrets.token_urlsafe(24)
    scopes = "playlist-modify-private" + (" ugc-image-upload" if cover else "")
    auth = SpotifyPKCE(client_id=client, redirect_uri=REDIRECT, state=state,
                       scope=scopes, cache_handler=MemoryCacheHandler(),
                       open_browser=False, requests_timeout=20)
    print("Open this link and approve access. Copy the entire redirected URL\n"
          "even if the local page cannot load. Keep it private.\n", auth.get_authorize_url())
    code = callback(getpass("Paste redirected URL: "), state)
    auth.get_access_token(code=code, check_cache=False)
    return Spotify(auth_manager=auth, requests_timeout=20, retries=0, status_retries=0)


def movies(query):
    token = os.getenv("TMDB_READ_TOKEN") or getpass("TMDB API Read Access Token: ").strip()
    response = requests.get("https://api.themoviedb.org/3/search/movie",
                            params={"query": query, "include_adult": "false"},
                            headers={"Authorization": "Bearer " + token}, timeout=15)
    response.raise_for_status()
    return response.json()["results"]


def label(movie):
    return f"{movie['title']} ({(movie.get('release_date') or 'unknown')[:4]})"


def choose(options, describe):
    if not options:
        raise ValueError("No matches found. Try another title or spelling.")
    for number, item in enumerate(options, 1):
        print(f"{number:2}. {describe(item)}")
    while True:
        choice = input("Enter a number or press Enter to cancel: ").strip()
        if not choice:
            raise ValueError("Cancelled.")
        if choice.isdecimal() and 1 <= int(choice) <= len(options):
            return options[int(choice) - 1]


def albums(sp, movie):
    title = movie["title"]
    for term in dict.fromkeys([title + " soundtrack", movie.get("original_title") or title, title]):
        found = sp.search(q=term, type="album", limit=10)["albums"]["items"]
        if found:
            year = (movie.get("release_date") or "")[:4]

            def score(album):
                name = album["name"].casefold()
                return (title.casefold() in name, any(word in name for word in
                        ("soundtrack", "score", "motion picture", "ost")),
                        bool(year and album.get("release_date", "").startswith(year)))
            return sorted(found, key=score, reverse=True)
    return []


def tracks(sp, album):
    page = sp.album_tracks(album["id"], limit=50)
    result = []
    while page:
        result.extend(t for t in page["items"] if t and t.get("uri")
                      and t.get("is_playable") is not False)
        page = sp.next(page) if page.get("next") else None
    return result


def encode_cover(data):
    with Image.open(io.BytesIO(data)) as poster:
        if poster.width * poster.height > 12_000_000:
            raise ValueError("Oversized image")
        square = ImageOps.pad(poster.convert("RGB"), (800, 800), color="#101522")
    for quality in (91, 80, 68, 52, 35, 20):
        buf = io.BytesIO()
        square.save(buf, "JPEG", quality=quality, optimize=True)
        encoded = base64.b64encode(buf.getvalue())
        if len(encoded) < 256_000:
            return encoded.decode("ascii")
    raise ValueError("Cover exceeds Spotify's upload limit")


def publish(sp, movie, items, cover):
    if not items:
        raise ValueError("No playable tracks found.")
    playlist = sp.current_user_playlist_create(
        name=(label(movie)[:86] + " • Soundtrack"), public=False,
        description="Created with Soundtrackify • Movie metadata from TMDB")
    pid = playlist["id"]
    link = "https://open.spotify.com/playlist/" + pid
    print("Playlist created:", link)
    for start in range(0, len(items), 100):
        batch = [t["uri"] for t in items[start:start + 100]]
        # Send the documented object body to the current playlist items endpoint.
        response = requests.post(
            f"https://api.spotify.com/v1/playlists/{pid}/items",
            headers={"Authorization": "Bearer " + sp.auth_manager.get_access_token()},
            json={"uris": batch}, timeout=20)
        response.raise_for_status()
        print(f"Added {start + len(batch)} of {len(items)} tracks")
    if cover and movie.get("poster_path"):
        try:
            response = requests.get("https://image.tmdb.org/t/p/w500" + movie["poster_path"],
                                    timeout=15)
            response.raise_for_status()
            sp.playlist_upload_cover_image(pid, encode_cover(response.content))
            print("Cover submitted.")
        except (OSError, ValueError, SpotifyException, Image.DecompressionBombError):
            print("Cover unavailable. Your playlist and tracks are saved.")
    return link


def main():
    try:
        print("Soundtrackify  /  Movie to Spotify\nMovie data provided by TMDB")
        query = input("Movie title: ").strip()
        if not query:
            return
        movie = choose(movies(query), label)
        cover = bool(movie.get("poster_path")) and input(
            "Upload the poster? Only if you have the rights [y/N] ").strip().lower() == "y"
        sp = login(cover)
        album = choose(albums(sp, movie), lambda a:
                       f"{a['name']} · {', '.join(x['name'] for x in a['artists'])} "
                       f"({a.get('release_date', '')[:4]}) · {a['total_tracks']} tracks")
        print("https://open.spotify.com/album/" + album["id"])
        items = tracks(sp, album)
        if not items:
            raise ValueError("No playable tracks. Try another edition.")
        for i, track in enumerate(items, 1):
            print(f"{i:02}  {track['name']}")
        if input(f"Create private playlist for {label(movie)}? [y/N] ").strip().lower() == "y":
            print("Open in Spotify:", publish(sp, movie, items, cover))
        else:
            print("Cancelled. No playlist created.")
    except (ValueError, EOFError, KeyboardInterrupt) as error:
        print(str(error) if type(error) is ValueError else "Stopped.")
    except (requests.RequestException, SpotifyException, SpotifyOauthError) as error:
        status = getattr(error, "http_status", None) or getattr(
            getattr(error, "response", None), "status_code", None)
        print("API request failed.", status or "Check connection and credentials.",
              "Check any printed playlist link before retrying to avoid duplicates.")


if __name__ == "__main__":
    main()
