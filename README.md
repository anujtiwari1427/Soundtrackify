# Soundtrackify

[**Run in Google Colab**](https://colab.research.google.com/github/anujtiwari1427/Soundtrackify/blob/main/Soundtrackify.ipynb)

Turn a movie title into a private Spotify playlist. Pick a film by release year, compare soundtrack editions by artist and track count, and review the track list before saving. Search results can include covers and unofficial albums. Check the album link before confirming.

## Setup on your phone

1. Copy your **API Read Access Token** from [TMDB settings](https://www.themoviedb.org/settings/api).
2. Create a Web API app in the [Spotify dashboard](https://developer.spotify.com/dashboard). Register exactly `http://127.0.0.1:8888/callback` as the redirect URI. Copy the **client ID**. Spotify development mode requires Premium for the app owner. Use an authorized account.
3. Open the Colab link above and run both code cells. Enter your movie and credentials at the prompts. Never save credentials in notebook cells or share the callback URL.
4. Open the printed Spotify link in your browser. After approval the local page may say it cannot be reached. Copy the complete address from the address bar, including the code and state, and paste it into the hidden prompt in Colab.
5. Choose an album and enter **y** to create the playlist. Tap the printed Spotify link. Each confirmed run creates a new playlist.

## Local use

Use Python 3.10 or newer in a virtual environment.

```sh
python -m pip install -r requirements.txt
python soundtrackify.py
python -m unittest -v
```

Optional environment variables are `TMDB_READ_TOKEN` and `SPOTIPY_CLIENT_ID`. Spotify sign-in uses PKCE with an in-memory token cache. No client secret is needed. The notebook contains the same Python source for standalone use.

## How it works

TMDB supplies the film title, year and poster path. Soundtrackify searches Spotify albums and reads all track pages in album order. It skips explicitly unavailable items and adds track URIs in groups of up to 100. Audio stays on Spotify.

Poster upload is optional. Only use artwork you have permission to upload. Pillow preserves the full poster on a square background and compresses the Base64 JPEG payload below 256 KB. A cover error leaves the playlist intact.

If an add request fails, inspect the link printed before the first batch. The playlist may already contain some tracks. For 401 check credentials, for 403 check Spotify app access and for 429 wait before trying again.

[Spotify API](https://developer.spotify.com/documentation/web-api) · [The Movie Database](https://www.themoviedb.org/)

This product uses the TMDB API but is not endorsed or certified by TMDB.
